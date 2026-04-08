import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { fetchProducts, type Product, type ProductVariant } from '../../lib/api'
import { useCartDrawerStore } from '../../store/cartDrawerStore'
import { useCartStore } from '../../store/cartStore'
import { useAuthStore } from '../../store/authStore'
import { useToastStore } from '../../store/toastStore'
import { formatCurrency } from '../../utils/formatCurrency'
import { FREE_DELIVERY_THRESHOLD, STANDARD_DELIVERY_CHARGE } from '../../utils/checkoutPricing'

type DrawerRecommendation = {
  product: Product
  variant: ProductVariant
  discountPercent: number
}

const getVariantDiscountPercent = (variant: ProductVariant) => {
  if (!variant.comparePaise || variant.comparePaise <= variant.pricePaise) return 0
  return Math.round(((variant.comparePaise - variant.pricePaise) / variant.comparePaise) * 100)
}

const QuantityButton = ({
  label,
  onClick,
  disabled,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
}) => (
  <motion.button
    type="button"
    whileTap={{ scale: 0.94 }}
    onClick={onClick}
    disabled={disabled}
    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-brand-300/50 text-base font-semibold text-zinc-700 hover:border-brand-600 hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
  >
    {label}
  </motion.button>
)

const AnimatedCurrencyValue = ({ value }: { value: number }) => {
  const motionValue = useMotionValue(value)
  const [displayValue, setDisplayValue] = useState(value)

  useEffect(() => {
    const controls = animate(motionValue, value, {
      duration: 0.3,
      ease: 'easeOut',
      onUpdate: (next) => {
        setDisplayValue(next)
      },
    })
    return () => controls.stop()
  }, [motionValue, value])

  return <>{formatCurrency(displayValue)}</>
}

export const CartDrawer = () => {
  const navigate = useNavigate()

  const isOpen = useCartDrawerStore((state) => state.isOpen)
  const closeDrawer = useCartDrawerStore((state) => state.close)

  const items = useCartStore((state) => state.items)
  const addItem = useCartStore((state) => state.addItem)
  const incrementItem = useCartStore((state) => state.incrementItem)
  const decrementItem = useCartStore((state) => state.decrementItem)
  const removeItem = useCartStore((state) => state.removeItem)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const hasValidSession = useAuthStore((state) => state.hasValidSession)
  const pushToast = useToastStore((state) => state.pushToast)
  const canCheckout = isAuthenticated && hasValidSession()
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([])
  const [recommendationsLoading, setRecommendationsLoading] = useState(false)
  const [hasLoadedRecommendationCatalog, setHasLoadedRecommendationCatalog] = useState(false)
  const [activeRecommendationIndex, setActiveRecommendationIndex] = useState(0)

  const { itemCount, subtotal } = useMemo(
    () =>
      items.reduce(
        (accumulator, item) => {
          const quantity = Number.isFinite(item.quantity) ? Math.max(0, Math.floor(item.quantity)) : 0
          const unitPrice = Number.isFinite(item.unitPrice) ? Math.max(0, item.unitPrice) : 0
          return {
            itemCount: accumulator.itemCount + quantity,
            subtotal: accumulator.subtotal + quantity * unitPrice,
          }
        },
        { itemCount: 0, subtotal: 0 },
      ),
    [items],
  )

  const deliveryCharge =
    itemCount === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_CHARGE
  const total = subtotal + deliveryCharge
  const amountForFreeDelivery = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal)
  const freeDeliveryProgress = Math.max(
    6,
    Math.min(100, Math.round((subtotal / FREE_DELIVERY_THRESHOLD) * 100)),
  )

  useEffect(() => {
    if (!isOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawer()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closeDrawer, isOpen])

  const handleCheckout = () => {
    closeDrawer()
    if (!canCheckout) {
      pushToast('Please login to continue checkout.', 'info')
      navigate('/account/login', { state: { from: '/checkout' } })
      return
    }
    navigate('/checkout')
  }

  const subtotalLabel = useMemo(() => `${itemCount} item${itemCount === 1 ? '' : 's'}`, [itemCount])

  useEffect(() => {
    if (!isOpen || itemCount === 0 || hasLoadedRecommendationCatalog) return
    let active = true
    setRecommendationsLoading(true)

    const run = async () => {
      try {
        const products = await fetchProducts()
        if (!active) return
        setCatalogProducts(products)
      } catch {
        if (!active) return
        setCatalogProducts([])
      } finally {
        if (!active) return
        setRecommendationsLoading(false)
        setHasLoadedRecommendationCatalog(true)
      }
    }

    void run()
    return () => {
      active = false
    }
  }, [hasLoadedRecommendationCatalog, isOpen, itemCount])

  const recommendations = useMemo<DrawerRecommendation[]>(() => {
    if (catalogProducts.length === 0 || itemCount === 0) return []

    const cartVariantIds = new Set(
      items
        .map((item) => item.variantId)
        .filter((variantId): variantId is string => typeof variantId === 'string' && variantId.length > 0),
    )
    const cartProductIds = new Set(items.map((item) => item.productId))

    return catalogProducts
      .filter((product) => product.stockStatus !== 'OUT_OF_STOCK' && product.stockQuantity > 0)
      .filter((product) => !cartProductIds.has(product.id))
      .map((product) => {
        const eligibleVariants = product.variants.filter((variant) => !cartVariantIds.has(variant.id))
        if (eligibleVariants.length === 0) return null
        const variant = eligibleVariants
          .slice()
          .sort((left, right) => {
            const discountGap = getVariantDiscountPercent(right) - getVariantDiscountPercent(left)
            if (discountGap !== 0) return discountGap
            return left.pricePaise - right.pricePaise
          })[0]
        return {
          product,
          variant,
          discountPercent: getVariantDiscountPercent(variant),
        }
      })
      .filter((entry): entry is DrawerRecommendation => Boolean(entry))
      .sort((left, right) => {
        if (right.discountPercent !== left.discountPercent) {
          return right.discountPercent - left.discountPercent
        }
        return (right.product.averageRating ?? 0) - (left.product.averageRating ?? 0)
      })
      .slice(0, 5)
  }, [catalogProducts, itemCount, items])

  useEffect(() => {
    setActiveRecommendationIndex((current) => {
      if (recommendations.length === 0) return 0
      return Math.min(current, recommendations.length - 1)
    })
  }, [recommendations.length])

  useEffect(() => {
    if (!isOpen || recommendations.length <= 1) return
    const timerId = window.setInterval(() => {
      setActiveRecommendationIndex((current) => (current + 1) % recommendations.length)
    }, 5000)
    return () => window.clearInterval(timerId)
  }, [isOpen, recommendations.length])

  const activeRecommendation = recommendations[activeRecommendationIndex] ?? null

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-y-0 left-0 z-[110] bg-zinc-950/55"
            style={{ right: 'min(96vw, 430px)' }}
            onClick={closeDrawer}
            aria-label="Close cart overlay"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            className="fixed inset-y-0 right-0 z-[120] flex w-[min(96vw,430px)] flex-col border-l border-brand-300/45 bg-white shadow-[0_20px_45px_rgba(15,23,42,0.28)]"
            aria-label="Shopping cart drawer"
          >
            <div className="flex items-center justify-between border-b border-brand-300/35 px-4 py-4 sm:px-5">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900">Your Cart</h2>
                <p className="text-xs text-zinc-600">{subtotalLabel}</p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="rounded-full border border-brand-300/45 px-2.5 py-1.5 text-sm font-semibold text-zinc-700 hover:border-brand-500 hover:text-brand-600"
              >
                Close
              </button>
            </div>

            {itemCount === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 text-center">
                <p className="text-lg font-semibold text-zinc-900">Your cart is empty</p>
                <p className="text-sm text-zinc-600">Add products to start checkout.</p>
                <Link
                  to="/collections"
                  onClick={closeDrawer}
                  className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500"
                >
                  Browse Products
                </Link>
              </div>
            ) : (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
                  <AnimatePresence initial={false}>
                    {items.map((item) => (
                      <motion.article
                        key={`${item.productId}-${item.variantWeight}`}
                        layout
                        initial={{ opacity: 0, x: 24, height: 0 }}
                        animate={{ opacity: 1, x: 0, height: 'auto' }}
                        exit={{ opacity: 0, x: 28, height: 0 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className="overflow-hidden rounded-2xl border border-brand-300/40 bg-white p-3 shadow-sm"
                      >
                        <div className="grid grid-cols-[68px_minmax(0,1fr)] gap-3">
                          <img
                            src={item.image}
                            alt={item.name}
                            loading="lazy"
                            decoding="async"
                            className="h-16 w-16 rounded-xl border border-brand-300/30 object-contain p-1"
                          />
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="line-clamp-2 text-sm font-semibold text-zinc-900">{item.name}</p>
                                <p className="text-xs text-zinc-500">{item.variantWeight}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  removeItem(item.productId, item.variantWeight)
                                  pushToast('Item removed from cart.', 'info', { thumbnail: item.image })
                                }}
                                className="rounded-md border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                              >
                                Remove
                              </button>
                            </div>

                            <div className="flex items-center justify-between">
                              <div className="inline-flex items-center gap-2 rounded-lg border border-brand-300/50 px-1.5 py-1">
                                <QuantityButton
                                  label="-"
                                  onClick={() => decrementItem(item.productId, item.variantWeight)}
                                />
                                <span className="w-5 text-center text-sm font-semibold text-zinc-900">
                                  {item.quantity}
                                </span>
                                <QuantityButton
                                  label="+"
                                  onClick={() => incrementItem(item.productId, item.variantWeight)}
                                />
                              </div>
                              <p className="text-sm font-semibold text-brand-600">
                                {formatCurrency(item.quantity * item.unitPrice)}
                              </p>
                            </div>
                          </div>
                        </div>
                      </motion.article>
                    ))}
                  </AnimatePresence>
                </div>

                <div className="space-y-3 border-t border-brand-300/35 bg-white px-4 py-4 sm:px-5">
                  <div className="rounded-xl border border-brand-300/30 bg-brand-300/10 p-3">
                    <div className="mb-2 flex items-center justify-between text-xs font-semibold text-zinc-700">
                      <span>Free delivery progress</span>
                      <span>{Math.min(freeDeliveryProgress, 100)}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/90">
                      <motion.div
                        className="h-full rounded-full bg-brand-600"
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(freeDeliveryProgress, 100)}%` }}
                        transition={{ duration: 0.35, ease: 'easeOut' }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-zinc-600">
                      {amountForFreeDelivery === 0
                        ? `Free delivery unlocked above ${formatCurrency(FREE_DELIVERY_THRESHOLD)}.`
                        : `Add ${formatCurrency(amountForFreeDelivery)} more for free delivery.`}
                    </p>
                  </div>

                  {(recommendationsLoading || activeRecommendation) && (
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-2.5">
                      <p className="pb-2 text-center text-[1.35rem] font-semibold tracking-tight text-zinc-900">
                        You may also like
                      </p>
                      {recommendationsLoading && !activeRecommendation ? (
                        <div className="h-[98px] animate-pulse rounded-lg border border-zinc-200 bg-white" />
                      ) : activeRecommendation ? (
                        <>
                          <div className="rounded-lg border border-zinc-200 bg-white p-2.5">
                            <Link
                              to={`/products/${activeRecommendation.product.slug}`}
                              onClick={closeDrawer}
                              className="grid grid-cols-[80px_minmax(0,1fr)] gap-2.5"
                            >
                              <img
                                src={
                                  activeRecommendation.product.imageUrl ??
                                  `https://picsum.photos/seed/cart-reco-${activeRecommendation.product.id}/220/220`
                                }
                                alt={activeRecommendation.product.name}
                                loading="lazy"
                                decoding="async"
                                className="h-20 w-20 rounded-md border border-zinc-200 object-contain p-1"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1 text-[0.84rem] text-amber-500">
                                  <span aria-hidden="true">★★★★★</span>
                                  <span className="text-zinc-500">
                                    {new Intl.NumberFormat('en-IN').format(
                                      Math.max(activeRecommendation.product.reviewCount, 0),
                                    )}{' '}
                                    reviews
                                  </span>
                                </div>
                                <p className="mt-1 line-clamp-2 text-[0.96rem] font-semibold leading-snug text-zinc-800">
                                  {activeRecommendation.product.name}
                                </p>
                                <div className="mt-1 flex items-baseline gap-1.5">
                                  {activeRecommendation.variant.comparePaise &&
                                    activeRecommendation.variant.comparePaise >
                                      activeRecommendation.variant.pricePaise && (
                                      <span className="text-xs text-zinc-400 line-through">
                                        {formatCurrency(activeRecommendation.variant.comparePaise / 100)}
                                      </span>
                                    )}
                                  <span className="text-[1.04rem] font-semibold text-zinc-800">
                                    {formatCurrency(activeRecommendation.variant.pricePaise / 100)}
                                  </span>
                                  {activeRecommendation.discountPercent > 0 && (
                                    <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                      {activeRecommendation.discountPercent}% OFF
                                    </span>
                                  )}
                                </div>
                              </div>
                            </Link>
                          </div>
                          <div className="mt-2 grid grid-cols-[36px_minmax(0,1fr)_36px] items-center rounded-lg border border-zinc-200 bg-white px-1 py-1">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveRecommendationIndex((current) =>
                                  current === 0 ? recommendations.length - 1 : current - 1,
                                )
                              }
                              disabled={recommendations.length <= 1}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-35"
                              aria-label="Previous recommendation"
                            >
                              <span aria-hidden="true" className="text-xl leading-none">‹</span>
                            </button>
                            <div className="flex items-center justify-center gap-2">
                              {recommendations.map((entry, index) => (
                                <button
                                  key={entry.product.id}
                                  type="button"
                                  onClick={() => setActiveRecommendationIndex(index)}
                                  className={`h-2.5 w-2.5 rounded-full transition-all ${
                                    index === activeRecommendationIndex
                                      ? 'bg-zinc-900'
                                      : 'bg-zinc-300 hover:bg-zinc-400'
                                  }`}
                                  aria-label={`Go to recommendation ${index + 1}`}
                                />
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveRecommendationIndex((current) =>
                                  current + 1 >= recommendations.length ? 0 : current + 1,
                                )
                              }
                              disabled={recommendations.length <= 1}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-35"
                              aria-label="Next recommendation"
                            >
                              <span aria-hidden="true" className="text-xl leading-none">›</span>
                            </button>
                          </div>
                        </>
                      ) : null}
                    </div>
                  )}

                  <div className="space-y-1.5 text-sm">
                    <div className="flex items-center justify-between text-zinc-700">
                      <span>Subtotal</span>
                      <span className="font-semibold text-zinc-900">
                        <AnimatedCurrencyValue value={subtotal} />
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-zinc-700">
                      <span>Delivery</span>
                      <span>{deliveryCharge === 0 ? 'Free' : formatCurrency(deliveryCharge)}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-semibold text-zinc-900">Total</span>
                      <span className="text-lg font-semibold text-brand-600">
                        <AnimatedCurrencyValue value={total} />
                      </span>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    onClick={handleCheckout}
                    animate={{ scale: [1, 1.02, 1] }}
                    transition={{ duration: 1.8, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }}
                    className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500"
                  >
                    {canCheckout ? 'Proceed to Checkout' : 'Login to Checkout'}
                  </motion.button>
                </div>
              </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
