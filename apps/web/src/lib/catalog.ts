import type { Product, ProductVariant } from './api'
import type { CatalogCategory, CatalogProduct, CatalogTag, CatalogVariant } from '../types/catalog'
import { slugify } from '../utils/slugify'

const FALLBACK_CATEGORY = 'Organic Essentials'

const toRupees = (paise: number) => {
  if (!Number.isFinite(paise)) return 0
  return Math.round(paise) / 100
}

const toRoundedRating = (value: number | null) => {
  const rating = Number.isFinite(value) ? Number(value) : 4.4
  return Math.max(1, Math.min(5, Number(rating.toFixed(1))))
}

const cleanCategory = (category: string | null) => {
  const value = category?.trim()
  return value && value.length > 0 ? value : FALLBACK_CATEGORY
}

const resolveImageUrl = (imageUrl: string | null, slug: string, index: number) =>
  imageUrl?.trim() ? imageUrl : `https://picsum.photos/seed/${slug}-${index}/900/900`

const isVideoMediaUrl = (value: string) => /\.(mp4|webm|mov|m4v|ogg)(?:$|[?#])/i.test(value)

const toVariantLabel = (variant: ProductVariant) => {
  const label = variant.label?.trim()
  if (label) return label
  if (typeof variant.quantityMl === 'number' && Number.isFinite(variant.quantityMl)) {
    if (variant.quantityMl >= 1000 && variant.quantityMl % 1000 === 0) {
      return `${variant.quantityMl / 1000} L`
    }
    return `${variant.quantityMl} ml`
  }
  return 'Standard'
}

const toCatalogVariant = (variant: ProductVariant): CatalogVariant => {
  const price = toRupees(variant.pricePaise)
  const compare = variant.comparePaise && variant.comparePaise > 0 ? toRupees(variant.comparePaise) : undefined
  return {
    id: variant.id,
    weight: toVariantLabel(variant),
    price,
    originalPrice: compare && compare > price ? compare : undefined,
    quantityMl: variant.quantityMl,
  }
}

const deriveTagSet = (product: Product, _rating: number, discountPercent: number): CatalogTag[] => {
  const tags = new Set<CatalogTag>()
  if (discountPercent >= 18) tags.add('new')
  // Admin-controlled flags take priority over heuristics
  if (product.isVaagaySpecial) tags.add('vaagy-special')
  if (product.isSpecialCombo) tags.add('combo')
  // Fallback heuristics for products not explicitly tagged
  const lowerName = product.name.toLowerCase()
  const lowerCategory = (product.category ?? '').toLowerCase()
  if (!product.isSpecialCombo && (lowerCategory.includes('combo') || lowerName.includes('combo'))) tags.add('combo')
  // best-selling is computed separately in mapApiProductsToCatalog
  return tags.size === 0 ? ['new'] : Array.from(tags)
}

const defaultBenefits = (category: string) =>
  `Clean, farm-fresh ${category.toLowerCase()} curated for everyday Indian cooking and healthy living.`

const defaultIngredients = (name: string) => `100% natural ingredients in ${name}.`

export const mapApiProductToCatalogProduct = (product: Product): CatalogProduct => {
  const category = cleanCategory(product.category)
  const variants = product.variants.map(toCatalogVariant)
  const fallbackVariantPrice = toRupees(product.variants[0]?.pricePaise ?? 0)
  const salePrice = variants[0]?.price ?? fallbackVariantPrice
  const compareValues = variants
    .map((variant) => variant.originalPrice ?? variant.price)
    .filter((value) => Number.isFinite(value))
  const originalPrice = Math.max(salePrice, Math.max(...(compareValues.length > 0 ? compareValues : [salePrice])))
  const discountPercent =
    originalPrice > salePrice ? Math.round(((originalPrice - salePrice) / originalPrice) * 100) : 0
  const rating = toRoundedRating(product.averageRating)
  const primaryImage = resolveImageUrl(product.imageUrl, product.slug, 1)
  const hoverMediaUrls = Array.from(
    new Set(
      product.hoverImageUrls
        .map((value) => value.trim())
        .filter(Boolean)
        .filter((value) => value !== primaryImage),
    ),
  )
  const imageUrls = Array.from(
    new Set([
      primaryImage,
      ...hoverMediaUrls.filter((value) => !isVideoMediaUrl(value)).slice(0, 4),
    ]),
  )

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    category,
    images: imageUrls,
    hoverMediaUrls,
    originalPrice,
    salePrice,
    discountPercent,
    rating,
    reviewCount: product.reviewCount,
    inStock: product.stockStatus === 'IN_STOCK' && product.stockQuantity > 0,
    variants,
    description: product.description,
    shortDescription: product.shortDescription ?? undefined,
    benefits: defaultBenefits(category),
    ingredients: defaultIngredients(product.name),
    tags: deriveTagSet(product, rating, discountPercent),
    stockStatus: product.stockStatus,
    stockQuantity: product.stockQuantity,
  }
}

export const mapApiProductsToCatalog = (products: Product[]) => {
  const catalogProducts = products.map(mapApiProductToCatalogProduct)

  // Compute the top 20% best-selling products based on soldCount
  const withSoldCount = products
    .map((apiProduct, index) => ({ soldCount: apiProduct.soldCount ?? 0, index }))
    .sort((a, b) => b.soldCount - a.soldCount)

  const topCount = Math.max(1, Math.ceil(products.length * 0.2))
  const topIndices = new Set(withSoldCount.slice(0, topCount).map((entry) => entry.index))

  for (const index of topIndices) {
    const product = catalogProducts[index]
    if (product && !product.tags.includes('best-selling')) {
      product.tags = [...product.tags, 'best-selling']
    }
  }

  return catalogProducts
}

export const buildCategoriesFromProducts = (products: CatalogProduct[]): CatalogCategory[] => {
  const counts = new Map<string, number>()
  for (const product of products) {
    const category = cleanCategory(product.category)
    counts.set(category, (counts.get(category) ?? 0) + 1)
  }

  return Array.from(counts.entries())
    .map(([name, productCount]) => {
      const slug = slugify(name)
      return {
        id: `cat-${slug}`,
        slug,
        name,
        description: `${name} curated for clean and fresh daily use.`,
        image: `https://picsum.photos/seed/category-${slug}/600/600`,
        productCount,
      } satisfies CatalogCategory
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
}
