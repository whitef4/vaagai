export type DeliveryOption = 'standard' | 'express'

export const FREE_DELIVERY_THRESHOLD = 499
export const STANDARD_DELIVERY_CHARGE = 49
export const EXPRESS_DELIVERY_SURCHARGE = 70

export const getDeliveryCharge = (subtotal: number, deliveryOption: DeliveryOption) => {
  const safeSubtotal = Math.max(0, subtotal)
  const baseCharge = safeSubtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_CHARGE
  if (deliveryOption === 'express') return baseCharge + EXPRESS_DELIVERY_SURCHARGE
  return baseCharge
}

export const getEstimatedDeliveryDate = (
  deliveryOption: DeliveryOption,
  fromDate: Date = new Date(),
) => {
  const offsetDays = deliveryOption === 'express' ? 2 : 4
  const estimatedDate = new Date(fromDate)
  estimatedDate.setDate(estimatedDate.getDate() + offsetDays)
  return estimatedDate
}
