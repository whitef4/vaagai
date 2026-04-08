const fs = require('fs');
const path = require('path');

const rawProducts = [
  { id: 'P001', slug: 'seeraga-samba-rice', name: 'Seeraga Samba Rice (Traditional Aromatic)', category: 'Rice', originalPrice: 189, salePrice: 159, rating: 4.7, reviewCount: 328, inStock: true, variants: [['1 kg', 159], ['5 kg', 749]], tags: ['best-selling', 'ueir-special'] },
  { id: 'P002', slug: 'red-rice-matta', name: 'Red Rice (Kerala Matta)', category: 'Rice', originalPrice: 199, salePrice: 169, rating: 4.6, reviewCount: 241, inStock: true, variants: [['1 kg', 169], ['5 kg', 805]], tags: ['best-selling'] },
  { id: 'P003', slug: 'black-rice-karuppu-kavuni', name: 'Black Rice (Karuppu Kavuni)', category: 'Rice', originalPrice: 269, salePrice: 229, rating: 4.8, reviewCount: 179, inStock: true, variants: [['500 g', 129], ['1 kg', 229]], tags: ['ueir-special', 'new'] },
  { id: 'P004', slug: 'foxtail-millet-thinai', name: 'Foxtail Millet (Thinai)', category: 'Millets', originalPrice: 179, salePrice: 149, rating: 4.7, reviewCount: 302, inStock: true, variants: [['500 g', 82], ['1 kg', 149]], tags: ['best-selling'] },
  { id: 'P005', slug: 'finger-millet-ragi', name: 'Finger Millet (Ragi)', category: 'Millets', originalPrice: 129, salePrice: 109, rating: 4.7, reviewCount: 355, inStock: true, variants: [['500 g', 59], ['1 kg', 109]], tags: ['best-selling', 'new'] },
  { id: 'P006', slug: 'kodo-millet-varagu', name: 'Kodo Millet (Varagu)', category: 'Millets', originalPrice: 189, salePrice: 159, rating: 4.5, reviewCount: 167, inStock: true, variants: [['500 g', 86], ['1 kg', 159]], tags: ['ueir-special'] },
  { id: 'P007', slug: 'barnyard-millet-kuthiraivali', name: 'Barnyard Millet (Kuthiraivali)', category: 'Millets', originalPrice: 209, salePrice: 179, rating: 4.6, reviewCount: 152, inStock: true, variants: [['500 g', 96], ['1 kg', 179]], tags: ['new'] },
  { id: 'P008', slug: 'multi-millet-noodles-180g', name: 'Multi Millet Noodles 180g', category: 'Millet Noodles & Vermicelli', originalPrice: 89, salePrice: 69, rating: 4.5, reviewCount: 411, inStock: true, variants: [['180 g', 69], ['Pack of 3', 199]], tags: ['best-selling', 'combo'] },
  { id: 'P009', slug: 'foxtail-millet-noodles-180g', name: 'Foxtail Millet Noodles 180g', category: 'Millet Noodles & Vermicelli', originalPrice: 92, salePrice: 74, rating: 4.4, reviewCount: 236, inStock: true, variants: [['180 g', 74], ['Pack of 3', 214]], tags: ['new'] },
  { id: 'P010', slug: 'ragi-noodles-180g', name: 'Ragi Noodles 180g', category: 'Millet Noodles & Vermicelli', originalPrice: 90, salePrice: 72, rating: 4.5, reviewCount: 289, inStock: true, variants: [['180 g', 72], ['Pack of 3', 209]], tags: ['best-selling'] },
  { id: 'P011', slug: 'carrot-wheat-pasta-220g', name: 'Carrot Wheat Pasta 220g', category: 'Pasta', originalPrice: 120, salePrice: 95, rating: 4.3, reviewCount: 142, inStock: true, variants: [['220 g', 95], ['Pack of 3', 279]], tags: ['new'] },
  { id: 'P012', slug: 'moringa-wheat-pasta-220g', name: 'Moringa Wheat Pasta 220g', category: 'Pasta', originalPrice: 125, salePrice: 99, rating: 4.4, reviewCount: 119, inStock: true, variants: [['220 g', 99], ['Pack of 3', 289]], tags: ['ueir-special', 'new'] },
  { id: 'P013', slug: 'beetroot-wheat-pasta-220g', name: 'Beetroot Wheat Pasta 220g', category: 'Pasta', originalPrice: 125, salePrice: 99, rating: 4.4, reviewCount: 131, inStock: true, variants: [['220 g', 99], ['Pack of 3', 289]], tags: ['best-selling'] },
  { id: 'P014', slug: 'palm-jaggery-karuppatti-500g', name: 'Palm Jaggery (Karuppatti) 500g', category: 'Jaggery & Sweeteners', originalPrice: 210, salePrice: 165, rating: 4.8, reviewCount: 274, inStock: true, variants: [['500 g', 165], ['1 kg', 319]], tags: ['best-selling', 'ueir-special'] },
  { id: 'P015', slug: 'jaggery-powder-nattu-sakkarai-500g', name: 'Jaggery Powder (Nattu Sakkarai) 500g', category: 'Jaggery & Sweeteners', originalPrice: 149, salePrice: 119, rating: 4.7, reviewCount: 319, inStock: true, variants: [['500 g', 119], ['1 kg', 229]], tags: ['best-selling'] },
  { id: 'P016', slug: 'inthu-salt-rock-salt-1kg', name: 'Inthu Salt (Rock Salt) 1kg', category: 'Spices & Edibles', originalPrice: 79, salePrice: 62, rating: 4.6, reviewCount: 188, inStock: true, variants: [['1 kg', 62]], tags: ['new'] },
  { id: 'P017', slug: 'dry-ginger-powder-sukku-200g', name: 'Dry Ginger Powder (Sukku) 200g', category: 'Spices & Edibles', originalPrice: 139, salePrice: 109, rating: 4.7, reviewCount: 141, inStock: true, variants: [['100 g', 59], ['200 g', 109]], tags: ['ueir-special'] },
  { id: 'P018', slug: 'a2-desi-cow-ghee-500ml', name: 'A2 Desi Cow Ghee 500ml', category: 'Pure Ghee', originalPrice: 820, salePrice: 699, rating: 4.9, reviewCount: 401, inStock: true, variants: [['250 ml', 379], ['500 ml', 699], ['1 L', 1369]], tags: ['best-selling', 'ueir-special'] },
  { id: 'P019', slug: 'country-buffalo-ghee-500ml', name: 'Country Buffalo Ghee 500ml', category: 'Pure Ghee', originalPrice: 730, salePrice: 619, rating: 4.6, reviewCount: 167, inStock: true, variants: [['250 ml', 339], ['500 ml', 619], ['1 L', 1199]], tags: ['new'] },
  { id: 'P020', slug: 'multiflora-raw-honey-500g', name: 'Multiflora Raw Honey 500g', category: 'Honey', originalPrice: 399, salePrice: 329, rating: 4.7, reviewCount: 262, inStock: true, variants: [['250 g', 179], ['500 g', 329]], tags: ['best-selling'] },
  { id: 'P021', slug: 'wild-forest-honey-250g', name: 'Wild Forest Honey 250g', category: 'Honey', originalPrice: 289, salePrice: 229, rating: 4.8, reviewCount: 154, inStock: false, variants: [['250 g', 229], ['500 g', 439]], tags: ['ueir-special', 'new'] },
  { id: 'P022', slug: 'wood-pressed-groundnut-oil-1l', name: 'Wood Pressed Groundnut Oil 1L', category: 'Cold Pressed Oils', originalPrice: 420, salePrice: 349, rating: 4.8, reviewCount: 437, inStock: true, variants: [['500 ml', 189], ['1 L', 349], ['5 L', 1699]], tags: ['best-selling', 'ueir-special'] },
  { id: 'P023', slug: 'cold-pressed-sesame-oil-1l', name: 'Cold Pressed Sesame Oil 1L', category: 'Cold Pressed Oils', originalPrice: 479, salePrice: 399, rating: 4.8, reviewCount: 308, inStock: true, variants: [['500 ml', 214], ['1 L', 399], ['5 L', 1949]], tags: ['best-selling'] },
  { id: 'P024', slug: 'cold-pressed-coconut-oil-1l', name: 'Cold Pressed Coconut Oil 1L', category: 'Cold Pressed Oils', originalPrice: 449, salePrice: 369, rating: 4.7, reviewCount: 276, inStock: true, variants: [['500 ml', 199], ['1 L', 369], ['5 L', 1795]], tags: ['best-selling', 'new'] },
  { id: 'P025', slug: 'cold-pressed-sunflower-oil-1l', name: 'Cold Pressed Sunflower Oil 1L', category: 'Cold Pressed Oils', originalPrice: 379, salePrice: 309, rating: 4.5, reviewCount: 189, inStock: true, variants: [['500 ml', 169], ['1 L', 309], ['5 L', 1499]], tags: ['new'] },
  { id: 'P026', slug: 'premium-almonds-250g', name: 'Premium Almonds 250g', category: 'Dry Fruits', originalPrice: 329, salePrice: 269, rating: 4.7, reviewCount: 223, inStock: true, variants: [['250 g', 269], ['500 g', 529]], tags: ['best-selling'] },
  { id: 'P027', slug: 'whole-cashews-250g', name: 'Whole Cashews 250g', category: 'Dry Fruits', originalPrice: 349, salePrice: 289, rating: 4.6, reviewCount: 194, inStock: true, variants: [['250 g', 289], ['500 g', 569]], tags: ['best-selling', 'new'] },
  { id: 'P028', slug: 'black-raisins-250g', name: 'Black Raisins 250g', category: 'Dry Fruits', originalPrice: 219, salePrice: 169, rating: 4.5, reviewCount: 171, inStock: true, variants: [['250 g', 169], ['500 g', 329]], tags: ['new'] },
  { id: 'P029', slug: 'millet-murukku-200g', name: 'Millet Murukku 200g', category: 'Snacks', originalPrice: 119, salePrice: 89, rating: 4.4, reviewCount: 312, inStock: true, variants: [['200 g', 89], ['Pack of 3', 259]], tags: ['best-selling', 'combo'] },
  { id: 'P030', slug: 'banana-chips-coconut-oil-150g', name: 'Banana Chips in Coconut Oil 150g', category: 'Snacks', originalPrice: 129, salePrice: 99, rating: 4.6, reviewCount: 286, inStock: true, variants: [['150 g', 99], ['Pack of 3', 289]], tags: ['best-selling'] },
  { id: 'P031', slug: 'family-organic-oil-combo-pack', name: 'Family Organic Oil Combo Pack', category: 'Special Combo', originalPrice: 1249, salePrice: 999, rating: 4.8, reviewCount: 143, inStock: true, variants: [['3 x 1 L', 999], ['5 x 1 L', 1599]], tags: ['combo', 'best-selling', 'ueir-special'] },
  { id: 'P032', slug: 'immunity-essentials-combo', name: 'Immunity Essentials Combo', category: 'Special Combo', originalPrice: 999, salePrice: 799, rating: 4.6, reviewCount: 97, inStock: true, variants: [['3 Product Kit', 799]], tags: ['combo', 'ueir-special'] },
];

const categoryMeta = {
  'Rice': { id: 'cat-rice', slug: 'rice', description: 'Traditional unpolished and native rice varieties for healthy meals.' },
  'Millets': { id: 'cat-millets', slug: 'millets', description: 'Ancient millet staples rich in fiber and minerals.' },
  'Millet Noodles & Vermicelli': { id: 'cat-millet-noodles', slug: 'millet-noodles-vermicelli', description: 'Quick-cook millet noodles and vermicelli alternatives.' },
  'Pasta': { id: 'cat-pasta', slug: 'pasta', description: 'Naturally colored wheat pasta with vegetable nutrition.' },
  'Jaggery & Sweeteners': { id: 'cat-jaggery', slug: 'jaggery-sweeteners', description: 'Traditional sweeteners with no refined sugar additives.' },
  'Spices & Edibles': { id: 'cat-spices', slug: 'spices-edibles', description: 'Kitchen essentials sourced from clean farms and mills.' },
  'Pure Ghee': { id: 'cat-ghee', slug: 'pure-ghee', description: 'Traditional bilona-style and village ghee options.' },
  'Honey': { id: 'cat-honey', slug: 'honey', description: 'Raw and unprocessed honey variants with natural enzymes.' },
  'Cold Pressed Oils': { id: 'cat-oils', slug: 'cold-pressed-oils', description: 'Wood and cold pressed oils made in small batches.' },
  'Dry Fruits': { id: 'cat-dry-fruits', slug: 'dry-fruits', description: 'Premium quality nuts and dried fruits for healthy snacking.' },
  'Snacks': { id: 'cat-snacks', slug: 'snacks', description: 'Crunchy millet and traditional snacks made with better oils.' },
  'Special Combo': { id: 'cat-combo', slug: 'special-combo', description: 'Curated value bundles for family wellness and gifting.' },
};

const ingredientsByCategory = {
  'Rice': '100% Unpolished native rice grains',
  'Millets': '100% Whole millet grains',
  'Millet Noodles & Vermicelli': 'Millet flour blend, wheat flour, natural seasonings',
  'Pasta': 'Wheat semolina, vegetable solids, salt',
  'Jaggery & Sweeteners': 'Natural jaggery and traditional sweetener sources',
  'Spices & Edibles': 'Single-origin spice and edible pantry ingredient',
  'Pure Ghee': 'Pure milk fat from grass-fed cattle',
  'Honey': '100% Raw natural honey',
  'Cold Pressed Oils': '100% Cold pressed edible oil',
  'Dry Fruits': 'Premium grade dried nuts and fruits',
  'Snacks': 'Millet, spices, cold pressed oil, and natural seasoning',
  'Special Combo': 'Curated mix of Vaagay organic essentials',
};

const products = rawProducts.map((p) => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  category: p.category,
  images: [
    `https://picsum.photos/seed/${p.slug}-1/900/900`,
    `https://picsum.photos/seed/${p.slug}-2/900/900`,
  ],
  originalPrice: p.originalPrice,
  salePrice: p.salePrice,
  discountPercent: Math.round(((p.originalPrice - p.salePrice) / p.originalPrice) * 100),
  rating: p.rating,
  reviewCount: p.reviewCount,
  inStock: p.inStock,
  variants: p.variants.map(([weight, price]) => ({ weight, price })),
  description: `${p.name} sourced from trusted farms and prepared in small batches for everyday organic living.`,
  benefits: 'Supports clean eating with traditional Indian nutrition and farm-fresh quality.',
  ingredients: ingredientsByCategory[p.category],
  tags: p.tags,
}));

const categoryCounts = products.reduce((acc, p) => {
  acc[p.category] = (acc[p.category] || 0) + 1;
  return acc;
}, {});

const categories = Object.entries(categoryCounts)
  .sort((a, b) => a[0].localeCompare(b[0]))
  .map(([name, productCount]) => {
    const meta = categoryMeta[name];
    return {
      id: meta.id,
      slug: meta.slug,
      name,
      description: meta.description,
      image: `https://picsum.photos/seed/category-${meta.slug}/600/600`,
      productCount,
    };
  });

const dataDir = path.join(process.cwd(), 'apps', 'web', 'src', 'data');
fs.mkdirSync(dataDir, { recursive: true });
fs.writeFileSync(path.join(dataDir, 'products.json'), JSON.stringify(products, null, 2) + '\n');
fs.writeFileSync(path.join(dataDir, 'categories.json'), JSON.stringify(categories, null, 2) + '\n');

console.log(`WROTE_PRODUCTS=${products.length}`);
console.log(`WROTE_CATEGORIES=${categories.length}`);
