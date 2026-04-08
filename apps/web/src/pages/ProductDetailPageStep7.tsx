import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { ProductGrid } from '../components/product/ProductGrid'
import { StarRating } from '../components/ui/StarRating'
import { useDealCountdown } from '../hooks/useDealCountdown'
import { ApiUnauthorizedError, addToWishlist, fetchDeliveryOptions, removeFromWishlist } from '../lib/api'
import { getFallbackProducts, loadCatalogProductBySlug, loadSimilarCatalogProducts } from '../lib/catalog-service'
import { useAuthStore } from '../store/authStore'
import { useCartStore } from '../store/cartStore'
import { useToastStore } from '../store/toastStore'
import { useWishlistStore } from '../store/wishlistStore'
import type { CatalogProduct } from '../types/catalog'
import { formatCurrency } from '../utils/formatCurrency'
import { slugify } from '../utils/slugify'

type ProductTabKey = 'description' | 'benefits' | 'how-to-use' | 'ingredients'
type FeedbackTone = 'success' | 'error'

type InlineFeedback = {
  tone: FeedbackTone
  message: string
}

type IconProps = {
  className?: string
}

const MAX_QUANTITY = 20
const FALLBACK_IMAGE = 'https://picsum.photos/seed/product-fallback/1200/1200'
const PREMIUM_GOLD = '#D4AF37'
const PREMIUM_GOLD_DARK = '#C7A440'
const PREMIUM_GOLD_SOFT = '#FFF1BE'
const HOVER_VIDEO_MEDIA_PATTERN = /\.(mp4|webm|mov|m4v|ogg)(?:$|[?#])/i

const tabs: { key: ProductTabKey; label: string }[] = [
  { key: 'description', label: 'Description' },
  { key: 'benefits', label: 'Benefits' },
  { key: 'how-to-use', label: 'How to Use' },
  { key: 'ingredients', label: 'Ingredients' },
]

const getHowToUseText = (product: CatalogProduct) => {
  const category = product.category.toLowerCase()
  if (category.includes('oil')) return `Use ${product.name} for sauteing, tadka, and low-to-medium heat cooking.`
  if (category.includes('ghee')) return 'Add 1-2 teaspoons over rice, rotis, or warm millet bowls.'
  if (category.includes('honey')) return 'Mix with warm water or drizzle over fruits and desserts.'
  if (category.includes('noodles') || category.includes('pasta')) return 'Boil for 4-6 minutes and season as needed.'
  return `Use ${product.name} as part of your daily wholesome meals.`
}

const deriveOriginalPrice = (product: CatalogProduct, variantPrice: number) => {
  if (product.discountPercent <= 0) return variantPrice
  const factor = 1 - product.discountPercent / 100
  if (factor <= 0) return Math.max(variantPrice, product.originalPrice)
  return Math.max(Math.round(variantPrice / factor), variantPrice)
}

const clampQuantity = (value: number) => Math.max(1, Math.min(MAX_QUANTITY, Math.floor(value)))
const isVideoMediaUrl = (value: string) => HOVER_VIDEO_MEDIA_PATTERN.test(value)

const CartIcon = ({ className = 'h-3.5 w-3.5' }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M3 4h2l2.4 11h10.8l2-8H7.4" />
    <circle cx="10" cy="20" r="1.2" />
    <circle cx="18" cy="20" r="1.2" />
  </svg>
)

const CheckIcon = ({ className = 'h-3.5 w-3.5' }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M5 12.5l4.2 4.2L19 7" />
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

const ProductDetailPageContent = ({ slug }: { slug: string }) => {
  const addItem = useCartStore((state) => state.addItem)
  const toggleWishlist = useWishlistStore((state) => state.toggleItem)
  const pushToast = useToastStore((state) => state.pushToast)
  const token = useAuthStore((state) => state.accessToken)
  const logout = useAuthStore((state) => state.logout)

  const [product, setProduct] = useState<CatalogProduct | null>(null)
  const [relatedProducts, setRelatedProducts] = useState<CatalogProduct[]>(getFallbackProducts().slice(0, 6))
  const [loading, setLoading] = useState(true)

  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const [selectedVariantWeight, setSelectedVariantWeight] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [activeTab, setActiveTab] = useState<ProductTabKey>('description')
  const [pincode, setPincode] = useState('')

  const [deliveryFeedback, setDeliveryFeedback] = useState<InlineFeedback | null>(null)
  const [actionFeedback, setActionFeedback] = useState<InlineFeedback | null>(null)
  const [isAddedToCart, setIsAddedToCart] = useState(false)
  const [wishlistPulseToken, setWishlistPulseToken] = useState(0)

  const addFeedbackTimeoutRef = useRef<number | null>(null)

  const isInWishlist = useWishlistStore((state) => (product ? state.isInWishlist(product.id) : false))

  useEffect(() => {
    let active = true
    const run = async () => {
      setLoading(true)
      const response = await loadCatalogProductBySlug(slug)
      if (!active) return

      const nextProduct = response.product
      setProduct(nextProduct)
      setSelectedImageIndex(0)
      setSelectedVariantWeight(nextProduct?.variants[0]?.weight ?? '')
      setQuantity(1)
      setActiveTab('description')
      setPincode('')
      setDeliveryFeedback(null)
      setActionFeedback(null)
      setIsAddedToCart(false)
      setWishlistPulseToken(0)

      const similar = await loadSimilarCatalogProducts(slug)
      if (!active) return
      setRelatedProducts(similar.products)
      setLoading(false)
    }
    void run()
    return () => {
      active = false
    }
  }, [slug])

  useEffect(
    () => () => {
      if (addFeedbackTimeoutRef.current !== null) {
        window.clearTimeout(addFeedbackTimeoutRef.current)
      }
    },
    [],
  )

  const selectedVariant = useMemo(() => {
    if (!product) return null
    return product.variants.find((variant) => variant.weight === selectedVariantWeight) ?? product.variants[0] ?? null
  }, [product, selectedVariantWeight])

  const selectedPrice = selectedVariant?.price ?? product?.salePrice ?? 0
  const originalPrice = selectedVariant?.originalPrice ?? (product ? deriveOriginalPrice(product, selectedPrice) : selectedPrice)
  const selectedDiscountPercent = originalPrice > selectedPrice ? Math.round(((originalPrice - selectedPrice) / originalPrice) * 100) : 0

  const productMedia = useMemo(() => {
    if (!product) return [FALLBACK_IMAGE]
    const primaryImage = product.images[0] ?? FALLBACK_IMAGE
    const merged = [
      primaryImage,
      ...(product.hoverMediaUrls ?? []),
      ...product.images.filter((media) => media !== primaryImage),
    ]
      .map((media) => media.trim())
      .filter(Boolean)
    return Array.from(new Set(merged))
  }, [product])
  const activeMedia = productMedia[selectedImageIndex] ?? productMedia[0] ?? FALLBACK_IMAGE
  const activeMediaIsVideo = isVideoMediaUrl(activeMedia)
  const stickyPreviewImage = activeMediaIsVideo ? (product?.images[0] ?? FALLBACK_IMAGE) : activeMedia
  const customerAlsoBought = useMemo(() => relatedProducts.filter((item) => item.id !== product?.id).slice(0, 3), [product?.id, relatedProducts])
  const dealCountdown = useDealCountdown(product?.id ?? slug, Boolean(product?.inStock))

  if (loading) {
    return (
      <section className="space-y-6">
        <div className="h-4 w-48 animate-pulse rounded bg-brand-300/20" />
        <div className="h-[520px] animate-pulse rounded-3xl bg-brand-300/15" />
      </section>
    )
  }

  if (!product) {
    return (
      <section className="rounded-3xl border border-brand-300/40 bg-white p-8 text-center">
        <h1 className="text-2xl font-semibold text-zinc-900">Product not found</h1>
        <p className="mt-2 text-sm text-zinc-600">This item is unavailable or the link may be incorrect.</p>
      </section>
    )
  }

  const stockQuantity =
    typeof product.stockQuantity === 'number' && Number.isFinite(product.stockQuantity)
      ? Math.max(Math.trunc(product.stockQuantity), 0)
      : null
  const isLowStock = product.inStock && stockQuantity !== null && stockQuantity > 0 && stockQuantity < 10

  const tabContent: Record<ProductTabKey, string> = {
    description: product.description,
    benefits: product.benefits,
    'how-to-use': getHowToUseText(product),
    ingredients: product.ingredients,
  }

  const handleAddToCart = () => {
    if (!selectedVariant || !product.inStock) {
      pushToast('Product is currently out of stock.', 'error')
      return
    }
    const image = product.images[0] ?? FALLBACK_IMAGE
    addItem({
      productId: product.id,
      variantId: selectedVariant.id,
      slug: product.slug,
      name: product.name,
      image,
      category: product.category,
      variantWeight: selectedVariant.weight,
      unitPrice: selectedPrice,
      originalPrice,
      quantity,
    })
    setIsAddedToCart(true)
    if (addFeedbackTimeoutRef.current !== null) window.clearTimeout(addFeedbackTimeoutRef.current)
    addFeedbackTimeoutRef.current = window.setTimeout(() => {
      setIsAddedToCart(false)
      addFeedbackTimeoutRef.current = null
    }, 1200)
    setActionFeedback({ tone: 'success', message: `${quantity} item${quantity > 1 ? 's' : ''} added to cart.` })
    pushToast(`${quantity} item${quantity > 1 ? 's' : ''} added to cart.`, 'success', { thumbnail: image })
  }

  const handleToggleWishlist = async () => {
    const willAdd = !isInWishlist
    setWishlistPulseToken((value) => value + 1)
    toggleWishlist({
      productId: product.id,
      variantId: selectedVariant?.id,
      slug: product.slug,
      name: product.name,
      image: product.images[0] ?? FALLBACK_IMAGE,
      category: product.category,
      salePrice: selectedPrice,
      originalPrice,
      rating: product.rating,
    })
    pushToast(willAdd ? 'Added to wishlist.' : 'Removed from wishlist.', 'success', {
      thumbnail: product.images[0] ?? FALLBACK_IMAGE,
    })
    if (!token || !selectedVariant?.id) return
    try {
      if (willAdd) await addToWishlist(token, selectedVariant.id)
      else await removeFromWishlist(token, selectedVariant.id)
    } catch (error) {
      if (error instanceof ApiUnauthorizedError) logout()
    }
  }

  const handlePincodeCheck = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const cleaned = pincode.trim()
    if (!/^[1-9][0-9]{5}$/.test(cleaned)) {
      setDeliveryFeedback({ tone: 'error', message: 'Please enter a valid 6-digit Indian pincode.' })
      return
    }
    try {
      const options = await fetchDeliveryOptions(cleaned)
      if (!options.serviceable) {
        setDeliveryFeedback({ tone: 'error', message: 'Delivery is currently unavailable for this pincode.' })
        return
      }
      const leadTime = options.slots.length > 0 ? '3-5 days (Standard) and 1-2 days (Express).' : '3-5 business days.'
      setDeliveryFeedback({ tone: 'success', message: `Delivery available. Estimated in ${leadTime}` })
    } catch (error) {
      setDeliveryFeedback({ tone: 'error', message: error instanceof Error ? error.message : 'Unable to validate pincode.' })
    }
  }

  return (
    <section className="space-y-8 pb-28 lg:pb-10" style={{ fontFamily: 'Poppins, var(--font-body)' }}>
      <nav className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-500">
        <Link to="/" className="hover:text-[#D4AF37]">Home</Link>
        <span>/</span>
        <Link to="/collections" className="hover:text-[#D4AF37]">Collections</Link>
        <span>/</span>
        <Link to={`/collections/${slugify(product.category)}`} className="hover:text-[#D4AF37]">{product.category}</Link>
        <span>/</span>
        <span className="font-semibold text-zinc-700">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.98fr)_minmax(0,1.02fr)] lg:items-start">
        <div className="grid h-fit gap-3 self-start sm:grid-cols-[78px_minmax(0,1fr)] lg:sticky lg:top-24">
          <div className="order-2 flex gap-2 overflow-x-auto pb-1 sm:order-1 sm:flex-col sm:overflow-visible">
            {productMedia.map((media, index) => (
              <button
                key={`${product.id}-thumb-${index + 1}`}
                type="button"
                onClick={() => setSelectedImageIndex(index)}
                className={`shrink-0 overflow-hidden rounded-md border bg-white transition ${selectedImageIndex === index ? 'border-[#4B4B4B] shadow-[0_2px_8px_rgba(0,0,0,0.08)]' : 'border-zinc-200 hover:border-zinc-400'}`}
              >
                {isVideoMediaUrl(media) ? (
                  <video
                    src={media}
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    className="h-16 w-16 object-contain object-center bg-white p-1.5 sm:h-[76px] sm:w-[76px]"
                  />
                ) : (
                  <img
                    src={media}
                    alt={`${product.name} ${index + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="h-16 w-16 object-contain object-center bg-white p-1.5 sm:h-[76px] sm:w-[76px]"
                  />
                )}
              </button>
            ))}
          </div>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: 'easeOut' }} className="order-1 group relative overflow-hidden rounded-md border border-zinc-200 bg-white shadow-sm sm:order-2">
            <div className="relative h-[360px] sm:h-[540px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeMedia}
                  initial={{ opacity: 0, scale: 0.99 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.01 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  className="absolute inset-0"
                >
                  {activeMediaIsVideo ? (
                    <video
                      src={activeMedia}
                      controls
                      loop
                      muted
                      playsInline
                      autoPlay
                      preload="metadata"
                      className="absolute inset-0 h-full w-full object-contain object-center p-4 sm:p-6"
                      onCanPlay={(event) => {
                        void event.currentTarget.play().catch(() => {})
                      }}
                    />
                  ) : (
                    <img
                      src={activeMedia}
                      alt={product.name}
                      loading="eager"
                      decoding="async"
                      className="absolute inset-0 h-full w-full object-contain object-center p-4 sm:p-6"
                    />
                  )}
                </motion.div>
              </AnimatePresence>
              {productMedia.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedImageIndex((current) => (current === 0 ? productMedia.length - 1 : current - 1))
                    }
                    className="absolute left-4 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-500/45 bg-white/90 text-2xl text-zinc-700 transition hover:bg-white"
                    aria-label="Previous image"
                  >
                    <span aria-hidden="true">&lt;</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedImageIndex((current) => (current + 1 >= productMedia.length ? 0 : current + 1))
                    }
                    className="absolute right-4 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-500/45 bg-white/90 text-2xl text-zinc-700 transition hover:bg-white"
                    aria-label="Next image"
                  >
                    <span aria-hidden="true">&gt;</span>
                  </button>
                </>
              )}
            </div>
            {selectedDiscountPercent > 0 && <span className="absolute left-4 top-4 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white">SAVE {selectedDiscountPercent}%</span>}
          </motion.div>
        </div>

        <div className="space-y-5 sm:pl-1">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-700">{product.category}</span>
              <span className={`text-sm font-semibold ${product.inStock ? 'text-[#1F8A3D]' : 'text-zinc-500'}`}>{product.inStock ? 'In Stock' : 'Out of Stock'}</span>
            </div>
            <h1 className="text-[clamp(1.75rem,2.45vw,3rem)] font-semibold leading-[1.1] tracking-[0.005em] text-zinc-800">{product.name}</h1>
            <div className="flex flex-wrap items-center gap-2 text-[0.95rem] text-zinc-600">
              <StarRating rating={product.rating} sizeClassName="h-5 w-5" showValue={false} />
              <span className="ml-1">{new Intl.NumberFormat('en-IN').format(product.reviewCount)} reviews</span>
            </div>
          </div>

          <div className="border-y border-zinc-200 py-4">
            <div className="flex flex-wrap items-center gap-3">
              {originalPrice > selectedPrice && <span className="text-[2.3rem] font-semibold text-zinc-500 line-through">{formatCurrency(originalPrice)}</span>}
              <span className="text-[2.3rem] font-semibold text-[#1F8A3D]">{formatCurrency(selectedPrice)}</span>
              {selectedDiscountPercent > 0 && <span className="rounded-lg bg-red-600 px-2 py-1 text-sm font-bold text-white">SAVE {selectedDiscountPercent}%</span>}
            </div>
            <p className="mt-2 text-sm text-zinc-600">MRP inclusive of all taxes.</p>
          </div>

          <ul className="list-disc space-y-1 pl-5 text-[0.95rem] text-zinc-800">
            {[`Unlock free delivery for orders above ${formatCurrency(699)}.`, product.shortDescription || product.description, product.benefits]
              .filter(Boolean)
              .slice(0, 3)
              .map((line, index) => (
                <li key={`${product.id}-h-${index + 1}`} className="leading-relaxed marker:text-black">
                  <span className="line-clamp-2">{line}</span>
                </li>
              ))}
          </ul>

          {customerAlsoBought.length > 0 && (
            <div className="space-y-3 border-b border-zinc-200 pb-4">
              <h3 className="text-[0.9rem] font-semibold uppercase tracking-[0.09em] text-zinc-900">Customers Also Bought</h3>
              <div className="grid grid-cols-3 gap-3">
                {customerAlsoBought.map((item) => (
                  <Link key={item.id} to={`/products/${item.slug}`} className="rounded-md border border-zinc-300 bg-white p-2.5 transition hover:border-zinc-400">
                    <img src={item.images[0] ?? FALLBACK_IMAGE} alt={item.name} loading="lazy" decoding="async" className="h-24 w-full object-contain" />
                    <p className="mt-2 line-clamp-1 text-xs font-medium text-zinc-700">{item.name}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-[#F0E2B0]" />
              <h2 className="text-lg font-semibold text-zinc-900">Choose your offer</h2>
              <span className="h-px flex-1 bg-[#F0E2B0]" />
            </div>
            <div className="space-y-2">
              {product.variants.map((variant) => {
                const selected = selectedVariant?.weight === variant.weight
                const variantOriginalPrice = variant.originalPrice ?? deriveOriginalPrice(product, variant.price)
                const variantDiscount = variantOriginalPrice > variant.price ? Math.round(((variantOriginalPrice - variant.price) / variantOriginalPrice) * 100) : 0
                return (
                  <button
                    key={`${product.id}-${variant.weight}`}
                    type="button"
                    onClick={() => setSelectedVariantWeight(variant.weight)}
                    className="grid w-full grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border px-3 py-3 text-left transition sm:px-4"
                    style={
                      selected
                        ? {
                            borderColor: PREMIUM_GOLD_DARK,
                            background: `linear-gradient(90deg, ${PREMIUM_GOLD_SOFT} 0%, #FFF8DF 100%)`,
                            boxShadow: '0 8px 20px rgba(212, 175, 55, 0.24)',
                          }
                        : {
                            borderColor: '#D4D4D8',
                            background: '#FFFFFF',
                          }
                    }
                  >
                    <span
                      className="relative inline-flex h-5 w-5 items-center justify-center rounded-full border-2"
                      style={{ borderColor: selected ? PREMIUM_GOLD : '#D4D4D8' }}
                    >
                      {selected && <span className="h-2.5 w-2.5 rounded-full" style={{ background: PREMIUM_GOLD }} />}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-zinc-900">{variant.weight}</p>
                      {variantDiscount > 0 && (
                        <p className="text-xs font-medium" style={{ color: PREMIUM_GOLD_DARK }}>
                          You save {variantDiscount}%
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-semibold text-zinc-900">{formatCurrency(variant.price)}</p>
                      {variantOriginalPrice > variant.price && <p className="text-sm text-red-500 line-through">{formatCurrency(variantOriginalPrice)}</p>}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-[0.92rem] font-semibold text-zinc-900">Quantity</h2>
            <div className="inline-flex items-center rounded-md border border-zinc-300 bg-white">
              <button type="button" onClick={() => setQuantity((q) => clampQuantity(q - 1))} className="rounded-l-md px-3 py-2 text-zinc-700 hover:bg-zinc-100">-</button>
              <span className="w-10 text-center text-sm font-semibold text-zinc-900">{quantity}</span>
              <button type="button" onClick={() => setQuantity((q) => clampQuantity(q + 1))} className="rounded-r-md px-3 py-2 text-zinc-700 hover:bg-zinc-100">+</button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <motion.button
              type="button"
              onClick={handleAddToCart}
              whileTap={{ scale: 0.97 }}
              disabled={!product.inStock}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md border px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-70"
              style={
                !product.inStock
                  ? { borderColor: '#D4D4D8', background: '#E4E4E7', color: '#71717A' }
                  : isAddedToCart
                    ? { borderColor: '#1F8A3D', background: '#1F8A3D', color: '#FFFFFF' }
                    : {
                        borderColor: '#1F8A3D',
                        background: '#1F8A3D',
                        color: '#FFFFFF',
                      }
              }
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
            <motion.button
              type="button"
              onClick={handleToggleWishlist}
              whileTap={{ scale: 0.97 }}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md border px-4 text-sm font-semibold transition"
              style={
                isInWishlist
                  ? {
                      borderColor: '#1F8A3D',
                      background: '#F0FDF4',
                      color: '#1F8A3D',
                    }
                  : {
                      borderColor: '#D4D4D8',
                      background: '#FFFFFF',
                      color: '#3F3F46',
                    }
              }
            >
              <motion.span key={`${isInWishlist ? 'in' : 'out'}-${wishlistPulseToken}`} initial={{ scale: 0.9 }} animate={{ scale: [0.9, 1.18, 1] }} transition={{ duration: 0.28, ease: 'easeOut' }}>
                <HeartIcon className="h-4 w-4" filled={isInWishlist} />
              </motion.span>
              {isInWishlist ? 'Wishlisted' : 'Add to Wishlist'}
            </motion.button>
          </div>

          <p className={`text-[0.92rem] font-medium ${!product.inStock ? 'text-zinc-500' : isLowStock ? 'text-amber-600' : 'text-brand-700'}`}>
            {!product.inStock ? 'Out of stock' : stockQuantity === null ? 'In stock' : isLowStock ? `Hurry up! Only ${stockQuantity} left` : `Stock left: ${stockQuantity}`}
          </p>
          {product.inStock && <p className="text-[0.8rem] font-medium text-zinc-600">{dealCountdown.isExpired ? 'Deal ending soon' : `Flash deal ends in ${dealCountdown.countdownLabel}`}</p>}

          <div className="space-y-2 rounded-md border border-zinc-300 bg-white p-4 text-[0.9rem] text-zinc-700">
            <p>100% Organic and naturally sourced ingredients.</p>
            <p>Free delivery on orders above {formatCurrency(499)}.</p>
            <p>Safe checkout and quality-assured products.</p>
          </div>

          <div className="rounded-md border border-zinc-300 bg-white p-4">
            <h2 className="text-[0.92rem] font-semibold text-zinc-900">Check Delivery by Pincode</h2>
            <form onSubmit={handlePincodeCheck} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                value={pincode}
                onChange={(event) => setPincode(event.target.value)}
                placeholder="Enter 6-digit pincode"
                className="w-full rounded-md border border-zinc-300 px-3 py-2 text-[0.9rem] text-zinc-900 outline-none ring-[#1F8A3D] focus:ring-2"
                inputMode="numeric"
                maxLength={6}
              />
              <button
                type="submit"
                className="rounded-md border border-[#1F8A3D] bg-[#1F8A3D] px-5 py-2 text-[0.9rem] font-semibold text-white transition hover:bg-[#187031]"
                style={{
                  borderColor: '#1F8A3D',
                }}
              >
                Check
              </button>
            </form>
            {deliveryFeedback && <p aria-live="polite" className={`mt-3 text-[0.85rem] ${deliveryFeedback.tone === 'success' ? 'text-brand-700' : 'text-red-600'}`}>{deliveryFeedback.message}</p>}
          </div>

          {actionFeedback && <p className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-[0.85rem] font-medium ${actionFeedback.tone === 'success' ? 'bg-brand-50 text-brand-700' : 'bg-red-50 text-red-700'}`}>{actionFeedback.message}</p>}
        </div>
      </div>

      <section className="rounded-md border border-zinc-300 bg-white shadow-sm">
        <div className="flex flex-wrap gap-2 border-b border-zinc-200 p-3 sm:p-4">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className="rounded-xl border px-3 py-2 text-sm font-semibold transition"
              style={
                activeTab === tab.key
                  ? {
                      borderColor: '#1F8A3D',
                      background: '#EAF7ED',
                      color: '#1F8A3D',
                      boxShadow: 'none',
                    }
                  : {
                      borderColor: '#D4D4D8',
                      background: '#FFFFFF',
                      color: '#3F3F46',
                    }
              }
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="space-y-3 p-4 text-[0.9rem] leading-relaxed text-zinc-700 sm:p-5">
          {tabContent[activeTab].split('. ').filter(Boolean).map((line, index, list) => (
            <p key={`${activeTab}-${index}`}>{line}{index === list.length - 1 || line.endsWith('.') ? '' : '.'}</p>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-zinc-900">You may also like</h2>
          <Link to="/collections" className="text-sm font-semibold text-[#D4AF37] hover:text-[#C9A227]">View all collections</Link>
        </div>
        <ProductGrid products={relatedProducts} loading={false} />
      </section>

      <div className="fixed inset-x-0 bottom-0 z-50 h-[70px] border-t border-zinc-300 bg-white">
        <div className="mx-auto flex h-full w-full max-w-[1380px] items-center justify-center px-6">
          <div className="hidden min-w-[310px] items-center gap-2 sm:flex">
            <img
              src={stickyPreviewImage}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="h-10 w-10 rounded-full border border-zinc-300 bg-white p-1 object-contain"
            />
            <div className="min-w-0">
              <p className="line-clamp-1 text-[0.86rem] font-semibold text-zinc-900">{product.name}</p>
              <div className="flex items-center gap-2">
                {originalPrice > selectedPrice && (
                  <span className="text-[0.8rem] text-zinc-400 line-through">{formatCurrency(originalPrice)}</span>
                )}
                <span className="text-[0.86rem] font-semibold text-zinc-900">{formatCurrency(selectedPrice)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="grid h-[42px] w-[112px] grid-cols-3 overflow-hidden rounded-[2px] border border-zinc-300 bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => clampQuantity(q - 1))}
                className="inline-flex items-center justify-center text-[1.45rem] leading-none text-zinc-800 hover:bg-zinc-100"
                aria-label="Decrease quantity"
              >
                -
              </button>
              <span className="inline-flex items-center justify-center text-[0.96rem] font-semibold text-zinc-900">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => clampQuantity(q + 1))}
                className="inline-flex items-center justify-center text-[1.45rem] leading-none text-zinc-800 hover:bg-zinc-100"
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>

            <motion.button
              type="button"
              onClick={handleAddToCart}
              whileTap={{ scale: 0.97 }}
              disabled={!product.inStock}
              className="inline-flex h-[42px] min-w-[176px] items-center justify-center gap-2 rounded-[2px] border border-[#2EA336] bg-[#2EA336] px-4 text-[0.86rem] font-semibold tracking-[0.01em] text-white transition hover:bg-[#23852A] disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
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
      </div>
    </section>
  )
}

export const ProductDetailPageStep7 = () => {
  const { slug = '' } = useParams()
  return <ProductDetailPageContent key={slug} slug={slug} />
}


