import { useMemo, useState } from 'react'

import {
  getOrderInvoiceUrl,
  requestOrderCancellation,
  trackOrder,
  type TrackedOrder,
} from '../lib/api'
import { formatCurrency } from '../utils/formatCurrency'

const TIMELINE = ['PENDING', 'PAID', 'PACKED', 'SHIPPED', 'DELIVERED'] as const

const toStepLabel: Record<(typeof TIMELINE)[number], string> = {
  PENDING: 'Placed',
  PAID: 'Confirmed',
  PACKED: 'Packed',
  SHIPPED: 'Out for Delivery',
  DELIVERED: 'Delivered',
}

const getActiveTimelineSteps = (status: string) => {
  if (status === 'CANCELLED') return 1
  const index = TIMELINE.findIndex((value) => value === status)
  return index >= 0 ? index + 1 : 1
}

export const TrackOrderPageStep10 = () => {
  const [orderNumber, setOrderNumber] = useState('')
  const [phone, setPhone] = useState('')
  const [order, setOrder] = useState<TrackedOrder | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [cancelReason, setCancelReason] = useState('')

  const activeSteps = useMemo(() => (order ? getActiveTimelineSteps(order.status) : 0), [order])

  const lookupOrder = async () => {
    const cleanOrder = orderNumber.trim()
    const cleanPhone = phone.trim()
    if (!cleanOrder || !/^[6-9]\d{9}$/.test(cleanPhone)) {
      setMessage('Enter a valid order ID and 10-digit mobile number.')
      return
    }
    try {
      setLoading(true)
      setMessage(null)
      const result = await trackOrder(cleanOrder, cleanPhone)
      setOrder(result)
    } catch (error) {
      setOrder(null)
      setMessage(error instanceof Error ? error.message : 'Unable to fetch order details.')
    } finally {
      setLoading(false)
    }
  }

  const submitCancellationRequest = async () => {
    if (!order) return
    if (!cancelReason.trim() || cancelReason.trim().length < 5) {
      setMessage('Enter a valid cancellation reason (minimum 5 characters).')
      return
    }
    try {
      setLoading(true)
      const responseMessage = await requestOrderCancellation(order.orderNumber, phone.trim(), cancelReason.trim())
      setMessage(responseMessage)
      const refreshed = await trackOrder(order.orderNumber, phone.trim())
      setOrder(refreshed)
      setCancelReason('')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to request cancellation.')
    } finally {
      setLoading(false)
    }
  }

  const orderTotal = order
    ? order.items.reduce((sum, item) => sum + item.lineTotalPaise / 100, 0)
    : 0

  return (
    <section className="space-y-6">
      <header className="rounded-3xl border border-brand-300/40 bg-white p-5 shadow-sm sm:p-6">
        <h1 className="text-2xl font-semibold text-zinc-900 sm:text-3xl">Track Order</h1>
        <p className="mt-1 text-sm text-zinc-600">Enter your order ID and phone number to view live status updates.</p>
      </header>

      <div className="rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <input
            value={orderNumber}
            onChange={(event) => setOrderNumber(event.target.value)}
            placeholder="Order ID (e.g. VFG1234...)"
            className="w-full rounded-xl border border-brand-300/40 px-3 py-2 text-sm text-zinc-900 outline-none ring-brand-300/40 focus:ring-2"
          />
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="Phone Number"
            className="w-full rounded-xl border border-brand-300/40 px-3 py-2 text-sm text-zinc-900 outline-none ring-brand-300/40 focus:ring-2"
          />
          <button
            type="button"
            onClick={() => void lookupOrder()}
            disabled={loading}
            className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-500 disabled:cursor-not-allowed disabled:bg-zinc-300"
          >
            {loading ? 'Checking...' : 'Track'}
          </button>
        </div>
        {message && <p className="mt-3 text-sm text-zinc-700">{message}</p>}
      </div>

      {order && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="space-y-4 rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900">{order.orderNumber}</h2>
                <p className="text-xs text-zinc-500">
                  {new Date(order.createdAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </div>
              <span className="rounded-full bg-brand-600/10 px-3 py-1 text-xs font-semibold text-brand-700">
                {order.status}
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-5">
              {TIMELINE.map((step, index) => {
                const completed = index < activeSteps
                return (
                  <div key={step} className="space-y-2">
                    <div
                      className={`h-2 rounded-full ${
                        completed ? 'bg-brand-600' : 'bg-brand-300/30'
                      }`}
                    />
                    <p className={`text-[11px] font-semibold ${completed ? 'text-brand-700' : 'text-zinc-500'}`}>
                      {toStepLabel[step]}
                    </p>
                  </div>
                )
              })}
            </div>

            {order.status === 'CANCELLED' && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                This order is cancelled.
              </p>
            )}

            <div className="space-y-2">
              {order.items.map((item) => (
                <article key={item.id} className="rounded-xl border border-brand-300/30 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-zinc-900">{item.productName}</p>
                    <p className="font-semibold text-zinc-800">{formatCurrency(item.lineTotalPaise / 100)}</p>
                  </div>
                  <p className="text-xs text-zinc-500">
                    {item.variantLabel} x {item.quantity}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
            <section className="rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm sm:p-5">
              <h3 className="text-lg font-semibold text-zinc-900">Order Summary</h3>
              <p className="mt-2 text-sm text-zinc-700">Total: {formatCurrency(orderTotal)}</p>
              <p className="mt-1 text-sm text-zinc-700">Refund Status: {order.refundStatus}</p>
              {order.courierTrackingUrl && (
                <p className="mt-1 text-sm text-zinc-700">Tracking Code: {order.courierTrackingUrl}</p>
              )}
              <a
                href={getOrderInvoiceUrl(order.orderNumber, phone.trim())}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex rounded-xl border border-brand-300/50 px-4 py-2 text-xs font-semibold text-zinc-700 hover:border-brand-600 hover:text-brand-700"
              >
                Download Invoice
              </a>
            </section>

            {!['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(order.status) && (
              <section className="rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm sm:p-5">
                <h3 className="text-sm font-semibold text-zinc-900">Request Cancellation</h3>
                <textarea
                  value={cancelReason}
                  onChange={(event) => setCancelReason(event.target.value)}
                  rows={3}
                  placeholder="Reason for cancellation"
                  className="mt-2 w-full rounded-xl border border-brand-300/40 px-3 py-2 text-sm text-zinc-900 outline-none ring-brand-300/40 focus:ring-2"
                />
                <button
                  type="button"
                  onClick={() => void submitCancellationRequest()}
                  disabled={loading}
                  className="mt-3 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-500 disabled:cursor-not-allowed disabled:bg-zinc-300"
                >
                  Submit Request
                </button>
              </section>
            )}
          </aside>
        </div>
      )}
    </section>
  )
}
