import { notifyUserAuthExpired } from './auth-session'
import { SHOP_BY_VIDEOS_SEED } from '../data/shop-by-videos-seed'
import { getSortedActiveVideos, normalizeDurationLabel, type ShopVideoItem } from '../types/shop-video'

export type ProductVariant = {
  id: string
  label: string
  quantityMl: number | null
  pricePaise: number
  comparePaise: number | null
}

export type Product = {
  id: string
  slug: string
  name: string
  category: string | null
  description: string
  shortDescription: string | null
  imageUrl: string | null
  hoverImageUrls: string[]
  averageRating: number | null
  reviewCount: number
  stockStatus: 'IN_STOCK' | 'OUT_OF_STOCK' | string
  stockQuantity: number
  isVaagaySpecial?: boolean
  isSpecialCombo?: boolean
  soldCount?: number
  variants: ProductVariant[]
}

export type TopReview = {
  id: string
  rating: number
  comment: string
  mediaUrls: string[]
  createdAt: string
  product: {
    id: string
    name: string
    slug: string
  }
  user: {
    id: string
    name: string
    avatarUrl: string
    orderCount: number
  }
}

export type ReviewSummary = {
  totalReviews: number
  fiveStarReviews: number
}

export type EligibleReviewProduct = {
  productId: string
  productName: string
  productSlug: string
  orderNumber: string
  variantLabel: string
  alreadyReviewed: boolean
}

const baseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000'
export const apiBaseUrl = baseUrl

export type HomeHeroSlidesConfig = {
  desktopSlides: string[]
  mobileSlides: string[]
}

const isValidHttpUrl = (value: string) => {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

const isValidProductLink = (value: string) => {
  if (!value.trim()) return false
  if (value.startsWith('/')) return true
  return isValidHttpUrl(value)
}

const normalizeShopVideoItems = (videos: unknown) => {
  if (!Array.isArray(videos)) return getSortedActiveVideos(SHOP_BY_VIDEOS_SEED)

  const usedIds = new Set<string>()
  const normalized = videos
    .map((raw, index) => {
      const entry = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null
      if (!entry) return null

      const title = typeof entry.title === 'string' ? entry.title.trim() : ''
      const thumbnail = typeof entry.thumbnail === 'string' ? entry.thumbnail.trim() : ''
      const videoUrl = typeof entry.videoUrl === 'string' ? entry.videoUrl.trim() : ''
      if (!title || !thumbnail || !videoUrl || !isValidHttpUrl(thumbnail) || !isValidHttpUrl(videoUrl)) {
        return null
      }

      let id = typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : `shop-video-${index + 1}`
      if (usedIds.has(id)) id = `${id}-${index + 1}`
      usedIds.add(id)

      const sortOrder =
        typeof entry.sortOrder === 'number' && Number.isFinite(entry.sortOrder)
          ? Math.max(0, Math.floor(entry.sortOrder))
          : index + 1

      const createdAt =
        typeof entry.createdAt === 'string' && entry.createdAt.trim()
          ? entry.createdAt
          : new Date().toISOString()
      const updatedAt =
        typeof entry.updatedAt === 'string' && entry.updatedAt.trim()
          ? entry.updatedAt
          : createdAt
      const normalizedSources = Array.isArray(entry.videoSources)
        ? entry.videoSources.filter((source): source is string => typeof source === 'string' && source.trim().length > 0)
        : []

      const normalizedVideo: ShopVideoItem = {
        id,
        title,
        description: typeof entry.description === 'string' ? entry.description.trim() : '',
        thumbnail,
        videoUrl,
        duration: normalizeDurationLabel(typeof entry.duration === 'string' ? entry.duration : '', '00:30'),
        category: typeof entry.category === 'string' ? entry.category.trim() : '',
        productName: typeof entry.productName === 'string' ? entry.productName.trim() : undefined,
        productPrice:
          typeof entry.productPrice === 'number' && Number.isFinite(entry.productPrice) && entry.productPrice > 0
            ? Math.round(entry.productPrice * 100) / 100
            : undefined,
        productImage:
          typeof entry.productImage === 'string' && isValidHttpUrl(entry.productImage.trim())
            ? entry.productImage.trim()
            : undefined,
        productImages: Array.isArray(entry.productImages)
          ? entry.productImages.filter((src): src is string => typeof src === 'string' && isValidHttpUrl(src.trim())).map(src => src.trim())
          : typeof entry.productImages === 'string' && isValidHttpUrl(entry.productImages.trim())
            ? [entry.productImages.trim()]
            : undefined,
        productDescription: typeof entry.productDescription === 'string' ? entry.productDescription.trim() : undefined,
        productUrl:
          typeof entry.productUrl === 'string' && isValidProductLink(entry.productUrl.trim())
            ? entry.productUrl.trim()
            : undefined,
        isActive: typeof entry.isActive === 'boolean' ? entry.isActive : true,
        sortOrder,
        createdAt,
        updatedAt,
      }
      if (normalizedSources.length > 0) {
        normalizedVideo.videoSources = normalizedSources
      }
      return normalizedVideo
    })
    .filter((video): video is ShopVideoItem => Boolean(video))

  return normalized.length > 0 ? getSortedActiveVideos(normalized) : getSortedActiveVideos(SHOP_BY_VIDEOS_SEED)
}

export const fetchHomeHeroSlides = async () => {
  const response = await fetch(`${baseUrl}/api/site/home-hero-slides`)
  const data = (await response.json().catch(() => null)) as
    | { slides?: string[]; desktopSlides?: string[]; mobileSlides?: string[]; message?: string }
    | null
  if (!response.ok) {
    throw new Error(data?.message ?? 'Unable to load homepage hero slides')
  }

  const normalizeSlides = (value: unknown) =>
    Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []

  const desktopSlides = normalizeSlides(data?.desktopSlides).length > 0 ? normalizeSlides(data?.desktopSlides) : normalizeSlides(data?.slides)
  const mobileSlides =
    normalizeSlides(data?.mobileSlides).length > 0 ? normalizeSlides(data?.mobileSlides) : desktopSlides

  return {
    desktopSlides,
    mobileSlides,
  } satisfies HomeHeroSlidesConfig
}

export const fetchOrganicRangeCategoryProfiles = async () => {
  const response = await fetch(`${baseUrl}/api/site/organic-range-category-profiles`)
  const data = (await response.json().catch(() => null)) as
    | { profiles?: Record<string, string>; message?: string }
    | null
  if (!response.ok) {
    throw new Error(data?.message ?? 'Unable to load organic range category profiles')
  }

  if (!data?.profiles || typeof data.profiles !== 'object') {
    return {} as Record<string, string>
  }

  const normalized: Record<string, string> = {}
  for (const [categorySlug, imageUrl] of Object.entries(data.profiles)) {
    if (typeof categorySlug !== 'string' || typeof imageUrl !== 'string') continue
    const slug = categorySlug.trim().toLowerCase()
    const url = imageUrl.trim()
    if (!slug || !url) continue
    normalized[slug] = url
  }
  return normalized
}

export const fetchWhyChooseUsFeatureImages = async () => {
  const response = await fetch(`${baseUrl}/api/site/why-choose-us-feature-images`)
  const data = (await response.json().catch(() => null)) as
    | { images?: Record<string, string>; message?: string }
    | null
  if (!response.ok) {
    throw new Error(data?.message ?? 'Unable to load Why Choose Us feature images')
  }

  if (!data?.images || typeof data.images !== 'object') {
    return {} as Record<string, string>
  }

  const normalized: Record<string, string> = {}
  for (const [featureId, imageUrl] of Object.entries(data.images)) {
    if (typeof featureId !== 'string' || typeof imageUrl !== 'string') continue
    const id = featureId.trim().toLowerCase()
    const url = imageUrl.trim()
    if (!id || !url) continue
    normalized[id] = url
  }
  return normalized
}

export const fetchShopByVideos = async () => {
  const response = await fetch(`${baseUrl}/api/site/shop-by-videos`)
  const data = (await response.json().catch(() => null)) as
    | { videos?: unknown; message?: string }
    | null
  if (!response.ok) {
    throw new Error(data?.message ?? 'Unable to load Shop By Videos')
  }
  return normalizeShopVideoItems(data?.videos)
}

export const formatRupees = (paise: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(paise / 100)

export const fetchProducts = async (params?: {
  q?: string
  category?: string
  inStock?: boolean
  sort?: 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'rating_desc'
}) => {
  const query = new URLSearchParams()
  if (params?.q) query.set('q', params.q)
  if (params?.category) query.set('category', params.category)
  if (typeof params?.inStock === 'boolean') query.set('inStock', String(params.inStock))
  if (params?.sort) query.set('sort', params.sort)

  const response = await fetch(`${baseUrl}/api/products${query.toString() ? `?${query.toString()}` : ''}`)
  if (!response.ok) {
    throw new Error('Unable to load products')
  }
  const data = (await response.json()) as { products: Product[] }
  return data.products
}

export type DeliverySlot = {
  id: string
  label: string
  startTime: string
  endTime: string
}

export const fetchDeliveryOptions = async (pincode: string) => {
  const response = await fetch(`${baseUrl}/api/orders/delivery-options?pincode=${encodeURIComponent(pincode)}`)
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { message?: string } | null
    throw new Error(data?.message ?? 'Unable to load delivery options')
  }
  return (await response.json()) as { serviceable: boolean; slots: DeliverySlot[]; availableDates: string[] }
}

export const fetchTopReviews = async () => {
  const response = await fetch(`${baseUrl}/api/reviews/top`)
  if (!response.ok) {
    throw new Error('Unable to load reviews')
  }
  const data = (await response.json()) as { reviews: TopReview[]; summary?: ReviewSummary }
  return {
    reviews: data.reviews,
    summary: data.summary ?? {
      totalReviews: data.reviews.length,
      fiveStarReviews: data.reviews.filter((review) => review.rating === 5).length,
    },
  }
}

export const fetchEligibleReviewProducts = async (token: string) => {
  const response = await fetch(`${baseUrl}/api/reviews/my-eligible-products`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
  const data = await parseJsonPayload<{ message?: string; products: EligibleReviewProduct[] }>(response)
  if (response.status === 401) {
    resolveAuthFailure(data?.message)
  }
  if (!response.ok) {
    throw new Error(data?.message ?? 'Unable to load eligible products for review')
  }
  return data?.products ?? []
}

export const uploadReviewMedia = async (token: string, file: File) => {
  const formData = new FormData()
  formData.append('media', file)
  const response = await fetch(`${baseUrl}/api/reviews/upload-media`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  })
  const data = await parseJsonPayload<{ message?: string; mediaUrl: string }>(response)
  if (response.status === 401) {
    resolveAuthFailure(data?.message)
  }
  if (!response.ok) {
    throw new Error(data?.message ?? 'Unable to upload media')
  }
  return data?.mediaUrl ?? ''
}

export const submitProductReview = async (
  token: string,
  payload: { productId: string; rating: number; comment: string; mediaUrls: string[] },
) => {
  const response = await fetch(`${baseUrl}/api/reviews`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  })
  const data = await parseJsonPayload<{ message?: string }>(response)
  if (response.status === 401) {
    resolveAuthFailure(data?.message)
  }
  if (!response.ok) {
    throw new Error(data?.message ?? 'Unable to submit review')
  }
  return response.json()
}

export const subscribeToNewsletter = async (email: string) => {
  const response = await fetch(`${baseUrl}/api/newsletter/subscribe`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ email }),
  })

  const data = (await response.json().catch(() => null)) as { message?: string } | null
  if (!response.ok) {
    throw new Error(data?.message ?? 'Unable to subscribe right now')
  }

  return data?.message ?? 'Subscribed successfully'
}

export type WishlistItem = {
  variantId: string
  addedAt: string
  variant: ProductVariant
  product: {
    id: string
    slug: string
    name: string
    imageUrl: string | null
    stockStatus: string
    stockQuantity: number
  }
}

export type SavedForLaterItem = {
  variantId: string
  quantity: number
  updatedAt: string
  variant: ProductVariant
  product: {
    id: string
    slug: string
    name: string
    imageUrl: string | null
    stockStatus: string
    stockQuantity: number
  }
}

export class ApiUnauthorizedError extends Error {
  constructor(message = 'Session expired. Please login again.') {
    super(message)
    this.name = 'ApiUnauthorizedError'
  }
}

const parseJsonPayload = async <T>(response: Response) => {
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    return null
  }
  return (await response.json().catch(() => null)) as T | null
}

const resolveAuthFailure = (message?: string) => {
  notifyUserAuthExpired()
  throw new ApiUnauthorizedError(message ?? 'Session expired. Please login again.')
}

const authJson = async <T>(token: string, path: string, init?: RequestInit) => {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  })
  const data = (await parseJsonPayload<{ message?: string } & T>(response)) ?? null
  if (response.status === 401) {
    resolveAuthFailure(data?.message)
  }
  if (!response.ok) {
    throw new Error(data?.message ?? 'Request failed')
  }
  return (data ?? ({} as T)) as T
}

export const fetchWishlist = async (token: string) => {
  const data = await authJson<{ items: WishlistItem[] }>(token, '/api/users/wishlist')
  return data.items
}

export const addToWishlist = async (token: string, variantId: string) => {
  await authJson<{ message: string }>(token, '/api/users/wishlist', {
    method: 'POST',
    body: JSON.stringify({ variantId }),
  })
}

export const removeFromWishlist = async (token: string, variantId: string) => {
  const response = await fetch(`${baseUrl}/api/users/wishlist/${encodeURIComponent(variantId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
  if (response.status === 401) {
    const data = await parseJsonPayload<{ message?: string }>(response)
    resolveAuthFailure(data?.message)
  }
  if (!response.ok) {
    const data = await parseJsonPayload<{ message?: string }>(response)
    throw new Error(data?.message ?? 'Unable to remove item from wishlist')
  }
}

export const fetchSavedForLater = async (token: string) => {
  const data = await authJson<{ items: SavedForLaterItem[] }>(token, '/api/users/saved-for-later')
  return data.items
}

export const saveForLater = async (token: string, variantId: string, quantity = 1) => {
  await authJson<{ message: string }>(token, '/api/users/saved-for-later', {
    method: 'POST',
    body: JSON.stringify({ variantId, quantity }),
  })
}

export const updateSavedForLaterQuantity = async (token: string, variantId: string, quantity: number) => {
  await authJson<{ message: string }>(token, `/api/users/saved-for-later/${encodeURIComponent(variantId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  })
}

export const removeSavedForLater = async (token: string, variantId: string) => {
  const response = await fetch(`${baseUrl}/api/users/saved-for-later/${encodeURIComponent(variantId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
  if (response.status === 401) {
    const data = await parseJsonPayload<{ message?: string }>(response)
    resolveAuthFailure(data?.message)
  }
  if (!response.ok) {
    const data = await parseJsonPayload<{ message?: string }>(response)
    throw new Error(data?.message ?? 'Unable to remove saved item')
  }
}

export type UserReturnRequest = {
  id: string
  orderId: string
  reason: string
  details: string | null
  status: string
  refundStatus: string
  adminNote: string | null
  trackingCode: string | null
  pickupDate: string | null
  createdAt: string
  order: {
    orderNumber: string
    status: string
    totalPaise: number
    createdAt: string
  }
}

export const fetchUserOrders = async <T>(token: string) => {
  const data = await authJson<{ orders: T[] }>(token, '/api/users/orders')
  return data.orders
}

export const fetchUserReturnRequests = async (token: string) => {
  const data = await authJson<{ requests: UserReturnRequest[] }>(token, '/api/users/returns')
  return data.requests
}

export const createReturnRequest = async (
  token: string,
  orderNumber: string,
  payload: { reason: string; details?: string },
) => {
  await authJson<{ request: unknown }>(token, `/api/users/orders/${encodeURIComponent(orderNumber)}/returns`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export type LoyaltyResponse = {
  loyalty: {
    points: number
    referralCode: string
    ledgerEntries: Array<{
      id: string
      pointsDelta: number
      balanceAfter: number
      reason: string
      createdAt: string
    }>
    referralEvents: Array<{
      id: string
      code: string
      rewardPoints: number
      referrerUserId: string
      referredUserId: string
      createdAt: string
    }>
  }
}

export const fetchLoyalty = async (token: string) => authJson<LoyaltyResponse>(token, '/api/users/loyalty')

export const subscribeBackInStock = async (productId: string, email: string) => {
  const response = await fetch(`${baseUrl}/api/products/id/${encodeURIComponent(productId)}/back-in-stock-subscribe`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({ email }),
  })
  const data = (await response.json().catch(() => null)) as { message?: string } | null
  if (!response.ok) {
    throw new Error(data?.message ?? 'Unable to subscribe for back-in-stock updates')
  }
  return data?.message ?? 'Subscribed successfully'
}

export const sendCartHeartbeat = async (token: string, payload: { itemsCount: number; subtotalPaise: number }) => {
  await authJson<{ ok: boolean }>(token, '/api/users/cart/heartbeat', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export type UserSignupPayload = {
  name: string
  email: string
  mobile: string
  password: string
  referralCode?: string
}

export type UserLoginPayload = {
  email: string
  password: string
}

export type AuthenticatedUser = {
  id: string
  name: string
  email: string
  mobile: string | null
  avatarUrl: string | null
}

export type LoginResponse = {
  token: string
  user: AuthenticatedUser
}

export const signupUser = async (payload: UserSignupPayload) => {
  const response = await fetch(`${baseUrl}/api/users/signup`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      ...payload,
      confirmPassword: payload.password,
    }),
  })

  const data = await parseJsonPayload<{ message?: string; user?: AuthenticatedUser }>(response)
  if (!response.ok) {
    throw new Error(data?.message ?? 'Unable to create account')
  }

  return {
    message: data?.message ?? 'Account created successfully',
    user: data?.user ?? null,
  }
}

export const loginUser = async (payload: UserLoginPayload) => {
  const response = await fetch(`${baseUrl}/api/users/login`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await parseJsonPayload<{ message?: string; token?: string; user?: AuthenticatedUser }>(response)
  if (!response.ok || !data?.token || !data.user) {
    throw new Error(data?.message ?? 'Unable to login')
  }

  return {
    token: data.token,
    user: data.user,
  } satisfies LoginResponse
}

export const fetchCurrentUser = async (token: string) => {
  const data = await authJson<{
    user: AuthenticatedUser & { loyaltyPoints?: number }
    loyalty?: { points: number; referralCode: string }
  }>(token, '/api/users/me')
  return data
}

export const fetchProductBySlug = async (slug: string) => {
  const response = await fetch(`${baseUrl}/api/products/${encodeURIComponent(slug)}`)
  const data = await parseJsonPayload<{ message?: string; product?: Product }>(response)
  if (!response.ok || !data?.product) {
    throw new Error(data?.message ?? 'Unable to load product')
  }
  return data.product
}

export const fetchSimilarProducts = async (slug: string) => {
  const response = await fetch(`${baseUrl}/api/products/${encodeURIComponent(slug)}/similar`)
  const data = await parseJsonPayload<{ message?: string; products?: Product[] }>(response)
  if (!response.ok) {
    throw new Error(data?.message ?? 'Unable to load similar products')
  }
  return data?.products ?? []
}

export type CheckoutIntentItem = {
  variantId: string
  quantity: number
}

export type CheckoutIntentPayload = {
  customerName: string
  customerMobile: string
  customerEmail: string
  addressLine1: string
  addressLine2?: string
  landmark?: string
  city: string
  district: string
  state: string
  pincode: string
  referralCode?: string
  items: CheckoutIntentItem[]
}

export type CheckoutIntentResponse = {
  orderId: string
  orderNumber: string
  amountPaise: number
  subtotalPaise: number
  offerDiscountPaise: number
  referralDiscountPaise: number
  gstPaise: number
  shippingPaise: number
  currency: string
  razorpayOrderId: string
  razorpayKeyId: string
}

export const createCheckoutIntent = async (token: string, payload: CheckoutIntentPayload) => {
  return authJson<CheckoutIntentResponse>(token, '/api/orders/checkout-intent', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export type AbandonCheckoutIntentResponse = {
  message: string
  status: string
}

export const abandonCheckoutIntent = async (token: string, orderId: string, reason?: string) =>
  authJson<AbandonCheckoutIntentResponse>(token, `/api/orders/checkout-intent/${encodeURIComponent(orderId)}/abandon`, {
    method: 'POST',
    body: JSON.stringify(reason ? { reason } : {}),
  })

export type CheckoutPaymentVerifyPayload = {
  orderId: string
  razorpayOrderId: string
  razorpayPaymentId: string
  razorpaySignature: string
}

export type CheckoutPaymentVerifyResponse = {
  message: string
  orderId: string
  orderNumber: string
  status: string
}

export const verifyCheckoutPayment = async (token: string, payload: CheckoutPaymentVerifyPayload) =>
  authJson<CheckoutPaymentVerifyResponse>(token, '/api/payments/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export type TrackedOrder = {
  id: string
  orderNumber: string
  customerName: string
  customerMobile: string
  customerEmail: string
  status: string
  refundStatus: string
  cancellationReason: string | null
  cancellationRequestedAt: string | null
  courierTrackingUrl: string | null
  deliverySlotLabel: string | null
  createdAt: string
  items: Array<{
    id: string
    productName: string
    variantLabel: string
    quantity: number
    lineTotalPaise: number
  }>
}

export const trackOrder = async (orderNumber: string, mobile: string) => {
  const response = await fetch(
    `${baseUrl}/api/orders/track/${encodeURIComponent(orderNumber)}?mobile=${encodeURIComponent(mobile)}`,
  )
  const data = await parseJsonPayload<{ message?: string; order?: TrackedOrder }>(response)
  if (!response.ok || !data?.order) {
    throw new Error(data?.message ?? 'Order not found')
  }
  return data.order
}

export const requestOrderCancellation = async (orderNumber: string, mobile: string, reason: string) => {
  const response = await fetch(
    `${baseUrl}/api/orders/track/${encodeURIComponent(orderNumber)}/cancel-request?mobile=${encodeURIComponent(mobile)}`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ reason }),
    },
  )
  const data = await parseJsonPayload<{ message?: string }>(response)
  if (!response.ok) {
    throw new Error(data?.message ?? 'Unable to submit cancellation request')
  }
  return data?.message ?? 'Cancellation request submitted'
}

export const getOrderInvoiceUrl = (orderNumber: string, mobile: string) =>
  `${baseUrl}/api/orders/track/${encodeURIComponent(orderNumber)}/invoice?mobile=${encodeURIComponent(mobile)}`
