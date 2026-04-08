import { motion, AnimatePresence } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingCart, Trash2, Truck, ShieldCheck, ChevronRight, Percent, Minus, Plus, ShoppingBag, ArrowRight } from 'lucide-react'

import { CheckoutStepIndicator } from '../components/checkout/CheckoutStepIndicator'
import { useLiveStockSnapshot } from '../hooks/useLiveStockSnapshot'
import { sendCartHeartbeat } from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { useCartStore } from '../store/cartStore'
import { useToastStore } from '../store/toastStore'
import { formatCurrency } from '../utils/formatCurrency'
import {
  FREE_DELIVERY_THRESHOLD,
  STANDARD_DELIVERY_CHARGE,
} from '../utils/checkoutPricing'

type CouponCode = 'VAAGAY10' | 'FARM50'

type PromoFeedback = {
  tone: 'success' | 'error' | 'info'
  message: string
}

type CouponRule = {
  code: CouponCode
  label: string
  minSubtotal: number
  getDiscount: (subtotal: number) => number
}

type CouponEvaluation =
  | { ok: true; value: { code: CouponCode; label: string; discount: number; successMessage: string } }
  | { ok: false; error: string }

const COUPON_RULES: Record<CouponCode, CouponRule> = {
  VAAGAY10: {
    code: 'VAAGAY10',
    label: '10% OFF up to â‚¹150',
    minSubtotal: 499,
    getDiscount: (subtotal) => Math.min(Math.round(subtotal * 0.1), 150),
  },
  FARM50: {
    code: 'FARM50',
    label: 'Flat â‚¹50 OFF',
    minSubtotal: 799,
    getDiscount: () => 50,
  },
}

const evaluateCoupon = (rawCode: string, subtotal: number): CouponEvaluation => {
  const normalizedCode = rawCode.trim().toUpperCase() as CouponCode
  const rule = COUPON_RULES[normalizedCode]
  if (!rule) return { ok: false, error: 'Invalid promo code.' }
  if (subtotal < rule.minSubtotal) {
    return { ok: false, error: `This code is valid on orders above ${formatCurrency(rule.minSubtotal)}.` }
  }
  const discount = Math.max(0, Math.floor(rule.getDiscount(subtotal)))
  if (discount <= 0) return { ok: false, error: 'Promo code is not applicable for this cart.' }
  return {
    ok: true,
    value: { code: rule.code, label: rule.label, discount, successMessage: `${rule.code} applied. You saved ${formatCurrency(discount)}!` },
  }
}

const QuantityButton = ({ label, onClick, disabled }: { label: React.ReactNode; onClick: () => void; disabled?: boolean }) => (
  <motion.button
    type="button" onClick={onClick} whileTap={{ scale: 0.88 }}
    disabled={disabled}
    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-brand-200 text-brand-700 hover:border-brand-500 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40 transition-all"
    aria-label="Quantity"
  >
    {label}
  </motion.button>
)

export const CartPageStep8 = () => {
  const items = useCartStore((state) => state.items)
  const itemCount = useCartStore((state) => state.itemCount)
  const subtotal = useCartStore((state) => state.subtotal)
  const mrpTotal = useCartStore((state) => state.mrpTotal)
  const productDiscount = useCartStore((state) => state.discountTotal)
  const incrementItem = useCartStore((state) => state.incrementItem)
  const decrementItem = useCartStore((state) => state.decrementItem)
  const setQuantity = useCartStore((state) => state.setQuantity)
  const removeItem = useCartStore((state) => state.removeItem)
  const pushToast = useToastStore((state) => state.pushToast)
  const token = useAuthStore((state) => state.accessToken)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const hasValidSession = useAuthStore((state) => state.hasValidSession)
  const canProceedToCheckout = isAuthenticated && hasValidSession() && Boolean(token)

  const [promoInput, setPromoInput] = useState('')
  const [appliedCouponCode, setAppliedCouponCode] = useState<CouponCode | null>(null)
  const [promoFeedback, setPromoFeedback] = useState<PromoFeedback | null>(null)

  const stockWatchItems = useMemo(() => items.map((item) => ({ key: `${item.productId}::${item.variantWeight}`, productId: item.productId, variantId: item.variantId, quantity: item.quantity, name: item.name })), [items])
  const { stockReport, isSyncing, syncError, lastSyncedAt, refreshStock } = useLiveStockSnapshot(stockWatchItems)
  const checkoutBlockedByStock = stockReport.hasBlockingIssues

  useEffect(() => {
    let adjustedCount = 0
    for (const item of items) {
      const key = `${item.productId}::${item.variantWeight}`
      const info = stockReport.itemInfoByKey[key]
      if (!info) continue
      if (info.maxForItem !== null && info.maxForItem > 0 && item.quantity > info.maxForItem) {
        setQuantity(item.productId, item.variantWeight, info.maxForItem)
        adjustedCount += 1
      }
    }
    if (adjustedCount > 0) pushToast(`Adjusted ${adjustedCount} item(s) to live stock.`, 'info')
  }, [items, pushToast, setQuantity, stockReport.itemInfoByKey])

  useEffect(() => {
    if (!token) return
    const timeoutId = window.setTimeout(() => {
      void sendCartHeartbeat(token, { itemsCount: itemCount, subtotalPaise: Math.round(subtotal * 100) }).catch(() => {})
    }, 600)
    return () => { window.clearTimeout(timeoutId) }
  }, [itemCount, subtotal, token])

  const appliedCoupon = useMemo(() => {
    if (!appliedCouponCode) return null
    const evaluation = evaluateCoupon(appliedCouponCode, subtotal)
    return evaluation.ok ? evaluation.value : null
  }, [appliedCouponCode, subtotal])

  const couponDiscount = appliedCoupon?.discount ?? 0
  const subtotalAfterCoupon = Math.max(0, subtotal - couponDiscount)
  const deliveryCharge = itemCount === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_CHARGE
  const total = subtotalAfterCoupon + deliveryCharge
  const amountToFreeDelivery = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal)
  const couponExpired = Boolean(appliedCouponCode) && !appliedCoupon
  const progress = Math.min(100, Math.round((subtotal / FREE_DELIVERY_THRESHOLD) * 100))
  const freeDeliveryUnlocked = progress >= 100

  const handleApplyPromo = () => {
    const evaluation = evaluateCoupon(promoInput, subtotal)
    if (!evaluation.ok) { setAppliedCouponCode(null); setPromoFeedback({ tone: 'error', message: evaluation.error }); pushToast(evaluation.error, 'error'); return }
    setAppliedCouponCode(evaluation.value.code); setPromoInput(evaluation.value.code); setPromoFeedback({ tone: 'success', message: evaluation.value.successMessage }); pushToast(evaluation.value.successMessage, 'success')
  }

  const handleRemovePromo = () => {
    setAppliedCouponCode(null); setPromoFeedback({ tone: 'info', message: 'Promo code removed.' }); pushToast('Promo code removed.', 'info')
  }

  const containerVariants = {
    hidden: {},
    show: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } }
  }
  const itemVariants = {
    hidden: { opacity: 0, y: 16 },
    show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] } }
  }

  if (itemCount === 0) {
    return (
      <section className="space-y-6 py-8 sm:py-12">
        <div className="flex flex-col items-center justify-center rounded-3xl border border-brand-200/60 bg-white/80 p-8 sm:p-12 shadow-premium backdrop-blur-sm text-center">
          <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5, type: 'spring' }}>
            <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-brand-100 to-brand-200 flex items-center justify-center mx-auto mb-6">
              <ShoppingBag className="w-12 h-12 text-brand-600" strokeWidth={1.5} />
            </div>
          </motion.div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900">Your cart is empty</h1>
          <p className="mt-2 text-sm sm:text-base text-zinc-500 max-w-sm">Add fresh products from our organic collection to get started.</p>
          <Link to="/collections" className="mt-6 inline-flex items-center gap-2 px-7 py-3 bg-gradient-to-r from-brand-600 to-brand-700 text-sm font-semibold text-white rounded-xl shadow-lg shadow-brand-200 transition-all hover:shadow-xl hover:-translate-y-0.5">
            Explore Products
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="space-y-6 sm:space-y-8 py-6 sm:py-8">
      {/* Free Delivery Progress Bar */}
      {!freeDeliveryUnlocked && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-2xl border border-brand-200/60 bg-gradient-to-r from-cream-100 to-white p-4 sm:p-5 shadow-premium-sm">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-brand-700">
              <Truck className="w-4 h-4" />
              Free Delivery
            </div>
            <span className="text-[10px] sm:text-xs font-medium text-zinc-500">{formatCurrency(Math.max(0, amountToFreeDelivery)) away</span>
          </div>
          <div className="h-3 w-full bg-zinc-200/60 rounded-full overflow-hidden">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-600" initial={{ width: 0 }} animate={{ width: `${progress}%` }} transition={{ duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }} />
          </div>
          {freeDeliveryUnlocked && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 text-xs font-semibold text-brand-600">ðŸŽ‰ Free delivery unlocked!</motion.p>
          )}
        </motion.div>
      )}

      {/* Header */}
      <motion.header initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900">Your Cart</h1>
          <p className="mt-0.5 text-xs sm:text-sm text-zinc-500">{itemCount} item{itemCount !== 1 ? 's' : ''} â€¢ {formatCurrency(subtotal)}</p>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-zinc-400">
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold ${isSyncing ? 'bg-amber-50 text-amber-600' : 'bg-brand-50 text-brand-600'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${isSyncing ? 'bg-amber-400 animate-pulse' : 'bg-brand-400'}`} />
            {isSyncing ? 'Syncing...' : lastSyncedAt ? `Updated ${new Date(lastSyncedAt).toLocaleTimeString('en-IN')}` : 'Pending'}
          </span>
          <button type="button" onClick={() => refreshStock()} className="px-2.5 py-1 rounded-full border border-brand-200 text-brand-600 hover:bg-brand-50 transition-all font-semibold">Refresh</button>
        </div>
      </motion.header>
      {syncError && <p className="text-xs text-amber-600">{syncError}</p>}
      {checkoutBlockedByStock && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">Some items exceed available stock. Update quantities to continue.</p>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Cart Items */}
        <motion.div className="space-y-3 sm:space-y-4" variants={containerVariants} initial="hidden" animate="show">
          <AnimatePresence initial={false}>
            {items.map((item) => {
              const itemKey = `${item.productId}::${item.variantWeight}`
              const stockInfo = stockReport.itemInfoByKey[itemKey]
              const maxForItem = stockInfo?.maxForItem
              const disableIncrement = stockInfo?.isOutOfStock || (typeof maxForItem === 'number' ? item.quantity >= maxForItem : false)
              const stockProgress = stockInfo?.available != null ? Math.max(4, Math.min(100, Math.round((Math.min(stockInfo.available, 12) / 12) * 100))) : 0

              return (
                <motion.article key={`${item.productId}-${item.variantWeight}`} variants={itemVariants} layout
                  className="group rounded-2xl border border-brand-200/50 bg-white/80 overflow-hidden shadow-premium-sm hover:shadow-premium transition-all backdrop-blur-sm">
                  <div className="flex gap-3 sm:gap-4 p-3 sm:p-4">
                    <Link to={`/products/${item.slug}`} className="shrink-0 w-20 sm:w-28 h-20 sm:h-28 rounded-xl border border-brand-100 bg-gradient-to-b from-cream-50 to-white overflow-hidden">
                      <img src={item.image} alt={item.name} loading="lazy" decoding="async" className="w-full h-full object-contain p-1 transition-transform duration-300 group-hover:scale-105" />
                    </Link>

                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link to={`/products/${item.slug}`} className="text-sm sm:text-base font-semibold text-zinc-900 hover:text-brand-700 transition-colors truncate block">
                            {item.name}
                          </Link>
                          <p className="text-[10px] sm:text-xs text-zinc-400 mt-0.5">{item.category} â€¢ {item.variantWeight}</p>
                        </div>
                        <button type="button" onClick={() => { removeItem(item.productId, item.variantWeight); pushToast('Removed from cart.', 'info') }}
                          className="shrink-0 p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 transition-all">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Stock Status */}
                      {stockInfo && (
                        <p className={`text-[10px] sm:text-xs font-semibold ${stockInfo.isOutOfStock ? 'text-red-500' : stockInfo.status === 'low' ? 'text-amber-600' : 'text-brand-600'}`}>
                          {stockInfo.isOutOfStock ? 'Out of stock' : stockInfo.status === 'low' ? `Hurry! Only ${stockInfo.available} left` : `Stock: ${stockInfo.available}`}
                        </p>
                      )}
                      {stockInfo?.status === 'low' && (
                        <div className="h-1 w-24 sm:w-32 bg-amber-100 rounded-full overflow-hidden">
                          <motion.div className="h-full bg-amber-400 rounded-full" initial={{ width: 0 }} animate={{ width: `${stockProgress}%` }} transition={{ duration: 0.6 }} />
                        </div>
                      )}

                      {/* + / - qty & price */}
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="hidden xs:block space-y-0.5">
                          <p className="text-sm font-bold text-brand-700">{formatCurrency(item.unitPrice)}</p>
                          {item.originalPrice > item.unitPrice && (
                            <p className="text-[10px] text-zinc-400 line-through">{formatCurrency(item.originalPrice)}</p>
                          )}
                        </div>

                        <div className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-cream-50 px-1.5 py-1">
                          <QuantityButton label={<Minus className="w-3.5 h-3.5" />} onClick={() => decrementItem(item.productId, item.variantWeight)} />
                          <span className="w-7 text-center text-sm font-bold text-zinc-900">{item.quantity}</span>
                          <QuantityButton label={<Plus className="w-3.5 h-3.5" />} onClick={() => incrementItem(item.productId, item.variantWeight)} disabled={Boolean(disableIncrement)} />
                        </div>

                        <p className="text-sm sm:text-base font-bold text-zinc-900">{formatCurrency(item.unitPrice * item.quantity)}</p>
                      </div>
                    </div>
                  </div>
                </motion.article>
              )
            })}
          </AnimatePresence>
        </motion.div>

        {/* Order Summary Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {/* Coupon */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="rounded-2xl border border-brand-200/50 bg-white/80 p-4 sm:p-5 shadow-premium-sm backdrop-blur-sm">
            <h2 className="text-sm font-bold uppercase tracking-[0.08em] text-zinc-800 flex items-center gap-2">
              <Percent className="w-4 h-4 text-brand-600" />
              Promo Code
            </h2>
            <div className="mt-3 flex gap-2">
              <input value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="VAAGAY10 or FARM50"
                className="flex-1 min-w-0 rounded-xl border border-brand-200 px-3.5 text-sm outline-none focus:border-brand-500 bg-white placeholder:text-zinc-400 transition-all h-10" />
              <button onClick={handleApplyPromo} className="shrink-0 px-4 h-10 rounded-xl bg-brand-600 text-sm font-semibold text-white hover:bg-brand-700 transition-all shadow-sm">
                Apply
              </button>
            </div>
            <AnimatePresence>
              {appliedCoupon && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-3 flex items-center justify-between rounded-xl bg-brand-50 px-3.5 py-2.5 border border-brand-100">
                  <p className="text-xs font-semibold text-brand-700">{appliedCoupon.code} â€” {appliedCoupon.label}</p>
                  <button onClick={handleRemovePromo} className="text-xs font-semibold text-red-500 hover:text-red-600">Remove</button>
                </motion.div>
              )}
            </AnimatePresence>
            {couponExpired && <p className="mt-2 text-xs text-amber-600">Coupon no longer valid for this subtotal.</p>}
            {promoFeedback && <p className={`mt-2 text-xs font-medium ${promoFeedback.tone === 'success' ? 'text-brand-600' : promoFeedback.tone === 'error' ? 'text-red-500' : 'text-zinc-500'}`}>{promoFeedback.message}</p>}
          </motion.div>

          {/* Order Summary */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="rounded-2xl border border-brand-200/50 bg-white/80 p-4 sm:p-5 shadow-premium-sm backdrop-blur-sm">
            <h2 className="text-sm font-bold uppercase tracking-[0.08em] text-zinc-800 flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-brand-600" />
              Order Summary
            </h2>

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-zinc-500"><span>MRP Total</span><span>{formatCurrency(mrpTotal)}</span></div>
              <div className="flex justify-between text-brand-600 font-medium"><span>Product Discount</span><span>-{formatCurrency(productDiscount)}</span></div>
              {couponDiscount > 0 && <div className="flex justify-between text-brand-600 font-medium"><span>Promo Discount</span><span>-{formatCurrency(couponDiscount)}</span></div>}
              <div className="flex justify-between text-zinc-500"><span>Delivery</span><span className={deliveryCharge === 0 ? 'text-brand-600 font-semibold' : ''}>{deliveryCharge === 0 ? 'Free' : formatCurrency(deliveryCharge)}</span></div>
            </div>

            <div className="mt-4 h-px bg-brand-100" />

            <div className="flex items-center justify-between mt-4">
              <p className="text-sm font-semibold text-zinc-900">Grand Total</p>
              <p className="text-2xl font-bold text-brand-700">{formatCurrency(total)}</p>
            </div>

            {!freeDeliveryUnlocked && <p className="mt-2 text-[11px] text-zinc-400">Add <span className="font-semibold text-brand-700">{formatCurrency(amountToFreeDelivery)}</span> for free delivery</p>}

            <div className="mt-5 space-y-2.5">
              <Link to={canProceedToCheckout ? '/checkout' : '/account/login'}
                state={canProceedToCheckout ? undefined : { from: '/checkout' }}
                onClick={(e) => {
                  if (!canProceedToCheckout) return
                  if (!checkoutBlockedByStock) return
                  e.preventDefault(); pushToast('Please resolve stock issues before checkout.', 'error')
                }}
                className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white transition-all shadow-lg shadow-brand-100 hover:shadow-xl hover:-translate-y-0.5 ${canProceedToCheckout && checkoutBlockedByStock ? 'cursor-not-allowed bg-zinc-300 shadow-none hover:shadow-none hover:translate-y-0' : 'bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-700 hover:to-brand-800'}`}>
                {canProceedToCheckout ? 'Proceed to Checkout' : 'Login to Checkout'}
                <ChevronRight className="w-4 h-4" />
              </Link>
              <Link to="/collections" className="flex items-center justify-center gap-2 rounded-xl border border-brand-200 px-4 py-2.5 text-sm font-medium text-zinc-600 hover:border-brand-400 hover:text-brand-700 transition-all">
                Continue Shopping
              </Link>
            </div>
          </motion.div>

          {/* Trust Badges */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="rounded-2xl border border-brand-100 bg-brand-50/60 p-4 space-y-3">
            <div className="flex items-center gap-3 text-xs text-zinc-600">
              <ShieldCheck className="w-4 h-4 text-brand-600" />
              <span>Secure checkout</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-zinc-600">
              <Truck className="w-4 h-4 text-brand-600" />
              <span>Fast delivery guaranteed</span>
            </div>
          </motion.div>
        </aside>
      </div>
    </section>
  )
}

