import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'

import { ApiUnauthorizedError, fetchLoyalty, fetchUserOrders, formatRupees, type LoyaltyResponse } from '../lib/api'
import { useAuth } from '../context/useAuth'

type AccountOrder = {
  id: string
  orderNumber: string
  status: string
  totalPaise: number
  createdAt: string
}

export const AccountPage = () => {
  const { token, user, isAuthenticated, clearSession } = useAuth()
  const [orders, setOrders] = useState<AccountOrder[]>([])
  const [loyalty, setLoyalty] = useState<LoyaltyResponse['loyalty'] | null>(null)
  const [message, setMessage] = useState('')
  const [loadingOrders, setLoadingOrders] = useState(true)

  useEffect(() => {
    const run = async () => {
      if (!token) {
        setLoadingOrders(false)
        return
      }
      try {
        const ordersData = await fetchUserOrders<AccountOrder>(token)
        setOrders(ordersData)
        const loyaltyData = await fetchLoyalty(token)
        setLoyalty(loyaltyData.loyalty)
      } catch (error) {
        if (error instanceof ApiUnauthorizedError) {
          clearSession()
          setMessage(error.message)
          return
        }
        setMessage('Could not load order history.')
      } finally {
        setLoadingOrders(false)
      }
    }
    void run()
  }, [clearSession, token])

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />
  }

  return (
    <section className="section stack">
      <h1 className="page-title">My Account</h1>
      <div className="card stack">
        <p>
          <strong>{user.name}</strong>
        </p>
        <p>{user.email}</p>
        <p>{user.mobile ?? 'Mobile not added'}</p>
        {loyalty && (
          <>
            <p>
              <strong>Loyalty Points:</strong> {loyalty.points}
            </p>
            <p>
              <strong>Referral Code:</strong> {loyalty.referralCode}
            </p>
          </>
        )}
        <div className="admin-inline-actions">
          <Link to="/wishlist">
            <button className="button">Wishlist</button>
          </Link>
          <Link to="/my-orders">
            <button className="button">Returns & Orders</button>
          </Link>
        </div>
        <button className="button" type="button" onClick={clearSession}>
          Logout
        </button>
      </div>

      <h2>Order History</h2>
      {message && <div className="card">{message}</div>}
      {loadingOrders ? (
        <div className="card-grid">
          {Array.from({ length: 3 }).map((_, index) => (
            <article className="card order-card" key={`account-order-skeleton-${index}`}>
              <div className="skeleton skeleton-line medium" />
              <div className="skeleton skeleton-line short" />
              <div className="skeleton skeleton-line short" />
              <div className="skeleton skeleton-line medium" />
            </article>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="card stack">
          <p>No linked orders yet.</p>
          <Link to="/products">
            <button className="button brand">Shop Now</button>
          </Link>
        </div>
      ) : (
        <div className="card-grid">
          {orders.map((order) => (
            <article className="card order-card" key={order.id}>
              <p>
                <strong>{order.orderNumber}</strong>
              </p>
              <p>
                Status: <span className={`status-badge status-${order.status.toLowerCase()}`}>{order.status}</span>
              </p>
              <p>Total: {formatRupees(order.totalPaise)}</p>
              <p>{new Date(order.createdAt).toLocaleString('en-IN')}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
