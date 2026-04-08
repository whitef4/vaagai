import 'dotenv/config';

import { hashPassword } from '../lib/hash.js';
import { prisma } from '../lib/prisma.js';

const run = async () => {
  const adminEmail = 'admin@vaagay.com';
  const adminPassword = 'Admin@12345';
  const userEmail = 'customer@vaagay.com';
  const userPassword = 'Customer@12345';

  const adminHash = await hashPassword(adminPassword);
  const userHash = await hashPassword(userPassword);

  const admin = await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: { name: 'Vaagay Owner', passwordHash: adminHash, isActive: true },
    create: {
      email: adminEmail,
      name: 'Vaagay Owner',
      passwordHash: adminHash,
      isActive: true,
    },
  });

  const customer = await prisma.customerUser.upsert({
    where: { email: userEmail },
    update: { name: 'Demo Customer', mobile: '9876543210', passwordHash: userHash, isActive: true },
    create: {
      email: userEmail,
      name: 'Demo Customer',
      mobile: '9876543210',
      passwordHash: userHash,
      isActive: true,
    },
  });

  const deliverySlots = [
    { label: 'Morning Slot', startTime: '08:00', endTime: '12:00', sortOrder: 1 },
    { label: 'Afternoon Slot', startTime: '12:00', endTime: '16:00', sortOrder: 2 },
    { label: 'Evening Slot', startTime: '16:00', endTime: '20:00', sortOrder: 3 },
  ];

  for (const slot of deliverySlots) {
    const existing = await prisma.deliverySlot.findFirst({
      where: { label: slot.label },
      select: { id: true },
    });
    if (existing) {
      await prisma.deliverySlot.update({
        where: { id: existing.id },
        data: {
          startTime: slot.startTime,
          endTime: slot.endTime,
          sortOrder: slot.sortOrder,
          isActive: true,
        },
      });
    } else {
      await prisma.deliverySlot.create({
        data: {
          label: slot.label,
          startTime: slot.startTime,
          endTime: slot.endTime,
          sortOrder: slot.sortOrder,
          isActive: true,
        },
      });
    }
  }

  const serviceablePincodes = [
    { pincode: '641001', city: 'Coimbatore', district: 'Coimbatore', state: 'Tamil Nadu' },
    { pincode: '638001', city: 'Erode', district: 'Erode', state: 'Tamil Nadu' },
    { pincode: '600001', city: 'Chennai', district: 'Chennai', state: 'Tamil Nadu' },
    { pincode: '620001', city: 'Tiruchirappalli', district: 'Tiruchirappalli', state: 'Tamil Nadu' },
    { pincode: '625001', city: 'Madurai', district: 'Madurai', state: 'Tamil Nadu' },
  ];

  for (const entry of serviceablePincodes) {
    await prisma.serviceablePincode.upsert({
      where: { pincode: entry.pincode },
      update: {
        city: entry.city,
        district: entry.district,
        state: entry.state,
        isActive: true,
      },
      create: {
        pincode: entry.pincode,
        city: entry.city,
        district: entry.district,
        state: entry.state,
        isActive: true,
      },
    });
  }

  const counts = {
    admins: await prisma.adminUser.count(),
    users: await prisma.customerUser.count(),
    products: await prisma.product.count(),
    variants: await prisma.productVariant.count(),
    deliverySlots: await prisma.deliverySlot.count({ where: { isActive: true } }),
    serviceablePincodes: await prisma.serviceablePincode.count({ where: { isActive: true } }),
  };

  console.log('Demo seed complete.');
  console.log('Admin login:', { email: adminEmail, password: adminPassword, id: admin.id });
  console.log('User login:', { email: userEmail, password: userPassword, id: customer.id });
  console.log('Counts:', counts);
};

run()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
