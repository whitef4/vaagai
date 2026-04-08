import { motion } from 'framer-motion'
import { Autoplay, Pagination } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'

import diabetesFriendlyImage from '../../assets/shop-by-concern/diabetes-friendly.jpg'
import highProteinEssentialsImage from '../../assets/shop-by-concern/high-protein-essentials.jpg'
import kidsWellnessImage from '../../assets/shop-by-concern/kids-wellness.jpg'
import pregnancyCareImage from '../../assets/shop-by-concern/pregnancy-care.jpg'

import 'swiper/css'
import 'swiper/css/pagination'

const CONCERNS = [
  {
    id: 'concern-pregnancy',
    title: 'Pregnancy Care \u{1F9E1}',
    imageUrl: pregnancyCareImage,
    imageAlt: 'Pregnancy care illustration',
  },
  {
    id: 'concern-kids',
    title: 'Kids Wellness \u{1F31F}',
    imageUrl: kidsWellnessImage,
    imageAlt: 'Kids wellness illustration',
  },
  {
    id: 'concern-diabetes',
    title: 'Diabetes-Friendly \u{1FA7A}',
    imageUrl: diabetesFriendlyImage,
    imageAlt: 'Diabetes friendly illustration',
  },
  {
    id: 'concern-protein',
    title: 'High-Protein Essentials \u{1F4AA}',
    imageUrl: highProteinEssentialsImage,
    imageAlt: 'High protein essentials illustration',
  },
]

export const TrustBadges = () => {
  const containerVariants = {
    hidden: { opacity: 0, y: 16 },
    show: {
      opacity: 1,
      y: 0,
      transition: {
        staggerChildren: 0.1,
      },
    },
  }

  const cardVariants = {
    hidden: { opacity: 0, y: 12 },
    show: { opacity: 1, y: 0 },
  }

  return (
    <section className="space-y-3 bg-[var(--color-off-white)] px-4 py-2 pb-0 sm:space-y-6 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
      <div className="text-center">
        <h2 className="text-[20px] font-semibold uppercase tracking-[0.5px] leading-[30px] text-zinc-900">
          SHOP BY CONCERN
        </h2>
        <p className="mx-auto mt-1.5 max-w-3xl text-[14px] font-semibold text-zinc-500">
          Choose products tailored to your health and wellness needs.
        </p>
      </div>

      <motion.div
        className="mx-auto w-full max-w-[1380px]"
        variants={containerVariants}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.2 }}
      >
        <div className="hidden gap-8 sm:grid sm:grid-cols-2 xl:grid-cols-4">
          {CONCERNS.map((concern, index) => (
            <motion.article
              key={concern.id}
              variants={cardVariants}
              transition={{ delay: index * 0.02, duration: 0.35, ease: 'easeOut' }}
              whileHover={{ y: -4 }}
              className="mx-auto flex w-full max-w-[320px] flex-col items-center text-center"
            >
              <div className="h-[250px] w-[250px] sm:h-[280px] sm:w-[280px]">
                <img
                  src={concern.imageUrl}
                  alt={concern.imageAlt}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-contain"
                />
              </div>
              <h3 className="mt-4 text-[16px] font-medium leading-[1.4] text-zinc-900">{concern.title}</h3>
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
            loopAdditionalSlides={CONCERNS.length}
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
              el: '.concern-mobile-pagination',
              clickable: true,
              bulletClass: 'concern-mobile-bullet',
              bulletActiveClass: 'is-active',
            }}
          >
            {CONCERNS.map((concern) => (
              <SwiperSlide key={concern.id} className="h-auto">
                <article className="mx-auto flex w-full max-w-[176px] flex-col items-center text-center">
                  <div className="h-[184px] w-[184px]">
                    <img
                      src={concern.imageUrl}
                      alt={concern.imageAlt}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <h3 className="mt-2 line-clamp-2 text-[18px] font-medium leading-[1.25] text-zinc-900">{concern.title}</h3>
                </article>
              </SwiperSlide>
            ))}
          </Swiper>
          <div className="concern-mobile-pagination" aria-hidden="true" />
        </div>
      </motion.div>
    </section>
  )
}
