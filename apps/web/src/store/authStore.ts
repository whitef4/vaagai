import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { useCartStore } from './cartStore'
import { useOrderStore } from './orderStore'
import { createSafePersistStorage } from './safePersistStorage'
import { useWishlistStore } from './wishlistStore'

const AUTH_STORAGE_KEY = 'vaagay-auth-v1'

export type AuthUser = {
  id: string
  name: string
  email: string
  phone: string
  avatarUrl?: string | null
}

export type AuthSessionPayload = {
  user: AuthUser
  accessToken: string
  refreshToken?: string | null
  expiresAt?: number | null
}

type AuthState = {
  user: AuthUser | null
  accessToken: string | null
  refreshToken: string | null
  expiresAt: number | null
  isAuthenticated: boolean
  login: (payload: AuthSessionPayload) => void
  register: (payload: AuthSessionPayload) => void
  setSession: (payload: AuthSessionPayload) => void
  setTokens: (tokens: { accessToken: string; refreshToken?: string | null; expiresAt?: number | null }) => void
  updateUser: (updates: Partial<AuthUser>) => void
  hasValidSession: () => boolean
  getAuthHeader: () => Record<string, string>
  logout: () => void
}

type AuthPersistedState = Pick<AuthState, 'user' | 'accessToken' | 'refreshToken' | 'expiresAt'>

const MOCK_ACCESS_TOKEN_PREFIX = 'mock-jwt-'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const toNullableString = (value: unknown) => (typeof value === 'string' ? value : null)

const toNullableNumber = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null

const parsePersistedUser = (value: unknown): AuthUser | null => {
  if (!isRecord(value)) return null

  const id = typeof value.id === 'string' ? value.id : ''
  const name = typeof value.name === 'string' ? value.name : ''
  const email = typeof value.email === 'string' ? value.email : ''
  const phone = typeof value.phone === 'string' ? value.phone : ''
  const avatarUrl = typeof value.avatarUrl === 'string' ? value.avatarUrl : null

  if (!id || !name || !email) return null

  return {
    id,
    name,
    email,
    phone,
    avatarUrl,
  }
}

const parseAccessToken = (value: unknown) => {
  const token = toNullableString(value)?.trim() ?? ''
  if (!token) return null
  if (token.startsWith(MOCK_ACCESS_TOKEN_PREFIX)) return null
  return token
}

const initialAuthState = {
  user: null,
  accessToken: null,
  refreshToken: null,
  expiresAt: null,
  isAuthenticated: false,
}

const isSessionValid = (state: {
  user: AuthUser | null
  accessToken: string | null
  expiresAt: number | null
}) => {
  if (!state.user || !state.accessToken) return false
  if (!state.expiresAt) return true
  return Date.now() < state.expiresAt
}

const buildSessionState = (
  current: { user: AuthUser | null; accessToken: string | null; refreshToken: string | null; expiresAt: number | null },
  payload: AuthSessionPayload,
) => {
  const accessToken = parseAccessToken(payload.accessToken)
  if (!accessToken) {
    return {
      ...initialAuthState,
    }
  }
  const expiresAt = payload.expiresAt ?? Date.now() + 7 * 24 * 60 * 60 * 1000
  const next = {
    user: payload.user,
    accessToken,
    refreshToken: payload.refreshToken ?? current.refreshToken,
    expiresAt,
  }
  return {
    ...next,
    isAuthenticated: isSessionValid(next),
  }
}

const resetUserScopedStores = () => {
  useCartStore.getState().clear()
  useOrderStore.getState().clearOrders()
  useWishlistStore.getState().clear()
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      ...initialAuthState,
      login: (payload) =>
        set((state) => {
          if (state.user?.id !== payload.user.id) {
            resetUserScopedStores()
          }
          return buildSessionState(state, payload)
        }),
      register: (payload) =>
        set((state) => {
          if (state.user?.id !== payload.user.id) {
            resetUserScopedStores()
          }
          return buildSessionState(state, payload)
        }),
      setSession: (payload) =>
        set((state) => {
          if (state.user?.id !== payload.user.id) {
            resetUserScopedStores()
          }
          return buildSessionState(state, payload)
        }),
      setTokens: ({ accessToken, refreshToken, expiresAt }) =>
        set((state) => {
          const next = {
            ...state,
            accessToken,
            refreshToken: refreshToken ?? state.refreshToken,
            expiresAt: expiresAt ?? state.expiresAt,
          }
          return {
            ...next,
            isAuthenticated: isSessionValid(next),
          }
        }),
      updateUser: (updates) =>
        set((state) => {
          const nextUser = state.user ? { ...state.user, ...updates } : null
          const next = {
            ...state,
            user: nextUser,
          }
          return {
            ...next,
            isAuthenticated: isSessionValid(next),
          }
        }),
      hasValidSession: () => isSessionValid(get()),
      getAuthHeader: () => {
        const token = get().accessToken
        return token ? { Authorization: `Bearer ${token}` } : ({} as Record<string, string>)
      },
      logout: () => {
        resetUserScopedStores()
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.removeItem(AUTH_STORAGE_KEY)
          } catch {
            // Ignore storage failures and still clear in-memory session.
          }
        }
        set({
          ...initialAuthState,
        })
      },
    }),
    {
      name: AUTH_STORAGE_KEY,
      version: 1,
      storage: createSafePersistStorage<AuthPersistedState>(),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        expiresAt: state.expiresAt,
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<AuthPersistedState> | undefined

        const safePersisted = {
          user: parsePersistedUser(persisted?.user),
          accessToken: parseAccessToken(persisted?.accessToken),
          refreshToken: toNullableString(persisted?.refreshToken),
          expiresAt: toNullableNumber(persisted?.expiresAt),
        }

        if (!safePersisted.user || !safePersisted.accessToken) {
          return {
            ...currentState,
            ...initialAuthState,
          }
        }

        const merged = {
          ...currentState,
          ...safePersisted,
        }

        if (!isSessionValid(merged)) {
          return {
            ...currentState,
            ...initialAuthState,
          }
        }

        return {
          ...merged,
          isAuthenticated: true,
        }
      },
    },
  ),
)
