import { z } from 'zod';

export const adminLoginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(8).max(128),
});

export const adminOtpVerifySchema = z.object({
  email: z.email().trim().toLowerCase(),
  otp: z.string().regex(/^\d{6}$/),
});

export const adminTwoFactorToggleSchema = z.object({
  enabled: z.boolean(),
});
