import type { WishlistItem as ApiWishlistItem } from '../lib/api'
import type { WishlistItem as LocalWishlistItem } from '../store/wishlistStore'

export const mapApiWishlistItemToLocal = (item: ApiWishlistItem): LocalWishlistItem => {
  const salePrice = item.variant.pricePaise / 100
  const originalPrice =
    item.variant.comparePaise && item.variant.comparePaise > item.variant.pricePaise
      ? item.variant.comparePaise / 100
      : salePrice

  return {
    productId: item.product.id,
    variantId: item.variant.id,
    slug: item.product.slug,
    name: item.product.name,
    image: item.product.imageUrl ?? `https://picsum.photos/seed/${item.product.slug}/900/900`,
    category: 'Organic Products',
    salePrice,
    originalPrice,
    rating: 4.6,
  }
}
