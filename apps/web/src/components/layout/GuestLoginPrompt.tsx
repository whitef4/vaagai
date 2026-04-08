import { AnimatePresence, motion } from 'framer-motion'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { isGoogleOAuthEnabled, loginWithGoogle } from '../../lib/socialAuth'
import { useAuthStore } from '../../store/authStore'
import { useCartDrawerStore } from '../../store/cartDrawerStore'
import { loginUser } from '../../lib/api'

const DISMISS_STORAGE_KEY = 'vaagay_guest_login_prompt_dismissed_at_v1'
const DISMISS_DURATION_MS = 12 * 60 * 60 * 1000
const PHONE_REGEX = /^[6-9][0-9]{9}$/

const hasActiveDismissal = () => {
  if (typeof window === 'undefined') return false
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(DISMISS_STORAGE_KEY)
  } catch {
    return false
  }
  if (!raw) return false
  const dismissedAt = Number(raw)
  if (!Number.isFinite(dismissedAt)) {
    try {
      window.localStorage.removeItem(DISMISS_STORAGE_KEY)
    } catch {
      // Ignore storage errors and continue with prompt display.
    }
    return false
  }
  const withinCooldown = Date.now() - dismissedAt < DISMISS_DURATION_MS
  if (!withinCooldown) {
    try {
      window.localStorage.removeItem(DISMISS_STORAGE_KEY)
    } catch {
      // Ignore storage errors and continue with prompt display.
    }
  }
  return withinCooldown
}

const rememberDismissal = () => {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()))
  } catch {
    // Ignore storage errors; closing the prompt should still work.
  }
}

const sanitizePhone = (value: string) => value.replace(/[^0-9]/g, '').slice(0, 10)

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
  </svg>
)

const CheckIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-[18px] w-[18px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12.4l4.1 4.2L19 7.6" />
  </svg>
)

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
    <path fill="#EA4335" d="M12 11v3h7a6.2 6.2 0 0 1-2.6 4.1l2 2.3A9 9 0 0 0 21 14c0-.6-.1-1.2-.2-1.8H12Z" />
    <path fill="#34A853" d="M12 21a9 9 0 0 0 6.4-2.6l-2-2.3A5.8 5.8 0 0 1 12 18a6 6 0 0 1-5.7-4.1L3.9 15A9 9 0 0 0 12 21Z" />
    <path fill="#FBBC05" d="M6.3 13.9A6.2 6.2 0 0 1 6 12c0-.7.1-1.3.3-1.9L3.9 9A9 9 0 0 0 3 12c0 1 .2 2.1.9 3l2.4-1.1Z" />
    <path fill="#4285F4" d="M12 6a5.4 5.4 0 0 1 3.9 1.5L18 5.3A9 9 0 0 0 3.9 9l2.4 1.1A6 6 0 0 1 12 6Z" />
  </svg>
)

const SparkIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-[18px] w-[18px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3l2.2 5.1L20 10l-5.8 2.1L12 17.2l-2.2-5.1L4 10l5.8-1.9z" />
  </svg>
)

const LeafIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-[18px] w-[18px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M20 4s-6.2-.7-10.2 3.3S6.4 17.2 6.4 17.2s6.3.8 10.2-3.1C20.7 10.1 20 4 20 4z" />
    <path d="M4.2 19.8c1.6-2.7 4-5.1 7.1-7.1" />
  </svg>
)

const FarmIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-[18px] w-[18px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3.5 20h17" />
    <path d="M5.2 20V11.8l6.8-4 6.8 4V20" />
    <path d="M9.5 20v-5h5v5" />
  </svg>
)

type Benefit = {
  id: string
  title: string
  description: string
  icon: JSX.Element
}

const BENEFITS: Benefit[] = [
  {
    id: 'benefit-premium',
    title: 'Premium Quality',
    description: 'Clean, lab-tested oils from trusted farms.',
    icon: <SparkIcon />,
  },
  {
    id: 'benefit-pure',
    title: 'Pure and Natural',
    description: 'Wood-pressed essentials with no harmful mixing.',
    icon: <LeafIcon />,
  },
  {
    id: 'benefit-direct',
    title: 'Direct From Farms',
    description: 'Fresh batches sourced and packed responsibly.',
    icon: <FarmIcon />,
  },
]

export const GuestLoginPrompt = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const login = useAuthStore((state) => state.login)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const hasValidSession = useAuthStore((state) => state.hasValidSession)
  const isCartDrawerOpen = useCartDrawerStore((state) => state.isOpen)

  const [open, setOpen] = useState(false)
  const [dismissedInSession, setDismissedInSession] = useState(false)
  const [mode, setMode] = useState<'signup' | 'login'>('signup')
  const [signupMethod, setSignupMethod] = useState<'mobile' | 'email'>('mobile')
  const [phone, setPhone] = useState('')
  const [signupEmail, setSignupEmail] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notifyUpdates, setNotifyUpdates] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [googleBusy, setGoogleBusy] = useState(false)
  const [loginBusy, setLoginBusy] = useState(false)

  const isLoggedIn = isAuthenticated && hasValidSession()
  const locationPathname = location.pathname.toLowerCase()
  const browserPathname =
    typeof window === 'undefined' ? locationPathname : window.location.pathname.toLowerCase()
  const isHiddenRoute = useMemo(
    () => {
      const shouldHideForPath = (pathname: string) =>
        pathname.startsWith('/account') ||
        pathname.startsWith('/admin') ||
        pathname.startsWith('/checkout') ||
        pathname.startsWith('/order-success') ||
        pathname.startsWith('/cart') ||
        pathname.startsWith('/wishlist')

      return shouldHideForPath(locationPathname) || shouldHideForPath(browserPathname)
    },
    [browserPathname, locationPathname],
  )
  const shouldAllowPrompt =
    !isLoggedIn &&
    !isHiddenRoute &&
    !isCartDrawerOpen &&
    !dismissedInSession &&
    !hasActiveDismissal()
  const visible = open && shouldAllowPrompt

  useEffect(() => {
    if (!shouldAllowPrompt) {
      if (!open) return
      const hideTimer = window.setTimeout(() => setOpen(false), 0)
      return () => window.clearTimeout(hideTimer)
    }
    if (open) return
    const timer = window.setTimeout(() => setOpen(true), 500)
    return () => window.clearTimeout(timer)
  }, [open, shouldAllowPrompt])

  useEffect(() => {
    if (!visible) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [visible])

  useEffect(() => {
    if (!visible) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      rememberDismissal()
      setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [visible])

  const closePrompt = () => {
    setDismissedInSession(true)
    rememberDismissal()
    setOpen(false)
  }

  const handleGoogleLogin = async () => {
    if (googleBusy) return
    setGoogleBusy(true)
    setError(null)
    try {
      const result = await loginWithGoogle()
      login({
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          phone: result.user.mobile ?? '',
          avatarUrl: result.user.avatarUrl ?? null,
        },
        accessToken: result.token,
      })
      setDismissedInSession(true)
      rememberDismissal()
      setOpen(false)
      navigate('/account')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.')
    } finally {
      setGoogleBusy(false)
    }
  }

  const handleContinue = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    let queryParams = ''

    if (signupMethod === 'mobile') {
      const normalizedPhone = sanitizePhone(phone)
      if (normalizedPhone && !PHONE_REGEX.test(normalizedPhone)) {
        setError('Enter a valid 10-digit mobile number.')
        return
      }
      queryParams = normalizedPhone ? `?mobile=${normalizedPhone}` : ''
    } else {
      const trimmedEmail = signupEmail.trim()
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (trimmedEmail && !emailRegex.test(trimmedEmail)) {
        setError('Enter a valid email address.')
        return
      }
      queryParams = trimmedEmail ? `?email=${encodeURIComponent(trimmedEmail)}` : ''
    }

    rememberDismissal()
    setDismissedInSession(true)
    setOpen(false)
    navigate(`/account/register${queryParams}`, {
      state: {
        from: location.pathname + location.search,
        notifyUpdates,
      },
    })
  }

  const handleEmailLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedEmail = email.trim()
    const trimmedPassword = password.trim()
    if (!trimmedEmail || !trimmedPassword) {
      setError('Please provide both email and password.')
      return
    }
    setError(null)
    setLoginBusy(true)
    try {
      const result = await loginUser({ email: trimmedEmail, password: trimmedPassword })
      login({
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          phone: result.user.mobile ?? '',
          avatarUrl: result.user.avatarUrl ?? null,
        },
        accessToken: result.token,
      })
      setDismissedInSession(true)
      rememberDismissal()
      setOpen(false)
      navigate('/account')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to login right now.')
    } finally {
      setLoginBusy(false)
    }
  }

  return (
    <AnimatePresence>
      {visible && (
        <>
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[80] bg-zinc-900/62 backdrop-blur-[1.5px]"
            onClick={closePrompt}
            aria-label="Close login prompt"
          />

          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Login to unlock offers"
            initial={{ opacity: 0, y: 16, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="fixed inset-0 z-[90] grid place-items-center p-3 sm:p-5"
          >
            <div className="relative w-full max-w-[980px] overflow-hidden rounded-[26px] border border-brand-300/45 bg-white shadow-[0_30px_70px_rgba(12,34,20,0.35)]">
              <button
                type="button"
                onClick={closePrompt}
                className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-brand-300/45 bg-white/95 text-zinc-600 transition hover:text-zinc-900"
                aria-label="Close popup"
              >
                <CloseIcon />
              </button>

              <div className="grid max-h-[88vh] grid-cols-1 overflow-y-auto md:grid-cols-[1.2fr_0.8fr]">
                <div className="p-5 sm:p-7 md:p-8">
                  <div className="inline-flex items-center gap-3 rounded-full border border-brand-300/45 bg-brand-300/10 px-3 py-1.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                      V
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">
                      Vaagay the farm fresh
                    </span>
                  </div>

                  <h2 className="mt-5 text-[1.75rem] font-semibold leading-tight text-zinc-900 sm:text-[2rem]">
                    Login now to unlock member-only offers
                  </h2>
                  <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-zinc-600 sm:text-[0.98rem]">
                    Join now to save wishlist, track orders quickly, and get faster checkout on every purchase.
                  </p>

                  <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {BENEFITS.map((benefit) => (
                      <article
                        key={benefit.id}
                        className="rounded-2xl border border-brand-300/40 bg-white p-3.5 shadow-[0_8px_20px_rgba(16,80,39,0.08)] sm:p-4"
                      >
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand-300/15 text-brand-700">
                          {benefit.icon}
                        </span>
                        <p className="mt-2.5 text-base font-semibold leading-tight text-zinc-900">{benefit.title}</p>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-600 sm:text-[0.81rem]">
                          {benefit.description}
                        </p>
                      </article>
                    ))}
                  </div>
                </div>

                <div className="bg-brand-700 p-5 text-white sm:p-7 md:p-8">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-100/90">
                    {mode === 'signup' ? 'Quick Signup' : 'Account Login'}
                  </p>
                  <h3 className="mt-2 text-2xl font-semibold leading-tight">
                    {mode === 'signup' ? (signupMethod === 'mobile' ? 'Enter your mobile number' : 'Enter your email address') : 'Welcome back'}
                  </h3>

                  {mode === 'signup' ? (
                    <form onSubmit={handleContinue} className="mt-5 space-y-4">
                      <div className="flex rounded-lg bg-black/20 p-1">
                        <button
                          type="button"
                          onClick={() => { setSignupMethod('mobile'); setError(null); }}
                          className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${signupMethod === 'mobile' ? 'bg-white text-brand-700 shadow-sm' : 'text-white hover:bg-white/10'}`}
                        >
                          Mobile
                        </button>
                        <button
                          type="button"
                          onClick={() => { setSignupMethod('email'); setError(null); }}
                          className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${signupMethod === 'email' ? 'bg-white text-brand-700 shadow-sm' : 'text-white hover:bg-white/10'}`}
                        >
                          Email
                        </button>
                      </div>

                      {signupMethod === 'mobile' ? (
                        <div className="overflow-hidden rounded-xl border border-white/35 bg-white/95">
                          <div className="grid grid-cols-[auto_1fr]">
                            <span className="inline-flex items-center border-r border-zinc-200 px-3 text-sm font-semibold text-zinc-600">
                              +91
                            </span>
                            <input
                              type="tel"
                              inputMode="numeric"
                              autoComplete="tel-national"
                              placeholder="Enter Mobile Number"
                              value={phone}
                              onChange={(event) => {
                                setPhone(sanitizePhone(event.target.value))
                                if (error) setError(null)
                              }}
                              className="h-12 w-full border-0 bg-transparent px-3 text-base text-zinc-900 outline-none placeholder:text-zinc-400"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="overflow-hidden rounded-xl border border-white/35 bg-white/95">
                          <input
                            type="email"
                            autoComplete="email"
                            placeholder="Enter Email Address"
                            value={signupEmail}
                            onChange={(event) => {
                              setSignupEmail(event.target.value)
                              if (error) setError(null)
                            }}
                            className="h-12 w-full border-0 bg-transparent px-3 text-base text-zinc-900 outline-none placeholder:text-zinc-400"
                          />
                        </div>
                      )}

                      <label className="flex cursor-pointer items-start gap-2 text-sm text-brand-100">
                        <input
                          type="checkbox"
                          checked={notifyUpdates}
                          onChange={(event) => setNotifyUpdates(event.target.checked)}
                          className="mt-[2px] h-4 w-4 rounded border-white/50 bg-transparent accent-white"
                        />
                        <span>Notify me with offers and updates.</span>
                      </label>

                      {error ? (
                        <p className="rounded-lg border border-red-300/60 bg-red-500/15 px-3 py-2 text-sm text-red-100">{error}</p>
                      ) : null}

                      <button
                        type="submit"
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
                      >
                        <span>Continue to Signup</span>
                        <CheckIcon />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          closePrompt()
                          navigate('/account/login')
                        }}
                        className="inline-flex w-full items-center justify-center rounded-xl border border-white/45 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
                      >
                        I already have an account
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={(e) => void handleEmailLogin(e)} className="mt-5 space-y-4">
                      <div className="space-y-3">
                        <input
                          type="email"
                          placeholder="Email Address"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value)
                            if (error) setError(null)
                          }}
                          className="h-11 w-full rounded-xl border border-white/35 bg-white/95 px-3 text-sm text-zinc-900 outline-none placeholder:text-zinc-500 focus:ring-2 focus:ring-brand-300"
                        />
                        <input
                          type="password"
                          placeholder="Password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value)
                            if (error) setError(null)
                          }}
                          className="h-11 w-full rounded-xl border border-white/35 bg-white/95 px-3 text-sm text-zinc-900 outline-none placeholder:text-zinc-500 focus:ring-2 focus:ring-brand-300"
                        />
                      </div>

                      {error ? (
                        <p className="rounded-lg border border-red-300/60 bg-red-500/15 px-3 py-2 text-sm text-red-100">{error}</p>
                      ) : null}

                      <button
                        type="submit"
                        disabled={loginBusy}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-75"
                      >
                        <span>{loginBusy ? 'Logging in...' : 'Login securely'}</span>
                        {!loginBusy && <CheckIcon />}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setError(null)
                          setMode('signup')
                        }}
                        className="inline-flex w-full items-center justify-center rounded-xl border border-white/45 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
                      >
                        Don't have an account? Sign up
                      </button>
                    </form>
                  )}

                  {isGoogleOAuthEnabled && (
                    <>
                      <div className="mt-4 flex items-center gap-3">
                        <span className="h-px flex-1 bg-white/25" />
                        <span className="text-xs font-medium text-brand-100/80">OR</span>
                        <span className="h-px flex-1 bg-white/25" />
                      </div>

                      <button
                        type="button"
                        disabled={googleBusy}
                        onClick={() => void handleGoogleLogin()}
                        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-60"
                      >
                        <GoogleIcon />
                        {googleBusy ? 'Opening Google...' : 'Continue with Google'}
                      </button>
                    </>
                  )}

                  <p className="mt-5 text-xs leading-relaxed text-brand-100/85">
                    By continuing, you agree to our{' '}
                    <a href="/pages/privacy-policy" className="underline decoration-white/65 underline-offset-2">
                      Privacy Policy
                    </a>{' '}
                    and{' '}
                    <a href="/pages/terms" className="underline decoration-white/65 underline-offset-2">
                      Terms
                    </a>
                    .
                  </p>
                </div>
              </div>
            </div>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  )
}
