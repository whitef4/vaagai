import { Fragment } from 'react'

export type CheckoutProgressStep = 'cart' | 'address' | 'payment' | 'confirmation'

type CheckoutStepIndicatorProps = {
  current: CheckoutProgressStep
  completed?: CheckoutProgressStep[]
}

const STEPS: { key: CheckoutProgressStep; label: string }[] = [
  { key: 'cart', label: 'Cart' },
  { key: 'address', label: 'Address' },
  { key: 'payment', label: 'Payment' },
  { key: 'confirmation', label: 'Confirmation' },
]

export const CheckoutStepIndicator = ({
  current,
  completed = [],
}: CheckoutStepIndicatorProps) => {
  const completedSet = new Set(completed)
  const currentIndex = STEPS.findIndex((step) => step.key === current)

  return (
    <ol className="flex flex-wrap items-center gap-2 sm:gap-3">
      {STEPS.map((step, index) => {
        const isCompleted = completedSet.has(step.key) || index < currentIndex
        const isCurrent = step.key === current

        return (
          <Fragment key={step.key}>
            <li
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold sm:text-sm ${
                isCurrent
                  ? 'bg-brand-600 text-white'
                  : isCompleted
                    ? 'bg-brand-300/25 text-brand-600'
                    : 'bg-zinc-100 text-zinc-500'
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                  isCurrent ? 'bg-white/20 text-white' : isCompleted ? 'bg-brand-600 text-white' : 'bg-zinc-300 text-zinc-600'
                }`}
              >
                {index + 1}
              </span>
              <span>{step.label}</span>
            </li>
            {index < STEPS.length - 1 && (
              <span
                className={`h-[2px] w-4 rounded-full sm:w-6 ${
                  index < currentIndex ? 'bg-brand-500' : 'bg-zinc-200'
                }`}
                aria-hidden="true"
              />
            )}
          </Fragment>
        )
      })}
    </ol>
  )
}
