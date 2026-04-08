import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';

import { writeAuditLog } from '../../lib/audit.js';
import { requireAdmin } from '../../middleware/require-admin.js';
import { asyncHandler } from '../../utils/async-handler.js';

export const siteRouter = Router();
export const adminSiteRouter = Router();

const SITE_SETTINGS_FILE = path.resolve(process.cwd(), 'apps', 'api', 'data', 'site-settings.json');
const HOME_HERO_SLIDE_COUNT = 5;
const DEFAULT_HOME_HERO_DESKTOP_SLIDES = [
  '/images/hero/slide-1.png',
  '/images/hero/slide-2.png',
  '/images/hero/slide-3.png',
  '/images/hero/slide-4.png',
  '/images/hero/slide-5.png',
] as const;
const DEFAULT_HOME_HERO_MOBILE_SLIDES = [
  '/images/hero/slide-1.png',
  '/images/hero/slide-2.png',
  '/images/hero/slide-3.png',
  '/images/hero/slide-4.png',
  '/images/hero/slide-5.png',
] as const;
const WHY_CHOOSE_US_FEATURE_IDS = [
  'feature-organic',
  'feature-farm-direct',
  'feature-lab-tested',
  'feature-eco-packaging',
] as const;
const WHY_CHOOSE_US_FEATURE_ID_SET = new Set<string>(WHY_CHOOSE_US_FEATURE_IDS);
type HomeHeroSlidesConfig = {
  desktopSlides: string[];
  mobileSlides: string[];
};

type ShopVideoItem = {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  videoUrl: string;
  duration: string;
  category: string;
  productName?: string;
  productPrice?: number;
  productImage?: string;
  productImages?: string[];
  productDescription?: string;
  productUrl?: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

const SHOP_VIDEO_DURATION_PATTERN = /^([0-5]?\d):([0-5]\d)$/;
const DEFAULT_SHOP_BY_VIDEOS: ShopVideoItem[] = [
  {
    id: 'shop-video-001',
    title: 'Moringa Herbal Tea Demo',
    description: 'Quick brew and usage tips for moringa herbal infusion.',
    thumbnail: 'https://picsum.photos/seed/vaagay-reel-1/720/1280',
    videoUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
    duration: '00:26',
    category: 'Herbal',
    productName: 'Moringa Herbal Tea 45g',
    productPrice: 240,
    productImage: 'https://picsum.photos/seed/vaagay-reel-prod-1/180/180',
    productUrl: '/collections',
    isActive: true,
    sortOrder: 1,
    createdAt: '2026-03-24T09:00:00.000Z',
    updatedAt: '2026-03-24T09:00:00.000Z',
  },
  {
    id: 'shop-video-002',
    title: 'Moringa Wheat Noodles Recipe',
    description: 'A fast stir-fry meal idea with moringa wheat noodles.',
    thumbnail: 'https://picsum.photos/seed/vaagay-reel-2/720/1280',
    videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
    duration: '00:29',
    category: 'Noodles',
    productName: 'Moringa Wheat Noodles 220g',
    productPrice: 171,
    productImage: 'https://picsum.photos/seed/vaagay-reel-prod-2/180/180',
    productUrl: '/collections',
    isActive: true,
    sortOrder: 2,
    createdAt: '2026-03-24T09:01:00.000Z',
    updatedAt: '2026-03-24T09:01:00.000Z',
  },
  {
    id: 'shop-video-003',
    title: 'Desi Honey Sourcing Story',
    description: 'See how pure desi honey is sourced and bottled.',
    thumbnail: 'https://picsum.photos/seed/vaagay-reel-3/720/1280',
    videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    duration: '00:24',
    category: 'Honey',
    productName: 'Desi Honey 500g',
    productPrice: 387,
    productImage: 'https://picsum.photos/seed/vaagay-reel-prod-3/180/180',
    productUrl: '/collections',
    isActive: true,
    sortOrder: 3,
    createdAt: '2026-03-24T09:02:00.000Z',
    updatedAt: '2026-03-24T09:02:00.000Z',
  },
  {
    id: 'shop-video-004',
    title: 'Wood Pressed Oil Morning Routine',
    description: 'How we use wood pressed oils in daily breakfast prep.',
    thumbnail: 'https://picsum.photos/seed/vaagay-reel-4/720/1280',
    videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    duration: '00:31',
    category: 'Wood Pressed Oils',
    productName: 'A2 Desi Cow Ghee 500ml',
    productPrice: 1046,
    productImage: 'https://picsum.photos/seed/vaagay-reel-prod-4/180/180',
    productUrl: '/collections',
    isActive: true,
    sortOrder: 4,
    createdAt: '2026-03-24T09:03:00.000Z',
    updatedAt: '2026-03-24T09:03:00.000Z',
  },
  {
    id: 'shop-video-005',
    title: 'Palm Jaggery Powder Uses',
    description: 'Easy ways to replace refined sugar in drinks and sweets.',
    thumbnail: 'https://picsum.photos/seed/vaagay-reel-5/720/1280',
    videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
    duration: '00:23',
    category: 'Jaggery',
    productName: 'Palm Jaggery Powder 500g',
    productPrice: 627,
    productImage: 'https://picsum.photos/seed/vaagay-reel-prod-5/180/180',
    productUrl: '/collections',
    isActive: true,
    sortOrder: 5,
    createdAt: '2026-03-24T09:04:00.000Z',
    updatedAt: '2026-03-24T09:04:00.000Z',
  },
  {
    id: 'shop-video-006',
    title: 'Tomato Wheat Noodles Quick Toss',
    description: 'A spicy pan-toss style wheat noodles snack in minutes.',
    thumbnail: 'https://picsum.photos/seed/vaagay-reel-6/720/1280',
    videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
    duration: '00:22',
    category: 'Noodles',
    productName: 'Tomato Wheat Noodles 220g',
    productPrice: 171,
    productImage: 'https://picsum.photos/seed/vaagay-reel-prod-6/180/180',
    productUrl: '/collections',
    isActive: true,
    sortOrder: 6,
    createdAt: '2026-03-24T09:05:00.000Z',
    updatedAt: '2026-03-24T09:05:00.000Z',
  },
  {
    id: 'shop-video-007',
    title: 'Millet Instant Noodles Plating',
    description: 'Serving ideas for millet noodles to keep meals exciting.',
    thumbnail: 'https://picsum.photos/seed/vaagay-reel-7/720/1280',
    videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMobster.mp4',
    duration: '00:20',
    category: 'Millets',
    productName: 'Wheat Instant Noodles 250g',
    productPrice: 56,
    productImage: 'https://picsum.photos/seed/vaagay-reel-prod-7/180/180',
    productUrl: '/collections',
    isActive: true,
    sortOrder: 7,
    createdAt: '2026-03-24T09:06:00.000Z',
    updatedAt: '2026-03-24T09:06:00.000Z',
  },
  {
    id: 'shop-video-008',
    title: 'Organic Pantry Starter Essentials',
    description: 'A practical shopping list for a clean pantry setup.',
    thumbnail: 'https://picsum.photos/seed/vaagay-reel-8/720/1280',
    videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerRoots.mp4',
    duration: '00:27',
    category: 'Pantry',
    productName: 'Milora 60% Cocoa Bar',
    productPrice: 389,
    productImage: 'https://picsum.photos/seed/vaagay-reel-prod-8/180/180',
    productUrl: '/collections',
    isActive: true,
    sortOrder: 8,
    createdAt: '2026-03-24T09:07:00.000Z',
    updatedAt: '2026-03-24T09:07:00.000Z',
  },
];

type SiteSettingsFile = {
  homeHeroSlides?: string[];
  homeHeroDesktopSlides?: string[];
  homeHeroMobileSlides?: string[];
  organicRangeCategoryProfiles?: Record<string, string>;
  whyChooseUsFeatureImages?: Record<string, string>;
  shopByVideos?: ShopVideoItem[];
};

const normalizeHomeHeroSlides = (slides: unknown, fallbackSlides: readonly string[]): string[] => {
  const rawSlides = Array.isArray(slides) ? slides : [];
  const trimmedSlides = rawSlides
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter(Boolean);
  return Array.from({ length: HOME_HERO_SLIDE_COUNT }, (_value, index) => {
    return trimmedSlides[index] ?? fallbackSlides[index] ?? fallbackSlides[0];
  });
};

const normalizeCategorySlug = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const isValidUrl = (value: string) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const isValidProductLink = (value: string) => {
  if (!value.trim()) return false;
  if (value.startsWith('/')) return true;
  return isValidUrl(value);
};

const normalizeOrganicRangeCategoryProfiles = (profiles: unknown): Record<string, string> => {
  if (!profiles || typeof profiles !== 'object' || Array.isArray(profiles)) {
    return {};
  }

  const normalizedProfiles: Record<string, string> = {};
  for (const [rawCategory, rawImageUrl] of Object.entries(profiles as Record<string, unknown>)) {
    if (typeof rawCategory !== 'string' || typeof rawImageUrl !== 'string') continue;
    const slug = normalizeCategorySlug(rawCategory);
    const imageUrl = rawImageUrl.trim();
    if (!slug || !imageUrl || !isValidUrl(imageUrl)) continue;
    normalizedProfiles[slug] = imageUrl;
  }

  return normalizedProfiles;
};

const normalizeWhyChooseUsFeatureImages = (images: unknown): Record<string, string> => {
  if (!images || typeof images !== 'object' || Array.isArray(images)) {
    return {};
  }

  const normalizedImages: Record<string, string> = {};
  for (const [rawFeatureId, rawImageUrl] of Object.entries(images as Record<string, unknown>)) {
    if (typeof rawFeatureId !== 'string' || typeof rawImageUrl !== 'string') continue;
    const featureId = rawFeatureId.trim().toLowerCase();
    const imageUrl = rawImageUrl.trim();
    if (!featureId || !imageUrl || !WHY_CHOOSE_US_FEATURE_ID_SET.has(featureId) || !isValidUrl(imageUrl)) continue;
    normalizedImages[featureId] = imageUrl;
  }

  return normalizedImages;
};

const toIsoDateString = (value: unknown, fallback: string) => {
  if (typeof value === 'string' && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  return fallback;
};

const normalizeDuration = (value: unknown, fallback: string) => {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  const matched = SHOP_VIDEO_DURATION_PATTERN.exec(trimmed);
  if (!matched) return fallback;
  const minutes = matched[1]!.padStart(2, '0');
  const seconds = matched[2]!;
  return `${minutes}:${seconds}`;
};

const normalizeShopByVideos = (videos: unknown, { useFallback = true }: { useFallback?: boolean } = {}): ShopVideoItem[] => {
  const fallbackItems = DEFAULT_SHOP_BY_VIDEOS;
  const sourceItems = Array.isArray(videos) ? videos : [];
  if (sourceItems.length === 0) {
    return useFallback ? fallbackItems.map((item) => ({ ...item })) : [];
  }

  const usedIds = new Set<string>();
  const normalized: ShopVideoItem[] = [];

  sourceItems.forEach((entry, index) => {
    const raw = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
    const fallback = fallbackItems[index % fallbackItems.length] ?? fallbackItems[0]!;

    const normalizedTitle = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : fallback.title;
    const normalizedDescription =
      typeof raw.description === 'string' ? raw.description.trim() : fallback.description;
    const thumbnail = typeof raw.thumbnail === 'string' ? raw.thumbnail.trim() : '';
    const videoUrl = typeof raw.videoUrl === 'string' ? raw.videoUrl.trim() : '';
    const category = typeof raw.category === 'string' && raw.category.trim() ? raw.category.trim() : fallback.category;
    const productName =
      typeof raw.productName === 'string' && raw.productName.trim()
        ? raw.productName.trim()
        : fallback.productName;
    const productPrice =
      typeof raw.productPrice === 'number' && Number.isFinite(raw.productPrice) && raw.productPrice > 0
        ? Math.round(raw.productPrice * 100) / 100
        : fallback.productPrice;
    const productImage = typeof raw.productImage === 'string' ? raw.productImage.trim() : '';
    const productUrl = typeof raw.productUrl === 'string' ? raw.productUrl.trim() : '';
    
    const productDescription = typeof raw.productDescription === 'string' ? raw.productDescription.trim() : fallback.productDescription ?? '';
    const rawProductImages = Array.isArray(raw.productImages) ? raw.productImages : typeof raw.productImages === 'string' ? [raw.productImages] : [];
    const normalizedProductImages = rawProductImages
      .map((url) => (typeof url === 'string' ? url.trim() : ''))
      .filter((url) => isValidUrl(url));
    const sortOrder =
      typeof raw.sortOrder === 'number' && Number.isFinite(raw.sortOrder)
        ? Math.max(0, Math.floor(raw.sortOrder))
        : index + 1;
    const createdAt = toIsoDateString(raw.createdAt, fallback.createdAt);
    const updatedAt = toIsoDateString(raw.updatedAt, createdAt);
    const duration = normalizeDuration(raw.duration, fallback.duration);
    const isActive = typeof raw.isActive === 'boolean' ? raw.isActive : fallback.isActive;

    if (!isValidUrl(thumbnail) || !isValidUrl(videoUrl)) {
      return;
    }

    let id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `${fallback.id}-${index + 1}`;
    if (usedIds.has(id)) {
      id = `${id}-${index + 1}`;
    }
    usedIds.add(id);

    const normalizedProductImage = isValidUrl(productImage)
      ? productImage
      : isValidUrl(fallback.productImage ?? '')
        ? fallback.productImage
        : undefined;
    const normalizedProductUrl = isValidProductLink(productUrl)
      ? productUrl
      : isValidProductLink(fallback.productUrl ?? '')
        ? fallback.productUrl
        : undefined;

    const finalProductImages = normalizedProductImages.length > 0
      ? normalizedProductImages
      : (normalizedProductImage ? [normalizedProductImage] : fallback.productImages ?? []);

    normalized.push({
      id,
      title: normalizedTitle,
      description: normalizedDescription,
      thumbnail,
      videoUrl,
      duration,
      category,
      productName: productName?.trim() ? productName.trim() : undefined,
      productPrice: typeof productPrice === 'number' && Number.isFinite(productPrice) ? productPrice : undefined,
      productImage: normalizedProductImage,
      productImages: finalProductImages,
      productDescription: productDescription || undefined,
      productUrl: normalizedProductUrl,
      isActive,
      sortOrder,
      createdAt,
      updatedAt,
    });
  });

  normalized.sort((a, b) => {
    if (a.sortOrder === b.sortOrder) {
      return a.createdAt.localeCompare(b.createdAt);
    }
    return a.sortOrder - b.sortOrder;
  });

  const resequenced = normalized.map((item, index) => ({
    ...item,
    sortOrder: index + 1,
  }));

  if (!resequenced.length) {
    return useFallback ? fallbackItems.map((item) => ({ ...item })) : [];
  }

  return resequenced;
};

const readSiteSettings = (): SiteSettingsFile => {
  try {
    if (!fs.existsSync(SITE_SETTINGS_FILE)) {
      return {};
    }
    const raw = fs.readFileSync(SITE_SETTINGS_FILE, 'utf8');
    if (!raw.trim()) {
      return {};
    }
    const parsed = JSON.parse(raw) as SiteSettingsFile;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const writeSiteSettings = (settings: SiteSettingsFile) => {
  fs.mkdirSync(path.dirname(SITE_SETTINGS_FILE), { recursive: true });
  fs.writeFileSync(SITE_SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8');
};

const getHomeHeroSlidesConfig = (): HomeHeroSlidesConfig => {
  const settings = readSiteSettings();
  const desktopSlides = normalizeHomeHeroSlides(
    settings.homeHeroDesktopSlides ?? settings.homeHeroSlides,
    DEFAULT_HOME_HERO_DESKTOP_SLIDES,
  );
  const mobileSlides = normalizeHomeHeroSlides(
    settings.homeHeroMobileSlides ?? settings.homeHeroSlides ?? settings.homeHeroDesktopSlides,
    DEFAULT_HOME_HERO_MOBILE_SLIDES,
  );
  return {
    desktopSlides,
    mobileSlides,
  };
};

const setHomeHeroSlidesConfig = ({ desktopSlides, mobileSlides }: HomeHeroSlidesConfig): HomeHeroSlidesConfig => {
  const settings = readSiteSettings();
  const normalizedDesktopSlides = normalizeHomeHeroSlides(desktopSlides, DEFAULT_HOME_HERO_DESKTOP_SLIDES);
  const normalizedMobileSlides = normalizeHomeHeroSlides(mobileSlides, DEFAULT_HOME_HERO_MOBILE_SLIDES);
  writeSiteSettings({
    ...settings,
    // Keep legacy field for backwards compatibility.
    homeHeroSlides: normalizedDesktopSlides,
    homeHeroDesktopSlides: normalizedDesktopSlides,
    homeHeroMobileSlides: normalizedMobileSlides,
  });
  return {
    desktopSlides: normalizedDesktopSlides,
    mobileSlides: normalizedMobileSlides,
  };
};

const getOrganicRangeCategoryProfiles = () => {
  const settings = readSiteSettings();
  return normalizeOrganicRangeCategoryProfiles(settings.organicRangeCategoryProfiles);
};

const setOrganicRangeCategoryProfiles = (profiles: unknown) => {
  const settings = readSiteSettings();
  const normalizedProfiles = normalizeOrganicRangeCategoryProfiles(profiles);
  writeSiteSettings({
    ...settings,
    organicRangeCategoryProfiles: normalizedProfiles,
  });
  return normalizedProfiles;
};

const getWhyChooseUsFeatureImages = () => {
  const settings = readSiteSettings();
  return normalizeWhyChooseUsFeatureImages(settings.whyChooseUsFeatureImages);
};

const setWhyChooseUsFeatureImages = (images: unknown) => {
  const settings = readSiteSettings();
  const normalizedImages = normalizeWhyChooseUsFeatureImages(images);
  writeSiteSettings({
    ...settings,
    whyChooseUsFeatureImages: normalizedImages,
  });
  return normalizedImages;
};

type GetShopByVideosOptions = {
  includeInactive?: boolean;
  useFallback?: boolean;
};

const getShopByVideos = ({ includeInactive = true, useFallback = true }: GetShopByVideosOptions = {}) => {
  const settings = readSiteSettings();
  const normalizedVideos = normalizeShopByVideos(settings.shopByVideos, { useFallback });
  if (includeInactive) {
    return normalizedVideos;
  }
  return normalizedVideos.filter((item) => item.isActive);
};

const setShopByVideos = (videos: unknown) => {
  const settings = readSiteSettings();
  const normalizedVideos = normalizeShopByVideos(videos, { useFallback: false });
  writeSiteSettings({
    ...settings,
    shopByVideos: normalizedVideos,
  });
  return normalizedVideos;
};

const homeHeroSlidesPayloadSchema = z.union([
  z.object({
    slides: z.array(z.string().trim().url()).length(HOME_HERO_SLIDE_COUNT),
  }),
  z.object({
    desktopSlides: z.array(z.string().trim().url()).length(HOME_HERO_SLIDE_COUNT),
    mobileSlides: z.array(z.string().trim().url()).length(HOME_HERO_SLIDE_COUNT),
  }),
]);
const organicRangeCategoryProfilesPayloadSchema = z.object({
  profiles: z.record(z.string(), z.string().trim().url()),
});
const whyChooseUsFeatureImagesPayloadSchema = z.object({
  images: z.record(z.string(), z.string().trim().url()),
});
const shopVideoItemPayloadSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().max(520).optional(),
  thumbnail: z.string().trim().url(),
  videoUrl: z.string().trim().url(),
  duration: z.string().trim().regex(SHOP_VIDEO_DURATION_PATTERN),
  category: z.string().trim().max(120).optional(),
  productName: z.string().trim().max(160).optional(),
  productPrice: z.number().nonnegative().optional(),
  productImage: z.string().trim().url().optional(),
  productImages: z.array(z.string().trim().url()).max(10).optional(),
  productDescription: z.string().max(3000).optional(),
  productUrl: z
    .string()
    .trim()
    .refine((value) => value.startsWith('/') || isValidUrl(value), {
      message: 'productUrl must be an absolute URL or a route path starting with /',
    })
    .optional(),
  isActive: z.boolean(),
  sortOrder: z.number().int().nonnegative(),
  createdAt: z.string().trim().optional(),
  updatedAt: z.string().trim().optional(),
});
const shopByVideosPayloadSchema = z.object({
  videos: z.array(shopVideoItemPayloadSchema).max(60),
});

siteRouter.get(
  '/home-hero-slides',
  asyncHandler(async (_req, res) => {
    const slidesConfig = getHomeHeroSlidesConfig();
    res.status(200).json({
      slides: slidesConfig.desktopSlides,
      desktopSlides: slidesConfig.desktopSlides,
      mobileSlides: slidesConfig.mobileSlides,
    });
  }),
);

siteRouter.get(
  '/organic-range-category-profiles',
  asyncHandler(async (_req, res) => {
    res.status(200).json({ profiles: getOrganicRangeCategoryProfiles() });
  }),
);

siteRouter.get(
  '/why-choose-us-feature-images',
  asyncHandler(async (_req, res) => {
    res.status(200).json({ images: getWhyChooseUsFeatureImages() });
  }),
);

siteRouter.get(
  '/shop-by-videos',
  asyncHandler(async (_req, res) => {
    res.status(200).json({ videos: getShopByVideos({ includeInactive: false, useFallback: true }) });
  }),
);

adminSiteRouter.get(
  '/home-hero-slides',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const slidesConfig = getHomeHeroSlidesConfig();
    res.status(200).json({
      slides: slidesConfig.desktopSlides,
      desktopSlides: slidesConfig.desktopSlides,
      mobileSlides: slidesConfig.mobileSlides,
    });
  }),
);

adminSiteRouter.get(
  '/organic-range-category-profiles',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    res.status(200).json({ profiles: getOrganicRangeCategoryProfiles() });
  }),
);

adminSiteRouter.get(
  '/why-choose-us-feature-images',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    res.status(200).json({ images: getWhyChooseUsFeatureImages() });
  }),
);

adminSiteRouter.get(
  '/shop-by-videos',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    res.status(200).json({ videos: getShopByVideos({ includeInactive: true, useFallback: true }) });
  }),
);

adminSiteRouter.put(
  '/home-hero-slides',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = homeHeroSlidesPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const slidesConfig =
      'slides' in parsed.data
        ? setHomeHeroSlidesConfig({
            desktopSlides: parsed.data.slides,
            mobileSlides: parsed.data.slides,
          })
        : setHomeHeroSlidesConfig({
            desktopSlides: parsed.data.desktopSlides,
            mobileSlides: parsed.data.mobileSlides,
          });

    await writeAuditLog({
      req,
      action: 'HOME_HERO_SLIDES_UPDATE',
      entityType: 'SiteSetting',
      entityId: 'homeHeroSlides',
      payload: {
        desktopSlidesCount: slidesConfig.desktopSlides.length,
        mobileSlidesCount: slidesConfig.mobileSlides.length,
      },
    });

    res.status(200).json({
      slides: slidesConfig.desktopSlides,
      desktopSlides: slidesConfig.desktopSlides,
      mobileSlides: slidesConfig.mobileSlides,
    });
  }),
);

adminSiteRouter.put(
  '/organic-range-category-profiles',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = organicRangeCategoryProfilesPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const profiles = setOrganicRangeCategoryProfiles(parsed.data.profiles);
    await writeAuditLog({
      req,
      action: 'ORGANIC_RANGE_CATEGORY_PROFILES_UPDATE',
      entityType: 'SiteSetting',
      entityId: 'organicRangeCategoryProfiles',
      payload: {
        categoryCount: Object.keys(profiles).length,
      },
    });

    res.status(200).json({ profiles });
  }),
);

adminSiteRouter.put(
  '/why-choose-us-feature-images',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = whyChooseUsFeatureImagesPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const images = setWhyChooseUsFeatureImages(parsed.data.images);
    await writeAuditLog({
      req,
      action: 'WHY_CHOOSE_US_FEATURE_IMAGES_UPDATE',
      entityType: 'SiteSetting',
      entityId: 'whyChooseUsFeatureImages',
      payload: {
        featureCount: Object.keys(images).length,
      },
    });

    res.status(200).json({ images });
  }),
);

adminSiteRouter.put(
  '/shop-by-videos',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = shopByVideosPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid payload', errors: parsed.error.flatten() });
      return;
    }

    const videos = setShopByVideos(parsed.data.videos);
    await writeAuditLog({
      req,
      action: 'SHOP_BY_VIDEOS_UPDATE',
      entityType: 'SiteSetting',
      entityId: 'shopByVideos',
      payload: {
        totalCount: videos.length,
        activeCount: videos.filter((video) => video.isActive).length,
      },
    });

    res.status(200).json({ videos });
  }),
);
