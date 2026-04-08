import type { AdminUser } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      adminUser?: Pick<AdminUser, 'id' | 'email' | 'name' | 'isActive' | 'twoFactorEnabled'>;
      adminCsrfToken?: string;
      customerUser?: {
        id: string;
        email: string;
        name: string;
        mobile: string | null;
        isActive: boolean;
      };
    }
  }
}

export {};
