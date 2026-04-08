export type CartItem = {
  productId: string
  variantId: string
  productName: string
  variantLabel: string
  unitPricePaise: number
  quantity: number
}

const CART_KEY = 'vaagay_cart'
export const CART_MIN_QUANTITY = 1
export const CART_MAX_QUANTITY = 20

const toSafeQuantity = (value: unknown): number | null => {
  const numberValue = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numberValue)) return null
  const rounded = Math.round(numberValue)
  if (rounded < CART_MIN_QUANTITY || rounded > CART_MAX_QUANTITY) return null
  return rounded
}

const sanitizeCartItem = (input: unknown): CartItem | null => {
  if (!input || typeof input !== 'object') return null

  const candidate = input as Partial<CartItem>
  const productId = typeof candidate.productId === 'string' ? candidate.productId.trim() : ''
  const variantId = typeof candidate.variantId === 'string' ? candidate.variantId.trim() : ''
  const productName = typeof candidate.productName === 'string' ? candidate.productName.trim() : ''
  const variantLabel = typeof candidate.variantLabel === 'string' ? candidate.variantLabel.trim() : ''
  const unitPricePaise =
    typeof candidate.unitPricePaise === 'number' && Number.isInteger(candidate.unitPricePaise) && candidate.unitPricePaise >= 0
      ? candidate.unitPricePaise
      : null
  const quantity = toSafeQuantity(candidate.quantity)

  if (!productId || !variantId || !productName || !variantLabel || unitPricePaise === null || quantity === null) {
    return null
  }

  return {
    productId,
    variantId,
    productName,
    variantLabel,
    unitPricePaise,
    quantity,
  }
}

const sanitizeCartItems = (items: unknown[]): CartItem[] => {
  const mergedByVariant = new Map<string, CartItem>()
  for (const item of items) {
    const safeItem = sanitizeCartItem(item)
    if (!safeItem) continue
    const existing = mergedByVariant.get(safeItem.variantId)
    if (!existing) {
      mergedByVariant.set(safeItem.variantId, safeItem)
      continue
    }
    const mergedQuantity = Math.min(CART_MAX_QUANTITY, existing.quantity + safeItem.quantity)
    mergedByVariant.set(safeItem.variantId, { ...existing, quantity: mergedQuantity })
  }
  return Array.from(mergedByVariant.values())
}

export const loadCart = (): CartItem[] => {
  const raw = localStorage.getItem(CART_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return sanitizeCartItems(parsed)
  } catch {
    return []
  }
}

export const saveCart = (items: CartItem[]) => {
  localStorage.setItem(CART_KEY, JSON.stringify(sanitizeCartItems(items)))
}
