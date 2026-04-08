import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import type { DeliveryOption } from '../utils/checkoutPricing'
import { createSafePersistStorage } from './safePersistStorage'

const ORDER_STORAGE_KEY = 'vaagay-orders-v1'
const MAX_ORDERS_TO_KEEP = 25

export type PaymentMethod = 'upi' | 'netbanking' | 'card' | 'cod'

export type CheckoutAddress = {
  name: string
  phone: string
  email: string
  address: string
  city: string
  state: string
  pincode: string
}

export type OrderItem = {
  productId: string
  slug: string
  name: string
  image: string
  category: string
  variantWeight: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

export type OrderRecord = {
  orderId: string
  placedAtIso: string
  estimatedDeliveryIso: string
  deliveryOption: DeliveryOption
  paymentMethod: PaymentMethod
  address: CheckoutAddress
  items: OrderItem[]
  itemCount: number
  subtotal: number
  deliveryCharge: number
  total: number
}

type OrderState = {
  latestOrder: OrderRecord | null
  orders: OrderRecord[]
  placeOrder: (order: OrderRecord) => void
  clearLatestOrder: () => void
  clearOrders: () => void
}

export const useOrderStore = create<OrderState>()(
  persist(
    (set) => ({
      latestOrder: null,
      orders: [],
      placeOrder: (incoming) =>
        set((state) => {
          const deduped = state.orders.filter((order) => order.orderId !== incoming.orderId)
          return {
            latestOrder: incoming,
            orders: [incoming, ...deduped].slice(0, MAX_ORDERS_TO_KEEP),
          }
        }),
      clearLatestOrder: () =>
        set((state) => ({
          ...state,
          latestOrder: null,
        })),
      clearOrders: () =>
        set({
          latestOrder: null,
          orders: [],
        }),
    }),
    {
      name: ORDER_STORAGE_KEY,
      version: 1,
      storage: createSafePersistStorage<Pick<OrderState, 'latestOrder' | 'orders'>>(),
      partialize: (state) => ({
        latestOrder: state.latestOrder,
        orders: state.orders,
      }),
    },
  ),
)
