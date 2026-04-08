import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useCallback } from 'react'

import { useAuth } from '../context/useAuth'
import { useCart } from '../context/useCart'
import {
  ApiUnauthorizedError,
  addToWishlist,
  fetchProducts,
  fetchWishlist,
  formatRupees,
  removeFromWishlist,
  subscribeBackInStock,
  type Product,
} from '../lib/api'

type ProductCategoryGroup = {
  key: string
  label: string
  subtitle: string
  eyebrow: string
  thumbnailUrl: string | null
  isNew: boolean
  products: Product[]
}

type CategoryChip = {
  key: string
  targetKey: string
  label: string
  imageUrl: string | null
  isNew: boolean
}

const CATEGORY_META: Record<string, { label: string; subtitle: string; eyebrow: string; isNew?: boolean }> = {
  'groundnut oil': {
    label: 'Groundnut Oil',
    subtitle: 'Best for deep frying, tempering, sauteing',
    eyebrow: 'Cold Pressed',
  },
  'coconut oil': {
    label: 'Coconut Oil',
    subtitle: 'Best for sauteing, baking, and everyday cooking',
    eyebrow: 'Cold Pressed & Virgin Cold Pressed',
  },
  'sesame oil': {
    label: 'Sesame Oil',
    subtitle: 'Best for sauteing, tempering, dressing',
    eyebrow: 'Cold Pressed',
  },
  'mustard oil': {
    label: 'Mustard Oil',
    subtitle: 'Best for marinating, sauteing, frying',
    eyebrow: 'Cold Pressed',
  },
  'olive oil': {
    label: 'Olive Oil',
    subtitle: 'Ideal for dressing, roasting, and light cooking',
    eyebrow: 'Extra Virgin',
    isNew: true,
  },
  'sampler packs': {
    label: 'Sampler Packs',
    subtitle: 'Try, taste, and discover your favourite blends',
    eyebrow: 'Curated Packs',
  },
  accessories: {
    label: 'Accessories',
    subtitle: 'Kitchen essentials for smooth oil dispensing',
    eyebrow: 'Utility',
  },
}

const PRODUCTS_HEADER_OFFSET = 112
const HOVER_VIDEO_URL_PATTERN = /\.(mp4|webm|mov|m4v|ogg)(?:$|[?#])/i

const CATEGORY_ORDER = [
  'groundnut oil',
  'coconut oil',
  'sesame oil',
  'olive oil',
  'mustard oil',
  'sampler packs',
  'accessories',
]

const CATEGORY_STOP_WORDS = new Set([
  'cold',
  'wood',
  'pressed',
  'virgin',
  'pure',
  'organic',
  'extra',
  'kachi',
  'ghani',
  'filtered',
  'unrefined',
  'traditional',
  'natural',
  'oil',
  'oils',
])

const normalizeCategoryValue = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const toTitleCase = (value: string) =>
  value
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')

const extractOilCategory = (source: string) => {
  const normalized = normalizeCategoryValue(source)
  if (!normalized) return null

  const tokens = normalized.split(' ').filter(Boolean)
  if (tokens.includes('sampler')) return 'sampler packs'
  if (tokens.includes('accessories') || tokens.includes('accessory')) return 'accessories'
  if (tokens.includes('groundnut')) return 'groundnut oil'
  if (tokens.includes('coconut')) return 'coconut oil'
  if (tokens.includes('sesame') || tokens.includes('gingelly')) return 'sesame oil'
  if (tokens.includes('mustard')) return 'mustard oil'
  if (tokens.includes('olive')) return 'olive oil'

  for (const token of tokens) {
    if (!CATEGORY_STOP_WORDS.has(token)) return `${token} oil`
  }
  return null
}

const toCategoryKey = (product: Product) =>
  normalizeCategoryValue(
    product.category ??
      extractOilCategory(product.name) ??
      extractOilCategory(product.shortDescription ?? '') ??
      extractOilCategory(product.description) ??
      'other products',
  )

const toCategoryMeta = (categoryKey: string) => {
  const known = CATEGORY_META[categoryKey]
  if (known) return known
  return {
    label: toTitleCase(categoryKey),
    subtitle: 'Premium cold-pressed essentials for your kitchen.',
    eyebrow: 'Special Collection',
    isNew: false,
  }
}

const toChipLabel = (categoryKey: string) => {
  switch (categoryKey) {
    case 'groundnut oil':
      return 'Groundnut'
    case 'coconut oil':
      return 'Coconut'
    case 'sesame oil':
      return 'Sesame'
    case 'mustard oil':
      return 'Mustard'
    case 'olive oil':
      return 'Olive'
    case 'sampler packs':
      return 'Samplers'
    case 'accessories':
      return 'Accessories'
    default:
      return toTitleCase(categoryKey.replace(/\soil$/g, ''))
  }
}

const isHoverVideoUrl = (url: string) => {
  try {
    const normalized = new URL(url, 'http://localhost').pathname.toLowerCase()
    return HOVER_VIDEO_URL_PATTERN.test(normalized)
  } catch {
    return HOVER_VIDEO_URL_PATTERN.test(url.toLowerCase())
  }
}

export const ProductsPage = () => {
  const navigate = useNavigate()
  const { isAuthenticated, token, user, clearSession } = useAuth()
  const { addItem } = useCart()
  const [searchParams, setSearchParams] = useSearchParams()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState(searchParams.get('q') ?? '')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'rating_desc'>('newest')
  const [priceMin, setPriceMin] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false)
  const [actionMessage, setActionMessage] = useState('')
  const [wishlistVariantIds, setWishlistVariantIds] = useState<Set<string>>(() => new Set())
  const [wishlistBusyVariantIds, setWishlistBusyVariantIds] = useState<Set<string>>(() => new Set())
  const [hoverImageIndexByProductId, setHoverImageIndexByProductId] = useState<Record<string, number>>({})
  const [activeCategoryChipKey, setActiveCategoryChipKey] = useState<string>('')
  const hoverIntervalsRef = useRef<Record<string, number>>({})
  const failedHoverMediaByProductIdRef = useRef<Record<string, Set<string>>>({})
  const categorySectionRefs = useRef<Record<string, HTMLElement | null>>({})
  const resetSessionAndNavigate = useCallback((message: string) => {
    clearSession()
    setWishlistVariantIds(new Set())
    setWishlistBusyVariantIds(new Set())
    setActionMessage(message)
    navigate('/login')
  }, [clearSession, navigate])

  useEffect(() => {
    const run = async () => {
      try {
        const response = await fetchProducts()
        setProducts(response)
      } catch {
        setError('Could not load products right now.')
      } finally {
        setLoading(false)
      }
    }

    void run()
  }, [])

  useEffect(() => {
    setSearchInput(searchParams.get('q') ?? '')
  }, [searchParams])

  useEffect(() => {
    if (!token || !isAuthenticated) {
      setWishlistVariantIds(new Set())
      setWishlistBusyVariantIds(new Set())
      return
    }

    let active = true
    const run = async () => {
      try {
        const items = await fetchWishlist(token)
        if (!active) return
        setWishlistVariantIds(new Set(items.map((item) => item.variantId)))
      } catch (error) {
        if (!active) return
        if (error instanceof ApiUnauthorizedError) {
          resetSessionAndNavigate(error.message)
          return
        }
        setActionMessage('Could not sync wishlist right now.')
      }
    }

    void run()
    return () => {
      active = false
    }
  }, [isAuthenticated, resetSessionAndNavigate, token])

  useEffect(
    () => () => {
      for (const timerId of Object.values(hoverIntervalsRef.current)) {
        window.clearInterval(timerId)
      }
      hoverIntervalsRef.current = {}
    },
    [],
  )

  const clearHoverTimer = (productId: string) => {
    const existing = hoverIntervalsRef.current[productId]
    if (existing) {
      window.clearInterval(existing)
      delete hoverIntervalsRef.current[productId]
    }
  }

  const getNextHoverMediaIndex = (productId: string, gallery: string[], currentIndex: number) => {
    if (gallery.length <= 1) return 0
    const failedMedia = failedHoverMediaByProductIdRef.current[productId]
    for (let step = 1; step <= gallery.length - 1; step += 1) {
      const candidate = ((currentIndex - 1 + step) % (gallery.length - 1)) + 1
      const candidateUrl = gallery[candidate]
      if (!failedMedia?.has(candidateUrl)) {
        return candidate
      }
    }
    return 0
  }

  const markHoverMediaAsFailed = (productId: string, mediaUrl: string) => {
    if (!mediaUrl) return
    if (!failedHoverMediaByProductIdRef.current[productId]) {
      failedHoverMediaByProductIdRef.current[productId] = new Set()
    }
    failedHoverMediaByProductIdRef.current[productId].add(mediaUrl)
  }

  const handleHoverMediaError = (productId: string, gallery: string[], failedUrl: string) => {
    markHoverMediaAsFailed(productId, failedUrl)
    setHoverImageIndexByProductId((current) => {
      const activeIndex = current[productId] ?? 1
      const nextIndex = getNextHoverMediaIndex(productId, gallery, activeIndex)
      if (nextIndex === 0) {
        clearHoverTimer(productId)
      }
      return { ...current, [productId]: nextIndex }
    })
  }

  const startHoverCycle = (productId: string, gallery: string[]) => {
    clearHoverTimer(productId)
    if (gallery.length <= 1) return
    const failedMedia = failedHoverMediaByProductIdRef.current[productId]
    const initialHoverIndex = gallery.findIndex((mediaUrl, index) => index > 0 && !failedMedia?.has(mediaUrl))
    if (initialHoverIndex <= 0) {
      setHoverImageIndexByProductId((current) => ({ ...current, [productId]: 0 }))
      return
    }
    setHoverImageIndexByProductId((current) => ({ ...current, [productId]: initialHoverIndex }))
    if (gallery.length <= 2) return
    hoverIntervalsRef.current[productId] = window.setInterval(() => {
      setHoverImageIndexByProductId((current) => {
        const activeIndex = current[productId] ?? initialHoverIndex
        const nextIndex = getNextHoverMediaIndex(productId, gallery, activeIndex)
        if (nextIndex === 0) {
          clearHoverTimer(productId)
          return { ...current, [productId]: 0 }
        }
        return { ...current, [productId]: nextIndex }
      })
    }, 1100)
  }

  const stopHoverCycle = (productId: string) => {
    clearHoverTimer(productId)
    setHoverImageIndexByProductId((current) => ({ ...current, [productId]: 0 }))
  }

  const normalizedQuery = (searchParams.get('q') ?? '').trim().toLowerCase()
  const minPricePaise = Number(priceMin) > 0 ? Math.round(Number(priceMin) * 100) : null
  const maxPricePaise = Number(priceMax) > 0 ? Math.round(Number(priceMax) * 100) : null

  const filteredProducts = useMemo(() => {
    const base = !normalizedQuery
      ? [...products]
      : products.filter((product) => {
          const combined = [
            product.name,
            product.category ?? '',
            product.shortDescription ?? '',
            product.description,
            ...product.variants.map((variant) => variant.label),
          ]
            .join(' ')
            .toLowerCase()
          return combined.includes(normalizedQuery)
        })

    const stockFiltered = inStockOnly
      ? base.filter((product) => product.stockStatus === 'IN_STOCK' && product.stockQuantity > 0)
      : base

    const priceFiltered =
      minPricePaise === null && maxPricePaise === null
        ? stockFiltered
        : stockFiltered.filter((product) => {
            const unitPrice = product.variants[0]?.pricePaise
            if (typeof unitPrice !== 'number') return false
            const aboveMin = minPricePaise === null || unitPrice >= minPricePaise
            const belowMax = maxPricePaise === null || unitPrice <= maxPricePaise
            return aboveMin && belowMax
          })

    if (sortBy === 'price_asc') {
      priceFiltered.sort(
        (a, b) =>
          (a.variants[0]?.pricePaise ?? Number.MAX_SAFE_INTEGER) -
          (b.variants[0]?.pricePaise ?? Number.MAX_SAFE_INTEGER),
      )
    } else if (sortBy === 'price_desc') {
      priceFiltered.sort((a, b) => (b.variants[0]?.pricePaise ?? 0) - (a.variants[0]?.pricePaise ?? 0))
    } else if (sortBy === 'rating_desc') {
      priceFiltered.sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0))
    }

    return priceFiltered
  }, [inStockOnly, maxPricePaise, minPricePaise, normalizedQuery, products, sortBy])

  const categoryGroups = useMemo<ProductCategoryGroup[]>(() => {
    const map = new Map<string, Product[]>()
    for (const product of filteredProducts) {
      const categoryKey = toCategoryKey(product)
      if (!map.has(categoryKey)) {
        map.set(categoryKey, [])
      }
      map.get(categoryKey)?.push(product)
    }

    const sortedCategoryKeys = Array.from(map.keys()).sort((a, b) => {
      const aIndex = CATEGORY_ORDER.indexOf(a)
      const bIndex = CATEGORY_ORDER.indexOf(b)
      const aKnown = aIndex >= 0
      const bKnown = bIndex >= 0
      if (aKnown && bKnown) return aIndex - bIndex
      if (aKnown) return -1
      if (bKnown) return 1
      return a.localeCompare(b)
    })

    return sortedCategoryKeys.map((key) => {
      const meta = toCategoryMeta(key)
      const groupProducts = map.get(key) ?? []
      const thumbnailUrl = groupProducts.find((product) => !!product.imageUrl)?.imageUrl ?? null
      return {
        key,
        label: meta.label,
        subtitle: meta.subtitle,
        eyebrow: meta.eyebrow,
        thumbnailUrl,
        isNew: Boolean(meta.isNew),
        products: groupProducts,
      }
    })
  }, [filteredProducts])

  const categoryChips = useMemo<CategoryChip[]>(() => {
    const chips: CategoryChip[] = categoryGroups.map((group) => ({
      key: group.key,
      targetKey: group.key,
      label: toChipLabel(group.key),
      imageUrl: group.thumbnailUrl,
      isNew: group.isNew,
    }))

    const coconutGroup = categoryGroups.find((group) => group.key === 'coconut oil')
    if (coconutGroup) {
      const virginCoconutProduct = coconutGroup.products.find((product) =>
        /virgin coconut/i.test(product.name),
      )
      if (virginCoconutProduct) {
        const coconutIndex = chips.findIndex((chip) => chip.key === 'coconut oil')
        const virginChip: CategoryChip = {
          key: 'virgin-coconut',
          targetKey: 'coconut oil',
          label: 'Virgin\nCoconut',
          imageUrl: virginCoconutProduct.imageUrl ?? coconutGroup.thumbnailUrl,
          isNew: false,
        }
        if (coconutIndex >= 0) {
          chips.splice(coconutIndex + 1, 0, virginChip)
        } else {
          chips.push(virginChip)
        }
      }
    }

    return chips
  }, [categoryGroups])

  useEffect(() => {
    if (categoryChips.length === 0) {
      setActiveCategoryChipKey('')
      return
    }
    if (!categoryChips.some((chip) => chip.key === activeCategoryChipKey)) {
      setActiveCategoryChipKey(categoryChips[0].key)
    }
  }, [activeCategoryChipKey, categoryChips])

  const hasProducts = filteredProducts.length > 0
  const placeholderImages = [
    'https://picsum.photos/seed/catalog-a/980/700',
    'https://picsum.photos/seed/catalog-b/980/700',
    'https://picsum.photos/seed/catalog-c/980/700',
    'https://picsum.photos/seed/catalog-d/980/700',
    'https://picsum.photos/seed/catalog-e/980/700',
  ]

  const applySearch = () => {
    const query = searchInput.trim()
    if (!query) {
      setSearchParams({})
      return
    }
    setSearchParams({ q: query })
  }

  const scrollToCategorySection = (targetKey: string) => {
    const sectionElement = categorySectionRefs.current[targetKey]
    if (!sectionElement) return
    const top = sectionElement.getBoundingClientRect().top + window.scrollY - PRODUCTS_HEADER_OFFSET
    window.scrollTo({ top, behavior: 'smooth' })
  }

  return (
    <section className="section stack products-page">
      <h1 className="page-title">Products</h1>
      <p className="products-page__intro">
        Shop by category. Hover over each product image to preview alternate visuals, just like a premium catalog.
      </p>

      {!loading && !error && categoryChips.length > 0 && (
        <div className="products-oil-strip" role="tablist" aria-label="Jump to category sections">
          {categoryChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              role="tab"
              aria-selected={activeCategoryChipKey === chip.key}
              className={`products-oil-chip${activeCategoryChipKey === chip.key ? ' is-active' : ''}`}
              onClick={() => {
                setActiveCategoryChipKey(chip.key)
                scrollToCategorySection(chip.targetKey)
              }}
            >
              {chip.isNew && <span className="products-oil-chip__new">NEW</span>}
              <span className="products-oil-chip__thumb">
                {chip.imageUrl ? (
                  <img src={chip.imageUrl} alt={`${chip.label.replace('\n', ' ')} category`} loading="lazy" decoding="async" />
                ) : (
                  <span className="products-oil-chip__fallback">
                    {chip.label.replace('\n', ' ').slice(0, 2).toUpperCase()}
                  </span>
                )}
              </span>
              <span className="products-oil-chip__label">
                {chip.label.split('\n').map((line) => (
                  <span key={`${chip.key}-${line}`} className="products-oil-chip__line">
                    {line}
                  </span>
                ))}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="products-toolbar">
        <div className="products-searchbox">
          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by product name, category, or variant"
            aria-label="Search products in catalog"
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                applySearch()
              }
            }}
          />
          <button className="products-icon-btn products-icon-btn--search" type="button" onClick={applySearch} aria-label="Apply search">
            <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
              <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="m16.5 16.5 4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <button
          className={`products-icon-btn products-icon-btn--filter${isFilterPanelOpen ? ' is-active' : ''}`}
          type="button"
          onClick={() => setIsFilterPanelOpen((open) => !open)}
          aria-label="Toggle filters"
          aria-expanded={isFilterPanelOpen}
        >
          <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
            <path
              d="M4 6h16M7 12h10M10 18h4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {isFilterPanelOpen && (
          <div className="products-filter-panel">
            <button
              type="button"
              className={`products-filter-chip${inStockOnly ? ' is-active' : ''}`}
              onClick={() => setInStockOnly((value) => !value)}
              aria-pressed={inStockOnly}
            >
              <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
                <path
                  d="M7 12.5 10.5 16 17 9.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" strokeWidth="1.7" />
              </svg>
              <span>In Stock</span>
            </button>

            <label className="products-filter-select">
              <span aria-hidden="true">↕</span>
              <select
                value={sortBy}
                onChange={(event) =>
                  setSortBy(event.target.value as 'newest' | 'price_asc' | 'price_desc' | 'rating_desc')
                }
                aria-label="Sort products"
              >
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Lowest to Highest</option>
                <option value="price_desc">Price: Highest to Lowest</option>
                <option value="rating_desc">Top Rated</option>
              </select>
            </label>

            <div className="products-price-filter">
              <span aria-hidden="true">₹</span>
              <input
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={priceMin}
                onChange={(event) => setPriceMin(event.target.value)}
                placeholder="Min"
                aria-label="Minimum price in rupees"
              />
              <span className="products-price-filter__divider" aria-hidden="true">
                -
              </span>
              <input
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={priceMax}
                onChange={(event) => setPriceMax(event.target.value)}
                placeholder="Max"
                aria-label="Maximum price in rupees"
              />
            </div>
          </div>
        )}
      </div>
      {actionMessage && <p>{actionMessage}</p>}

      {loading && (
        <div className="card-grid products-grid">
          {Array.from({ length: 6 }).map((_, index) => (
            <article className="card product-card" key={`product-skeleton-${index}`}>
              <div className="skeleton skeleton-image" />
              <div className="skeleton skeleton-line short" />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line" />
              <div className="skeleton skeleton-line medium" />
            </article>
          ))}
        </div>
      )}
      {error && <div className="card">{error}</div>}
      {!loading && !error && !hasProducts && (
        <div className="card">
          {normalizedQuery ? `No products found for "${searchParams.get('q')}".` : 'No products available yet.'}
        </div>
      )}

      {!loading &&
        !error &&
        hasProducts &&
        categoryGroups.map((group) => (
          <section
            className="products-category-section"
            key={group.key}
            ref={(element) => {
              categorySectionRefs.current[group.key] = element
            }}
          >
            <header className="products-category-banner">
              <p className="products-category-banner__eyebrow">{group.eyebrow}</p>
              <h2>{group.label}</h2>
              <p>{group.subtitle}</p>
            </header>

            <div className="products-catalog-grid">
              {group.products.map((product, index) => {
                const primaryVariant = product.variants[0]
                const discountPrice = primaryVariant?.pricePaise ?? 0
                const actualPrice =
                  primaryVariant?.comparePaise && primaryVariant.comparePaise > discountPrice
                    ? primaryVariant.comparePaise
                    : null
                const discountPercent =
                  actualPrice && actualPrice > 0
                    ? Math.round(((actualPrice - discountPrice) / actualPrice) * 100)
                    : 0
                const isOutOfStock = product.stockStatus !== 'IN_STOCK' || product.stockQuantity <= 0
                const imageFallback = placeholderImages[index % placeholderImages.length]
                const gallery = Array.from(
                  new Set([product.imageUrl || imageFallback, ...(product.hoverImageUrls ?? []).filter(Boolean)]),
                )
                const activeImageIndex = hoverImageIndexByProductId[product.id] ?? 0
                const activeMedia = gallery[Math.min(activeImageIndex, gallery.length - 1)] ?? imageFallback
                const activeMediaIsVideo = isHoverVideoUrl(activeMedia)
                const reviewCount = Math.max(product.reviewCount ?? 0, 0)
                const rating =
                  typeof product.averageRating === 'number' && product.averageRating > 0
                    ? product.averageRating
                    : 4.7
                const reviewCountLabel = new Intl.NumberFormat('en-IN').format(reviewCount)
                const quantityMl = primaryVariant?.quantityMl
                const perLitrePrice =
                  quantityMl && quantityMl > 0 ? Math.round((discountPrice * 10) / quantityMl) : null
                const isWishlisted = primaryVariant ? wishlistVariantIds.has(primaryVariant.id) : false
                const isWishlistBusy = primaryVariant ? wishlistBusyVariantIds.has(primaryVariant.id) : false

                return (
                  <article key={product.id} className="products-catalog-card">
                    <div
                      className={`products-catalog-card__media relative overflow-hidden rounded-3xl bg-zinc-100 aspect-[4/5]${gallery.length > 1 ? ' is-hover-ready' : ''}`}
                      onMouseEnter={() => startHoverCycle(product.id, gallery)}
                      onMouseLeave={() => stopHoverCycle(product.id)}
                      onFocus={() => startHoverCycle(product.id, gallery)}
                      onBlur={() => stopHoverCycle(product.id)}
                      tabIndex={0}
                    >
                      {isOutOfStock && <span className="products-catalog-card__stock-badge">Out of Stock</span>}
                      {activeMediaIsVideo ? (
                        <video
                          key={activeMedia}
                          src={activeMedia}
                          muted
                          loop
                          playsInline
                          autoPlay
                          preload="metadata"
                          className="h-full w-full object-cover"
                          poster={product.imageUrl ?? imageFallback}
                          onCanPlay={(event) => {
                            void event.currentTarget.play().catch(() => {})
                          }}
                          onError={() => {
                            handleHoverMediaError(product.id, gallery, activeMedia)
                          }}
                        />
                      ) : (
                        <img
                          src={activeMedia}
                          alt={product.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                          onError={(event) => {
                            handleHoverMediaError(product.id, gallery, activeMedia)
                            event.currentTarget.src = imageFallback
                          }}
                        />
                      )}
                      <button
                        className="products-catalog-card__add-btn"
                        type="button"
                        aria-label={`Add ${product.name} to cart`}
                        disabled={isOutOfStock || product.variants.length === 0}
                        onClick={() => {
                          if (!isAuthenticated) {
                            navigate('/login')
                            return
                          }
                          if (!primaryVariant) return
                          addItem({
                            productId: product.id,
                            productName: product.name,
                            variantId: primaryVariant.id,
                            variantLabel: primaryVariant.label,
                            unitPricePaise: primaryVariant.pricePaise,
                          })
                        }}
                      >
                        <span className="products-catalog-card__add-icon" aria-hidden="true">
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
                      </button>
                    </div>
                    <h3>{product.name}</h3>
                    <p className="products-catalog-card__desc">
                      {(product.shortDescription ?? '').trim() || product.description}
                    </p>
                    <p className="products-catalog-card__rating">
                      <span aria-hidden="true">{'\u2605'}</span>
                      {rating.toFixed(1)} | {reviewCountLabel} reviews
                    </p>
                    <p className="products-catalog-card__price">
                      <strong>{primaryVariant ? formatRupees(discountPrice) : 'Price unavailable'}</strong>
                    </p>
                    <p className={`products-catalog-card__off${discountPercent > 0 ? '' : ' is-empty'}`}>
                      {discountPercent > 0 ? `${discountPercent}% OFF` : '\u00A0'}
                    </p>
                    {actualPrice ? (
                      <p className="products-catalog-card__mrp">
                        MRP: <span>{formatRupees(actualPrice)}</span> Incl. of all taxes
                      </p>
                    ) : (
                      <p className="products-catalog-card__mrp">Incl. of all taxes</p>
                    )}
                    {perLitrePrice && (
                      <p className="products-catalog-card__multipack">
                        Lowest prices at Rs. {new Intl.NumberFormat('en-IN').format(perLitrePrice)} per Ltr on Multipacks
                      </p>
                    )}
                    <div className="admin-inline-actions">
                      {primaryVariant && (
                        <button
                          className={`products-catalog-card__wishlist-btn${isWishlisted ? ' is-active' : ''}${isWishlistBusy ? ' is-loading' : ''}`}
                          type="button"
                          aria-label={
                            isAuthenticated
                              ? `${isWishlisted ? 'Remove' : 'Add'} ${product.name} ${isWishlisted ? 'from' : 'to'} wishlist`
                              : `Login to add ${product.name} to wishlist`
                          }
                          title={
                            isAuthenticated
                              ? isWishlisted
                                ? 'Remove from wishlist'
                                : 'Add to wishlist'
                              : 'Login to add to wishlist'
                          }
                          disabled={isWishlistBusy}
                          onClick={() => {
                            if (!isAuthenticated || !token) {
                              setActionMessage('Please login to use wishlist.')
                              navigate('/login')
                              return
                            }

                            setWishlistBusyVariantIds((current) => {
                              const next = new Set(current)
                              next.add(primaryVariant.id)
                              return next
                            })

                            const run = async () => {
                              if (isWishlisted) {
                                await removeFromWishlist(token, primaryVariant.id)
                                setWishlistVariantIds((current) => {
                                  const next = new Set(current)
                                  next.delete(primaryVariant.id)
                                  return next
                                })
                                setActionMessage(`${product.name} removed from wishlist.`)
                                return
                              }

                              await addToWishlist(token, primaryVariant.id)
                              setWishlistVariantIds((current) => {
                                const next = new Set(current)
                                next.add(primaryVariant.id)
                                return next
                              })
                              setActionMessage(`${product.name} added to wishlist.`)
                            }

                            void run()
                              .catch((wishlistError) => {
                                if (wishlistError instanceof ApiUnauthorizedError) {
                                  resetSessionAndNavigate(wishlistError.message)
                                  return
                                }
                                setActionMessage(
                                  wishlistError instanceof Error
                                    ? wishlistError.message
                                    : 'Could not update wishlist.',
                                )
                              })
                              .finally(() => {
                                setWishlistBusyVariantIds((current) => {
                                  const next = new Set(current)
                                  next.delete(primaryVariant.id)
                                  return next
                                })
                              })
                          }}
                        >
                          <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
                            <path
                              d="M12.1 21.35 11 20.36C5.14 15.24 2 12.39 2 8.99 2 6.2 4.2 4 6.99 4c1.57 0 3.08.73 4.01 1.86A5.19 5.19 0 0 1 15.01 4C17.8 4 20 6.2 20 8.99c0 3.4-3.14 6.25-8.9 11.36l-1 .99Z"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </button>
                      )}
                      {isOutOfStock && (
                        <button
                          className="button"
                          type="button"
                          onClick={() => {
                            const email =
                              user?.email ?? window.prompt('Enter your email for stock alerts:') ?? ''
                            if (!email) return
                            void subscribeBackInStock(product.id, email)
                              .then((successMessage) => setActionMessage(successMessage))
                              .catch((subscribeError) =>
                                setActionMessage(
                                  subscribeError instanceof Error
                                    ? subscribeError.message
                                    : 'Could not subscribe for stock alerts.',
                                ),
                              )
                          }}
                        >
                          Notify Me
                        </button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        ))}
    </section>
  )
}

