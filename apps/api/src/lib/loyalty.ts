import crypto from 'node:crypto';
import { type Prisma } from '@prisma/client';

import { env } from '../env.js';
import { prisma } from './prisma.js';

const REFERRAL_REWARD_POINTS = 100;

const normalizeReferralCode = (value: string) =>
  value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 16);

const buildReferralCodeCandidate = (seed: string) => {
  const normalizedSeed = seed
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${normalizedSeed || 'VG'}${randomPart}`;
};

export const ensureReferralCodeForUser = async (input: { userId: string; seed: string }) => {
  const existing = await prisma.referralCode.findUnique({
    where: { userId: input.userId },
  });
  if (existing) return existing.code;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = buildReferralCodeCandidate(`${input.seed}${attempt}`);
    try {
      const created = await prisma.referralCode.create({
        data: {
          userId: input.userId,
          code,
          isActive: true,
        },
      });
      return created.code;
    } catch (error) {
      const known = error as { code?: string };
      if (known?.code !== 'P2002') {
        throw error;
      }
    }
  }

  const fallbackCode = `${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const created = await prisma.referralCode.create({
    data: {
      userId: input.userId,
      code: fallbackCode,
      isActive: true,
    },
  });
  return created.code;
};

export const applyReferralForSignup = async (params: {
  newUserId: string;
  referralCodeRaw?: string;
}): Promise<{ applied: boolean; code?: string }> => {
  const referralCode = params.referralCodeRaw ? normalizeReferralCode(params.referralCodeRaw) : '';
  if (!referralCode) return { applied: false };

  const codeRecord = await prisma.referralCode.findFirst({
    where: { code: referralCode, isActive: true },
    select: { userId: true, code: true },
  });
  if (!codeRecord || codeRecord.userId === params.newUserId) return { applied: false };

  const existingReferral = await prisma.referralEvent.findUnique({
    where: { referredUserId: params.newUserId },
    select: { id: true },
  });
  if (existingReferral) return { applied: false };

  await prisma.$transaction(async (trx: Prisma.TransactionClient) => {
    const [referrer, referred] = await Promise.all([
      trx.customerUser.findUnique({
        where: { id: codeRecord.userId },
        select: { id: true, loyaltyPoints: true },
      }),
      trx.customerUser.findUnique({
        where: { id: params.newUserId },
        select: { id: true, loyaltyPoints: true },
      }),
    ]);
    if (!referrer || !referred) return;

    const referrerBalance = referrer.loyaltyPoints + REFERRAL_REWARD_POINTS;
    const referredBalance = referred.loyaltyPoints + REFERRAL_REWARD_POINTS;

    await trx.referralEvent.create({
      data: {
        code: codeRecord.code,
        referrerUserId: referrer.id,
        referredUserId: referred.id,
        rewardPoints: REFERRAL_REWARD_POINTS,
      },
    });

    await trx.customerUser.update({
      where: { id: referrer.id },
      data: {
        loyaltyPoints: { increment: REFERRAL_REWARD_POINTS },
      },
    });
    await trx.customerUser.update({
      where: { id: referred.id },
      data: {
        loyaltyPoints: { increment: REFERRAL_REWARD_POINTS },
        referredByCode: codeRecord.code,
      },
    });

    await trx.loyaltyLedger.createMany({
      data: [
        {
          userId: referrer.id,
          pointsDelta: REFERRAL_REWARD_POINTS,
          balanceAfter: referrerBalance,
          reason: `REFERRAL_BONUS:${codeRecord.code}`,
        },
        {
          userId: referred.id,
          pointsDelta: REFERRAL_REWARD_POINTS,
          balanceAfter: referredBalance,
          reason: `REFERRAL_WELCOME:${codeRecord.code}`,
        },
      ],
    });
  });

  return { applied: true, code: codeRecord.code };
};

export const awardPointsForPaidOrder = async (params: {
  orderId: string;
  userId: string | null;
  orderTotalPaise: number;
  pointsEarned: number;
}) => {
  if (!params.userId || params.pointsEarned > 0) return 0;
  const points = Math.max(0, Math.floor((params.orderTotalPaise / 10000) * env.loyaltyPointsPer100Inr));
  if (points <= 0) return 0;

  await prisma.$transaction(async (trx: Prisma.TransactionClient) => {
    const user = await trx.customerUser.findUnique({
      where: { id: params.userId! },
      select: { id: true, loyaltyPoints: true },
    });
    if (!user) return;

    const balanceAfter = user.loyaltyPoints + points;
    await trx.customerUser.update({
      where: { id: user.id },
      data: {
        loyaltyPoints: { increment: points },
      },
    });
    await trx.order.update({
      where: { id: params.orderId },
      data: { pointsEarned: points },
    });
    await trx.loyaltyLedger.create({
      data: {
        userId: user.id,
        orderId: params.orderId,
        pointsDelta: points,
        balanceAfter,
        reason: 'ORDER_PAID_REWARD',
      },
    });
  });

  return points;
};

