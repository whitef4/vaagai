import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import type { ShopVideoItem } from '../../../types/shop-video'

type VideoModalProps = {
  videos: ShopVideoItem[]
  activeIndex: number
  open: boolean
  onClose: () => void
  onChangeIndex: (nextIndex: number) => void
  onAddToCart: (video: ShopVideoItem) => void
}

const resolveVideoSources = (video: ShopVideoItem) => {
  const sources = [video.videoUrl, ...(video.videoSources ?? [])].filter((source) => source.trim().length > 0)
  return Array.from(new Set(sources))
}

const CartIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 stroke-current" fill="none" strokeWidth="2">
    <path d="M3 4h2l1.2 8.2a2 2 0 0 0 2 1.7h8.8a2 2 0 0 0 2-1.6L21 7H7.1" />
    <circle cx="10" cy="19" r="1.4" />
    <circle cx="17" cy="19" r="1.4" />
  </svg>
)

const OpenIcon = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 stroke-current" fill="none" strokeWidth="2">
    <path d="M14 4h6v6" />
    <path d="M10 14 20 4" />
    <path d="M20 14v6h-6" />
    <path d="M4 10V4h6" />
  </svg>
)

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
    <path d="M8 5.4v13.2L18.5 12 8 5.4z" />
  </svg>
)

const mod = (value: number, length: number) => {
  if (length <= 0) return 0
  return ((value % length) + length) % length
}

export const VideoModal = ({ videos, activeIndex, open, onClose, onChangeIndex, onAddToCart }: VideoModalProps) => {
  const playerRef = useRef<HTMLVideoElement | null>(null)
  const [heroImageIndex, setHeroImageIndex] = useState(0)
  
  const activeVideo = videos[activeIndex] ?? null
  const sources = useMemo(() => (activeVideo ? resolveVideoSources(activeVideo) : []), [activeVideo])

  const displayImages = useMemo(() => {
    if (!activeVideo) return []
    return activeVideo.productImages?.length 
      ? activeVideo.productImages 
      : [activeVideo.productImage || activeVideo.thumbnail]
  }, [activeVideo])

  const previousVideo = videos.length > 1 ? videos[mod(activeIndex - 1, videos.length)] : null
  const nextVideo = videos.length > 1 ? videos[mod(activeIndex + 1, videos.length)] : null

  useEffect(() => {
    setHeroImageIndex(0)
  }, [activeIndex, activeVideo])

  const stopPlayback = useCallback(() => {
    const node = playerRef.current
    if (!node) return
    node.pause()
    node.currentTime = 0
  }, [])

  const closeModal = useCallback(() => {
    stopPlayback()
    onClose()
  }, [onClose, stopPlayback])

  const goPrev = useCallback(() => {
    if (!videos.length) return
    onChangeIndex(mod(activeIndex - 1, videos.length))
  }, [activeIndex, onChangeIndex, videos.length])

  const goNext = useCallback(() => {
    if (!videos.length) return
    onChangeIndex(mod(activeIndex + 1, videos.length))
  }, [activeIndex, onChangeIndex, videos.length])

  useEffect(() => {
    if (!open) {
      stopPlayback()
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeModal()
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        goPrev()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        goNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [closeModal, goNext, goPrev, open, stopPlayback])

  useEffect(() => {
    if (!open || typeof document === 'undefined') return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  if (!activeVideo) return null

  const productName = (activeVideo.productName?.trim() || activeVideo.title || 'Organic Product').slice(0, 42)

  const modalMarkup = (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="shop-videos-modal-overlay fixed inset-0 z-[9999]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeModal}
        >
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              closeModal()
            }}
            className="absolute right-4 top-4 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border border-zinc-300/80 bg-zinc-100/95 text-[1.65rem] leading-none font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
            aria-label="Close video modal"
          >
            &times;
          </button>

          <div className="relative mx-auto flex h-full w-full max-w-[1440px] items-center justify-center px-4 py-6 md:py-8">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                goPrev()
              }}
              className="shop-videos-modal-arrow left-2"
              aria-label="Previous video"
            >
              &lt;
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                goNext()
              }}
              className="shop-videos-modal-arrow right-2"
              aria-label="Next video"
            >
              &gt;
            </button>

            <motion.div
              className="shop-videos-modal-stage"
              role="dialog"
              aria-modal="true"
              aria-label={activeVideo.title}
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.98 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              onClick={(event) => event.stopPropagation()}
            >
              {previousVideo ? (
                <button
                  type="button"
                  className="shop-videos-modal-neighbor hidden xl:block"
                  onClick={() => goPrev()}
                  aria-label={`Open previous video: ${previousVideo.title}`}
                >
                  <img src={previousVideo.thumbnail} alt={previousVideo.title} className="h-full w-full object-cover" />
                  <span className="absolute inset-0 grid place-items-center text-white">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/35">
                      <PlayIcon />
                    </span>
                  </span>
                </button>
              ) : null}

              <div className="shop-videos-modal-main">
                <div className="shop-videos-modal-reel">
                  <video
                    ref={playerRef}
                    key={activeVideo.id}
                    poster={activeVideo.thumbnail}
                    controls
                    autoPlay
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover"
                  >
                    {sources.map((source) => (
                      <source key={source} src={source} />
                    ))}
                    Your browser does not support this video.
                  </video>
                  <div className="shop-videos-modal-product">
                    <div className="flex gap-2">
                      <img
                        src={activeVideo.productImage || activeVideo.thumbnail}
                        alt={productName}
                        className="h-11 w-11 rounded-[4px] border border-zinc-200 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-1">
                          <p className="line-clamp-2 text-[11.5px] font-semibold leading-[1.18] text-zinc-900">{productName}</p>
                          {activeVideo.productUrl ? (
                            <a
                              href={activeVideo.productUrl}
                              className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] border border-zinc-300 text-zinc-700 hover:bg-zinc-100"
                            >
                              <OpenIcon />
                            </a>
                          ) : null}
                        </div>
                        <p className="mt-1 text-[20px] font-semibold leading-none text-zinc-900">
                          {'\u20B9'} {typeof activeVideo.productPrice === 'number' ? Math.round(activeVideo.productPrice) : '0'}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-[1fr_1fr_30px] gap-1.5">
                      <button
                        type="button"
                        onClick={() => onAddToCart(activeVideo)}
                        className="rounded-[4px] border border-black bg-black px-2 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-white"
                      >
                        Add To Cart
                      </button>
                      {activeVideo.productUrl ? (
                        <a
                          href={activeVideo.productUrl}
                          className="grid place-items-center rounded-[4px] border border-black bg-white px-2 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-zinc-900"
                        >
                          More Info
                        </a>
                      ) : (
                        <button
                          type="button"
                          className="rounded-[4px] border border-black bg-white px-2 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-zinc-900"
                        >
                          More Info
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onAddToCart(activeVideo)}
                        className="grid place-items-center rounded-[4px] border border-black bg-black text-white"
                        aria-label={`Add ${productName} to cart`}
                      >
                        <CartIcon />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="shop-videos-modal-info hidden lg:flex flex-col h-full bg-white relative">
                  <div className="relative w-full h-[55%] shrink-0 bg-white group p-6 border-b border-zinc-100 flex items-center justify-center">
                    <img 
                      src={activeVideo.productImages?.[heroImageIndex] || activeVideo.productImage || activeVideo.thumbnail} 
                      alt={productName} 
                      className="h-full w-full object-contain mix-blend-multiply" 
                    />
                    
                    {displayImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 shadow-md flex items-center justify-center text-zinc-800 opacity-0 group-hover:opacity-100 transition disabled:opacity-50"
                          onClick={() => setHeroImageIndex(i => i === 0 ? displayImages.length - 1 : i - 1)}
                        >
                          &lt;
                        </button>
                        <button
                          type="button"
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 shadow-md flex items-center justify-center text-zinc-800 opacity-0 group-hover:opacity-100 transition disabled:opacity-50"
                          onClick={() => setHeroImageIndex(i => (i + 1) % displayImages.length)}
                        >
                          &gt;
                        </button>
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 p-1 bg-black/20 backdrop-blur-sm rounded-full">
                          {displayImages.map((_, idx) => (
                            <button
                              key={idx}
                              onClick={() => setHeroImageIndex(idx)}
                              className={`w-2 h-2 rounded-full transition-colors ${idx === heroImageIndex ? 'bg-white' : 'bg-white/50 hover:bg-white/75'}`}
                              aria-label={`View image ${idx + 1}`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                  
                  <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                    <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-700">{activeVideo.category || 'Organic'}</p>
                    <h3 className="mt-1 text-lg font-semibold text-zinc-900 leading-tight">{activeVideo.title}</h3>
                    <p className="mt-3 text-[13px] font-medium leading-[1.6] text-zinc-600">
                      {activeVideo.description ||
                        'Discover the pure essence of our natural products. Watch the short practical demo for usage guidelines and healthy daily routines.'}
                    </p>
                    
                    {activeVideo.productDescription && (
                      <div className="mt-4 pt-4 border-t border-zinc-100">
                        <h4 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-2">Product Description</h4>
                        <div className="text-[13px] leading-[1.7] text-zinc-700 whitespace-pre-wrap">
                          {activeVideo.productDescription}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {nextVideo ? (
                <button
                  type="button"
                  className="shop-videos-modal-neighbor hidden xl:block"
                  onClick={() => goNext()}
                  aria-label={`Open next video: ${nextVideo.title}`}
                >
                  <img src={nextVideo.thumbnail} alt={nextVideo.title} className="h-full w-full object-cover" />
                  <span className="absolute inset-0 grid place-items-center text-white">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/35">
                      <PlayIcon />
                    </span>
                  </span>
                </button>
              ) : null}
            </motion.div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )

  if (typeof document === 'undefined') return modalMarkup
  return createPortal(modalMarkup, document.body)
}
