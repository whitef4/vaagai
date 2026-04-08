import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { ApiUnauthorizedError, addToWishlist, removeFromWishlist } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { useCartStore } from '../../store/cartStore'
import { useToastStore } from '../../store/toastStore'
import { useWishlistStore } from '../../store/wishlistStore'
import type { CatalogProduct } from '../../types/catalog'
import { formatCurrency } from '../../utils/formatCurrency'

type ProductCardProps = {
  product: CatalogProduct
}

type IconProps = {
  className?: string
}

const HOVER_VIDEO_MEDIA_PATTERN = /\.(mp4|webm|mov|m4v|ogg)(?:$|[?#])/i

const isVideoMediaUrl = (value: string) => HOVER_VIDEO_MEDIA_PATTERN.test(value)

const SparkleIcon = ({ className = 'h-3 w-3' }: IconProps) => (
  <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden="true">
    <path d="M10 2.3l1.2 3.3 3.5 1.2-3.5 1.2L10 11.3 8.8 8 5.3 6.8 8.8 5.6 10 2.3z" />
  </svg>
)

const RibbonStarIcon = ({ className = 'h-3 w-3' }: IconProps) => (
  <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden="true">
    <path d="M10 1.8l2 4 4.4.6-3.2 3.1.8 4.4-4-2.2-4 2.2.8-4.4L3.6 6.4l4.4-.6 2-4z" />
  </svg>
)

const CartIcon = ({ className = 'h-3.5 w-3.5' }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M3 4h2l2.4 11h10.8l2-8H7.4" />
    <circle cx="10" cy="20" r="1.2" />
    <circle cx="18" cy="20" r="1.2" />
  </svg>
)

const BellIcon = ({ className = 'h-3.5 w-3.5' }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 4a4 4 0 00-4 4v2.6c0 1-.4 2-.9 2.8L5.6 16h12.8l-1.5-2.6a5.3 5.3 0 01-.9-2.8V8a4 4 0 00-4-4z" />
    <path d="M9.8 18a2.2 2.2 0 004.4 0" />
  </svg>
)

const HeartIcon = ({ className = 'h-3.5 w-3.5', filled = false }: IconProps & { filled?: boolean }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <path d="M20.8 8.8c0 5.2-8.8 10.4-8.8 10.4S3.2 14 3.2 8.8a5 5 0 019-3 5 5 0 018.6 3z" />
  </svg>
)

const CheckIcon = ({ className = 'h-3.5 w-3.5' }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M5 12.5l4.2 4.2L19 7" />
  </svg>
)

export const ProductCard = ({ product }: ProductCardProps) => {
  const addItem = useCartStore((state) => state.addItem)
  const toggleItem = useWishlistStore((state) => state.toggleItem)
  const isInWishlist = useWishlistStore((state) => state.isInWishlist(product.id))
  const pushToast = useToastStore((state) => state.pushToast)
  const token = useAuthStore((state) => state.accessToken)
  const logout = useAuthStore((state) => state.logout)

  const firstVariant = product.variants[0]
  const variantPrice = firstVariant?.price ?? product.salePrice
  const variantOriginalPrice = firstVariant?.originalPrice ?? product.originalPrice
  const image = product.images[0] ?? 'https://picsum.photos/seed/fallback-product/800/800'
  const hoverMediaUrls = (product.hoverMediaUrls ?? product.images.filter((item) => item && item !== image))
    .map((item) => item.trim())
    .filter(Boolean)
    .filter((item) => item !== image)
  const hoverMedia = hoverMediaUrls[0] ?? null
  const hoverMediaIsVideo = hoverMedia ? isVideoMediaUrl(hoverMedia) : false
  const stockQuantity =
    typeof product.stockQuantity === 'number' && Number.isFinite(product.stockQuantity)
      ? Math.max(Math.trunc(product.stockQuantity), 0)
      : null
  const isLowStock = product.inStock && stockQuantity !== null && stockQuantity > 0 && stockQuantity < 10
  const isNew = product.tags.includes('new')
  const isBestSeller = product.tags.includes('best-selling')
  const isCombo = product.tags.includes('combo')
  const [isAddedToCart, setIsAddedToCart] = useState(false)
  const [wishlistPulseToken, setWishlistPulseToken] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const addFeedbackTimeoutRef = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (addFeedbackTimeoutRef.current !== null) {
        window.clearTimeout(addFeedbackTimeoutRef.current)
      }
    },
    [],
  )

  const triggerAddedState = () => {
    setIsAddedToCart(true)
    if (addFeedbackTimeoutRef.current !== null) {
      window.clearTimeout(addFeedbackTimeoutRef.current)
    }
    addFeedbackTimeoutRef.current = window.setTimeout(() => {
      setIsAddedToCart(false)
      addFeedbackTimeoutRef.current = null
    }, 1200)
  }

  const handleAddToCart = () => {
    if (!firstVariant || !product.inStock) {
      pushToast('Product is currently out of stock.', 'error')
      return
    }
    addItem({
      productId: product.id,
      variantId: firstVariant.id,
      slug: product.slug,
      name: product.name,
      image,
      category: product.category,
      variantWeight: firstVariant.weight,
      unitPrice: variantPrice,
      originalPrice: variantOriginalPrice,
      quantity: quantity,
    })
    triggerAddedState()
    setQuantity(1)
    pushToast('Added to cart.', 'success', { thumbnail: image })
  }

  const handleWishlistToggle = async () => {
    const shouldAdd = !isInWishlist
    setWishlistPulseToken((value) => value + 1)
    toggleItem({
      productId: product.id,
      variantId: firstVariant?.id,
      slug: product.slug,
      name: product.name,
      image,
      category: product.category,
      salePrice: variantPrice,
      originalPrice: variantOriginalPrice,
      rating: product.rating,
    })
    pushToast(shouldAdd ? 'Added to wishlist.' : 'Removed from wishlist.', 'success', {
      thumbnail: image,
    })
    if (!token || !firstVariant?.id) return
    try {
      if (shouldAdd) await addToWishlist(token, firstVariant.id)
      else await removeFromWishlist(token, firstVariant.id)
    } catch (error) {
      if (error instanceof ApiUnauthorizedError) {
        logout()
      }
    }
  }

  const handleNotifyMe = () => {
    pushToast('We will notify you when this product is back in stock.', 'info', {
      thumbnail: image,
    })
  }

  return (
    <motion.article
      whileHover={{ y: -6 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className="group w-full shrink-0 rounded-2xl border border-brand-300/40 bg-white p-4 shadow-[0_4px_16px_rgba(26,107,58,0.08)] hover:shadow-[0_12px_32px_rgba(26,107,58,0.16)] transition-shadow"
    >
      <div className="relative overflow-hidden rounded-2xl border border-brand-300/30 bg-gradient-to-b from-white via-white to-brand-300/10">
        {product.discountPercent > 0 && (
          <span className="absolute -left-12 top-4 z-30 w-36 -rotate-[35deg] bg-gradient-to-r from-rose-600 via-red-500 to-orange-500 py-1.5 text-center text-xs font-black uppercase tracking-[0.15em] text-white shadow-lg drop-shadow-md">
            On Sale
          </span>
        )}
        <div className="absolute right-3 top-3 z-30 flex flex-col items-end gap-2">
          {isNew && (
            <motion.span
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.3 }}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-500 to-teal-600 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-white shadow-md backdrop-blur-sm"
            >
              <SparkleIcon className="h-3.5 w-3.5" />
              New
            </motion.span>
          )}
          {isBestSeller && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-amber-950 shadow-md backdrop-blur-sm">
              <RibbonStarIcon className="h-3.5 w-3.5" />
              Best Seller
            </span>
          )}
          {isCombo && (
            <span className="inline-flex rounded-full bg-gradient-to-r from-purple-600 to-pink-600 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white shadow-md backdrop-blur-sm">
              Combo Deal
            </span>
          )}
        </div>

        <Link to={`/products/${product.slug}`} className="absolute inset-0 z-20" aria-label={`View ${product.name}`} />

        <div className="relative h-72 sm:h-80">
          <div className="pointer-events-none absolute inset-0 z-10 -translate-x-full bg-gradient-to-r from-white/0 via-white/35 to-white/0 opacity-0 transition-all duration-700 group-hover:translate-x-full group-hover:opacity-100" />
          <img
            src={image}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className={`relative z-[1] h-full w-full object-contain object-center p-2 ${
              hoverMedia
                ? 'opacity-100 transition-opacity duration-300 group-hover:opacity-0'
                : 'transition-all duration-500 group-hover:scale-[1.03] group-hover:brightness-110'
            }`}
          />
          {hoverMedia && (
            hoverMediaIsVideo ? (
              <video
                src={hoverMedia}
                muted
                loop
                playsInline
                autoPlay
                preload="metadata"
                className="absolute inset-0 z-[2] h-full w-full object-contain object-center p-2 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                onCanPlay={(event) => {
                  void event.currentTarget.play().catch(() => {})
                }}
              />
            ) : (
              <img
                src={hoverMedia}
                alt={`${product.name} alternate view`}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 z-[2] h-full w-full object-contain object-center p-2 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              />
            )
          )}
          {product.discountPercent > 0 && (
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.1, duration: 0.35 }}
              className="absolute bottom-3 right-3 z-30 flex h-16 w-16 items-center justify-center rounded-full border-3 border-white bg-gradient-to-br from-rose-500 to-red-600 text-center shadow-xl drop-shadow-lg"
            >
              <div className="flex flex-col items-center">
                <span className="text-2xl font-black text-white leading-none">{product.discountPercent}</span>
                <span className="text-[10px] font-extrabold text-white/95 mt-0.5">OFF</span>
              </div>
            </motion.div>
          )}
        </div>

        {product.inStock ? (
          <div className="pointer-events-none absolute inset-0 z-40 hidden bg-gradient-to-t from-zinc-950/70 via-zinc-950/40 to-transparent opacity-0 transition-all duration-300 group-hover:opacity-100 md:flex md:flex-col md:items-center md:justify-end md:p-6">
            <div className="pointer-events-auto space-y-3 w-full">
              <div className="flex items-center justify-center gap-4 bg-white/95 rounded-lg px-4 py-3 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="inline-flex h-8 w-8 items-center justify-center text-lg font-bold text-brand-600 hover:bg-brand-50 rounded transition-colors"
                >
                  -
                </button>
                <span className="w-8 text-center text-lg font-bold text-zinc-900">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity(quantity + 1)}
                  className="inline-flex h-8 w-8 items-center justify-center text-lg font-bold text-brand-600 hover:bg-brand-50 rounded transition-colors"
                >
                  +
                </button>
              </div>
              <motion.button
                type="button"
                onClick={handleAddToCart}
                whileTap={{ scale: 0.96 }}
                className={`pointer-events-auto w-full inline-flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-bold text-white opacity-0 transition-all translate-y-4 duration-300 group-hover:translate-y-0 group-hover:opacity-100 hover:shadow-lg ${
                  isAddedToCart
                    ? 'bg-brand-500 hover:bg-brand-600'
                    : 'bg-gradient-to-r from-brand-500 to-brand-600 hover:from-brand-600 hover:to-brand-700'
                }`}
              >
                {isAddedToCart ? (
                  <span className="animate-cart-bounce">
                    <CheckIcon className="h-4 w-4" />
                  </span>
                ) : (
                  <CartIcon className="h-4 w-4" />
                )}
                {isAddedToCart ? 'Added!' : 'ADD TO CART'}
              </motion.button>
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-zinc-900/60 p-3 rounded-2xl">
            <button
              type="button"
              onClick={handleNotifyMe}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-white/80 bg-white/95 px-4 py-2 text-xs font-bold text-zinc-900 transition-all hover:bg-white hover:shadow-lg backdrop-blur-sm"
            >
              <BellIcon />
              Notify Me
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 space-y-2">
        <Link
          to={`/products/${product.slug}`}
          className="line-clamp-2 text-sm font-bold text-zinc-900 transition-colors hover:text-brand-600"
        >
          {product.name}
        </Link>
        <div className="flex items-end gap-2">
          <span className="text-lg font-black text-brand-600">{formatCurrency(variantPrice)}</span>
          {variantOriginalPrice > variantPrice && (
            <span className="pb-1 text-xs text-zinc-400 line-through">{formatCurrency(variantOriginalPrice)}</span>
          )}
        </div>
        <p className="text-xs font-medium text-zinc-500">{firstVariant ? firstVariant.weight : 'Standard'}</p>
        <p
          className={`text-xs font-bold ${
            !product.inStock ? 'text-zinc-500' : isLowStock ? 'text-amber-600' : 'text-brand-600'
          }`}
        >
          {!product.inStock
            ? 'Out of stock'
            : stockQuantity === null
              ? 'In stock'
              : isLowStock
                ? `Hurry! Only ${stockQuantity} left`
                : `Stock: ${stockQuantity}`}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <motion.button
          type="button"
          onClick={handleAddToCart}
          whileTap={{ scale: 0.96 }}
          disabled={!product.inStock}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-white transition-all duration-200 disabled:cursor-not-allowed disabled:bg-zinc-300 md:hidden ${
            isAddedToCart
              ? 'bg-brand-500 hover:bg-brand-600 shadow-md'
              : 'bg-gradient-to-r from-brand-600 to-brand-500 hover:from-brand-600 hover:to-brand-600 hover:shadow-lg'
          }`}
        >
          {isAddedToCart ? (
            <span className="animate-cart-bounce">
              <CheckIcon />
            </span>
          ) : (
            <CartIcon />
          )}
          {isAddedToCart ? 'Added!' : 'Add'}
        </motion.button>
        <motion.button
          type="button"
          onClick={handleWishlistToggle}
          whileTap={{ scale: 0.96 }}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2.5 text-xs font-bold transition-all duration-200 ${
            isInWishlist
              ? 'border-rose-400 bg-rose-50 text-rose-600 shadow-sm'
              : 'border-brand-300/50 text-zinc-700 hover:border-brand-500 hover:text-brand-600 hover:bg-brand-50'
          }`}
        >
          <motion.span
            key={`${isInWishlist ? 'in' : 'out'}-${wishlistPulseToken}`}
            initial={{ scale: 0.8 }}
            animate={{ scale: [0.8, 1.2, 1] }}
            transition={{ duration: 0.32, ease: 'easeOut' }}
            className={isInWishlist ? 'text-rose-600' : 'text-current'}
          >
            <HeartIcon className="h-4 w-4" filled={isInWishlist} />
          </motion.span>
          {isInWishlist ? 'Wishlisted' : 'Wishlist'}
        </motion.button>
      </div>
    </motion.article>
  )
}

