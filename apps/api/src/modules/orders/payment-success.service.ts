import { OrderStatus, PaymentStatus, type Prisma } from '@prisma/client';

import { awardPointsForPaidOrder } from '../../lib/loyalty.js';
import { prisma } from '../../lib/prisma.js';
import { ensureInvoiceForOrder } from './invoice.service.js';
import { sendOrderConfirmationEmail, sendOwnerWhatsappNotification } from './notification.service.js';

type PaymentFinalizeInput = {
  paymentId: string;
  providerPaymentId?: string;
  providerSignature?: string;
  rawPayload?: unknown;
};

const toJsonValue = (payload: unknown): Prisma.InputJsonValue | undefined => {
  if (payload === undefined) return undefined;
  return JSON.parse(JSON.stringify(payload)) as Prisma.InputJsonValue;
};

export const markOrderPaidAndNotify = async (input: PaymentFinalizeInput) => {
  const payment = await prisma.payment.findUnique({
    where: { id: input.paymentId },
    include: { order: true },
  });

  if (!payment) {
    throw new Error('Payment not found');
  }

  const incomingProviderPaymentId = input.providerPaymentId?.trim();

  if (payment.status !== PaymentStatus.CAPTURED || payment.order.status !== OrderStatus.PAID) {
    await prisma.$transaction(async (trx: Prisma.TransactionClient) => {
      let canPersistProviderPaymentId = true;

      if (incomingProviderPaymentId) {
        const existingPaymentWithProviderId = await trx.payment.findFirst({
          where: { providerPaymentId: incomingProviderPaymentId },
          select: { id: true },
        });

        if (existingPaymentWithProviderId && existingPaymentWithProviderId.id !== payment.id) {
          canPersistProviderPaymentId = false;
        }
      }

      const paymentUpdateData: Prisma.PaymentUpdateInput = {
        providerSignature: input.providerSignature ?? payment.providerSignature,
        status: PaymentStatus.CAPTURED,
        paidAt: payment.paidAt ?? new Date(),
        rawPayload: toJsonValue(input.rawPayload),
      };

      if (canPersistProviderPaymentId) {
        paymentUpdateData.providerPaymentId = incomingProviderPaymentId ?? payment.providerPaymentId;
      }

      await trx.payment.update({
        where: { id: payment.id },
        data: paymentUpdateData,
      });

      await trx.order.update({
        where: { id: payment.orderId },
        data: { status: OrderStatus.PAID },
      });
      await trx.stockReservation.updateMany({
        where: {
          orderId: payment.orderId,
          status: 'ACTIVE',
        },
        data: {
          status: 'CONSUMED',
        },
      });

      const orderWithItems = await trx.order.findUnique({
        where: { id: payment.orderId },
        include: {
          items: {
            select: { quantity: true, productVariant: { select: { productId: true } } },
          },
        },
      });

      if (orderWithItems) {
        const reduceByProduct = new Map<string, number>();
        for (const item of orderWithItems.items) {
          const productId = item.productVariant?.productId;
          if (!productId) continue;
          reduceByProduct.set(productId, (reduceByProduct.get(productId) ?? 0) + item.quantity);
        }

        for (const [productId, qty] of reduceByProduct.entries()) {
          const updated = await trx.product.update({
            where: { id: productId },
            data: { stockQuantity: { decrement: qty } },
            select: { stockQuantity: true },
          });

          if (updated.stockQuantity <= 0) {
            await trx.product.update({
              where: { id: productId },
              data: {
                stockQuantity: 0,
                stockStatus: 'OUT_OF_STOCK',
              },
            });
          }
        }
      }
    });
  }

  await ensureInvoiceForOrder(payment.orderId);

  const latestOrder = await prisma.order.findUnique({
    where: { id: payment.orderId },
  });
  if (!latestOrder) {
    throw new Error('Order not found after payment update');
  }

  await awardPointsForPaidOrder({
    orderId: latestOrder.id,
    userId: latestOrder.userId ?? null,
    orderTotalPaise: latestOrder.totalPaise,
    pointsEarned: latestOrder.pointsEarned,
  });

  const messageInput = {
    orderNumber: latestOrder.orderNumber,
    customerName: latestOrder.customerName,
    customerEmail: latestOrder.customerEmail,
    totalPaise: latestOrder.totalPaise,
  };

  try {
    await sendOrderConfirmationEmail(messageInput);
  } catch (error) {
    console.error('Email notification failed', error);
  }

  try {
    await sendOwnerWhatsappNotification(messageInput);
  } catch (error) {
    console.error('WhatsApp notification failed', error);
  }

  return latestOrder;
};
