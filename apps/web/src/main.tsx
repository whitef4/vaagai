import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import App from './App'
import { AppErrorBoundary } from './components/system/AppErrorBoundary'
import './index.css'

const disableBrowserZoom = () => {
  if (typeof window === 'undefined') return

  const blockedZoomKeys = new Set(['+', '-', '=', '_', '0'])

  const handleKeyDown = (event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey)) return
    if (blockedZoomKeys.has(event.key)) {
      event.preventDefault()
    }
  }

  const handleWheel = (event: WheelEvent) => {
    if (event.ctrlKey) {
      event.preventDefault()
    }
  }

  const handleGesture = (event: Event) => {
    event.preventDefault()
  }

  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('wheel', handleWheel, { passive: false })
  document.addEventListener('gesturestart', handleGesture)
  document.addEventListener('gesturechange', handleGesture)
  document.addEventListener('gestureend', handleGesture)
}

disableBrowserZoom()

if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual'
}

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Root element #root was not found.')
}

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AppErrorBoundary>
  </StrictMode>,
)
