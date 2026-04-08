import { z } from 'zod';

const checkoutItemSchema = z.object({
  variantId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(20),
}).strict();

export const checkoutIntentSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerMobile: z.string().trim().regex(/^[6-9]\d{9}$/),
  customerEmail: z.email().trim().toLowerCase(),
  addressLine1: z.string().trim().min(4).max(160),
  addressLine2: z.string().trim().max(160).optional(),
  landmark: z.string().trim().max(160).optional(),
  city: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(/^\d{6}$/),
  deliveryDate: z.string().trim().optional(),
  deliverySlotId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  referralCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,16}$/).optional(),
  items: z.array(checkoutItemSchema).min(1).max(20),
}).strict().superRefine((payload, ctx) => {
  const seen = new Set<string>();
  payload.items.forEach((item, index) => {
    if (seen.has(item.variantId)) {
      ctx.addIssue({
        code: 'custom',
        path: ['items', index, 'variantId'],
        message: 'Duplicate product variant is not allowed in checkout items.',
      });
      return;
    }
    seen.add(item.variantId);
  });
});

export const paymentVerifySchema = z.object({
  orderId: z.string().regex(/^[a-f\d]{24}$/i),
  razorpayOrderId: z.string().min(8),
  razorpayPaymentId: z.string().min(8),
  razorpaySignature: z.string().min(8),
});

export const orderLookupSchema = z.object({
  orderNumber: z.string().trim().min(6),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/),
});

export const cancellationRequestSchema = z.object({
  reason: z.string().trim().min(5).max(300),
});

export const adminOrderStatusSchema = z.object({
  status: z.enum(['PENDING', 'PAID', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
});

export const adminTrackingSchema = z.object({
  orderId: z.string().trim().min(1).max(120),
});

export const adminCancellationDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  note: z.string().trim().max(300).optional(),
});

export const adminRefundSchema = z.object({
  refundStatus: z.enum(['NOT_APPLICABLE', 'MANUAL_INITIATED', 'MANUAL_COMPLETED']),
});
