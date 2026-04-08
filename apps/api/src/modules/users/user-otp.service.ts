import crypto from 'node:crypto';

import nodemailer from 'nodemailer';

import { env } from '../../env.js';

export const OTP_TTL_MINUTES = 10;
const OTP_DIGITS = 6;

export const generateOtpCode = () => {
  const min = 10 ** (OTP_DIGITS - 1);
  const max = 10 ** OTP_DIGITS - 1;
  const value = Math.floor(Math.random() * (max - min + 1)) + min;
  return String(value);
};

export const hashOtp = (otp: string) =>
  crypto
    .createHash('sha256')
    .update(`${otp}:${env.jwtUserSecret}`)
    .digest('hex');

export const sendSignupOtpEmail = async (to: string, otp: string) => {
  const smtpLooksConfigured =
    !!env.smtpHost &&
    !!env.smtpUser &&
    !!env.smtpPass &&
    !env.smtpHost.includes('example.com');

  if (!smtpLooksConfigured) {
    if (env.nodeEnv === 'development') {
      console.log(`[DEV OTP][EMAIL] to=${to} otp=${otp}`);
      return;
    }
    throw new Error('Email OTP is not configured on server.');
  }

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });

  await transporter.sendMail({
    from: env.smtpUser,
    to,
    subject: 'Vaagay Signup OTP',
    text: `Your Vaagay signup OTP is ${otp}. It expires in ${OTP_TTL_MINUTES} minutes.`,
  });
};

export const sendSignupOtpSms = async (mobile: string, otp: string) => {
  if (!env.smsApiUrl || !env.smsApiToken) {
    throw new Error('SMS OTP is not configured on server.');
  }

  const response = await fetch(env.smsApiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.smsApiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: `+91${mobile}`,
      message: `Your Vaagay signup OTP is ${otp}. Valid for ${OTP_TTL_MINUTES} minutes.`,
    }),
  });

  if (!response.ok) {
    throw new Error('SMS provider rejected OTP request');
  }
};
