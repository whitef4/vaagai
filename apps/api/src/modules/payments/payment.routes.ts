import crypto from 'node:crypto';

import { OrderStatus, PaymentStatus, RefundStatus } from '@prisma/client';
import { Router } from 'express';

import { env } from '../../env.js';
import { recordOperationalAlert } from '../../lib/observability.js';
import { prisma } from '../../lib/prisma.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { markOrderPaidAndNotify } from '../orders/payment-success.service.js';

export const webhookRouter = Router();

webhookRouter.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    const signature = req.header('x-razorpay-signature');
    if (!signature) {
      res.status(400).json({ message: 'Missing webhook signature' });
      return;
    }

    const rawBody = req.body as Buffer;
    const expectedSignature = crypto
      .createHmac('sha256', env.razorpayWebhookSecret)
      .update(rawBody)
      .digest('hex');

    const incoming = Buffer.from(signature, 'utf8');
    const expected = Buffer.from(expectedSignature, 'utf8');
    const isValid = incoming.length === expected.length && crypto.timingSafeEqual(incoming, expected);

    if (!isValid) {
      await recordOperationalAlert({
        source: 'payments-webhook',
        level: 'WARN',
        message: 'Invalid Razorpay webhook signature',
        payload: {
          hasSignature: Boolean(signature),
          contentLength: rawBody.length,
        },
      });
      res.status(401).json({ message: 'Invalid webhook signature' });
      return;
    }

    const event = JSON.parse(rawBody.toString('utf8')) as {
      event: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            status?: string;
          };
        };
      };
    };

    const paymentEntity = event.payload?.payment?.entity;
    if (!paymentEntity?.order_id) {
      res.status(200).json({ ok: true });
      return;
    }

    if (event.event === 'payment.captured') {
      const payment = await prisma.payment.findFirst({
        where: { providerOrderId: paymentEntity.order_id },
      });
      if (payment) {
        await markOrderPaidAndNotify({
          paymentId: payment.id,
          providerPaymentId: paymentEntity.id,
          rawPayload: event,
        });
      }
    }

    if (event.event === 'payment.failed') {
      const paymentUpdate = await prisma.payment.updateMany({
        where: { providerOrderId: paymentEntity.order_id },
        data: {
          status: PaymentStatus.FAILED,
          rawPayload: event,
        },
      });
      const payment = await prisma.payment.findFirst({
        where: { providerOrderId: paymentEntity.order_id },
        select: { orderId: true },
      });
      if (payment?.orderId) {
        await Promise.all([
          prisma.stockReservation.updateMany({
            where: {
              orderId: payment.orderId,
              status: 'ACTIVE',
            },
            data: {
              status: 'CANCELLED',
            },
          }),
          prisma.order.updateMany({
            where: {
              id: payment.orderId,
              status: OrderStatus.PENDING,
            },
            data: {
              status: OrderStatus.CANCELLED,
              cancellationReason: 'SYSTEM_CHECKOUT_PAYMENT_FAILED_WEBHOOK',
              cancellationRequestedAt: new Date(),
              refundStatus: RefundStatus.NOT_APPLICABLE,
            },
          }),
        ]);
      }
      await recordOperationalAlert({
        source: 'payments-webhook',
        level: 'WARN',
        message: 'Payment failed webhook received',
        payload: {
          providerOrderId: paymentEntity.order_id,
          providerPaymentId: paymentEntity.id,
          amount: paymentEntity.amount,
          updatedPayments: paymentUpdate.count,
        },
      });
    }

    res.status(200).json({ ok: true });
  }),
);
