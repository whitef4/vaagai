import { AnimatePresence, motion } from 'framer-motion'

import { type ToastTone, useToastStore } from '../../store/toastStore'

const toneClassName: Record<ToastTone, string> = {
  success: 'border-brand-300/80 bg-brand-50 text-brand-800',
  error: 'border-red-300/70 bg-red-50 text-red-800',
  warning: 'border-amber-300/80 bg-amber-50 text-amber-800',
  info: 'border-brand-300/50 bg-white text-zinc-800',
}

const toneLabelClassName: Record<ToastTone, string> = {
  success: 'bg-brand-100 text-brand-700',
  error: 'bg-red-100 text-red-700',
  warning: 'bg-amber-100 text-amber-700',
  info: 'bg-brand-300/15 text-brand-700',
}

const toneLabel: Record<ToastTone, string> = {
  success: 'Success',
  error: 'Error',
  warning: 'Warning',
  info: 'Info',
}

export const ToastViewport = () => {
  const items = useToastStore((state) => state.items)
  const removeToast = useToastStore((state) => state.removeToast)

  if (items.length === 0) return null

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[90] grid w-[min(92vw,380px)] gap-2 sm:bottom-6 sm:right-6">
      <AnimatePresence initial={false}>
        {items.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className={`pointer-events-auto rounded-2xl border p-3 text-sm shadow-[0_12px_24px_rgba(0,0,0,0.12)] backdrop-blur ${toneClassName[toast.tone]}`}
            role="status"
            aria-live="polite"
          >
            <div className="flex items-start gap-3">
              {toast.thumbnail ? (
                <img
                  src={toast.thumbnail}
                  alt=""
                  aria-hidden="true"
                  className="h-12 w-12 shrink-0 rounded-xl border border-white/70 object-cover"
                  loading="lazy"
                  decoding="async"
                />
              ) : null}

              <div className="min-w-0 flex-1">
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${toneLabelClassName[toast.tone]}`}
                >
                  {toneLabel[toast.tone]}
                </span>
                <p className="mt-1 text-sm font-medium leading-snug">{toast.message}</p>
              </div>

              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="rounded-md px-1.5 py-1 text-xs font-semibold opacity-65 transition hover:bg-black/5 hover:opacity-100"
              >
                Close
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

