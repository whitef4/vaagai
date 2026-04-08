import { Router } from 'express';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { PaymentStatus } from '@prisma/client';
import nodemailer from 'nodemailer';

import { env } from '../../env.js';
import { prisma } from '../../lib/prisma.js';
import { signAdminToken } from '../../lib/jwt.js';
import { verifyPassword } from '../../lib/hash.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { requireAdmin } from '../../middleware/require-admin.js';
import { adminLoginSchema, adminOtpVerifySchema, adminTwoFactorToggleSchema } from './admin.schemas.js';

export const adminRouter = Router();
const ADMIN_LOGIN_MAX_ATTEMPTS = 5;
const ADMIN_LOCK_MINUTES = 15;
const SYSTEM_CHECKOUT_CANCELLATION_PREFIX = 'SYSTEM_CHECKOUT_';
const isSystemCheckoutCancellation = (reason: string | null | undefined) =>
  typeof reason === 'string' && reason.startsWith(SYSTEM_CHECKOUT_CANCELLATION_PREFIX);

const hashAdminOtp = (otp: string) =>
  crypto
    .createHash('sha256')
    .update(`${otp}:${env.jwtAdminSecret}`)
    .digest('hex');

const issueAdminSession = (admin: { id: string; email: string; name: string }) => {
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const token = signAdminToken({
    adminUserId: admin.id,
    email: admin.email,
    name: admin.name,
    csrfToken,
  });
  return {
    token,
    csrfToken,
    admin: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
    },
  };
};

const sendAdminOtp = async (email: string, otp: string) => {
  if (!env.smtpHost || !env.smtpUser || !env.smtpPass) {
    if (env.nodeEnv !== 'production') {
      console.log(`[DEV ADMIN OTP] email=${email} otp=${otp}`);
      return;
    }
    throw new Error('SMTP is not configured for admin OTP delivery.');
  }

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });

  await transporter.sendMail({
    from: env.businessEmail || env.smtpUser,
    to: email,
    subject: 'Vaagay Admin Login OTP',
    text: `Your OTP is ${otp}. It expires in ${env.admin2faOtpTtlMinutes} minutes.`,
  });
};

adminRouter.post(
  '/auth/login',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  asyncHandler(async (req, res) => {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const { email, password } = parsed.data;
    const adminUser = await prisma.adminUser.findUnique({ where: { email } });

    if (adminUser?.lockUntil && adminUser.lockUntil.getTime() > Date.now()) {
      res.status(423).json({ message: 'Account is temporarily locked due to failed login attempts.' });
      return;
    }

    if (!adminUser || !(await verifyPassword(password, adminUser.passwordHash))) {
      if (adminUser) {
        const nextAttempts = adminUser.failedLoginAttempts + 1;
        const lockUntil =
          nextAttempts >= ADMIN_LOGIN_MAX_ATTEMPTS
            ? new Date(Date.now() + ADMIN_LOCK_MINUTES * 60 * 1000)
            : null;
        await prisma.adminUser.update({
          where: { id: adminUser.id },
          data: {
            failedLoginAttempts: nextAttempts,
            lockUntil,
          },
        });
      }
      await prisma.auditLog.create({
        data: {
          action: 'ADMIN_LOGIN_FAILED',
          entityType: 'AdminUser',
          entityId: adminUser?.id ?? null,
          ipAddress: req.ip,
          userAgent: req.header('user-agent'),
          payload: { email },
        },
      });
      res.status(401).json({ message: 'Invalid credentials' });
      return;
    }

    if (!adminUser.isActive) {
      res.status(403).json({ message: 'Account disabled' });
      return;
    }

    await prisma.adminUser.update({
      where: { id: adminUser.id },
      data: {
        failedLoginAttempts: 0,
        lockUntil: null,
      },
    });

    if (adminUser.twoFactorEnabled) {
      const otp = String(crypto.randomInt(100000, 999999));
      const otpExpiresAt = new Date(Date.now() + env.admin2faOtpTtlMinutes * 60 * 1000);
      await prisma.adminUser.update({
        where: { id: adminUser.id },
        data: {
          twoFactorOtpHash: hashAdminOtp(otp),
          twoFactorOtpExpiresAt: otpExpiresAt,
          twoFactorOtpAttempts: 0,
        },
      });
      await sendAdminOtp(adminUser.email, otp);
      res.status(202).json({
        requiresTwoFactor: true,
        message: 'OTP sent to admin email.',
      });
      return;
    }

    await prisma.auditLog.create({
      data: {
        adminUserId: adminUser.id,
        action: 'ADMIN_LOGIN_SUCCESS',
        entityType: 'AdminUser',
        entityId: adminUser.id,
        ipAddress: req.ip,
        userAgent: req.header('user-agent'),
      },
    });

    res.status(200).json(issueAdminSession(adminUser));
  }),
);

adminRouter.post(
  '/auth/verify-otp',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  asyncHandler(async (req, res) => {
    const parsed = adminOtpVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const { email, otp } = parsed.data;
    const adminUser = await prisma.adminUser.findUnique({ where: { email } });
    if (!adminUser || !adminUser.isActive || !adminUser.twoFactorEnabled) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    if (!adminUser.twoFactorOtpHash || !adminUser.twoFactorOtpExpiresAt) {
      res.status(400).json({ message: 'OTP session not found. Please login again.' });
      return;
    }
    if (adminUser.twoFactorOtpExpiresAt.getTime() < Date.now()) {
      await prisma.adminUser.update({
        where: { id: adminUser.id },
        data: {
          twoFactorOtpHash: null,
          twoFactorOtpExpiresAt: null,
          twoFactorOtpAttempts: 0,
        },
      });
      res.status(400).json({ message: 'OTP expired. Please login again.' });
      return;
    }
    if (adminUser.twoFactorOtpAttempts >= 5) {
      res.status(429).json({ message: 'Too many invalid OTP attempts. Please login again.' });
      return;
    }

    if (hashAdminOtp(otp) !== adminUser.twoFactorOtpHash) {
      await prisma.adminUser.update({
        where: { id: adminUser.id },
        data: { twoFactorOtpAttempts: { increment: 1 } },
      });
      res.status(400).json({ message: 'Invalid OTP' });
      return;
    }

    await prisma.adminUser.update({
      where: { id: adminUser.id },
      data: {
        twoFactorOtpHash: null,
        twoFactorOtpExpiresAt: null,
        twoFactorOtpAttempts: 0,
      },
    });
    await prisma.auditLog.create({
      data: {
        adminUserId: adminUser.id,
        action: 'ADMIN_2FA_SUCCESS',
        entityType: 'AdminUser',
        entityId: adminUser.id,
        ipAddress: req.ip,
        userAgent: req.header('user-agent'),
      },
    });

    res.status(200).json(issueAdminSession(adminUser));
  }),
);

adminRouter.patch(
  '/auth/2fa',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = adminTwoFactorToggleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const updated = await prisma.adminUser.update({
      where: { id: req.adminUser!.id },
      data: {
        twoFactorEnabled: parsed.data.enabled,
        twoFactorOtpHash: null,
        twoFactorOtpExpiresAt: null,
        twoFactorOtpAttempts: 0,
      },
      select: {
        id: true,
        email: true,
        name: true,
        twoFactorEnabled: true,
      },
    });
    await prisma.auditLog.create({
      data: {
        adminUserId: req.adminUser!.id,
        action: parsed.data.enabled ? 'ADMIN_2FA_ENABLED' : 'ADMIN_2FA_DISABLED',
        entityType: 'AdminUser',
        entityId: req.adminUser!.id,
        ipAddress: req.ip,
        userAgent: req.header('user-agent'),
      },
    });
    res.status(200).json({ admin: updated });
  }),
);

adminRouter.get(
  '/auth/me',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const admin = await prisma.adminUser.findUnique({
      where: { id: req.adminUser!.id },
      select: {
        id: true,
        email: true,
        name: true,
        isActive: true,
        twoFactorEnabled: true,
      },
    });
    res.status(200).json({ admin: admin ?? req.adminUser });
  }),
);

adminRouter.get(
  '/stats',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const [products, activeProducts, users, orders] = await Promise.all([
      prisma.product.count(),
      prisma.product.count({ where: { isActive: true } }),
      prisma.customerUser.count(),
      prisma.order.findMany({
        select: {
          status: true,
          totalPaise: true,
          cancellationReason: true,
        },
      }),
    ]);

    const visibleOrders = orders.filter((order) => !isSystemCheckoutCancellation(order.cancellationReason));
    const paidOrders = visibleOrders.filter((order) => order.status === 'PAID').length;
    const pendingOrders = visibleOrders.filter((order) => order.status === 'PENDING').length;
    const packedOrders = visibleOrders.filter((order) => order.status === 'PACKED').length;
    const shippedOrders = visibleOrders.filter((order) => order.status === 'SHIPPED').length;
    const deliveredOrders = visibleOrders.filter((order) => order.status === 'DELIVERED').length;
    const cancelledOrders = visibleOrders.filter((order) => order.status === 'CANCELLED').length;
    const revenuePaise = visibleOrders
      .filter(
        (order) =>
          order.status === 'PAID' ||
          order.status === 'PACKED' ||
          order.status === 'SHIPPED' ||
          order.status === 'DELIVERED',
      )
      .reduce((sum, order) => sum + order.totalPaise, 0);

    res.status(200).json({
      stats: {
        products,
        activeProducts,
        users,
        orders: visibleOrders.length,
        paidOrders,
        orderStatusCounts: {
          pending: pendingOrders,
          paid: paidOrders,
          packed: packedOrders,
          shipped: shippedOrders,
          delivered: deliveredOrders,
          cancelled: cancelledOrders,
        },
        revenuePaise,
      },
    });
  }),
);

adminRouter.get(
  '/logs',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const limitRaw = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 500) : 100;

    const logs = await prisma.auditLog.findMany({
      include: {
        adminUser: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    res.status(200).json({ logs });
  }),
);

adminRouter.get(
  '/analytics',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const successfulStatuses = ['PAID', 'PACKED', 'SHIPPED', 'DELIVERED'] as const;
    const since = new Date();
    since.setDate(since.getDate() - 30);

    const [allOrdersCount, cancelledOrdersCount, failedPayments, successfulOrders] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { status: 'CANCELLED' } }),
      prisma.payment.count({ where: { status: PaymentStatus.FAILED } }),
      prisma.order.findMany({
        where: {
          status: { in: [...successfulStatuses] },
          createdAt: { gte: since },
        },
        select: {
          id: true,
          userId: true,
          customerName: true,
          customerEmail: true,
          totalPaise: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              avatarUrl: true,
            },
          },
          items: {
            select: {
              productName: true,
              quantity: true,
              lineTotalPaise: true,
            },
          },
        },
      }),
    ]);

    const revenuePaise = successfulOrders.reduce((sum, order) => sum + order.totalPaise, 0);
    const aovPaise = successfulOrders.length > 0 ? Math.round(revenuePaise / successfulOrders.length) : 0;
    const cancellationRate =
      allOrdersCount > 0 ? Number(((cancelledOrdersCount / allOrdersCount) * 100).toFixed(2)) : 0;

    const successfulByUser = new Map<string, number>();
    for (const order of successfulOrders) {
      if (!order.userId) continue;
      successfulByUser.set(order.userId, (successfulByUser.get(order.userId) ?? 0) + 1);
    }
    const repeatCustomers = Array.from(successfulByUser.values()).filter((count) => count >= 2).length;

    const topProductsMap = new Map<string, { quantity: number; revenuePaise: number }>();
    for (const order of successfulOrders) {
      for (const item of order.items) {
        const existing = topProductsMap.get(item.productName) ?? { quantity: 0, revenuePaise: 0 };
        existing.quantity += item.quantity;
        existing.revenuePaise += item.lineTotalPaise;
        topProductsMap.set(item.productName, existing);
      }
    }
    const topProducts = Array.from(topProductsMap.entries())
      .map(([productName, values]) => ({
        productName,
        quantity: values.quantity,
        revenuePaise: values.revenuePaise,
      }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 8);

    const topCustomersMap = new Map<
      string,
      {
        userId: string | null;
        customerName: string;
        customerEmail: string;
        avatarUrl: string | null;
        orderCount: number;
        totalSpendPaise: number;
        lastOrderAt: Date;
      }
    >();
    for (const order of successfulOrders) {
      const customerKey = order.userId ? `user:${order.userId}` : `email:${order.customerEmail.toLowerCase()}`;
      const existing = topCustomersMap.get(customerKey) ?? {
        userId: order.userId ?? null,
        customerName: order.user?.name ?? order.customerName,
        customerEmail: order.user?.email ?? order.customerEmail,
        avatarUrl: order.user?.avatarUrl ?? null,
        orderCount: 0,
        totalSpendPaise: 0,
        lastOrderAt: order.createdAt,
      };
      existing.orderCount += 1;
      existing.totalSpendPaise += order.totalPaise;
      if (order.createdAt > existing.lastOrderAt) {
        existing.lastOrderAt = order.createdAt;
      }
      if (!existing.avatarUrl && order.user?.avatarUrl) {
        existing.avatarUrl = order.user.avatarUrl;
      }
      topCustomersMap.set(customerKey, existing);
    }
    const topCustomers = Array.from(topCustomersMap.values())
      .sort((a, b) => {
        if (b.totalSpendPaise !== a.totalSpendPaise) return b.totalSpendPaise - a.totalSpendPaise;
        if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
        return b.lastOrderAt.getTime() - a.lastOrderAt.getTime();
      })
      .slice(0, 8)
      .map((customer) => ({
        userId: customer.userId,
        customerName: customer.customerName,
        customerEmail: customer.customerEmail,
        avatarUrl: customer.avatarUrl,
        orderCount: customer.orderCount,
        totalSpendPaise: customer.totalSpendPaise,
        lastOrderAt: customer.lastOrderAt.toISOString(),
      }));

    const dailyRevenueMap = new Map<string, number>();
    for (let days = 6; days >= 0; days -= 1) {
      const day = new Date();
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() - days);
      dailyRevenueMap.set(day.toISOString().slice(0, 10), 0);
    }
    for (const order of successfulOrders) {
      const key = new Date(order.createdAt).toISOString().slice(0, 10);
      if (dailyRevenueMap.has(key)) {
        dailyRevenueMap.set(key, (dailyRevenueMap.get(key) ?? 0) + order.totalPaise);
      }
    }
    const dailyRevenue = Array.from(dailyRevenueMap.entries()).map(([date, revenue]) => ({ date, revenuePaise: revenue }));

    res.status(200).json({
      analytics: {
        aovPaise,
        revenuePaise,
        failedPayments,
        cancellationRate,
        repeatCustomers,
        topProducts,
        topCustomers,
        dailyRevenue,
      },
    });
  }),
);

adminRouter.get(
  '/alerts',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const limitRaw = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 500) : 100;
    const unresolvedOnly = req.query.unresolved === 'true';
    const alerts = await prisma.operationalAlert.findMany({
      where: unresolvedOnly ? { resolvedAt: null } : undefined,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    res.status(200).json({ alerts });
  }),
);

adminRouter.patch(
  '/alerts/:alertId/resolve',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const alertId = String(req.params.alertId);
    const alert = await prisma.operationalAlert.update({
      where: { id: alertId },
      data: { resolvedAt: new Date() },
    });
    res.status(200).json({ alert });
  }),
);

adminRouter.get(
  '/marketing/events',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const limitRaw = Number(req.query.limit ?? 100);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 500) : 100;
    const status = req.query.status ? String(req.query.status) : undefined;
    const type = req.query.type ? String(req.query.type) : undefined;
    const events = await prisma.marketingEvent.findMany({
      where: {
        status: status as 'PENDING' | 'PROCESSED' | 'FAILED' | undefined,
        type,
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    res.status(200).json({ events });
  }),
);

adminRouter.post(
  '/marketing/run',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const abandonedThreshold = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const reviewThreshold = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);

    const abandonedEvents = await prisma.marketingEvent.findMany({
      where: {
        type: 'ABANDONED_CART_HEARTBEAT',
        status: 'PENDING',
        createdAt: { lt: abandonedThreshold },
      },
      take: 500,
      orderBy: { createdAt: 'asc' },
    });
    if (abandonedEvents.length > 0) {
      await prisma.marketingEvent.updateMany({
        where: { id: { in: abandonedEvents.map((event) => event.id) } },
        data: { status: 'PROCESSED' },
      });
    }

    const backInStockSubscriptions = await prisma.backInStockSubscription.findMany({
      where: { isActive: true, notifiedAt: null },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            stockStatus: true,
            stockQuantity: true,
          },
        },
      },
    });
    const backInStockReady = backInStockSubscriptions.filter(
      (entry) => entry.product.stockStatus === 'IN_STOCK' && entry.product.stockQuantity > 0,
    );
    if (backInStockReady.length > 0) {
      await prisma.$transaction(async (trx) => {
        await trx.backInStockSubscription.updateMany({
          where: { id: { in: backInStockReady.map((entry) => entry.id) } },
          data: {
            isActive: false,
            notifiedAt: now,
          },
        });
        for (const entry of backInStockReady) {
          await trx.marketingEvent.create({
            data: {
              type: 'BACK_IN_STOCK_READY',
              status: 'PROCESSED',
              userId: entry.userId,
              productId: entry.productId,
              payload: {
                email: entry.email,
                productName: entry.product.name,
                stockQuantity: entry.product.stockQuantity,
              },
            },
          });
        }
      });
    }

    const deliveredOrders = await prisma.order.findMany({
      where: {
        status: 'DELIVERED',
        userId: { not: null },
        createdAt: { lt: reviewThreshold },
      },
      select: {
        id: true,
        userId: true,
        orderNumber: true,
        items: {
          select: {
            productVariant: { select: { productId: true } },
          },
        },
      },
      take: 500,
      orderBy: { createdAt: 'asc' },
    });

    let nudgesCreated = 0;
    for (const order of deliveredOrders) {
      if (!order.userId) continue;
      const productIds = order.items
        .map((item) => item.productVariant?.productId)
        .filter((productId): productId is string => Boolean(productId));
      if (productIds.length === 0) continue;

      const reviewedCount = await prisma.productReview.count({
        where: {
          userId: order.userId,
          productId: { in: productIds },
        },
      });
      if (reviewedCount >= productIds.length) continue;

      const existingNudge = await prisma.marketingEvent.findFirst({
        where: {
          type: 'REVIEW_NUDGE_READY',
          orderId: order.id,
        },
        select: { id: true },
      });
      if (existingNudge) continue;

      await prisma.marketingEvent.create({
        data: {
          type: 'REVIEW_NUDGE_READY',
          status: 'PROCESSED',
          userId: order.userId,
          orderId: order.id,
          payload: {
            orderNumber: order.orderNumber,
            pendingProducts: productIds.length - reviewedCount,
          },
        },
      });
      nudgesCreated += 1;
    }

    res.status(200).json({
      message: 'Marketing automation run completed.',
      summary: {
        abandonedCartReminders: abandonedEvents.length,
        backInStockNotifications: backInStockReady.length,
        reviewNudges: nudgesCreated,
      },
    });
  }),
);
