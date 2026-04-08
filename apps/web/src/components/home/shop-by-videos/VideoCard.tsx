import { motion } from 'framer-motion'

import type { ShopVideoItem } from '../../../types/shop-video'

type VideoCardProps = {
  video: ShopVideoItem
  onOpen: (video: ShopVideoItem) => void
  onAddToCart: (video: ShopVideoItem) => void
}

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
    <path d="M8 5.4v13.2L18.5 12 8 5.4z" />
  </svg>
)

const CartIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] stroke-current" fill="none" strokeWidth="2">
    <path d="M3 4h2l1.2 8.2a2 2 0 0 0 2 1.7h8.8a2 2 0 0 0 2-1.6L21 7H7.1" />
    <circle cx="10" cy="19" r="1.4" />
    <circle cx="17" cy="19" r="1.4" />
  </svg>
)

const OpenExternalIcon = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 stroke-current" fill="none" strokeWidth="2">
    <path d="M14 4h6v6" />
    <path d="M10 14 20 4" />
    <path d="M20 14v6h-6" />
    <path d="M4 10V4h6" />
    <path d="M4 4l6 6" />
  </svg>
)

const formatInr = (value: number | undefined) => `\u20B9 ${typeof value === 'number' && Number.isFinite(value) ? value.toFixed(1) : '0.0'}`

export const VideoCard = ({ video, onOpen, onAddToCart }: VideoCardProps) => {
  const productName = (video.productName?.trim() || video.title || 'Organic Product').slice(0, 32)

  return (
    <motion.article
      whileHover={{ y: -4 }}
      className="group relative h-full aspect-[9/16] overflow-hidden rounded-[12px] border border-zinc-200/80 bg-zinc-100 shadow-[0_10px_28px_rgba(12,20,18,0.18)]"
    >
      <button
        type="button"
        onClick={() => onOpen(video)}
        className="relative block h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/45"
        aria-label={`Play video: ${video.title}`}
      >
        <img
          src={video.thumbnail}
          alt={video.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <span className="absolute inset-0 bg-gradient-to-b from-black/8 via-transparent to-black/18" />
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="inline-flex h-[56px] w-[56px] items-center justify-center rounded-full border border-white/68 bg-black/26 text-white shadow-[0_8px_20px_rgba(0,0,0,0.34)] transition-transform duration-300 group-hover:scale-110">
            <PlayIcon />
          </span>
        </span>
      </button>

      <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-[2]">
        <div className="pointer-events-auto rounded-[10px] border border-black/15 bg-white p-2 shadow-[0_8px_22px_rgba(0,0,0,0.2)]">
          <div className="flex items-start gap-2">
            <img
              src={video.productImage || video.thumbnail}
              alt={productName}
              className="h-11 w-11 flex-shrink-0 rounded-[4px] border border-zinc-200 object-cover"
              loading="lazy"
              decoding="async"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-1">
                <p className="line-clamp-2 text-[11.6px] font-semibold leading-[1.18] text-zinc-900">{productName}</p>
                {video.productUrl ? (
                  <a
                    href={video.productUrl}
                    className="mt-0.5 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-[4px] border border-zinc-300 text-zinc-700 transition-colors hover:bg-zinc-100"
                    onClick={(event) => event.stopPropagation()}
                    aria-label={`Open ${productName}`}
                  >
                    <OpenExternalIcon />
                  </a>
                ) : null}
              </div>
              <p className="mt-1 text-[21px] font-semibold leading-none tracking-[-0.01em] text-zinc-900">
                <span className="text-[19px]">{'\u20B9'}</span> {typeof video.productPrice === 'number' ? Math.round(video.productPrice) : '0'}
              </p>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-[1fr_24px] gap-1.5">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onAddToCart(video)
              }}
              className="rounded-[4px] border border-black bg-black px-2 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-white transition-colors hover:bg-zinc-900"
            >
              Add To Cart
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onAddToCart(video)
              }}
              className="grid place-items-center rounded-[4px] border border-black bg-black text-white"
              aria-label={`Add ${productName} to cart`}
            >
              <CartIcon />
            </button>
          </div>
        </div>
      </div>

      <span className="absolute right-2.5 top-2.5 z-[3] rounded-[4px] bg-black/72 px-1.5 py-0.5 text-[10px] font-semibold text-white">
        {video.duration}
      </span>
      <span className="absolute left-2.5 top-2.5 z-[3] rounded-[4px] bg-white/85 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.06em] text-zinc-800">
        {video.category || 'Video'}
      </span>
      <span className="absolute inset-x-0 top-0 z-[3] h-[4px] bg-gradient-to-r from-transparent via-white/70 to-transparent opacity-65" />
      <span className="sr-only">{formatInr(video.productPrice)}</span>
    </motion.article>
  )
}

