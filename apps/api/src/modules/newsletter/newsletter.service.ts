import nodemailer from 'nodemailer';

import { env } from '../../env.js';

export const sendNewsletterSubscribeConfirmation = async (email: string) => {
  if (!env.smtpHost || !env.smtpUser || !env.smtpPass) {
    return;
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

  try {
    await transporter.sendMail({
      from: env.smtpUser,
      to: email,
      subject: `${env.businessName} Newsletter Subscription Confirmed`,
      text: `You are subscribed to ${env.businessName} updates. You will receive emails for new launches, offers, discounts, and important alerts.`,
    });
  } catch (error) {
    console.error('Newsletter confirmation email failed:', error);
  }
};
