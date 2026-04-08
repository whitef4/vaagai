import { Prisma, type ProductVariant } from '@prisma/client';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';

import { prisma } from '../../lib/prisma.js';
import { writeAuditLog } from '../../lib/audit.js';
import { requireAdmin } from '../../middleware/require-admin.js';
import { asyncHandler } from '../../utils/async-handler.js';
import {
  createProductSchema,
  setProductActiveSchema,
  setStockStatusSchema,
  updateProductSchema,
} from './product.schemas.js';

export const productRouter = Router();
export const adminProductRouter = Router();

const uploadRoot = path.resolve(process.cwd(), 'apps', 'api', 'uploads');
const productImagesDir = path.join(uploadRoot, 'products');
const allowedImageMimeToExtension: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'image/svg+xml': '.svg',
};
const allowedHoverMediaMimeToExtension: Record<string, string> = {
  ...allowedImageMimeToExtension,
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(productImagesDir, { recursive: true });
      cb(null, productImagesDir);
    },
    filename: (_req, file, cb) => {
      const safeExt = allowedImageMimeToExtension[file.mimetype] ?? '.jpg';
      cb(null, `${Date.now()}-${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!allowedImageMimeToExtension[file.mimetype]) {
      cb(new Error('Unsupported image type. Use JPG, PNG, WEBP, GIF, AVIF, or SVG.'));
      return;
    }
    cb(null, true);
  },
});

const hoverMediaUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(productImagesDir, { recursive: true });
      cb(null, productImagesDir);
    },
    filename: (_req, file, cb) => {
      const safeExt = allowedHoverMediaMimeToExtension[file.mimetype] ?? '.bin';
      cb(null, `${Date.now()}-${crypto.randomUUID()}${safeExt}`);
    },
  }),
  limits: {
    fileSize: 20 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!allowedHoverMediaMimeToExtension[file.mimetype]) {
      cb(new Error('Unsupported media type. Use JPG, PNG, WEBP, GIF, AVIF, SVG, MP4, WEBM, or MOV.'));
      return;
    }
    cb(null, true);
  },
});

type ProductRecord = {
  id: string;
  slug: string;
  name: string;
  category: string | null;
  description: string;
  shortDescription: string | null;
  imageUrl: string | null;
  hoverImageUrls: string[];
  stockStatus: string;
  stockQuantity: number;
  isActive: boolean;
  isVaagaySpecial: boolean;
  isSpecialCombo: boolean;
  soldCount: number;
  createdAt: Date;
  updatedAt: Date;
  variants?: ProductVariant[];
};

type ProductReviewStats = {
  averageRating: number | null;
  reviewCount: number;
};

const mapProduct = (product: ProductRecord, reviewStats?: ProductReviewStats) => ({
  ...product,
  variants: product.variants ?? [],
  averageRating: reviewStats?.averageRating ?? null,
  reviewCount: reviewStats?.reviewCount ?? 0,
});

const removeLocalProductImage = (imageUrl: string | null) => {
  if (!imageUrl) return;
  try {
    const parsed = new URL(imageUrl);
    const uploadPrefix = '/uploads/products/';
    if (!parsed.pathname.startsWith(uploadPrefix)) return;
    const filename = parsed.pathname.slice(uploadPrefix.length);
    if (!filename) return;
    const filePath = path.join(productImagesDir, filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Ignore invalid URL/file delete failures.
  }
};

const removeLocalProductImages = (imageUrls: Array<string | null | undefined>) => {
  for (const imageUrl of imageUrls) {
    removeLocalProductImage(imageUrl ?? null);
  }
};

const toSlug = (raw: string) =>
  raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const ensureUniqueSlug = async (baseSlug: string) => {
  const safeBase = baseSlug || `product-${Date.now()}`;
  let candidate = safeBase;
  let counter = 2;
  while (true) {
    const existing = await prisma.product.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing) {
      return candidate;
    }
    candidate = `${safeBase}-${counter}`;
    counter += 1;
  }
};

productRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const category = req.query.category ? String(req.query.category).trim().toLowerCase() : '';
    const searchQuery = req.query.q ? String(req.query.q).trim().toLowerCase() : '';
    const inStockOnly = req.query.inStock === 'true';
    const sort = req.query.sort ? String(req.query.sort) : 'newest';

    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        category: category
          ? {
              contains: category,
            }
          : undefined,
        stockStatus: inStockOnly ? 'IN_STOCK' : undefined,
        stockQuantity: inStockOnly ? { gt: 0 } : undefined,
      },
      include: {
        variants: {
          where: { isActive: true },
          orderBy: { pricePaise: 'asc' },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const reviewStats = await prisma.productReview.groupBy({
      by: ['productId'],
      _avg: { rating: true },
      _count: { _all: true },
      where: { productId: { in: products.map((product) => product.id) } },
    });
    const reviewStatsByProductId = new Map(
      reviewStats.map((entry) => [
        entry.productId,
        {
          averageRating: entry._avg.rating ?? null,
          reviewCount: entry._count._all,
        } satisfies ProductReviewStats,
      ]),
    );

    let mappedProducts = products.map((product) => mapProduct(product, reviewStatsByProductId.get(product.id)));

    if (searchQuery) {
      mappedProducts = mappedProducts.filter((product) => {
        const searchable = [
          product.name,
          product.category ?? '',
          product.shortDescription ?? '',
          product.description,
          ...product.variants.map((variant) => variant.label),
        ]
          .join(' ')
          .toLowerCase();
        return searchable.includes(searchQuery);
      });
    }

    if (sort === 'price_asc') {
      mappedProducts.sort(
        (a, b) => (a.variants[0]?.pricePaise ?? Number.MAX_SAFE_INTEGER) - (b.variants[0]?.pricePaise ?? Number.MAX_SAFE_INTEGER),
      );
    } else if (sort === 'price_desc') {
      mappedProducts.sort((a, b) => (b.variants[0]?.pricePaise ?? 0) - (a.variants[0]?.pricePaise ?? 0));
    } else if (sort === 'rating_desc') {
      mappedProducts.sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0));
    } else if (sort === 'oldest') {
      mappedProducts.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    } else {
      mappedProducts.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    }

    res.status(200).json({
      products: mappedProducts,
    });
  }),
);

productRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug);
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        variants: {
          where: { isActive: true },
          orderBy: { pricePaise: 'asc' },
        },
      },
    });

    if (!product || !product.isActive) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    const reviewStats = await prisma.productReview.aggregate({
      where: { productId: product.id },
      _avg: { rating: true },
      _count: { _all: true },
    });

    res.status(200).json({
      product: mapProduct(product, {
        averageRating: reviewStats._avg.rating ?? null,
        reviewCount: reviewStats._count._all,
      }),
    });
  }),
);

productRouter.get(
  '/:slug/similar',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug);
    const baseProduct = await prisma.product.findUnique({
      where: { slug },
      select: { id: true, category: true },
    });
    if (!baseProduct) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    const similar = await prisma.product.findMany({
      where: {
        id: { not: baseProduct.id },
        isActive: true,
        category: baseProduct.category ?? undefined,
      },
      include: {
        variants: {
          where: { isActive: true },
          orderBy: { pricePaise: 'asc' },
        },
      },
      take: 6,
      orderBy: { updatedAt: 'desc' },
    });

    res.status(200).json({
      products: similar.map((product) => mapProduct(product)),
    });
  }),
);

productRouter.post(
  '/id/:productId/back-in-stock-subscribe',
  asyncHandler(async (req, res) => {
    const payload = z
      .object({
        email: z.email().trim().toLowerCase(),
      })
      .safeParse(req.body);
    if (!payload.success) {
      res.status(400).json({ message: 'Invalid payload', errors: payload.error.flatten() });
      return;
    }

    const productId = String(req.params.productId);
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, name: true },
    });
    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    await prisma.backInStockSubscription.upsert({
      where: {
        email_productId: {
          email: payload.data.email,
          productId,
        },
      },
      update: {
        isActive: true,
        notifiedAt: null,
      },
      create: {
        email: payload.data.email,
        productId,
        isActive: true,
      },
    });

    res.status(201).json({ message: `We'll notify ${payload.data.email} when ${product.name} is back in stock.` });
  }),
);

adminProductRouter.post(
  '/upload-image',
  requireAdmin,
  imageUpload.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      res.status(400).json({ message: 'Image file is required' });
      return;
    }

    const imageUrl = `${req.protocol}://${req.get('host')}/uploads/products/${req.file.filename}`;
    res.status(201).json({ imageUrl });
  }),
);

adminProductRouter.post(
  '/upload-hover-media',
  requireAdmin,
  hoverMediaUpload.single('media'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      res.status(400).json({ message: 'Hover media file is required' });
      return;
    }

    const mediaUrl = `${req.protocol}://${req.get('host')}/uploads/products/${req.file.filename}`;
    res.status(201).json({ mediaUrl });
  }),
);

adminProductRouter.post(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const payload = parsed.data;
    const slugInput = payload.slug ? toSlug(payload.slug) : toSlug(payload.name);
    const slug = await ensureUniqueSlug(slugInput);
    const stockQuantity = payload.stockQuantity ?? 0;
    const stockStatus = payload.isActive && stockQuantity > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK';

    const product = await prisma.product.create({
      data: {
        name: payload.name,
        slug,
        category: payload.category ?? null,
        description: payload.description,
        shortDescription: payload.shortDescription ?? null,
        imageUrl: payload.imageUrl ?? null,
        hoverImageUrls: payload.hoverImageUrls ?? [],
        stockStatus,
        stockQuantity,
        isActive: payload.isActive,
        isVaagaySpecial: payload.isVaagaySpecial,
        isSpecialCombo: payload.isSpecialCombo,
        variants: {
          create: payload.variants.map((variant) => ({
            label: variant.label,
            quantityMl: variant.quantityMl ?? null,
            pricePaise: variant.pricePaise,
            comparePaise: variant.comparePaise && variant.comparePaise > 0 ? variant.comparePaise : null,
            isActive: variant.isActive,
          })),
        },
      },
      include: { variants: true },
    });
    await writeAuditLog({
      req,
      action: 'PRODUCT_CREATE',
      entityType: 'Product',
      entityId: product.id,
      payload: { slug: product.slug, name: product.name },
    });

    res.status(201).json({ product: mapProduct(product) });
  }),
);

adminProductRouter.get(
  '/',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const products = await prisma.product.findMany({
      include: { variants: { orderBy: { pricePaise: 'asc' } } },
      orderBy: { updatedAt: 'desc' },
    });
    res.status(200).json({ products: products.map((product) => mapProduct(product)) });
  }),
);

adminProductRouter.get(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({
      where: { id: String(req.params.id) },
      include: { variants: { orderBy: { pricePaise: 'asc' } } },
    });
    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }
    res.status(200).json({ product: mapProduct(product) });
  }),
);

adminProductRouter.put(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const productId = String(req.params.id);
    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const payload = parsed.data;
    const existing = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, isActive: true, stockQuantity: true },
    });
    if (!existing) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    const updateData: Prisma.ProductUpdateInput = {};

    if (payload.name !== undefined) updateData.name = payload.name;
    if (payload.category !== undefined) updateData.category = payload.category;
    if (payload.slug !== undefined) updateData.slug = payload.slug;
    if (payload.description !== undefined) updateData.description = payload.description;
    if (payload.shortDescription !== undefined) updateData.shortDescription = payload.shortDescription;
    if (payload.imageUrl !== undefined) updateData.imageUrl = payload.imageUrl;
    if (payload.hoverImageUrls !== undefined) updateData.hoverImageUrls = payload.hoverImageUrls;
    if (payload.stockStatus !== undefined) updateData.stockStatus = payload.stockStatus;
    if (payload.stockQuantity !== undefined) {
      updateData.stockQuantity = payload.stockQuantity;
    }
    if (payload.isActive !== undefined) updateData.isActive = payload.isActive;
    if (payload.isVaagaySpecial !== undefined) updateData.isVaagaySpecial = payload.isVaagaySpecial;
    if (payload.isSpecialCombo !== undefined) updateData.isSpecialCombo = payload.isSpecialCombo;

    // Keep stock status consistent with active flag + stock quantity.
    const nextIsActive = payload.isActive ?? existing.isActive;
    const nextStockQuantity = payload.stockQuantity ?? existing.stockQuantity;
    updateData.stockStatus = nextIsActive && nextStockQuantity > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK';

    if (payload.variants?.length) {
      await prisma.$transaction(async (trx) => {
        await trx.productVariant.deleteMany({ where: { productId } });
        await trx.product.update({
          where: { id: productId },
          data: {
            ...updateData,
            variants: {
              create: payload.variants?.map((variant) => ({
                label: variant.label,
                quantityMl: variant.quantityMl ?? null,
                pricePaise: variant.pricePaise,
                comparePaise: variant.comparePaise && variant.comparePaise > 0 ? variant.comparePaise : null,
                isActive: variant.isActive,
              })),
            },
          },
        });
      });
    } else {
      await prisma.product.update({
        where: { id: productId },
        data: updateData,
      });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { variants: { orderBy: { pricePaise: 'asc' } } },
    });

    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }
    await writeAuditLog({
      req,
      action: 'PRODUCT_UPDATE',
      entityType: 'Product',
      entityId: product.id,
      payload: { name: product.name, stockStatus: product.stockStatus, isActive: product.isActive },
    });

    res.status(200).json({ product: mapProduct(product) });
  }),
);

adminProductRouter.patch(
  '/:id/stock-status',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const productId = String(req.params.id);
    const parsed = setStockStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const product = await prisma.product.update({
      where: { id: productId },
      data: { stockStatus: parsed.data.stockStatus },
      include: { variants: true },
    });
    await writeAuditLog({
      req,
      action: 'PRODUCT_STOCK_STATUS_UPDATE',
      entityType: 'Product',
      entityId: product.id,
      payload: { stockStatus: product.stockStatus },
    });

    res.status(200).json({ product: mapProduct(product) });
  }),
);

adminProductRouter.patch(
  '/:id/active',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const productId = String(req.params.id);
    const parsed = setProductActiveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const isActive = parsed.data.isActive;
    const existing = await prisma.product.findUnique({
      where: { id: productId },
      select: { stockQuantity: true },
    });
    if (!existing) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }
    const product = await prisma.product.update({
      where: { id: productId },
      data: {
        isActive,
        stockStatus: isActive && existing.stockQuantity > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
      },
      include: { variants: true },
    });
    await writeAuditLog({
      req,
      action: isActive ? 'PRODUCT_ACTIVATED' : 'PRODUCT_DEACTIVATED',
      entityType: 'Product',
      entityId: product.id,
      payload: { isActive: product.isActive, stockStatus: product.stockStatus },
    });

    res.status(200).json({ product: mapProduct(product) });
  }),
);

adminProductRouter.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const productId = String(req.params.id);
    await prisma.product.update({
      where: { id: productId },
      data: { isActive: false, stockStatus: 'OUT_OF_STOCK' },
    });
    await writeAuditLog({
      req,
      action: 'PRODUCT_SOFT_DELETE',
      entityType: 'Product',
      entityId: productId,
    });

    res.status(204).send();
  }),
);

adminProductRouter.delete(
  '/:id/permanent',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const productId = String(req.params.id);
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { variants: { select: { id: true } } },
    });

    if (!product) {
      res.status(404).json({ message: 'Product not found' });
      return;
    }

    const variantIds = product.variants.map((variant) => variant.id);
    const linkedOrderItems =
      variantIds.length > 0
        ? await prisma.orderItem.count({ where: { productVariantId: { in: variantIds } } })
        : 0;

    await prisma.$transaction(async (trx) => {
      await trx.productVariant.deleteMany({ where: { productId } });
      await trx.product.delete({ where: { id: productId } });
    });

    removeLocalProductImages([product.imageUrl, ...product.hoverImageUrls]);

    await writeAuditLog({
      req,
      action: 'PRODUCT_PERMANENT_DELETE',
      entityType: 'Product',
      entityId: productId,
      payload: { name: product.name, slug: product.slug, linkedOrderItems },
    });

    res.status(204).send();
  }),
);
