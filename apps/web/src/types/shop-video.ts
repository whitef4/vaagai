export type ShopVideoItem = {
  id: string
  title: string
  description: string
  thumbnail: string
  videoUrl: string
  videoSources?: string[]
  duration: string
  category: string
  productName?: string
  productPrice?: number
  productImage?: string
  productImages?: string[]
  productDescription?: string
  productUrl?: string
  isActive: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export const SHOP_VIDEO_DURATION_PATTERN = /^([0-5]?\d):([0-5]\d)$/

export const normalizeDurationLabel = (value: string, fallback = '00:30') => {
  const trimmed = value.trim()
  const matched = SHOP_VIDEO_DURATION_PATTERN.exec(trimmed)
  if (!matched) return fallback
  const minutes = matched[1]!.padStart(2, '0')
  const seconds = matched[2]!
  return `${minutes}:${seconds}`
}

export const getSortedActiveVideos = (videos: ShopVideoItem[]) =>
  [...videos]
    .filter((video) => video.isActive)
    .sort((a, b) => {
      if (a.sortOrder === b.sortOrder) {
        return a.createdAt.localeCompare(b.createdAt)
      }
      return a.sortOrder - b.sortOrder
    })
