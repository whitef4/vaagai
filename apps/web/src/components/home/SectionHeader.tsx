import { Link } from 'react-router-dom'

type SectionHeaderProps = {
  eyebrow: string
  title: string
  subtitle?: string
  viewAllTo?: string
  viewAllLabel?: string
  centered?: boolean
}

export const SectionHeader = ({
  eyebrow,
  title,
  subtitle,
  viewAllTo,
  viewAllLabel = 'View All',
  centered = false,
}: SectionHeaderProps) => {
  return (
    <div className={centered ? 'flex flex-col items-center gap-3 text-center' : 'flex items-end justify-between gap-4'}>
      <div className={centered ? 'w-full' : 'relative flex-1 pl-5'}>
        {!centered && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-2 h-12 w-1.5 rounded-full bg-gradient-to-b from-brand-600 via-brand-500 to-brand-400 shadow-md"
          />
        )}
        {centered && (
          <span
            aria-hidden="true"
            className="mb-2 inline-block h-1.5 w-20 rounded-full bg-gradient-to-r from-brand-600 via-brand-500 to-brand-400 shadow-md"
          />
        )}
        <p className={`text-xs font-extrabold uppercase tracking-[0.25em] text-brand-600 ${centered ? 'mb-1 text-center' : ''}`}>
          {eyebrow}
        </p>
        <h2
          className={
            centered
              ? 'font-heading mt-2 text-[clamp(2rem,5vw,3.5rem)] font-black leading-[1.1] text-zinc-900'
              : 'font-heading -ml-0.5 mt-1 text-[clamp(1.75rem,4vw,3.25rem)] font-black leading-[1.1] text-zinc-900'
          }
        >
          {title}
        </h2>
        {subtitle ? (
          <p
            className={
              centered
                ? 'mx-auto mt-3 max-w-3xl text-sm font-medium text-zinc-600 sm:text-base'
                : 'mt-2.5 max-w-2xl text-sm font-medium text-zinc-600 sm:text-base'
            }
          >
            {subtitle}
          </p>
        ) : null}
      </div>
      {viewAllTo && !centered ? (
        <Link
          to={viewAllTo}
          className="inline-flex shrink-0 items-center gap-2 text-sm font-bold tracking-[0.02em] text-brand-600 transition-all hover:text-brand-500 hover:gap-3 group"
        >
          {viewAllLabel}
          <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
        </Link>
      ) : null}
    </div>
  )
}
