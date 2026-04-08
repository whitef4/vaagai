import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000'
type FeedbackTone = 'info' | 'error' | 'success'

export const AdminLoginPage = () => {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [requiresOtp, setRequiresOtp] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; tone: FeedbackTone } | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setFeedback({ text: 'Authenticating secure session...', tone: 'info' })

    try {
      const response = await fetch(
        `${apiBaseUrl}${requiresOtp ? '/api/admin/auth/verify-otp' : '/api/admin/auth/login'}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            requiresOtp ? { email: email.trim(), otp: otp.trim() } : { email: email.trim(), password },
          ),
        },
      )

      if (response.status === 202) {
        const data = (await response.json().catch(() => null)) as { message?: string } | null
        setRequiresOtp(true)
        setFeedback({ text: data?.message ?? 'OTP sent to admin email.', tone: 'info' })
        setSubmitting(false)
        return
      }

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { message?: string } | null
        setFeedback({
          text:
            data?.message ??
            (requiresOtp
              ? 'Invalid OTP. Please check the code and retry.'
              : 'Invalid credentials. Please verify admin email and password.'),
          tone: 'error',
        })
        setSubmitting(false)
        return
      }

      const data = (await response.json()) as { token: string; csrfToken: string; admin: { name: string } }
      localStorage.setItem('vaagay_admin_token', data.token)
      localStorage.setItem('vaagay_admin_csrf', data.csrfToken)
      setFeedback({ text: `Welcome back, ${data.admin.name}. Redirecting to dashboard...`, tone: 'success' })
      setTimeout(() => navigate('/admin/dashboard'), 600)
    } catch {
      setFeedback({ text: 'Login failed due to network or server issue. Please try again.', tone: 'error' })
      setSubmitting(false)
    }
  }

  return (
    <section className="section admin-auth">
      <div className="admin-auth-stage">
        <div className="admin-auth-story">
          <p className="admin-auth-eyebrow">Vaagay Control Center</p>
          <p className="admin-auth-ribbon">
            <span className="admin-auth-ribbon__dot" aria-hidden="true" />
            Live Commerce Operations
          </p>
          <h1>Command Your Store With Signature Precision.</h1>
          <p className="admin-auth-lead">
            Access orders, inventory, payments, and customer intelligence from a single high-performance control hub.
          </p>
          <div className="admin-auth-stats" aria-hidden="true">
            <article className="admin-auth-stat">
              <strong>24/7</strong>
              <span>Ops Visibility</span>
            </article>
            <article className="admin-auth-stat">
              <strong>Realtime</strong>
              <span>Order Intelligence</span>
            </article>
            <article className="admin-auth-stat">
              <strong>Secure</strong>
              <span>Action Controls</span>
            </article>
          </div>
          <ul className="admin-auth-security-list">
            <li>JWT secured session with CSRF validation</li>
            <li>Admin-only access with role-gated actions</li>
            <li>Audit-friendly control flows for operations</li>
          </ul>
          <div className="admin-auth-badges">
            <span>Role-Gated Access</span>
            <span>CSRF Protected</span>
            <span>Audit Ready</span>
          </div>
        </div>

        <div className="card admin-auth-panel">
          <p className="admin-auth-panel__eyebrow">Admin Sign In</p>
          <h2>Welcome back</h2>
          <p className="admin-auth-panel__subtitle">Authenticate to continue to the Vaagay control environment.</p>
          <form className="admin-auth-form" onSubmit={handleSubmit}>
            <div className="admin-auth-field">
              <label htmlFor="admin-email">Admin Email</label>
              <div className="admin-auth-input-wrap">
                <span className="admin-auth-input-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path
                      d="M3 6h18v12H3z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                    />
                    <path
                      d="m4 7 8 6 8-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <input
                  id="admin-email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  placeholder="owner@vaagay.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>
            <div className="admin-auth-field">
              <label htmlFor="admin-password">Password</label>
              <div className="admin-auth-input-wrap admin-auth-password-wrap">
                <span className="admin-auth-input-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <rect
                      x="4"
                      y="10"
                      width="16"
                      height="11"
                      rx="2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    />
                    <path
                      d="M8 10V7a4 4 0 0 1 8 0v3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <input
                  id="admin-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  minLength={8}
                  required
                  disabled={requiresOtp}
                />
                <button
                  type="button"
                  className="admin-auth-password-toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  disabled={submitting}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
                      <path
                        d="M4.3 4.3 19.7 19.7"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                      <path
                        d="M9.9 5.2A10.2 10.2 0 0 1 12 5c4.7 0 8.5 3 9.8 7-0.5 1.5-1.4 2.9-2.6 4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M6.4 8.2C4.8 9.2 3.6 10.5 2.9 12c1.3 4 5.1 7 9.8 7 1.5 0 3-.3 4.3-.9"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M14.2 14.3a3 3 0 0 1-4.4-4.1"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
                      <path
                        d="M2.9 12c1.3-4 5.1-7 9.8-7s8.5 3 9.8 7c-1.3 4-5.1 7-9.8 7s-8.5-3-9.8-7Z"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                      />
                      <circle cx="12.7" cy="12" r="2.9" fill="none" stroke="currentColor" strokeWidth="1.8" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
            {requiresOtp && (
              <div className="admin-auth-field">
                <label htmlFor="admin-otp">2FA OTP</label>
                <div className="admin-auth-input-wrap">
                  <input
                    id="admin-otp"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    pattern="^[0-9]{6}$"
                    required
                  />
                </div>
              </div>
            )}
            <button className="button brand admin-auth-submit" type="submit" disabled={submitting}>
              {submitting && <span className="admin-auth-submit__spinner" aria-hidden="true" />}
              <span>
                {submitting ? 'Authorizing...' : requiresOtp ? 'Verify OTP and Continue' : 'Sign In to Control Center'}
              </span>
            </button>
            {feedback && (
              <p className={`admin-auth-feedback is-${feedback.tone}`} role="status" aria-live="polite">
                {feedback.text}
              </p>
            )}
          </form>
          <div className="admin-auth-panel__foot">
            <p className="admin-auth-support">Need access? Request credentials from the super admin.</p>
            <Link to="/" className="admin-auth-store-link">
              Back to Storefront
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
