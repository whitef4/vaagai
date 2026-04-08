import type { Request } from 'express';

import { prisma } from './prisma.js';

type AuditInput = {
  req: Request;
  action: string;
  entityType: string;
  entityId?: string | null;
  payload?: unknown;
};

export const writeAuditLog = async ({ req, action, entityType, entityId, payload }: AuditInput) => {
  await prisma.auditLog.create({
    data: {
      adminUserId: req.adminUser?.id ?? null,
      action,
      entityType,
      entityId: entityId ?? null,
      ipAddress: req.ip,
      userAgent: req.header('user-agent'),
      payload: payload ? JSON.parse(JSON.stringify(payload)) : undefined,
    },
  });
};
