import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { useInView } from 'react-intersection-observer'
import { Autoplay, Pagination } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'

import { fetchProducts, fetchTopReviews } from '../../lib/api'

import 'swiper/css'
import 'swiper/css/pagination'

type CounterItem = {
  id: string
  value: number | null
  prefix?: string
  suffix?: string
  disableGrouping?: boolean
  label: string
  description: string
}

const AnimatedCounterValue = ({
  value,
  active,
  disableGrouping = false,
}: {
  value: number | null
  active: boolean
  disableGrouping?: boolean
}) => {
  const [currentValue, setCurrentValue] = useState(0)

  useEffect(() => {
    if (!active || value === null) return

    const durationMs = 2000
    let frameId = 0
    let startTime = 0

    const tick = (timestamp: number) => {
      if (!startTime) startTime = timestamp
      const progress = Math.min((timestamp - startTime) / durationMs, 1)
      const eased = 1 - (1 - progress) ** 3
      setCurrentValue(Math.round(value * eased))
      if (progress < 1) frameId = window.requestAnimationFrame(tick)
    }

    frameId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frameId)
  }, [active, value])

  if (value === null) return <>--</>
  return <>{new Intl.NumberFormat('en-IN', { useGrouping: !disableGrouping }).format(active ? currentValue : 0)}</>
}

export const TrustCounters = () => {
  const [liveStats, setLiveStats] = useState<{
    products: number | null
    categories: number | null
    totalReviews: number | null
  }>({
    products: null,
    categories: null,
    totalReviews: null,
  })

  const shouldReduceMotion = useReducedMotion()
  const { ref, inView } = useInView({ triggerOnce: true, threshold: 0.25 })

  useEffect(() => {
    let active = true
    const run = async () => {
      const [productsResult, reviewsResult] = await Promise.allSettled([fetchProducts(), fetchTopReviews()])
      if (!active) return

      const products = productsResult.status === 'fulfilled' ? productsResult.value : null
      const categories =
        products && products.length > 0
          ? new Set(
              products
                .map((product) => product.category?.trim().toLowerCase() ?? '')
                .filter(Boolean),
            ).size
          : products
            ? 0
            : null

      const totalReviews = reviewsResult.status === 'fulfilled' ? reviewsResult.value.summary.totalReviews : null

      setLiveStats({
        products: products ? products.length : null,
        categories,
        totalReviews,
      })
    }

    void run()
    return () => {
      active = false
    }
  }, [])

  const counterItems: CounterItem[] = useMemo(
    () => [
      {
        id: 'counter-products',
        value: liveStats.products,
        label: 'Products',
        description: 'Live products currently available on Vaagay',
      },
      {
        id: 'counter-categories',
        value: liveStats.categories,
        label: 'Categories',
        description: 'Active collections based on live Vaagay catalog',
      },
      {
        id: 'counter-reviews',
        value: liveStats.totalReviews,
        label: 'Verified Reviews',
        description: 'Published customer reviews from Vaagay users',
      },
      {
        id: 'counter-since',
        value: 2025,
        prefix: 'Since ',
        disableGrouping: true,
        label: 'Founded',
        description: 'Vaagay started serving families in 2025',
      },
    ],
    [liveStats],
  )

  const renderCard = (item: CounterItem, index: number) => (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{ delay: index * 0.08, duration: 0.35, ease: 'easeOut' }}
      whileHover={shouldReduceMotion ? undefined : { y: -4 }}
      className="group relative h-full overflow-hidden rounded-2xl border border-white/30 bg-black/10 p-4 backdrop-blur-sm sm:p-5"
    >
      <span aria-hidden="true" className="absolute left-0 top-0 h-full w-[3px] bg-gradient-to-b from-white/75 via-white/50 to-transparent" />
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/90">{item.label}</p>
      <p className="mt-2 text-3xl font-bold leading-none text-white sm:text-[2.05rem]">
        {item.prefix ?? ''}
        <AnimatedCounterValue value={item.value} active={inView} disableGrouping={item.disableGrouping} />
        {item.suffix ?? ''}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-white/90">{item.description}</p>
    </motion.article>
  )

  return (
    <section
      ref={ref}
      className="relative overflow-hidden rounded-3xl border border-brand-700/35 bg-gradient-to-r from-brand-700 via-brand-600 to-brand-700 p-5 text-white shadow-[0_20px_40px_rgba(20,83,45,0.24)] sm:p-7"
    >
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 left-[10%] h-28 w-28 rounded-full bg-white/12 blur-3xl"
        animate={shouldReduceMotion ? undefined : { x: [0, 14, -8, 0], y: [0, -8, 6, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-12 right-[12%] h-32 w-32 rounded-full bg-white/10 blur-3xl"
        animate={shouldReduceMotion ? undefined : { x: [0, -10, 8, 0], y: [0, 10, -6, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(255,255,255,0.18),transparent_42%),radial-gradient(circle_at_82%_84%,rgba(255,255,255,0.12),transparent_44%)]"
      />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="relative"
      >
        <div className="mb-4 sm:mb-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/85">Trust Metrics</p>
          <h3 className="mt-1 text-[clamp(1.25rem,2vw,1.65rem)] font-bold leading-tight text-white">Vaagay At A Glance</h3>
        </div>

        <div className="hidden gap-4 lg:grid lg:grid-cols-4">
          {counterItems.map((item, index) => (
            <div key={item.id}>{renderCard(item, index)}</div>
          ))}
        </div>

        <div className="lg:hidden">
          <Swiper
            modules={[Autoplay, Pagination]}
            speed={680}
            loop={counterItems.length > 1}
            grabCursor
            watchSlidesProgress
            slidesPerView={1.08}
            spaceBetween={14}
            autoplay={
              shouldReduceMotion
                ? false
                : {
                    delay: 2600,
                    disableOnInteraction: false,
                    pauseOnMouseEnter: true,
                  }
            }
            pagination={{
              el: '.trust-counters-pagination',
              clickable: true,
              bulletClass: 'trust-counters-bullet',
              bulletActiveClass: 'is-active',
            }}
            breakpoints={{
              560: {
                slidesPerView: 1.4,
                spaceBetween: 16,
              },
              768: {
                slidesPerView: 2,
                spaceBetween: 18,
              },
            }}
            className="trust-counters-swiper pb-1"
          >
            {counterItems.map((item, index) => (
              <SwiperSlide key={item.id} className="h-auto">
                {renderCard(item, index)}
              </SwiperSlide>
            ))}
          </Swiper>
          <div className="trust-counters-pagination mt-4" aria-label="Trust counters carousel indicators" />
        </div>
      </motion.div>
    </section>
  )
}
