import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'

import { useAuth } from '../context/useAuth'
import { useCart } from '../context/useCart'
import {
  fetchProducts,
  fetchSavedForLater,
  formatRupees,
  removeSavedForLater,
  saveForLater,
  sendCartHeartbeat,
  type Product,
  type ProductVariant,
  type SavedForLaterItem,
} from '../lib/api'
import { CART_MAX_QUANTITY, CART_MIN_QUANTITY } from '../lib/cart'
import { computeOfferDiscountPaise, OFFER_THRESHOLD_PAISE } from '../lib/pricing'

type VariantMeta = {
  product: Product
  variant: ProductVariant
}

type QuantityBurstParticle = {
  dx: number
  dy: number
  delay: number
  size: number
  radius: number
  hue: number
  rotate: number
}

const QUANTITY_BURST_PARTICLES: QuantityBurstParticle[] = [
  { dx: -76, dy: -38, delay: 0, size: 4, radius: 999, hue: 336, rotate: -16 },
  { dx: -68, dy: -62, delay: 24, size: 5, radius: 2, hue: 48, rotate: 8 },
  { dx: -56, dy: -82, delay: 10, size: 5, radius: 999, hue: 212, rotate: -24 },
  { dx: -36, dy: -96, delay: 18, size: 6, radius: 2, hue: 282, rotate: 14 },
  { dx: -18, dy: -88, delay: 34, size: 4, radius: 999, hue: 128, rotate: -6 },
  { dx: 2, dy: -102, delay: 12, size: 5, radius: 2, hue: 26, rotate: 22 },
  { dx: 20, dy: -92, delay: 28, size: 6, radius: 999, hue: 198, rotate: -18 },
  { dx: 38, dy: -84, delay: 8, size: 5, radius: 2, hue: 354, rotate: 26 },
  { dx: 56, dy: -70, delay: 22, size: 4, radius: 999, hue: 142, rotate: -10 },
  { dx: 72, dy: -48, delay: 16, size: 5, radius: 2, hue: 48, rotate: 18 },
  { dx: 82, dy: -24, delay: 30, size: 4, radius: 999, hue: 264, rotate: -30 },
  { dx: 70, dy: 2, delay: 20, size: 4, radius: 2, hue: 188, rotate: 12 },
  { dx: 56, dy: 18, delay: 38, size: 5, radius: 999, hue: 14, rotate: -16 },
  { dx: 34, dy: 28, delay: 42, size: 4, radius: 2, hue: 302, rotate: 20 },
  { dx: 12, dy: 32, delay: 26, size: 5, radius: 999, hue: 64, rotate: -8 },
  { dx: -8, dy: 30, delay: 34, size: 4, radius: 2, hue: 170, rotate: 14 },
  { dx: -26, dy: 26, delay: 16, size: 5, radius: 999, hue: 220, rotate: -22 },
  { dx: -44, dy: 14, delay: 28, size: 4, radius: 2, hue: 348, rotate: 28 },
  { dx: -58, dy: -2, delay: 14, size: 5, radius: 999, hue: 110, rotate: -12 },
  { dx: -70, dy: -20, delay: 32, size: 4, radius: 2, hue: 280, rotate: 16 },
  { dx: -50, dy: -44, delay: 6, size: 4, radius: 999, hue: 188, rotate: -20 },
  { dx: -28, dy: -58, delay: 12, size: 4, radius: 2, hue: 34, rotate: 24 },
]

export const CartPage = () => {
  const { isAuthenticated, token } = useAuth()
  const { items, subtotalPaise, updateQuantity, removeItem, addItem } = useCart()
  const [quantityDrafts, setQuantityDrafts] = useState<Record<string, string>>({})
  const [cartMessage, setCartMessage] = useState('')
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([])
  const [savedForLaterItems, setSavedForLaterItems] = useState<SavedForLaterItem[]>([])
  const [quantityBurstTokens, setQuantityBurstTokens] = useState<Record<string, number>>({})
  const quantityBurstTimersRef = useRef<Record<string, number>>({})
  const quantityBurstCounterRef = useRef(0)

  const invalidDraftVariantIds = useMemo(() => {
    const invalid = new Set<string>()
    for (const item of items) {
      const draft = quantityDrafts[item.variantId]
      if (draft === undefined) continue
      const parsed = Number(draft)
      if (
        draft.trim() === '' ||
        !Number.isFinite(parsed) ||
        !Number.isInteger(parsed) ||
        parsed < CART_MIN_QUANTITY ||
        parsed > CART_MAX_QUANTITY
      ) {
        invalid.add(item.variantId)
      }
    }
    return invalid
  }, [items, quantityDrafts])

  const hasInvalidDrafts = invalidDraftVariantIds.size > 0
  const hasInvalidCartItems = items.some(
    (item) =>
      !Number.isInteger(item.quantity) ||
      item.quantity < CART_MIN_QUANTITY ||
      item.quantity > CART_MAX_QUANTITY,
  )
  const checkoutDisabled = hasInvalidDrafts || hasInvalidCartItems
  const checkoutActionDisabled = isAuthenticated && checkoutDisabled

  useEffect(() => {
    let active = true
    const run = async () => {
      try {
        const data = await fetchProducts()
        if (!active) return
        setCatalogProducts(data)
      } catch {
        if (!active) return
        setCatalogProducts([])
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!token) return
    let active = true
    const run = async () => {
      try {
        const data = await fetchSavedForLater(token)
        if (!active) return
        setSavedForLaterItems(data)
      } catch {
        if (!active) return
        setSavedForLaterItems([])
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [token])

  useEffect(() => {
    if (!token || items.length === 0) return
    const timer = window.setTimeout(() => {
      void sendCartHeartbeat(token, {
        itemsCount: items.reduce((sum, item) => sum + item.quantity, 0),
        subtotalPaise,
      }).catch(() => {
        // Ignore automation heartbeat failures.
      })
    }, 2000)
    return () => window.clearTimeout(timer)
  }, [items, subtotalPaise, token])

  const variantMetaById = useMemo(() => {
    const map = new Map<string, VariantMeta>()
    for (const product of catalogProducts) {
      for (const variant of product.variants) {
        map.set(variant.id, { product, variant })
      }
    }
    return map
  }, [catalogProducts])

  const totalMrpPaise = useMemo(
    () =>
      items.reduce((sum, item) => {
        const comparePaise = variantMetaById.get(item.variantId)?.variant.comparePaise
        const effectiveMrp = comparePaise && comparePaise > item.unitPricePaise ? comparePaise : item.unitPricePaise
        return sum + effectiveMrp * item.quantity
      }, 0),
    [items, variantMetaById],
  )
  const catalogSavedPaise = Math.max(totalMrpPaise - subtotalPaise, 0)
  const offerDiscountPaise = computeOfferDiscountPaise(subtotalPaise)
  const payableSubtotalPaise = Math.max(subtotalPaise - offerDiscountPaise, 0)
  const savedPaise = catalogSavedPaise + offerDiscountPaise
  const discountPercent = totalMrpPaise > 0 && savedPaise > 0 ? Math.round((savedPaise / totalMrpPaise) * 100) : 0

  const thresholdRemainingPaise = Math.max(0, OFFER_THRESHOLD_PAISE - subtotalPaise)
  const thresholdProgress = Math.min(100, Math.round((subtotalPaise / OFFER_THRESHOLD_PAISE) * 100))
  const thresholdUnlocked = offerDiscountPaise > 0

  const recommendedVariants = useMemo(() => {
    const cartVariantIds = new Set(items.map((item) => item.variantId))
    return catalogProducts
      .filter((product) => product.stockStatus !== 'OUT_OF_STOCK' && product.stockQuantity > 0)
      .flatMap((product) =>
        product.variants
          .filter((variant) => !cartVariantIds.has(variant.id))
          .map((variant) => ({ product, variant })),
      )
      .sort((a, b) => {
        const aDiscount =
          a.variant.comparePaise && a.variant.comparePaise > a.variant.pricePaise
            ? (a.variant.comparePaise - a.variant.pricePaise) / a.variant.comparePaise
            : 0
        const bDiscount =
          b.variant.comparePaise && b.variant.comparePaise > b.variant.pricePaise
            ? (b.variant.comparePaise - b.variant.pricePaise) / b.variant.comparePaise
            : 0
        return bDiscount - aDiscount
      })
      .slice(0, 8)
  }, [catalogProducts, items])

  useEffect(
    () => () => {
      const timerIds = Object.values(quantityBurstTimersRef.current)
      for (const timerId of timerIds) {
        window.clearTimeout(timerId)
      }
      quantityBurstTimersRef.current = {}
    },
    [],
  )

  const triggerQuantityBurst = (variantId: string) => {
    quantityBurstCounterRef.current += 1
    const token = quantityBurstCounterRef.current
    setQuantityBurstTokens((current) => ({ ...current, [variantId]: token }))

    const activeTimer = quantityBurstTimersRef.current[variantId]
    if (activeTimer) {
      window.clearTimeout(activeTimer)
    }

    quantityBurstTimersRef.current[variantId] = window.setTimeout(() => {
      setQuantityBurstTokens((current) => {
        if (current[variantId] === undefined) return current
        const next = { ...current }
        delete next[variantId]
        return next
      })
      delete quantityBurstTimersRef.current[variantId]
    }, 920)
  }

  return (
    <section className="section stack cart-page">
      {items.length === 0 ? (
        <div className="card stack cart-shell">
          <div className="cart-header">
            <h1 className="page-title">Your Cart (0 items)</h1>
          </div>
          <p>Your cart is empty.</p>
          <Link to="/products" className="cart-browse-link">
            <button className="button brand">Browse Products</button>
          </Link>
        </div>
      ) : (
        <div className="card stack cart-shell">
          <div className="cart-header">
            <h1 className="page-title">Your Cart ({items.length} items)</h1>
            <Link to="/products" className="cart-close-link" aria-label="Continue shopping">
              x
            </Link>
          </div>

          <div className="cart-offer-card">
            <p className="cart-offer-title">
              {thresholdUnlocked
                ? `Flat 10% discount applied: ${formatRupees(offerDiscountPaise)} saved.`
                : 'Get Flat 10% off on orders Rs 1000 and above'}
            </p>
            {!thresholdUnlocked && (
              <p className="cart-offer-subtitle">
                Add {formatRupees(thresholdRemainingPaise)} more to unlock this offer.
              </p>
            )}
            <div className="cart-offer-progress" role="progressbar" aria-valuenow={thresholdProgress} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${thresholdProgress}%` }} />
            </div>
          </div>

          <div className="cart-items-list">
            {items.map((item) => {
              const variantMeta = variantMetaById.get(item.variantId)
              const imageUrl = variantMeta?.product.imageUrl
              const mrpPaise = variantMeta?.variant.comparePaise ?? null
              const effectiveMrp = mrpPaise && mrpPaise > item.unitPricePaise ? mrpPaise : null
              const itemDiscountPercent =
                effectiveMrp && effectiveMrp > 0
                  ? Math.round(((effectiveMrp - item.unitPricePaise) / effectiveMrp) * 100)
                  : 0
              const inputValue = quantityDrafts[item.variantId] ?? String(item.quantity)
              const quantityBurstToken = quantityBurstTokens[item.variantId]

              return (
                <article className="cart-item-card" key={item.variantId}>
                  <div className="cart-item-media">
                    {imageUrl ? (
                      <img src={imageUrl} alt={item.productName} />
                    ) : (
                      <div className="cart-item-media__placeholder">No Image</div>
                    )}
                  </div>
                  <div className="cart-item-body">
                    <div className="cart-item-head">
                      <div className="stack">
                        <h3>{item.productName}</h3>
                        <p>{item.variantLabel}</p>
                      </div>
                      <button
                        className="cart-remove-btn"
                        type="button"
                        onClick={() => {
                          setCartMessage('')
                          removeItem(item.variantId)
                        }}
                        aria-label={`Remove ${item.productName}`}
                      >Remove</button>
                      {isAuthenticated && token && (
                        <button
                          className="cart-remove-btn"
                          type="button"
                          onClick={() => {
                            setCartMessage('')
                            void saveForLater(token, item.variantId, item.quantity)
                              .then(async () => {
                                removeItem(item.variantId)
                                const refreshed = await fetchSavedForLater(token)
                                setSavedForLaterItems(refreshed)
                                setCartMessage(`${item.productName} saved for later.`)
                              })
                              .catch((error) => {
                                setCartMessage(error instanceof Error ? error.message : 'Could not save item for later.')
                              })
                          }}
                          aria-label={`Save ${item.productName} for later`}
                        >
                          Save For Later
                        </button>
                      )}
                    </div>

                    <div className="cart-item-pricing">
                      {effectiveMrp && <span className="cart-item-price-old">{formatRupees(effectiveMrp)}</span>}
                      <strong className="cart-item-price-current">{formatRupees(item.unitPricePaise)}</strong>
                      {itemDiscountPercent > 0 && (
                        <span className="cart-item-price-off">({itemDiscountPercent}% OFF)</span>
                      )}
                    </div>

                    <div className="cart-quantity-area">
                      <div className={`cart-quantity-wrap${quantityBurstToken ? ' is-bursting' : ''}`}>
                        <button
                          className="cart-qty-btn"
                          type="button"
                          onClick={() => {
                            const next = item.quantity - 1
                            if (next < CART_MIN_QUANTITY) {
                              setCartMessage(`Minimum quantity is ${CART_MIN_QUANTITY}.`)
                              return
                            }
                            setCartMessage('')
                            setQuantityDrafts((current) => ({ ...current, [item.variantId]: String(next) }))
                            updateQuantity(item.variantId, next)
                          }}
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={CART_MIN_QUANTITY}
                          max={CART_MAX_QUANTITY}
                          step={1}
                          value={inputValue}
                          onChange={(event) => {
                            setCartMessage('')
                            const raw = event.target.value
                            setQuantityDrafts((current) => ({ ...current, [item.variantId]: raw }))
                            if (raw.trim() === '') return
                            const parsed = Number(raw)
                            if (
                              !Number.isFinite(parsed) ||
                              !Number.isInteger(parsed) ||
                              parsed < CART_MIN_QUANTITY ||
                              parsed > CART_MAX_QUANTITY
                            ) {
                              return
                            }
                            updateQuantity(item.variantId, parsed)
                            if (parsed > item.quantity) {
                              triggerQuantityBurst(item.variantId)
                            }
                          }}
                          onBlur={() => {
                            const raw = quantityDrafts[item.variantId]
                            if (raw === undefined || raw.trim() === '') {
                              setQuantityDrafts((current) => ({
                                ...current,
                                [item.variantId]: String(item.quantity),
                              }))
                              return
                            }
                            const parsed = Number(raw)
                            if (
                              !Number.isFinite(parsed) ||
                              !Number.isInteger(parsed) ||
                              parsed < CART_MIN_QUANTITY ||
                              parsed > CART_MAX_QUANTITY
                            ) {
                              setQuantityDrafts((current) => ({
                                ...current,
                                [item.variantId]: String(item.quantity),
                              }))
                              return
                            }
                            updateQuantity(item.variantId, parsed)
                            if (parsed > item.quantity) {
                              triggerQuantityBurst(item.variantId)
                            }
                            setQuantityDrafts((current) => ({
                              ...current,
                              [item.variantId]: String(parsed),
                            }))
                          }}
                          aria-label={`Quantity for ${item.productName}`}
                        />
                        <button
                          className={`cart-qty-btn${quantityBurstToken ? ' is-incrementing' : ''}`}
                          type="button"
                          onClick={() => {
                            const next = item.quantity + 1
                            if (next > CART_MAX_QUANTITY) {
                              setCartMessage(`Maximum quantity is ${CART_MAX_QUANTITY}.`)
                              return
                            }
                            setCartMessage('')
                            setQuantityDrafts((current) => ({ ...current, [item.variantId]: String(next) }))
                            updateQuantity(item.variantId, next)
                            triggerQuantityBurst(item.variantId)
                          }}
                        >
                          +
                        </button>
                      </div>

                      {quantityBurstToken && (
                        <div className="cart-qty-burst" key={quantityBurstToken} aria-hidden="true">
                          <span className="cart-qty-burst__ring" />
                          {QUANTITY_BURST_PARTICLES.map((particle, index) => {
                            const style = {
                              '--dx': `${particle.dx}px`,
                              '--dy': `${particle.dy}px`,
                              '--delay': `${particle.delay}ms`,
                              '--size': `${particle.size}px`,
                              '--radius': `${particle.radius}px`,
                              '--hue': String(particle.hue),
                              '--rotate': `${particle.rotate}deg`,
                            } as CSSProperties
                            return <span className="cart-qty-burst__particle" key={index} style={style} />
                          })}
                        </div>
                      )}
                    </div>

                    {invalidDraftVariantIds.has(item.variantId) && (
                      <p className="cart-qty-error">
                        Quantity must be a whole number between {CART_MIN_QUANTITY} and {CART_MAX_QUANTITY}.
                      </p>
                    )}
                  </div>
                </article>
              )
            })}
          </div>

          {recommendedVariants.length > 0 && (
            <div className="cart-reco-section">
              <h3>You may also like</h3>
              <div className="cart-reco-track">
                {recommendedVariants.map(({ product, variant }) => {
                  const recoDiscountPercent =
                    variant.comparePaise && variant.comparePaise > variant.pricePaise
                      ? Math.round(((variant.comparePaise - variant.pricePaise) / variant.comparePaise) * 100)
                      : 0
                  return (
                    <article className="cart-reco-card" key={variant.id}>
                      <div className="cart-reco-card__image">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} />
                        ) : (
                          <div className="cart-item-media__placeholder">No Image</div>
                        )}
                      </div>
                      <p className="cart-reco-card__name">{product.name}</p>
                      <p className="cart-reco-card__variant">{variant.label}</p>
                      <div className="cart-reco-card__price">
                        {variant.comparePaise && variant.comparePaise > variant.pricePaise && (
                          <span>{formatRupees(variant.comparePaise)}</span>
                        )}
                        <strong>{formatRupees(variant.pricePaise)}</strong>
                      </div>
                      <div className="cart-reco-card__actions">
                        {recoDiscountPercent > 0 && <em>{recoDiscountPercent}% off</em>}
                        <button
                          className="button brand"
                          type="button"
                          onClick={() => {
                            setCartMessage('')
                            addItem(
                              {
                                productId: product.id,
                                variantId: variant.id,
                                productName: product.name,
                                variantLabel: variant.label,
                                unitPricePaise: variant.pricePaise,
                              },
                              1,
                            )
                          }}
                        >
                          + Add
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          )}

          {savedForLaterItems.length > 0 && (
            <div className="cart-reco-section">
              <h3>Saved For Later</h3>
              <div className="cart-reco-track">
                {savedForLaterItems.map((saved) => (
                  <article className="cart-reco-card" key={saved.variantId}>
                    <div className="cart-reco-card__image">
                      {saved.product.imageUrl ? (
                        <img src={saved.product.imageUrl} alt={saved.product.name} />
                      ) : (
                        <div className="cart-item-media__placeholder">No Image</div>
                      )}
                    </div>
                    <p className="cart-reco-card__name">{saved.product.name}</p>
                    <p className="cart-reco-card__variant">
                      {saved.variant.label} x {saved.quantity}
                    </p>
                    <div className="cart-reco-card__price">
                      <strong>{formatRupees(saved.variant.pricePaise)}</strong>
                    </div>
                    <div className="cart-reco-card__actions">
                      <button
                        className="button brand"
                        type="button"
                        onClick={() => {
                          addItem(
                            {
                              productId: saved.product.id,
                              variantId: saved.variant.id,
                              productName: saved.product.name,
                              variantLabel: saved.variant.label,
                              unitPricePaise: saved.variant.pricePaise,
                            },
                            saved.quantity,
                          )
                          if (token) {
                            void removeSavedForLater(token, saved.variant.id)
                              .then(async () => {
                                const refreshed = await fetchSavedForLater(token)
                                setSavedForLaterItems(refreshed)
                              })
                              .catch(() => {
                                // Ignore saved item cleanup failure.
                              })
                          }
                        }}
                      >
                        Move To Cart
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {cartMessage && <p className="cart-inline-message">{cartMessage}</p>}
          {!isAuthenticated && <p className="cart-login-hint">Please login to proceed with checkout.</p>}

          <div className="cart-summary-sticky">
            {savedPaise > 0 && <p className="cart-saved-ribbon">{formatRupees(savedPaise)} Saved so far!</p>}
            <div className="cart-summary-panel">
              <div className="cart-summary-head">
                <p className="cart-summary-title">
                  <span className="cart-summary-title__icon" aria-hidden="true">₹</span>
                  <span>Estimated Total</span>
                  <span className="cart-summary-title__chevron" aria-hidden="true">▾</span>
                </p>
                <div className="cart-summary-values">
                  {totalMrpPaise > payableSubtotalPaise && <span>{formatRupees(totalMrpPaise)}</span>}
                  <strong>{formatRupees(payableSubtotalPaise)}</strong>
                  {discountPercent > 0 && <em>({discountPercent}% OFF)</em>}
                </div>
              </div>

              <Link
                to={isAuthenticated ? '/checkout' : '/account/login'}
                state={isAuthenticated ? undefined : { from: '/checkout' }}
                onClick={(event) => {
                  if (!checkoutActionDisabled) return
                  event.preventDefault()
                  setCartMessage(
                    hasInvalidDrafts
                      ? 'Please fix invalid quantity values before checkout.'
                      : 'Cart contains invalid quantities. Please update cart and retry.',
                  )
                }}
                className="cart-checkout-link"
              >
                <button className="button brand cart-checkout-btn" disabled={checkoutActionDisabled}>
                  <span className="cart-checkout-btn__label">
                    {isAuthenticated ? 'Secure Checkout' : 'Login To Continue'}
                  </span>
                  {isAuthenticated && (
                    <span className="cart-checkout-btn__payicons" aria-hidden="true">
                      <span className="cart-pay-logo cart-pay-logo--paytm" title="Paytm">
                        <svg className="cart-paytm-logo" viewBox="0 0 42 24" role="presentation" focusable="false">
                          <text x="21" y="16" textAnchor="middle">
                            <tspan className="cart-paytm-logo__pay">pay</tspan>
                            <tspan className="cart-paytm-logo__tm">tm</tspan>
                          </text>
                        </svg>
                      </span>
                      <span className="cart-pay-logo cart-pay-logo--phonepe" title="PhonePe">
                        <span className="cart-phonepe-logo">{'\u092A\u0947'}</span>
                      </span>
                      <span className="cart-pay-logo cart-pay-logo--gpay" title="Google Pay">
                        <svg className="cart-gpay-logo" viewBox="0 0 36 24" role="presentation" focusable="false">
                          <rect x="6" y="7" width="11" height="10" rx="5" fill="#4285F4" />
                          <rect x="11" y="4" width="11" height="10" rx="5" fill="#34A853" />
                          <rect x="16" y="8" width="11" height="10" rx="5" fill="#FBBC05" />
                          <circle cx="16.5" cy="13" r="2.7" fill="#EA4335" />
                        </svg>
                      </span>
                    </span>
                  )}
                </button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
