import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { OrderStatus, OtpChannel, PaymentStatus, RefundStatus } from '@prisma/client';
import { OAuth2Client } from 'google-auth-library';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import crypto from 'node:crypto';
import { z } from 'zod';

import { env } from '../../env.js';
import { prisma } from '../../lib/prisma.js';
import { hashPassword, verifyPassword } from '../../lib/hash.js';
import { applyReferralForSignup, ensureReferralCodeForUser } from '../../lib/loyalty.js';
import { signUserToken } from '../../lib/user-jwt.js';
import { requireUser } from '../../middleware/require-user.js';
import { asyncHandler } from '../../utils/async-handler.js';
import {
  userLoginSchema,
  userOauthLoginSchema,
  userSignupSchema,
  userSignupOtpRequestSchema,
  userSignupOtpVerifySchema,
} from './user.schemas.js';
import {
  generateOtpCode,
  hashOtp,
  OTP_TTL_MINUTES,
  sendSignupOtpEmail,
  sendSignupOtpSms,
} from './user-otp.service.js';
import { renderInvoicePdfBuffer } from '../orders/invoice.service.js';

export const userRouter = Router();
const googleClient = new OAuth2Client();
const appleJwks = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));
const SYSTEM_CHECKOUT_CANCELLATION_PREFIX = 'SYSTEM_CHECKOUT_';
const SYSTEM_CHECKOUT_AUTO_CLOSED_REASON = `${SYSTEM_CHECKOUT_CANCELLATION_PREFIX}AUTO_CLOSED_ON_ORDER_FETCH`;

const wishlistMutationSchema = z.object({
  variantId: z.string().regex(/^[a-f\d]{24}$/i),
});

const saveForLaterMutationSchema = z.object({
  variantId: z.string().regex(/^[a-f\d]{24}$/i),
  quantity: z.number().int().min(1).max(20).default(1),
});

const returnRequestSchema = z.object({
  reason: z.string().trim().min(5).max(240),
  details: z.string().trim().max(400).optional(),
});

const cartHeartbeatSchema = z.object({
  itemsCount: z.number().int().min(0).max(200),
  subtotalPaise: z.number().int().min(0),
});

const upsertOauthUser = async (params: {
  provider: 'GOOGLE' | 'APPLE';
  providerUserId: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
}) => {
  const byProvider = await prisma.userOauthAccount.findUnique({
    where: {
      provider_providerUserId: {
        provider: params.provider,
        providerUserId: params.providerUserId,
      },
    },
    include: {
      user: {
        select: { id: true, name: true, email: true, mobile: true, avatarUrl: true, isActive: true },
      },
    },
  });
  if (byProvider?.user.isActive) {
    if (params.avatarUrl && byProvider.user.avatarUrl !== params.avatarUrl) {
      const updated = await prisma.customerUser.update({
        where: { id: byProvider.user.id },
        data: { avatarUrl: params.avatarUrl },
        select: { id: true, name: true, email: true, mobile: true, avatarUrl: true, isActive: true },
      });
      return updated;
    }
    return byProvider.user;
  }

  let user = await prisma.customerUser.findUnique({
    where: { email: params.email },
    select: { id: true, name: true, email: true, mobile: true, avatarUrl: true, isActive: true },
  });

  if (!user) {
    const passwordHash = await hashPassword(crypto.randomUUID());

    user = await prisma.customerUser.create({
      data: {
        name: params.name,
        email: params.email,
        mobile: null,
        avatarUrl: params.avatarUrl ?? null,
        passwordHash,
      },
      select: { id: true, name: true, email: true, mobile: true, avatarUrl: true, isActive: true },
    });
  } else if (params.avatarUrl && user.avatarUrl !== params.avatarUrl) {
    user = await prisma.customerUser.update({
      where: { id: user.id },
      data: { avatarUrl: params.avatarUrl },
      select: { id: true, name: true, email: true, mobile: true, avatarUrl: true, isActive: true },
    });
  }

  const existingLink = await prisma.userOauthAccount.findUnique({
    where: {
      provider_providerUserId: {
        provider: params.provider,
        providerUserId: params.providerUserId,
      },
    },
    select: { id: true },
  });
  if (!existingLink) {
    await prisma.userOauthAccount.create({
      data: {
        userId: user.id,
        provider: params.provider,
        providerUserId: params.providerUserId,
      },
    });
  }

  return user;
};

userRouter.post(
  '/signup',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 12,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  asyncHandler(async (req, res) => {
    const parsed = userSignupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const payload = parsed.data;
    const existingEmail = await prisma.customerUser.findUnique({ where: { email: payload.email } });
    if (existingEmail) {
      res.status(409).json({ message: 'Email already registered' });
      return;
    }

    const existingMobile = await prisma.customerUser.findFirst({ where: { mobile: payload.mobile } });
    if (existingMobile) {
      res.status(409).json({ message: 'Mobile number already registered' });
      return;
    }

    const passwordHash = await hashPassword(payload.password);
    const user = await prisma.customerUser.create({
      data: {
        name: payload.name,
        email: payload.email,
        mobile: payload.mobile,
        passwordHash,
      },
      select: { id: true, name: true, email: true, mobile: true },
    });

    await ensureReferralCodeForUser({
      userId: user.id,
      seed: user.name || user.email,
    });
    await applyReferralForSignup({
      newUserId: user.id,
      referralCodeRaw: payload.referralCode,
    });

    res.status(201).json({
      message: 'Account created successfully. Please login to continue.',
      user,
    });
  }),
);

userRouter.post(
  '/signup/request-otp',
  rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 6,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  asyncHandler(async (req, res) => {
    const parsed = userSignupOtpRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const payload = parsed.data;
    const existingEmail = await prisma.customerUser.findUnique({ where: { email: payload.email } });
    if (existingEmail) {
      res.status(409).json({ message: 'Email already registered' });
      return;
    }

    const existingMobile = await prisma.customerUser.findFirst({ where: { mobile: payload.mobile } });
    if (existingMobile) {
      res.status(409).json({ message: 'Mobile number already registered' });
      return;
    }

    const otp = generateOtpCode();
    const passwordHash = await hashPassword(payload.password);
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);
    const channel = payload.channel === 'EMAIL' ? OtpChannel.EMAIL : OtpChannel.MOBILE;
    const identifier = channel === OtpChannel.EMAIL ? payload.email : payload.mobile;

    await prisma.signupOtp.upsert({
      where: { channel_identifier: { channel, identifier } },
      update: {
        otpHash: hashOtp(otp),
        name: payload.name,
        email: payload.email,
        mobile: payload.mobile,
        passwordHash,
        attempts: 0,
        expiresAt,
        consumedAt: null,
      },
      create: {
        channel,
        identifier,
        otpHash: hashOtp(otp),
        name: payload.name,
        email: payload.email,
        mobile: payload.mobile,
        passwordHash,
        attempts: 0,
        expiresAt,
      },
    });

    try {
      if (channel === OtpChannel.EMAIL) {
        await sendSignupOtpEmail(payload.email, otp);
      } else {
        await sendSignupOtpSms(payload.mobile, otp);
      }
    } catch (error) {
      await prisma.signupOtp.deleteMany({
        where: { channel, identifier },
      });
      const reason = error instanceof Error ? error.message : 'Unknown delivery error';
      res.status(502).json({
        message: `Failed to send OTP. ${reason}`,
      });
      return;
    }

    res.status(200).json({
      message: `OTP sent to ${channel === OtpChannel.EMAIL ? 'email' : 'mobile'} successfully.`,
    });
  }),
);

userRouter.post(
  '/signup/verify-otp',
  rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  asyncHandler(async (req, res) => {
    const parsed = userSignupOtpVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const payload = parsed.data;
    const channel = payload.channel === 'EMAIL' ? OtpChannel.EMAIL : OtpChannel.MOBILE;
    const identifier = channel === OtpChannel.EMAIL ? payload.email : payload.mobile;

    if (!identifier) {
      res.status(400).json({ message: `${payload.channel === 'EMAIL' ? 'Email' : 'Mobile'} is required` });
      return;
    }

    const otpEntry = await prisma.signupOtp.findUnique({
      where: { channel_identifier: { channel, identifier } },
    });
    if (!otpEntry) {
      res.status(400).json({ message: 'OTP session not found. Please request OTP again.' });
      return;
    }
    if (otpEntry.consumedAt) {
      res.status(400).json({ message: 'OTP already used. Please request OTP again.' });
      return;
    }
    if (otpEntry.expiresAt.getTime() < Date.now()) {
      await prisma.signupOtp.delete({ where: { id: otpEntry.id } });
      res.status(400).json({ message: 'OTP expired. Please request OTP again.' });
      return;
    }
    if (otpEntry.attempts >= 5) {
      await prisma.signupOtp.delete({ where: { id: otpEntry.id } });
      res.status(429).json({ message: 'Too many invalid OTP attempts. Please request a new OTP.' });
      return;
    }
    if (hashOtp(payload.otp) !== otpEntry.otpHash) {
      await prisma.signupOtp.update({
        where: { id: otpEntry.id },
        data: { attempts: { increment: 1 } },
      });
      res.status(400).json({ message: 'Invalid OTP' });
      return;
    }

    const existingEmail = await prisma.customerUser.findUnique({ where: { email: otpEntry.email } });
    if (existingEmail) {
      await prisma.signupOtp.delete({ where: { id: otpEntry.id } });
      res.status(409).json({ message: 'Email already registered' });
      return;
    }
    const existingMobile = await prisma.customerUser.findFirst({ where: { mobile: otpEntry.mobile } });
    if (existingMobile) {
      await prisma.signupOtp.delete({ where: { id: otpEntry.id } });
      res.status(409).json({ message: 'Mobile number already registered' });
      return;
    }

    const user = await prisma.customerUser.create({
      data: {
        name: otpEntry.name,
        email: otpEntry.email,
        mobile: otpEntry.mobile,
        passwordHash: otpEntry.passwordHash,
      },
      select: { id: true, name: true, email: true, mobile: true },
    });
    await ensureReferralCodeForUser({
      userId: user.id,
      seed: user.name || user.email,
    });
    await prisma.signupOtp.delete({ where: { id: otpEntry.id } });

    const token = signUserToken({ userId: user.id, email: user.email, name: user.name });
    res.status(201).json({ token, user });
  }),
);

userRouter.post(
  '/login',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  asyncHandler(async (req, res) => {
    const parsed = userLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const { email, password } = parsed.data;
    const user = await prisma.customerUser.findUnique({ where: { email } });

    if (!user || !user.isActive || !(await verifyPassword(password, user.passwordHash))) {
      res.status(401).json({ message: 'Invalid credentials' });
      return;
    }

    await ensureReferralCodeForUser({
      userId: user.id,
      seed: user.name || user.email,
    });

    const token = signUserToken({ userId: user.id, email: user.email, name: user.name });
    res.status(200).json({
      token,
      user: { id: user.id, name: user.name, email: user.email, mobile: user.mobile, avatarUrl: user.avatarUrl },
    });
  }),
);

userRouter.post(
  '/oauth/google',
  rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  asyncHandler(async (req, res) => {
    if (!env.googleOAuthClientId) {
      res.status(400).json({ message: 'Google OAuth is not configured on server.' });
      return;
    }

    const parsed = userOauthLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    let providerUserId = '';
    let email = '';
    let name = '';
    let avatarUrl: string | undefined;

    if (parsed.data.idToken) {
      const ticket = await googleClient.verifyIdToken({
        idToken: parsed.data.idToken,
        audience: env.googleOAuthClientId,
      });
      const payload = ticket.getPayload();
      if (!payload?.sub || !payload.email) {
        res.status(400).json({ message: 'Google account did not provide required profile details.' });
        return;
      }
      providerUserId = payload.sub;
      email = payload.email.toLowerCase();
      name = payload.name ?? payload.email.split('@')[0] ?? 'Google User';
      avatarUrl = typeof payload.picture === 'string' ? payload.picture : undefined;
    } else if (parsed.data.accessToken) {
      const tokenInfoResponse = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(parsed.data.accessToken)}`
      );
      if (!tokenInfoResponse.ok) {
        res.status(401).json({ message: 'Invalid Google access token.' });
        return;
      }

      const tokenInfo = (await tokenInfoResponse.json()) as {
        aud?: string;
        sub?: string;
        email?: string;
        email_verified?: string;
      };

      if (
        tokenInfo.aud !== env.googleOAuthClientId ||
        !tokenInfo.sub ||
        !tokenInfo.email ||
        tokenInfo.email_verified !== 'true'
      ) {
        res.status(401).json({ message: 'Invalid Google account token details.' });
        return;
      }

      const userInfoResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${parsed.data.accessToken}` },
      });
      const userInfo = userInfoResponse.ok
        ? ((await userInfoResponse.json()) as { name?: string; picture?: string })
        : undefined;

      providerUserId = tokenInfo.sub;
      email = tokenInfo.email.toLowerCase();
      name = userInfo?.name ?? tokenInfo.email.split('@')[0] ?? 'Google User';
      avatarUrl = userInfo?.picture;
    }

    if (!providerUserId || !email) {
      res.status(400).json({ message: 'Google account did not provide required profile details.' });
      return;
    }

    const user = await upsertOauthUser({
      provider: 'GOOGLE',
      providerUserId,
      email,
      name,
      avatarUrl,
    });

    if (!user.isActive) {
      res.status(401).json({ message: 'Account is inactive' });
      return;
    }

    await ensureReferralCodeForUser({
      userId: user.id,
      seed: user.name || user.email,
    });

    const token = signUserToken({ userId: user.id, email: user.email, name: user.name });
    res
      .status(200)
      .json({ token, user: { id: user.id, name: user.name, email: user.email, mobile: user.mobile, avatarUrl: user.avatarUrl } });
  }),
);

userRouter.post(
  '/oauth/apple',
  rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  asyncHandler(async (req, res) => {
    if (!env.appleOAuthClientId) {
      res.status(400).json({ message: 'Apple OAuth is not configured on server.' });
      return;
    }

    const parsed = userOauthLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }
    if (!parsed.data.idToken) {
      res.status(400).json({ message: 'Apple idToken is required.' });
      return;
    }

    const verified = await jwtVerify(parsed.data.idToken, appleJwks, {
      issuer: 'https://appleid.apple.com',
      audience: env.appleOAuthClientId,
    });

    const payload = verified.payload;
    const providerUserId = typeof payload.sub === 'string' ? payload.sub : '';
    const email =
      typeof payload.email === 'string' && payload.email.includes('@')
        ? payload.email.toLowerCase()
        : `${providerUserId}@apple.local`;
    if (!providerUserId) {
      res.status(400).json({ message: 'Apple account did not provide required profile details.' });
      return;
    }

    const user = await upsertOauthUser({
      provider: 'APPLE',
      providerUserId,
      email,
      name: 'Apple User',
    });

    if (!user.isActive) {
      res.status(401).json({ message: 'Account is inactive' });
      return;
    }

    await ensureReferralCodeForUser({
      userId: user.id,
      seed: user.name || user.email,
    });

    const token = signUserToken({ userId: user.id, email: user.email, name: user.name });
    res
      .status(200)
      .json({ token, user: { id: user.id, name: user.name, email: user.email, mobile: user.mobile, avatarUrl: user.avatarUrl } });
  }),
);

userRouter.get(
  '/me',
  requireUser,
  asyncHandler(async (req, res) => {
    const current = await prisma.customerUser.findUnique({
      where: { id: req.customerUser!.id },
      select: {
        id: true,
        name: true,
        email: true,
        mobile: true,
        avatarUrl: true,
        loyaltyPoints: true,
      },
    });
    if (!current) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    const referralCode = await ensureReferralCodeForUser({
      userId: current.id,
      seed: current.name || current.email,
    });
    res.status(200).json({
      user: current,
      loyalty: {
        points: current.loyaltyPoints,
        referralCode,
      },
    });
  }),
);

userRouter.get(
  '/orders/:orderNumber/invoice',
  requireUser,
  asyncHandler(async (req, res) => {
    const orderNumber = String(req.params.orderNumber);

    const order = await prisma.order.findFirst({
      where: { orderNumber, userId: req.customerUser?.id },
    });

    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    if (
      order.status !== OrderStatus.PAID &&
      order.status !== OrderStatus.PACKED &&
      order.status !== OrderStatus.SHIPPED &&
      order.status !== OrderStatus.DELIVERED
    ) {
      res.status(400).json({ message: 'Invoice is available after payment confirmation.' });
      return;
    }

    const pdfBuffer = await renderInvoicePdfBuffer(orderNumber);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${orderNumber}-invoice.pdf"`);
    res.status(200).send(pdfBuffer);
  }),
);

userRouter.get(
  '/orders',
  requireUser,
  asyncHandler(async (req, res) => {
    const rawOrders = await prisma.order.findMany({
      where: { userId: req.customerUser?.id },
      include: {
        items: {
          include: {
            productVariant: {
              include: {
                product: {
                  select: {
                    imageUrl: true,
                  },
                },
              },
            },
          },
        },
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const unpaidPendingOrderIds = rawOrders
      .filter((order) => {
        if (order.status !== OrderStatus.PENDING) return false;
        const hasCapturedPayment = order.payments.some((payment) => payment.status === PaymentStatus.CAPTURED);
        if (hasCapturedPayment) return false;
        const hasRazorpayPayment = order.payments.some((payment) => payment.provider === 'RAZORPAY');
        if (!hasRazorpayPayment) return false;
        const hasOnlyRetryableStatuses = order.payments.every(
          (payment) =>
            payment.status === PaymentStatus.CREATED ||
            payment.status === PaymentStatus.AUTHORIZED ||
            payment.status === PaymentStatus.FAILED,
        );
        return hasOnlyRetryableStatuses;
      })
      .map((order) => order.id);

    if (unpaidPendingOrderIds.length > 0) {
      await Promise.all([
        prisma.order.updateMany({
          where: {
            id: { in: unpaidPendingOrderIds },
            status: OrderStatus.PENDING,
          },
          data: {
            status: OrderStatus.CANCELLED,
            cancellationReason: SYSTEM_CHECKOUT_AUTO_CLOSED_REASON,
            cancellationRequestedAt: new Date(),
            refundStatus: RefundStatus.NOT_APPLICABLE,
          },
        }),
        prisma.payment.updateMany({
          where: {
            orderId: { in: unpaidPendingOrderIds },
            status: { in: [PaymentStatus.CREATED, PaymentStatus.AUTHORIZED] },
          },
          data: {
            status: PaymentStatus.FAILED,
            rawPayload: {
              source: 'users-orders-auto-close',
              reasonCode: SYSTEM_CHECKOUT_AUTO_CLOSED_REASON,
            },
          },
        }),
        prisma.stockReservation.updateMany({
          where: {
            orderId: { in: unpaidPendingOrderIds },
            status: 'ACTIVE',
          },
          data: {
            status: 'CANCELLED',
          },
        }),
      ]);
    }

    const unpaidPendingOrderIdSet = new Set(unpaidPendingOrderIds);
    const orders = rawOrders
      .map((order) => {
        if (!unpaidPendingOrderIdSet.has(order.id)) return order;
        return {
          ...order,
          status: OrderStatus.CANCELLED,
          cancellationReason: SYSTEM_CHECKOUT_AUTO_CLOSED_REASON,
          cancellationRequestedAt: new Date(),
          refundStatus: RefundStatus.NOT_APPLICABLE,
          payments: order.payments.map((payment) => {
            if (payment.status !== PaymentStatus.CREATED && payment.status !== PaymentStatus.AUTHORIZED) {
              return payment;
            }
            return {
              ...payment,
              status: PaymentStatus.FAILED,
              rawPayload: {
                source: 'users-orders-auto-close',
                reasonCode: SYSTEM_CHECKOUT_AUTO_CLOSED_REASON,
              },
            };
          }),
        };
      })
      .filter(
        (order) =>
          !(
            order.status === OrderStatus.CANCELLED &&
            typeof order.cancellationReason === 'string' &&
            order.cancellationReason.startsWith(SYSTEM_CHECKOUT_CANCELLATION_PREFIX)
          ),
      );

    res.status(200).json({
      orders: orders.map((order) => ({
        ...order,
        items: order.items.map((item) => ({
          id: item.id,
          orderId: item.orderId,
          productVariantId: item.productVariantId,
          productName: item.productName,
          variantLabel: item.variantLabel,
          quantity: item.quantity,
          unitPricePaise: item.unitPricePaise,
          lineTotalPaise: item.lineTotalPaise,
          productImageUrl: item.productVariant?.product?.imageUrl ?? null,
        })),
      })),
    });
  }),
);

userRouter.get(
  '/loyalty',
  requireUser,
  asyncHandler(async (req, res) => {
    const user = await prisma.customerUser.findUnique({
      where: { id: req.customerUser!.id },
      select: {
        id: true,
        name: true,
        email: true,
        loyaltyPoints: true,
      },
    });
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    const referralCode = await ensureReferralCodeForUser({
      userId: user.id,
      seed: user.name || user.email,
    });
    const [ledgerEntries, referralEvents] = await Promise.all([
      prisma.loyaltyLedger.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.referralEvent.findMany({
        where: {
          OR: [{ referrerUserId: user.id }, { referredUserId: user.id }],
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    res.status(200).json({
      loyalty: {
        points: user.loyaltyPoints,
        referralCode,
        ledgerEntries,
        referralEvents,
      },
    });
  }),
);

userRouter.get(
  '/wishlist',
  requireUser,
  asyncHandler(async (req, res) => {
    const wishlist = await prisma.wishlistItem.findMany({
      where: { userId: req.customerUser!.id },
      orderBy: { createdAt: 'desc' },
      include: {
        productVariant: {
          include: {
            product: true,
          },
        },
      },
    });

    const items = wishlist.map((item) => ({
      variantId: item.productVariantId,
      addedAt: item.createdAt,
      variant: {
        id: item.productVariant.id,
        label: item.productVariant.label,
        quantityMl: item.productVariant.quantityMl,
        pricePaise: item.productVariant.pricePaise,
        comparePaise: item.productVariant.comparePaise,
      },
      product: {
        id: item.productVariant.product.id,
        slug: item.productVariant.product.slug,
        name: item.productVariant.product.name,
        imageUrl: item.productVariant.product.imageUrl,
        stockStatus: item.productVariant.product.stockStatus,
        stockQuantity: item.productVariant.product.stockQuantity,
      },
    }));

    res.status(200).json({ items });
  }),
);

userRouter.post(
  '/wishlist',
  requireUser,
  asyncHandler(async (req, res) => {
    const parsed = wishlistMutationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: parsed.data.variantId },
      include: { product: true },
    });
    if (!variant || !variant.isActive || !variant.product.isActive) {
      res.status(404).json({ message: 'Variant not found' });
      return;
    }

    await prisma.wishlistItem.upsert({
      where: {
        userId_productVariantId: {
          userId: req.customerUser!.id,
          productVariantId: parsed.data.variantId,
        },
      },
      update: {},
      create: {
        userId: req.customerUser!.id,
        productVariantId: parsed.data.variantId,
      },
    });

    res.status(201).json({ message: 'Added to wishlist' });
  }),
);

userRouter.delete(
  '/wishlist/:variantId',
  requireUser,
  asyncHandler(async (req, res) => {
    const variantId = String(req.params.variantId);
    await prisma.wishlistItem.deleteMany({
      where: {
        userId: req.customerUser!.id,
        productVariantId: variantId,
      },
    });
    res.status(204).send();
  }),
);

userRouter.get(
  '/saved-for-later',
  requireUser,
  asyncHandler(async (req, res) => {
    const items = await prisma.saveForLaterItem.findMany({
      where: { userId: req.customerUser!.id },
      orderBy: { updatedAt: 'desc' },
      include: {
        productVariant: {
          include: { product: true },
        },
      },
    });
    res.status(200).json({
      items: items.map((item) => ({
        variantId: item.productVariantId,
        quantity: item.quantity,
        updatedAt: item.updatedAt,
        variant: {
          id: item.productVariant.id,
          label: item.productVariant.label,
          quantityMl: item.productVariant.quantityMl,
          pricePaise: item.productVariant.pricePaise,
          comparePaise: item.productVariant.comparePaise,
        },
        product: {
          id: item.productVariant.product.id,
          slug: item.productVariant.product.slug,
          name: item.productVariant.product.name,
          imageUrl: item.productVariant.product.imageUrl,
          stockStatus: item.productVariant.product.stockStatus,
          stockQuantity: item.productVariant.product.stockQuantity,
        },
      })),
    });
  }),
);

userRouter.post(
  '/saved-for-later',
  requireUser,
  asyncHandler(async (req, res) => {
    const parsed = saveForLaterMutationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: parsed.data.variantId },
      include: { product: true },
    });
    if (!variant || !variant.isActive || !variant.product.isActive) {
      res.status(404).json({ message: 'Variant not found' });
      return;
    }

    await prisma.saveForLaterItem.upsert({
      where: {
        userId_productVariantId: {
          userId: req.customerUser!.id,
          productVariantId: parsed.data.variantId,
        },
      },
      update: {
        quantity: parsed.data.quantity,
      },
      create: {
        userId: req.customerUser!.id,
        productVariantId: parsed.data.variantId,
        quantity: parsed.data.quantity,
      },
    });

    res.status(201).json({ message: 'Saved for later' });
  }),
);

userRouter.patch(
  '/saved-for-later/:variantId',
  requireUser,
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        quantity: z.number().int().min(1).max(20),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }
    await prisma.saveForLaterItem.updateMany({
      where: {
        userId: req.customerUser!.id,
        productVariantId: String(req.params.variantId),
      },
      data: { quantity: parsed.data.quantity },
    });
    res.status(200).json({ message: 'Saved item quantity updated' });
  }),
);

userRouter.delete(
  '/saved-for-later/:variantId',
  requireUser,
  asyncHandler(async (req, res) => {
    await prisma.saveForLaterItem.deleteMany({
      where: {
        userId: req.customerUser!.id,
        productVariantId: String(req.params.variantId),
      },
    });
    res.status(204).send();
  }),
);

userRouter.post(
  '/orders/:orderNumber/returns',
  requireUser,
  asyncHandler(async (req, res) => {
    const parsed = returnRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const orderNumber = String(req.params.orderNumber);
    const order = await prisma.order.findFirst({
      where: {
        orderNumber,
        userId: req.customerUser!.id,
      },
      select: {
        id: true,
        status: true,
      },
    });
    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }
    if (order.status !== OrderStatus.DELIVERED) {
      res.status(400).json({ message: 'Returns are available only after delivery.' });
      return;
    }

    const existing = await prisma.returnRequest.findUnique({
      where: {
        orderId_userId: {
          orderId: order.id,
          userId: req.customerUser!.id,
        },
      },
      select: { id: true },
    });
    if (existing) {
      res.status(409).json({ message: 'Return request already exists for this order.' });
      return;
    }

    const request = await prisma.returnRequest.create({
      data: {
        orderId: order.id,
        userId: req.customerUser!.id,
        reason: parsed.data.reason,
        details: parsed.data.details,
        status: 'REQUESTED',
        refundStatus: 'NOT_APPLICABLE',
      },
    });

    res.status(201).json({ request });
  }),
);

userRouter.get(
  '/returns',
  requireUser,
  asyncHandler(async (req, res) => {
    const requests = await prisma.returnRequest.findMany({
      where: { userId: req.customerUser!.id },
      include: {
        order: {
          select: {
            orderNumber: true,
            status: true,
            totalPaise: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json({ requests });
  }),
);

userRouter.post(
  '/cart/heartbeat',
  requireUser,
  asyncHandler(async (req, res) => {
    const parsed = cartHeartbeatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    await prisma.marketingEvent.create({
      data: {
        type: 'ABANDONED_CART_HEARTBEAT',
        userId: req.customerUser!.id,
        payload: {
          itemsCount: parsed.data.itemsCount,
          subtotalPaise: parsed.data.subtotalPaise,
          capturedAt: new Date().toISOString(),
        },
      },
    });
    res.status(200).json({ ok: true });
  }),
);

