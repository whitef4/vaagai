import { useId } from 'react'

type WaveDividerProps = {
  tone?: 'mint' | 'sage' | 'gold'
  flip?: boolean
  className?: string
}

const toneStops: Record<NonNullable<WaveDividerProps['tone']>, { from: string; to: string }> = {
  mint: { from: '#c8e6c9', to: '#a5d6a7' },
  sage: { from: '#b7ddb9', to: '#93cf96' },
  gold: { from: '#d7ccc8', to: '#bcaaa4' },
}

export const WaveDivider = ({ tone = 'mint', flip = false, className = '' }: WaveDividerProps) => {
  const gradientId = useId().replace(/:/g, '')
  const colors = toneStops[tone]

  return (
    <div aria-hidden="true" className={`pointer-events-none home-wave-divider ${className}`.trim()}>
      <svg
        viewBox="0 0 1440 140"
        preserveAspectRatio="none"
        className={`h-11 w-full sm:h-14 ${flip ? 'rotate-180' : ''}`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={colors.from} />
            <stop offset="100%" stopColor={colors.to} />
          </linearGradient>
        </defs>
        <path
          fill={`url(#${gradientId})`}
          d="M0,86L60,78.7C120,71,240,55,360,58.3C480,62,600,86,720,95.3C840,105,960,99,1080,84C1200,69,1320,44,1380,31L1440,18L1440,141L1380,141C1320,141,1200,141,1080,141C960,141,840,141,720,141C600,141,480,141,360,141C240,141,120,141,60,141L0,141Z"
        />
      </svg>
    </div>
  )
}
