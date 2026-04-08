import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'

import { CategoryGrid } from '../components/home/CategoryGrid'
import { HeroBanner } from '../components/home/HeroBanner'
import { ProductRow } from '../components/home/ProductRow'
import { ShopByVideos } from '../components/home/ShopByVideos'
import { TrustBadges } from '../components/home/TrustBadges'
import { TrustCounters } from '../components/home/TrustCounters'
import { TestimonialsCarousel } from '../components/home/TestimonialsCarousel'
import { WaveDivider } from '../components/home/WaveDivider'
import { WhyChooseUs } from '../components/home/WhyChooseUs'
import { fetchOrganicRangeCategoryProfiles, fetchWhyChooseUsFeatureImages } from '../lib/api'
import { getFallbackProducts, loadCatalogProducts } from '../lib/catalog-service'
import { slugify } from '../utils/slugify'
import type { CatalogCategory, CatalogProduct } from '../types/catalog'

type HomeCategoryItem = CatalogCategory & { to?: string }

const CATEGORY_FALLBACK_IMAGE = 'https://picsum.photos/seed/vaagay-organic-range/600/600'
const ORGANIC_RANGE_PRIORITY = [
  'Rice',
  'Millets',
  'Spices & Edibles',
  'Pure Ghee',
  'Honey',
  'Snacks',
  'Millet Noodles & Vermicelli',
  'Dry Fruits',
  'Pasta',
  'Cold Pressed Oils',
  'Jaggery & Sweeteners',
  'Special Combo',
]
const ORGANIC_RANGE_PRIORITY_INDEX = new Map(
  ORGANIC_RANGE_PRIORITY.map((categoryName, index) => [slugify(categoryName), index]),
)

const getProductsByTag = (products: CatalogProduct[], tag: CatalogProduct['tags'][number]) =>
  products.filter((product) => product.tags.includes(tag))

const getNewestProducts = (products: CatalogProduct[]) =>
  [...getProductsByTag(products, 'new')].sort((a, b) => b.reviewCount - a.reviewCount).slice(0, 8)

const getOrganicRangeCategories = (
  products: CatalogProduct[],
  categoryProfilesBySlug: Record<string, string>,
): HomeCategoryItem[] => {
  const categoryMap = new Map<string, HomeCategoryItem>()

  for (const product of products) {
    const categoryName = product.category?.trim() || 'Organic Essentials'
    const slug = slugify(categoryName)
    const image = product.images[0] ?? CATEGORY_FALLBACK_IMAGE
    const existing = categoryMap.get(slug)

    if (existing) {
      existing.productCount += 1
      if (!existing.image) existing.image = image
      continue
    }

    categoryMap.set(slug, {
      id: `cat-${slug}`,
      slug,
      name: categoryName,
      description: `${categoryName} curated for healthy daily essentials.`,
      image,
      productCount: 1,
      to: `/collections/${slug}`,
    })
  }

  return Array.from(categoryMap.values())
    .map((category) => ({
      ...category,
      image: categoryProfilesBySlug[category.slug] ?? category.image,
    }))
    .sort((a, b) => {
      const aPriority = ORGANIC_RANGE_PRIORITY_INDEX.get(slugify(a.name))
      const bPriority = ORGANIC_RANGE_PRIORITY_INDEX.get(slugify(b.name))
      if (typeof aPriority === 'undefined' && typeof bPriority === 'undefined') {
        return a.name.localeCompare(b.name, 'en')
      }
      if (typeof aPriority === 'undefined') return 1
      if (typeof bPriority === 'undefined') return -1
      return aPriority - bPriority
    })
}

const sectionMotion = {
  initial: { opacity: 0, y: 14 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.4, ease: 'easeOut' as const },
}

export const HomePageStep5 = () => {
  const [products, setProducts] = useState<CatalogProduct[]>(getFallbackProducts())
  const [categoryProfilesBySlug, setCategoryProfilesBySlug] = useState<Record<string, string>>({})
  const [whyChooseUsFeatureImages, setWhyChooseUsFeatureImages] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const run = async () => {
      const [productResponse, profileResponse, whyChooseUsImages] = await Promise.all([
        loadCatalogProducts(),
        fetchOrganicRangeCategoryProfiles().catch(() => ({} as Record<string, string>)),
        fetchWhyChooseUsFeatureImages().catch(() => ({} as Record<string, string>)),
      ])
      if (!active) return
      setProducts(productResponse.products)
      setCategoryProfilesBySlug(profileResponse)
      setWhyChooseUsFeatureImages(whyChooseUsImages)
      setLoading(false)
    }
    void run()
    return () => {
      active = false
    }
  }, [])

  const newProducts = useMemo(() => getNewestProducts(products), [products])
  const bestSellingProducts = useMemo(() => getProductsByTag(products, 'best-selling').slice(0, 8), [products])
  const vaagySpecialProducts = useMemo(() => getProductsByTag(products, 'vaagy-special').slice(0, 8), [products])
  const comboProducts = useMemo(() => getProductsByTag(products, 'combo').slice(0, 8), [products])
  const organicRangeItems = useMemo(
    () => getOrganicRangeCategories(products, categoryProfilesBySlug),
    [categoryProfilesBySlug, products],
  )

  return (
    <section className="space-y-3 sm:space-y-3 lg:space-y-3">
      <motion.div
        {...sectionMotion}
        className="home-organic-section home-organic-section--hero relative -mt-8 w-screen max-w-none"
        style={{ left: '50%', marginLeft: '-50vw' }}
      >
        <HeroBanner />
      </motion.div>

      <motion.div {...sectionMotion} className="home-organic-section home-organic-section--left">
        <CategoryGrid categories={organicRangeItems} />
      </motion.div>

      <motion.div {...sectionMotion} className="home-organic-section home-organic-section--right">
        <ShopByVideos />
      </motion.div>

      <WaveDivider tone="sage" />

      <motion.div {...sectionMotion} className="home-organic-section home-organic-section--left">
        <ProductRow
          eyebrow="New Arrivals"
          title="New Products"
          subtitle="Elevate your health with our organic delights - Shop now and experience the natural difference!"
          products={loading ? [] : newProducts}
          viewAllTo="/collections"
          layout="grid"
          gridCols={4}
          variant="reference-grid"
          mobileQuickAdd
          mobileTwoColumns
        />
      </motion.div>

      <motion.div {...sectionMotion} className="home-organic-section home-organic-section--right">
        <ProductRow
          eyebrow="Popular"
          title="Best Selling"
          subtitle="Most-loved picks trusted by recurring Vaagay customers."
          products={loading ? [] : bestSellingProducts}
          viewAllTo="/collections/best-selling"
        />
      </motion.div>

      <motion.div {...sectionMotion} className="home-organic-section home-organic-section--left">
        <ProductRow
          eyebrow="Signature"
          title="Vaagy Special"
          subtitle="Curated house favorites inspired by traditional Tamil pantry choices."
          products={loading ? [] : vaagySpecialProducts}
          viewAllTo="/collections/vaagy-special"
        />
      </motion.div>

      <motion.div {...sectionMotion} className="home-organic-section home-organic-section--right">
        <ProductRow
          eyebrow="Value Packs"
          title="Special Combo Offers"
          subtitle="Value packs for families who stock smart and eat clean."
          products={loading ? [] : comboProducts}
          viewAllTo="/collections/special-combo"
        />
      </motion.div>

      <WaveDivider tone="gold" />

      <motion.div {...sectionMotion} className="home-organic-section home-organic-section--left">
        <TestimonialsCarousel />
      </motion.div>

      <motion.div {...sectionMotion} className="home-organic-section home-organic-section--right hidden sm:block">
        <WhyChooseUs featureImages={whyChooseUsFeatureImages} />
      </motion.div>

      <motion.div {...sectionMotion} className="home-organic-section home-organic-section--left">
        <TrustCounters />
      </motion.div>

      <WaveDivider tone="mint" flip className="hidden sm:block" />

      <motion.div {...sectionMotion} className="home-organic-section home-organic-section--right">
        <TrustBadges />
      </motion.div>

      <motion.div {...sectionMotion} className="home-organic-section home-organic-section--right sm:hidden">
        <WhyChooseUs featureImages={whyChooseUsFeatureImages} />
      </motion.div>

    </section>
  )
}
