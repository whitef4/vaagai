import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { ApiUnauthorizedError, addToWishlist, removeFromWishlist } from '../../lib/api'
import { useDealCountdown } from '../../hooks/useDealCountdown'
import { useAuthStore } from '../../store/authStore'
import { useCartStore } from '../../store/cartStore'
import { useToastStore } from '../../store/toastStore'
import { useWishlistStore } from '../../store/wishlistStore'
import type { CatalogProduct } from '../../types/catalog'
import { formatCurrency } from '../../utils/formatCurrency'
import { StarRating } from '../ui/StarRating'

type ProductGridCardProps = {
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

const EyeIcon = ({ className = 'h-3.5 w-3.5' }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M2.2 12s3.2-6 9.8-6 9.8 6 9.8 6-3.2 6-9.8 6-9.8-6-9.8-6z" />
    <circle cx="12" cy="12" r="2.8" />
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

export const ProductGridCard = ({ product }: ProductGridCardProps) => {
  const addItem = useCartStore((state) => state.addItem)
  const toggleItem = useWishlistStore((state) => state.toggleItem)
  const isInWishlist = useWishlistStore((state) => state.isInWishlist(product.id))
  const pushToast = useToastStore((state) => state.pushToast)
  const token = useAuthStore((state) => state.accessToken)
  const logout = useAuthStore((state) => state.logout)

  const firstVariant = product.variants[0]
  const variantPrice = firstVariant?.price ?? product.salePrice
  const variantOriginalPrice = firstVariant?.originalPrice ?? product.originalPrice
  const image = product.images[0] ?? 'https://picsum.photos/seed/collection-fallback/800/800'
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
  const lowStockProgress = stockQuantity !== null ? Math.max(8, Math.min(100, Math.round((stockQuantity / 10) * 100))) : 0
  const dealCountdown = useDealCountdown(product.id, product.inStock)
  const isNew = product.tags.includes('new')
  const isBestSeller = product.tags.includes('best-selling')
  const isCombo = product.tags.includes('combo')
  const [isAddedToCart, setIsAddedToCart] = useState(false)
  const [wishlistPulseToken, setWishlistPulseToken] = useState(0)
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
      quantity: 1,
    })
    triggerAddedState()
    pushToast('Added to cart.', 'success', { thumbnail: image })
  }

  const handleToggleWishlist = async () => {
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
      whileHover={{ y: -8 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className="group overflow-hidden rounded-2xl border border-brand-300/50 bg-white p-3 shadow-[0_6px_22px_rgba(26,107,58,0.1)]"
    >
      <div className="relative overflow-hidden rounded-2xl border border-brand-300/30 bg-gradient-to-b from-white via-white to-brand-300/10">
        {product.discountPercent > 0 && (
          <span className="absolute -left-10 top-3 z-30 w-32 -rotate-[34deg] bg-gradient-to-r from-red-600 to-amber-500 py-1 text-center text-[10px] font-bold uppercase tracking-[0.12em] text-white shadow-md">
            Sale
          </span>
        )}
        <div className="absolute right-2 top-2 z-30 flex flex-col items-end gap-1.5">
          {isNew && (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-white">
              <SparkleIcon />
              New
            </span>
          )}
          {isBestSeller && (
            <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-amber-950">
              <RibbonStarIcon />
              Best Seller
            </span>
          )}
          {isCombo && (
            <span className="inline-flex rounded-full bg-brand-600/90 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-white">
              Combo
            </span>
          )}
        </div>

        <Link to={`/products/${product.slug}`} className="absolute inset-0 z-20" aria-label={`View ${product.name}`} />

        <div className="relative h-52 sm:h-56">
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
            <span className="absolute bottom-2 right-2 z-30 inline-flex h-14 w-14 items-center justify-center rounded-full border-2 border-white bg-brand-600 text-center text-[11px] font-extrabold leading-tight text-white shadow-lg">
              {product.discountPercent}% OFF
            </span>
          )}
        </div>

        {product.inStock ? (
          <div className="pointer-events-none absolute inset-0 z-40 hidden bg-zinc-950/10 opacity-0 transition-all duration-300 group-hover:opacity-100 md:flex md:items-end md:p-3">
            <div className="grid w-full gap-2">
              <Link
                to={`/products/${product.slug}`}
                className="pointer-events-auto inline-flex h-9 translate-y-4 items-center justify-center gap-1.5 rounded-xl border border-white/70 bg-white/95 text-xs font-semibold text-zinc-900 opacity-0 transition-all delay-75 duration-300 group-hover:translate-y-0 group-hover:opacity-100 hover:bg-white"
              >
                <EyeIcon />
                Quick View
              </Link>
              <button
                type="button"
                onClick={handleAddToCart}
                className={`pointer-events-auto inline-flex h-9 translate-y-4 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-white opacity-0 transition-all delay-150 duration-300 group-hover:translate-y-0 group-hover:opacity-100 ${
                  isAddedToCart ? 'bg-brand-500 hover:bg-brand-600' : 'bg-brand-600 hover:bg-brand-500'
                }`}
              >
                {isAddedToCart ? (
                  <span className="animate-cart-bounce">
                    <CheckIcon />
                  </span>
                ) : (
                  <CartIcon />
                )}
                {isAddedToCart ? 'Added!' : 'Add to Cart'}
              </button>
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-zinc-900/52 p-3">
            <button
              type="button"
              onClick={handleNotifyMe}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/65 bg-white/90 px-3 py-1.5 text-xs font-semibold text-zinc-900 transition hover:bg-white"
            >
              <BellIcon />
              Notify Me
            </button>
          </div>
        )}
      </div>

      <div className="mt-3 space-y-2.5">
        <Link to={`/products/${product.slug}`} className="line-clamp-2 text-sm font-semibold text-zinc-900 hover:text-brand-600">
          {product.name}
        </Link>
        <p className="text-xs text-zinc-500">{product.category}</p>
        <div className="flex items-center gap-2 text-xs">
          <StarRating rating={product.rating} showValue={false} sizeClassName="h-3.5 w-3.5" />
          <span className="text-zinc-500">{new Intl.NumberFormat('en-IN').format(product.reviewCount)} reviews</span>
        </div>
        <p
          className={`text-xs font-semibold ${
            !product.inStock ? 'text-zinc-500' : isLowStock ? 'text-amber-600' : 'text-brand-700'
          }`}
        >
          {!product.inStock
            ? 'Out of stock'
            : stockQuantity === null
              ? 'In stock'
              : isLowStock
                ? `Hurry up! Only ${stockQuantity} left`
                : `Stock left: ${stockQuantity}`}
        </p>
        {isLowStock && (
          <div className="space-y-1">
            <div className="h-1.5 overflow-hidden rounded-full bg-amber-100">
              <div
                className="h-full rounded-full bg-amber-500 transition-[width] duration-500"
                style={{ width: `${lowStockProgress}%` }}
              />
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-600">Fast moving batch</p>
          </div>
        )}
        {product.inStock && (
          <p className="text-[11px] font-medium text-brand-600">
            {dealCountdown.isExpired ? 'Deal ending soon' : `Flash deal ends in ${dealCountdown.countdownLabel}`}
          </p>
        )}

        <div className="flex items-end gap-2">
          <span className="text-lg font-semibold text-brand-600">{formatCurrency(variantPrice)}</span>
          {variantOriginalPrice > variantPrice && (
            <span className="pb-0.5 text-xs text-zinc-400 line-through">{formatCurrency(variantOriginalPrice)}</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <motion.button
            type="button"
            onClick={handleAddToCart}
            whileTap={{ scale: 0.97 }}
            disabled={!product.inStock}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:bg-zinc-300 ${
              isAddedToCart ? 'bg-brand-600 hover:bg-brand-600' : 'bg-brand-600 hover:bg-brand-500'
            }`}
          >
            {isAddedToCart ? (
              <span className="animate-cart-bounce">
                <CheckIcon />
              </span>
            ) : (
              <CartIcon />
            )}
            {isAddedToCart ? 'Added!' : 'Add to Cart'}
          </motion.button>
          <motion.button
            type="button"
            onClick={handleToggleWishlist}
            whileTap={{ scale: 0.97 }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
              isInWishlist
                ? 'border-red-400 bg-red-50 text-red-600'
                : 'border-brand-300/50 text-zinc-700 hover:border-brand-600 hover:text-brand-700'
            }`}
          >
            <motion.span
              key={`${isInWishlist ? 'in' : 'out'}-${wishlistPulseToken}`}
              initial={{ scale: 0.9 }}
              animate={{ scale: [0.9, 1.18, 1] }}
              transition={{ duration: 0.28, ease: 'easeOut' }}
              className={isInWishlist ? 'text-red-600' : 'text-current'}
            >
              <HeartIcon className="h-4 w-4" filled={isInWishlist} />
            </motion.span>
            {isInWishlist ? 'Wishlisted' : 'Wishlist'}
          </motion.button>
        </div>
      </div>
    </motion.article>
  )
}

