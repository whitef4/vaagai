import 'dotenv/config';

import { prisma } from '../lib/prisma.js';

const legacyWoodPressedSlugs = ['groundnut-oil-wood-pressed', 'coconut-oil-wood-pressed'];

const removeWoodPressedPhrases = (value: string) =>
  value
    .replace(/\(\s*wood\s*[-\s]*pressed\s*\)/gi, '')
    .replace(/\bwood\s*[-\s]*cold\s*[-\s]*pressed\b/gi, 'cold pressed')
    .replace(/\bwood\s*[-\s]*pressed\b/gi, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();

const sanitizeRequired = (value: string) => {
  const cleaned = removeWoodPressedPhrases(value);
  return cleaned.length > 0 ? cleaned : value;
};

const sanitizeOptional = (value: string | null) => {
  if (value === null) return null;
  const cleaned = removeWoodPressedPhrases(value);
  return cleaned.length > 0 ? cleaned : null;
};

const run = async () => {
  const deleteResult = await prisma.product.deleteMany({
    where: {
      slug: {
        in: legacyWoodPressedSlugs,
      },
    },
  });

  const products = await prisma.product.findMany({
    select: {
      id: true,
      name: true,
      description: true,
      shortDescription: true,
    },
  });

  let updatedProducts = 0;
  for (const product of products) {
    const nextName = sanitizeRequired(product.name);
    const nextDescription = sanitizeRequired(product.description);
    const nextShortDescription = sanitizeOptional(product.shortDescription);

    const shouldUpdate =
      nextName !== product.name ||
      nextDescription !== product.description ||
      nextShortDescription !== product.shortDescription;

    if (!shouldUpdate) continue;

    await prisma.product.update({
      where: { id: product.id },
      data: {
        name: nextName,
        description: nextDescription,
        shortDescription: nextShortDescription,
      },
    });
    updatedProducts += 1;
  }

  const orderItems = await prisma.orderItem.findMany({
    select: {
      id: true,
      productName: true,
    },
  });

  let updatedOrderItems = 0;
  for (const item of orderItems) {
    const nextProductName = sanitizeRequired(item.productName);
    if (nextProductName === item.productName) continue;

    await prisma.orderItem.update({
      where: { id: item.id },
      data: { productName: nextProductName },
    });
    updatedOrderItems += 1;
  }

  console.log('Removed "wood pressed" wording.');
  console.log(
    JSON.stringify(
      {
        deletedLegacyProducts: deleteResult.count,
        scannedProducts: products.length,
        updatedProducts,
        scannedOrderItems: orderItems.length,
        updatedOrderItems,
      },
      null,
      2,
    ),
  );
};

run()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
