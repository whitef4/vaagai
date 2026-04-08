import { mapApiProductToCatalogProduct, mapApiProductsToCatalog } from './catalog'
import { fetchProductBySlug, fetchProducts, fetchSimilarProducts } from './api'
import type { ProductQueryParams } from '../hooks/useProducts'
import type { CatalogCategory, CatalogProduct } from '../types/catalog'
import { filterAndSortProducts, type ProductFilterState } from '../utils/filterProducts'

const fallbackProducts: CatalogProduct[] = []
const fallbackCategories: CatalogCategory[] = []

export const getFallbackProducts = () => fallbackProducts

export const getFallbackCategories = () => fallbackCategories

export const loadCatalogProducts = async (params?: ProductQueryParams) => {
  try {
    const products = await fetchProducts(params)
    return {
      products: mapApiProductsToCatalog(products),
      source: 'api' as const,
    }
  } catch {
    return {
      products: fallbackProducts,
      source: 'api-unavailable' as const,
    }
  }
}

export const loadCatalogProductBySlug = async (slug: string) => {
  try {
    const product = await fetchProductBySlug(slug)
    return {
      product: mapApiProductToCatalogProduct(product),
      source: 'api' as const,
    }
  } catch {
    return {
      product: null,
      source: 'api-unavailable' as const,
    }
  }
}

export const loadSimilarCatalogProducts = async (slug: string) => {
  try {
    const products = await fetchSimilarProducts(slug)
    return {
      products: mapApiProductsToCatalog(products),
      source: 'api' as const,
    }
  } catch {
    return {
      products: [],
      source: 'api-unavailable' as const,
    }
  }
}

export const filterFallbackCatalogProducts = (state: ProductFilterState) =>
  filterAndSortProducts(fallbackProducts, state)
