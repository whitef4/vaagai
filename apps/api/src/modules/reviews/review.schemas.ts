import { z } from 'zod';

export const reviewCreateSchema = z.object({
  productId: z.string().min(1),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(1200),
  mediaUrls: z.array(z.string().url()).max(6).default([]),
});

