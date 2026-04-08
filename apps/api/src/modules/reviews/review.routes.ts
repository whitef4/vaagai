import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { OrderStatus } from '@prisma/client';

import { prisma } from '../../lib/prisma.js';
import { requireUser } from '../../middleware/require-user.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { reviewCreateSchema } from './review.schemas.js';

export const reviewRouter = Router();

const uploadRoot = path.resolve(process.cwd(), 'apps', 'api', 'uploads');
const reviewMediaDir = path.join(uploadRoot, 'reviews');
const allowedMediaMimeToExtension: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'image/svg+xml': '.svg',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const reviewMediaUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(reviewMediaDir, { recursive: true });
      cb(null, reviewMediaDir);
    },
    filename: (_req, file, cb) => {
      const safeExt = allowedMediaMimeToExtension[file.mimetype] ?? '.bin';
      cb(null, `${Date.now()}-${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: {
    fileSize: 20 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!allowedMediaMimeToExtension[file.mimetype]) {
      cb(new Error('Unsupported media type. Use JPG, PNG, WEBP, GIF, AVIF, SVG, MP4, WEBM, or MOV.'));
      return;
    }
    cb(null, true);
  },
});

reviewRouter.get(
  '/top',
  asyncHandler(async (_req, res) => {
    const [reviews, totalReviews, fiveStarReviews] = await Promise.all([
      prisma.productReview.findMany({
        orderBy: [{ rating: 'desc' }, { createdAt: 'desc' }],
        take: 10,
        include: {
          product: {
            select: { id: true, name: true, slug: true },
          },
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
      }),
      prisma.productReview.count(),
      prisma.productReview.count({
        where: { rating: 5 },
      }),
    ]);

    const orderCounts = await Promise.all(
      reviews.map((review) =>
        prisma.order.count({
          where: { userId: review.user.id },
        }),
      ),
    );

    const payload = reviews.map((review, index) => {
      const emailHash = crypto
        .createHash('md5')
        .update(review.user.email.trim().toLowerCase())
        .digest('hex');
      const avatarUrl = review.user.avatarUrl ?? `https://www.gravatar.com/avatar/${emailHash}?s=160&d=mp&r=g`;

      return {
        ...review,
        user: {
          id: review.user.id,
          name: review.user.name,
          avatarUrl,
          orderCount: orderCounts[index] ?? 0,
        },
      };
    });

    res.status(200).json({
      reviews: payload,
      summary: {
        totalReviews,
        fiveStarReviews,
      },
    });
  }),
);

reviewRouter.get(
  '/my-eligible-products',
  requireUser,
  asyncHandler(async (req, res) => {
    const userId = req.customerUser?.id;
    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const deliveredOrders = await prisma.order.findMany({
      where: { userId, status: OrderStatus.DELIVERED },
      select: {
        id: true,
        orderNumber: true,
        items: {
          select: {
            productVariantId: true,
            productName: true,
            variantLabel: true,
            productVariant: {
              select: {
                productId: true,
                product: {
                  select: { id: true, name: true, slug: true },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const seen = new Set<string>();
    const products: Array<{
      productId: string;
      productName: string;
      productSlug: string;
      orderNumber: string;
      variantLabel: string;
      alreadyReviewed: boolean;
    }> = [];

    for (const order of deliveredOrders) {
      for (const item of order.items) {
        const productId = item.productVariant?.productId;
        if (!productId || seen.has(productId)) continue;
        seen.add(productId);
        products.push({
          productId,
          productName: item.productVariant?.product.name ?? item.productName,
          productSlug: item.productVariant?.product.slug ?? '',
          orderNumber: order.orderNumber,
          variantLabel: item.variantLabel,
          alreadyReviewed: false,
        });
      }
    }

    const existingReviews =
      products.length > 0
        ? await prisma.productReview.findMany({
            where: { userId, productId: { in: products.map((item) => item.productId) } },
            select: { productId: true },
          })
        : [];
    const reviewedSet = new Set(existingReviews.map((review) => review.productId));

    const payload = products.map((item) => ({
      ...item,
      alreadyReviewed: reviewedSet.has(item.productId),
    }));

    res.status(200).json({ products: payload });
  }),
);

reviewRouter.post(
  '/upload-media',
  requireUser,
  reviewMediaUpload.single('media'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      res.status(400).json({ message: 'Media file is required' });
      return;
    }

    const mediaUrl = `${req.protocol}://${req.get('host')}/uploads/reviews/${req.file.filename}`;
    res.status(201).json({ mediaUrl });
  }),
);

reviewRouter.post(
  '/',
  requireUser,
  asyncHandler(async (req, res) => {
    const userId = req.customerUser?.id;
    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const parsed = reviewCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const payload = parsed.data;

    const product = await prisma.product.findUnique({
      where: { id: payload.productId },
      select: { id: true, name: true, isActive: true },
    });
    if (!product || !product.isActive) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    const deliveredOrder = await prisma.order.findFirst({
      where: {
        userId,
        status: OrderStatus.DELIVERED,
        items: {
          some: {
            productVariant: {
              productId: payload.productId,
            },
          },
        },
      },
      select: { id: true },
    });

    if (!deliveredOrder) {
      res.status(403).json({
        message: 'Only customers who received this product can submit a review.',
      });
      return;
    }

    const review = await prisma.productReview.upsert({
      where: {
        userId_productId: {
          userId,
          productId: payload.productId,
        },
      },
      update: {
        rating: payload.rating,
        comment: payload.comment,
        mediaUrls: payload.mediaUrls,
      },
      create: {
        userId,
        productId: payload.productId,
        rating: payload.rating,
        comment: payload.comment,
        mediaUrls: payload.mediaUrls,
      },
      include: {
        product: { select: { id: true, name: true, slug: true } },
        user: { select: { id: true, name: true } },
      },
    });

    res.status(201).json({ review });
  }),
);
