import { motion } from 'framer-motion'
import { Check, ShoppingCart } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { useCartStore } from '../../store/cartStore'
import { useToastStore } from '../../store/toastStore'
import type { CatalogProduct } from '../../types/catalog'
import { formatCurrency } from '../../utils/formatCurrency'
import { StarRating } from '../ui/StarRating'

type ReferenceGridProductCardProps = {
  product: CatalogProduct
  animationDelay?: number
  imageHeightClassName?: string
  mobileQuickAdd?: boolean
}

const HOVER_VIDEO_MEDIA_PATTERN = /\.(mp4|webm|mov|m4v|ogg)(?:$|[?#])/i

const isVideoMediaUrl = (value: string) => HOVER_VIDEO_MEDIA_PATTERN.test(value)

export const ReferenceGridProductCard = ({
  product,
  animationDelay = 0,
  imageHeightClassName = 'h-[290px]',
  mobileQuickAdd = false,
}: ReferenceGridProductCardProps) => {
  const addItem = useCartStore((state) => state.addItem)
  const pushToast = useToastStore((state) => state.pushToast)

  const firstVariant = product.variants[0]
  const salePrice = firstVariant?.price ?? product.salePrice
  const originalPrice = firstVariant?.originalPrice ?? product.originalPrice
  const image = product.images[0] ?? `https://picsum.photos/seed/new-products-${product.slug}/960/960`
  const hoverMediaUrls = (product.hoverMediaUrls ?? product.images.filter((item) => item && item !== image))
    .map((item) => item.trim())
    .filter(Boolean)
    .filter((item) => item !== image)
  const hoverMedia = hoverMediaUrls[0] ?? null
  const hoverMediaIsVideo = hoverMedia ? isVideoMediaUrl(hoverMedia) : false
  const reviewCountLabel = new Intl.NumberFormat('en-IN').format(Math.max(product.reviewCount, 0))
  const hasVariantRange = product.variants.length > 1
  const descriptionText = (product.shortDescription || product.description || '').trim()
  const discountPercent =
    product.discountPercent > 0
      ? product.discountPercent
      : originalPrice > salePrice
        ? Math.round(((originalPrice - salePrice) / originalPrice) * 100)
        : 0
  const stockCap =
    typeof product.stockQuantity === 'number' && Number.isFinite(product.stockQuantity)
      ? Math.max(Math.trunc(product.stockQuantity), 1)
      : 20
  const compactMobileLayout = mobileQuickAdd

  const [selectedQuantity, setSelectedQuantity] = useState(1)
  const [isAddedToCart, setIsAddedToCart] = useState(false)
  const addFeedbackTimeoutRef = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (addFeedbackTimeoutRef.current !== null) {
        window.clearTimeout(addFeedbackTimeoutRef.current)
      }
    },
    [],
  )

  const updateSelectedQuantity = (delta: -1 | 1) => {
    setSelectedQuantity((current) => Math.max(1, Math.min(stockCap, current + delta)))
  }

  const handleQuickAdd = () => {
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
      variantWeight: firstVariant.weight || 'Standard',
      unitPrice: salePrice,
      originalPrice,
      quantity: selectedQuantity,
    })
    setIsAddedToCart(true)
    if (addFeedbackTimeoutRef.current !== null) {
      window.clearTimeout(addFeedbackTimeoutRef.current)
    }
    addFeedbackTimeoutRef.current = window.setTimeout(() => {
      setIsAddedToCart(false)
      addFeedbackTimeoutRef.current = null
    }, 1200)
    pushToast('Added to cart.', 'success', { thumbnail: image })
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ delay: animationDelay, duration: 0.35, ease: 'easeOut' }}
      className="flex h-full flex-col text-center"
    >
      <div className="group relative overflow-hidden rounded-sm bg-white shadow-[0_6px_18px_rgba(15,23,42,0.08)]">
        {discountPercent > 0 && (
          <span className="absolute left-3 top-3 z-20 rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
            {discountPercent}% OFF
          </span>
        )}
        <Link to={`/products/${product.slug}`} className="block">
          <div className={`relative overflow-hidden bg-white ${imageHeightClassName}`}>
            <img
              src={image}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className={`h-full w-full object-contain p-3 ${
                hoverMedia
                  ? 'opacity-100 transition-opacity duration-300 group-hover:opacity-0'
                  : 'transition-transform duration-300 group-hover:scale-[1.02]'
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
                  poster={image}
                  className="absolute inset-0 h-full w-full object-contain p-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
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
                  className="absolute inset-0 h-full w-full object-contain p-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
              )
            )}
          </div>
        </Link>
        {mobileQuickAdd && (
          product.inStock ? (
            <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.5rem_3.1rem] border-t border-brand-700/10 bg-brand-600 text-white md:hidden">
              <button
                type="button"
                onClick={() => updateSelectedQuantity(-1)}
                className="h-10 border-r border-white/25 text-lg font-semibold transition-colors hover:bg-brand-700/55"
                aria-label={`Decrease quantity for ${product.name}`}
              >
                -
              </button>
              <span className="flex h-10 items-center justify-center text-base font-semibold">
                {selectedQuantity}
              </span>
              <button
                type="button"
                onClick={() => updateSelectedQuantity(1)}
                className="h-10 border-l border-r border-white/25 text-lg font-semibold transition-colors hover:bg-brand-700/55"
                aria-label={`Increase quantity for ${product.name}`}
              >
                +
              </button>
              <button
                type="button"
                onClick={handleQuickAdd}
                className="inline-flex h-10 items-center justify-center transition-colors hover:bg-brand-700/55"
                aria-label={isAddedToCart ? `${product.name} added to cart` : `Add ${product.name} to cart`}
              >
                {isAddedToCart ? (
                  <Check className="h-4 w-4 animate-cart-bounce" />
                ) : (
                  <ShoppingCart className="h-4 w-4" />
                )}
              </button>
            </div>
          ) : (
            <div className="h-10 border-t border-zinc-900/10 bg-zinc-900/70 text-center text-[0.75rem] font-bold tracking-[0.06em] text-white md:hidden">
              <span className="flex h-full items-center justify-center">OUT OF STOCK</span>
            </div>
          )
        )}
        {product.inStock ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden translate-y-full opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 md:flex">
            <div className="pointer-events-auto grid w-full grid-cols-[40px_52px_40px_1fr] items-center bg-brand-600/95 text-white backdrop-blur-sm">
              <button
                type="button"
                onClick={() => updateSelectedQuantity(-1)}
                className="h-11 text-lg font-bold hover:bg-brand-700/50"
                aria-label={`Decrease quantity for ${product.name}`}
              >
                -
              </button>
              <span className="border-x border-white/25 text-center text-lg font-semibold">
                {selectedQuantity}
              </span>
              <button
                type="button"
                onClick={() => updateSelectedQuantity(1)}
                className="h-11 text-lg font-bold hover:bg-brand-700/50"
                aria-label={`Increase quantity for ${product.name}`}
              >
                +
              </button>
              <button
                type="button"
                onClick={handleQuickAdd}
                className={`h-11 text-sm font-bold tracking-[0.04em] hover:bg-brand-700/50 ${
                  isAddedToCart ? 'bg-brand-700/35' : ''
                }`}
              >
                {isAddedToCart ? 'ADDED!' : 'ADD TO CART'}
              </button>
            </div>
          </div>
        ) : (
          <div className="absolute inset-x-0 bottom-0 hidden md:block">
            <div className="h-11 bg-zinc-900/75 text-sm font-bold tracking-[0.04em] text-white">
              <span className="flex h-full items-center justify-center">OUT OF STOCK</span>
            </div>
          </div>
        )}
      </div>
      <Link
        to={`/products/${product.slug}`}
        className={`block px-1 font-semibold leading-snug text-zinc-900 hover:text-brand-600 ${
          compactMobileLayout
            ? 'mt-3 min-h-[3.25rem] line-clamp-2 text-[1.02rem]'
            : 'mt-4 min-h-[3.8rem] text-[1.05rem]'
        }`}
      >
        {product.name}
      </Link>
      {descriptionText.length > 0 && (
        <p
          className={`mx-auto mt-1 line-clamp-2 max-w-[92%] leading-relaxed text-zinc-500 ${
            compactMobileLayout ? 'min-h-[2.45rem] text-[0.92rem]' : 'min-h-[2.6rem] text-sm'
          }`}
        >
          {descriptionText}
        </p>
      )}
      <p
        className={`mt-2 flex items-center justify-center gap-2 ${
          compactMobileLayout
            ? 'min-h-[2rem] flex-wrap text-[1rem]'
            : 'text-[1.04rem]'
        }`}
      >
        {originalPrice > salePrice && (
          <span className="text-zinc-500 line-through">{formatCurrency(originalPrice)}</span>
        )}
        <span className="font-bold text-brand-600">
          {hasVariantRange ? `From ${formatCurrency(salePrice)}` : formatCurrency(salePrice)}
        </span>
        {discountPercent > 0 && (
          <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700">
            -{discountPercent}%
          </span>
        )}
      </p>
      <div
        className={`mt-2 flex items-center justify-center gap-2 ${
          compactMobileLayout ? 'min-h-[1.6rem] text-xs' : 'text-sm'
        }`}
      >
        <StarRating
          rating={product.rating}
          showValue={false}
          sizeClassName={compactMobileLayout ? 'h-3.5 w-3.5' : 'h-4 w-4'}
        />
        <span className="whitespace-nowrap text-zinc-800">{reviewCountLabel} reviews</span>
      </div>
    </motion.article>
  )
}

