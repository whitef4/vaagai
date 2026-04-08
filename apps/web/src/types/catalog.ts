export type CatalogTag = 'best-selling' | 'new' | 'vaagy-special' | 'combo'

export type CatalogVariant = {
  id?: string
  weight: string
  price: number
  originalPrice?: number
  quantityMl?: number | null
}

export type CatalogProduct = {
  id: string
  slug: string
  name: string
  category: string
  images: string[]
  hoverMediaUrls?: string[]
  originalPrice: number
  salePrice: number
  discountPercent: number
  rating: number
  reviewCount: number
  inStock: boolean
  variants: CatalogVariant[]
  description: string
  shortDescription?: string
  benefits: string
  ingredients: string
  tags: CatalogTag[]
  stockStatus?: string
  stockQuantity?: number
}

export type CatalogCategory = {
  id: string
  slug: string
  name: string
  description: string
  image: string
  productCount: number
}
