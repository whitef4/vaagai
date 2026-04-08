import jwt from 'jsonwebtoken';

import { env } from '../env.js';

type AdminTokenPayload = {
  adminUserId: string;
  email: string;
  name: string;
  csrfToken: string;
};

export const signAdminToken = (payload: AdminTokenPayload) =>
  jwt.sign(payload, env.jwtAdminSecret, {
    expiresIn: '12h',
    issuer: 'vaagay-api',
    audience: 'vaagay-admin',
    keyid: 'admin-current',
  });

export const verifyAdminToken = (token: string) => {
  const secrets = [env.jwtAdminSecret, env.jwtAdminSecretPrevious].filter(Boolean) as string[];
  let lastError: unknown;
  for (const secret of secrets) {
    try {
      return jwt.verify(token, secret, {
        issuer: 'vaagay-api',
        audience: 'vaagay-admin',
      }) as unknown as AdminTokenPayload;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error('Invalid admin token');
};
