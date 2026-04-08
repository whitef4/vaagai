import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Heart, ShoppingCart } from 'lucide-react'

import { ApiUnauthorizedError, fetchWishlist, removeFromWishlist } from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { useCartStore } from '../store/cartStore'
import { useWishlistStore } from '../store/wishlistStore'
import { formatCurrency } from '../utils/formatCurrency'
import { mapApiWishlistItemToLocal } from '../utils/wishlistMapper'
import { GlassCard, PageShell } from '../components/ui/PageShell'

export const WishlistPageStep10 = () => {
  const token = useAuthStore((state) => state.accessToken)
  const logout = useAuthStore((state) => state.logout)

  const addCartItem = useCartStore((state) => state.addItem)
  const localItems = useWishlistStore((state) => state.items)
  const setLocalItems = useWishlistStore((state) => state.setItems)
  const removeLocalItem = useWishlistStore((state) => state.removeItem)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    let active = true
    const run = async () => {
      try {
        setLoading(true)
        setError(null)
        const items = await fetchWishlist(token)
        if (!active) return
        setLocalItems(items.map(mapApiWishlistItemToLocal))
      } catch (loadError) {
        if (!active) return
        if (loadError instanceof ApiUnauthorizedError) {
          logout()
          return
        }
        setError(loadError instanceof Error ? loadError.message : 'Unable to load wishlist.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [logout, setLocalItems, token])

  if (!token) {
    return <Navigate to="/account/login" replace />
  }

  return (
    <PageShell>
      {/* Header */}
      <div className="flex items-center gap-3">
        <span className="p-2.5 rounded-xl bg-red-50 dark:bg-red-900/20">
          <Heart className="w-5 h-5 text-red-500 dark:text-red-400" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900 sm:text-3xl">Wishlist</h1>
          <p className="text-sm text-zinc-500">Save your favorites and move them to cart anytime.</p>
        </div>
      </div>

      {error && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </motion.div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={`wishlist-skeleton-${index}`} className="h-72 animate-pulse rounded-2xl bg-zinc-100" />
          ))}
        </div>
      ) : localItems.length === 0 ? (
        <GlassCard>
          <div className="flex flex-col items-center py-12 text-center">
            <Heart className="w-16 h-16 mb-4 text-zinc-300 dark:text-zinc-600" strokeWidth={1.5} />
            <h2 className="text-xl font-semibold text-zinc-900">No wishlist items yet</h2>
            <p className="mt-2 text-sm text-zinc-500">Explore products and add your favorites here.</p>
            <Link
              to="/collections"
              className="mt-5 inline-flex items-center rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 transition-colors"
            >
              Browse Collections
            </Link>
          </div>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
          {localItems.map((item, i) => (
            <motion.article
              key={`${item.productId}-${item.variantId ?? item.slug}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06, duration: 0.3 }}
              whileHover={{ y: -3 }}
              className="group overflow-hidden rounded-2xl border border-zinc-200/60 bg-white shadow-sm hover:shadow-md transition-all"
            >
              <Link
                to={`/products/${item.slug}`}
                className="block overflow-hidden bg-gradient-to-b from-white to-brand-300/5"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  loading="lazy"
                  decoding="async"
                  className="h-44 w-full object-contain object-center p-2 transition-transform duration-300 group-hover:scale-105 sm:h-48"
                />
              </Link>
              <div className="p-3 space-y-2">
                <Link to={`/products/${item.slug}`} className="line-clamp-2 text-sm font-semibold text-zinc-900 hover:text-brand-600">
                  {item.name}
                </Link>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-brand-600">{formatCurrency(item.salePrice)}</p>
                  {item.originalPrice > item.salePrice && (
                    <p className="text-xs text-zinc-400 line-through">{formatCurrency(item.originalPrice)}</p>
                  )}
                </div>
              </div>
              <div className="px-3 pb-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    addCartItem({
                      productId: item.productId,
                      variantId: item.variantId,
                      slug: item.slug,
                      name: item.name,
                      image: item.image,
                      category: item.category,
                      variantWeight: 'Default',
                      unitPrice: item.salePrice,
                      originalPrice: item.originalPrice,
                      quantity: 1,
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-500 transition-colors"
                >
                  <ShoppingCart className="w-3 h-3" /> Add to Cart
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!item.variantId) {
                      removeLocalItem(item.productId)
                      return
                    }
                    try {
                      await removeFromWishlist(token, item.variantId)
                      removeLocalItem(item.productId)
                    } catch (removeError) {
                      if (removeError instanceof ApiUnauthorizedError) {
                        logout()
                        return
                      }
                      setError(
                        removeError instanceof Error
                          ? removeError.message
                          : 'Unable to remove wishlist item.',
                      )
                    }
                  }}
                  className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-600 hover:border-red-300 hover:text-red-600 transition-colors"
                >
                  Remove
                </button>
              </div>
            </motion.article>
          ))}
        </div>
      )}

      <p className="text-xs text-zinc-500">Wishlist prices are synced in INR (₹).</p>
    </PageShell>
  )
}
