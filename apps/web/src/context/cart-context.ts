import { createContext } from 'react'

import type { CartItem } from '../lib/cart'

export type CartContextValue = {
  items: CartItem[]
  itemCount: number
  subtotalPaise: number
  addItem: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void
  updateQuantity: (variantId: string, quantity: number) => void
  removeItem: (variantId: string) => void
  clearCart: () => void
}

export const CartContext = createContext<CartContextValue | null>(null)
