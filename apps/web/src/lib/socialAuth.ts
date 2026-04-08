import { apiBaseUrl, type LoginResponse } from './api'

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
const googleFlowTimeoutMs = 20000
const googleConfigHint =
  'Check Google OAuth settings and add JavaScript origins: http://localhost:5173 and http://127.0.0.1:5173.'

export const isGoogleOAuthEnabled = Boolean(googleClientId)

const loadScript = async (src: string) =>
  new Promise<boolean>((resolve) => {
    const existing = document.querySelector(`script[src="${src}"]`)
    if (existing) {
      resolve(true)
      return
    }
    const script = document.createElement('script')
    script.src = src
    script.async = true
    script.defer = true
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.head.appendChild(script)
  })

const requestGoogleAccessToken = async () => {
  if (!googleClientId) {
    throw new Error('Google sign-in is not configured.')
  }

  const loaded = await loadScript('https://accounts.google.com/gsi/client')
  const googleOauth = window.google?.accounts?.oauth2
  if (!loaded || !googleOauth) {
    throw new Error('Unable to load Google sign-in.')
  }

  return new Promise<string>((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      reject(new Error(`Google sign-in timed out. ${googleConfigHint}`))
    }, googleFlowTimeoutMs)

    const settle = (next: () => void) => {
      window.clearTimeout(timeoutId)
      next()
    }

    const tokenClient = googleOauth.initTokenClient({
      client_id: googleClientId,
      scope: 'openid email profile',
      callback: (response) => {
        if (response.error || !response.access_token) {
          const reason = response.error_description ?? response.error ?? ''
          if (/Not signed in with the identity provider/i.test(reason)) {
            settle(() => reject(new Error('Please sign in to your Google account in the popup and try again.')))
            return
          }
          if (/invalid|malformed|request/i.test(reason)) {
            settle(() => reject(new Error(`Google rejected the sign-in request. ${googleConfigHint}`)))
            return
          }
          settle(() => reject(new Error('Google sign-in failed. Please try again.')))
          return
        }
        settle(() => resolve(response.access_token))
      },
      error_callback: (error) => {
        if (error.type === 'popup_closed') {
          settle(() => reject(new Error('Google sign-in popup was closed before completing login.')))
          return
        }
        settle(() => reject(new Error('Unable to open Google sign-in popup. Please allow popups and try again.')))
      },
    })
    tokenClient.requestAccessToken({ prompt: 'select_account' })
  })
}

const requestGoogleIdToken = async () => {
  if (!googleClientId) {
    throw new Error('Google sign-in is not configured.')
  }

  const loaded = await loadScript('https://accounts.google.com/gsi/client')
  const googleId = window.google?.accounts?.id
  if (!loaded || !googleId) {
    throw new Error('Unable to load Google sign-in.')
  }

  return new Promise<string>((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      googleId.cancel()
      reject(new Error('Google sign-in prompt timed out.'))
    }, googleFlowTimeoutMs)

    const settle = (next: () => void) => {
      window.clearTimeout(timeoutId)
      next()
    }

    googleId.initialize({
      client_id: googleClientId,
      use_fedcm_for_prompt: true,
      callback: (response) => {
        if (!response.credential) {
          settle(() => reject(new Error('Google did not return a valid ID token.')))
          return
        }
        settle(() => resolve(response.credential))
      },
    })

    googleId.prompt((notification) => {
      if (notification.isNotDisplayed?.() || notification.isSkippedMoment?.()) {
        settle(() => reject(new Error('Google one-tap prompt is not available in this browser session.')))
      }
    })
  })
}

export const loginWithGoogle = async () => {
  let oauthBody: { idToken: string } | { accessToken: string }
  try {
    const idToken = await requestGoogleIdToken()
    oauthBody = { idToken }
  } catch {
    const accessToken = await requestGoogleAccessToken()
    oauthBody = { accessToken }
  }

  const response = await fetch(`${apiBaseUrl}/api/users/oauth/google`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(oauthBody),
  })
  const data = (await response.json().catch(() => null)) as
    | { message?: string; token?: string; user?: LoginResponse['user'] }
    | null

  if (!response.ok || !data?.token || !data.user) {
    throw new Error(data?.message ?? 'Google sign-in failed.')
  }

  return {
    token: data.token,
    user: data.user,
  } satisfies LoginResponse
}
