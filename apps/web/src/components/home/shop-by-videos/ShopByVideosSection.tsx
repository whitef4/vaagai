import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'

import { fetchShopByVideos } from '../../../lib/api'
import { SHOP_BY_VIDEOS_SEED } from '../../../data/shop-by-videos-seed'
import { getSortedActiveVideos, type ShopVideoItem } from '../../../types/shop-video'
import { useToastStore } from '../../../store/toastStore'
import { VideoCarousel } from './VideoCarousel'
import { VideoModal } from './VideoModal'

const headingMotion = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: 'easeOut' as const },
  },
}

const carouselMotion = {
  hidden: { opacity: 0, y: 26 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.52, ease: 'easeOut' as const, delay: 0.08 },
  },
}

export const ShopByVideosSection = () => {
  const reduceMotion = useReducedMotion()
  const pushToast = useToastStore((state) => state.pushToast)
  const [videos, setVideos] = useState<ShopVideoItem[]>([])
  const [hasLoaded, setHasLoaded] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [videoModalOpen, setVideoModalOpen] = useState(false)

  useEffect(() => {
    let active = true
    const run = async () => {
      try {
        const response = await fetchShopByVideos()
        if (!active) return
        setVideos(response)
        setLoadFailed(false)
        setHasLoaded(true)
      } catch {
        if (!active) return
        setVideos(getSortedActiveVideos(SHOP_BY_VIDEOS_SEED))
        setLoadFailed(true)
        setHasLoaded(true)
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [])

  const displayVideos = useMemo(() => {
    if (loadFailed || !hasLoaded) {
      return getSortedActiveVideos(SHOP_BY_VIDEOS_SEED)
    }
    return videos
  }, [hasLoaded, loadFailed, videos])

  const openVideo = (video: ShopVideoItem) => {
    const index = displayVideos.findIndex((item) => item.id === video.id)
    setActiveIndex(index >= 0 ? index : 0)
    setVideoModalOpen(true)
  }

  const addToCart = (video: ShopVideoItem) => {
    const productName = video.productName || video.title
    pushToast(`${productName} added to cart`, 'success', {
      thumbnail: video.productImage || video.thumbnail,
    })
  }

  const closeVideoModal = () => {
    setVideoModalOpen(false)
  }

  return (
    <>
      <section className="relative overflow-hidden rounded-none bg-[var(--color-off-white)] px-1 py-2 sm:px-2 sm:py-3">
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute -left-5 top-12 h-24 w-24 rounded-full bg-brand-200/30 blur-xl"
          animate={
            reduceMotion
              ? undefined
              : {
                  y: [0, -10, 0],
                  opacity: [0.2, 0.35, 0.2],
                }
          }
          transition={reduceMotion ? undefined : { duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute right-2 top-8 h-28 w-28 rounded-full bg-[#d8edc6]/45 blur-xl"
          animate={
            reduceMotion
              ? undefined
              : {
                  y: [0, 12, 0],
                  x: [0, -6, 0],
                  opacity: [0.18, 0.36, 0.18],
                }
          }
          transition={reduceMotion ? undefined : { duration: 7.4, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          variants={headingMotion}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.35 }}
          className="relative z-[1] mb-2 text-center"
        >
          <h2 className="font-heading text-[clamp(2rem,4vw,3.2rem)] font-semibold leading-tight tracking-[0.01em] text-zinc-900">
            Shop By Videos
          </h2>
        </motion.div>
        <motion.div
          variants={carouselMotion}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.22 }}
          className="relative z-[1]"
        >
          {displayVideos.length > 0 ? (
            <VideoCarousel videos={displayVideos} onOpenVideo={openVideo} onAddToCart={addToCart} />
          ) : (
            <div className="rounded-2xl border border-dashed border-brand-300/65 bg-white/55 p-8 text-center text-sm font-medium text-zinc-600">
              Shop videos will appear here once active items are added.
            </div>
          )}
        </motion.div>
      </section>
      <VideoModal
        videos={displayVideos}
        activeIndex={activeIndex}
        open={videoModalOpen}
        onClose={closeVideoModal}
        onChangeIndex={setActiveIndex}
        onAddToCart={addToCart}
      />
    </>
  )
}
