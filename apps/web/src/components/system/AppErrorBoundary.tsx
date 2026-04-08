import { Component, type ErrorInfo, type ReactNode } from 'react'

const PERSIST_KEYS = [
  'vaagay-cart-v1',
  'vaagay-wishlist-v1',
  'vaagay-auth-v1',
  'vaagay-orders-v1',
  'vaagay-auth-users-v1',
]
const IMPORT_RECOVERY_KEY = 'vaagay:error-boundary-import-reload-once'

const isRecoverableImportError = (error: unknown): boolean => {
  const message = error instanceof Error ? error.message : String(error)
  return /Failed to fetch dynamically imported module|Importing a module script failed|Outdated Optimize Dep/i.test(message)
}

type Props = {
  children: ReactNode
}

type State = {
  hasError: boolean
  errorMessage: string
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: '',
  }

  componentDidMount() {
    if (typeof window === 'undefined') return
    try {
      window.sessionStorage.removeItem(IMPORT_RECOVERY_KEY)
    } catch {
      // Ignore storage failures.
    }
  }

  static getDerivedStateFromError(error: unknown): State {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
    return {
      hasError: true,
      errorMessage: message,
    }
  }

  componentDidCatch(error: unknown, errorInfo: ErrorInfo) {
    // Keep full stack in console for debugging while showing a friendly in-app fallback.
    console.error('AppErrorBoundary captured an error', error, errorInfo)

    if (typeof window === 'undefined') return
    if (!isRecoverableImportError(error)) return

    try {
      const hasRetried = window.sessionStorage.getItem(IMPORT_RECOVERY_KEY) === '1'
      if (hasRetried) return
      window.sessionStorage.setItem(IMPORT_RECOVERY_KEY, '1')
      window.location.reload()
    } catch {
      // Ignore storage failures and keep fallback UI visible.
    }
  }

  private resetLocalData = () => {
    if (typeof window === 'undefined') return
    for (const key of PERSIST_KEYS) {
      try {
        window.localStorage.removeItem(key)
      } catch {
        // Ignore storage failures and continue removing what we can.
      }
    }
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <main className="mx-auto mt-12 max-w-3xl rounded-2xl border border-red-200 bg-white p-6 text-zinc-900 shadow-sm">
        <h1 className="text-2xl font-semibold text-red-700">Something went wrong while loading the app</h1>
        <p className="mt-3 text-sm text-zinc-700">
          Please refresh once. If the issue continues, reset local data and reload.
        </p>
        <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{this.state.errorMessage}</p>
        <button
          type="button"
          onClick={this.resetLocalData}
          className="mt-4 inline-flex items-center rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white transition hover:bg-brand-700"
        >
          Reset Local Data
        </button>
      </main>
    )
  }
}
