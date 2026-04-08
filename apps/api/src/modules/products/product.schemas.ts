import { z } from 'zod';

const variantSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  label: z.string().trim().min(1).max(60),
  quantityMl: z.number().int().positive().nullable().optional(),
  pricePaise: z.number().int().positive(),
  comparePaise: z.number().int().nonnegative().nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

const categorySchema = z.string().trim().min(2).max(80);
const hoverImageUrlsSchema = z.array(z.string().trim().url()).max(8);
const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(140)
  .regex(/^[a-z0-9-]+$/);
const stockStatusSchema = z.enum(['IN_STOCK', 'OUT_OF_STOCK']);
const stockQuantitySchema = z.number().int().min(0);
const isActiveSchema = z.boolean();

export const createProductSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: categorySchema.optional(),
  slug: slugSchema.optional(),
  description: z.string().trim().min(3).max(3000),
  shortDescription: z.string().trim().max(240).nullable().optional(),
  imageUrl: z.url().nullable().optional(),
  hoverImageUrls: hoverImageUrlsSchema.optional(),
  stockStatus: stockStatusSchema.default('IN_STOCK'),
  stockQuantity: stockQuantitySchema.default(0),
  isActive: isActiveSchema.optional().default(true),
  isVaagaySpecial: z.boolean().optional().default(false),
  isSpecialCombo: z.boolean().optional().default(false),
  variants: z.array(variantSchema).min(1),
});

export const updateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    category: categorySchema.optional(),
    slug: slugSchema.optional(),
    description: z.string().trim().min(3).max(3000).optional(),
    shortDescription: z.string().trim().max(240).nullable().optional(),
    imageUrl: z.url().nullable().optional(),
    hoverImageUrls: hoverImageUrlsSchema.optional(),
    stockStatus: stockStatusSchema.optional(),
    stockQuantity: stockQuantitySchema.optional(),
    isActive: isActiveSchema.optional(),
    isVaagaySpecial: z.boolean().optional(),
    isSpecialCombo: z.boolean().optional(),
    variants: z.array(variantSchema).min(1).optional(),
  })
  .refine(
  (value) => Object.keys(value).length > 0,
  'At least one field must be updated',
);

export const setStockStatusSchema = z.object({
  stockStatus: stockStatusSchema,
});

export const setProductActiveSchema = z.object({
  isActive: isActiveSchema,
});
