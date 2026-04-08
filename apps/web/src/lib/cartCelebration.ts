export const CART_CELEBRATION_EVENT = 'vaagay:cart-celebration'

export type CartCelebrationDetail = {
  productId: string
  quantity: number
}

export const triggerCartCelebration = (detail: CartCelebrationDetail) => {
  if (typeof window === 'undefined') return

  window.dispatchEvent(
    new CustomEvent<CartCelebrationDetail>(CART_CELEBRATION_EVENT, {
      detail,
    }),
  )
}
