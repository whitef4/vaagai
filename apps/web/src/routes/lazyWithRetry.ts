import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

const RETRY_KEY = 'vaagay:lazy-import-retry-once'

const isRecoverableImportError = (error: unknown): boolean => {
  const message = error instanceof Error ? error.message : String(error)
  return /Failed to fetch dynamically imported module|Importing a module script failed|Outdated Optimize Dep/i.test(message)
}

const getRetryFlag = (): boolean => {
  if (typeof window === 'undefined') return false
  try {
    return window.sessionStorage.getItem(RETRY_KEY) === '1'
  } catch {
    return false
  }
}

const setRetryFlag = (value: boolean) => {
  if (typeof window === 'undefined') return
  try {
    if (value) {
      window.sessionStorage.setItem(RETRY_KEY, '1')
    } else {
      window.sessionStorage.removeItem(RETRY_KEY)
    }
  } catch {
    // Ignore storage failures and keep app usable.
  }
}

type ImportFactory<T extends ComponentType<any>> = () => Promise<{ default: T }>

export const lazyWithRetry = <T extends ComponentType<any>>(
  importFactory: ImportFactory<T>,
): LazyExoticComponent<T> => {
  return lazy(async () => {
    try {
      const module = await importFactory()
      setRetryFlag(false)
      return module
    } catch (error) {
      if (isRecoverableImportError(error) && typeof window !== 'undefined' && !getRetryFlag()) {
        setRetryFlag(true)
        window.location.reload()
        // Keep Suspense pending until browser reloads.
        return new Promise<{ default: T }>(() => {
          // Intentionally unresolved promise while browser performs full reload.
        })
      }

      setRetryFlag(false)
      throw error
    }
  })
}
