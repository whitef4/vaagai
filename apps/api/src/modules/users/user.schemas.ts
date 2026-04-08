import { z } from 'zod';

const baseSignupSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().trim().toLowerCase(),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128),
  referralCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{4,16}$/)
    .optional(),
  channel: z.enum(['EMAIL', 'MOBILE']),
});

export const userSignupSchema = baseSignupSchema.omit({ channel: true }).refine(
  (value) => value.password === value.confirmPassword,
  {
    message: 'Password and confirm password must match',
    path: ['confirmPassword'],
  },
);

export const userSignupOtpRequestSchema = baseSignupSchema.refine(
  (value) => value.password === value.confirmPassword,
  {
    message: 'Password and confirm password must match',
    path: ['confirmPassword'],
  },
);

export const userSignupOtpVerifySchema = z.object({
  channel: z.enum(['EMAIL', 'MOBILE']),
  email: z.email().trim().toLowerCase().optional(),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/).optional(),
  otp: z.string().regex(/^\d{6}$/),
});

export const userLoginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(8).max(128),
});

export const userOauthLoginSchema = z.object({
  idToken: z.string().min(20).optional(),
  accessToken: z.string().min(20).optional(),
}).refine((value) => Boolean(value.idToken || value.accessToken), {
  message: 'Either idToken or accessToken is required',
});
