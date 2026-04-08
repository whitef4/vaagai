import { motion } from 'framer-motion'
import { Autoplay, Pagination } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'

import { SectionHeader } from './SectionHeader'

import 'swiper/css'
import 'swiper/css/pagination'

type FeatureItem = {
  id: string
  title: string
  description: string
  defaultImageUrl: string
}

const FEATURE_ITEMS: FeatureItem[] = [
  {
    id: 'feature-organic',
    title: '100% Organic',
    description: 'Farm-sourced ingredients with clean-label transparency across every batch.',
    defaultImageUrl: 'https://picsum.photos/seed/vaagay-feature-organic/720/520',
  },
  {
    id: 'feature-farm-direct',
    title: 'Farm Direct',
    description: 'Direct procurement from producer groups for better freshness and fair pricing.',
    defaultImageUrl: 'https://picsum.photos/seed/vaagay-feature-farm-direct/720/520',
  },
  {
    id: 'feature-lab-tested',
    title: 'Lab Tested',
    description: 'Routine quality checks for purity, safety, and consistency you can trust.',
    defaultImageUrl: 'https://picsum.photos/seed/vaagay-feature-lab-tested/720/520',
  },
  {
    id: 'feature-eco-packaging',
    title: 'Eco Packaging',
    description: 'Responsible packaging choices designed to reduce waste and protect products.',
    defaultImageUrl: 'https://picsum.photos/seed/vaagay-feature-eco-packaging/720/520',
  },
]

type WhyChooseUsProps = {
  featureImages?: Record<string, string>
}

export const WhyChooseUs = ({ featureImages = {} }: WhyChooseUsProps) => {
  return (
    <section className="space-y-3">
      <div className="text-center sm:hidden">
        <h2 className="text-[20px] font-semibold uppercase tracking-[0.5px] leading-[30px] text-zinc-900">WHY CHOOSE US</h2>
        <p className="mx-auto mt-1.5 max-w-3xl text-[14px] font-semibold text-zinc-500">
          Built for modern families who want premium organic essentials.
        </p>
      </div>
      <div className="hidden sm:block">
        <SectionHeader
          eyebrow="Why Vaagay"
          title="Why Choose Us"
          subtitle="Built for modern families who want premium organic essentials without compromise."
          centered
        />
      </div>

      <div className="mx-auto w-full max-w-[1380px] px-1 sm:px-0">
        <div className="hidden sm:grid sm:grid-cols-2 sm:gap-5 xl:grid-cols-4">
          {FEATURE_ITEMS.map((item, index) => (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ delay: index * 0.08, duration: 0.35, ease: 'easeOut' }}
              whileHover={{ y: -6 }}
              className="flex h-full flex-col rounded-none bg-transparent p-4"
            >
              <div className="overflow-hidden rounded-none bg-transparent">
                <img
                  src={featureImages[item.id] ?? item.defaultImageUrl}
                  alt={`${item.title} feature`}
                  className="block aspect-[4/5] h-auto w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <h3 className="mt-3 text-base font-semibold text-zinc-900">{item.title}</h3>
              <p className="mt-1 text-sm text-zinc-600">{item.description}</p>
            </motion.article>
          ))}
        </div>

        <div className="block sm:hidden">
          <Swiper
            modules={[Autoplay, Pagination]}
            slidesPerView={2}
            slidesPerGroup={1}
            spaceBetween={10}
            centeredSlides={false}
            loop
            loopAdditionalSlides={FEATURE_ITEMS.length}
            observer
            observeParents
            watchOverflow={false}
            speed={560}
            autoplay={{
              delay: 1800,
              disableOnInteraction: false,
              pauseOnMouseEnter: false,
              waitForTransition: false,
            }}
            onSwiper={(swiper) => {
              swiper.autoplay.start()
            }}
            className="concern-mobile-swiper"
            pagination={{
              el: '.why-mobile-pagination',
              clickable: true,
              bulletClass: 'concern-mobile-bullet',
              bulletActiveClass: 'is-active',
            }}
          >
            {FEATURE_ITEMS.map((item) => (
              <SwiperSlide key={item.id} className="h-auto">
                <article className="mx-auto flex w-full max-w-[176px] flex-col items-center text-center">
                  <div className="h-[184px] w-[184px]">
                    <img
                      src={featureImages[item.id] ?? item.defaultImageUrl}
                      alt={`${item.title} feature`}
                      className="h-full w-full object-contain"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <h3 className="mt-2 line-clamp-2 text-[18px] font-medium leading-[1.25] text-zinc-900">{item.title}</h3>
                </article>
              </SwiperSlide>
            ))}
          </Swiper>
          <div className="why-mobile-pagination" aria-hidden="true" />
        </div>
      </div>
    </section>
  )
}
