import { type Swiper as SwiperType } from 'swiper'
import { Autoplay, Navigation } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'
import { useRef } from 'react'
import { motion } from 'framer-motion'

import type { ShopVideoItem } from '../../../types/shop-video'
import { VideoCard } from './VideoCard'

import 'swiper/css'
import 'swiper/css/navigation'

type VideoCarouselProps = {
  videos: ShopVideoItem[]
  onOpenVideo: (video: ShopVideoItem) => void
  onAddToCart: (video: ShopVideoItem) => void
}

export const VideoCarousel = ({ videos, onOpenVideo, onAddToCart }: VideoCarouselProps) => {
  const swiperRef = useRef<SwiperType | null>(null)
  const enableLoop = videos.length > 5

  return (
    <div
      className="shop-videos-swiper-wrap shop-videos-swiper-wrap--reels"
      onMouseEnter={() => swiperRef.current?.autoplay?.stop()}
      onMouseLeave={() => swiperRef.current?.autoplay?.start()}
    >
      <Swiper
        modules={[Autoplay, Navigation]}
        className="shop-videos-swiper shop-videos-swiper--reels"
        speed={780}
        loop={enableLoop}
        centeredSlides={false}
        autoplay={{
          delay: 2400,
          disableOnInteraction: false,
          pauseOnMouseEnter: true,
        }}
        breakpoints={{
          0: { slidesPerView: 'auto', spaceBetween: 8 },
          520: { slidesPerView: 1.9, spaceBetween: 10 },
          760: { slidesPerView: 2.8, spaceBetween: 10 },
          1024: { slidesPerView: 3.9, spaceBetween: 10 },
          1340: { slidesPerView: 4.7, spaceBetween: 10 },
        }}
        navigation={{
          prevEl: '.shop-videos-swiper-prev',
          nextEl: '.shop-videos-swiper-next',
        }}
        onSwiper={(instance) => {
          swiperRef.current = instance
        }}
      >
        {videos.map((video, index) => (
          <SwiperSlide key={video.id} className="shop-videos-reel-slide">
            <motion.div
              className="h-full"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.18 }}
              transition={{ duration: 0.28, delay: Math.min(index * 0.03, 0.15), ease: 'easeOut' }}
            >
              <VideoCard video={video} onOpen={onOpenVideo} onAddToCart={onAddToCart} />
            </motion.div>
          </SwiperSlide>
        ))}
      </Swiper>

      <button type="button" className="shop-videos-swiper-nav shop-videos-swiper-prev" aria-label="Previous videos">
        <span aria-hidden="true">&lt;</span>
      </button>
      <button type="button" className="shop-videos-swiper-nav shop-videos-swiper-next" aria-label="Next videos">
        <span aria-hidden="true">&gt;</span>
      </button>
    </div>
  )
}
