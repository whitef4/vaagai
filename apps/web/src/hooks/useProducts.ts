import { useCallback, useEffect, useState } from 'react'

import { mapApiProductsToCatalog } from '../lib/catalog'
import { fetchProducts } from '../lib/api'
import type { CatalogCategory, CatalogProduct } from '../types/catalog'
import { slugify } from '../utils/slugify'

export type ProductQueryParams = {
  q?: string
  category?: string
  inStock?: boolean
  sort?: 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'rating_desc'
}

export const useProducts = (params?: ProductQueryParams) => {
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [categories, setCategories] = useState<CatalogCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [source, setSource] = useState<'api' | 'api-unavailable'>('api')

  const load = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const apiProducts = await fetchProducts(params)
      const mappedProducts = mapApiProductsToCatalog(apiProducts)
      const categoryMap = new Map<string, CatalogCategory>()
      for (const product of mappedProducts) {
        const categoryName = product.category?.trim() || 'Organic Essentials'
        const slug = slugify(categoryName)
        const existing = categoryMap.get(slug)
        if (existing) {
          existing.productCount += 1
          if (!existing.image && product.images[0]) {
            existing.image = product.images[0]
          }
          continue
        }
        categoryMap.set(slug, {
          id: `cat-${slug}`,
          slug,
          name: categoryName,
          description: `${categoryName} available in Vaagay catalog.`,
          image: product.images[0] ?? '',
          productCount: 1,
        })
      }
      setProducts(mappedProducts)
      setCategories(Array.from(categoryMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'en')))
      setSource('api')
    } catch (loadError) {
      setProducts([])
      setCategories([])
      setSource('api-unavailable')
      setError(loadError instanceof Error ? loadError.message : 'Unable to load products')
    } finally {
      setLoading(false)
    }
  }, [params])

  useEffect(() => {
    void load()
  }, [load])

  return {
    products,
    categories,
    loading,
    error,
    source,
    refetch: load,
  }
}
