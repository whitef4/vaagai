import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 12;

export const hashPassword = async (rawPassword: string) => bcrypt.hash(rawPassword, SALT_ROUNDS);

export const verifyPassword = async (rawPassword: string, passwordHash: string) =>
  bcrypt.compare(rawPassword, passwordHash);
