import { motion } from 'framer-motion'
import type { CatalogProduct } from '../../types/catalog'
import { ReferenceGridProductCard } from './ReferenceGridProductCard'

type ProductGridProps = {
  products: CatalogProduct[]
  loading: boolean
  mobileQuickAdd?: boolean
  mobileTwoColumns?: boolean
}

const SkeletonCard = () => (
  <div className="animate-pulse text-center">
    <div className="group overflow-hidden rounded-2xl border border-brand-200/40 bg-white/80 shadow-premium">
      <div className="skeleton-image h-64 sm:h-72 w-full rounded-none" />
    </div>
    <div className="mx-auto mt-4 h-4 w-4/5 rounded-lg bg-zinc-200/70" />
    <div className="mx-auto mt-3 h-3 w-2/3 rounded-lg bg-zinc-100/60" />
    <div className="mx-auto mt-3 h-3 w-1/2 rounded-lg bg-zinc-100/50" />
  </div>
)

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.04, delayChildren: 0.06 },
  },
}

const getGridClass = (mobileTwoColumns: boolean) => {
  if (mobileTwoColumns) {
    return 'grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
  }
  return 'grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
}

export const ProductGrid = ({
  products,
  loading,
  mobileQuickAdd = false,
  mobileTwoColumns = false,
}: ProductGridProps) => {
  const gridClassName = getGridClass(mobileTwoColumns)

  if (loading) {
    return (
      <div className={gridClassName}>
        {Array.from({ length: 8 }).map((_, index) => (
          <SkeletonCard key={`skeleton-${index}`} />
        ))}
      </div>
    )
  }

  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-brand-200/40 bg-white/80 p-10 text-center text-sm text-zinc-500 shadow-premium-sm backdrop-blur-sm">
        <p className="text-lg font-semibold mb-1">No products found</p>
        <p className="text-zinc-400 text-sm">Try adjusting your filters or search term</p>
      </div>
    )
  }

  return (
    <motion.div
      className={gridClassName}
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {products.map((product, index) => (
        <motion.div
          key={product.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: Math.min(index, 8) * 0.05 }}
        >
          <ReferenceGridProductCard
            product={product}
            animationDelay={Math.min(index, 10) * 0.03}
            mobileQuickAdd={mobileQuickAdd}
            imageHeightClassName={mobileTwoColumns ? 'h-[180px] sm:h-[240px] lg:h-[290px]' : 'h-[200px] sm:h-[260px] lg:h-[290px]'}
          />
        </motion.div>
      ))}
    </motion.div>
  )
}
