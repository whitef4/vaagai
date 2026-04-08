import type { NextFunction, Request, Response } from 'express';

import { prisma } from '../lib/prisma.js';
import { verifyUserToken } from '../lib/user-jwt.js';

const extractBearer = (headerValue?: string) => {
  if (!headerValue || !headerValue.startsWith('Bearer ')) return null;
  return headerValue.substring(7);
};

export const attachOptionalUser = async (req: Request) => {
  const token = extractBearer(req.headers.authorization);
  if (!token) return;
  try {
    const payload = verifyUserToken(token);
    const user = await prisma.customerUser.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, name: true, mobile: true, isActive: true },
    });
    if (user?.isActive) {
      req.customerUser = user;
    }
  } catch {
    // Ignore invalid optional token.
  }
};

export const requireUser = async (req: Request, res: Response, next: NextFunction) => {
  const token = extractBearer(req.headers.authorization);
  if (!token) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  try {
    const payload = verifyUserToken(token);
    const user = await prisma.customerUser.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, name: true, mobile: true, isActive: true },
    });
    if (!user || !user.isActive) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    req.customerUser = user;
    next();
  } catch {
    res.status(401).json({ message: 'Unauthorized' });
  }
};
