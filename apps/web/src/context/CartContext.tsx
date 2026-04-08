import {
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react'

import { fetchProducts } from '../lib/api'
import {
  CART_MAX_QUANTITY,
  CART_MIN_QUANTITY,
  loadCart,
  saveCart,
  type CartItem,
} from '../lib/cart'
import { CartContext, type CartContextValue } from './cart-context'

export const CartProvider = ({ children }: PropsWithChildren) => {
  const [items, setItems] = useState<CartItem[]>(() => (typeof window === 'undefined' ? [] : loadCart()))

  useEffect(() => {
    saveCart(items)
  }, [items])

  useEffect(() => {
    if (items.length === 0) return

    let active = true

    const reconcileCartWithActiveProducts = async () => {
      try {
        const products = await fetchProducts()
        if (!active) return
        const activeVariantIds = new Set(
          products.flatMap((product) => product.variants.map((variant) => variant.id)),
        )

        setItems((current) => {
          const filtered = current.filter((item) => activeVariantIds.has(item.variantId))
          if (filtered.length === current.length) return current
          return filtered
        })
      } catch {
        // Ignore transient sync failures; cart will reconcile on next attempt.
      }
    }

    void reconcileCartWithActiveProducts()
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void reconcileCartWithActiveProducts()
    }, 120000)

    const onFocus = () => {
      void reconcileCartWithActiveProducts()
    }
    window.addEventListener('focus', onFocus)

    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [items.length])

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotalPaise: items.reduce((sum, item) => sum + item.unitPricePaise * item.quantity, 0),
      addItem: (newItem, quantity = 1) => {
        const requested = Math.round(Number(quantity))
        if (!Number.isFinite(requested) || requested < CART_MIN_QUANTITY) return

        setItems((current) => {
          const existing = current.find((item) => item.variantId === newItem.variantId)
          if (!existing) {
            return [...current, { ...newItem, quantity: Math.min(CART_MAX_QUANTITY, requested) }]
          }
          return current.map((item) =>
            item.variantId === newItem.variantId
              ? { ...item, quantity: Math.min(CART_MAX_QUANTITY, item.quantity + requested) }
              : item,
          )
        })
      },
      updateQuantity: (variantId, quantity) => {
        const safeQuantity = Math.round(Number(quantity))
        if (
          !Number.isFinite(safeQuantity) ||
          safeQuantity < CART_MIN_QUANTITY ||
          safeQuantity > CART_MAX_QUANTITY
        ) {
          return
        }
        setItems((current) =>
          current.map((item) =>
            item.variantId === variantId ? { ...item, quantity: safeQuantity } : item,
          ),
        )
      },
      removeItem: (variantId) => {
        setItems((current) => current.filter((item) => item.variantId !== variantId))
      },
      clearCart: () => setItems([]),
    }),
    [items],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
