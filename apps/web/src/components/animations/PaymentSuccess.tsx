import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface PaymentSuccessAnimationProps {
  isVisible: boolean
  onComplete?: () => void
  orderNumber?: string
  amount?: number
}

export const PaymentSuccessAnimation = ({
  isVisible,
  onComplete,
  orderNumber,
  amount,
}: PaymentSuccessAnimationProps) => {
  const [stage, setStage] = useState(0)

  useEffect(() => {
    if (isVisible) {
      const stage1 = setTimeout(() => setStage(1), 500)
      const stage2 = setTimeout(() => setStage(2), 1500)
      const stage3 = setTimeout(() => {
        setStage(3)
        onComplete?.()
      }, 3000)

      return () => {
        clearTimeout(stage1)
        clearTimeout(stage2)
        clearTimeout(stage3)
      }
    }
  }, [isVisible, onComplete])

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="relative bg-white dark:bg-gray-900 rounded-3xl p-8 md:p-12 max-w-md w-full mx-4 shadow-2xl overflow-hidden"
          >
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="absolute rounded-full border-4 border-green-500/30"
                  initial={{ width: 0, height: 0, opacity: 1 }}
                  animate={
                    stage >= 1
                      ? {
                          width: [0, 300, 400],
                          height: [0, 300, 400],
                          opacity: [1, 0.5, 0],
                        }
                      : {}
                  }
                  transition={{
                    duration: 1.5,
                    delay: i * 0.2,
                    ease: 'easeOut',
                  }}
                />
              ))}
            </div>

            <div className="relative flex flex-col items-center text-center">
              <div className="relative mb-6">
                <motion.div
                  className="w-24 h-24 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center shadow-xl"
                  initial={{ scale: 0, rotate: -180 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 20 }}
                >
                  <svg
                    className="w-12 h-12 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={3}
                  >
                    <motion.path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.5, delay: 0.3 }}
                    />
                  </svg>
                </motion.div>

                {stage >= 1 && [
                  { x: -40, y: -20, delay: 0 },
                  { x: 40, y: -30, delay: 0.1 },
                  { x: -30, y: 30, delay: 0.2 },
                  { x: 35, y: 25, delay: 0.3 },
                ].map((pos, i) => (
                  <motion.div
                    key={i}
                    className="absolute w-3 h-3 bg-yellow-400 rounded-full"
                    style={{ left: '50%', top: '50%' }}
                    initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                    animate={{
                      x: pos.x,
                      y: pos.y,
                      scale: [0, 1, 0],
                      opacity: [1, 1, 0],
                    }}
                    transition={{
                      duration: 0.6,
                      delay: pos.delay + 0.5,
                    }}
                  />
                ))}
              </div>

              <motion.h2
                className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
              >
                Payment Successful!
              </motion.h2>

              <motion.p
                className="text-gray-600 dark:text-gray-300 mb-4"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
              >
                Thank you for your purchase
              </motion.p>

              {amount && (
                <motion.div
                  className="text-3xl font-bold text-green-600 dark:text-green-400 mb-2"
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.6, type: 'spring' }}
                >
                  ₹{amount.toLocaleString('en-IN')}
                </motion.div>
              )}

              {orderNumber && (
                <motion.div
                  className="bg-gray-100 dark:bg-gray-800 rounded-lg px-4 py-2 mb-6"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.7 }}
                >
                  <span className="text-sm text-gray-500 dark:text-gray-400">Order #</span>
                  <span className="text-sm font-mono font-semibold text-gray-900 dark:text-white ml-1">
                    {orderNumber}
                  </span>
                </motion.div>
              )}

              <motion.div
                className="flex gap-3"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 }}
              >
                <button
                  onClick={() => onComplete?.()}
                  className="px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold transition-colors"
                >
                  Continue Shopping
                </button>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
