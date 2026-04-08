import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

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

export const UserSignupPage = () => {
  const navigate = useNavigate()
  const { setSession } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [referralCode, setReferralCode] = useState('')
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)
  const [appleBusy, setAppleBusy] = useState(false)

  const signup = async (event: FormEvent) => {
    event.preventDefault()
    if (password !== confirmPassword) {
      setIsError(true)
      setMessage('Password and confirm password must match.')
      return
    }

    try {
      setIsError(false)
      setMessage('Creating account...')
      const response = await fetch(`${apiBaseUrl}/api/users/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          mobile,
          password,
          confirmPassword,
          referralCode: referralCode.trim().toUpperCase() || undefined,
        }),
      })
      const data = (await response.json()) as {
        message?: string
      }
      if (!response.ok) {
        const serverMessage = data.message ?? 'Signup failed'
        if (response.status === 409) {
          setIsError(true)
          setMessage('Email or phone number already exists.')
          return
        }
        setIsError(true)
        setMessage(serverMessage)
        return
      }
      navigate(`/login?message=${encodeURIComponent(data.message ?? 'Account created. Please login.')}`)
    } catch {
      setIsError(true)
      setMessage('Unable to connect to server. Please check API is running on port 4000.')
    }
  }

  const handleGoogleSignup = async () => {
    if (googleBusy) return
    if (!googleClientId) {
      setIsError(true)
      setMessage('Google sign-up is not configured.')
      return
    }
    const loaded = await loadScript('https://accounts.google.com/gsi/client')
    if (!loaded || !window.google?.accounts?.oauth2) {
      setIsError(true)
      setMessage('Unable to load Google sign-up. Please try again.')
      return
    }

    setGoogleBusy(true)
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: googleClientId,
      scope: 'openid email profile',
      callback: async (response: { access_token?: string; error?: string; error_description?: string }) => {
        try {
          if (response.error || !response.access_token) {
            setIsError(true)
            const reason = response.error_description ?? response.error ?? ''
            if (/Not signed in with the identity provider/i.test(reason)) {
              setMessage('Please sign in to your Google account in the popup and try again.')
            } else {
              setMessage('Google sign-up failed. Please try again.')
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
            setIsError(true)
            setMessage(data.message ?? 'Google sign-up failed.')
            return
          }
          setIsError(false)
          setSession(data.token, data.user)
          navigate('/account')
        } catch {
          setIsError(true)
          setMessage('Google sign-up failed.')
        } finally {
          setGoogleBusy(false)
        }
      },
    })
    tokenClient.requestAccessToken({ prompt: 'select_account' })
  }

  const handleAppleSignup = async () => {
    if (appleBusy) return
    if (!appleClientId || !appleRedirectUri) {
      setIsError(true)
      setMessage('Apple sign-up is not configured.')
      return
    }
    const loaded = await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js')
    if (!loaded || !window.AppleID?.auth) {
      setIsError(true)
      setMessage('Unable to load Apple sign-up. Please try again.')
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
        setIsError(true)
        setMessage('Apple sign-up did not return a valid token.')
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
        setIsError(true)
        setMessage(data.message ?? 'Apple sign-up failed.')
        return
      }
      setIsError(false)
      setSession(data.token, data.user)
      navigate('/account')
    } catch {
      setIsError(true)
      setMessage('Apple sign-up failed.')
    } finally {
      setAppleBusy(false)
    }
  }

  return (
    <section className="section stack">
      <h1 className="page-title">Create Account</h1>
      <form className="card form-grid" onSubmit={signup}>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Full Name" required />
        <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="Email" required />
        <input
          value={mobile}
          onChange={(event) => setMobile(event.target.value.replace(/\D/g, '').slice(0, 10))}
          placeholder="Mobile Number (10-digit Indian)"
          pattern="^[6-9]\d{9}$"
          required
        />
        <input
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          type="password"
          minLength={8}
          placeholder="Password"
          required
        />
        <input
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          type="password"
          minLength={8}
          placeholder="Confirm Password"
          required
        />
        <input
          value={referralCode}
          onChange={(event) => setReferralCode(event.target.value.toUpperCase())}
          placeholder="Referral Code (optional)"
          maxLength={16}
        />
        <button className="button brand" type="submit">
          Sign Up
        </button>
        {message && <p style={{ color: isError ? '#b3261e' : undefined }}>{message}</p>}
        <p>
          Already have an account? <Link to="/login">Login here</Link>.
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
          onClick={() => void handleGoogleSignup()}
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
          onClick={() => void handleAppleSignup()}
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
            Social sign-up requires OAuth keys (`VITE_GOOGLE_CLIENT_ID`, `VITE_APPLE_CLIENT_ID`,
            `VITE_APPLE_REDIRECT_URI`).
          </p>
        )}
      </form>
    </section>
  )
}
