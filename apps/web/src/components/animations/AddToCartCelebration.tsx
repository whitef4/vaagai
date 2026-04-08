import { ConfettiExplosion, SparkleBurst } from './Confetti'

type AddToCartCelebrationProps = {
  trigger: number
}

export const AddToCartCelebration = ({ trigger }: AddToCartCelebrationProps) => {
  if (trigger <= 0) return null

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[90]">
      <ConfettiExplosion key={`cart-confetti-${trigger}`} />
      <SparkleBurst key={`cart-sparkle-${trigger}`} />
    </div>
  )
}
