import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { createSafePersistStorage } from './safePersistStorage'

const WISHLIST_STORAGE_KEY = 'vaagay-wishlist-v1'

export type WishlistItem = {
  productId: string
  variantId?: string
  slug: string
  name: string
  image: string
  category: string
  salePrice: number
  originalPrice: number
  rating: number
}

type WishlistState = {
  items: WishlistItem[]
  itemCount: number
  setItems: (items: WishlistItem[]) => void
  addItem: (item: WishlistItem) => void
  removeItem: (productId: string) => void
  toggleItem: (item: WishlistItem) => void
  isInWishlist: (productId: string) => boolean
  clear: () => void
}

type WishlistPersistedState = Pick<WishlistState, 'items'>

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const toSafeString = (value: unknown, fallback = '') =>
  typeof value === 'string' ? value : fallback

const toSafeNumber = (value: unknown, fallback = 0) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback

const parsePersistedWishlistItems = (value: unknown): WishlistItem[] => {
  if (!Array.isArray(value)) return []

  return value
    .map((entry) => {
      if (!isRecord(entry)) return null

      const item: WishlistItem = {
        productId: toSafeString(entry.productId),
        slug: toSafeString(entry.slug),
        name: toSafeString(entry.name),
        image: toSafeString(entry.image),
        category: toSafeString(entry.category),
        salePrice: toSafeNumber(entry.salePrice),
        originalPrice: toSafeNumber(entry.originalPrice),
        rating: toSafeNumber(entry.rating),
      }
      if (typeof entry.variantId === 'string' && entry.variantId.length > 0) {
        item.variantId = entry.variantId
      }
      return item
    })
    .filter((item): item is WishlistItem => Boolean(item && item.productId && item.name))
}

const dedupeItems = (items: WishlistItem[]) => {
  const uniqueById = new Map<string, WishlistItem>()
  for (const item of items) uniqueById.set(item.productId, item)
  return Array.from(uniqueById.values())
}

const recalculateWishlist = (items: WishlistItem[]) => {
  const deduped = dedupeItems(items)
  return {
    items: deduped,
    itemCount: deduped.length,
  }
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      ...recalculateWishlist([]),
      setItems: (incoming) => set(() => recalculateWishlist(incoming)),
      addItem: (incoming) =>
        set((state) => {
          const alreadyExists = state.items.some((item) => item.productId === incoming.productId)
          return alreadyExists
            ? recalculateWishlist(state.items)
            : recalculateWishlist([...state.items, incoming])
        }),
      removeItem: (productId) =>
        set((state) => recalculateWishlist(state.items.filter((item) => item.productId !== productId))),
      toggleItem: (incoming) =>
        set((state) => {
          const exists = state.items.some((item) => item.productId === incoming.productId)
          return exists
            ? recalculateWishlist(state.items.filter((item) => item.productId !== incoming.productId))
            : recalculateWishlist([...state.items, incoming])
        }),
      isInWishlist: (productId) => get().items.some((item) => item.productId === productId),
      clear: () => recalculateWishlist([]),
    }),
    {
      name: WISHLIST_STORAGE_KEY,
      version: 1,
      storage: createSafePersistStorage<WishlistPersistedState>(),
      partialize: (state) => ({ items: state.items }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<WishlistPersistedState> | undefined
        const safeItems = parsePersistedWishlistItems(persisted?.items)
        return {
          ...currentState,
          ...recalculateWishlist(safeItems),
        }
      },
    },
  ),
)
