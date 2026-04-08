import 'dotenv/config';

const required = [
  'NODE_ENV',
  'PORT',
  'FRONTEND_URL',
  'JWT_ADMIN_SECRET',
  'JWT_USER_SECRET',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
] as const;

const getOptionalEnv = (key: string, fallback = '') => process.env[key] ?? fallback;

const getRequiredEnv = (key: (typeof required)[number]) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

for (const key of required) {
  getRequiredEnv(key);
}

export const env = {
  nodeEnv: getRequiredEnv('NODE_ENV'),
  port: Number(getRequiredEnv('PORT')),
  frontendUrl: getRequiredEnv('FRONTEND_URL'),
  jwtAdminSecret: getRequiredEnv('JWT_ADMIN_SECRET'),
  jwtAdminSecretPrevious: getOptionalEnv('JWT_ADMIN_SECRET_PREVIOUS'),
  jwtUserSecret: getRequiredEnv('JWT_USER_SECRET'),
  jwtUserSecretPrevious: getOptionalEnv('JWT_USER_SECRET_PREVIOUS'),
  razorpayKeyId: getRequiredEnv('RAZORPAY_KEY_ID'),
  razorpayKeySecret: getRequiredEnv('RAZORPAY_KEY_SECRET'),
  razorpayWebhookSecret: getRequiredEnv('RAZORPAY_WEBHOOK_SECRET'),
  stockReservationMinutes: Number(getOptionalEnv('STOCK_RESERVATION_MINUTES', '15')),
  referralDiscountPercent: Number(getOptionalEnv('REFERRAL_DISCOUNT_PERCENT', '5')),
  referralDiscountMaxPaise: Number(getOptionalEnv('REFERRAL_DISCOUNT_MAX_PAISE', '20000')),
  loyaltyPointsPer100Inr: Number(getOptionalEnv('LOYALTY_POINTS_PER_100_INR', '1')),
  admin2faOtpTtlMinutes: Number(getOptionalEnv('ADMIN_2FA_OTP_TTL_MINUTES', '10')),
  googleOAuthClientId: getOptionalEnv('GOOGLE_OAUTH_CLIENT_ID'),
  appleOAuthClientId: getOptionalEnv('APPLE_OAUTH_CLIENT_ID'),
  smtpHost: getOptionalEnv('SMTP_HOST'),
  smtpPort: Number(getOptionalEnv('SMTP_PORT', '587')),
  smtpUser: getOptionalEnv('SMTP_USER'),
  smtpPass: getOptionalEnv('SMTP_PASS'),
  whatsappApiUrl: getOptionalEnv('WHATSAPP_API_URL'),
  whatsappApiToken: getOptionalEnv('WHATSAPP_API_TOKEN'),
  whatsappOwnerNumber: getOptionalEnv('WHATSAPP_OWNER_NUMBER'),
  smsApiUrl: getOptionalEnv('SMS_API_URL'),
  smsApiToken: getOptionalEnv('SMS_API_TOKEN'),
  businessName: getOptionalEnv('BUSINESS_NAME', 'Vaagay Farm Fresh'),
  businessGstin: getOptionalEnv('BUSINESS_GSTIN', 'N/A'),
  businessAddress: getOptionalEnv('BUSINESS_ADDRESS', 'Tamil Nadu, India'),
  businessPhone: getOptionalEnv('BUSINESS_PHONE', ''),
  businessEmail: getOptionalEnv('BUSINESS_EMAIL', ''),
};
