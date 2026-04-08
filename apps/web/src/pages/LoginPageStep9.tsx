import { zodResolver } from '@hookform/resolvers/zod'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Lock, Mail } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'

import { AuthShowcasePanel } from '../components/auth/AuthShowcasePanel'
import { loginUser } from '../lib/api'
import { isGoogleOAuthEnabled, loginWithGoogle } from '../lib/socialAuth'
import { useAuthStore } from '../store/authStore'

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
})

type LoginFormValues = z.infer<typeof loginSchema>

const inputClassName =
  'w-full rounded-2xl border border-brand-900/15 bg-white px-3 py-3 text-sm font-medium text-zinc-900 placeholder:text-zinc-500 shadow-[0_10px_26px_-22px_rgba(4,31,19,0.68)] outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100'

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
    <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.8 2.4 2.6 6.6 2.6 11.8S6.8 21.2 12 21.2c6.9 0 9.1-4.8 9.1-7.3 0-.5 0-.9-.1-1.3H12z" />
  </svg>
)

type LocationState = {
  from?: string
}

export const LoginPageStep9 = () => {
  const navigate = useNavigate()
  const location = useLocation()

  const login = useAuthStore((state) => state.login)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const hasValidSession = useAuthStore((state) => state.hasValidSession)

  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [googleBusy, setGoogleBusy] = useState(false)

  const redirectTo = useMemo(() => {
    const state = location.state as LocationState | null
    if (state?.from && state.from.startsWith('/')) return state.from
    return '/account'
  }, [location.state])

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  if (isAuthenticated && hasValidSession()) {
    return <Navigate to={redirectTo} replace />
  }

  const onSubmit = handleSubmit(async (values) => {
    setFeedbackMessage(null)
    try {
      const result = await loginUser({
        email: values.email,
        password: values.password,
      })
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
      navigate(redirectTo, { replace: true })
    } catch (error) {
      setFeedbackMessage(error instanceof Error ? error.message : 'Unable to login right now.')
    }
  })

  const handleGoogleLogin = async () => {
    if (googleBusy) return
    setFeedbackMessage(null)
    try {
      setGoogleBusy(true)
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
      navigate(redirectTo, { replace: true })
    } catch (error) {
      setFeedbackMessage(error instanceof Error ? error.message : 'Google sign-in failed.')
    } finally {
      setGoogleBusy(false)
    }
  }

  return (
    <section className="relative mx-auto my-4 grid max-w-6xl gap-6 pb-10 pt-4 xl:grid-cols-[minmax(0,1.12fr)_minmax(360px,460px)]">
      <AuthShowcasePanel mode="login" />

      <motion.div
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.52, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-[30px] border border-brand-900/15 bg-white/95 p-5 shadow-[0_36px_90px_-50px_rgba(10,42,24,0.5)] backdrop-blur-sm sm:p-6 xl:p-7"
      >
        <div className="mb-2 flex items-center gap-2 sm:hidden">
          <Link to="/" className="rounded-lg p-1.5 transition-colors hover:bg-zinc-100">
            <ArrowLeft className="h-4 w-4 text-zinc-600" />
          </Link>
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">Account Login</p>
        <h1 className="mt-2 text-[2rem] font-semibold leading-tight text-zinc-900">Welcome back</h1>
        <p className="mt-2 text-sm text-zinc-600">Sign in to continue your premium farm-fresh shopping flow.</p>

        <form className="mt-5 space-y-3.5" onSubmit={onSubmit}>
          <div>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="email"
                placeholder="Email Address"
                {...register('email')}
                className={`pl-11 ${inputClassName}`}
              />
            </div>
            {errors.email && <p className="mt-1 text-xs font-medium text-red-600">{errors.email.message}</p>}
          </div>

          <div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="password"
                placeholder="Password"
                {...register('password')}
                className={`pl-11 ${inputClassName}`}
              />
            </div>
            {errors.password && <p className="mt-1 text-xs font-medium text-red-600">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-2xl bg-gradient-to-r from-brand-700 via-brand-600 to-brand-500 px-4 py-3 text-sm font-semibold text-white shadow-[0_18px_35px_-22px_rgba(5,46,26,0.85)] transition hover:from-brand-800 hover:via-brand-700 hover:to-brand-600 disabled:cursor-not-allowed disabled:opacity-65"
          >
            {isSubmitting ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => setFeedbackMessage('Password reset will be available in a future update.')}
          className="mt-3 text-xs font-semibold text-brand-700 transition hover:text-brand-600"
        >
          Forgot Password?
        </button>

        <div className="my-5 flex items-center gap-2">
          <div className="h-px flex-1 bg-brand-900/10" />
          <span className="text-xs font-medium text-zinc-400">or</span>
          <div className="h-px flex-1 bg-brand-900/10" />
        </div>

        <button
          type="button"
          disabled={!isGoogleOAuthEnabled || googleBusy}
          onClick={() => void handleGoogleLogin()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-brand-900/15 bg-white px-4 py-3 text-sm font-semibold text-zinc-700 shadow-[0_16px_30px_-24px_rgba(8,38,22,0.75)] transition hover:border-brand-400 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <GoogleIcon />
          {googleBusy ? 'Opening Google...' : 'Continue with Google'}
        </button>
        {!isGoogleOAuthEnabled && (
          <p className="mt-2 text-xs text-zinc-500">Set `VITE_GOOGLE_CLIENT_ID` to enable Google sign-in.</p>
        )}

        <AnimatePresence>
          {feedbackMessage && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-3 rounded-xl border border-brand-900/15 bg-brand-50 px-3 py-2 text-sm text-brand-900"
              aria-live="polite"
            >
              {feedbackMessage}
            </motion.p>
          )}
        </AnimatePresence>

        <p className="mt-5 text-sm text-zinc-600">
          New to Vaagay?{' '}
          <Link
            to="/account/register"
            state={{ from: redirectTo }}
            className="font-semibold text-brand-700 transition hover:text-brand-600"
          >
            Create your account
          </Link>
        </p>
      </motion.div>
    </section>
  )
}
