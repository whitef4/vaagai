import { AnimatePresence, motion } from 'framer-motion'
import { Leaf, ShieldCheck, Sparkles, Truck } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'

import { fetchHomeHeroSlides } from '../../lib/api'

type AuthMode = 'login' | 'register'

type AuthShowcasePanelProps = {
  mode: AuthMode
}

type SlideCopy = {
  title: string
  subtitle: string
}

type SlideVisual = {
  desktopImage: string
  mobileImage: string
}

const DEFAULT_SLIDES: SlideVisual[] = [
  { desktopImage: '/images/hero/slide-1.png', mobileImage: '/images/hero/slide-1.png' },
  { desktopImage: '/images/hero/slide-2.png', mobileImage: '/images/hero/slide-2.png' },
  { desktopImage: '/images/hero/slide-3.png', mobileImage: '/images/hero/slide-3.png' },
  { desktopImage: '/images/hero/slide-4.png', mobileImage: '/images/hero/slide-4.png' },
  { desktopImage: '/images/hero/slide-5.png', mobileImage: '/images/hero/slide-5.png' },
]

const LOGIN_COPY = {
  eyebrow: 'Vaagay Signature Access',
  title: 'Welcome to a premium farm-fresh journey.',
  subtitle: 'Track orders, save wishlist picks, and check out in seconds.',
}

const REGISTER_COPY = {
  eyebrow: 'Become a Vaagay Member',
  title: 'Start your clean pantry lifestyle.',
  subtitle: 'Create your account to unlock faster checkout and richer rewards.',
}

const SLIDE_COPY_BANK: SlideCopy[] = [
  {
    title: 'Cold-pressed oils with full flavor and nutrition.',
    subtitle: 'No harsh refining. Just fresh extraction and trusted sourcing.',
  },
  {
    title: 'Farm-origin quality with transparent handling.',
    subtitle: 'From harvest to bottle, every step is quality checked.',
  },
  {
    title: 'Fast delivery slots built for everyday kitchens.',
    subtitle: 'Fresh essentials delivered right when your home needs them.',
  },
  {
    title: 'Crafted for healthy family cooking.',
    subtitle: 'Balanced taste, clean ingredients, and premium consistency.',
  },
  {
    title: 'Trusted by households across Tamil Nadu.',
    subtitle: 'A modern organic experience with traditional purity.',
  },
]

const AUTOPLAY_MS = 4800

const ShowcaseStat = ({
  icon,
  value,
  label,
}: {
  icon: ReactNode
  value: string
  label: string
}) => (
  <article className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 backdrop-blur-sm">
    <div className="flex items-center justify-between">
      <span className="text-cream-200/85">{icon}</span>
      <strong className="text-sm font-semibold text-white">{value}</strong>
    </div>
    <p className="mt-1 text-[11px] text-cream-100/80">{label}</p>
  </article>
)

export const AuthShowcasePanel = ({ mode }: AuthShowcasePanelProps) => {
  const [configuredSlides, setConfiguredSlides] = useState<SlideVisual[]>(DEFAULT_SLIDES)
  const [activeSlideIndex, setActiveSlideIndex] = useState(0)
  const [isHovering, setIsHovering] = useState(false)

  useEffect(() => {
    let isMounted = true

    const load = async () => {
      try {
        const response = await fetchHomeHeroSlides()
        if (!isMounted) return
        const merged = DEFAULT_SLIDES.map((fallback, index) => ({
          desktopImage: response.desktopSlides[index]?.trim() || fallback.desktopImage,
          mobileImage: response.mobileSlides[index]?.trim() || response.desktopSlides[index]?.trim() || fallback.mobileImage,
        }))
        setConfiguredSlides(merged)
      } catch {
        // Keep defaults when API settings are unavailable.
      }
    }

    void load()
    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    if (isHovering) return
    const timer = window.setInterval(() => {
      setActiveSlideIndex((current) => (current + 1) % configuredSlides.length)
    }, AUTOPLAY_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [configuredSlides.length, isHovering])

  const copy = mode === 'register' ? REGISTER_COPY : LOGIN_COPY

  const activeSlide = useMemo(
    () => configuredSlides[activeSlideIndex] ?? configuredSlides[0] ?? DEFAULT_SLIDES[0],
    [activeSlideIndex, configuredSlides],
  )

  const activeSlideCopy = useMemo(
    () => SLIDE_COPY_BANK[activeSlideIndex % SLIDE_COPY_BANK.length] ?? SLIDE_COPY_BANK[0],
    [activeSlideIndex],
  )

  return (
    <motion.aside
      initial={{ opacity: 0, x: -28 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-[30px] border border-brand-900/30 bg-gradient-to-br from-[#07130d] via-[#0d2419] to-[#163527] text-white shadow-[0_30px_70px_-40px_rgba(2,16,10,0.9)]"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -left-14 -top-16 h-56 w-56 rounded-full bg-brand-200/20 blur-3xl"
        animate={{ x: [0, 24, 0], y: [0, 16, 0] }}
        transition={{ duration: 12, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-[-4.5rem] h-64 w-64 rounded-full bg-yellow-200/10 blur-3xl"
        animate={{ x: [0, -22, 0], y: [0, -18, 0] }}
        transition={{ duration: 14, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }}
      />

      <div className="relative z-10 p-5 sm:p-6 xl:p-7">
        <div className="flex items-center justify-between gap-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream-200/85">{copy.eyebrow}</p>
          <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-cream-100/90">
            {String(activeSlideIndex + 1).padStart(2, '0')} / {String(configuredSlides.length).padStart(2, '0')}
          </span>
        </div>

        <h2 className="mt-3 text-2xl font-semibold leading-tight text-white sm:text-[1.95rem]">{copy.title}</h2>
        <p className="mt-2 max-w-xl text-sm text-cream-100/80 sm:text-[0.95rem]">{copy.subtitle}</p>

        <div className="mt-5">
          <div className="relative overflow-hidden rounded-2xl border border-white/20 bg-white/10 shadow-[0_24px_50px_-36px_rgba(0,0,0,0.95)]">
            <AnimatePresence mode="wait">
              <motion.picture
                key={activeSlide.desktopImage + activeSlide.mobileImage + activeSlideIndex}
                initial={{ opacity: 0, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.99 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="block"
              >
                <source media="(min-width: 768px)" srcSet={activeSlide.desktopImage} />
                <img
                  src={activeSlide.mobileImage}
                  alt={activeSlideCopy.title}
                  className="h-[220px] w-full object-cover sm:h-[250px] lg:h-[270px]"
                  loading="lazy"
                  decoding="async"
                />
              </motion.picture>
            </AnimatePresence>

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
              <p className="text-sm font-semibold text-white sm:text-base">{activeSlideCopy.title}</p>
              <p className="mt-1 text-xs text-cream-100/85 sm:text-sm">{activeSlideCopy.subtitle}</p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-center gap-2">
            {configuredSlides.map((_slide, index) => {
              const isActive = index === activeSlideIndex
              return (
                <button
                  key={`auth-showcase-dot-${index + 1}`}
                  type="button"
                  onClick={() => setActiveSlideIndex(index)}
                  className={`h-2.5 rounded-full transition-all ${
                    isActive ? 'w-7 bg-white' : 'w-2.5 bg-white/45 hover:bg-white/70'
                  }`}
                  aria-label={`View auth slide ${index + 1}`}
                  aria-current={isActive}
                />
              )
            })}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <ShowcaseStat icon={<Leaf className="h-4 w-4" />} value="100%" label="Farm-fresh oils" />
          <ShowcaseStat icon={<Truck className="h-4 w-4" />} value="Fast" label="Slot deliveries" />
          <ShowcaseStat icon={<ShieldCheck className="h-4 w-4" />} value="Secure" label="Protected checkout" />
        </div>

        <p className="mt-4 inline-flex items-center gap-1.5 text-[11px] text-cream-100/75">
          <Sparkles className="h-3.5 w-3.5" />
          Admin can update these visuals from Dashboard, Home Hero Images.
        </p>
      </div>
    </motion.aside>
  )
}
