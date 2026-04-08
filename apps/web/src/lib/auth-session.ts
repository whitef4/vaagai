export const USER_TOKEN_KEY = 'vaagay_user_token'
export const USER_PROFILE_KEY = 'vaagay_user_profile'
export const USER_AUTH_EXPIRED_EVENT = 'vaagay:user-auth-expired'

export const clearStoredUserSession = () => {
  if (typeof window === 'undefined') return
  localStorage.removeItem(USER_TOKEN_KEY)
  localStorage.removeItem(USER_PROFILE_KEY)
}

export const notifyUserAuthExpired = () => {
  if (typeof window === 'undefined') return
  clearStoredUserSession()
  window.dispatchEvent(new Event(USER_AUTH_EXPIRED_EVENT))
}

const decodeJwtPayload = (token: string) => {
  const payloadPart = token.split('.')[1]
  if (!payloadPart) return null
  try {
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/')
    const json = window.atob(base64)
    return JSON.parse(json) as { exp?: number } | null
  } catch {
    return null
  }
}

export const isLikelyExpiredToken = (token: string) => {
  const payload = decodeJwtPayload(token)
  if (!payload || typeof payload.exp !== 'number') return false
  return payload.exp * 1000 <= Date.now()
}
