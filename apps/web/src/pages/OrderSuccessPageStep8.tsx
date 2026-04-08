import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import {
  Check,
  Download,
  MapPin,
  CreditCard,
  Truck,
  ShoppingBag,
  ArrowRight,
  Sparkles,
  Package,
} from 'lucide-react'

import { CheckoutStepIndicator } from '../components/checkout/CheckoutStepIndicator'
import { apiBaseUrl } from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { useCartStore } from '../store/cartStore'
import { useOrderStore } from '../store/orderStore'
import { useToastStore } from '../store/toastStore'
import { formatCurrency } from '../utils/formatCurrency'

const formatDateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

// Floating confetti particle
const ConfettiParticle = ({ delay }: { delay: number }) => {
  const colors = ['#123025', '#184032', '#c4903f', '#e2b86e', '#ef4444', '#f59e0b', '#8b5cf6', '#ec4899']
  const color = colors[Math.floor(Math.random() * colors.length)]
  const left = Math.random() * 100
  const size = 4 + Math.random() * 8
  const duration = 2 + Math.random() * 2

  return (
    <motion.div
      initial={{ y: -20, opacity: 1, rotate: 0, scale: 0 }}
      animate={{ y: [20, 80 + Math.random() * 120], opacity: [1, 0.8, 0], rotate: 360 + Math.random() * 360, scale: [0, 1, 0.6] }}
      transition={{ duration, delay, ease: 'easeOut', repeat: 0 }}
      className="absolute pointer-events-none"
      style={{ left: `${left}%`, top: 0, width: size, height: size * 0.7, borderRadius: '50%', background: color }}
    />
  )
}

export const OrderSuccessPageStep8 = () => {
  const latestOrder = useOrderStore((state) => state.latestOrder)
  const clearCart = useCartStore((state) => state.clear)
  const cartItems = useCartStore((state) => state.items)
  const accessToken = useAuthStore((state) => state.accessToken)
  const logout = useAuthStore((state) => state.logout)
  const pushToast = useToastStore((state) => state.pushToast)
  const [isDownloadingBill, setIsDownloadingBill] = useState(false)
  const [billMessage, setBillMessage] = useState<string | null>(null)
  const autoDownloadOrderIdRef = useRef<string | null>(null)
  const [showConfetti, setShowConfetti] = useState(true)

  useEffect(() => {
    const t = setTimeout(() => setShowConfetti(false), 4000)
    return () => clearTimeout(t)
  }, [])

  const handleDownloadBill = useCallback(async () => {
    if (isDownloadingBill) return
    if (!latestOrder) { setBillMessage('Order details unavailable.'); pushToast('Order details unavailable.', 'error'); return }
    if (!accessToken) { setBillMessage('Please login again to download your bill.'); pushToast('Please login again.', 'error'); return }

    setIsDownloadingBill(true); setBillMessage(null)
    try {
      const response = await fetch(`${apiBaseUrl}/api/users/orders/${encodeURIComponent(latestOrder.orderId)}/invoice`, { headers: { Authorization: `Bearer ${accessToken}` } })
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { message?: string } | null
        if (response.status === 401) { logout(); throw new Error(data?.message ?? 'Session expired.') }
        throw new Error(data?.message ?? 'Unable to generate bill.')
      }
      const billBlob = await response.blob()
      const billUrl = window.URL.createObjectURL(billBlob)
      const link = document.createElement('a'); link.href = billUrl; link.download = `${latestOrder.orderId}-invoice.pdf`
      document.body.appendChild(link); link.click(); link.remove()
      window.URL.revokeObjectURL(billUrl)
      setBillMessage('Bill downloaded successfully.'); pushToast('Bill downloaded!', 'success')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to generate bill.'
      setBillMessage(message); pushToast(message, 'error')
    } finally { setIsDownloadingBill(false) }
  }, [accessToken, isDownloadingBill, latestOrder, logout, pushToast])

  useEffect(() => {
    if (!latestOrder?.orderId || !accessToken) return
    if (autoDownloadOrderIdRef.current === latestOrder.orderId) return
    autoDownloadOrderIdRef.current = latestOrder.orderId
    void handleDownloadBill()
  }, [accessToken, handleDownloadBill, latestOrder?.orderId])

  useEffect(() => {
    if (!latestOrder?.orderId || typeof window === 'undefined') return
    let shouldClear = false
    try {
      const completedOrderId = window.sessionStorage.getItem('vaagay_order_completed')
      shouldClear = completedOrderId === latestOrder.orderId
      if (shouldClear) window.sessionStorage.removeItem('vaagay_order_completed')
    } catch { shouldClear = false }
    if (!shouldClear && cartItems.length > 0) {
      const orderPlacedAt = new Date(latestOrder.placedAtIso).getTime()
      const isRecentOrder = Number.isFinite(orderPlacedAt) && Math.abs(Date.now() - orderPlacedAt) <= 15 * 60 * 1000
      if (isRecentOrder) {
        const orderedItemKeys = new Set(latestOrder.items.map((i) => `${i.productId}::${i.variantWeight}`))
        shouldClear = cartItems.some((i) => orderedItemKeys.has(`${i.productId}::${i.variantWeight}`))
      }
    }
    if (shouldClear) clearCart()
  }, [cartItems, clearCart, latestOrder])

  if (!latestOrder) {
    return (
      <section className="py-12 flex flex-col items-center justify-center min-h-[60vh]">
        <div className="rounded-3xl border border-brand-200/60 bg-white/80 p-10 text-center shadow-premium backdrop-blur-sm">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-zinc-100 to-zinc-200 flex items-center justify-center mx-auto mb-6">
            <ShoppingBag className="w-10 h-10 text-zinc-400" />
          </div>
          <h1 className="text-2xl font-bold text-zinc-900">No recent order found</h1>
          <p className="mt-2 text-sm text-zinc-500">Place a new order to view confirmation details.</p>
          <Link to="/collections" className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 bg-brand-600 text-sm font-semibold text-white rounded-xl hover:bg-brand-700 transition-all">
            Start Shopping <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="space-y-6 sm:space-y-8 py-6 sm:py-10">
      {/* Confetti explosion */}
      <AnimatePresence>
        {showConfetti && (
          <div className="fixed inset-0 pointer-events-none overflow-hidden z-[100]">
            {Array.from({ length: 40 }).map((_, i) => (
              <ConfettiParticle key={i} delay={0.3 + Math.random() * 0.8} />
            ))}
          </div>
        )}
      </AnimatePresence>

      <CheckoutStepIndicator current="confirmation" completed={['cart', 'address', 'payment']} />

      {/* Success Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-brand-200/60 bg-gradient-to-br from-brand-50 via-white to-green-50/80 p-6 sm:p-8 shadow-premium">
        {/* Animated check circle */}
        <motion.div
          initial={{ scale: 0, rotate: -180 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 14, delay: 0.2 }}
          className="mx-auto w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shadow-lg shadow-brand-200 mb-4 sm:mb-5"
        >
          <motion.svg viewBox="0 0 24 24" className="w-8 h-8 sm:w-10 sm:h-10 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <motion.path d="M5 12.5l4.2 4.2L19 7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, delay: 0.8, ease: 'easeInOut' }} />
          </motion.svg>
        </motion.div>

        {/* Sparkle badge */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="flex items-center justify-center gap-1.5 mb-3">
          <Sparkles className="w-4 h-4 text-gold-500" />
          <span className="text-xs font-bold uppercase tracking-[0.1em] text-gold-700">Order Confirmed</span>
          <Sparkles className="w-4 h-4 text-gold-500" />
        </motion.div>

        <h1 className="text-2xl sm:text-3xl font-bold text-center text-zinc-900">Thank You for Your Order! ðŸŽ‰</h1>
        <p className="mt-2 text-sm sm:text-base text-center text-zinc-500 max-w-lg mx-auto">
          We're already getting it ready. You'll get updates soon!
        </p>

        {/* Order details chips */}
        <div className="mt-5 sm:mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {[
            { label: 'Order #', value: latestOrder.orderId, icon: Package },
            { label: 'Date', value: formatDateLabel(latestOrder.placedAtIso), icon: Package },
            { label: 'ETA', value: formatDateLabel(latestOrder.estimatedDeliveryIso), icon: Truck },
          ].map(({ label, value }) => (
            <div key={label} className="inline-flex items-center gap-2 rounded-xl border border-brand-100 bg-white px-3.5 py-2 shadow-premium-sm">
              <span className="text-[10px] uppercase tracking-[0.08em] text-zinc-400 font-semibold">{label}</span>
              <span className="text-xs sm:text-sm font-bold text-brand-700">{value}</span>
            </div>
          ))}
        </div>

        {/* Track Order CTA */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="mt-5 sm:mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link to="/track" className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-brand-600 to-brand-700 text-sm font-semibold text-white rounded-xl shadow-lg shadow-brand-100 hover:shadow-xl transition-all hover:-translate-y-0.5">
            <Truck className="w-4 h-4" />
            Track Your Order
          </Link>
          <Link to="/collections" className="inline-flex items-center gap-2 px-5 py-2.5 border border-brand-200 text-sm font-medium text-zinc-700 rounded-xl hover:bg-brand-50 hover:border-brand-300 transition-all">
            <ShoppingBag className="w-4 h-4" />
            Continue Shopping
          </Link>
        </motion.div>
      </div>

      {/* Items & Summary */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Items */}
        <section className="rounded-2xl border border-brand-200/50 bg-white/80 p-4 sm:p-6 shadow-premium-sm backdrop-blur-sm">
          <h2 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-brand-600" />
            {latestOrder.items.length} Item{latestOrder.items.length > 1 ? 's' : ''} Ordered
          </h2>
          <div className="mt-4 space-y-3">
            {latestOrder.items.map((item, idx) => (
              <motion.article
                key={`${item.productId}-${item.variantWeight}`}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 1 + idx * 0.07 }}
                className="flex gap-3 sm:gap-4 rounded-xl border border-brand-100 p-3 bg-cream-50/40"
              >
                <img src={item.image} alt={item.name} loading="lazy" decoding="async"
                  className="h-16 w-16 sm:h-20 sm:w-20 rounded-lg border border-brand-100 bg-white object-contain p-1 shrink-0" />
                <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 truncate">{item.name}</p>
                    <p className="text-[10px] sm:text-xs text-zinc-400 mt-0.5">{item.variantWeight} â€¢ Qty {item.quantity}</p>
                  </div>
                  <p className="text-sm sm:text-base font-bold text-brand-700 shrink-0">{formatCurrency(item.lineTotal)}</p>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        {/* Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {/* Payment */}
          <section className="rounded-2xl border border-brand-200/50 bg-white/80 p-4 sm:p-5 shadow-premium-sm backdrop-blur-sm">
            <h2 className="text-sm font-bold uppercase tracking-[0.08em] text-zinc-800 flex items-center gap-2 mb-4">
              <CreditCard className="w-4 h-4 text-brand-600" />
              Payment Summary
            </h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-zinc-500"><span>Subtotal</span><span>{formatCurrency(latestOrder.subtotal)}</span></div>
              <div className="flex justify-between text-zinc-500"><span>Delivery</span><span className={latestOrder.deliveryCharge === 0 ? 'text-brand-600 font-semibold' : ''}>{latestOrder.deliveryCharge === 0 ? 'Free' : formatCurrency(latestOrder.deliveryCharge)}</span></div>
            </div>
            <div className="mt-4 h-px bg-brand-100" />
            <div className="flex justify-between mt-4">
              <span className="font-semibold text-zinc-900">Total Paid</span>
              <span className="text-xl font-bold text-brand-700">{formatCurrency(latestOrder.total)}</span>
            </div>
            <p className="mt-2 text-[11px] text-zinc-400">Via {latestOrder.paymentMethod.toUpperCase()}</p>
          </section>

          {/* Delivery Address */}
          <section className="rounded-2xl border border-brand-200/50 bg-white/80 p-4 sm:p-5 shadow-premium-sm backdrop-blur-sm">
            <h2 className="text-sm font-bold uppercase tracking-[0.08em] text-zinc-800 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-brand-600" />
              Delivery Address
            </h2>
            <p className="mt-3 text-sm text-zinc-700 leading-relaxed">
              {latestOrder.address.name}<br />
              {latestOrder.address.address}<br />
              {latestOrder.address.city}, {latestOrder.address.state} - {latestOrder.address.pincode}<br />
              <span className="text-zinc-400 text-xs">ðŸ“± {latestOrder.address.phone}</span>
            </p>
          </section>

          {/* Download bill */}
          <button type="button" onClick={handleDownloadBill} disabled={isDownloadingBill}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-brand-200 text-sm font-semibold text-zinc-700 hover:bg-brand-50 hover:border-brand-300 transition-all disabled:opacity-60 disabled:cursor-not-allowed">
            <Download className="w-4 h-4" />
            {isDownloadingBill ? 'Generating...' : 'Download Invoice'}
          </button>
        </aside>
      </div>

      {billMessage && <p className="text-xs text-center text-zinc-500">{billMessage}</p>}
    </section>
  )
}

