import { motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { type Swiper as SwiperType } from 'swiper'
import { Autoplay, EffectFade, Navigation, Pagination } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'


import { fetchHomeHeroSlides } from '../../lib/api'

import 'swiper/css'
import 'swiper/css/effect-fade'
import 'swiper/css/navigation'
import 'swiper/css/pagination'

type HeroSlide = {
  id: string
  eyebrow: string
  title: string
  subtitle: string
  desktopImage: string
  mobileImage: string
  ctaLabel: string
  ctaTo: string
  overlayClassName: string
  ctaClassName: string
}

type FloatingLeaf = {
  id: string
  positionClassName: string
  size: number
  duration: number
  delay: number
  driftX: number
  driftY: number
  rotate: number
  opacity: number
  colorClassName: string
}

const HOME_HERO_SLIDE_COUNT = 5

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'hero-1',
    eyebrow: 'VAAGAY The Farm Fresh',
    title: 'Pure and Natural Goodness',
    subtitle: 'Cold-pressed oils made in small batches for everyday healthy cooking.',
    desktopImage: '/images/hero/slide-1.png',
    mobileImage: '/images/hero/slide-1.png',
    ctaLabel: 'Shop Oils',
    ctaTo: '/collections',
    overlayClassName: 'from-zinc-950/80 via-amber-900/30 to-transparent',
    ctaClassName: 'bg-gold-500 hover:bg-gold-400 text-zinc-900',
  },
  {
    id: 'hero-2',
    eyebrow: 'Groundnut Essentials',
    title: 'Pure Groundnut Oil',
    subtitle: 'Freshly pressed oil that keeps the traditional aroma and rich taste intact.',
    desktopImage: '/images/hero/slide-2.png',
    mobileImage: '/images/hero/slide-2.png',
    ctaLabel: 'Explore Groundnut',
    ctaTo: '/collections/groundnut-oil',
    overlayClassName: 'from-zinc-950/80 via-zinc-800/35 to-transparent',
    ctaClassName: 'bg-brand-600 hover:bg-brand-500 text-white',
  },
  {
    id: 'hero-3',
    eyebrow: 'Farm Fresh Selection',
    title: 'Groundnut, Coconut, and Sesame Trio',
    subtitle: 'Choose your daily cooking oil from naturally extracted and chemical-free options.',
    desktopImage: '/images/hero/slide-3.png',
    mobileImage: '/images/hero/slide-3.png',
    ctaLabel: 'View Collection',
    ctaTo: '/collections',
    overlayClassName: 'from-brand-900/84 via-brand-900/35 to-transparent',
    ctaClassName: 'bg-white text-brand-700 hover:bg-brand-100',
  },
  {
    id: 'hero-4',
    eyebrow: 'Wood Pressed',
    title: 'Coconut Oil for Daily Wellness',
    subtitle: 'Unrefined coconut oil with authentic flavor for cooking, skin, and hair care.',
    desktopImage: '/images/hero/slide-4.png',
    mobileImage: '/images/hero/slide-4.png',
    ctaLabel: 'Shop Coconut Oil',
    ctaTo: '/collections/coconut-oil',
    overlayClassName: 'from-zinc-900/80 via-brand-800/25 to-transparent',
    ctaClassName: 'bg-brand-600 hover:bg-brand-500 text-white',
  },
  {
    id: 'hero-5',
    eyebrow: 'Wood Pressed',
    title: 'Castor Oil for Hair, Skin, and Wellness',
    subtitle: 'Traditional castor oil extraction preserved for purity and trusted home use.',
    desktopImage: '/images/hero/slide-5.png',
    mobileImage: '/images/hero/slide-5.png',
    ctaLabel: 'Shop Castor Oil',
    ctaTo: '/collections',
    overlayClassName: 'from-brand-900/84 via-zinc-900/35 to-transparent',
    ctaClassName: 'bg-gold-500 hover:bg-gold-400 text-zinc-900',
  },
]

const HERO_FLOATING_LEAVES: FloatingLeaf[] = [
  {
    id: 'leaf-1',
    positionClassName: 'left-[6%] top-[12%] hidden sm:block',
    size: 46,
    duration: 13,
    delay: 0.2,
    driftX: 18,
    driftY: 22,
    rotate: 14,
    opacity: 0.2,
    colorClassName: 'text-brand-200/70',
  },
  {
    id: 'leaf-2',
    positionClassName: 'left-[16%] bottom-[11%]',
    size: 52,
    duration: 11,
    delay: 0.5,
    driftX: -16,
    driftY: 24,
    rotate: 12,
    opacity: 0.2,
    colorClassName: 'text-lime-200/70',
  },
  {
    id: 'leaf-3',
    positionClassName: 'right-[10%] top-[16%] hidden md:block',
    size: 58,
    duration: 14,
    delay: 0.35,
    driftX: -20,
    driftY: 26,
    rotate: 16,
    opacity: 0.22,
    colorClassName: 'text-brand-100/70',
  },
  {
    id: 'leaf-4',
    positionClassName: 'right-[5%] bottom-[12%]',
    size: 42,
    duration: 10,
    delay: 0.15,
    driftX: -14,
    driftY: 18,
    rotate: 10,
    opacity: 0.18,
    colorClassName: 'text-green-100/65',
  },
  {
    id: 'leaf-5',
    positionClassName: 'left-[42%] top-[7%] hidden lg:block',
    size: 38,
    duration: 12,
    delay: 0.6,
    driftX: 14,
    driftY: 20,
    rotate: 12,
    opacity: 0.16,
    colorClassName: 'text-brand-100/60',
  },
  {
    id: 'leaf-6',
    positionClassName: 'right-[34%] bottom-[8%] hidden md:block',
    size: 36,
    duration: 9.5,
    delay: 0.45,
    driftX: 12,
    driftY: 18,
    rotate: 10,
    opacity: 0.15,
    colorClassName: 'text-lime-100/60',
  },
]

const LeafGlyph = ({ size, className }: { size: number; className: string }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M24 4.5C14.7 7.1 8 15.5 8 24.9c0 9.2 5.7 16.5 14.3 18.6 10.1-2.5 17.7-11 17.7-21.1 0-9-6-15.6-16-17.9Z"
      fill="currentColor"
    />
    <path
      d="M16.6 30.8c5.7-3.5 11.5-8.8 15.5-15M22.8 34.7c3.5-4.6 7.4-10.8 9.1-16"
      stroke="rgba(17, 24, 39, 0.2)"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
)

export const HeroBanner = () => {
  const swiperRef = useRef<SwiperType | null>(null)
  const [configuredSlideImages, setConfiguredSlideImages] = useState<{
    desktopSlides: string[]
    mobileSlides: string[]
  }>({
    desktopSlides: [],
    mobileSlides: [],
  })

  useEffect(() => {
    let mounted = true

    const loadHeroSlides = async () => {
      try {
        const slides = await fetchHomeHeroSlides()
        if (!mounted) return
        setConfiguredSlideImages(slides)
      } catch {
        // Keep built-in defaults when API settings are unavailable.
      }
    }

    void loadHeroSlides()
    return () => {
      mounted = false
    }
  }, [])

  const mergedSlides = useMemo<HeroSlide[]>(
    () =>
      HERO_SLIDES.map((slide, index) => {
        const configuredDesktopImage = configuredSlideImages.desktopSlides[index]?.trim()
        const configuredMobileImage = configuredSlideImages.mobileSlides[index]?.trim()
        if (!configuredDesktopImage && !configuredMobileImage) return slide
        return {
          ...slide,
          desktopImage: configuredDesktopImage || slide.desktopImage,
          mobileImage: configuredMobileImage || configuredDesktopImage || slide.mobileImage,
        }
      }).slice(0, HOME_HERO_SLIDE_COUNT),
    [configuredSlideImages],
  )

  return (
    <section className="relative overflow-hidden rounded-none">
      <div
        className="relative"
        onMouseEnter={() => swiperRef.current?.autoplay?.stop()}
        onMouseLeave={() => swiperRef.current?.autoplay?.start()}
      >
        <Swiper
          modules={[Autoplay, EffectFade, Navigation, Pagination]}
          effect="fade"
          fadeEffect={{ crossFade: true }}
          speed={900}
          loop
          autoplay={{
            delay: 4000,
            disableOnInteraction: false,
            pauseOnMouseEnter: true,
          }}
          navigation={{
            prevEl: '.hero-swiper-prev',
            nextEl: '.hero-swiper-next',
          }}
          pagination={{
            el: '.hero-swiper-pagination',
            clickable: true,
            bulletClass: 'hero-swiper-bullet',
            bulletActiveClass: 'is-active',
          }}
          onSwiper={(instance) => {
            swiperRef.current = instance
          }}
          className="hero-swiper h-[220px] w-full sm:h-[300px] md:h-[360px] lg:h-[420px] xl:h-[460px] 2xl:h-[470px]"
        >
          {mergedSlides.map((slide, index) => {
            return (
              <SwiperSlide key={slide.id}>
                <div className="relative h-full w-full">
                  <picture>
                    <source media="(min-width: 768px)" srcSet={slide.desktopImage} />
                    <img
                      src={slide.mobileImage}
                      alt={slide.title}
                      loading={index === 0 ? 'eager' : 'lazy'}
                      fetchPriority={index === 0 ? 'high' : 'low'}
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </picture>
                </div>
              </SwiperSlide>
            )
          })}
        </Swiper>

        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {HERO_FLOATING_LEAVES.map((leaf) => (
            <motion.div
              key={leaf.id}
              className={`absolute will-change-transform ${leaf.positionClassName}`}
              animate={{
                x: [0, leaf.driftX, 0],
                y: [0, -leaf.driftY, 0],
                rotate: [-leaf.rotate, leaf.rotate, -leaf.rotate],
                opacity: [leaf.opacity * 0.58, leaf.opacity, leaf.opacity * 0.7],
                scale: [0.95, 1.04, 0.95],
              }}
              transition={{
                duration: leaf.duration,
                delay: leaf.delay,
                repeat: Number.POSITIVE_INFINITY,
                ease: 'easeInOut',
              }}
            >
              <LeafGlyph size={leaf.size} className={leaf.colorClassName} />
            </motion.div>
          ))}
        </div>

        <button type="button" className="hero-swiper-nav hero-swiper-prev hidden sm:grid" aria-label="Previous slide">
          <span aria-hidden="true">{'<'}</span>
        </button>
        <button type="button" className="hero-swiper-nav hero-swiper-next hidden sm:grid" aria-label="Next slide">
          <span aria-hidden="true">{'>'}</span>
        </button>

        <div className="hero-swiper-pagination hidden sm:inline-flex" />
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/25" />
    </section>
  )
}

