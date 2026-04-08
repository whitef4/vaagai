import { ReactNode } from 'react'
import { motion } from 'framer-motion'

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
   PageShell â€” animated page wrapper
   â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export const PageShell = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <motion.section
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    className={`space-y-6 ${className}`}
  >
    {children}
  </motion.section>
)

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
   PageHeader â€” consistent heading + optional actions
   â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export const PageHeader = ({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
}) => (
  <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 className="text-2xl font-semibold text-zinc-900 sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-zinc-600">{subtitle}</p>}
    </div>
    {actions && <div className="flex gap-2">{actions}</div>}
  </div>
)

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
   GlassCard â€” frosted glass card
   â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export const GlassCard = ({
  children,
  className = '',
  hover = true,
}: {
  children: ReactNode
  className?: string
  hover?: boolean
}) => (
  <motion.div
    whileHover={hover ? { y: -2 } : undefined}
    transition={{ duration: 0.2 }}
    className={`rounded-2xl border border-cream-800/60 bg-cream-50/95 p-5 shadow-[0_18px_38px_-26px_rgba(5,15,11,0.45)] backdrop-blur-sm sm:p-6 ${
      hover ? 'transition-shadow hover:shadow-md' : ''
    } ${className}`}
  >
    {children}
  </motion.div>
)

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
   SectionBlock â€” section with heading + pill
   â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export const SectionBlock = ({
  children,
  title,
  pill,
  className = '',
}: {
  children: ReactNode
  title?: string
  pill?: string
  className?: string
}) => (
  <GlassCard className={className}>
    {(title || pill) && (
      <div className="mb-4 flex items-center gap-2">
        {title && <h3 className="text-base font-semibold text-zinc-900">{title}</h3>}
        {pill && <Pill color="green">{pill}</Pill>}
      </div>
    )}
    {children}
  </GlassCard>
)

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
   MetricCard â€” stat display (value + label)
   â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export const MetricCard = ({
  label,
  value,
  icon,
  accent = 'green',
}: {
  label: string
  value: string | number
  icon?: ReactNode
  accent?: 'green' | 'gold' | 'blue' | 'red'
}) => {
  const accentMap: Record<string, string> = {
    green: 'from-green-50/70 to-cream-50',
    gold: 'from-gold-50/70 to-cream-50',
    blue: 'from-blue-50/70 to-cream-50',
    red: 'from-red-50/70 to-cream-50',
  }

  const iconColorMap: Record<string, string> = {
    green: 'text-green-600',
    gold: 'text-gold-600',
    blue: 'text-blue-600',
    red: 'text-red-600',
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{ duration: 0.3 }}
      className={`overflow-hidden rounded-2xl border border-cream-800/60 bg-gradient-to-br ${accentMap[accent]} p-4 shadow-sm backdrop-blur-sm sm:p-5`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-600">
            {label}
          </p>
          <p className="mt-1 text-2xl font-bold text-zinc-900 sm:text-3xl">{value}</p>
        </div>
        {icon && <span className={iconColorMap[accent]}>{icon}</span>}
      </div>
    </motion.div>
  )
}

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
   Pill â€” status badge
   â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export const Pill = ({
  children,
  color = 'green',
}: {
  children: ReactNode
  color?: 'green' | 'gold' | 'blue' | 'red' | 'amber' | 'gray'
}) => {
  const colorMap: Record<string, string> = {
    green: 'bg-green-50 text-green-700',
    gold: 'bg-gold-50 text-gold-700',
    blue: 'bg-blue-50 text-blue-700',
    red: 'bg-red-50 text-red-700',
    amber: 'bg-amber-50 text-amber-700',
    gray: 'bg-zinc-50 text-zinc-700',
  }

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${colorMap[color]}`}>
      {children}
    </span>
  )
}

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
   EmptyState â€” when there's no data
   â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export const EmptyState = ({ icon, message, action }: { icon: ReactNode; message: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-cream-800/65 bg-cream-100 px-6 py-12 text-center">
    <span className="mb-3 text-zinc-500">{icon}</span>
    <p className="mb-4 text-sm text-zinc-600">{message}</p>
    {action}
  </div>
)

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
   StatusBadge â€” order/return status
   â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export const StatusBadge = ({ status, size = 'sm' }: { status: string; size?: 'sm' | 'md' }) => {
  const normalized = status?.trim().toUpperCase() ?? 'UNKNOWN'

  const color = (() => {
    if (['DELIVERED', 'PAID', 'APPROVED', 'COMPLETED', 'REFUNDED'].includes(normalized))
      return 'bg-brand-50 text-brand-700'
    if (['SHIPPED', 'PACKED'].includes(normalized))
      return 'bg-blue-50 text-blue-700'
    if (['PENDING', 'PENDING_APPROVAL'].includes(normalized))
      return 'bg-amber-50 text-amber-700'
    if (['CANCELLED', 'REJECTED'].includes(normalized))
      return 'bg-red-50 text-red-700'
    return 'bg-zinc-50 text-zinc-600'
  })()

  const sizeCls =
    size === 'md' ? 'px-3 py-1.5 text-sm' : 'px-2.5 py-0.5 text-[11px]'

  return (
    <span className={`inline-flex items-center rounded-full font-semibold tracking-wide ${color} ${sizeCls}`}>
      {normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase()}
    </span>
  )
}

