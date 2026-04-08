import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Sprout, Home, ShoppingBag } from 'lucide-react'

export const NotFoundPage = () => {
  return (
    <div className="flex min-h-[80vh] items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center"
      >
        {/* Large 404 number */}
        <div className="relative">
          <motion.p
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 15 }}
            className="text-9xl font-bold text-gradient animate-gradient-shift bg-premium-gradient bg-[length:200%_auto] bg-clip-text text-transparent sm:text-[10rem] select-none"
          >
            404
          </motion.p>
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="absolute -top-4 right-8 sm:right-12 text-brand-400"
          >
            <Sprout className="w-8 h-8" />
          </motion.div>
        </div>

        <p className="mt-2 text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">Oops! You wandered off the farm</p>
        <h2 className="mt-2 text-2xl font-semibold text-zinc-900 sm:text-3xl">Page not found</h2>
        <p className="mt-2 text-sm text-zinc-500 max-w-md mx-auto">
          The page you're looking for might have been harvested or moved elsewhere.
        </p>

        <div className="mt-8 flex flex-wrap gap-3 justify-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 transition-colors"
          >
            <Home className="w-4 h-4" /> Back to Home
          </Link>
          <Link
            to="/collections"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-700 hover:border-brand-300 hover:text-brand-600 transition-colors"
          >
            <ShoppingBag className="w-4 h-4" /> Browse Products
          </Link>
        </div>
      </motion.div>
    </div>
  )
}
