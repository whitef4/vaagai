import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'

import {
  adminDelete,
  adminGet,
  adminPatch,
  adminPost,
  adminPostFormData,
  adminPut,
  getAdminAuthHeaders,
} from '../lib/admin-api'
import { AdminShopByVideosManager } from '../components/admin/AdminShopByVideosManager'

type DashboardTab = 'overview' | 'products' | 'orders' | 'logs'
type OrderStatus = 'PENDING' | 'PAID' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'

type AdminStats = {
  products: number
  activeProducts: number
  users: number
  orders: number
  paidOrders: number
  orderStatusCounts: {
    pending: number
    paid: number
    packed: number
    shipped: number
    delivered: number
    cancelled: number
  }
  revenuePaise: number
}

const emptyStats: AdminStats = {
  products: 0,
  activeProducts: 0,
  users: 0,
  orders: 0,
  paidOrders: 0,
  orderStatusCounts: {
    pending: 0,
    paid: 0,
    packed: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  },
  revenuePaise: 0,
}

type ProductVariant = {
  id: string
  label: string
  quantityMl: number | null
  pricePaise: number
  comparePaise: number | null
  isActive: boolean

}

type AdminProduct = {
  id: string
  name: string
  slug: string
  category: string | null
  description: string
  shortDescription: string | null
  imageUrl: string | null
  hoverImageUrls: string[]
  stockStatus: string
  stockQuantity: number
  isActive: boolean
  isVaagaySpecial: boolean
  isSpecialCombo: boolean
  soldCount: number
  variants: ProductVariant[]
}

type AdminOrder = {
  id: string
  orderNumber: string
  customerName: string
  customerMobile: string
  customerEmail: string
  addressLine1: string
  addressLine2: string | null
  landmark: string | null
  city: string
  district: string
  state: string
  pincode: string
  subtotalPaise: number
  offerDiscountPaise: number
  gstPaise: number
  shippingPaise: number
  totalPaise: number
  notes: string | null
  status: OrderStatus
  refundStatus: 'NOT_APPLICABLE' | 'MANUAL_INITIATED' | 'MANUAL_COMPLETED'
  courierTrackingUrl: string | null
  cancellationRequestedAt: string | null
  createdAt: string
  items: {
    id: string
    productName: string
    productImageUrl?: string | null
    variantLabel: string
    quantity: number
    unitPricePaise: number
    lineTotalPaise: number
  }[]
  payments: {
    id: string
    status: string
    provider: string
    providerOrderId: string | null
    providerPaymentId: string | null
    amountPaise: number
    paidAt: string | null
    createdAt: string
  }[]
}

type AuditLogItem = {
  id: string
  action: string
  entityType: string
  entityId: string | null
  createdAt: string
  adminUser?: { name: string; email: string } | null
}

type AdminAnalyticsSummary = {
  failedPayments: number
}

type AdminReturnRequestSummary = {
  id: string
  status: string
  refundStatus: string
}

type DashboardSlide = {
  title: string
  value: string
  caption: string
}

const revealUp = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.45, ease: 'easeOut' as const },
}

const formatInr = (paise: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100)
const getTransactionId = (payments: AdminOrder['payments']) => {
  const sortedPayments = [...payments].sort(
    (a, b) => {
      const aTime = new Date(a.paidAt ?? a.createdAt).getTime()
      const bTime = new Date(b.paidAt ?? b.createdAt).getTime()
      return bTime - aTime
    },
  )
  const paymentWithTransaction = sortedPayments.find(
    (payment) => payment.providerPaymentId && !payment.providerPaymentId.startsWith('pending_'),
  )
  return paymentWithTransaction?.providerPaymentId ?? null
}
const paiseToRupeeInput = (paise: number | null | undefined) =>
  paise && paise > 0 ? String(paise / 100) : ''
const rupeeInputToPaise = (value: string) => Math.round(Number(value) * 100)
const calculateDiscountPercent = (actualPaise: number | null, discountPaise: number) => {
  if (!actualPaise || actualPaise <= discountPaise || discountPaise <= 0) return 0
  return Math.round(((actualPaise - discountPaise) / actualPaise) * 100)
}
const toSlug = (raw: string) =>
  raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const CUSTOM_CATEGORY_OPTION = '__custom__'
const DEFAULT_PRODUCT_CATEGORIES = [
  'groundnut oil',
  'coconut oil',
  'sesame oil',
  'mustard oil',
  'olive oil',
  'sampler packs',
  'accessories',
]
const IMAGE_FILE_ACCEPT =
  '.jpg,.jpeg,.png,.webp,.gif,.avif,.svg,image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml'
const HOVER_MEDIA_FILE_ACCEPT =
  '.jpg,.jpeg,.png,.webp,.gif,.avif,.svg,.mp4,.webm,.mov,image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml,video/mp4,video/webm,video/quicktime'
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/svg+xml',
])
const ALLOWED_HOVER_MEDIA_MIME_TYPES = new Set([
  ...ALLOWED_IMAGE_MIME_TYPES,
  'video/mp4',
  'video/webm',
  'video/quicktime',
])
const HOME_HERO_SLIDE_COUNT = 5
const MAX_HOVER_IMAGES = 8
const HOVER_VIDEO_URL_PATTERN = /\.(mp4|webm|mov|m4v|ogg)(?:$|[?#])/i
const COMBO_PACK_LABEL_PATTERN = /\bx\s*\d+\b/i
const ORGANIC_RANGE_CATEGORY_PRIORITY = [
  'Rice',
  'Millets',
  'Spices & Edibles',
  'Pure Ghee',
  'Honey',
  'Snacks',
  'Millet Noodles & Vermicelli',
  'Dry Fruits',
  'Pasta',
  'Cold Pressed Oils',
  'Jaggery & Sweeteners',
  'Special Combo',
]
const ORGANIC_RANGE_CATEGORY_PRIORITY_INDEX = new Map(
  ORGANIC_RANGE_CATEGORY_PRIORITY.map((categoryName, index) => [toSlug(categoryName), index]),
)
const WHY_CHOOSE_US_FEATURE_ITEMS = [
  {
    id: 'feature-organic',
    label: '100% Organic',
    defaultImageUrl: 'https://picsum.photos/seed/vaagay-feature-organic/720/520',
  },
  {
    id: 'feature-farm-direct',
    label: 'Farm Direct',
    defaultImageUrl: 'https://picsum.photos/seed/vaagay-feature-farm-direct/720/520',
  },
  {
    id: 'feature-lab-tested',
    label: 'Lab Tested',
    defaultImageUrl: 'https://picsum.photos/seed/vaagay-feature-lab-tested/720/520',
  },
  {
    id: 'feature-eco-packaging',
    label: 'Eco Packaging',
    defaultImageUrl: 'https://picsum.photos/seed/vaagay-feature-eco-packaging/720/520',
  },
] as const
const WHY_CHOOSE_US_FEATURE_LABEL_BY_ID = new Map<string, string>(
  WHY_CHOOSE_US_FEATURE_ITEMS.map((feature) => [feature.id, feature.label] as [string, string]),
)

const normalizeCategoryValue = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const appendComboPackToVariantLabel = (variantLabel: string, comboPackCount: number | null) => {
  const normalizedLabel = variantLabel.trim()
  if (!comboPackCount || COMBO_PACK_LABEL_PATTERN.test(normalizedLabel)) return normalizedLabel
  return `${normalizedLabel} x ${comboPackCount}`
}

const toCategoryLabel = (value: string) =>
  value
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
const getWhyChooseUsFeatureLabel = (featureId: string) =>
  WHY_CHOOSE_US_FEATURE_LABEL_BY_ID.get(featureId) ?? toCategoryLabel(featureId.replace(/-/g, ' '))

const isProductNotFoundError = (error: unknown) =>
  error instanceof Error && error.message.toLowerCase().includes('product not found')

const isHoverVideoUrl = (url: string) => {
  try {
    const normalized = new URL(url, 'http://localhost').pathname.toLowerCase()
    return HOVER_VIDEO_URL_PATTERN.test(normalized)
  } catch {
    return HOVER_VIDEO_URL_PATTERN.test(url.toLowerCase())
  }
}

export const AdminDashboardPage = () => {
  const token = localStorage.getItem('vaagay_admin_token')
  const csrfToken = localStorage.getItem('vaagay_admin_csrf')
  const [tab, setTab] = useState<DashboardTab>('overview')
  const [loading, setLoading] = useState(false)
  const [creatingProduct, setCreatingProduct] = useState(false)
  const [imageUploadPending, setImageUploadPending] = useState(false)
  const [productImageUploading, setProductImageUploading] = useState<Record<string, boolean>>({})
  const [productHoverImageUploading, setProductHoverImageUploading] = useState<Record<string, boolean>>({})
  const [productHoverMediaRemoving, setProductHoverMediaRemoving] = useState<Record<string, boolean>>({})
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null)
  const [selectedHoverImageFiles, setSelectedHoverImageFiles] = useState<File[]>([])
  const [selectedImagePreviewUrl, setSelectedImagePreviewUrl] = useState('')
  const [homeHeroDesktopSlides, setHomeHeroDesktopSlides] = useState<string[]>(
    Array.from({ length: HOME_HERO_SLIDE_COUNT }, () => ''),
  )
  const [homeHeroMobileSlides, setHomeHeroMobileSlides] = useState<string[]>(
    Array.from({ length: HOME_HERO_SLIDE_COUNT }, () => ''),
  )
  const [homeHeroSaving, setHomeHeroSaving] = useState(false)
  const [homeHeroUploadingSlideIndex, setHomeHeroUploadingSlideIndex] = useState<number | null>(null)
  const [homeHeroUploadingVariant, setHomeHeroUploadingVariant] = useState<'desktop' | 'mobile' | null>(null)
  const [organicRangeCategoryProfiles, setOrganicRangeCategoryProfiles] = useState<Record<string, string>>({})
  const [organicRangeCategoryProfilesSaving, setOrganicRangeCategoryProfilesSaving] = useState(false)
  const [organicRangeCategoryUploadingSlug, setOrganicRangeCategoryUploadingSlug] = useState<string | null>(null)
  const [whyChooseUsFeatureImages, setWhyChooseUsFeatureImages] = useState<Record<string, string>>({})
  const [whyChooseUsFeatureImagesSaving, setWhyChooseUsFeatureImagesSaving] = useState(false)
  const [whyChooseUsFeatureUploadingId, setWhyChooseUsFeatureUploadingId] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  const [stats, setStats] = useState<AdminStats | null>(null)
  const [animatedStats, setAnimatedStats] = useState<AdminStats>(emptyStats)
  const animatedStatsRef = useRef<AdminStats>(emptyStats)
  const [products, setProducts] = useState<AdminProduct[]>([])
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [recentOrders, setRecentOrders] = useState<AdminOrder[]>([])
  const [logs, setLogs] = useState<AuditLogItem[]>([])
  const [analyticsSummary, setAnalyticsSummary] = useState<AdminAnalyticsSummary | null>(null)
  const [returnRequests, setReturnRequests] = useState<AdminReturnRequestSummary[]>([])

  const [orderQuery, setOrderQuery] = useState<string>('')
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('')
  const [orderSort, setOrderSort] = useState<'newest' | 'oldest'>('newest')
  const [dateFrom, setDateFrom] = useState<string>('')
  const [dateTo, setDateTo] = useState<string>('')

  const [trackingInput, setTrackingInput] = useState<Record<string, string>>({})
  const [productEditDrafts, setProductEditDrafts] = useState<
    Record<string, { discountPricePaise: string; actualPricePaise: string; stockQuantity: string }>
  >({})
  const [newProduct, setNewProduct] = useState({
    name: '',
    slug: '',
    categorySelection: DEFAULT_PRODUCT_CATEGORIES[0],
    customCategory: '',
    description: '',
    shortDescription: '',
    imageUrl: '',
    hoverImageUrlsText: '',
    stockStatus: '',
    stockQuantity: '0',
    variantLabel: '1 Litre',
    comboPackCount: '',
    quantityMl: '1000',
    discountPricePaise: '100',
    actualPricePaise: '',
    isVaagaySpecial: false,
    isSpecialCombo: false,
  })
  const [insightSlideIndex, setInsightSlideIndex] = useState(0)

  const adminMissing = useMemo(() => !token || !csrfToken, [token, csrfToken])
  const lowStockProducts = useMemo(
    () =>
      products
        .filter((product) => product.stockStatus === 'IN_STOCK' && product.stockQuantity > 0 && product.stockQuantity < 10)
        .sort((a, b) => a.stockQuantity - b.stockQuantity),
    [products],
  )
  const pendingReturnCount = useMemo(
    () =>
      returnRequests.filter(
        (request) => request.status !== 'COMPLETED' && request.refundStatus !== 'REFUNDED',
      ).length,
    [returnRequests],
  )
  const failedPaymentCount = analyticsSummary?.failedPayments ?? 0
  const overviewStatCards = useMemo(
    () =>
      stats
        ? [
            { label: 'Total Products', value: String(animatedStats.products) },
            { label: 'Active Products', value: String(animatedStats.activeProducts) },
            { label: 'Customers', value: String(animatedStats.users) },
            { label: 'Total Orders', value: String(animatedStats.orders) },
            { label: 'Paid Orders', value: String(animatedStats.paidOrders) },
            { label: 'Revenue', value: formatInr(animatedStats.revenuePaise) },
          ]
        : [],
    [animatedStats, stats],
  )
  const orderStatusCards = useMemo(
    () => [
      { label: 'Pending', value: animatedStats.orderStatusCounts.pending, className: 'status-pending', status: 'PENDING' as const },
      { label: 'Paid', value: animatedStats.orderStatusCounts.paid, className: 'status-paid', status: 'PAID' as const },
      { label: 'Packed', value: animatedStats.orderStatusCounts.packed, className: 'status-packed', status: 'PACKED' as const },
      { label: 'Shipped', value: animatedStats.orderStatusCounts.shipped, className: 'status-shipped', status: 'SHIPPED' as const },
      { label: 'Delivered', value: animatedStats.orderStatusCounts.delivered, className: 'status-delivered', status: 'DELIVERED' as const },
      { label: 'Cancelled', value: animatedStats.orderStatusCounts.cancelled, className: 'status-cancelled', status: 'CANCELLED' as const },
    ],
    [animatedStats.orderStatusCounts],
  )
  const overviewSlides = useMemo<DashboardSlide[]>(
    () =>
      stats
        ? [
            {
              title: 'Revenue Pulse',
              value: formatInr(stats.revenuePaise),
              caption: `${stats.paidOrders} paid orders closed`,
            },
            {
              title: 'Customer Momentum',
              value: `${stats.users} shoppers`,
              caption: `${stats.orders} orders tracked in system`,
            },
            {
              title: 'Catalog Health',
              value: `${stats.activeProducts}/${stats.products}`,
              caption: 'active products live in storefront',
            },
          ]
        : [],
    [stats],
  )
  const activeInsightSlide = overviewSlides[insightSlideIndex] ?? null
  const availableProductCategories = useMemo(() => {
    const categorySet = new Set<string>(DEFAULT_PRODUCT_CATEGORIES)
    for (const product of products) {
      const normalized = normalizeCategoryValue(product.category ?? '')
      if (normalized) categorySet.add(normalized)
    }

    const defaults = DEFAULT_PRODUCT_CATEGORIES.filter((category) => categorySet.has(category))
    const extras = Array.from(categorySet)
      .filter((category) => !DEFAULT_PRODUCT_CATEGORIES.includes(category))
      .sort((a, b) => a.localeCompare(b))
    return [...defaults, ...extras]
  }, [products])
  const categoryDefaultImageBySlug = useMemo(() => {
    const defaults: Record<string, string> = {}
    for (const product of products) {
      const normalizedCategory = normalizeCategoryValue(product.category ?? '')
      const categorySlug = toSlug(normalizedCategory)
      if (!categorySlug || defaults[categorySlug] || !product.imageUrl) continue
      defaults[categorySlug] = product.imageUrl
    }
    return defaults
  }, [products])
  const organicRangeCategoryItems = useMemo(() => {
    const itemMap = new Map<string, { slug: string; label: string; defaultImageUrl: string }>()

    const registerCategory = (rawCategory: string) => {
      const normalizedCategory = normalizeCategoryValue(rawCategory.replace(/-/g, ' '))
      const categorySlug = toSlug(normalizedCategory)
      if (!categorySlug || itemMap.has(categorySlug)) return

      itemMap.set(categorySlug, {
        slug: categorySlug,
        label: toCategoryLabel(normalizedCategory),
        defaultImageUrl: categoryDefaultImageBySlug[categorySlug] ?? '',
      })
    }

    for (const category of availableProductCategories) {
      registerCategory(category)
    }
    for (const categorySlug of Object.keys(organicRangeCategoryProfiles)) {
      registerCategory(categorySlug)
    }

    return Array.from(itemMap.values()).sort((a, b) => {
      const aPriority = ORGANIC_RANGE_CATEGORY_PRIORITY_INDEX.get(a.slug)
      const bPriority = ORGANIC_RANGE_CATEGORY_PRIORITY_INDEX.get(b.slug)
      if (typeof aPriority === 'undefined' && typeof bPriority === 'undefined') {
        return a.label.localeCompare(b.label, 'en')
      }
      if (typeof aPriority === 'undefined') return 1
      if (typeof bPriority === 'undefined') return -1
      return aPriority - bPriority
    })
  }, [availableProductCategories, categoryDefaultImageBySlug, organicRangeCategoryProfiles])

  const handleAdminError = (error: unknown, fallback: string) => {
    const message = error instanceof Error ? error.message : fallback
    const normalized = message.toLowerCase()
    if (
      normalized.includes('unauthorized') ||
      normalized.includes('invalid csrf token') ||
      normalized.includes('admin session missing')
    ) {
      localStorage.removeItem('vaagay_admin_token')
      localStorage.removeItem('vaagay_admin_csrf')
      setMessage('Admin session expired. Please login again.')
      window.location.href = '/admin/login'
      return
    }
    setMessage(message)
  }

  const loadStats = async () => {
    const data = await adminGet<{ stats: AdminStats }>('/api/admin/stats')
    setStats(data.stats)
  }

  const loadProducts = async () => {
    const data = await adminGet<{ products: AdminProduct[] }>('/api/admin/products')
    setProducts(data.products)
    setProductEditDrafts(
      Object.fromEntries(
        data.products.map((product) => [
          product.id,
          {
            discountPricePaise: paiseToRupeeInput(product.variants[0]?.pricePaise) || '0',
            actualPricePaise: paiseToRupeeInput(product.variants[0]?.comparePaise),
            stockQuantity: String(product.stockQuantity ?? 0),
          },
        ]),
      ),
    )
  }

  const loadOrders = async () => {
    await loadOrdersWith({
      query: orderQuery,
      status: orderStatusFilter,
      sort: orderSort,
      from: dateFrom,
      to: dateTo,
    })
  }

  const loadOrdersWith = async ({
    query,
    status,
    sort,
    from,
    to,
  }: {
    query: string
    status: string
    sort: 'newest' | 'oldest'
    from: string
    to: string
  }) => {
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    if (status) params.set('status', status)
    params.set('sort', sort)
    if (from) params.set('dateFrom', from)
    if (to) params.set('dateTo', to)
    const data = await adminGet<{ orders: AdminOrder[] }>(`/api/admin/orders/all?${params.toString()}`)
    setOrders(data.orders)
  }

  const handleOrderStatusCardClick = async (status: OrderStatus) => {
    const filteredQuery = ''
    const filteredSort: 'newest' | 'oldest' = 'newest'
    const filteredFrom = ''
    const filteredTo = ''
    setTab('orders')
    setOrderQuery(filteredQuery)
    setOrderStatusFilter(status)
    setOrderSort(filteredSort)
    setDateFrom(filteredFrom)
    setDateTo(filteredTo)
    try {
      await loadOrdersWith({
        query: filteredQuery,
        status,
        sort: filteredSort,
        from: filteredFrom,
        to: filteredTo,
      })
    } catch (error) {
      handleAdminError(error, 'Failed to load filtered orders.')
    }
  }

  const loadRecentOrders = async () => {
    const data = await adminGet<{ orders: AdminOrder[] }>('/api/admin/orders/all?limit=6&sort=newest')
    setRecentOrders(data.orders)
  }

  const loadLogs = async () => {
    const data = await adminGet<{ logs: AuditLogItem[] }>('/api/admin/logs?limit=200')
    setLogs(data.logs)
  }

  const loadAnalyticsSummary = async () => {
    const data = await adminGet<{ analytics: { failedPayments: number } }>('/api/admin/analytics')
    setAnalyticsSummary({ failedPayments: data.analytics.failedPayments })
  }

  const loadReturnRequests = async () => {
    const data = await adminGet<{ requests: AdminReturnRequestSummary[] }>('/api/admin/orders/returns')
    setReturnRequests(data.requests)
  }

  const loadHomeHeroSlides = async () => {
    const data = await adminGet<{
      slides?: string[]
      desktopSlides?: string[]
      mobileSlides?: string[]
    }>('/api/admin/site/home-hero-slides')
    const desktopSlides = Array.from(
      { length: HOME_HERO_SLIDE_COUNT },
      (_value, index) => data.desktopSlides?.[index] ?? data.slides?.[index] ?? '',
    )
    const mobileSlides = Array.from(
      { length: HOME_HERO_SLIDE_COUNT },
      (_value, index) => data.mobileSlides?.[index] ?? data.desktopSlides?.[index] ?? data.slides?.[index] ?? '',
    )
    setHomeHeroDesktopSlides(desktopSlides)
    setHomeHeroMobileSlides(mobileSlides)
  }

  const loadOrganicRangeCategoryProfiles = async () => {
    const data = await adminGet<{ profiles: Record<string, string> }>('/api/admin/site/organic-range-category-profiles')
    const normalized: Record<string, string> = {}
    for (const [categorySlug, imageUrl] of Object.entries(data.profiles ?? {})) {
      if (typeof categorySlug !== 'string' || typeof imageUrl !== 'string') continue
      const slug = toSlug(categorySlug)
      const url = imageUrl.trim()
      if (!slug || !url) continue
      normalized[slug] = url
    }
    setOrganicRangeCategoryProfiles(normalized)
  }

  const loadWhyChooseUsFeatureImages = async () => {
    const data = await adminGet<{ images: Record<string, string> }>('/api/admin/site/why-choose-us-feature-images')
    const normalized: Record<string, string> = {}
    for (const [featureId, imageUrl] of Object.entries(data.images ?? {})) {
      if (typeof featureId !== 'string' || typeof imageUrl !== 'string') continue
      const normalizedFeatureId = featureId.trim().toLowerCase()
      const url = imageUrl.trim()
      if (!normalizedFeatureId || !url || !WHY_CHOOSE_US_FEATURE_LABEL_BY_ID.has(normalizedFeatureId)) continue
      normalized[normalizedFeatureId] = url
    }
    setWhyChooseUsFeatureImages(normalized)
  }

  const refreshAll = async () => {
    setLoading(true)
    setMessage('')
    try {
      await Promise.all([
        loadStats(),
        loadProducts(),
        loadOrders(),
        loadRecentOrders(),
        loadLogs(),
        loadAnalyticsSummary(),
        loadReturnRequests(),
        loadHomeHeroSlides(),
        loadOrganicRangeCategoryProfiles(),
        loadWhyChooseUsFeatureImages(),
      ])
    } catch (error) {
      handleAdminError(error, 'Failed to load dashboard data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (adminMissing) return
    void refreshAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminMissing])

  useEffect(() => {
    if (tab !== 'overview' || overviewSlides.length <= 1) return
    const timer = window.setInterval(() => {
      setInsightSlideIndex((current) => (current + 1) % overviewSlides.length)
    }, 4200)
    return () => window.clearInterval(timer)
  }, [overviewSlides.length, tab])

  useEffect(() => {
    animatedStatsRef.current = animatedStats
  }, [animatedStats])

  useEffect(() => {
    if (!stats) {
      setAnimatedStats(emptyStats)
      return
    }

    const startValue = { ...animatedStatsRef.current }
    const target = { ...stats }
    const startedAt = performance.now()
    const durationMs = 950
    let frame = 0

    const tick = (now: number) => {
      const progress = Math.min((now - startedAt) / durationMs, 1)
      const eased = 1 - Math.pow(1 - progress, 3)

      setAnimatedStats({
        products: Math.round(startValue.products + (target.products - startValue.products) * eased),
        activeProducts: Math.round(
          startValue.activeProducts + (target.activeProducts - startValue.activeProducts) * eased,
        ),
        users: Math.round(startValue.users + (target.users - startValue.users) * eased),
        orders: Math.round(startValue.orders + (target.orders - startValue.orders) * eased),
        paidOrders: Math.round(startValue.paidOrders + (target.paidOrders - startValue.paidOrders) * eased),
        orderStatusCounts: {
          pending: Math.round(
            startValue.orderStatusCounts.pending +
              (target.orderStatusCounts.pending - startValue.orderStatusCounts.pending) * eased,
          ),
          paid: Math.round(
            startValue.orderStatusCounts.paid +
              (target.orderStatusCounts.paid - startValue.orderStatusCounts.paid) * eased,
          ),
          packed: Math.round(
            startValue.orderStatusCounts.packed +
              (target.orderStatusCounts.packed - startValue.orderStatusCounts.packed) * eased,
          ),
          shipped: Math.round(
            startValue.orderStatusCounts.shipped +
              (target.orderStatusCounts.shipped - startValue.orderStatusCounts.shipped) * eased,
          ),
          delivered: Math.round(
            startValue.orderStatusCounts.delivered +
              (target.orderStatusCounts.delivered - startValue.orderStatusCounts.delivered) * eased,
          ),
          cancelled: Math.round(
            startValue.orderStatusCounts.cancelled +
              (target.orderStatusCounts.cancelled - startValue.orderStatusCounts.cancelled) * eased,
          ),
        },
        revenuePaise: Math.round(
          startValue.revenuePaise + (target.revenuePaise - startValue.revenuePaise) * eased,
        ),
      })

      if (progress < 1) {
        frame = window.requestAnimationFrame(tick)
      }
    }

    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [stats])

  const parseHoverImageUrlsText = (raw: string) =>
    Array.from(
      new Set(
        raw
          .split(/\r?\n|,/)
          .map((value) => value.trim())
          .filter(Boolean),
      ),
    )

  const validateImageFiles = (files: File[]) => {
    const invalidFile = files.find((file) => !ALLOWED_IMAGE_MIME_TYPES.has(file.type))
    if (invalidFile) {
      setMessage(`Unsupported image type for ${invalidFile.name}. Use JPG, PNG, WEBP, GIF, AVIF, or SVG.`)
      return false
    }
    return true
  }

  const validateHoverMediaFiles = (files: File[]) => {
    const invalidFile = files.find((file) => !ALLOWED_HOVER_MEDIA_MIME_TYPES.has(file.type))
    if (invalidFile) {
      setMessage(`Unsupported hover media type for ${invalidFile.name}. Use JPG, PNG, WEBP, GIF, AVIF, SVG, MP4, WEBM, or MOV.`)
      return false
    }
    return true
  }

  const uploadImageFile = async (file: File) => {
    const formData = new FormData()
    formData.append('image', file)
    const upload = await adminPostFormData<{ imageUrl: string }>('/api/admin/products/upload-image', formData)
    return upload.imageUrl
  }

  const uploadHoverMediaFile = async (file: File) => {
    const formData = new FormData()
    formData.append('media', file)
    const upload = await adminPostFormData<{ mediaUrl: string }>('/api/admin/products/upload-hover-media', formData)
    return upload.mediaUrl
  }

  const updateHomeHeroSlide = (index: number, value: string, variant: 'desktop' | 'mobile') => {
    if (variant === 'mobile') {
      setHomeHeroMobileSlides((current) =>
        current.map((slide, slideIndex) => (slideIndex === index ? value : slide)),
      )
      return
    }

    setHomeHeroDesktopSlides((current) =>
      current.map((slide, slideIndex) => (slideIndex === index ? value : slide)),
    )
  }

  const handleHomeHeroSlideUpload = async (index: number, variant: 'desktop' | 'mobile', file: File | null) => {
    if (!file) return
    if (!validateImageFiles([file])) return

    setHomeHeroUploadingSlideIndex(index)
    setHomeHeroUploadingVariant(variant)
    try {
      const imageUrl = await uploadImageFile(file)
      updateHomeHeroSlide(index, imageUrl, variant)
      const variantLabel = variant === 'mobile' ? 'mobile' : 'desktop'
      setMessage(`Homepage slide ${index + 1} ${variantLabel} image uploaded. Save to publish it.`)
    } catch (error) {
      handleAdminError(error, 'Homepage hero image upload failed.')
    } finally {
      setHomeHeroUploadingSlideIndex((current) => (current === index ? null : current))
      setHomeHeroUploadingVariant(null)
    }
  }

  const handleSaveHomeHeroSlides = async () => {
    const normalizedDesktopSlides = homeHeroDesktopSlides.map((slide) => slide.trim())
    const normalizedMobileSlides = homeHeroMobileSlides.map((slide) => slide.trim())
    const missingDesktopSlideIndex = normalizedDesktopSlides.findIndex((slide) => !slide)
    if (missingDesktopSlideIndex >= 0) {
      setMessage(`Homepage desktop slide ${missingDesktopSlideIndex + 1} is missing. Please set all 5 images.`)
      return
    }
    const missingMobileSlideIndex = normalizedMobileSlides.findIndex((slide) => !slide)
    if (missingMobileSlideIndex >= 0) {
      setMessage(`Homepage mobile slide ${missingMobileSlideIndex + 1} is missing. Please set all 5 images.`)
      return
    }

    for (const [index, slideUrl] of normalizedDesktopSlides.entries()) {
      try {
        new URL(slideUrl)
      } catch {
        setMessage(`Homepage desktop slide ${index + 1} has an invalid URL.`)
        return
      }
    }

    for (const [index, slideUrl] of normalizedMobileSlides.entries()) {
      try {
        new URL(slideUrl)
      } catch {
        setMessage(`Homepage mobile slide ${index + 1} has an invalid URL.`)
        return
      }
    }

    setHomeHeroSaving(true)
    try {
      const data = await adminPut<{ desktopSlides?: string[]; mobileSlides?: string[]; slides?: string[] }>(
        '/api/admin/site/home-hero-slides',
        {
          desktopSlides: normalizedDesktopSlides,
          mobileSlides: normalizedMobileSlides,
        },
      )
      const nextDesktopSlides = Array.from(
        { length: HOME_HERO_SLIDE_COUNT },
        (_value, index) => data.desktopSlides?.[index] ?? data.slides?.[index] ?? '',
      )
      const nextMobileSlides = Array.from(
        { length: HOME_HERO_SLIDE_COUNT },
        (_value, index) =>
          data.mobileSlides?.[index] ??
          data.desktopSlides?.[index] ??
          data.slides?.[index] ??
          '',
      )
      setHomeHeroDesktopSlides(nextDesktopSlides)
      setHomeHeroMobileSlides(nextMobileSlides)
      setMessage('Homepage hero desktop and mobile images updated successfully.')
    } catch (error) {
      handleAdminError(error, 'Failed to save homepage hero images.')
    } finally {
      setHomeHeroSaving(false)
    }
  }

  const updateOrganicRangeCategoryProfile = (categorySlug: string, imageUrl: string) => {
    const normalizedSlug = toSlug(categorySlug)
    if (!normalizedSlug) return

    setOrganicRangeCategoryProfiles((current) => {
      const trimmedImageUrl = imageUrl.trim()
      const next = { ...current }
      if (!trimmedImageUrl) {
        delete next[normalizedSlug]
      } else {
        next[normalizedSlug] = trimmedImageUrl
      }
      return next
    })
  }

  const handleOrganicRangeCategoryProfileUpload = async (categorySlug: string, file: File | null) => {
    if (!file) return
    if (!validateImageFiles([file])) return

    const normalizedSlug = toSlug(categorySlug)
    if (!normalizedSlug) return

    setOrganicRangeCategoryUploadingSlug(normalizedSlug)
    try {
      const imageUrl = await uploadImageFile(file)
      updateOrganicRangeCategoryProfile(normalizedSlug, imageUrl)
      const categoryLabel =
        organicRangeCategoryItems.find((item) => item.slug === normalizedSlug)?.label ??
        toCategoryLabel(normalizedSlug.replace(/-/g, ' '))
      setMessage(`${categoryLabel} image uploaded. Save to publish it.`)
    } catch (error) {
      handleAdminError(error, 'Category image upload failed.')
    } finally {
      setOrganicRangeCategoryUploadingSlug((current) => (current === normalizedSlug ? null : current))
    }
  }

  const handleSaveOrganicRangeCategoryProfiles = async () => {
    const normalizedProfiles: Record<string, string> = {}

    for (const [categorySlug, imageUrl] of Object.entries(organicRangeCategoryProfiles)) {
      const slug = toSlug(categorySlug)
      const url = imageUrl.trim()
      if (!slug || !url) continue
      try {
        // Validate URL before sending.
        new URL(url)
      } catch {
        const categoryLabel =
          organicRangeCategoryItems.find((item) => item.slug === slug)?.label ??
          toCategoryLabel(slug.replace(/-/g, ' '))
        setMessage(`${categoryLabel} has an invalid image URL.`)
        return
      }
      normalizedProfiles[slug] = url
    }

    setOrganicRangeCategoryProfilesSaving(true)
    try {
      const data = await adminPut<{ profiles: Record<string, string> }>(
        '/api/admin/site/organic-range-category-profiles',
        { profiles: normalizedProfiles },
      )
      const nextProfiles: Record<string, string> = {}
      for (const [categorySlug, imageUrl] of Object.entries(data.profiles ?? {})) {
        const slug = toSlug(categorySlug)
        const url = imageUrl.trim()
        if (!slug || !url) continue
        nextProfiles[slug] = url
      }
      setOrganicRangeCategoryProfiles(nextProfiles)
      setMessage('Organic range category images updated successfully.')
    } catch (error) {
      handleAdminError(error, 'Failed to save organic range category images.')
    } finally {
      setOrganicRangeCategoryProfilesSaving(false)
    }
  }

  const updateWhyChooseUsFeatureImage = (featureId: string, imageUrl: string) => {
    const normalizedFeatureId = featureId.trim().toLowerCase()
    if (!WHY_CHOOSE_US_FEATURE_LABEL_BY_ID.has(normalizedFeatureId)) return

    setWhyChooseUsFeatureImages((current) => {
      const trimmedImageUrl = imageUrl.trim()
      const next = { ...current }
      if (!trimmedImageUrl) {
        delete next[normalizedFeatureId]
      } else {
        next[normalizedFeatureId] = trimmedImageUrl
      }
      return next
    })
  }

  const handleWhyChooseUsFeatureImageUpload = async (featureId: string, file: File | null) => {
    if (!file) return
    if (!validateImageFiles([file])) return

    const normalizedFeatureId = featureId.trim().toLowerCase()
    if (!WHY_CHOOSE_US_FEATURE_LABEL_BY_ID.has(normalizedFeatureId)) return

    setWhyChooseUsFeatureUploadingId(normalizedFeatureId)
    try {
      const imageUrl = await uploadImageFile(file)
      updateWhyChooseUsFeatureImage(normalizedFeatureId, imageUrl)
      setMessage(`${getWhyChooseUsFeatureLabel(normalizedFeatureId)} photo uploaded. Save to publish it.`)
    } catch (error) {
      handleAdminError(error, 'Feature image upload failed.')
    } finally {
      setWhyChooseUsFeatureUploadingId((current) => (current === normalizedFeatureId ? null : current))
    }
  }

  const handleSaveWhyChooseUsFeatureImages = async () => {
    const normalizedImages: Record<string, string> = {}

    for (const [featureId, imageUrl] of Object.entries(whyChooseUsFeatureImages)) {
      const normalizedFeatureId = featureId.trim().toLowerCase()
      const url = imageUrl.trim()
      if (!normalizedFeatureId || !url || !WHY_CHOOSE_US_FEATURE_LABEL_BY_ID.has(normalizedFeatureId)) continue
      try {
        new URL(url)
      } catch {
        setMessage(`${getWhyChooseUsFeatureLabel(normalizedFeatureId)} has an invalid image URL.`)
        return
      }
      normalizedImages[normalizedFeatureId] = url
    }

    setWhyChooseUsFeatureImagesSaving(true)
    try {
      const data = await adminPut<{ images: Record<string, string> }>(
        '/api/admin/site/why-choose-us-feature-images',
        { images: normalizedImages },
      )
      const nextImages: Record<string, string> = {}
      for (const [featureId, imageUrl] of Object.entries(data.images ?? {})) {
        const normalizedFeatureId = featureId.trim().toLowerCase()
        const url = imageUrl.trim()
        if (!normalizedFeatureId || !url || !WHY_CHOOSE_US_FEATURE_LABEL_BY_ID.has(normalizedFeatureId)) continue
        nextImages[normalizedFeatureId] = url
      }
      setWhyChooseUsFeatureImages(nextImages)
      setMessage('Why Choose Us feature photos updated successfully.')
    } catch (error) {
      handleAdminError(error, 'Failed to save Why Choose Us feature photos.')
    } finally {
      setWhyChooseUsFeatureImagesSaving(false)
    }
  }

  const handleCreateProduct = async () => {
    setMessage('')
    if (!newProduct.name.trim()) {
      setMessage('Product name is required.')
      return
    }
    const selectedCategory =
      newProduct.categorySelection === CUSTOM_CATEGORY_OPTION
        ? newProduct.customCategory
        : newProduct.categorySelection
    const normalizedCategory = normalizeCategoryValue(selectedCategory)
    if (!normalizedCategory) {
      setMessage('Please select a category, or choose Other and type a category name.')
      return
    }
    if (!newProduct.description.trim() || newProduct.description.trim().length < 3) {
      setMessage('Description must be at least 3 characters.')
      return
    }
    if (!newProduct.variantLabel.trim()) {
      setMessage('Variant label is required.')
      return
    }
    if (!Number.isFinite(Number(newProduct.discountPricePaise)) || Number(newProduct.discountPricePaise) <= 0) {
      setMessage('Discount price must be a valid positive number (in INR).')
      return
    }
    if (!Number.isFinite(Number(newProduct.stockQuantity)) || Number(newProduct.stockQuantity) < 0) {
      setMessage('Stock quantity must be 0 or a positive number.')
      return
    }
    const stockQuantity = Math.round(Number(newProduct.stockQuantity))
    const effectiveStockStatus =
      newProduct.stockStatus === 'IN_STOCK' || newProduct.stockStatus === 'OUT_OF_STOCK'
        ? newProduct.stockStatus
        : stockQuantity > 0
          ? 'IN_STOCK'
          : 'OUT_OF_STOCK'
    const slugInput = newProduct.slug.trim()
    const normalizedSlug = slugInput ? toSlug(slugInput) : undefined
    if (slugInput && !normalizedSlug) {
      setMessage('Slug is invalid. Use letters, numbers, and hyphens only.')
      return
    }
    const discountPricePaise = rupeeInputToPaise(newProduct.discountPricePaise)
    const actualPriceRaw = rupeeInputToPaise(newProduct.actualPricePaise)
    const actualPricePaise =
      newProduct.actualPricePaise.trim() === '' || actualPriceRaw <= 0 ? null : Math.round(actualPriceRaw)
    const comboPackCountInput = newProduct.comboPackCount.trim()
    const comboPackCount = comboPackCountInput === '' ? null : Math.round(Number(comboPackCountInput))
    if (
      newProduct.isSpecialCombo &&
      comboPackCount !== null &&
      (!Number.isFinite(comboPackCount) || comboPackCount < 2)
    ) {
      setMessage('Combo pack count must be at least 2 when Special Combo is enabled.')
      return
    }
    const normalizedVariantLabel = appendComboPackToVariantLabel(
      newProduct.variantLabel,
      newProduct.isSpecialCombo ? comboPackCount : null,
    )
    const quantityMl =
      newProduct.quantityMl.trim() === '' ? null : Math.round(Number(newProduct.quantityMl))
    if (quantityMl !== null && (!Number.isFinite(quantityMl) || quantityMl <= 0)) {
      setMessage('Quantity (ml) must be a positive number or empty.')
      return
    }
    const hoverImageUrls = parseHoverImageUrlsText(newProduct.hoverImageUrlsText)
    if (hoverImageUrls.length > MAX_HOVER_IMAGES) {
      setMessage(`Add up to ${MAX_HOVER_IMAGES} hover media URLs only.`)
      return
    }
    if (hoverImageUrls.length + selectedHoverImageFiles.length > MAX_HOVER_IMAGES) {
      setMessage(`Total hover media (URLs + uploads) cannot exceed ${MAX_HOVER_IMAGES}.`)
      return
    }
    for (const hoverImageUrl of hoverImageUrls) {
      try {
        new URL(hoverImageUrl)
      } catch {
        setMessage(`Invalid hover media URL: ${hoverImageUrl}`)
        return
      }
    }
    if (actualPricePaise !== null && actualPricePaise <= discountPricePaise) {
      setMessage('Actual price must be greater than discount price to show offer.')
      return
    }
    setCreatingProduct(true)
    try {
      let imageUrl: string | null = newProduct.imageUrl || null
      if (selectedImageFile) {
        setImageUploadPending(true)
        imageUrl = await uploadImageFile(selectedImageFile)
      }
      const uploadedHoverImageUrls =
        selectedHoverImageFiles.length > 0
          ? await Promise.all(selectedHoverImageFiles.map((file) => uploadHoverMediaFile(file)))
          : []
      const mergedHoverImageUrls = Array.from(new Set([...hoverImageUrls, ...uploadedHoverImageUrls])).filter(
        (url) => !imageUrl || url !== imageUrl,
      )
      await adminPost<{ product: AdminProduct }>('/api/admin/products', {
        name: newProduct.name,
        slug: normalizedSlug,
        category: normalizedCategory,
        description: newProduct.description,
        shortDescription: newProduct.shortDescription || null,
        imageUrl,
        hoverImageUrls: mergedHoverImageUrls,
        stockStatus: effectiveStockStatus,
        stockQuantity,
        isActive: true,
        isVaagaySpecial: newProduct.isVaagaySpecial,
        isSpecialCombo: newProduct.isSpecialCombo,
        variants: [
          {
            label: normalizedVariantLabel,
            quantityMl,
            pricePaise: discountPricePaise,
            comparePaise: actualPricePaise,
            isActive: true,
          },
        ],
      })
      await Promise.all([loadProducts(), loadStats()])
      setMessage('Product created successfully.')
      setNewProduct({
        name: '',
        slug: '',
        categorySelection: DEFAULT_PRODUCT_CATEGORIES[0],
        customCategory: '',
        description: '',
        shortDescription: '',
        imageUrl: '',
        hoverImageUrlsText: '',
        stockStatus: '',
        stockQuantity: '0',
        variantLabel: '1 Litre',
        comboPackCount: '',
        quantityMl: '1000',
        discountPricePaise: '100',
        actualPricePaise: '',
        isVaagaySpecial: false,
        isSpecialCombo: false,
      })
      setSelectedImageFile(null)
      setSelectedHoverImageFiles([])
      if (selectedImagePreviewUrl) {
        URL.revokeObjectURL(selectedImagePreviewUrl)
      }
      setSelectedImagePreviewUrl('')
    } catch (error) {
      handleAdminError(error, 'Unable to create product.')
    } finally {
      setImageUploadPending(false)
      setCreatingProduct(false)
    }
  }

  const handleProductImageSelect = (file: File | null) => {
    if (!file) return
    if (!validateImageFiles([file])) return
    const previewUrl = URL.createObjectURL(file)
    if (selectedImagePreviewUrl) {
      URL.revokeObjectURL(selectedImagePreviewUrl)
    }
    setSelectedImageFile(file)
    setSelectedImagePreviewUrl(previewUrl)
    setMessage('Image selected. It will upload when you click Create Product.')
  }

  const handleCreateHoverImageSelect = (files: FileList | null) => {
    if (!files) return
    const selectedFiles = Array.from(files)
    if (selectedFiles.length === 0) return
    if (!validateHoverMediaFiles(selectedFiles)) return
    setSelectedHoverImageFiles(selectedFiles)
    setMessage(`${selectedFiles.length} hover media file(s) selected for upload.`)
  }

  const handleProductCommercialUpdate = async (product: AdminProduct) => {
    const draft = productEditDrafts[product.id]
    if (!draft) return
    const discountPricePaise = rupeeInputToPaise(draft.discountPricePaise)
    const stockQuantity = Math.round(Number(draft.stockQuantity))
    const actualPriceRaw = rupeeInputToPaise(draft.actualPricePaise)
    const actualPricePaise =
      draft.actualPricePaise.trim() === '' || actualPriceRaw <= 0 ? null : Math.round(actualPriceRaw)
    if (!Number.isFinite(discountPricePaise) || discountPricePaise <= 0) {
      setMessage('Discount price must be a valid positive number (in INR).')
      return
    }
    if (!Number.isFinite(stockQuantity) || stockQuantity < 0) {
      setMessage('Stock quantity must be 0 or a positive number.')
      return
    }
    if (actualPricePaise !== null && actualPricePaise <= discountPricePaise) {
      setMessage('Actual price must be greater than discount price to show offer.')
      return
    }
    try {
      const firstVariant = product.variants[0]
      if (!firstVariant) return
      await adminPut(`/api/admin/products/${product.id}`, {
        name: product.name,
        slug: product.slug,
        description: product.description,
        shortDescription: product.shortDescription,
        imageUrl: product.imageUrl,
        stockQuantity,
        isActive: product.isActive,
        isVaagaySpecial: product.isVaagaySpecial,
        isSpecialCombo: product.isSpecialCombo,
        variants: [
          {
            label: firstVariant.label,
            quantityMl: firstVariant.quantityMl,
            pricePaise: discountPricePaise,
            comparePaise: actualPricePaise,
            isActive: true,
          },
          ...product.variants.slice(1).map((variant) => ({
            label: variant.label,
            quantityMl: variant.quantityMl,
            pricePaise: variant.pricePaise,
            comparePaise: variant.comparePaise,
            isActive: variant.isActive,
          })),
        ],
      })
      await loadProducts()
      setMessage(`Price and stock updated for ${product.name}.`)
    } catch (error) {
      if (isProductNotFoundError(error)) {
        await Promise.all([loadProducts(), loadStats()])
        setMessage(`${product.name} no longer exists. Dashboard refreshed.`)
        return
      }
      handleAdminError(error, 'Product update failed.')
    }
  }

  const handleExistingProductImageUpload = async (product: AdminProduct, file: File | null) => {
    if (!file) return
    if (!validateImageFiles([file])) return

    setProductImageUploading((state) => ({ ...state, [product.id]: true }))
    try {
      const imageUrl = await uploadImageFile(file)
      await adminPut(`/api/admin/products/${product.id}`, { imageUrl })
      await loadProducts()
      setMessage(`Image updated for ${product.name}.`)
    } catch (error) {
      handleAdminError(error, 'Product image update failed.')
    } finally {
      setProductImageUploading((state) => ({ ...state, [product.id]: false }))
    }
  }

  const handleExistingProductHoverImageUpload = async (product: AdminProduct, files: FileList | null) => {
    if (!files) return
    const selectedFiles = Array.from(files)
    if (selectedFiles.length === 0) return
    if (!validateHoverMediaFiles(selectedFiles)) return

    const existingHoverImageUrls = Array.from(
      new Set((product.hoverImageUrls ?? []).filter((url) => Boolean(url) && url !== product.imageUrl)),
    )
    const availableSlots = MAX_HOVER_IMAGES - existingHoverImageUrls.length
    if (availableSlots <= 0) {
      setMessage(`${product.name} already has the maximum ${MAX_HOVER_IMAGES} hover media items.`)
      return
    }
    if (selectedFiles.length > availableSlots) {
      setMessage(`Only ${availableSlots} more hover media item(s) can be added for ${product.name}.`)
      return
    }

    setProductHoverImageUploading((state) => ({ ...state, [product.id]: true }))
    try {
      const uploadedHoverImageUrls = await Promise.all(selectedFiles.map((file) => uploadHoverMediaFile(file)))
      const nextHoverImageUrls = Array.from(new Set([...existingHoverImageUrls, ...uploadedHoverImageUrls]))
      await adminPut(`/api/admin/products/${product.id}`, { hoverImageUrls: nextHoverImageUrls })
      await loadProducts()
      setMessage(`${uploadedHoverImageUrls.length} hover media file(s) uploaded for ${product.name}.`)
    } catch (error) {
      handleAdminError(error, 'Product hover media update failed.')
    } finally {
      setProductHoverImageUploading((state) => ({ ...state, [product.id]: false }))
    }
  }

  const handleExistingProductHoverMediaDelete = async (product: AdminProduct, mediaUrl: string) => {
    const currentHoverMediaUrls = Array.from(
      new Set((product.hoverImageUrls ?? []).filter((url) => Boolean(url) && url !== product.imageUrl)),
    )
    if (!currentHoverMediaUrls.includes(mediaUrl)) return

    setProductHoverMediaRemoving((state) => ({ ...state, [product.id]: true }))
    try {
      const nextHoverMediaUrls = currentHoverMediaUrls.filter((url) => url !== mediaUrl)
      await adminPut(`/api/admin/products/${product.id}`, { hoverImageUrls: nextHoverMediaUrls })
      await loadProducts()
      setMessage(`Removed hover media from ${product.name}.`)
    } catch (error) {
      handleAdminError(error, 'Product hover media delete failed.')
    } finally {
      setProductHoverMediaRemoving((state) => ({ ...state, [product.id]: false }))
    }
  }

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    try {
      await adminPatch(`/api/admin/orders/${orderId}/status`, { status })
      await Promise.all([loadOrders(), loadStats()])
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Order status update failed.')
    }
  }

  const handleTrackingSave = async (order: AdminOrder) => {
    const orderId = (trackingInput[order.id] ?? order.courierTrackingUrl ?? '').trim()
    if (!orderId) return
    try {
      await adminPatch(`/api/admin/orders/${order.id}/tracking`, { orderId })
      await loadOrders()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Order ID update failed.')
    }
  }

  const handleCancellationDecision = async (orderId: string, decision: 'APPROVE' | 'REJECT') => {
    try {
      await adminPatch(`/api/admin/orders/${orderId}/cancellation`, { decision })
      await loadOrders()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Cancellation decision failed.')
    }
  }

  const handleProductDelete = async (productId: string) => {
    const shouldDelete = window.confirm(
      'Permanently delete this product? This cannot be undone.',
    )
    if (!shouldDelete) return
    try {
      await adminDelete(`/api/admin/products/${productId}/permanent`)
      await Promise.all([loadProducts(), loadStats()])
      setMessage('Product permanently deleted.')
    } catch (error) {
      if (isProductNotFoundError(error)) {
        await Promise.all([loadProducts(), loadStats()])
        setMessage('Product was already removed. Dashboard refreshed.')
        return
      }
      handleAdminError(error, 'Product delete failed.')
    }
  }

  const handleProductActiveToggle = async (product: AdminProduct, isActive: boolean) => {
    try {
      await adminPatch(`/api/admin/products/${product.id}/active`, { isActive })
      await Promise.all([loadProducts(), loadStats()])
      setMessage(`${product.name} ${isActive ? 'activated' : 'deactivated'} successfully.`)
    } catch (error) {
      if (isProductNotFoundError(error)) {
        await Promise.all([loadProducts(), loadStats()])
        setMessage(`${product.name} no longer exists. Dashboard refreshed.`)
        return
      }
      handleAdminError(error, 'Product activation update failed.')
    }
  }

  const handleProductTagToggle = async (product: AdminProduct, field: 'isVaagaySpecial' | 'isSpecialCombo', value: boolean) => {
    try {
      await adminPut(`/api/admin/products/${product.id}`, {
        [field]: value,
      })
      await loadProducts()
      const label = field === 'isVaagaySpecial' ? 'Vaagay Special' : 'Special Combo'
      setMessage(`${product.name} ${value ? 'marked as' : 'removed from'} ${label}.`)
    } catch (error) {
      handleAdminError(error, 'Failed to update product tag.')
    }
  }

  const openOrderCsvExport = async () => {
    try {
      const { token } = getAdminAuthHeaders()
      if (!token) throw new Error('No token')
      const headers = { Authorization: `Bearer ${token}` }
      const params = new URLSearchParams()
      if (orderStatusFilter) params.set('status', orderStatusFilter)
      if (dateFrom) params.set('dateFrom', dateFrom)
      if (dateTo) params.set('dateTo', dateTo)
      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000'
      const response = await fetch(`${apiBaseUrl}/api/admin/orders/export.csv?${params.toString()}`, { headers })
      if (!response.ok) throw new Error('Export failed')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'orders-export.csv'
      a.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'CSV export failed.')
    }
  }

  if (adminMissing) {
    return (
      <section className="section stack">
        <h1 className="page-title">Admin Dashboard</h1>
        <div className="card stack">
          <p>Admin session not found.</p>
          <Link to="/admin/login">
            <button className="button brand">Go To Admin Login</button>
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="section stack admin-dashboard">
      <motion.div className="admin-hero" {...revealUp}>
        <div className="admin-hero__copy">
          <p className="admin-hero__eyebrow">VAAGAY CONTROL CENTER</p>
          <h1 className="page-title">Admin Dashboard</h1>
          <p>Track growth, manage catalog, and operate orders from one premium workspace.</p>
        </div>
        <div className="admin-hero__actions">
          <button className="button brand" type="button" onClick={() => void refreshAll()}>
            Refresh Data
          </button>
        </div>
      </motion.div>

      <motion.div
        className="card stack admin-command-center"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.08, ease: 'easeOut' }}
      >
        <div className="admin-tabs admin-tabs--desktop">
          <button className={`button admin-tab-btn${tab === 'overview' ? ' is-active' : ''}`} type="button" onClick={() => setTab('overview')}>Overview</button>
          <button className={`button admin-tab-btn${tab === 'products' ? ' is-active' : ''}`} type="button" onClick={() => setTab('products')}>Products</button>
          <button className={`button admin-tab-btn${tab === 'orders' ? ' is-active' : ''}`} type="button" onClick={() => setTab('orders')}>Orders</button>
          <button className={`button admin-tab-btn${tab === 'logs' ? ' is-active' : ''}`} type="button" onClick={() => setTab('logs')}>Audit Logs</button>
        </div>
        {loading && <p className="admin-pill admin-pill--loading">Loading dashboard data...</p>}
        {message && <p className="admin-pill">{message}</p>}
      </motion.div>

      <nav className="admin-mobile-tabbar" aria-label="Admin section navigation">
        <button
          className={`admin-mobile-tabbar__item${tab === 'overview' ? ' is-active' : ''}`}
          type="button"
          onClick={() => setTab('overview')}
        >
          <span aria-hidden="true">{'\u2302'}</span>
          <span>Overview</span>
        </button>
        <button
          className={`admin-mobile-tabbar__item${tab === 'products' ? ' is-active' : ''}`}
          type="button"
          onClick={() => setTab('products')}
        >
          <span aria-hidden="true">{'\u25C6'}</span>
          <span>Products</span>
        </button>
        <button
          className={`admin-mobile-tabbar__item${tab === 'orders' ? ' is-active' : ''}`}
          type="button"
          onClick={() => setTab('orders')}
        >
          <span aria-hidden="true">{'\u2630'}</span>
          <span>Orders</span>
        </button>
        <button
          className={`admin-mobile-tabbar__item${tab === 'logs' ? ' is-active' : ''}`}
          type="button"
          onClick={() => setTab('logs')}
        >
          <span aria-hidden="true">{'\u2699'}</span>
          <span>Audit Logs</span>
        </button>
      </nav>

      {tab === 'overview' && activeInsightSlide && (
        <motion.div
          className="card admin-carousel"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        >
          <AnimatePresence mode="wait">
            <motion.article
              key={activeInsightSlide.title}
              className="admin-carousel__slide"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            >
              <h3>{activeInsightSlide.title}</h3>
              <p className="admin-carousel__value">{activeInsightSlide.value}</p>
              <p className="admin-carousel__meta">{activeInsightSlide.caption}</p>
            </motion.article>
          </AnimatePresence>
          <div className="admin-carousel__controls">
            <button
              className="button"
              type="button"
              onClick={() =>
                setInsightSlideIndex((current) =>
                  current === 0 ? overviewSlides.length - 1 : current - 1,
                )
              }
              aria-label="Previous insight"
            >
              Prev
            </button>
            <button
              className="button"
              type="button"
              onClick={() => setInsightSlideIndex((current) => (current + 1) % overviewSlides.length)}
              aria-label="Next insight"
            >
              Next
            </button>
            <div className="admin-carousel__dots" aria-label="Insight slide indicators">
              {overviewSlides.map((slide, index) => (
                <button
                  key={slide.title}
                  type="button"
                  className={`admin-carousel__dot${index === insightSlideIndex ? ' is-active' : ''}`}
                  onClick={() => setInsightSlideIndex(index)}
                  aria-label={`Go to insight ${index + 1}`}
                />
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {tab === 'overview' && stats && (
        <motion.div
          className="card-grid admin-kpi-grid"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        >
          {overviewStatCards.map((item, index) => (
            <motion.article
              className="card admin-kpi-card"
              key={item.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05, duration: 0.32 }}
            >
              <h3>{item.label}</h3>
              <p>{item.value}</p>
            </motion.article>
          ))}
        </motion.div>
      )}

      {tab === 'overview' && (
        <motion.section
          className="card stack"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: 'easeOut' }}
        >
          <div className="admin-ops-section-head">
            <h3>Operational Alerts</h3>
            <p className="admin-pill">Live commerce risk monitor</p>
          </div>
          <div className="admin-signal-grid">
            <motion.article className="admin-signal-card is-danger" whileHover={{ y: -2 }}>
              <p className="admin-signal-card__label">Failed Payments</p>
              <p className="admin-signal-card__value">{failedPaymentCount}</p>
              <p className="admin-signal-card__meta">Track payment failures and retry nudges quickly.</p>
            </motion.article>

            <motion.article className="admin-signal-card is-warning" whileHover={{ y: -2 }}>
              <p className="admin-signal-card__label">Low Stock Products</p>
              <p className="admin-signal-card__value">{lowStockProducts.length}</p>
              <div className="admin-signal-card__meta">
                {lowStockProducts.slice(0, 3).map((product) => (
                  <p key={product.id}>
                    {product.name} | {product.stockQuantity} left
                  </p>
                ))}
                {lowStockProducts.length === 0 && <p>All active products are above low-stock threshold.</p>}
              </div>
            </motion.article>

            <motion.article className="admin-signal-card is-info" whileHover={{ y: -2 }}>
              <p className="admin-signal-card__label">Pending Returns</p>
              <p className="admin-signal-card__value">{pendingReturnCount}</p>
              <p className="admin-signal-card__meta">Prioritize return workflows to improve customer trust.</p>
              <Link to="/admin/operations" className="admin-signal-link">
                Open Operations
              </Link>
            </motion.article>
          </div>
        </motion.section>
      )}

      {tab === 'overview' && stats && (
        <motion.div
          className="card stack"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        >
          <h3>Order Status Summary</h3>
          <div className="card-grid admin-status-grid">
            {orderStatusCards.map((item, index) => (
              <motion.button
                className={`card admin-status-card admin-status-card--filter${orderStatusFilter === item.status ? ' is-active' : ''}`}
                type="button"
                key={item.label}
                onClick={() => void handleOrderStatusCardClick(item.status)}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04, duration: 0.28 }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
              >
                <span className={`status-badge ${item.className}`}>{item.label}</span>
                <p>{item.value}</p>
              </motion.button>
            ))}
          </div>
        </motion.div>
      )}

      {tab === 'overview' && (
        <motion.div
          className="card stack admin-list-card"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        >
          <h3>Recent Orders</h3>
          {recentOrders.length === 0 ? (
            <p>No recent orders yet.</p>
          ) : (
            recentOrders.map((order, index) => (
              <motion.div
                key={order.id}
                className="admin-list-row"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04, duration: 0.25 }}
              >
                <p>
                  <strong>{order.orderNumber}</strong> | {order.customerName} | {order.customerMobile}
                </p>
                <p>
                  {order.status} | {formatInr(order.totalPaise)} |{' '}
                  {new Date(order.createdAt).toLocaleString('en-IN')}
                </p>
              </motion.div>
            ))
          )}
        </motion.div>
      )}

      {tab === 'products' && (
        <div className="stack">
          <div className="card stack">
            <h3>Homepage Hero Images</h3>
            <p className="admin-product-meta">
              Manage desktop and mobile images for each homepage hero slide. Use portrait-style images for mobile for best fit.
            </p>
            <div className="admin-hover-media-grid">
              {Array.from({ length: HOME_HERO_SLIDE_COUNT }, (_value, index) => {
                const desktopSlideUrl = homeHeroDesktopSlides[index] ?? ''
                const mobileSlideUrl = homeHeroMobileSlides[index] ?? ''
                const previewUrl = mobileSlideUrl || desktopSlideUrl
                return (
                <article className="admin-hover-media-item" key={`home-hero-slide-${index + 1}`}>
                  <div className="admin-hover-media-item__preview">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt={`Homepage hero slide ${index + 1}`}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="admin-product-card__media admin-product-card__media--placeholder">
                        Slide {index + 1}
                      </div>
                    )}
                  </div>
                  <div className="stack" style={{ gap: '0.4rem' }}>
                    <span className="admin-hover-media-badge">Slide {index + 1}</span>
                    <span className="admin-product-meta">Desktop Image URL</span>
                    <input
                      type="url"
                      value={desktopSlideUrl}
                      onChange={(event) => updateHomeHeroSlide(index, event.target.value, 'desktop')}
                      placeholder="https://example.com/hero-desktop.jpg"
                    />
                    <input
                      className="admin-product-file-input"
                      type="file"
                      accept={IMAGE_FILE_ACCEPT}
                      disabled={homeHeroSaving || homeHeroUploadingSlideIndex !== null}
                      onChange={(event) => {
                        void handleHomeHeroSlideUpload(index, 'desktop', event.target.files?.[0] ?? null)
                        event.currentTarget.value = ''
                      }}
                    />
                    <span className="admin-product-meta">Mobile Image URL</span>
                    <input
                      type="url"
                      value={mobileSlideUrl}
                      onChange={(event) => updateHomeHeroSlide(index, event.target.value, 'mobile')}
                      placeholder="https://example.com/hero-mobile.jpg"
                    />
                    <input
                      className="admin-product-file-input"
                      type="file"
                      accept={IMAGE_FILE_ACCEPT}
                      disabled={homeHeroSaving || homeHeroUploadingSlideIndex !== null}
                      onChange={(event) => {
                        void handleHomeHeroSlideUpload(index, 'mobile', event.target.files?.[0] ?? null)
                        event.currentTarget.value = ''
                      }}
                    />
                  </div>
                </article>
                )
              })}
            </div>
            {homeHeroUploadingSlideIndex !== null && (
              <p className="admin-product-meta">
                Uploading {homeHeroUploadingVariant ?? 'desktop'} image for slide {homeHeroUploadingSlideIndex + 1}...
              </p>
            )}
            <button
              className="button brand"
              type="button"
              disabled={homeHeroSaving || homeHeroUploadingSlideIndex !== null}
              onClick={() => void handleSaveHomeHeroSlides()}
            >
              {homeHeroSaving ? 'Saving...' : 'Save Homepage Hero Desktop + Mobile Images'}
            </button>
          </div>

          <div className="card stack">
            <h3>Organic Range Category Images</h3>
            <p className="admin-product-meta">
              Upload or set profile images for each category shown in the homepage Organic Range section.
            </p>
            <div className="admin-hover-media-grid">
              {organicRangeCategoryItems.map((category) => {
                const customImageUrl = organicRangeCategoryProfiles[category.slug] ?? ''
                const previewUrl = customImageUrl || category.defaultImageUrl
                return (
                  <article className="admin-hover-media-item" key={`organic-range-category-${category.slug}`}>
                    <div className="admin-hover-media-item__preview">
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt={`${category.label} category`}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <div className="admin-product-card__media admin-product-card__media--placeholder">
                          {category.label}
                        </div>
                      )}
                    </div>
                    <div className="stack" style={{ gap: '0.4rem' }}>
                      <span className="admin-hover-media-badge">
                        {category.label}
                      </span>
                      <input
                        type="url"
                        value={customImageUrl}
                        onChange={(event) => updateOrganicRangeCategoryProfile(category.slug, event.target.value)}
                        placeholder="https://example.com/category-image.jpg"
                      />
                      <input
                        className="admin-product-file-input"
                        type="file"
                        accept={IMAGE_FILE_ACCEPT}
                        disabled={
                          organicRangeCategoryProfilesSaving ||
                          organicRangeCategoryUploadingSlug !== null
                        }
                        onChange={(event) => {
                          void handleOrganicRangeCategoryProfileUpload(
                            category.slug,
                            event.target.files?.[0] ?? null,
                          )
                          event.currentTarget.value = ''
                        }}
                      />
                      {customImageUrl ? (
                        <button
                          className="button"
                          type="button"
                          onClick={() => updateOrganicRangeCategoryProfile(category.slug, '')}
                          disabled={organicRangeCategoryProfilesSaving || organicRangeCategoryUploadingSlug !== null}
                        >
                          Use Product Image Default
                        </button>
                      ) : null}
                    </div>
                  </article>
                )
              })}
            </div>
            {organicRangeCategoryUploadingSlug && (
              <p className="admin-product-meta">
                Uploading image for{' '}
                {organicRangeCategoryItems.find((item) => item.slug === organicRangeCategoryUploadingSlug)?.label ??
                  toCategoryLabel(organicRangeCategoryUploadingSlug.replace(/-/g, ' '))}
                ...
              </p>
            )}
            <button
              className="button brand"
              type="button"
              disabled={organicRangeCategoryProfilesSaving || organicRangeCategoryUploadingSlug !== null}
              onClick={() => void handleSaveOrganicRangeCategoryProfiles()}
            >
              {organicRangeCategoryProfilesSaving ? 'Saving...' : 'Save Organic Range Category Images'}
            </button>
          </div>

          <div className="card stack">
            <h3>Why Choose Us Feature Photos</h3>
            <p className="admin-product-meta">
              Upload photos for the 4 Why Choose Us cards. On mobile, these cards show as a horizontal swipe row.
            </p>
            <div className="admin-hover-media-grid">
              {WHY_CHOOSE_US_FEATURE_ITEMS.map((feature) => {
                const customImageUrl = whyChooseUsFeatureImages[feature.id] ?? ''
                const previewUrl = customImageUrl || feature.defaultImageUrl
                return (
                  <article className="admin-hover-media-item" key={`why-choose-us-feature-${feature.id}`}>
                    <div className="admin-hover-media-item__preview">
                      <img src={previewUrl} alt={feature.label} loading="lazy" decoding="async" />
                    </div>
                    <div className="stack" style={{ gap: '0.4rem' }}>
                      <span className="admin-hover-media-badge">{feature.label}</span>
                      <input
                        type="url"
                        value={customImageUrl}
                        onChange={(event) => updateWhyChooseUsFeatureImage(feature.id, event.target.value)}
                        placeholder="https://example.com/feature-photo.jpg"
                      />
                      <input
                        className="admin-product-file-input"
                        type="file"
                        accept={IMAGE_FILE_ACCEPT}
                        disabled={whyChooseUsFeatureImagesSaving || whyChooseUsFeatureUploadingId !== null}
                        onChange={(event) => {
                          void handleWhyChooseUsFeatureImageUpload(feature.id, event.target.files?.[0] ?? null)
                          event.currentTarget.value = ''
                        }}
                      />
                      {customImageUrl ? (
                        <button
                          className="button"
                          type="button"
                          onClick={() => updateWhyChooseUsFeatureImage(feature.id, '')}
                          disabled={whyChooseUsFeatureImagesSaving || whyChooseUsFeatureUploadingId !== null}
                        >
                          Use Default Photo
                        </button>
                      ) : null}
                    </div>
                  </article>
                )
              })}
            </div>
            {whyChooseUsFeatureUploadingId && (
              <p className="admin-product-meta">
                Uploading image for {getWhyChooseUsFeatureLabel(whyChooseUsFeatureUploadingId)}...
              </p>
            )}
            <button
              className="button brand"
              type="button"
              disabled={whyChooseUsFeatureImagesSaving || whyChooseUsFeatureUploadingId !== null}
              onClick={() => void handleSaveWhyChooseUsFeatureImages()}
            >
              {whyChooseUsFeatureImagesSaving ? 'Saving...' : 'Save Why Choose Us Feature Photos'}
            </button>
          </div>

          <AdminShopByVideosManager onMessage={setMessage} onError={handleAdminError} />

          <div className="card form-grid admin-product-create">
            <h3>Create Product</h3>
            <input value={newProduct.name} onChange={(e) => setNewProduct((s) => ({ ...s, name: e.target.value }))} placeholder="Product Name" />
            <input value={newProduct.slug} onChange={(e) => setNewProduct((s) => ({ ...s, slug: e.target.value }))} placeholder="Slug (optional)" />
            <select
              value={newProduct.categorySelection}
              onChange={(e) => setNewProduct((s) => ({ ...s, categorySelection: e.target.value }))}
            >
              {availableProductCategories.map((category) => (
                <option key={category} value={category}>
                  {toCategoryLabel(category)}
                </option>
              ))}
              <option value={CUSTOM_CATEGORY_OPTION}>Other (Type New Category)</option>
            </select>
            {newProduct.categorySelection === CUSTOM_CATEGORY_OPTION && (
              <input
                value={newProduct.customCategory}
                onChange={(e) => setNewProduct((s) => ({ ...s, customCategory: e.target.value }))}
                placeholder="Type new category (e.g. flaxseed oil)"
              />
            )}
            <textarea value={newProduct.description} onChange={(e) => setNewProduct((s) => ({ ...s, description: e.target.value }))} placeholder="Description" />
            <input value={newProduct.shortDescription} onChange={(e) => setNewProduct((s) => ({ ...s, shortDescription: e.target.value }))} placeholder="Short Description" />
            <textarea
              value={newProduct.hoverImageUrlsText}
              onChange={(e) => setNewProduct((s) => ({ ...s, hoverImageUrlsText: e.target.value }))}
              placeholder="Hover Media URLs (optional, one per line or comma separated)"
            />
            <label htmlFor="product-image-upload">Product Image</label>
            <input
              id="product-image-upload"
              type="file"
              accept={IMAGE_FILE_ACCEPT}
              placeholder="Upload product image"
              onChange={(e) => {
                handleProductImageSelect(e.target.files?.[0] ?? null)
              }}
            />
            <p className="admin-product-meta">Use clear product images (recommended 1200px+ width in WEBP/AVIF/JPG).</p>
            {selectedImagePreviewUrl && (
              <img
                src={selectedImagePreviewUrl}
                alt="Product upload preview"
                decoding="async"
                style={{ width: '120px', height: '120px', objectFit: 'cover', borderRadius: '8px' }}
              />
            )}
            <label htmlFor="product-hover-image-upload">Hover Media (Upload From Device)</label>
            <input
              id="product-hover-image-upload"
              type="file"
              multiple
              accept={HOVER_MEDIA_FILE_ACCEPT}
              onChange={(e) => {
                handleCreateHoverImageSelect(e.target.files)
              }}
            />
            {selectedHoverImageFiles.length > 0 && (
              <p className="admin-product-meta">
                Hover media selected: {selectedHoverImageFiles.map((file) => file.name).join(', ')}
              </p>
            )}
            <p className="admin-product-meta">
              For smooth playback use MP4/WebM (720p-1080p, up to 20MB) and optimized images.
            </p>
            <select value={newProduct.stockStatus} onChange={(e) => setNewProduct((s) => ({ ...s, stockStatus: e.target.value }))}>
              <option value="" disabled>
                Select Stock Status
              </option>
              <option value="IN_STOCK">In Stock</option>
              <option value="OUT_OF_STOCK">Out Of Stock</option>
            </select>
            <input
              value={newProduct.stockQuantity}
              onChange={(e) => setNewProduct((s) => ({ ...s, stockQuantity: e.target.value }))}
              type="number"
              min={0}
              placeholder="Stock Quantity"
            />
            <input
              value={newProduct.variantLabel}
              onChange={(e) => setNewProduct((s) => ({ ...s, variantLabel: e.target.value }))}
              placeholder="Variant Label (e.g. 1 Litre or 1 Litre x 5)"
            />
            <div className="admin-inline-actions" style={{ alignItems: 'center', gap: '0.9rem' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  cursor: 'pointer',
                  fontSize: '0.84rem',
                  color: '#334155',
                  fontWeight: 500,
                }}
              >
                <input
                  type="checkbox"
                  checked={newProduct.isVaagaySpecial}
                  onChange={(e) => setNewProduct((s) => ({ ...s, isVaagaySpecial: e.target.checked }))}
                  style={{ accentColor: '#f0c040', width: '16px', height: '16px' }}
                />
                Include in Vaagay Special section
              </label>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  cursor: 'pointer',
                  fontSize: '0.84rem',
                  color: '#334155',
                  fontWeight: 500,
                }}
              >
                <input
                  type="checkbox"
                  checked={newProduct.isSpecialCombo}
                  onChange={(e) => setNewProduct((s) => ({ ...s, isSpecialCombo: e.target.checked }))}
                  style={{ accentColor: '#4ecdc4', width: '16px', height: '16px' }}
                />
                Include in Special Combo Offers section
              </label>
            </div>
            {newProduct.isSpecialCombo && (
              <>
                <input
                  value={newProduct.comboPackCount}
                  onChange={(e) => setNewProduct((s) => ({ ...s, comboPackCount: e.target.value }))}
                  type="number"
                  min={2}
                  step={1}
                  placeholder="Combo Pack Count (e.g. 5)"
                />
                <p className="admin-product-meta">
                  Combo tip: set Variant Label as "1 Litre", Pack Count as 5, and Discount Price as 500 for a
                  "1 Litre x 5" offer shown on Home - Special Combo Offers.
                </p>
              </>
            )}
            <input value={newProduct.quantityMl} onChange={(e) => setNewProduct((s) => ({ ...s, quantityMl: e.target.value }))} type="number" placeholder="Quantity (ml)" />
            <input
              value={newProduct.actualPricePaise}
              onChange={(e) => setNewProduct((s) => ({ ...s, actualPricePaise: e.target.value }))}
              type="number"
              min={0}
              placeholder="Actual Price (INR)"
            />
            <input
              value={newProduct.discountPricePaise}
              onChange={(e) => setNewProduct((s) => ({ ...s, discountPricePaise: e.target.value }))}
              type="number"
              min={1}
              placeholder="Discount Price (INR)"
            />
            <button
              className="button brand"
              type="button"
              disabled={creatingProduct || imageUploadPending}
              onClick={() => void handleCreateProduct()}
            >
              {creatingProduct ? 'Creating...' : imageUploadPending ? 'Uploading images...' : 'Create Product'}
            </button>
          </div>

          <div className="card-grid admin-products-grid">
            {products.map((product) => (
              <article className="card stack admin-product-card" key={product.id}>
                {(() => {
                  const draft = productEditDrafts[product.id]
                  const discountPricePaise = draft?.discountPricePaise
                    ? rupeeInputToPaise(draft.discountPricePaise)
                    : (product.variants[0]?.pricePaise ?? 0)
                  const actualPricePaise = draft?.actualPricePaise
                    ? rupeeInputToPaise(draft.actualPricePaise)
                    : (product.variants[0]?.comparePaise ?? 0)
                  const discountPercent = calculateDiscountPercent(
                    actualPricePaise > 0 ? actualPricePaise : null,
                    discountPricePaise,
                  )
                  const hoverMediaUrls = Array.from(
                    new Set((product.hoverImageUrls ?? []).filter((url) => Boolean(url) && url !== product.imageUrl)),
                  )
                  const hoverVideoCount = hoverMediaUrls.filter((url) => isHoverVideoUrl(url)).length
                  const hoverImageCount = hoverMediaUrls.length - hoverVideoCount
                  return (
                    <>
                <div className="admin-product-card__media-wrap">
                  {product.imageUrl ? (
                    <img
                      className="admin-product-card__media"
                      src={product.imageUrl}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="admin-product-card__media admin-product-card__media--placeholder">No product image</div>
                  )}
                </div>
                <div className="admin-product-card__header">
                  <h3 className="admin-product-card__title">{product.name}</h3>
                  <p className="admin-product-card__slug">{product.slug || 'slug not set'}</p>
                </div>
                <div className="admin-product-card__meta-group">
                  <p className="admin-product-meta">
                    Category: {toCategoryLabel(product.category ?? 'uncategorized')}
                  </p>
                  <p className="admin-product-meta">
                    Status: {product.stockStatus} | Active: {product.isActive ? 'Yes' : 'No'} | Stock Left:{' '}
                    {product.stockQuantity}
                  </p>
                  <p className="admin-product-meta">
                    Hover media: {hoverMediaUrls.length} (Images: {hoverImageCount}, Videos: {hoverVideoCount})
                  </p>
                  <p className="admin-product-price">
                    {actualPricePaise > 0 && <span className="admin-product-price__mrp">{formatInr(actualPricePaise)}</span>}
                    <strong className="admin-product-price__sale">
                      {discountPricePaise > 0 ? formatInr(discountPricePaise) : '-'}
                    </strong>
                    {discountPercent > 0 && <span className="admin-product-price__off">{discountPercent}% OFF</span>}
                  </p>
                </div>
                <div className="admin-product-fields">
                  <input
                    type="number"
                    min={0}
                    value={productEditDrafts[product.id]?.actualPricePaise ?? ''}
                    onChange={(e) =>
                      setProductEditDrafts((current) => ({
                        ...current,
                        [product.id]: { ...(current[product.id] ?? { discountPricePaise: '0', actualPricePaise: '', stockQuantity: '0' }), actualPricePaise: e.target.value },
                      }))
                    }
                    placeholder="Actual Price (INR)"
                  />
                  <input
                    type="number"
                    min={1}
                    value={productEditDrafts[product.id]?.discountPricePaise ?? ''}
                    onChange={(e) =>
                      setProductEditDrafts((current) => ({
                        ...current,
                        [product.id]: { ...(current[product.id] ?? { discountPricePaise: '0', actualPricePaise: '', stockQuantity: '0' }), discountPricePaise: e.target.value },
                      }))
                    }
                    placeholder="Discount Price (INR)"
                  />
                  <input
                    type="number"
                    min={0}
                    value={productEditDrafts[product.id]?.stockQuantity ?? ''}
                    onChange={(e) =>
                      setProductEditDrafts((current) => ({
                        ...current,
                        [product.id]: { ...(current[product.id] ?? { discountPricePaise: '0', actualPricePaise: '', stockQuantity: '0' }), stockQuantity: e.target.value },
                      }))
                    }
                    placeholder="Stock Quantity"
                  />
                </div>
                <div className="admin-product-actions">
                  <button className="button brand" type="button" onClick={() => void handleProductCommercialUpdate(product)}>
                    Save Price/Stock
                  </button>
                  {product.isActive ? (
                    <button className="button" type="button" onClick={() => void handleProductActiveToggle(product, false)}>
                      Deactivate
                    </button>
                  ) : (
                    <button className="button brand" type="button" onClick={() => void handleProductActiveToggle(product, true)}>
                      Activate
                    </button>
                  )}
                  <button className="button" type="button" onClick={() => void handleProductDelete(product.id)}>
                    Delete Permanently
                  </button>
                </div>
                <div style={{ display: 'flex', gap: '1rem', padding: '0.625rem 0', flexWrap: 'wrap' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontSize: '0.82rem', color: product.isVaagaySpecial ? '#f0c040' : '#aaa', fontWeight: product.isVaagaySpecial ? 600 : 400 }}>
                    <input
                      type="checkbox"
                      checked={product.isVaagaySpecial}
                      onChange={(e) => void handleProductTagToggle(product, 'isVaagaySpecial', e.target.checked)}
                      style={{ accentColor: '#f0c040', width: '16px', height: '16px' }}
                    />
                    ⭐ Vaagay Special
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontSize: '0.82rem', color: product.isSpecialCombo ? '#4ecdc4' : '#aaa', fontWeight: product.isSpecialCombo ? 600 : 400 }}>
                    <input
                      type="checkbox"
                      checked={product.isSpecialCombo}
                      onChange={(e) => void handleProductTagToggle(product, 'isSpecialCombo', e.target.checked)}
                      style={{ accentColor: '#4ecdc4', width: '16px', height: '16px' }}
                    />
                    🎁 Special Combo
                  </label>
                </div>
                {hoverMediaUrls.length > 0 && (
                  <div className="admin-hover-media-grid">
                    {hoverMediaUrls.map((mediaUrl, mediaIndex) => {
                      const isVideoMedia = isHoverVideoUrl(mediaUrl)
                      return (
                        <div className="admin-hover-media-item" key={`${product.id}-${mediaIndex}-${mediaUrl}`}>
                          <div className="admin-hover-media-item__preview">
                            {isVideoMedia ? (
                              <video src={mediaUrl} controls preload="metadata" />
                            ) : (
                              <img src={mediaUrl} alt={`${product.name} hover ${mediaIndex + 1}`} loading="lazy" decoding="async" />
                            )}
                          </div>
                          <div className="admin-hover-media-item__meta">
                            <span className={`admin-hover-media-badge${isVideoMedia ? ' is-video' : ' is-image'}`}>
                              {isVideoMedia ? 'Video' : 'Image'}
                            </span>
                            <button
                              className="button"
                              type="button"
                              disabled={
                                productHoverMediaRemoving[product.id] ||
                                productHoverImageUploading[product.id] ||
                                productImageUploading[product.id]
                              }
                              onClick={() => void handleExistingProductHoverMediaDelete(product, mediaUrl)}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
                <input
                  className="admin-product-file-input"
                  type="file"
                  accept={IMAGE_FILE_ACCEPT}
                  disabled={
                    productImageUploading[product.id] ||
                    productHoverImageUploading[product.id] ||
                    productHoverMediaRemoving[product.id]
                  }
                  onChange={(e) => {
                    void handleExistingProductImageUpload(product, e.target.files?.[0] ?? null)
                    e.currentTarget.value = ''
                  }}
                />
                {productImageUploading[product.id] && <p>Updating image...</p>}
                <input
                  className="admin-product-file-input"
                  type="file"
                  multiple
                  accept={HOVER_MEDIA_FILE_ACCEPT}
                  disabled={
                    productHoverImageUploading[product.id] ||
                    productImageUploading[product.id] ||
                    productHoverMediaRemoving[product.id]
                  }
                  onChange={(e) => {
                    void handleExistingProductHoverImageUpload(product, e.target.files)
                    e.currentTarget.value = ''
                  }}
                />
                {productHoverImageUploading[product.id] && <p>Updating hover media...</p>}
                {productHoverMediaRemoving[product.id] && <p>Updating hover media list...</p>}
                    </>
                  )
                })()}
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="stack">
          <div className="card form-grid admin-order-filters-panel">
            <h3>Order Filters</h3>
            <input
              className="admin-order-filters-panel__search"
              value={orderQuery}
              onChange={(e) => setOrderQuery(e.target.value)}
              placeholder="Search by order no / customer / mobile / email"
            />
            <select className="admin-order-filters-panel__status" value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="PAID">Paid</option>
              <option value="PACKED">Packed</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <select className="admin-order-filters-panel__sort" value={orderSort} onChange={(e) => setOrderSort(e.target.value as 'newest' | 'oldest')}>
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
            <input className="admin-order-filters-panel__from" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            <input className="admin-order-filters-panel__to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            <div className="admin-order-filters-panel__actions">
              <button className="button" type="button" onClick={() => void loadOrders()}>Apply Filters</button>
              <button
                className="button"
                type="button"
                onClick={() => {
                  const clearedQuery = ''
                  const clearedStatus = ''
                  const clearedSort: 'newest' | 'oldest' = 'newest'
                  const clearedFrom = ''
                  const clearedTo = ''
                  setOrderQuery('')
                  setOrderStatusFilter('')
                  setOrderSort('newest')
                  setDateFrom('')
                  setDateTo('')
                  void loadOrdersWith({
                    query: clearedQuery,
                    status: clearedStatus,
                    sort: clearedSort,
                    from: clearedFrom,
                    to: clearedTo,
                  })
                }}
              >
                Reset Filters
              </button>
              <button className="button brand" type="button" onClick={() => void openOrderCsvExport()}>Export CSV</button>
            </div>
          </div>

          <div className="card-grid">
            {orders.length === 0 && <p>No orders found for the selected filters.</p>}
            {orders.map((order) => {
              const transactionId = getTransactionId(order.payments)
              const previewItems = order.items.slice(0, 3)
              return (
                <article className="card stack admin-order-card" key={order.id}>
                  <h3>{order.orderNumber}</h3>
                  <p>
                    <strong>{order.customerName}</strong> | {order.customerMobile} | {order.customerEmail}
                  </p>
                  {previewItems.length > 0 && (
                    <div className="admin-order-items-preview">
                      {previewItems.map((item) => (
                        <article className="admin-order-item-chip" key={item.id}>
                          <div className="admin-order-item-chip__media" aria-hidden="true">
                            {item.productImageUrl ? (
                              <img src={item.productImageUrl} alt="" loading="lazy" decoding="async" />
                            ) : (
                              <span>{item.productName.charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          <div className="admin-order-item-chip__copy">
                            <strong>{item.productName}</strong>
                            <span>
                              {item.variantLabel} x {item.quantity}
                            </span>
                          </div>
                        </article>
                      ))}
                      {order.items.length > previewItems.length && (
                        <p className="admin-order-items-more">
                          +{order.items.length - previewItems.length} more item
                          {order.items.length - previewItems.length === 1 ? '' : 's'}
                        </p>
                      )}
                    </div>
                  )}
                  <p>Total: {formatInr(order.totalPaise)} | Status: {order.status}</p>
                  <p>Placed: {new Date(order.createdAt).toLocaleString('en-IN')}</p>
                  <p>
                    <strong>Transaction ID:</strong> {transactionId ?? 'Not available'}
                  </p>
                  <details>
                    <summary>Order Details</summary>
                    <div className="stack">
                      <p>
                        <strong>Address:</strong> {order.addressLine1}
                        {order.addressLine2 ? `, ${order.addressLine2}` : ''} {order.landmark ? `, ${order.landmark}` : ''},{' '}
                        {order.city}, {order.district}, {order.state} - {order.pincode}
                      </p>
                      <p>
                        <strong>Totals:</strong> Subtotal {formatInr(order.subtotalPaise)} | Offer Discount{' '}
                        {formatInr(-(order.offerDiscountPaise ?? 0))} | GST {formatInr(order.gstPaise)} | Shipping{' '}
                        {formatInr(order.shippingPaise)} | Grand Total {formatInr(order.totalPaise)}
                      </p>
                      {order.notes && (
                        <p>
                          <strong>Notes:</strong> {order.notes}
                        </p>
                      )}
                      <div>
                        <strong>Items:</strong>
                        {order.items.map((item) => (
                          <p key={item.id}>
                            {item.productName} ({item.variantLabel}) x {item.quantity} = {formatInr(item.lineTotalPaise)}
                          </p>
                        ))}
                      </div>
                      <div>
                        <strong>Payment:</strong>
                        {order.payments.length === 0 && <p>No payment record</p>}
                        {order.payments.map((payment) => (
                          <p key={payment.id}>
                            {payment.provider} | {payment.status} | {formatInr(payment.amountPaise)}
                            {payment.providerPaymentId && !payment.providerPaymentId.startsWith('pending_')
                              ? ` | Transaction ID: ${payment.providerPaymentId}`
                              : ''}
                            {payment.paidAt ? ` | Paid at ${new Date(payment.paidAt).toLocaleString('en-IN')}` : ''}
                          </p>
                        ))}
                      </div>
                    </div>
                  </details>
                  <select defaultValue={order.status} onChange={(e) => void handleStatusChange(order.id, e.target.value as OrderStatus)}>
                    <option value="PENDING">Pending</option>
                    <option value="PAID">Paid</option>
                    <option value="PACKED">Packed</option>
                    <option value="SHIPPED">Shipped</option>
                    <option value="DELIVERED">Delivered</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                  <input
                    value={trackingInput[order.id] ?? order.courierTrackingUrl ?? ''}
                    onChange={(e) => setTrackingInput((s) => ({ ...s, [order.id]: e.target.value }))}
                    placeholder="Order ID"
                  />
                  <button className="button" type="button" onClick={() => void handleTrackingSave(order)}>Save Order ID</button>
                  {order.cancellationRequestedAt && (
                    <div className="admin-inline-actions">
                      <button className="button" type="button" onClick={() => void handleCancellationDecision(order.id, 'APPROVE')}>Approve Cancel</button>
                      <button className="button" type="button" onClick={() => void handleCancellationDecision(order.id, 'REJECT')}>Reject Cancel</button>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'logs' && (
        <div className="card stack admin-list-card">
          <h3>Audit Logs</h3>
          {logs.map((log) => (
            <div key={log.id} className="admin-list-row">
              <p>
                <strong>{log.action}</strong> | {log.entityType} | {log.entityId ?? '-'}
              </p>
              <p>
                {log.adminUser?.name ?? 'System'} | {new Date(log.createdAt).toLocaleString('en-IN')}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

