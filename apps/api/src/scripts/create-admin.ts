import 'dotenv/config';

import { hashPassword } from '../lib/hash.js';
import { prisma } from '../lib/prisma.js';

const parseArg = (name: string) => {
  const arg = process.argv.find((value) => value.startsWith(`--${name}=`));
  return arg ? arg.split('=').slice(1).join('=').trim() : '';
};

const email = parseArg('email').toLowerCase();
const name = parseArg('name');
const password = parseArg('password');

if (!email || !name || !password || password.length < 8) {
  console.error(
    'Usage: npm run create-admin -w apps/api -- --email=admin@example.com --name="Owner" --password="StrongPass123"',
  );
  process.exit(1);
}

const run = async () => {
  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) {
    console.error('Admin with this email already exists.');
    process.exit(1);
  }

  const passwordHash = await hashPassword(password);
  const admin = await prisma.adminUser.create({
    data: {
      email,
      name,
      passwordHash,
      isActive: true,
    },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
    },
  });

  console.log('Admin created:', admin);
};

run()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
