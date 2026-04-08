import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '../context/useAuth'
import { useCart } from '../context/useCart'
import {
  fetchProducts,
  fetchTopReviews,
  formatRupees,
  type Product,
  type ReviewSummary,
  type TopReview,
} from '../lib/api'

const bannerImages = [
  'https://picsum.photos/seed/olive-oil-hero-1/1440/810',
  'https://picsum.photos/seed/olive-oil-hero-2/1440/810',
  'https://picsum.photos/seed/olive-oil-hero-3/1440/810',
  'https://picsum.photos/seed/olive-oil-hero-4/1440/810',
  'https://picsum.photos/seed/olive-oil-hero-5/1440/810',
]

const ingredientShowcase = [
  {
    image: 'https://picsum.photos/seed/native-farm-land/900/1200',
    title: 'Lorem ipsum dolor sit amet',
    text: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Donec sed sem id lorem aliquam.',
  },
  {
    image: 'https://picsum.photos/seed/native-seeds-hand/900/1200',
    title: 'Consectetur adipiscing elit',
    text: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer pretium eros vel lorem.',
  },
  {
    image: 'https://picsum.photos/seed/native-oil-bottle/900/1200',
    title: 'Mauris non tempor justo',
    text: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nullam suscipit nibh sit amet.',
  },
  {
    image: 'https://picsum.photos/seed/native-cows-field/900/1200',
    title: 'Nunc facilisis justo vitae',
    text: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Phasellus dapibus mauris in lorem.',
  },
]

const getAvatarFallbackDataUrl = (name: string) => {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  const initials = (words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')
  const safeInitials = (initials || 'U').toUpperCase().slice(0, 2)
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop stop-color='#dbe8ff' offset='0%'/><stop stop-color='#b8cff6' offset='100%'/></linearGradient></defs><rect width='96' height='96' fill='url(#g)'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' font-family='Plus Jakarta Sans, Arial, sans-serif' font-size='34' font-weight='700' fill='#28467f'>${safeInitials}</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const HomePage = () => (
  <HomeContent />
)

const HomeContent = () => {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { addItem } = useCart()
  const [activeImageIndex, setActiveImageIndex] = useState(0)
  const [products, setProducts] = useState<Product[]>([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [topReviews, setTopReviews] = useState<TopReview[]>([])
  const [reviewSummary, setReviewSummary] = useState<ReviewSummary>({ totalReviews: 0, fiveStarReviews: 0 })
  const [reviewsLoading, setReviewsLoading] = useState(true)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveImageIndex((prev) => (prev + 1) % bannerImages.length)
    }, 4500)

    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const run = async () => {
      try {
        const data = await fetchProducts()
        setProducts(data)
      } finally {
        setProductsLoading(false)
      }
    }
    void run()
  }, [])

  useEffect(() => {
    const run = async () => {
      try {
        const data = await fetchTopReviews()
        setTopReviews(data.reviews)
        setReviewSummary(data.summary)
      } finally {
        setReviewsLoading(false)
      }
    }
    void run()
  }, [])

  const fiveStarReviewCount = reviewSummary.fiveStarReviews
  const fiveStarReviewCountLabel = new Intl.NumberFormat('en-IN').format(fiveStarReviewCount)

  return (
    <div className="stack home-page-stack">
      <section className="hero-banner hero-banner--full">
        {bannerImages.map((image, index) => (
          <img
            key={image}
            src={image}
            alt="Premium oil bottles hero banner"
            loading={index === 0 ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={index === 0 ? 'high' : 'auto'}
            className={`hero-banner__image${index === activeImageIndex ? ' is-active' : ''}`}
          />
        ))}
      <div className="hero-banner__overlay" />
      <div className="hero-banner__content">
        <span className="chip">Cold Pressed | Farm Fresh</span>
        <h1>The Only Cooking Oil You Will Need.</h1>
        <p>Lorem ipsum dolor sit amet. Fresh flavour, pure quality, now for your home kitchen.</p>
        <div>
          <Link to="/products">
            <button className="button brand">Shop Now</button>
          </Link>
        </div>
        {!reviewsLoading && fiveStarReviewCount > 0 && (
          <p className="hero-banner__reviews" aria-label={`${fiveStarReviewCountLabel} five-star reviews`}>
            <span className="hero-banner__reviews-count">{fiveStarReviewCountLabel}</span>
            <span className="hero-banner__reviews-stars" aria-hidden="true">
              {'\u2605\u2605\u2605\u2605\u2605'}
            </span>
            <span>5-star reviews</span>
          </p>
        )}
      </div>
    </section>

    <section className="feature-strip">
      <h2 className="feature-strip__title">Why Choose Vaagay?</h2>
      <div className="feature-strip__scroll">
        <article className="feature-strip__item">
          <div className="feature-strip__icon" aria-hidden="true">
            <svg className="feature-strip__icon-svg" viewBox="0 0 24 24" focusable="false">
              <path
                d="M12 3c3 0 6 2.4 6 5.4 0 4.2-6 9.6-6 9.6s-6-5.4-6-9.6C6 5.4 9 3 12 3Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              />
            </svg>
          </div>
          <h3>Native Sourcing</h3>
          <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer posuere erat.</p>
        </article>
        <article className="feature-strip__item">
          <div className="feature-strip__icon" aria-hidden="true">
            <svg className="feature-strip__icon-svg" viewBox="0 0 24 24" focusable="false">
              <path
                d="M8 5h8M8 9h8M8 13h5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="m15 18 2 2 4-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect x="4" y="3" width="16" height="18" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </div>
          <h3>Traditional Processing</h3>
          <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Mauris non tempor justo.</p>
        </article>
        <article className="feature-strip__item">
          <div className="feature-strip__icon" aria-hidden="true">
            <svg className="feature-strip__icon-svg" viewBox="0 0 24 24" focusable="false">
              <path
                d="m4 12 3 3 5-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="m12 16 2 2 6-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </div>
          <h3>Extensive Quality Checks</h3>
          <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nullam in lectus ut arcu.</p>
        </article>
        <article className="feature-strip__item">
          <div className="feature-strip__icon" aria-hidden="true">
            <svg className="feature-strip__icon-svg" viewBox="0 0 24 24" focusable="false">
              <circle cx="8" cy="17" r="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
              <circle cx="17" cy="17" r="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
              <path
                d="M3 7h9l2 4h4v4H5a2 2 0 0 1-2-2V7Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h3>Better Rural Lives</h3>
          <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nunc facilisis justo vitae.</p>
        </article>
      </div>
    </section>

    <section className="home-products-showcase">
      <h2>Loved for Everyday Cooking</h2>
      {productsLoading && <p>Loading products...</p>}
      {!productsLoading && (
        <div className="home-products-showcase__scroll-wrapper">
          <div className="home-products-showcase__grid">
            {products.map((product, index) => {
            const variant = product.variants[0]
            const currentPrice = variant?.pricePaise ?? 0
            const mrp = variant?.comparePaise && variant.comparePaise > currentPrice ? variant.comparePaise : null
            const discount =
              mrp && mrp > 0 ? Math.round(((mrp - currentPrice) / mrp) * 100) : 0
            const canBuy =
              product.stockStatus === 'IN_STOCK' && product.stockQuantity > 0 && !!variant
            const isLowStock = canBuy && product.stockQuantity < 10

            return (
              <article key={product.id} className="home-product-card">
                <div className="home-product-card__image-box">
                  {index === 0 && <span className="home-product-card__badge">New</span>}
                  <img
                    src={product.imageUrl || `https://picsum.photos/seed/home-product-${index + 1}/520/700`}
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                    className="home-product-card__image"
                    onError={(event) => {
                      event.currentTarget.src = `https://picsum.photos/seed/home-fallback-${index + 1}/520/700`
                    }}
                  />
                  <button
                    className="home-product-card__add"
                    type="button"
                    disabled={!canBuy}
                    onClick={() => {
                      if (!isAuthenticated) {
                        navigate('/login')
                        return
                      }
                      if (!variant) return
                      addItem({
                        productId: product.id,
                        productName: product.name,
                        variantId: variant.id,
                        variantLabel: variant.label,
                        unitPricePaise: variant.pricePaise,
                      })
                    }}
                  >
                    <span className="home-product-card__add-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" focusable="false">
                        <path
                          d="M3 5h2l2.1 9.1a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.6L20 8H7.2"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx="10" cy="19" r="1.5" fill="currentColor" />
                        <circle cx="17" cy="19" r="1.5" fill="currentColor" />
                        <path
                          d="M19 3v6M16 6h6"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                    <span className="home-product-card__add-text">Add</span>
                  </button>
                </div>
                <p className="home-product-card__label">{product.shortDescription || 'Cold Pressed'}</p>
                <h3>{product.name}</h3>
                <p className={`home-product-card__stock${isLowStock ? ' is-low' : ''}`}>
                  {!canBuy
                    ? 'Out of Stock'
                    : isLowStock
                      ? `Hurry up! Only ${product.stockQuantity} products left`
                      : `In stock: ${product.stockQuantity} left`}
                </p>
                <div className="home-product-card__pricing">
                  <p className="home-product-card__price">{formatRupees(currentPrice)}</p>
                  <p className={`home-product-card__off${discount > 0 ? '' : ' is-empty'}`}>
                    {discount > 0 ? `${discount}% OFF` : '\u00A0'}
                  </p>
                  <p className={`home-product-card__mrp${mrp ? '' : ' is-empty'}`}>
                    {mrp ? `MRP: ${formatRupees(mrp)} incl. all taxes` : '\u00A0'}
                  </p>
                </div>
              </article>
            )
          })}
          </div>
        </div>
      )}
    </section>

    <section className="ingredient-showcase">
      <div className="ingredient-showcase__inner">
        <h2>Native Ingredients. No Substitutes.</h2>
        <div className="ingredient-showcase__scroll-wrapper">
          <div className="ingredient-showcase__grid">
            {ingredientShowcase.map((item) => (
              <article key={item.image} className="ingredient-showcase__card">
                <img src={item.image} alt={item.title} loading="lazy" decoding="async" />
                <div className="ingredient-showcase__overlay">
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>

    <section className="customer-feedback">
      <div className="customer-feedback__inner">
        <h2>What Do Our Customers Say</h2>
        {reviewsLoading && <p>Loading reviews...</p>}
        {!reviewsLoading && topReviews.length === 0 && (
          <p>No reviews or feedback yet.</p>
        )}
        {!reviewsLoading && topReviews.length > 0 && (
          <div className="customer-feedback__scroll-wrapper">
            <div className="customer-feedback__grid">
              {topReviews.map((review) => {
              const media = review.mediaUrls[0]
              const isVideo = media ? /\.(mp4|mov|webm)(\?|$)/i.test(media) : false
              const stars = '\u2605'.repeat(review.rating) + '\u2606'.repeat(5 - review.rating)
              return (
                <article className="customer-feedback__card" key={review.id}>
                  {media && (
                    <div className="customer-feedback__media">
                      {isVideo ? (
                        <video src={media} controls preload="metadata" />
                      ) : (
                        <img src={media} alt={`${review.user.name} shared review media`} loading="lazy" decoding="async" />
                      )}
                    </div>
                  )}
                  <p className="customer-feedback__text">"{review.comment}"</p>
                  <p className="customer-feedback__product">Product: {review.product.name}</p>
                  <p className="customer-feedback__rating" aria-label={`${review.rating} out of 5 stars`}>
                    {stars}
                  </p>
                  <div className="customer-feedback__customer">
                    <img
                      src={review.user.avatarUrl}
                      alt={`${review.user.name} profile`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="customer-feedback__avatar"
                      onError={(event) => {
                        if (event.currentTarget.dataset.fallbackApplied === 'true') return
                        event.currentTarget.dataset.fallbackApplied = 'true'
                        event.currentTarget.src = getAvatarFallbackDataUrl(review.user.name)
                      }}
                    />
                    <div>
                      <p className="customer-feedback__author">{review.user.name}</p>
                      <p className="customer-feedback__orders">{review.user.orderCount} orders</p>
                    </div>
                  </div>
                </article>
              )
            })}
            </div>
          </div>
        )}
      </div>
    </section>

    <section className="fresh-promo">
      <div className="fresh-promo__media">
        <img
          src="https://picsum.photos/seed/vaagay-cold-press-process/1280/900"
          alt="Traditional cold pressed oil preparation"
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className="fresh-promo__content">
        <h2>Made In-House. Made Fresh.</h2>
        <div className="fresh-promo__badges">
          <span>Non-GMO</span>
          <span>ISO</span>
          <span>GMP</span>
          <span>HACCP</span>
          <span>Lab Tested</span>
        </div>
        <Link to="/products">
          <button className="button fresh-promo__cta">Shop Now</button>
        </Link>
      </div>
    </section>

    </div>
  )
}
