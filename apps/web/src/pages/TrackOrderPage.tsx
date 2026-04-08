import { useState } from 'react'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000'

type TrackedOrder = {
  id: string
  orderNumber: string
  customerMobile: string
  status: string
  cancellationReason: string | null
  cancellationRequestedAt: string | null
  courierTrackingUrl: string | null
  refundStatus: string
}

export const TrackOrderPage = () => {
  const [orderNumber, setOrderNumber] = useState('')
  const [mobile, setMobile] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [message, setMessage] = useState('')
  const [order, setOrder] = useState<TrackedOrder | null>(null)

  const lookupOrder = async () => {
    setMessage('Fetching order...')
    const response = await fetch(
      `${apiBaseUrl}/api/orders/track/${encodeURIComponent(orderNumber)}?mobile=${encodeURIComponent(mobile)}`,
    )
    if (!response.ok) {
      setMessage('Order not found. Check order number and mobile.')
      setOrder(null)
      return
    }

    const data = (await response.json()) as { order: TrackedOrder }
    setOrder(data.order)
    setMessage('')
  }

  const requestCancellation = async () => {
    if (!cancelReason.trim()) {
      setMessage('Please add a cancellation reason.')
      return
    }
    const response = await fetch(
      `${apiBaseUrl}/api/orders/track/${encodeURIComponent(orderNumber)}/cancel-request?mobile=${encodeURIComponent(mobile)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cancelReason }),
      },
    )
    const data = (await response.json()) as { message?: string }
    setMessage(data.message ?? 'Cancellation request processed.')
    await lookupOrder()
  }

  return (
    <section className="section stack">
      <h1 className="page-title">Track Your Order</h1>
      <div className="card form-grid">
        <input value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)} placeholder="Order Number" />
        <input value={mobile} onChange={(event) => setMobile(event.target.value)} placeholder="Mobile Number" />
        <button className="button brand" type="button" onClick={lookupOrder}>
          Track Order
        </button>
        {message && <p>{message}</p>}
      </div>

      {order && (
        <div className="card stack">
          <p>
            <strong>Status:</strong> {order.status}
          </p>
          <p>
            <strong>Refund Status:</strong> {order.refundStatus}
          </p>
          {order.courierTrackingUrl && (
            <p>
              <strong>Order ID:</strong> {order.courierTrackingUrl}
            </p>
          )}
          <p>
            <a
              href={`${apiBaseUrl}/api/orders/track/${encodeURIComponent(order.orderNumber)}/invoice?mobile=${encodeURIComponent(mobile)}`}
              target="_blank"
              rel="noreferrer"
            >
              Download GST Invoice
            </a>
          </p>

          {!['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(order.status) && (
            <div className="form-grid">
              <textarea
                value={cancelReason}
                onChange={(event) => setCancelReason(event.target.value)}
                placeholder="Reason for cancellation"
              />
              <button className="button" type="button" onClick={requestCancellation}>
                Request Cancellation
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
