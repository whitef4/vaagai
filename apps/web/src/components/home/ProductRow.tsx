import { motion } from 'framer-motion'
import { useRef } from 'react'

import type { CatalogProduct } from '../../types/catalog'
import { SectionHeader } from './SectionHeader'
import { ProductCard } from '../product/ProductCard'
import { ReferenceGridProductCard } from '../product/ReferenceGridProductCard'

type ProductRowProps = {
  eyebrow?: string
  title: string
  subtitle: string
  products: CatalogProduct[]
  viewAllTo: string
  layout?: 'carousel' | 'grid'
  gridCols?: number
  variant?: 'default' | 'reference-grid'
  mobileQuickAdd?: boolean
  mobileTwoColumns?: boolean
}

export const ProductRow = ({
  eyebrow = 'Featured',
  title,
  subtitle,
  products,
  viewAllTo,
  layout = 'carousel',
  gridCols = 4,
  variant = 'default',
  mobileQuickAdd = false,
  mobileTwoColumns = false,
}: ProductRowProps) => {
  const rowRef = useRef<HTMLDivElement | null>(null)

  const scrollByOffset = (direction: 'left' | 'right') => {
    const container = rowRef.current
    if (!container) return
    const offset = direction === 'left' ? -340 : 340
    container.scrollBy({ left: offset, behavior: 'smooth' })
  }

  const isGrid = layout === 'grid'
  const isReferenceGrid = isGrid && variant === 'reference-grid'

  return (
    <motion.section
      className={isGrid ? 'space-y-6' : 'space-y-4'}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
    >
      <div className={isGrid ? 'space-y-6' : 'space-y-4'}>
        {isReferenceGrid ? (
          <div className="space-y-3 text-center">
            <div className="relative flex items-center justify-center">
              <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-zinc-300/80" />
              <h2 className="font-heading relative bg-[var(--color-off-white)] px-7 text-[clamp(2rem,4vw,3.2rem)] font-semibold leading-tight text-zinc-900">
                {title}
              </h2>
            </div>
            <span aria-hidden="true" className="mx-auto block h-[3px] w-20 rounded-full bg-brand-500" />
            <p className="mx-auto max-w-4xl text-sm text-zinc-500 sm:text-[1.05rem]">{subtitle}</p>
          </div>
        ) : (
          <>
            <SectionHeader
              eyebrow={eyebrow}
              title={title}
              subtitle={subtitle}
              viewAllTo={isGrid ? viewAllTo : undefined}
              centered
            />
            {!isGrid && products.length > 0 && (
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-brand-300/40 bg-white text-zinc-700 transition-all duration-200 hover:border-brand-500 hover:text-brand-600 hover:shadow-md active:scale-95"
                  aria-label={`Scroll ${title} left`}
                  onClick={() => scrollByOffset('left')}
                >
                  {'\u2190'}
                </button>
                <button
                  type="button"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-brand-300/40 bg-white text-zinc-700 transition-all duration-200 hover:border-brand-500 hover:text-brand-600 hover:shadow-md active:scale-95"
                  aria-label={`Scroll ${title} right`}
                  onClick={() => scrollByOffset('right')}
                >
                  {'\u2192'}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {products.length > 0 ? (
        isGrid ? (
          isReferenceGrid ? (
            <motion.div
              className={
                mobileTwoColumns
                  ? 'grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-4'
                  : 'grid grid-cols-1 gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-4'
              }
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            >
              {products.map((product, index) => (
                <ReferenceGridProductCard
                  key={product.id}
                  product={product}
                  animationDelay={Math.min(index, 12) * 0.05}
                  mobileQuickAdd={mobileQuickAdd}
                  imageHeightClassName={mobileTwoColumns ? 'h-[210px] sm:h-[290px]' : 'h-[290px]'}
                />
              ))}
            </motion.div>
          ) : (
            <motion.div
              className={`grid grid-cols-1 gap-5 sm:grid-cols-2 ${gridCols === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            >
              {products.map((product, index) => (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ delay: Math.min(index, 12) * 0.05, duration: 0.35, ease: 'easeOut' }}
                  className="flex justify-center"
                >
                  <ProductCard product={product} />
                </motion.div>
              ))}
            </motion.div>
          )
        ) : (
          <motion.div
            ref={rowRef}
            className="flex gap-4 overflow-x-auto pb-2"
            initial={{ opacity: 0, x: 18 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          >
            {products.map((product, index) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: Math.min(index, 8) * 0.06, duration: 0.35, ease: 'easeOut' }}
              >
                <ProductCard product={product} />
              </motion.div>
            ))}
          </motion.div>
        )
      ) : (
        <div className="rounded-2xl border border-brand-300/40 bg-white px-4 py-8 text-sm text-zinc-500">
          Products will appear here soon.
        </div>
      )}

      {isGrid && viewAllTo && !isReferenceGrid && (
        <div className="flex justify-center pt-4">
          <a
            href={viewAllTo}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-brand-600 transition-all hover:text-brand-500 hover:gap-3"
          >
            View All Collections
            <span aria-hidden="true">-&gt;</span>
          </a>
        </div>
      )}
    </motion.section>
  )
}
