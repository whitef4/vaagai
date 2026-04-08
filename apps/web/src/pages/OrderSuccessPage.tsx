import { useState } from 'react'
import { motion } from 'framer-motion'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, ArrowRight, Download, Mail, Truck } from 'lucide-react'

import { useAuth } from '../context/useAuth'
import { ApiUnauthorizedError } from '../lib/api'
import { ConfettiExplosion, SparkleBurst } from '../components/animations/Confetti'
import { PaymentSuccessAnimation } from '../components/animations'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000'

export const OrderSuccessPage = () => {
  const { token, clearSession } = useAuth()
  const [params] = useSearchParams()
  const orderNumber = params.get('orderNumber')
  const amount = params.get('amount')
  const [downloadingReceipt, setDownloadingReceipt] = useState(false)
  const [downloadMessage, setDownloadMessage] = useState('')
  const [celebrationComplete, setCelebrationComplete] = useState(false)

  // Small banner animation: show the compact PaymentSuccessAnimation overlay briefly
  const [showOverlay, setShowOverlay] = useState(true)

  // Wait for the modal celebration, then dismiss to the full page
  const handleOverlayComplete = () => {
    setShowOverlay(false)
    setCelebrationComplete(true)
  }

  const handleDownloadReceipt = async () => {
    if (!orderNumber) {
      setDownloadMessage('Order number is missing for invoice download.')
      return
    }

    if (!token) {
      setDownloadMessage('Please login again to download your receipt.')
      return
    }

    setDownloadingReceipt(true)
    setDownloadMessage('')

    try {
      const response = await fetch(
        `${apiBaseUrl}/api/users/orders/${encodeURIComponent(orderNumber)}/invoice`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { message?: string } | null
        if (response.status === 401) {
          clearSession()
          throw new ApiUnauthorizedError(data?.message)
        }
        setDownloadMessage(data?.message ?? 'Unable to download receipt right now.')
        return
      }

      const blob = await response.blob()
      const blobUrl = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = `${orderNumber}-invoice.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(blobUrl)
      setDownloadMessage('Receipt downloaded successfully.')
    } catch (error) {
      setDownloadMessage(
        error instanceof Error ? error.message : 'Unable to download receipt right now.',
      )
    } finally {
      setDownloadingReceipt(false)
    }
  }

  const amountFormatted = amount ? `₹${Number(amount).toLocaleString('en-IN')}` : ''

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Celebration overlay modal — auto-dismisses */}
      <PaymentSuccessAnimation
        isVisible={showOverlay}
        orderNumber={orderNumber ?? undefined}
        amount={amount ? Number(amount) : undefined}
        onComplete={handleOverlayComplete}
      />

      {/* Full-page confetti + sparkle on first render */}
      {!showOverlay && (
        <>
          <ConfettiExplosion />
          <SparkleBurst />
        </>
      )}

      {/* Main confirmation section */}
      <motion.section
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 min-h-screen flex items-center justify-center px-4 py-20"
      >
        <div className="w-full max-w-lg text-center">
          {/* Animated green checkmark */}
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: celebrationComplete ? 1 : 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 12 }}
            className="mx-auto w-28 h-28 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center shadow-xl shadow-green-500/30 mb-8"
          >
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 300, delay: 0.15 }}
            >
              <Check className="w-14 h-14 text-white" strokeWidth={3} />
            </motion.div>
          </motion.div>

          {/* Headline */}
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-2"
          >
            Order Confirmed!
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="text-gray-500 dark:text-gray-400 text-base md:text-lg mb-8"
          >
            Your payment of{' '}
            <span className="font-semibold text-green-600 dark:text-green-400">
              {amountFormatted || '₹0'}
            </span>{' '}
            was successful.
          </motion.p>

          {/* Confirmation card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.35, type: 'spring' }}
            className="bg-white dark:bg-gray-800/70 backdrop-blur rounded-2xl border border-gray-200 dark:border-gray-700/50 shadow-xl p-6 md:p-8 mb-6 text-left"
          >
            <div className="grid grid-cols-2 gap-4 text-sm mb-6">
              <div>
                <p className="text-gray-400 dark:text-gray-500 mb-1">Order Number</p>
                <p className="font-mono font-semibold text-gray-900 dark:text-white dark:text-white">
                  {orderNumber ?? 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-gray-400 dark:text-gray-500 mb-1">Amount Paid</p>
                <p className="font-semibold text-gray-900 dark:text-white">
                  {amountFormatted || 'N/A'}
                </p>
              </div>
            </div>

            {/* What happens next */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex items-center gap-3 flex-1 bg-gray-50 dark:bg-gray-900/50 rounded-xl px-4 py-3">
                <Mail className="w-5 h-5 text-green-600 dark:text-green-400 shrink-0" />
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Confirmation email sent
                </p>
              </div>
              <div className="flex items-center gap-3 flex-1 bg-gray-50 dark:bg-gray-900/50 rounded-xl px-4 py-3">
                <Truck className="w-5 h-5 text-green-600 dark:text-green-400 shrink-0" />
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Tracking page ready
                </p>
              </div>
            </div>
          </motion.div>

          {/* Action buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.5 }}
            className="flex flex-wrap gap-3 justify-center"
          >
            <Link to="/products" className="inline-flex items-center gap-2 px-8 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold transition-colors shadow-lg shadow-green-600/30">
              Continue Shopping
              <ArrowRight className="w-4 h-4" />
            </Link>

            <button
              className="inline-flex items-center gap-2 px-6 py-3 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-xl font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              type="button"
              onClick={handleDownloadReceipt}
              disabled={downloadingReceipt}
            >
              <Download className="w-4 h-4" />
              {downloadingReceipt ? 'Preparing...' : 'Receipt'}
            </button>
          </motion.div>

          {downloadMessage && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-4 text-sm text-gray-500 dark:text-gray-400"
            >
              {downloadMessage}
            </motion.p>
          )}

          {/* Link to track order */}
          {orderNumber && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 }}
              className="mt-6"
            >
              <Link
                to={`/track-order?order=${encodeURIComponent(orderNumber)}`}
                className="text-sm text-green-600 dark:text-green-400 hover:underline inline-flex items-center gap-1"
              >
                Track your order
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </motion.div>
          )}
        </div>
      </motion.section>
    </div>
  )
}
