import type { CatalogProduct } from '../types/catalog'
import { slugify } from './slugify'

export type SortOption =
  | 'featured'
  | 'best-selling'
  | 'a-z'
  | 'z-a'
  | 'price-low-high'
  | 'price-high-low'
  | 'newest'

export type ProductFilterState = {
  query: string
  selectedCategorySlugs: string[]
  minPrice: number
  maxPrice: number
  selectedRatings: number[]
  sortBy: SortOption
}

const getIdNumber = (id: string) => {
  const parsed = Number(id.replace(/\D+/g, ''))
  return Number.isFinite(parsed) ? parsed : 0
}

const toFeaturedScore = (product: CatalogProduct) => {
  let score = 0
  if (product.tags.includes('best-selling')) score += 3000
  if (product.tags.includes('vaagy-special')) score += 1500
  if (product.tags.includes('new')) score += 700
  score += Math.round(product.rating * 100)
  score += Math.min(product.reviewCount, 999)
  return score
}

const matchesSearchQuery = (product: CatalogProduct, query: string) => {
  if (!query) return true
  const normalized = query.toLowerCase()
  const terms = [
    product.name,
    product.category,
    ...product.variants.map((variant) => variant.weight),
  ]
  return terms.some((term) => term.toLowerCase().includes(normalized))
}

export const filterAndSortProducts = (
  products: CatalogProduct[],
  state: ProductFilterState,
) => {
  const selectedCategorySet = new Set(state.selectedCategorySlugs)

  const filtered = products.filter((product) => {
    const categorySlug = slugify(product.category)
    const productPrice = Math.max(0, product.salePrice)
    const queryMatch = matchesSearchQuery(product, state.query)
    const categoryMatch =
      selectedCategorySet.size === 0 || selectedCategorySet.has(categorySlug)
    const priceMatch =
      productPrice >= state.minPrice && productPrice <= state.maxPrice
    const ratingMatch =
      state.selectedRatings.length === 0 ||
      state.selectedRatings.some((rating) => product.rating >= rating)

    return queryMatch && categoryMatch && priceMatch && ratingMatch
  })

  const sorted = [...filtered]
  switch (state.sortBy) {
    case 'best-selling':
      sorted.sort((a, b) => {
        const bestA = a.tags.includes('best-selling') ? 1 : 0
        const bestB = b.tags.includes('best-selling') ? 1 : 0
        if (bestA !== bestB) return bestB - bestA
        if (a.reviewCount !== b.reviewCount) return b.reviewCount - a.reviewCount
        return b.rating - a.rating
      })
      break
    case 'a-z':
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'en'))
      break
    case 'z-a':
      sorted.sort((a, b) => b.name.localeCompare(a.name, 'en'))
      break
    case 'price-low-high':
      sorted.sort((a, b) => a.salePrice - b.salePrice)
      break
    case 'price-high-low':
      sorted.sort((a, b) => b.salePrice - a.salePrice)
      break
    case 'newest':
      sorted.sort((a, b) => {
        const newA = a.tags.includes('new') ? 1 : 0
        const newB = b.tags.includes('new') ? 1 : 0
        if (newA !== newB) return newB - newA
        return getIdNumber(b.id) - getIdNumber(a.id)
      })
      break
    case 'featured':
    default:
      sorted.sort((a, b) => toFeaturedScore(b) - toFeaturedScore(a))
      break
  }

  return sorted
}
