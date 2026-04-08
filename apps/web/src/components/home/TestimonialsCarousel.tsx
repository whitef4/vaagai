import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { Autoplay } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'

import { fetchTopReviews, type TopReview } from '../../lib/api'
import { SectionHeader } from './SectionHeader'
import { StarRating } from '../ui/StarRating'

import 'swiper/css'

const getAvatarFallbackDataUrl = (name: string) => {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  const initials = (words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')
  const safeInitials = (initials || 'U').toUpperCase().slice(0, 2)
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop stop-color='#d4e4db' offset='0%'/><stop stop-color='#89ad9c' offset='100%'/></linearGradient></defs><rect width='96' height='96' fill='url(#g)'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' font-family='Manrope, Arial, sans-serif' font-size='34' font-weight='700' fill='#123025'>${safeInitials}</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const TestimonialsCarousel = () => {
  const [reviews, setReviews] = useState<TopReview[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const run = async () => {
      try {
        const data = await fetchTopReviews()
        if (!active) return
        setReviews(data.reviews)
      } finally {
        if (active) setLoading(false)
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [])

  const slides = useMemo(
    () =>
      reviews.filter((item) => item.comment.trim().length > 0).map((item) => ({
        id: item.id,
        rating: item.rating,
        quote: item.comment,
        customerName: item.user.name,
        customerMeta: `${item.user.orderCount} orders`,
        avatarUrl: item.user.avatarUrl,
        productName: item.product.name,
      })),
    [reviews],
  )

  return (
    <section className="space-y-4">
      <SectionHeader
        eyebrow="Community"
        title="What Our Customers Say"
        subtitle="Real feedback from families across Tamil Nadu who shop Vaagay regularly."
        centered
      />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
      >
        {loading && (
          <div className="rounded-2xl border border-brand-300/40 bg-white px-4 py-8 text-sm text-zinc-500">
            Loading customer reviews...
          </div>
        )}
        {!loading && slides.length === 0 && (
          <div className="rounded-2xl border border-brand-300/40 bg-white px-4 py-8 text-sm text-zinc-500">
            No customer reviews yet.
          </div>
        )}
        {!loading && slides.length > 0 && (
        <Swiper
          modules={[Autoplay]}
          loop
          speed={750}
          slidesPerView={1.1}
          spaceBetween={14}
          breakpoints={{
            640: {
              slidesPerView: 2,
              spaceBetween: 16,
            },
            1024: {
              slidesPerView: 3,
              spaceBetween: 18,
            },
          }}
          autoplay={{
            delay: 2600,
            disableOnInteraction: false,
            pauseOnMouseEnter: true,
          }}
          className="pb-2"
        >
          {slides.map((item, index) => (
            <SwiperSlide key={item.id} className="h-auto">
              <motion.article
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ delay: index * 0.06, duration: 0.3, ease: 'easeOut' }}
                whileHover={{ y: -5 }}
                className="flex h-full flex-col rounded-2xl border border-brand-300/45 bg-brand-300/20 p-4 shadow-[0_12px_28px_rgba(26,107,58,0.08)]"
              >
                <StarRating rating={item.rating} showValue={false} sizeClassName="h-4 w-4" />
                <p className="mt-3 text-sm leading-relaxed text-zinc-700">&quot;{item.quote}&quot;</p>
                <p className="mt-3 text-xs font-medium text-brand-700">Product: {item.productName}</p>
                <div className="mt-auto pt-4">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={item.avatarUrl}
                      alt={`${item.customerName} profile`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 rounded-full border border-brand-300/50 object-cover"
                      onError={(event) => {
                        if (event.currentTarget.dataset.fallbackApplied === 'true') return
                        event.currentTarget.dataset.fallbackApplied = 'true'
                        event.currentTarget.src = getAvatarFallbackDataUrl(item.customerName)
                      }}
                    />
                    <div>
                      <p className="text-sm font-semibold text-zinc-900">{item.customerName}</p>
                      <p className="text-xs text-zinc-600">{item.customerMeta}</p>
                    </div>
                  </div>
                </div>
              </motion.article>
            </SwiperSlide>
          ))}
        </Swiper>
        )}
      </motion.div>
    </section>
  )
}
