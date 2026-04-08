import { create } from 'zustand'

export type ToastTone = 'success' | 'error' | 'warning' | 'info'

export type ToastItem = {
  id: string
  message: string
  tone: ToastTone
  thumbnail?: string
}

type ToastOptions = {
  thumbnail?: string
}

type ToastState = {
  items: ToastItem[]
  pushToast: (message: string, tone?: ToastTone, options?: ToastOptions) => void
  removeToast: (id: string) => void
}

const TOAST_DURATION_MS = 3200

export const useToastStore = create<ToastState>()((set, get) => ({
  items: [],
  pushToast: (message, tone = 'info', options) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    set((state) => ({
      items: [...state.items, { id, message, tone, thumbnail: options?.thumbnail }],
    }))
    window.setTimeout(() => {
      get().removeToast(id)
    }, TOAST_DURATION_MS)
  },
  removeToast: (id) =>
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
    })),
}))
