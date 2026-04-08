import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { triggerCartCelebration } from '../lib/cartCelebration'
import { createSafePersistStorage } from './safePersistStorage'

const CART_STORAGE_KEY = 'vaagay-cart-v1'
const MIN_QUANTITY = 1
const MAX_QUANTITY = 20

export type CartItem = {
  productId: string
  variantId?: string
  slug: string
  name: string
  image: string
  category: string
  variantWeight: string
  unitPrice: number
  originalPrice: number
  quantity: number
}

export type AddToCartInput = Omit<CartItem, 'quantity'> & {
  quantity?: number
  skipCelebration?: boolean
}

type CartState = {
  items: CartItem[]
  itemCount: number
  subtotal: number
  mrpTotal: number
  discountTotal: number
  total: number
  addItem: (item: AddToCartInput) => void
  setQuantity: (productId: string, variantWeight: string, quantity: number) => void
  incrementItem: (productId: string, variantWeight: string) => void
  decrementItem: (productId: string, variantWeight: string) => void
  removeItem: (productId: string, variantWeight: string) => void
  clear: () => void
}

type CartPersistedState = Pick<CartState, 'items'>

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const toSafeString = (value: unknown, fallback = '') =>
  typeof value === 'string' ? value : fallback

const toSafeNumber = (value: unknown, fallback = 0) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback

const parsePersistedCartItems = (value: unknown): CartItem[] => {
  if (!Array.isArray(value)) return []

  return value
    .map((entry) => {
      if (!isRecord(entry)) return null

      const item: CartItem = {
        productId: toSafeString(entry.productId),
        slug: toSafeString(entry.slug),
        name: toSafeString(entry.name),
        image: toSafeString(entry.image),
        category: toSafeString(entry.category),
        variantWeight: toSafeString(entry.variantWeight),
        unitPrice: toSafeNumber(entry.unitPrice),
        originalPrice: toSafeNumber(entry.originalPrice),
        quantity: toSafeNumber(entry.quantity, 1),
      }
      if (typeof entry.variantId === 'string' && entry.variantId.length > 0) {
        item.variantId = entry.variantId
      }
      return item
    })
    .filter((item): item is CartItem => {
      if (!item) return false
      return Boolean(item.productId && item.name && item.variantWeight)
    })
}

const clampQuantity = (value: number) =>
  Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Math.floor(value)))

const toVariantKey = (productId: string, variantWeight: string) => `${productId}::${variantWeight}`

const recalculateCart = (items: CartItem[]) => {
  const normalizedItems = items
    .map((item) => ({
      ...item,
      quantity: clampQuantity(item.quantity),
      unitPrice: Math.max(0, item.unitPrice),
      originalPrice: Math.max(item.unitPrice, item.originalPrice),
    }))
    .filter((item) => item.quantity >= MIN_QUANTITY)

  const subtotal = normalizedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  const mrpTotal = normalizedItems.reduce((sum, item) => sum + item.originalPrice * item.quantity, 0)
  const itemCount = normalizedItems.reduce((sum, item) => sum + item.quantity, 0)
  const discountTotal = Math.max(mrpTotal - subtotal, 0)

  return {
    items: normalizedItems,
    itemCount,
    subtotal,
    mrpTotal,
    discountTotal,
    total: subtotal,
  }
}

const initialCartState = recalculateCart([])

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      ...initialCartState,
      addItem: (incoming) => {
        const { quantity: requestedQuantity, skipCelebration, ...incomingItem } = incoming

        set((state) => {
          const quantity = clampQuantity(requestedQuantity ?? 1)
          const targetKey = toVariantKey(incomingItem.productId, incomingItem.variantWeight)
          const existingIndex = state.items.findIndex(
            (item) => toVariantKey(item.productId, item.variantWeight) === targetKey,
          )

          const nextItems =
            existingIndex === -1
              ? [
                  ...state.items,
                  {
                    ...incomingItem,
                    quantity,
                    originalPrice: Math.max(incomingItem.unitPrice, incomingItem.originalPrice),
                  },
                ]
              : state.items.map((item, index) =>
                  index === existingIndex
                    ? {
                        ...item,
                        quantity: clampQuantity(item.quantity + quantity),
                        unitPrice: incomingItem.unitPrice,
                        originalPrice: Math.max(incomingItem.unitPrice, incomingItem.originalPrice),
                        image: incomingItem.image,
                        name: incomingItem.name,
                        slug: incomingItem.slug,
                        category: incomingItem.category,
                      }
                    : item,
                )

          return recalculateCart(nextItems)
        })

        if (!skipCelebration) {
          triggerCartCelebration({
            productId: incomingItem.productId,
            quantity: clampQuantity(requestedQuantity ?? 1),
          })
        }
      },
      setQuantity: (productId, variantWeight, quantity) =>
        set((state) => {
          const targetKey = toVariantKey(productId, variantWeight)
          if (quantity <= 0) {
            return recalculateCart(
              state.items.filter((item) => toVariantKey(item.productId, item.variantWeight) !== targetKey),
            )
          }
          const nextItems = state.items.map((item) =>
            toVariantKey(item.productId, item.variantWeight) === targetKey
              ? { ...item, quantity: clampQuantity(quantity) }
              : item,
          )
          return recalculateCart(nextItems)
        }),
      incrementItem: (productId, variantWeight) =>
        set((state) => {
          const targetKey = toVariantKey(productId, variantWeight)
          const nextItems = state.items.map((item) =>
            toVariantKey(item.productId, item.variantWeight) === targetKey
              ? { ...item, quantity: clampQuantity(item.quantity + 1) }
              : item,
          )
          return recalculateCart(nextItems)
        }),
      decrementItem: (productId, variantWeight) =>
        set((state) => {
          const targetKey = toVariantKey(productId, variantWeight)
          const targetItem = state.items.find(
            (item) => toVariantKey(item.productId, item.variantWeight) === targetKey,
          )
          if (!targetItem) return state
          if (targetItem.quantity <= MIN_QUANTITY) {
            return recalculateCart(
              state.items.filter((item) => toVariantKey(item.productId, item.variantWeight) !== targetKey),
            )
          }
          const nextItems = state.items.map((item) =>
            toVariantKey(item.productId, item.variantWeight) === targetKey
              ? { ...item, quantity: item.quantity - 1 }
              : item,
          )
          return recalculateCart(nextItems)
        }),
      removeItem: (productId, variantWeight) =>
        set((state) =>
          recalculateCart(
            state.items.filter(
              (item) => toVariantKey(item.productId, item.variantWeight) !== toVariantKey(productId, variantWeight),
            ),
          ),
        ),
      clear: () => {
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.removeItem('vaagay-cart')
            window.localStorage.removeItem(CART_STORAGE_KEY)
          } catch {
            // Ignore storage errors and still clear in-memory state.
          }
        }
        return recalculateCart([])
      },
    }),
    {
      name: CART_STORAGE_KEY,
      version: 1,
      storage: createSafePersistStorage<CartPersistedState>(),
      partialize: (state) => ({ items: state.items }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<CartPersistedState> | undefined
        const safeItems = parsePersistedCartItems(persisted?.items)
        return {
          ...currentState,
          ...recalculateCart(safeItems),
        }
      },
    },
  ),
)
