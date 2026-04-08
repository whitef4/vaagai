import { useEffect, useMemo, useState, type PropsWithChildren } from 'react'

import { AuthContext, type AuthContextValue, type AuthUser } from './auth-context'
import {
  USER_AUTH_EXPIRED_EVENT,
  USER_PROFILE_KEY,
  USER_TOKEN_KEY,
  clearStoredUserSession,
  isLikelyExpiredToken,
} from '../lib/auth-session'

const loadUser = (): AuthUser | null => {
  if (typeof window === 'undefined') return null
  const raw = localStorage.getItem(USER_PROFILE_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

const loadToken = () => {
  if (typeof window === 'undefined') return null
  const token = localStorage.getItem(USER_TOKEN_KEY)
  if (!token) return null
  if (isLikelyExpiredToken(token)) {
    clearStoredUserSession()
    return null
  }
  return token
}

const loadInitialSession = () => {
  const token = loadToken()
  const user = loadUser()
  if (!token || !user) {
    if (token || user) {
      clearStoredUserSession()
    }
    return { token: null, user: null as AuthUser | null }
  }
  return { token, user }
}

export const AuthProvider = ({ children }: PropsWithChildren) => {
  const [token, setToken] = useState<string | null>(() => loadInitialSession().token)
  const [user, setUser] = useState<AuthUser | null>(() => loadInitialSession().user)

  useEffect(() => {
    const handleAuthExpired = () => {
      setToken(null)
      setUser(null)
    }
    window.addEventListener(USER_AUTH_EXPIRED_EVENT, handleAuthExpired)
    return () => window.removeEventListener(USER_AUTH_EXPIRED_EVENT, handleAuthExpired)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      isAuthenticated: !!token && !!user,
      setSession: (newToken, newUser) => {
        localStorage.setItem(USER_TOKEN_KEY, newToken)
        localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(newUser))
        setToken(newToken)
        setUser(newUser)
      },
      clearSession: () => {
        clearStoredUserSession()
        setToken(null)
        setUser(null)
      },
    }),
    [token, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
