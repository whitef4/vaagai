import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import { prisma } from '../../lib/prisma.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { newsletterSubscribeSchema } from './newsletter.schemas.js';
import { sendNewsletterSubscribeConfirmation } from './newsletter.service.js';

export const newsletterRouter = Router();

newsletterRouter.post(
  '/subscribe',
  rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 8,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  asyncHandler(async (req, res) => {
    const parsed = newsletterSubscribeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Please enter a valid email address.' });
      return;
    }

    const email = parsed.data.email;
    const existing = await prisma.newsletterSubscriber.findUnique({
      where: { email },
    });

    if (existing?.isActive) {
      res.status(200).json({
        message: 'This email is already subscribed for launches, offers, discounts, and alerts.',
      });
      return;
    }

    await prisma.newsletterSubscriber.upsert({
      where: { email },
      create: {
        email,
      },
      update: {
        isActive: true,
        notifyNewLaunches: true,
        notifyOffers: true,
        notifyDiscounts: true,
        notifyAlerts: true,
        subscribedAt: new Date(),
        unsubscribedAt: null,
      },
    });

    await sendNewsletterSubscribeConfirmation(email);

    res.status(201).json({
      message: 'Subscribed successfully. You will get launch, offer, discount, and alert emails.',
    });
  }),
);
