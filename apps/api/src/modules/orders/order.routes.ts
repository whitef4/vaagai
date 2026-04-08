import crypto from 'node:crypto';

import {
  OrderStatus,
  PaymentStatus,
  Prisma,
  RefundStatus,
} from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';

import { env } from '../../env.js';
import { requireAdmin } from '../../middleware/require-admin.js';
import { requireUser } from '../../middleware/require-user.js';
import { prisma } from '../../lib/prisma.js';
import { razorpay } from '../../lib/razorpay.js';
import { writeAuditLog } from '../../lib/audit.js';
import { recordOperationalAlert } from '../../lib/observability.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { renderInvoicePdfBuffer } from './invoice.service.js';
import {
  adminCancellationDecisionSchema,
  adminOrderStatusSchema,
  adminRefundSchema,
  adminTrackingSchema,
  cancellationRequestSchema,
  checkoutIntentSchema,
  paymentVerifySchema,
} from './order.schemas.js';
import { markOrderPaidAndNotify } from './payment-success.service.js';

export const orderRouter = Router();
export const paymentRouter = Router();
export const adminOrderRouter = Router();

const GST_PERCENTAGE = 5;
const SHIPPING_FLAT_PAISE = 6500;
const FREE_SHIPPING_MIN_PAISE = 150000;
const OFFER_THRESHOLD_PAISE = 100000;
const OFFER_DISCOUNT_PERCENT = 10;
const MAX_REFERRAL_DISCOUNT_PAISE = 20000;
const SYSTEM_CHECKOUT_CANCELLATION_PREFIX = 'SYSTEM_CHECKOUT_';
const SYSTEM_CHECKOUT_CANCELLATION_REASONS = {
  ABANDONED_BY_USER: `${SYSTEM_CHECKOUT_CANCELLATION_PREFIX}ABANDONED_BY_USER`,
  PAYMENT_NOT_SUCCESSFUL: `${SYSTEM_CHECKOUT_CANCELLATION_PREFIX}PAYMENT_NOT_SUCCESSFUL`,
  AUTO_CLOSED_ON_ADMIN_SYNC: `${SYSTEM_CHECKOUT_CANCELLATION_PREFIX}AUTO_CLOSED_ON_ADMIN_SYNC`,
} as const;
const isSystemCheckoutCancellation = (reason: string | null | undefined) =>
  typeof reason === 'string' && reason.startsWith(SYSTEM_CHECKOUT_CANCELLATION_PREFIX);

const deliveryDateToRange = (value: string | undefined) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const max = new Date(now);
  max.setDate(max.getDate() + 30);
  if (date < now || date > max) return null;
  return date;
};

const adminReturnUpdateSchema = z.object({
  status: z
    .enum(['REQUESTED', 'APPROVED', 'REJECTED', 'PICKUP_SCHEDULED', 'RECEIVED', 'COMPLETED'])
    .optional(),
  refundStatus: z.enum(['NOT_APPLICABLE', 'REFUND_INITIATED', 'REFUNDED']).optional(),
  adminNote: z.string().trim().max(300).optional(),
  pickupDate: z.string().trim().optional(),
  trackingCode: z.string().trim().max(120).optional(),
});

const parseDateAtBoundary = (value: string | undefined, boundary: 'start' | 'end') => {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  if (boundary === 'start') {
    date.setHours(0, 0, 0, 0);
  } else {
    date.setHours(23, 59, 59, 999);
  }
  return date;
};

const isTamilNaduAddress = (state: string, pincode: string) => {
  const normalized = state.toLowerCase().replace(/\s+/g, '');
  return (normalized === 'tamilnadu' || normalized === 'tn') && pincode.startsWith('6');
};

const toOrderNumber = () => {
  const stamp = Date.now().toString().slice(-8);
  const random = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `VFG${stamp}${random}`;
};

const verifyPaymentSignature = (payload: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}) => {
  const generatedSignature = crypto
    .createHmac('sha256', env.razorpayKeySecret)
    .update(`${payload.razorpayOrderId}|${payload.razorpayPaymentId}`)
    .digest('hex');

  const generated = Buffer.from(generatedSignature, 'utf8');
  const received = Buffer.from(payload.razorpaySignature, 'utf8');
  if (generated.length !== received.length) return false;

  return crypto.timingSafeEqual(generated, received);
};

const isSuccessfulGatewayPaymentStatus = (status: string | undefined) => {
  if (!status) return false;
  return status === 'authorized' || status === 'captured';
};

const getTransactionId = (
  payments: Array<{ providerPaymentId: string | null; paidAt: Date | null; createdAt: Date }>,
) => {
  const sortedPayments = [...payments].sort(
    (a, b) => (b.paidAt ?? b.createdAt).getTime() - (a.paidAt ?? a.createdAt).getTime(),
  );
  const paymentWithTransaction = sortedPayments.find(
    (payment) =>
      typeof payment.providerPaymentId === 'string' &&
      payment.providerPaymentId.length > 0 &&
      !payment.providerPaymentId.startsWith('pending_'),
  );
  return paymentWithTransaction?.providerPaymentId ?? '';
};

const normalizeReferralCode = (value: string) =>
  value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 16);

const normalizeCancellationNote = (value: string | null | undefined) =>
  value
    ? value
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, 180)
    : '';

const buildSystemCancellationReason = (reasonCode: string, note?: string | null) => {
  const normalizedNote = normalizeCancellationNote(note);
  return normalizedNote ? `${reasonCode}: ${normalizedNote}` : reasonCode;
};

const closeUnpaidCheckoutIntent = async (payload: {
  orderId: string;
  userId?: string;
  reasonCode: string;
  note?: string | null;
}) => {
  return prisma.$transaction(async (tx) => {
    const where: Prisma.OrderWhereInput = { id: payload.orderId };
    if (payload.userId) {
      where.userId = payload.userId;
    }

    const order = await tx.order.findFirst({
      where,
      include: {
        payments: {
          select: {
            status: true,
          },
        },
      },
    });

    if (!order) {
      return { outcome: 'NOT_FOUND' as const };
    }

    const hasCapturedPayment = order.payments.some((payment) => payment.status === PaymentStatus.CAPTURED);
    if (hasCapturedPayment || order.status !== OrderStatus.PENDING) {
      return { outcome: 'UNCHANGED' as const, orderId: order.id, status: order.status };
    }

    const cancellationReason = buildSystemCancellationReason(payload.reasonCode, payload.note);

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.CANCELLED,
        cancellationReason,
        cancellationRequestedAt: new Date(),
        refundStatus: RefundStatus.NOT_APPLICABLE,
      },
    });

    await tx.payment.updateMany({
      where: {
        orderId: order.id,
        status: {
          in: [PaymentStatus.CREATED, PaymentStatus.AUTHORIZED],
        },
      },
      data: {
        status: PaymentStatus.FAILED,
        rawPayload: {
          source: 'checkout-intent-close',
          reasonCode: payload.reasonCode,
          note: normalizeCancellationNote(payload.note),
        },
      },
    });

    await tx.stockReservation.updateMany({
      where: {
        orderId: order.id,
        status: 'ACTIVE',
      },
      data: {
        status: 'CANCELLED',
      },
    });

    await tx.marketingEvent.create({
      data: {
        type: 'CHECKOUT_INTENT_CLOSED',
        status: 'PROCESSED',
        userId: order.userId ?? undefined,
        orderId: order.id,
        payload: {
          reasonCode: payload.reasonCode,
        },
      },
    });

    return { outcome: 'CANCELLED' as const, orderId: order.id, status: OrderStatus.CANCELLED };
  });
};

const closeStalePendingCheckoutIntents = async (reasonCode: string) => {
  const staleOrders = await prisma.order.findMany({
    where: {
      status: OrderStatus.PENDING,
      payments: {
        some: { provider: 'RAZORPAY' },
        none: { status: PaymentStatus.CAPTURED },
        every: {
          status: {
            in: [PaymentStatus.CREATED, PaymentStatus.AUTHORIZED, PaymentStatus.FAILED],
          },
        },
      },
    },
    select: { id: true },
    take: 250,
  });

  if (staleOrders.length === 0) return 0;

  await Promise.all(
    staleOrders.map((order) =>
      closeUnpaidCheckoutIntent({
        orderId: order.id,
        reasonCode,
      }),
    ),
  );

  return staleOrders.length;
};

const releaseExpiredReservations = async () => {
  await prisma.stockReservation.updateMany({
    where: {
      status: 'ACTIVE',
      expiresAt: { lt: new Date() },
    },
    data: {
      status: 'EXPIRED',
    },
  });
};

const getReservedQuantityByProduct = async (productIds: string[]) => {
  if (productIds.length === 0) return new Map<string, number>();
  await releaseExpiredReservations();
  const rows = await prisma.stockReservationItem.findMany({
    where: {
      productId: { in: productIds },
      stockReservation: {
        status: 'ACTIVE',
        expiresAt: { gt: new Date() },
      },
    },
    select: {
      productId: true,
      quantity: true,
    },
  });
  const reservedByProduct = new Map<string, number>();
  for (const row of rows) {
    reservedByProduct.set(row.productId, (reservedByProduct.get(row.productId) ?? 0) + row.quantity);
  }
  return reservedByProduct;
};

const checkServiceablePincode = async (pincode: string) => {
  const serviceableCount = await prisma.serviceablePincode.count({
    where: { isActive: true },
  });
  if (serviceableCount === 0) {
    return pincode.startsWith('6');
  }
  const match = await prisma.serviceablePincode.findFirst({
    where: {
      pincode,
      isActive: true,
    },
    select: { id: true },
  });
  return Boolean(match);
};

orderRouter.get(
  '/delivery-options',
  asyncHandler(async (req, res) => {
    const pincode = String(req.query.pincode ?? '').trim();
    if (!/^\d{6}$/.test(pincode)) {
      res.status(400).json({ message: 'Valid 6-digit pincode is required.' });
      return;
    }

    const serviceable = await checkServiceablePincode(pincode);
    const slots = await prisma.deliverySlot.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
      select: { id: true, label: true, startTime: true, endTime: true },
    });
    const availableDates = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() + index + 1);
      return date.toISOString().slice(0, 10);
    });

    res.status(200).json({
      serviceable,
      slots,
      availableDates,
    });
  }),
);

orderRouter.post(
  '/checkout-intent',
  requireUser,
  asyncHandler(async (req, res) => {
    const parsed = checkoutIntentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const payload = parsed.data;

    if (!isTamilNaduAddress(payload.state, payload.pincode)) {
      res.status(400).json({ message: 'Delivery is currently available only within Tamil Nadu.' });
      return;
    }
    if (!(await checkServiceablePincode(payload.pincode))) {
      res.status(400).json({ message: 'This pincode is not serviceable yet.' });
      return;
    }

    const deliveryDate = deliveryDateToRange(payload.deliveryDate);
    if (payload.deliveryDate && !deliveryDate) {
      res.status(400).json({ message: 'Invalid delivery date. Please choose a date within the next 30 days.' });
      return;
    }

    let deliverySlot: { id: string; label: string } | null = null;
    if (payload.deliverySlotId) {
      deliverySlot = await prisma.deliverySlot.findFirst({
        where: { id: payload.deliverySlotId, isActive: true },
        select: { id: true, label: true },
      });
      if (!deliverySlot) {
        res.status(400).json({ message: 'Selected delivery slot is unavailable.' });
        return;
      }
    }

    const variantIds = payload.items.map((item) => item.variantId);
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds }, isActive: true, product: { isActive: true } },
      include: { product: true },
    });

    if (variants.length !== variantIds.length) {
      res.status(400).json({ message: 'One or more products are unavailable.' });
      return;
    }

    const variantById = new Map(variants.map((variant) => [variant.id, variant]));
    const requestedByProductId = new Map<string, number>();
    for (const item of payload.items) {
      const variant = variantById.get(item.variantId);
      if (!variant) continue;
      requestedByProductId.set(
        variant.productId,
        (requestedByProductId.get(variant.productId) ?? 0) + item.quantity,
      );
    }
    const reservedByProductId = await getReservedQuantityByProduct(Array.from(requestedByProductId.keys()));
    const checkedProducts = new Set<string>();
    for (const variant of variants) {
      if (checkedProducts.has(variant.productId)) continue;
      const requested = requestedByProductId.get(variant.productId) ?? 0;
      if (requested <= 0) continue;
      const reserved = reservedByProductId.get(variant.productId) ?? 0;
      const available = Math.max(variant.product.stockQuantity - reserved, 0);
      if (variant.product.stockStatus !== 'IN_STOCK' || available < requested) {
        res.status(400).json({
          message: `${variant.product.name} has only ${available} units left.`,
        });
        return;
      }
      checkedProducts.add(variant.productId);
    }

    let subtotalPaise = 0;

    const lineItems = payload.items.map((item) => {
      const variant = variantById.get(item.variantId);
      if (!variant) throw new Error('Variant mapping failure');
      const lineTotalPaise = variant.pricePaise * item.quantity;
      subtotalPaise += lineTotalPaise;
      return {
        productVariantId: variant.id,
        productName: variant.product.name,
        variantLabel: variant.label,
        quantity: item.quantity,
        unitPricePaise: variant.pricePaise,
        lineTotalPaise,
      };
    });

    const offerDiscountPaise =
      subtotalPaise >= OFFER_THRESHOLD_PAISE
        ? Math.round((subtotalPaise * OFFER_DISCOUNT_PERCENT) / 100)
        : 0;

    let referralDiscountPaise = 0;
    let referralCodeUsed: string | null = null;
    if (payload.referralCode && req.customerUser?.id) {
      const normalizedReferralCode = normalizeReferralCode(payload.referralCode);
      if (normalizedReferralCode) {
        const [referralCode, existingPaidOrder] = await Promise.all([
          prisma.referralCode.findFirst({
            where: {
              code: normalizedReferralCode,
              isActive: true,
            },
            select: { code: true, userId: true },
          }),
          prisma.order.findFirst({
            where: {
              userId: req.customerUser.id,
              status: { in: [OrderStatus.PAID, OrderStatus.PACKED, OrderStatus.SHIPPED, OrderStatus.DELIVERED] },
            },
            select: { id: true },
          }),
        ]);

        if (referralCode && referralCode.userId !== req.customerUser.id && !existingPaidOrder) {
          const configuredPercent = Number.isFinite(env.referralDiscountPercent)
            ? env.referralDiscountPercent
            : 5;
          const configuredMax = Number.isFinite(env.referralDiscountMaxPaise)
            ? env.referralDiscountMaxPaise
            : MAX_REFERRAL_DISCOUNT_PAISE;
          referralDiscountPaise = Math.min(
            Math.round((subtotalPaise * configuredPercent) / 100),
            configuredMax,
          );
          referralCodeUsed = referralCode.code;
        }
      }
    }

    const discountedSubtotalPaise = Math.max(subtotalPaise - offerDiscountPaise - referralDiscountPaise, 0);
    const gstPaise = Math.round((discountedSubtotalPaise * GST_PERCENTAGE) / 100);
    const shippingPaise = subtotalPaise >= FREE_SHIPPING_MIN_PAISE ? 0 : SHIPPING_FLAT_PAISE;
    const totalPaise = discountedSubtotalPaise + gstPaise + shippingPaise;
    const orderNumber = toOrderNumber();

    let razorpayOrder: { id: string };
    try {
      razorpayOrder = await razorpay.orders.create({
        amount: totalPaise,
        currency: 'INR',
        receipt: orderNumber,
        notes: { orderNumber },
      });
    } catch (error) {
      const gatewayMessage =
        (error as { error?: { description?: string } })?.error?.description ??
        (error as Error)?.message ??
        'Unable to create payment order';
      res.status(502).json({
        message: `Payment gateway error: ${gatewayMessage}. Please verify Razorpay key configuration.`,
      });
      return;
    }

    const order = await prisma.order.create({
      data: {
        orderNumber,
        userId: req.customerUser?.id,
        customerName: payload.customerName,
        customerMobile: payload.customerMobile,
        customerEmail: payload.customerEmail,
        addressLine1: payload.addressLine1,
        addressLine2: payload.addressLine2,
        landmark: payload.landmark,
        city: payload.city,
        district: payload.district,
        state: payload.state,
        pincode: payload.pincode,
        status: OrderStatus.PENDING,
        subtotalPaise,
        offerDiscountPaise,
        referralDiscountPaise,
        gstPaise,
        shippingPaise,
        totalPaise,
        referralCodeUsed,
        deliveryDate: deliveryDate ?? undefined,
        deliverySlotId: deliverySlot?.id,
        deliverySlotLabel: deliverySlot?.label,
        items: { create: lineItems },
        payments: {
          create: {
            provider: 'RAZORPAY',
            providerOrderId: razorpayOrder.id,
            providerPaymentId: `pending_${razorpayOrder.id}`,
            amountPaise: totalPaise,
            status: PaymentStatus.CREATED,
          },
        },
      },
    });

    const reservationExpiresAt = new Date(
      Date.now() + Math.max(5, Math.floor(env.stockReservationMinutes || 15)) * 60 * 1000,
    );
    await prisma.stockReservation.create({
      data: {
        orderId: order.id,
        status: 'ACTIVE',
        expiresAt: reservationExpiresAt,
        items: {
          create: Array.from(requestedByProductId.entries()).map(([productId, quantity]) => ({
            productId,
            quantity,
          })),
        },
      },
    });

    await prisma.marketingEvent.create({
      data: {
        type: 'CHECKOUT_INTENT_CREATED',
        status: 'PENDING',
        userId: req.customerUser?.id,
        orderId: order.id,
        payload: {
          reservationExpiresAt: reservationExpiresAt.toISOString(),
          pincode: payload.pincode,
          deliverySlotId: deliverySlot?.id ?? null,
        },
      },
    });

    res.status(201).json({
      orderId: order.id,
      orderNumber: order.orderNumber,
      amountPaise: totalPaise,
      subtotalPaise,
      offerDiscountPaise,
      referralDiscountPaise,
      gstPaise,
      shippingPaise,
      deliveryDate: deliveryDate?.toISOString() ?? null,
      deliverySlotLabel: deliverySlot?.label ?? null,
      stockReservationExpiresAt: reservationExpiresAt.toISOString(),
      currency: 'INR',
      razorpayOrderId: razorpayOrder.id,
      razorpayKeyId: env.razorpayKeyId,
    });
  }),
);

orderRouter.post(
  '/checkout-intent/:orderId/abandon',
  requireUser,
  asyncHandler(async (req, res) => {
    const orderId = String(req.params.orderId ?? '').trim();
    if (!/^[a-f\d]{24}$/i.test(orderId)) {
      res.status(400).json({ message: 'Invalid order id.' });
      return;
    }

    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    const result = await closeUnpaidCheckoutIntent({
      orderId,
      userId: req.customerUser?.id,
      reasonCode: SYSTEM_CHECKOUT_CANCELLATION_REASONS.ABANDONED_BY_USER,
      note: reason,
    });

    if (result.outcome === 'NOT_FOUND') {
      res.status(404).json({ message: 'Checkout intent not found.' });
      return;
    }

    res.status(200).json({
      message:
        result.outcome === 'CANCELLED'
          ? 'Checkout intent cancelled.'
          : 'Checkout intent already completed.',
      status: result.status,
    });
  }),
);

paymentRouter.post(
  '/verify',
  requireUser,
  asyncHandler(async (req, res) => {
    const parsed = paymentVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const payload = parsed.data;
    if (!verifyPaymentSignature(payload)) {
      await prisma.auditLog.create({
        data: {
          action: 'PAYMENT_VERIFY_FAILED',
          entityType: 'Payment',
          entityId: null,
          ipAddress: req.ip,
          userAgent: req.header('user-agent'),
          payload,
        },
      });
      await recordOperationalAlert({
        source: 'payments-verify',
        level: 'WARN',
        message: 'Payment verification signature failed',
        payload: {
          orderId: payload.orderId,
          razorpayOrderId: payload.razorpayOrderId,
        },
      });
      res.status(400).json({ message: 'Invalid payment signature' });
      return;
    }

    const payment = await prisma.payment.findFirst({
      where: { orderId: payload.orderId, providerOrderId: payload.razorpayOrderId },
      include: { order: true },
    });

    if (!payment) {
      res.status(404).json({ message: 'Payment record not found' });
      return;
    }

    if (payment.order.userId && payment.order.userId !== req.customerUser?.id) {
      res.status(403).json({ message: 'Payment does not belong to this user.' });
      return;
    }

    let gatewayPayment: {
      id?: string;
      order_id?: string;
      amount?: number;
      currency?: string;
      status?: string;
      method?: string;
      wallet?: string;
      vpa?: string;
      bank?: string;
      upi?: { vpa?: string };
      card?: {
        network?: string;
        type?: string;
        last4?: string;
        issuer?: string;
      };
      acquirer_data?: Record<string, unknown>;
    };
    try {
      gatewayPayment = (await razorpay.payments.fetch(payload.razorpayPaymentId)) as {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
        method?: string;
        wallet?: string;
        vpa?: string;
        bank?: string;
        upi?: { vpa?: string };
        card?: {
          network?: string;
          type?: string;
          last4?: string;
          issuer?: string;
        };
        acquirer_data?: Record<string, unknown>;
      };
    } catch (error) {
      const gatewayMessage =
        (error as { error?: { description?: string } })?.error?.description ??
        (error as Error)?.message ??
        'Unable to validate payment with Razorpay';
      res.status(502).json({ message: `Gateway verification failed: ${gatewayMessage}` });
      return;
    }

    if (gatewayPayment.order_id !== payload.razorpayOrderId || gatewayPayment.id !== payload.razorpayPaymentId) {
      res.status(400).json({ message: 'Payment verification mismatch from gateway response.' });
      return;
    }

    if (gatewayPayment.amount !== payment.amountPaise || gatewayPayment.currency !== 'INR') {
      res.status(400).json({ message: 'Payment amount mismatch.' });
      return;
    }

    if (!isSuccessfulGatewayPaymentStatus(gatewayPayment.status)) {
      await closeUnpaidCheckoutIntent({
        orderId: payment.orderId,
        reasonCode: SYSTEM_CHECKOUT_CANCELLATION_REASONS.PAYMENT_NOT_SUCCESSFUL,
        note: `Gateway status: ${gatewayPayment.status ?? 'unknown'}`,
      });
      res.status(400).json({ message: `Payment is not successful yet (${gatewayPayment.status ?? 'unknown'}).` });
      return;
    }

    const paidOrder = await markOrderPaidAndNotify({
      paymentId: payment.id,
      providerPaymentId: payload.razorpayPaymentId,
      providerSignature: payload.razorpaySignature,
      rawPayload: {
        verifyPayload: payload,
        gatewayPayment: {
          id: gatewayPayment.id,
          order_id: gatewayPayment.order_id,
          amount: gatewayPayment.amount,
          currency: gatewayPayment.currency,
          status: gatewayPayment.status,
          method: gatewayPayment.method,
          wallet: gatewayPayment.wallet,
          vpa: gatewayPayment.vpa ?? gatewayPayment.upi?.vpa,
          bank: gatewayPayment.bank,
          card: gatewayPayment.card,
          acquirer_data: gatewayPayment.acquirer_data,
        },
      },
    });
    await prisma.auditLog.create({
      data: {
        action: 'PAYMENT_VERIFIED',
        entityType: 'Order',
        entityId: paidOrder.id,
        ipAddress: req.ip,
        userAgent: req.header('user-agent'),
        payload: { orderNumber: paidOrder.orderNumber },
      },
    });

    res.status(200).json({
      message: 'Payment verified successfully',
      orderId: paidOrder.id,
      orderNumber: paidOrder.orderNumber,
      status: paidOrder.status,
    });
  }),
);

orderRouter.get(
  '/track/:orderNumber',
  asyncHandler(async (req, res) => {
    const orderNumber = String(req.params.orderNumber);
    const mobile = String(req.query.mobile ?? '').trim();

    if (!/^[6-9]\d{9}$/.test(mobile)) {
      res.status(400).json({ message: 'Mobile number is required for order lookup.' });
      return;
    }

    const order = await prisma.order.findFirst({
      where: { orderNumber, customerMobile: mobile },
      include: {
        items: true,
        invoice: true,
      },
    });

    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    res.status(200).json({ order });
  }),
);

orderRouter.post(
  '/track/:orderNumber/cancel-request',
  asyncHandler(async (req, res) => {
    const orderNumber = String(req.params.orderNumber);
    const mobile = String(req.query.mobile ?? '').trim();
    const parsed = cancellationRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const order = await prisma.order.findFirst({
      where: { orderNumber, customerMobile: mobile },
    });

    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    if (
      order.status === OrderStatus.SHIPPED ||
      order.status === OrderStatus.DELIVERED ||
      order.status === OrderStatus.CANCELLED
    ) {
      res.status(400).json({ message: 'Cancellation is not available at this stage.' });
      return;
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        cancellationReason: parsed.data.reason,
        cancellationRequestedAt: new Date(),
      },
    });

    res.status(200).json({ message: 'Cancellation request submitted.', order: updated });
  }),
);

orderRouter.get(
  '/track/:orderNumber/invoice',
  asyncHandler(async (req, res) => {
    const orderNumber = String(req.params.orderNumber);
    const mobile = String(req.query.mobile ?? '').trim();

    const order = await prisma.order.findFirst({
      where: { orderNumber, customerMobile: mobile },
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

adminOrderRouter.get(
  '/all',
  requireAdmin,
  asyncHandler(async (req, res) => {
    await closeStalePendingCheckoutIntents(
      SYSTEM_CHECKOUT_CANCELLATION_REASONS.AUTO_CLOSED_ON_ADMIN_SYNC,
    );

    const status = req.query.status ? String(req.query.status) : undefined;
    const query = req.query.q ? String(req.query.q).trim() : '';
    const sort = req.query.sort === 'oldest' ? 'asc' : 'desc';
    const dateFrom = parseDateAtBoundary(
      req.query.dateFrom ? String(req.query.dateFrom) : undefined,
      'start',
    );
    const dateTo = parseDateAtBoundary(
      req.query.dateTo ? String(req.query.dateTo) : undefined,
      'end',
    );
    const limitRaw = Number(req.query.limit ?? 0);
    const take = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : undefined;

    const where: Prisma.OrderWhereInput = {
      status: status as OrderStatus | undefined,
      createdAt:
        dateFrom || dateTo
          ? {
              gte: dateFrom,
              lte: dateTo,
            }
          : undefined,
    };

    if (query) {
      where.OR = [
        { orderNumber: { contains: query } },
        { customerName: { contains: query } },
        { customerMobile: { contains: query } },
        { customerEmail: { contains: query } },
      ];
    }

    const rawOrders = await prisma.order.findMany({
      where,
      include: {
        items: {
          include: {
            productVariant: {
              select: {
                product: {
                  select: {
                    name: true,
                    imageUrl: true,
                  },
                },
              },
            },
          },
        },
        payments: true,
      },
      orderBy: { createdAt: sort },
      take,
    });

    const orders = rawOrders
      .filter((order) => !isSystemCheckoutCancellation(order.cancellationReason))
      .map((order) => ({
        ...order,
        items: order.items.map((item) => ({
          id: item.id,
          productName: item.productVariant?.product.name ?? item.productName,
          variantLabel: item.variantLabel,
          quantity: item.quantity,
          unitPricePaise: item.unitPricePaise,
          lineTotalPaise: item.lineTotalPaise,
          productImageUrl: item.productVariant?.product.imageUrl ?? null,
        })),
      }));

    res.status(200).json({ orders });
  }),
);

adminOrderRouter.patch(
  '/:orderId/status',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = adminOrderStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const order = await prisma.order.update({
      where: { id: String(req.params.orderId) },
      data: { status: parsed.data.status as OrderStatus },
    });
    await writeAuditLog({
      req,
      action: 'ORDER_STATUS_UPDATE',
      entityType: 'Order',
      entityId: order.id,
      payload: { status: order.status },
    });

    res.status(200).json({ order });
  }),
);

adminOrderRouter.patch(
  '/:orderId/tracking',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = adminTrackingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const order = await prisma.order.update({
      where: { id: String(req.params.orderId) },
      data: {
        courierTrackingUrl: parsed.data.orderId,
        status: OrderStatus.SHIPPED,
      },
    });
    await writeAuditLog({
      req,
      action: 'ORDER_TRACKING_UPDATE',
      entityType: 'Order',
      entityId: order.id,
      payload: { orderId: order.courierTrackingUrl },
    });

    res.status(200).json({ order });
  }),
);

adminOrderRouter.patch(
  '/:orderId/cancellation',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = adminCancellationDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const orderId = String(req.params.orderId);
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      res.status(404).json({ message: 'Order not found' });
      return;
    }

    if (parsed.data.decision === 'APPROVE') {
      const updated = await prisma.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.CANCELLED,
          refundStatus:
            order.status === OrderStatus.PAID || order.status === OrderStatus.PACKED
              ? RefundStatus.MANUAL_INITIATED
              : RefundStatus.NOT_APPLICABLE,
          notes: parsed.data.note ?? order.notes,
        },
      });
      await writeAuditLog({
        req,
        action: 'ORDER_CANCELLATION_APPROVED',
        entityType: 'Order',
        entityId: updated.id,
      });
      res.status(200).json({ order: updated });
      return;
    }

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        cancellationReason: null,
        cancellationRequestedAt: null,
        notes: parsed.data.note ?? order.notes,
      },
    });
    await writeAuditLog({
      req,
      action: 'ORDER_CANCELLATION_REJECTED',
      entityType: 'Order',
      entityId: updated.id,
    });
    res.status(200).json({ order: updated });
  }),
);

adminOrderRouter.patch(
  '/:orderId/refund',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = adminRefundSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const order = await prisma.order.update({
      where: { id: String(req.params.orderId) },
      data: { refundStatus: parsed.data.refundStatus as RefundStatus },
    });
    await writeAuditLog({
      req,
      action: 'ORDER_REFUND_STATUS_UPDATE',
      entityType: 'Order',
      entityId: order.id,
      payload: { refundStatus: order.refundStatus },
    });

    res.status(200).json({ order });
  }),
);

adminOrderRouter.get(
  '/returns',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    const where: Prisma.ReturnRequestWhereInput = {};
    if (status) where.status = status as unknown as Prisma.ReturnRequestWhereInput['status'];
    const requests = await prisma.returnRequest.findMany({
      where,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            totalPaise: true,
            customerName: true,
            customerMobile: true,
            customerEmail: true,
          },
        },
        user: {
          select: { id: true, name: true, email: true, mobile: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json({ requests });
  }),
);

adminOrderRouter.patch(
  '/returns/:returnRequestId',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = adminReturnUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }
    const returnRequestId = String(req.params.returnRequestId);
    const pickupDate =
      parsed.data.pickupDate && parsed.data.pickupDate.trim().length > 0
        ? new Date(parsed.data.pickupDate)
        : undefined;

    const updated = await prisma.returnRequest.update({
      where: { id: returnRequestId },
      data: {
        status: parsed.data.status ?? undefined,
        refundStatus: parsed.data.refundStatus ?? undefined,
        adminNote: parsed.data.adminNote,
        pickupDate:
          pickupDate && !Number.isNaN(pickupDate.getTime())
            ? pickupDate
            : parsed.data.pickupDate === ''
              ? null
              : undefined,
        trackingCode: parsed.data.trackingCode,
      },
    });
    await writeAuditLog({
      req,
      action: 'RETURN_REQUEST_UPDATE',
      entityType: 'ReturnRequest',
      entityId: updated.id,
      payload: {
        status: updated.status,
        refundStatus: updated.refundStatus,
      },
    });
    res.status(200).json({ request: updated });
  }),
);

adminOrderRouter.get(
  '/delivery/config',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const [slots, pincodes] = await Promise.all([
      prisma.deliverySlot.findMany({
        orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
      }),
      prisma.serviceablePincode.findMany({
        where: { isActive: true },
        orderBy: { pincode: 'asc' },
      }),
    ]);
    res.status(200).json({ slots, pincodes });
  }),
);

adminOrderRouter.put(
  '/delivery/slots',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        slots: z.array(
          z.object({
            id: z.string().regex(/^[a-f\d]{24}$/i).optional(),
            label: z.string().trim().min(2).max(80),
            startTime: z.string().trim().regex(/^\d{2}:\d{2}$/),
            endTime: z.string().trim().regex(/^\d{2}:\d{2}$/),
            sortOrder: z.number().int().min(0).max(1000).default(0),
            isActive: z.boolean().default(true),
          }),
        ),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const incomingIds = parsed.data.slots.map((slot) => slot.id).filter(Boolean) as string[];
    await prisma.$transaction(async (trx) => {
      if (incomingIds.length > 0) {
        await trx.deliverySlot.updateMany({
          where: { id: { notIn: incomingIds } },
          data: { isActive: false },
        });
      }

      for (const slot of parsed.data.slots) {
        if (slot.id) {
          await trx.deliverySlot.update({
            where: { id: slot.id },
            data: {
              label: slot.label,
              startTime: slot.startTime,
              endTime: slot.endTime,
              sortOrder: slot.sortOrder,
              isActive: slot.isActive,
            },
          });
        } else {
          await trx.deliverySlot.create({
            data: {
              label: slot.label,
              startTime: slot.startTime,
              endTime: slot.endTime,
              sortOrder: slot.sortOrder,
              isActive: slot.isActive,
            },
          });
        }
      }
    });

    const slots = await prisma.deliverySlot.findMany({
      orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
    });
    res.status(200).json({ slots });
  }),
);

adminOrderRouter.put(
  '/delivery/pincodes',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = z
      .object({
        pincodes: z.array(
          z.object({
            pincode: z.string().trim().regex(/^\d{6}$/),
            city: z.string().trim().max(120).optional(),
            district: z.string().trim().max(120).optional(),
            state: z.string().trim().max(120).optional(),
          }),
        ),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const normalizedPincodes = Array.from(new Set(parsed.data.pincodes.map((entry) => entry.pincode)));
    await prisma.$transaction(async (trx) => {
      await trx.serviceablePincode.updateMany({
        data: { isActive: false },
      });
      for (const pincode of parsed.data.pincodes) {
        const normalized = normalizedPincodes.includes(pincode.pincode);
        if (!normalized) continue;
        await trx.serviceablePincode.upsert({
          where: { pincode: pincode.pincode },
          update: {
            city: pincode.city,
            district: pincode.district,
            state: pincode.state,
            isActive: true,
          },
          create: {
            pincode: pincode.pincode,
            city: pincode.city,
            district: pincode.district,
            state: pincode.state,
            isActive: true,
          },
        });
      }
    });

    const pincodes = await prisma.serviceablePincode.findMany({
      where: { isActive: true },
      orderBy: { pincode: 'asc' },
    });
    res.status(200).json({ pincodes });
  }),
);

adminOrderRouter.get(
  '/export.csv',
  requireAdmin,
  asyncHandler(async (req, res) => {
    await closeStalePendingCheckoutIntents(
      SYSTEM_CHECKOUT_CANCELLATION_REASONS.AUTO_CLOSED_ON_ADMIN_SYNC,
    );

    const status = req.query.status ? String(req.query.status) : undefined;
    const query = req.query.q ? String(req.query.q).trim() : '';
    const dateFrom = parseDateAtBoundary(
      req.query.dateFrom ? String(req.query.dateFrom) : undefined,
      'start',
    );
    const dateTo = parseDateAtBoundary(
      req.query.dateTo ? String(req.query.dateTo) : undefined,
      'end',
    );

    const where: Prisma.OrderWhereInput = {
      status: status as OrderStatus | undefined,
      createdAt:
        dateFrom || dateTo
          ? {
              gte: dateFrom,
              lte: dateTo,
            }
          : undefined,
    };

    if (query) {
      where.OR = [
        { orderNumber: { contains: query } },
        { customerName: { contains: query } },
        { customerMobile: { contains: query } },
        { customerEmail: { contains: query } },
      ];
    }

    const rawOrders = await prisma.order.findMany({
      where,
      include: { payments: true },
      orderBy: { createdAt: 'desc' },
    });
    const orders = rawOrders.filter((order) => !isSystemCheckoutCancellation(order.cancellationReason));

    const header = [
      'orderNumber',
      'customerName',
      'mobile',
      'email',
      'status',
      'refundStatus',
      'offerDiscountPaise',
      'totalPaise',
      'paymentStatus',
      'transactionId',
      'createdAt',
      'trackingUrl',
    ];

    const rows = orders.map((order) => {
      const sortedPayments = [...order.payments].sort(
        (a, b) => (b.paidAt ?? b.createdAt).getTime() - (a.paidAt ?? a.createdAt).getTime(),
      );
      const paymentStatus = sortedPayments[0]?.status ?? '';
      const transactionId = getTransactionId(order.payments);
      const values = [
        order.orderNumber,
        order.customerName,
        order.customerMobile,
        order.customerEmail,
        order.status,
        order.refundStatus,
        order.offerDiscountPaise.toString(),
        order.totalPaise.toString(),
        paymentStatus,
        transactionId,
        order.createdAt.toISOString(),
        order.courierTrackingUrl ?? '',
      ];
      return values.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',');
    });

    const csv = [header.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="orders-export.csv"');
    res.status(200).send(csv);
  }),
);

