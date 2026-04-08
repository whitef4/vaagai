import jwt from 'jsonwebtoken';

import { env } from '../env.js';

export type UserTokenPayload = {
  userId: string;
  email: string;
  name: string;
};

export const signUserToken = (payload: UserTokenPayload) =>
  jwt.sign(payload, env.jwtUserSecret, {
    expiresIn: '14d',
    issuer: 'vaagay-api',
    audience: 'vaagay-user',
    keyid: 'user-current',
  });

export const verifyUserToken = (token: string) => {
  const secrets = [env.jwtUserSecret, env.jwtUserSecretPrevious].filter(Boolean) as string[];
  let lastError: unknown;
  for (const secret of secrets) {
    try {
      return jwt.verify(token, secret, {
        issuer: 'vaagay-api',
        audience: 'vaagay-user',
      }) as unknown as UserTokenPayload;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error('Invalid user token');
};
