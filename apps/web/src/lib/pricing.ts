export const OFFER_THRESHOLD_PAISE = 100000
export const OFFER_DISCOUNT_PERCENT = 10

export const computeOfferDiscountPaise = (subtotalPaise: number) => {
  if (subtotalPaise < OFFER_THRESHOLD_PAISE) return 0
  return Math.round((subtotalPaise * OFFER_DISCOUNT_PERCENT) / 100)
}

