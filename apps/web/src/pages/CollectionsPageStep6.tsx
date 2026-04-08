import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Search, SlidersHorizontal } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'

import { ProductFilters } from '../components/product/ProductFilters'
import { ProductGrid } from '../components/product/ProductGrid'
import { ProductSort } from '../components/product/ProductSort'
import { getFallbackProducts, loadCatalogProducts } from '../lib/catalog-service'
import type { CatalogCategory, CatalogProduct } from '../types/catalog'
import {
  filterAndSortProducts,
  type ProductFilterState,
  type SortOption,
} from '../utils/filterProducts'
import { slugify } from '../utils/slugify'

const PRODUCTS_PER_PAGE = 12

const TAG_COLLECTIONS: Record<
  string,
  { tag: CatalogProduct['tags'][number]; label: string }
> = {
  'best-selling': { tag: 'best-selling', label: 'Best Selling' },
  'vaagy-special': { tag: 'vaagy-special', label: 'Vaagy Special' },
  'special-combo': { tag: 'combo', label: 'Special Combo Offers' },
}

const toDefaultState = (baseCategorySlug: string | null): ProductFilterState => ({
  query: '',
  selectedCategorySlugs: baseCategorySlug ? [baseCategorySlug] : [],
  minPrice: 0,
  maxPrice: 2000,
  selectedRatings: [],
  sortBy: 'featured',
})

const buildCategoryIndex = (products: CatalogProduct[]) => {
  const counts = new Map<string, number>()
  const names = new Map<string, string>()
  const images = new Map<string, string>()

  for (const product of products) {
    const categoryName = product.category || 'Organic Essentials'
    const slug = slugify(categoryName)
    counts.set(slug, (counts.get(slug) ?? 0) + 1)
    if (!names.has(slug)) names.set(slug, categoryName)
    if (!images.has(slug) && product.images[0]) images.set(slug, product.images[0])
  }

  const categoryMap = new Map<string, CatalogCategory>()

  for (const [slug, productCount] of counts.entries()) {
    categoryMap.set(slug, {
      id: `cat-${slug}`,
      slug,
      name: names.get(slug) ?? slug,
      description: 'Fresh organic products in this collection.',
      image: images.get(slug) ?? '',
      productCount,
    })
  }

  return Array.from(categoryMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

export const CollectionsPageStep6 = () => {
  const { category } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeQuery = searchParams.get('q')?.trim() ?? ''

  const [products, setProducts] = useState<CatalogProduct[]>(getFallbackProducts())
  const [loading, setLoading] = useState(true)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [searchInput, setSearchInput] = useState(activeQuery)
  const [spotlightIndex, setSpotlightIndex] = useState(0)

  const categories = useMemo(() => buildCategoryIndex(products), [products])

  const activeTagCollection = useMemo(() => {
    if (!category) return null
    return TAG_COLLECTIONS[category.trim().toLowerCase()] ?? null
  }, [category])

  const baseCategorySlug = useMemo(() => {
    if (!category || activeTagCollection) return null
    const normalized = category.trim().toLowerCase()
    const direct = categories.find((item) => item.slug === normalized)
    if (direct) return direct.slug
    const byName = categories.find((item) => slugify(item.name) === normalized)
    return byName?.slug ?? null
  }, [activeTagCollection, categories, category])

  const baseCategory = useMemo(
    () => (baseCategorySlug ? categories.find((item) => item.slug === baseCategorySlug) ?? null : null),
    [baseCategorySlug, categories],
  )

  const [filterState, setFilterState] = useState<ProductFilterState>(
    toDefaultState(baseCategorySlug),
  )
  const [visibleCount, setVisibleCount] = useState(PRODUCTS_PER_PAGE)

  useEffect(() => {
    let active = true
    const run = async () => {
      setLoading(true)
      const response = await loadCatalogProducts()
      if (!active) return
      setProducts(response.products)
      setLoading(false)
    }
    void run()
    return () => {
      active = false
    }
  }, [])

  const selectedCategorySlugs = useMemo(
    () => (baseCategorySlug ? [baseCategorySlug] : filterState.selectedCategorySlugs),
    [baseCategorySlug, filterState.selectedCategorySlugs],
  )

  const activeFilterState = useMemo(
    () => ({
      ...filterState,
      query: activeQuery,
      selectedCategorySlugs,
    }),
    [activeQuery, filterState, selectedCategorySlugs],
  )

  const filteredProducts = useMemo(() => {
    const sorted = filterAndSortProducts(products, activeFilterState)
    if (!activeTagCollection) return sorted
    return sorted.filter((product) => product.tags.includes(activeTagCollection.tag))
  }, [activeFilterState, activeTagCollection, products])

  const displayedProducts = filteredProducts.slice(0, visibleCount)
  const hasMoreProducts = visibleCount < filteredProducts.length
  const spotlightProducts = useMemo(() => filteredProducts.slice(0, 5), [filteredProducts])
  const normalizedSpotlightIndex =
    spotlightProducts.length > 0 ? spotlightIndex % spotlightProducts.length : 0
  const activeSpotlight = spotlightProducts[normalizedSpotlightIndex] ?? null

  useEffect(() => {
    if (spotlightProducts.length <= 1) return
    const timer = window.setInterval(() => {
      setSpotlightIndex((current) => (current + 1) % spotlightProducts.length)
    }, 4200)
    return () => window.clearInterval(timer)
  }, [spotlightProducts.length])

  const breadcrumbItems = [
    { to: '/', label: 'Home' },
    { to: '/collections', label: 'Collections' },
    ...(baseCategory ? [{ to: `/collections/${baseCategory.slug}`, label: baseCategory.name }] : []),
    ...(activeTagCollection && category
      ? [{ to: `/collections/${category}`, label: activeTagCollection.label }]
      : []),
  ]

  const pageTitle = activeTagCollection
    ? activeTagCollection.label
    : baseCategory
      ? `${baseCategory.name} Collection`
      : 'All Categories / Collections'

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const next = searchInput.trim()
    const params = new URLSearchParams(searchParams)
    if (next) params.set('q', next)
    else params.delete('q')
    setSearchParams(params)
    setVisibleCount(PRODUCTS_PER_PAGE)
  }

  const toggleCategory = (slug: string) => {
    if (slug === baseCategorySlug || baseCategorySlug || activeTagCollection) return
    setFilterState((state) => {
      const set = new Set(state.selectedCategorySlugs)
      if (set.has(slug)) set.delete(slug)
      else set.add(slug)
      return { ...state, selectedCategorySlugs: Array.from(set), query: activeQuery }
    })
    setVisibleCount(PRODUCTS_PER_PAGE)
  }

  const toggleRating = (rating: number) => {
    setFilterState((state) => {
      const exists = state.selectedRatings.includes(rating)
      return {
        ...state,
        selectedRatings: exists
          ? state.selectedRatings.filter((item) => item !== rating)
          : [...state.selectedRatings, rating],
      }
    })
    setVisibleCount(PRODUCTS_PER_PAGE)
  }

  const handleMinPriceChange = (value: number) => {
    setFilterState((state) => ({
      ...state,
      minPrice: Math.min(value, state.maxPrice),
    }))
    setVisibleCount(PRODUCTS_PER_PAGE)
  }

  const handleMaxPriceChange = (value: number) => {
    setFilterState((state) => ({
      ...state,
      maxPrice: Math.max(value, state.minPrice),
    }))
    setVisibleCount(PRODUCTS_PER_PAGE)
  }

  const clearAllFilters = () => {
    setFilterState((state) => ({
      ...toDefaultState(baseCategorySlug),
      query: activeQuery,
      sortBy: state.sortBy,
    }))
    setVisibleCount(PRODUCTS_PER_PAGE)
  }

  const handleSortChange = (sortBy: SortOption) => {
    setFilterState((state) => ({ ...state, sortBy }))
    setVisibleCount(PRODUCTS_PER_PAGE)
  }

  return (
    <section className="space-y-6">
      <nav className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
        {breadcrumbItems.map((item, index) => (
          <span key={item.to} className="inline-flex items-center gap-2">
            {index > 0 && <span>/</span>}
            {index === breadcrumbItems.length - 1 ? (
              <span className="font-semibold text-zinc-700">{item.label}</span>
            ) : (
              <Link to={item.to} className="hover:text-brand-600">
                {item.label}
              </Link>
            )}
          </span>
        ))}
      </nav>

      <header className="rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm sm:p-5">
        <h1 className="text-2xl font-semibold text-zinc-900 sm:text-3xl">{pageTitle}</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Explore clean, farm-fresh essentials with smart filters and sorting.
        </p>
      </header>

      {activeSpotlight && (
        <section className="relative overflow-hidden rounded-2xl border border-brand-300/40 bg-white shadow-sm">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSpotlight.id}
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.01 }}
              transition={{ duration: 0.42, ease: 'easeOut' }}
              className="grid gap-3 p-4 sm:grid-cols-[140px_minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:p-5"
            >
              <div className="overflow-hidden rounded-xl border border-brand-300/40 bg-brand-300/10">
                <img
                  src={activeSpotlight.images[0] ?? 'https://picsum.photos/seed/collection-spotlight/900/900'}
                  alt={activeSpotlight.name}
                  className="h-28 w-full object-contain p-2 sm:h-24"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-600">
                  Collection Spotlight
                </p>
                <h2 className="line-clamp-1 text-lg font-semibold text-zinc-900">{activeSpotlight.name}</h2>
                <p className="line-clamp-1 text-sm text-zinc-600">
                  {activeSpotlight.shortDescription || activeSpotlight.description}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {spotlightProducts.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSpotlightIndex((current) =>
                        current === 0 ? spotlightProducts.length - 1 : current - 1,
                      )
                    }
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-brand-300/45 text-zinc-700 hover:border-brand-600 hover:text-brand-700"
                    aria-label="Previous spotlight"
                  >
                    {'\u2190'}
                  </button>
                )}
                <Link
                  to={`/products/${activeSpotlight.slug}`}
                  className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-500"
                >
                  Shop Now
                </Link>
                {spotlightProducts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSpotlightIndex((current) => (current + 1) % spotlightProducts.length)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-brand-300/45 text-zinc-700 hover:border-brand-600 hover:text-brand-700"
                    aria-label="Next spotlight"
                  >
                    {'\u2192'}
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
          {spotlightProducts.length > 1 && (
            <div className="flex items-center justify-center gap-2 border-t border-brand-300/25 px-4 py-2">
              {spotlightProducts.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSpotlightIndex(index)}
                  className={`h-2 rounded-full transition-all ${
                    index === normalizedSpotlightIndex ? 'w-7 bg-brand-600' : 'w-2 bg-brand-300/60'
                  }`}
                  aria-label={`Go to spotlight ${index + 1}`}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <form className="flex items-center gap-2" onSubmit={handleSearchSubmit}>
        <input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          className="h-11 min-w-0 flex-1 rounded-2xl border border-brand-300/50 bg-white px-3 text-sm text-zinc-900 outline-none ring-brand-300/50 focus:border-brand-600 focus:ring-2"
          placeholder="Search by product name or category"
        />
        <button
          type="submit"
          aria-label="Search products"
          title="Search"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-brand-300/50 bg-transparent text-brand-700 transition-colors hover:border-brand-600 hover:text-brand-700"
        >
          <Search className="h-5 w-5" aria-hidden="true" />
          <span className="sr-only">Search</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileFiltersOpen((value) => !value)}
          aria-label={mobileFiltersOpen ? 'Hide filters' : 'Show filters'}
          title={mobileFiltersOpen ? 'Hide filters' : 'Show filters'}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-brand-300/50 text-zinc-700 transition-colors hover:border-brand-600 hover:text-brand-700 lg:hidden"
        >
          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          <span className="sr-only">{mobileFiltersOpen ? 'Hide Filters' : 'Show Filters'}</span>
        </button>
      </form>

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:block`}>
          <div className="lg:sticky lg:top-28">
            <ProductFilters
              categories={categories}
              selectedCategorySlugs={selectedCategorySlugs}
              baseCategorySlug={baseCategorySlug}
              categorySelectionLocked={Boolean(baseCategorySlug || activeTagCollection)}
              minPrice={filterState.minPrice}
              maxPrice={filterState.maxPrice}
              selectedRatings={filterState.selectedRatings}
              onToggleCategory={toggleCategory}
              onMinPriceChange={handleMinPriceChange}
              onMaxPriceChange={handleMaxPriceChange}
              onToggleRating={toggleRating}
              onClearAll={clearAllFilters}
            />
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-zinc-600">
              {filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'} found
            </p>
            <ProductSort value={filterState.sortBy} onChange={handleSortChange} />
          </div>

          <ProductGrid
            products={displayedProducts}
            loading={loading}
            mobileQuickAdd
            mobileTwoColumns
          />

          {!loading && hasMoreProducts && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + PRODUCTS_PER_PAGE)}
                className="rounded-xl border border-brand-600 px-5 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-600 hover:text-white"
              >
                Load More
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
