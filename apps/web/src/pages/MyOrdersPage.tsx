import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'

import { useAuth } from '../context/useAuth'
import {
  ApiUnauthorizedError,
  createReturnRequest,
  fetchEligibleReviewProducts,
  fetchUserOrders,
  fetchUserReturnRequests,
  formatRupees,
  submitProductReview,
  uploadReviewMedia,
  type EligibleReviewProduct,
  type UserReturnRequest,
} from '../lib/api'

type MyOrder = {
  items: Array<{
    id: string
    productName: string
    variantLabel: string
    quantity: number
    unitPricePaise: number
    lineTotalPaise: number
    productImageUrl: string | null
  }>
  id: string
  orderNumber: string
  customerName: string
  addressLine1: string
  addressLine2: string | null
  landmark: string | null
  city: string
  district: string
  state: string
  pincode: string
  totalPaise: number
  status: string
  courierTrackingUrl: string | null
  createdAt: string
}

export const MyOrdersPage = () => {
  const { token, isAuthenticated, clearSession } = useAuth()
  const [orders, setOrders] = useState<MyOrder[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [reviewMessage, setReviewMessage] = useState('')
  const [eligibleProducts, setEligibleProducts] = useState<EligibleReviewProduct[]>([])
  const [reviewProductId, setReviewProductId] = useState('')
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewFiles, setReviewFiles] = useState<File[]>([])
  const [reviewSubmitting, setReviewSubmitting] = useState(false)
  const [returnRequests, setReturnRequests] = useState<UserReturnRequest[]>([])

  const returnRequestByOrderNumber = useMemo(
    () => new Map(returnRequests.map((request) => [request.order.orderNumber, request])),
    [returnRequests],
  )

  const handleUnauthorized = useCallback((message?: string) => {
    clearSession()
    setMessage(message ?? 'Session expired. Please login again.')
  }, [clearSession])

  useEffect(() => {
    const run = async () => {
      if (!token) return
      try {
        const ordersData = await fetchUserOrders<MyOrder>(token)
        setOrders(ordersData)
      } catch (error) {
        if (error instanceof ApiUnauthorizedError) {
          handleUnauthorized(error.message)
          return
        }
        setMessage('Could not load your orders.')
      } finally {
        setLoading(false)
      }
    }
    void run()
  }, [handleUnauthorized, token])

  useEffect(() => {
    const run = async () => {
      if (!token) return
      try {
        const requests = await fetchUserReturnRequests(token)
        setReturnRequests(requests)
      } catch (error) {
        if (error instanceof ApiUnauthorizedError) {
          handleUnauthorized(error.message)
          return
        }
        // Ignore return request fetch errors for now.
      }
    }
    void run()
  }, [handleUnauthorized, token])

  useEffect(() => {
    const run = async () => {
      if (!token) return
      try {
        const products = await fetchEligibleReviewProducts(token)
        setEligibleProducts(products)
        if (products.length > 0 && !reviewProductId) {
          setReviewProductId(products[0].productId)
        }
      } catch (error) {
        if (error instanceof ApiUnauthorizedError) {
          handleUnauthorized(error.message)
          return
        }
        setReviewMessage('Could not load products eligible for review.')
      }
    }
    void run()
  }, [handleUnauthorized, reviewProductId, token])

  const submitReview = async () => {
    if (!token) return
    if (!reviewProductId) {
      setReviewMessage('Select a product to review.')
      return
    }
    if (reviewComment.trim().length < 3) {
      setReviewMessage('Please enter at least 3 characters in feedback.')
      return
    }

    setReviewSubmitting(true)
    setReviewMessage('')
    try {
      const mediaUrls: string[] = []
      for (const file of reviewFiles.slice(0, 6)) {
        mediaUrls.push(await uploadReviewMedia(token, file))
      }

      await submitProductReview(token, {
        productId: reviewProductId,
        rating: reviewRating,
        comment: reviewComment.trim(),
        mediaUrls,
      })

      setReviewComment('')
      setReviewFiles([])
      setReviewMessage('Review submitted successfully.')

      const products = await fetchEligibleReviewProducts(token)
      setEligibleProducts(products)
    } catch (error) {
      if (error instanceof ApiUnauthorizedError) {
        handleUnauthorized(error.message)
        return
      }
      const text = error instanceof Error ? error.message : 'Could not submit review.'
      setReviewMessage(text)
    } finally {
      setReviewSubmitting(false)
    }
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return (
    <section className="section stack">
      <h1 className="page-title">My Orders</h1>
      {loading && (
        <div className="card-grid">
          {Array.from({ length: 3 }).map((_, index) => (
            <article className="card order-card" key={`order-skeleton-${index}`}>
              <div className="skeleton skeleton-line medium" />
              <div className="skeleton skeleton-line short" />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line short" />
            </article>
          ))}
        </div>
      )}
      {message && <div className="card">{message}</div>}

      {!loading && !message && orders.length === 0 && (
        <div className="card stack">
          <p>No orders found.</p>
          <Link to="/products">
            <button className="button brand">Start Shopping</button>
          </Link>
        </div>
      )}

      <div className="card-grid">
        {orders.map((order) => {
          const existingReturnRequest = returnRequestByOrderNumber.get(order.orderNumber)
          const canRequestReturn = order.status === 'DELIVERED' && !existingReturnRequest

          return (
            <article className="card stack order-card" key={order.id}>
            <p>
              <strong>Order:</strong> {order.orderNumber}
            </p>
            {order.items.length > 0 && (
              <div className="order-items">
                {order.items.map((item) => (
                  <div className="order-item" key={item.id}>
                    <div className="order-item__thumb">
                      {item.productImageUrl ? (
                        <img src={item.productImageUrl} alt={item.productName} loading="lazy" decoding="async" />
                      ) : (
                        <span>{(item.productName.trim().charAt(0) || 'P').toUpperCase()}</span>
                      )}
                    </div>
                    <div className="order-item__copy">
                      <p className="order-item__name">{item.productName}</p>
                      <p className="order-item__meta">
                        {item.variantLabel} | Qty {item.quantity}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p>
              <strong>Name:</strong> {order.customerName}
            </p>
            <p>
              <strong>Ordered Address:</strong> {order.addressLine1}
              {order.addressLine2 ? `, ${order.addressLine2}` : ''}
              {order.landmark ? `, ${order.landmark}` : ''}, {order.city}, {order.district},{' '}
              {order.state} - {order.pincode}
            </p>
            <p>
              <strong>Amount:</strong> {formatRupees(order.totalPaise)}
            </p>
            <p>
                <strong>Status:</strong>{' '}
                <span className={`status-badge status-${order.status.toLowerCase()}`}>{order.status}</span>
              </p>
            {canRequestReturn && (
              <button
                className="button"
                type="button"
                onClick={() => {
                  if (!token) return
                  const reason = window.prompt('Enter return reason (minimum 5 characters):')
                  if (!reason || reason.trim().length < 5) return
                  void createReturnRequest(token, order.orderNumber, { reason: reason.trim() })
                    .then(async () => {
                      setMessage('Return request submitted.')
                      const requests = await fetchUserReturnRequests(token)
                      setReturnRequests(requests)
                    })
                    .catch((error) => {
                      if (error instanceof ApiUnauthorizedError) {
                        handleUnauthorized(error.message)
                        return
                      }
                      setMessage(error instanceof Error ? error.message : 'Could not submit return request.')
                    })
                }}
              >
                Request Return
              </button>
            )}
            {existingReturnRequest && (
              <p>
                <strong>Return:</strong> {existingReturnRequest.status} | <strong>Refund:</strong>{' '}
                {existingReturnRequest.refundStatus}
              </p>
            )}
            {(order.status === 'SHIPPED' || order.status === 'DELIVERED') && order.courierTrackingUrl && (
              <p>
                <strong>Shipping ID:</strong> {order.courierTrackingUrl}
              </p>
            )}
            <p>{new Date(order.createdAt).toLocaleString('en-IN')}</p>
          </article>
          )
        })}
      </div>

      {returnRequests.length > 0 && (
        <div className="card stack">
          <h3>Return Requests</h3>
          {returnRequests.map((request) => (
            <div key={request.id}>
              <p>
                <strong>Order:</strong> {request.order.orderNumber}
              </p>
              <p>
                <strong>Status:</strong> {request.status} | <strong>Refund:</strong> {request.refundStatus}
              </p>
              <p>
                <strong>Reason:</strong> {request.reason}
              </p>
              {request.adminNote && (
                <p>
                  <strong>Admin Note:</strong> {request.adminNote}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="card stack">
        <h3>Write Product Review</h3>
        <p>You can review only products you have received.</p>
        {eligibleProducts.length === 0 && <p>No delivered products available for review yet.</p>}
        {eligibleProducts.length > 0 && (
          <>
            <select value={reviewProductId} onChange={(event) => setReviewProductId(event.target.value)}>
              {eligibleProducts.map((item) => (
                <option key={item.productId} value={item.productId}>
                  {item.productName} ({item.variantLabel}) - Order {item.orderNumber}
                  {item.alreadyReviewed ? ' - Reviewed' : ''}
                </option>
              ))}
            </select>
            <div className="review-stars">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  className={`button${star <= reviewRating ? ' brand' : ''}`}
                  type="button"
                  onClick={() => setReviewRating(star)}
                >
                  {star} Star
                </button>
              ))}
            </div>
            <textarea
              value={reviewComment}
              onChange={(event) => setReviewComment(event.target.value)}
              placeholder="Share your feedback about this product"
            />
            <input
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp,.gif,.avif,.svg,.mp4,.webm,.mov,image/*,video/*"
              onChange={(event) => setReviewFiles(Array.from(event.target.files ?? []).slice(0, 6))}
            />
            {reviewFiles.length > 0 && (
              <p>{reviewFiles.length} file(s) selected. Max 6 files, 20MB each.</p>
            )}
            <button className="button brand" type="button" disabled={reviewSubmitting} onClick={() => void submitReview()}>
              {reviewSubmitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </>
        )}
        {reviewMessage && <p>{reviewMessage}</p>}
      </div>
    </section>
  )
}
