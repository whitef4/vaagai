import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '../context/useAuth'
import { useCart } from '../context/useCart'
import { fetchProducts, formatRupees, type Product } from '../lib/api'

type OfferProduct = {
  product: Product
  variantId: string
  variantLabel: string
  pricePaise: number
  comparePaise: number
  discountPercent: number
}

export const OffersPage = () => {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { addItem } = useCart()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const run = async () => {
      try {
        const response = await fetchProducts()
        setProducts(response)
      } catch {
        setError('Could not load offers right now.')
      } finally {
        setLoading(false)
      }
    }

    void run()
  }, [])

  const offeredProducts = useMemo<OfferProduct[]>(() => {
    const mapped: OfferProduct[] = []
    for (const product of products) {
      const candidateVariants = product.variants
        .filter((variant) => variant.comparePaise !== null && variant.comparePaise > variant.pricePaise)
        .map((variant) => {
          const comparePaise = variant.comparePaise as number
          const discountPercent = Math.round(((comparePaise - variant.pricePaise) / comparePaise) * 100)
          return {
            product,
            variantId: variant.id,
            variantLabel: variant.label,
            pricePaise: variant.pricePaise,
            comparePaise,
            discountPercent,
          }
        })
        .filter((item) => item.discountPercent > 5)

      if (candidateVariants.length === 0) continue

      candidateVariants.sort((a, b) => b.discountPercent - a.discountPercent)
      mapped.push(candidateVariants[0])
    }

    mapped.sort((a, b) => b.discountPercent - a.discountPercent)
    return mapped
  }, [products])

  return (
    <section className="section stack">
      <h1 className="page-title">Offers</h1>
      <p>Products with more than 5% discount, sorted by highest offer first.</p>

      {loading && (
        <div className="card-grid products-grid">
          {Array.from({ length: 6 }).map((_, index) => (
            <article className="card product-card" key={`offers-skeleton-${index}`}>
              <div className="skeleton skeleton-image" />
              <div className="skeleton skeleton-line short" />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line medium" />
            </article>
          ))}
        </div>
      )}
      {error && <div className="card">{error}</div>}
      {!loading && !error && offeredProducts.length === 0 && (
        <div className="card">No offer products available right now.</div>
      )}

      <div className="card-grid products-grid">
        {offeredProducts.map((item, index) => {
          const imageUrl = item.product.imageUrl || `https://picsum.photos/seed/offer-${index + 1}/820/520`
          const isOutOfStock = item.product.stockStatus !== 'IN_STOCK' || item.product.stockQuantity <= 0
          const isLowStock = !isOutOfStock && item.product.stockQuantity < 10

          return (
            <article key={item.product.id} className="card product-card">
              <img
                className="product-card__image"
                src={imageUrl}
                alt={item.product.name}
                loading="lazy"
                decoding="async"
                onError={(event) => {
                  event.currentTarget.src = `https://picsum.photos/seed/offer-fallback-${index + 1}/820/520`
                }}
              />
              <div className={`chip${isLowStock ? ' chip--warn' : ''}`}>
                {isOutOfStock
                  ? 'Out of Stock'
                  : isLowStock
                    ? `Hurry up! Only ${item.product.stockQuantity} products left`
                    : `In Stock (${item.product.stockQuantity} left)`}
              </div>
              <h3>{item.product.name}</h3>
              <p>{item.product.shortDescription ?? 'Traditional cold pressed oil.'}</p>
              <p>
                Variant: <strong>{item.variantLabel}</strong>
              </p>
              <div className="product-card__price">
                <span style={{ textDecoration: 'line-through', marginRight: '0.5rem', opacity: 0.8 }}>
                  {formatRupees(item.comparePaise)}
                </span>
                <strong>{formatRupees(item.pricePaise)}</strong>
                <span style={{ marginLeft: '0.5rem' }}>{item.discountPercent}% OFF</span>
              </div>
              <button
                className="button brand"
                type="button"
                disabled={isOutOfStock}
                onClick={() => {
                  if (!isAuthenticated) {
                    navigate('/login')
                    return
                  }
                  addItem({
                    productId: item.product.id,
                    productName: item.product.name,
                    variantId: item.variantId,
                    variantLabel: item.variantLabel,
                    unitPricePaise: item.pricePaise,
                  })
                }}
              >
                Add To Cart
              </button>
            </article>
          )
        })}
      </div>
    </section>
  )
}
