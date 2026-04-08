import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { useAuth } from '../context/useAuth'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000'
const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
const appleClientId = import.meta.env.VITE_APPLE_CLIENT_ID ?? ''
const appleRedirectUri = import.meta.env.VITE_APPLE_REDIRECT_URI ?? ''
const isGoogleEnabled = Boolean(googleClientId)
const isAppleEnabled = Boolean(appleClientId && appleRedirectUri)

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

export const UserLoginPage = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { setSession } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [googleBusy, setGoogleBusy] = useState(false)
  const [appleBusy, setAppleBusy] = useState(false)

  useEffect(() => {
    const incoming = searchParams.get('message')
    if (!incoming) return
    setMessage(incoming)
    const next = new URLSearchParams(searchParams)
    next.delete('message')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setMessage('Signing in...')
    const response = await fetch(`${apiBaseUrl}/api/users/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const data = (await response.json()) as {
      message?: string
      token?: string
      user?: { id: string; name: string; email: string; mobile: string | null }
    }
    if (!response.ok || !data.token || !data.user) {
      setMessage(data.message ?? 'Login failed')
      return
    }
    setSession(data.token, data.user)
    navigate('/account')
  }

  const handleGoogleLogin = async () => {
    if (googleBusy) return
    if (!googleClientId) {
      setMessage('Google sign-in is not configured.')
      return
    }
    const loaded = await loadScript('https://accounts.google.com/gsi/client')
    if (!loaded || !window.google?.accounts?.oauth2) {
      setMessage('Unable to load Google sign-in. Please try again.')
      return
    }

    setGoogleBusy(true)
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: googleClientId,
      scope: 'openid email profile',
      callback: async (response: { access_token?: string; error?: string; error_description?: string }) => {
        try {
          if (response.error || !response.access_token) {
            const reason = response.error_description ?? response.error ?? ''
            if (/Not signed in with the identity provider/i.test(reason)) {
              setMessage('Please sign in to your Google account in the popup and try again.')
            } else {
              setMessage('Google sign-in failed. Please try again.')
            }
            return
          }
          const oauthResponse = await fetch(`${apiBaseUrl}/api/users/oauth/google`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accessToken: response.access_token }),
          })
          const data = (await oauthResponse.json()) as {
            message?: string
            token?: string
            user?: { id: string; name: string; email: string; mobile: string | null }
          }
          if (!oauthResponse.ok || !data.token || !data.user) {
            setMessage(data.message ?? 'Google sign-in failed.')
            return
          }
          setSession(data.token, data.user)
          navigate('/account')
        } catch {
          setMessage('Google sign-in failed.')
        } finally {
          setGoogleBusy(false)
        }
      },
    })
    tokenClient.requestAccessToken({ prompt: 'select_account' })
  }

  const handleAppleLogin = async () => {
    if (appleBusy) return
    if (!appleClientId || !appleRedirectUri) {
      setMessage('Apple sign-in is not configured.')
      return
    }
    const loaded = await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js')
    if (!loaded || !window.AppleID?.auth) {
      setMessage('Unable to load Apple sign-in. Please try again.')
      return
    }

    try {
      setAppleBusy(true)
      window.AppleID.auth.init({
        clientId: appleClientId,
        scope: 'name email',
        redirectURI: appleRedirectUri,
        usePopup: true,
      })
      const response = await window.AppleID.auth.signIn()
      const idToken = response?.authorization?.id_token
      if (!idToken) {
        setMessage('Apple sign-in did not return a valid token.')
        return
      }
      const oauthResponse = await fetch(`${apiBaseUrl}/api/users/oauth/apple`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      })
      const data = (await oauthResponse.json()) as {
        message?: string
        token?: string
        user?: { id: string; name: string; email: string; mobile: string | null }
      }
      if (!oauthResponse.ok || !data.token || !data.user) {
        setMessage(data.message ?? 'Apple sign-in failed.')
        return
      }
      setSession(data.token, data.user)
      navigate('/account')
    } catch {
      setMessage('Apple sign-in failed.')
    } finally {
      setAppleBusy(false)
    }
  }

  return (
    <section className="section stack">
      <h1 className="page-title">User Login</h1>
      <form className="card form-grid" onSubmit={handleSubmit}>
        <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="Email" required />
        <input
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          type="password"
          minLength={8}
          placeholder="Password"
          required
        />
        <button className="button brand" type="submit">
          Login
        </button>
        {message && <p>{message}</p>}
        <p>
          Don&apos;t have an account? <Link to="/signup">Signup here</Link>.
        </p>
        <div className="auth-divider">
          <span className="auth-divider__line" />
          <span>OR</span>
          <span className="auth-divider__line" />
        </div>
        <button
          className="auth-social-btn"
          type="button"
          disabled={!isGoogleEnabled || googleBusy}
          onClick={() => void handleGoogleLogin()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path fill="#EA4335" d="M12 11v3h7a6.2 6.2 0 0 1-2.6 4.1l2 2.3A9 9 0 0 0 21 14c0-.6-.1-1.2-.2-1.8H12Z" />
            <path fill="#34A853" d="M12 21a9 9 0 0 0 6.4-2.6l-2-2.3A5.8 5.8 0 0 1 12 18a6 6 0 0 1-5.7-4.1L3.9 15A9 9 0 0 0 12 21Z" />
            <path fill="#FBBC05" d="M6.3 13.9A6.2 6.2 0 0 1 6 12c0-.7.1-1.3.3-1.9L3.9 9A9 9 0 0 0 3 12c0 1 .2 2.1.9 3l2.4-1.1Z" />
            <path fill="#4285F4" d="M12 6a5.4 5.4 0 0 1 3.9 1.5L18 5.3A9 9 0 0 0 3.9 9l2.4 1.1A6 6 0 0 1 12 6Z" />
          </svg>
          {googleBusy ? 'Opening Google...' : 'Continue with Google'}
        </button>
        <button
          className="auth-social-btn"
          type="button"
          disabled={!isAppleEnabled || appleBusy}
          onClick={() => void handleAppleLogin()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path
              fill="currentColor"
              d="M16.7 12.7c0-2.2 1.8-3.3 1.8-3.4-1-.1-2.6-1.1-4.2-1.1-1.8 0-2.7 1-3.5 1-.9 0-2.2-.9-3.6-.9-1.9 0-3.6 1.1-4.6 2.8-2 3.4-.5 8.3 1.4 11 .9 1.3 2 2.8 3.4 2.8 1.4 0 1.9-.9 3.6-.9s2.1.9 3.6.9c1.5 0 2.5-1.4 3.4-2.7 1-1.5 1.4-2.9 1.4-3-.1 0-2.7-1-2.7-3.5ZM13.5 6.2c.7-.8 1.2-1.9 1-3-1 .1-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.2-.6 2.8-1.4Z"
            />
          </svg>
          {appleBusy ? 'Opening Apple...' : 'Continue with Apple'}
        </button>
        {(!isGoogleEnabled || !isAppleEnabled) && (
          <p className="auth-note">
            Social sign-in requires OAuth keys (`VITE_GOOGLE_CLIENT_ID`, `VITE_APPLE_CLIENT_ID`,
            `VITE_APPLE_REDIRECT_URI`).
          </p>
        )}
      </form>
    </section>
  )
}
