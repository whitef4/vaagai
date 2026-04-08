import type { NextFunction, Request, Response } from 'express';

import { prisma } from '../lib/prisma.js';
import { verifyAdminToken } from '../lib/jwt.js';

export const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  try {
    const token = authHeader.substring(7);
    const payload = verifyAdminToken(token);

    const adminUser = await prisma.adminUser.findUnique({
      where: { id: payload.adminUserId },
      select: { id: true, email: true, name: true, isActive: true, twoFactorEnabled: true },
    });

    if (!adminUser || !adminUser.isActive) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const csrfHeader = req.header('x-admin-csrf');
      if (!csrfHeader || csrfHeader !== payload.csrfToken) {
        res.status(403).json({ message: 'Invalid CSRF token' });
        return;
      }
    }

    req.adminUser = adminUser;
    req.adminCsrfToken = payload.csrfToken;
    next();
  } catch {
    res.status(401).json({ message: 'Unauthorized' });
  }
};
