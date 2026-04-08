import nodemailer from 'nodemailer';

import { env } from '../../env.js';

type NotificationInput = {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  totalPaise: number;
};

const rupees = (paise: number) => `INR ${(paise / 100).toFixed(2)}`;

export const sendOrderConfirmationEmail = async (input: NotificationInput) => {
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

  await transporter.sendMail({
    from: env.smtpUser,
    to: input.customerEmail,
    subject: `Order Confirmed: ${input.orderNumber}`,
    text: `Dear ${input.customerName}, your order ${input.orderNumber} is confirmed. Total paid: ${rupees(input.totalPaise)}.`,
  });
};

export const sendOwnerWhatsappNotification = async (input: NotificationInput) => {
  if (!env.whatsappApiUrl || !env.whatsappApiToken || !env.whatsappOwnerNumber) {
    return;
  }

  await fetch(env.whatsappApiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.whatsappApiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: env.whatsappOwnerNumber,
      message: `New paid order ${input.orderNumber} by ${input.customerName}. Amount: ${rupees(input.totalPaise)}.`,
    }),
  });
};
