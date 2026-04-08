import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'

import { useAuth } from '../context/useAuth'
import { useCart } from '../context/useCart'
import { ApiUnauthorizedError, fetchWishlist, formatRupees, removeFromWishlist, type WishlistItem } from '../lib/api'

export const WishlistPage = () => {
  const { token, isAuthenticated, clearSession } = useAuth()
  const { addItem } = useCart()
  const [items, setItems] = useState<WishlistItem[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!token) return
    let active = true
    const run = async () => {
      try {
        const wishlist = await fetchWishlist(token)
        if (!active) return
        setItems(wishlist)
      } catch (error) {
        if (!active) return
        if (error instanceof ApiUnauthorizedError) {
          clearSession()
          setMessage(error.message)
          return
        }
        setMessage(error instanceof Error ? error.message : 'Could not load wishlist')
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [clearSession, token])

  if (!isAuthenticated || !token) {
    return <Navigate to="/login" replace />
  }

  return (
    <section className="section stack">
      <h1 className="page-title">Wishlist</h1>
      {message && <div className="card">{message}</div>}
      {loading && (
        <div className="card-grid">
          {Array.from({ length: 3 }).map((_, index) => (
            <article className="card" key={`wishlist-loading-${index}`}>
              <div className="skeleton skeleton-image" />
              <div className="skeleton skeleton-line medium" />
              <div className="skeleton skeleton-line short" />
            </article>
          ))}
        </div>
      )}
      {!loading && items.length === 0 && (
        <div className="card stack">
          <p>Your wishlist is empty.</p>
          <Link to="/products">
            <button className="button brand">Explore Products</button>
          </Link>
        </div>
      )}

      <div className="card-grid">
        {items.map((item) => (
          <article className="card stack" key={item.variantId}>
            {item.product.imageUrl && (
              <img
                src={item.product.imageUrl}
                alt={item.product.name}
                style={{ width: '100%', height: '180px', objectFit: 'cover', borderRadius: '8px' }}
              />
            )}
            <h3>{item.product.name}</h3>
            <p>{item.variant.label}</p>
            <p>
              <strong>{formatRupees(item.variant.pricePaise)}</strong>
            </p>
            <div className="admin-inline-actions">
              <button
                className="button brand"
                type="button"
                onClick={() => {
                  addItem({
                    productId: item.product.id,
                    variantId: item.variant.id,
                    productName: item.product.name,
                    variantLabel: item.variant.label,
                    unitPricePaise: item.variant.pricePaise,
                  })
                }}
              >
                Add To Cart
              </button>
              <button
                className="button"
                type="button"
                onClick={() => {
                  void removeFromWishlist(token, item.variantId)
                    .then(() => {
                      setItems((current) => current.filter((entry) => entry.variantId !== item.variantId))
                    })
                    .catch((error) => {
                      if (error instanceof ApiUnauthorizedError) {
                        clearSession()
                        setMessage(error.message)
                        return
                      }
                      setMessage(error instanceof Error ? error.message : 'Unable to remove wishlist item')
                    })
                }}
              >
                Remove
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
