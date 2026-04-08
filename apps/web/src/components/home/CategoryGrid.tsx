import { motion } from 'framer-motion'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Autoplay, Pagination } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'

import 'swiper/css'
import 'swiper/css/pagination'

type CategoryItem = {
  id: string
  slug: string
  name: string
  image: string
  to?: string
}

type CategoryGridProps = {
  categories: CategoryItem[]
}

const toAliasKey = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')

const CATEGORY_LABEL_ALIASES: Record<string, string> = {
  'spices-edibles': 'Spices',
  'millet-noodles-vermicelli': 'Millet Noodles',
  'cold-pressed-oils': 'Cold Pressed Oil',
  'jaggery-sweeteners': 'Jaggery',
}

const toDisplayLabel = (name: string) => CATEGORY_LABEL_ALIASES[toAliasKey(name)] ?? name

export const CategoryGrid = ({ categories }: CategoryGridProps) => {
  const shouldAutoRotate = useMemo(() => categories.length > 6, [categories.length])
  const displayCategories = useMemo(
    () => (shouldAutoRotate ? categories : categories.slice(0, 6)),
    [categories, shouldAutoRotate],
  )

  if (!categories.length) {
    return null
  }

  const renderCategoryCard = (category: CategoryItem, index: number) => (
    <motion.div
      key={category.id}
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ delay: Math.min(index, 10) * 0.04, duration: 0.3, ease: 'easeOut' }}
      className="h-full"
    >
      <Link
        to={category.to ?? `/collections/${category.slug}`}
        className="group flex h-full min-h-[108px] flex-col items-center text-center sm:min-h-[134px] lg:min-h-[206px]"
      >
        <div className="relative h-[78px] w-[78px] overflow-hidden rounded-full bg-white transition duration-300 group-hover:scale-[1.02] sm:h-[106px] sm:w-[106px] lg:h-[176px] lg:w-[176px]">
          <img
            src={category.image}
            alt={category.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
        <p className="mt-2 line-clamp-2 min-h-[1.9rem] text-[11px] font-medium leading-snug text-zinc-800 sm:mt-3 sm:min-h-[2.2rem] sm:text-[13px] lg:mt-4 lg:min-h-[2.5rem] lg:text-[1.05rem]">
          {toDisplayLabel(category.name)}
        </p>
      </Link>
    </motion.div>
  )

  return (
    <section className="space-y-1.5 sm:space-y-2 lg:space-y-2.5">
      <div className="text-center">
        <h2 className="font-heading text-[clamp(2rem,4vw,3.2rem)] font-semibold leading-tight tracking-[0.01em] text-zinc-900">
          Our Organic Range
        </h2>
      </div>

      {!shouldAutoRotate ? (
        <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-start justify-center gap-x-4 gap-y-3 sm:gap-x-7 sm:gap-y-4 lg:gap-x-8 lg:gap-y-4">
          {displayCategories.map((category, index) => (
            <div key={category.id} className="w-[96px] sm:w-[124px] lg:w-[188px]">
              {renderCategoryCard(category, index)}
            </div>
          ))}
        </div>
      ) : (
        <Swiper
          modules={[Autoplay, Pagination]}
          speed={680}
          grabCursor
          watchSlidesProgress
          slidesPerView={3.2}
          slidesPerGroup={1}
          spaceBetween={14}
          allowTouchMove={categories.length > 1}
          loop
          autoplay={{
            delay: 2800,
            disableOnInteraction: false,
            pauseOnMouseEnter: true,
          }}
          pagination={{
            el: '.organic-range-pagination',
            clickable: true,
            bulletClass: 'organic-range-bullet',
            bulletActiveClass: 'is-active',
          }}
          breakpoints={{
            480: {
              slidesPerView: 4,
              slidesPerGroup: 1,
              spaceBetween: 16,
            },
            768: {
              slidesPerView: 5,
              slidesPerGroup: 2,
              spaceBetween: 18,
            },
            1024: {
              slidesPerView: 6,
              slidesPerGroup: 3,
              spaceBetween: 20,
            },
          }}
          className="organic-range-swiper"
        >
          {categories.map((category, index) => (
            <SwiperSlide key={category.id} className="h-auto">
              {renderCategoryCard(category, index)}
            </SwiperSlide>
          ))}
        </Swiper>
      )}

      {shouldAutoRotate && <div className="organic-range-pagination" aria-hidden="true" />}
    </section>
  )
}
