import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'

import { adminGet, adminPostFormData, adminPut } from '../../lib/admin-api'
import { SHOP_BY_VIDEOS_SEED } from '../../data/shop-by-videos-seed'
import { useToastStore } from '../../store/toastStore'
import { SHOP_VIDEO_DURATION_PATTERN, normalizeDurationLabel, type ShopVideoItem } from '../../types/shop-video'

type UploadField = 'thumbnail' | 'video' | 'productImage'

type AdminShopByVideosManagerProps = {
  onMessage?: (message: string) => void
  onError?: (error: unknown, fallback: string) => void
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/svg+xml',
])

const ALLOWED_VIDEO_MIME_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime'])

const isValidHttpUrl = (value: string) => {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

const isValidProductLink = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('/')) return true
  return isValidHttpUrl(trimmed)
}

const makeId = () => `shop-video-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

const resequenceVideos = (videos: ShopVideoItem[]) =>
  videos.map((video, index) => ({
    ...video,
    sortOrder: index + 1,
  }))

const normalizeAdminVideos = (videos: unknown): ShopVideoItem[] => {
  if (!Array.isArray(videos)) return []

  const normalized: ShopVideoItem[] = []

  videos.forEach((raw, index) => {
    const entry = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null
    if (!entry) return

    const title = typeof entry.title === 'string' ? entry.title.trim() : ''
    const thumbnail = typeof entry.thumbnail === 'string' ? entry.thumbnail.trim() : ''
    const videoUrl = typeof entry.videoUrl === 'string' ? entry.videoUrl.trim() : ''
    if (!title || !thumbnail || !videoUrl) return

    const id = typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : makeId()
    const createdAt =
      typeof entry.createdAt === 'string' && entry.createdAt.trim()
        ? entry.createdAt
        : new Date().toISOString()
    const updatedAt =
      typeof entry.updatedAt === 'string' && entry.updatedAt.trim()
        ? entry.updatedAt
        : createdAt

    normalized.push({
      id,
      title,
      description: typeof entry.description === 'string' ? entry.description.trim() : '',
      thumbnail,
      videoUrl,
      duration: normalizeDurationLabel(typeof entry.duration === 'string' ? entry.duration : '', '00:30'),
      category: typeof entry.category === 'string' ? entry.category.trim() : '',
      productName: typeof entry.productName === 'string' ? entry.productName.trim() : '',
      productPrice:
        typeof entry.productPrice === 'number' && Number.isFinite(entry.productPrice) && entry.productPrice > 0
          ? Math.round(entry.productPrice * 100) / 100
          : undefined,
      productImage:
        typeof entry.productImage === 'string' && isValidHttpUrl(entry.productImage.trim())
          ? entry.productImage.trim()
          : undefined,
      productImages: Array.isArray(entry.productImages)
        ? entry.productImages.filter((src): src is string => typeof src === 'string' && isValidHttpUrl(src.trim())).map(src => src.trim())
        : typeof entry.productImages === 'string' && isValidHttpUrl(entry.productImages.trim())
          ? [entry.productImages.trim()]
          : [],
      productDescription: typeof entry.productDescription === 'string' ? entry.productDescription.trim() : '',
      productUrl:
        typeof entry.productUrl === 'string' && isValidProductLink(entry.productUrl.trim())
          ? entry.productUrl.trim()
          : undefined,
      isActive: typeof entry.isActive === 'boolean' ? entry.isActive : true,
      sortOrder:
        typeof entry.sortOrder === 'number' && Number.isFinite(entry.sortOrder)
          ? Math.max(0, Math.floor(entry.sortOrder))
          : index + 1,
      createdAt,
      updatedAt,
    })
  })

  normalized.sort((a, b) => a.sortOrder - b.sortOrder)
  return resequenceVideos(normalized)
}

const createNewVideo = (sortOrder: number): ShopVideoItem => {
  const now = new Date().toISOString()
  return {
    id: makeId(),
    title: '',
    description: '',
    thumbnail: '',
    videoUrl: '',
    duration: '00:30',
    category: '',
    productName: '',
    productPrice: undefined,
    productImage: '',
    productImages: [],
    productDescription: '',
    productUrl: '/collections',
    isActive: true,
    sortOrder,
    createdAt: now,
    updatedAt: now,
  }
}

export const AdminShopByVideosManager = ({ onMessage, onError }: AdminShopByVideosManagerProps) => {
  const pushToast = useToastStore((state) => state.pushToast)
  const [videos, setVideos] = useState<ShopVideoItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState<{ id: string; field: UploadField } | null>(null)
  const [draggingVideoId, setDraggingVideoId] = useState<string | null>(null)

  const busy = saving || uploading !== null

  const showInfo = (message: string, tone: 'info' | 'success' = 'info') => {
    onMessage?.(message)
    pushToast(message, tone)
  }

  const reportError = (error: unknown, fallback: string) => {
    onError?.(error, fallback)
    const message = error instanceof Error ? error.message : fallback
    pushToast(message, 'error')
  }

  const loadVideos = async () => {
    setLoading(true)
    try {
      const data = await adminGet<{ videos?: unknown }>('/api/admin/site/shop-by-videos')
      const normalized = normalizeAdminVideos(data.videos)
      setVideos(normalized)
    } catch (error) {
      reportError(error, 'Unable to load Shop By Videos data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadVideos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const activeCount = useMemo(() => videos.filter((video) => video.isActive).length, [videos])

  const patchVideo = (id: string, patch: Partial<ShopVideoItem>) => {
    const now = new Date().toISOString()
    setVideos((current) =>
      current.map((video) =>
        video.id === id
          ? {
              ...video,
              ...patch,
              updatedAt: now,
            }
          : video,
      ),
    )
  }

  const addVideo = () => {
    setVideos((current) => resequenceVideos([...current, createNewVideo(current.length + 1)]))
    showInfo('Added a new video card draft.')
  }

  const restoreSamples = () => {
    setVideos(resequenceVideos(SHOP_BY_VIDEOS_SEED.map((item) => ({ ...item }))))
    showInfo('Restored sample Shop By Videos dataset.', 'success')
  }

  const removeVideo = (id: string) => {
    setVideos((current) => resequenceVideos(current.filter((video) => video.id !== id)))
    showInfo('Video card removed from draft.')
  }

  const moveVideo = (id: string, direction: 'up' | 'down') => {
    setVideos((current) => {
      const fromIndex = current.findIndex((video) => video.id === id)
      if (fromIndex < 0) return current
      const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1
      if (toIndex < 0 || toIndex >= current.length) return current
      const next = [...current]
      const [moved] = next.splice(fromIndex, 1)
      if (!moved) return current
      next.splice(toIndex, 0, moved)
      return resequenceVideos(next)
    })
  }

  const handleDragStart = (id: string) => {
    setDraggingVideoId(id)
  }

  const handleDrop = (targetId: string) => {
    if (!draggingVideoId || draggingVideoId === targetId) {
      setDraggingVideoId(null)
      return
    }

    setVideos((current) => {
      const fromIndex = current.findIndex((video) => video.id === draggingVideoId)
      const toIndex = current.findIndex((video) => video.id === targetId)
      if (fromIndex < 0 || toIndex < 0) return current
      const next = [...current]
      const [moved] = next.splice(fromIndex, 1)
      if (!moved) return current
      next.splice(toIndex, 0, moved)
      return resequenceVideos(next)
    })

    setDraggingVideoId(null)
  }

  const handleThumbnailUpload = async (videoId: string, file: File | null) => {
    if (!file) return
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
      showInfo(`Unsupported image type for ${file.name}.`, 'info')
      return
    }
    setUploading({ id: videoId, field: 'thumbnail' })
    try {
      const formData = new FormData()
      formData.append('image', file)
      const upload = await adminPostFormData<{ imageUrl: string }>('/api/admin/products/upload-image', formData)
      patchVideo(videoId, { thumbnail: upload.imageUrl })
      showInfo('Thumbnail uploaded. Save to publish.', 'success')
    } catch (error) {
      reportError(error, 'Thumbnail upload failed.')
    } finally {
      setUploading(null)
    }
  }

  const handleProductImageUpload = async (videoId: string, file: File | null) => {
    if (!file) return
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
      showInfo(`Unsupported image type for ${file.name}.`, 'info')
      return
    }
    setUploading({ id: videoId, field: 'productImage' })
    try {
      const formData = new FormData()
      formData.append('image', file)
      const upload = await adminPostFormData<{ imageUrl: string }>('/api/admin/products/upload-image', formData)
      setVideos((current) =>
        current.map((video) =>
          video.id === videoId
            ? {
                ...video,
                productImage: video.productImages?.length ? video.productImage : upload.imageUrl,
                productImages: [...(video.productImages || []), upload.imageUrl],
                updatedAt: new Date().toISOString(),
              }
            : video,
        ),
      )
      showInfo('Product image uploaded. Save to publish.', 'success')
    } catch (error) {
      reportError(error, 'Product image upload failed.')
    } finally {
      setUploading(null)
    }
  }

  const removeProductImage = (videoId: string, indexToRemove: number) => {
    setVideos((current) =>
      current.map((video) => {
        if (video.id !== videoId) return video
        const nextImages = [...(video.productImages || [])]
        nextImages.splice(indexToRemove, 1)
        return {
          ...video,
          productImage: nextImages.length > 0 ? nextImages[0] : '',
          productImages: nextImages,
          updatedAt: new Date().toISOString(),
        }
      }),
    )
  }

  const addProductImageByUrl = (videoId: string, url: string) => {
    if (!isValidHttpUrl(url)) {
      showInfo('Please enter a valid URL.', 'info')
      return false
    }
    setVideos((current) =>
      current.map((video) =>
        video.id === videoId
          ? {
              ...video,
              productImage: video.productImages?.length ? video.productImage : url,
              productImages: [...(video.productImages || []), url],
              updatedAt: new Date().toISOString(),
            }
          : video,
      ),
    )
    return true
  }

  const handleVideoUpload = async (videoId: string, file: File | null) => {
    if (!file) return
    if (!ALLOWED_VIDEO_MIME_TYPES.has(file.type)) {
      showInfo(`Unsupported video type for ${file.name}. Use MP4, WEBM, or MOV.`, 'info')
      return
    }
    setUploading({ id: videoId, field: 'video' })
    try {
      const formData = new FormData()
      formData.append('media', file)
      const upload = await adminPostFormData<{ mediaUrl: string }>('/api/admin/products/upload-hover-media', formData)
      patchVideo(videoId, { videoUrl: upload.mediaUrl })
      showInfo('Video uploaded. Save to publish.', 'success')
    } catch (error) {
      reportError(error, 'Video upload failed.')
    } finally {
      setUploading(null)
    }
  }

  const validateDraft = (items: ShopVideoItem[]) => {
    const idSet = new Set<string>()
    for (const [index, item] of items.entries()) {
      if (!item.id.trim()) return `Video ${index + 1} is missing an id.`
      if (idSet.has(item.id.trim())) return `Duplicate id found on video ${index + 1}.`
      idSet.add(item.id.trim())
      if (!item.title.trim()) return `Video ${index + 1} is missing a title.`
      if (!isValidHttpUrl(item.thumbnail.trim())) return `Video ${index + 1} thumbnail URL is invalid.`
      if (!isValidHttpUrl(item.videoUrl.trim())) return `Video ${index + 1} video URL is invalid.`
      if (!SHOP_VIDEO_DURATION_PATTERN.test(item.duration.trim())) {
        return `Video ${index + 1} duration must be in mm:ss format.`
      }
      if (item.productImage && !isValidHttpUrl(item.productImage.trim())) {
        return `Video ${index + 1} product image URL is invalid.`
      }
      if (item.productImages?.some((url) => !isValidHttpUrl(url.trim()))) {
        return `Video ${index + 1} contains an invalid product image URL in the list.`
      }
      if (item.productUrl && !isValidProductLink(item.productUrl.trim())) {
        return `Video ${index + 1} product link must be an absolute URL or a path starting with /.`
      }
      if (typeof item.productPrice === 'number' && (!Number.isFinite(item.productPrice) || item.productPrice < 0)) {
        return `Video ${index + 1} product price must be 0 or greater.`
      }
    }
    return null
  }

  const handleSave = async () => {
    const normalized = resequenceVideos(
      videos.map((video) => ({
        ...video,
        id: video.id.trim(),
        title: video.title.trim(),
        description: video.description.trim(),
        thumbnail: video.thumbnail.trim(),
        videoUrl: video.videoUrl.trim(),
        duration: normalizeDurationLabel(video.duration, '00:30'),
        category: video.category.trim(),
        productName: (video.productName ?? '').trim() || undefined,
        productPrice:
          typeof video.productPrice === 'number' && Number.isFinite(video.productPrice) && video.productPrice > 0
            ? Math.round(video.productPrice * 100) / 100
            : undefined,
        productImage: (video.productImage ?? '').trim() || undefined,
        productImages: video.productImages?.map(url => url.trim()).filter(Boolean) || [],
        productDescription: (video.productDescription ?? '').trim() || undefined,
        productUrl: (video.productUrl ?? '').trim() || undefined,
      })),
    )

    const validationError = validateDraft(normalized)
    if (validationError) {
      showInfo(validationError, 'info')
      return
    }

    setSaving(true)
    try {
      const data = await adminPut<{ videos?: unknown }>('/api/admin/site/shop-by-videos', { videos: normalized })
      const nextVideos = normalizeAdminVideos(data.videos)
      setVideos(nextVideos)
      showInfo('Shop By Videos section saved successfully.', 'success')
    } catch (error) {
      reportError(error, 'Failed to save Shop By Videos section.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="card stack">
      <h3>Shop By Videos</h3>
      <p className="admin-product-meta">
        Add, edit, reorder, and preview the homepage video cards. Drag cards to reorder or use the arrow buttons.
      </p>
      <div className="flex flex-wrap items-center gap-2 sticky top-0 z-10 bg-white/90 backdrop-blur-md p-3 border-b border-brand-100 rounded-b-xl shadow-sm mb-4">
        <button className="button" type="button" onClick={addVideo} disabled={busy}>
          Add Video Card
        </button>
        <button className="button" type="button" onClick={restoreSamples} disabled={busy}>
          Restore Sample Data
        </button>
        <button className="button brand ml-auto" type="button" onClick={() => void handleSave()} disabled={busy}>
          {saving ? 'Saving...' : 'Save Shop By Videos'}
        </button>
        <span className="admin-product-meta w-full sm:w-auto text-right">
          Total: {videos.length} | Active: {activeCount}
        </span>
      </div>

      {loading ? (
        <p className="admin-product-meta">Loading Shop By Videos data...</p>
      ) : videos.length === 0 ? (
        <motion.div
          className="rounded-xl border border-dashed border-brand-300/60 bg-brand-50/35 p-6 text-center"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <p className="text-sm font-medium text-zinc-700">No video cards yet. Add your first video or restore sample data.</p>
        </motion.div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {videos.map((video, index) => (
            <motion.article
              key={video.id}
              draggable={!busy}
              onDragStart={() => handleDragStart(video.id)}
              onDragOver={(event) => {
                event.preventDefault()
              }}
              onDrop={() => handleDrop(video.id)}
              className={`rounded-2xl border bg-white p-4 shadow-[0_10px_24px_rgba(22,101,52,0.08)] transition ${
                draggingVideoId === video.id ? 'border-brand-500 ring-2 ring-brand-500/25' : 'border-brand-300/45'
              }`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: index * 0.02 }}
            >
              <div className="mb-3 flex flex-wrap items-center gap-2 pb-2 border-b border-zinc-100">
                <span className="rounded-md bg-brand-100 px-2 py-1 text-xs font-semibold text-brand-800">
                  Order {index + 1}
                </span>
                <span className="rounded-md bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-700">{video.id}</span>
                <label className="ml-auto inline-flex items-center gap-2 text-sm font-medium text-zinc-700">
                  <input
                    type="checkbox"
                    checked={video.isActive}
                    onChange={(event) => patchVideo(video.id, { isActive: event.target.checked })}
                    disabled={busy}
                    className="w-4 h-4 text-brand-600 rounded border-zinc-300 focus:ring-brand-500"
                  />
                  Active
                </label>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-xl border border-brand-200/65 bg-zinc-50 relative group">
                    {video.thumbnail ? (
                      <img
                        src={video.thumbnail}
                        alt={video.title || 'Video thumbnail'}
                        className="aspect-[9/16] w-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="grid aspect-[9/16] place-items-center text-xs font-semibold text-zinc-500">
                        Thumbnail Preview
                      </div>
                    )}
                    <div className="absolute top-2 left-2 bg-black/60 text-white text-[10px] px-2 py-1 rounded-md backdrop-blur-sm pointer-events-none">Thumbnail Image</div>
                  </div>
                  
                  <div className="overflow-hidden rounded-xl border border-brand-200/65 bg-zinc-900/5 relative">
                    {video.videoUrl ? (
                      <video src={video.videoUrl} controls preload="metadata" className="aspect-[9/16] w-full object-cover" />
                    ) : (
                      <div className="grid aspect-[9/16] place-items-center text-xs font-semibold text-zinc-500">
                        Video Preview
                      </div>
                    )}
                    <div className="absolute top-2 left-2 bg-black/60 text-white text-[10px] px-2 py-1 rounded-md backdrop-blur-sm pointer-events-none z-10">Main Video</div>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-brand-200/65 bg-zinc-50 relative">
                    {video.productImage ? (
                      <img
                        src={video.productImage}
                        alt={video.productName || video.title || 'Product preview'}
                        className="aspect-square w-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="grid aspect-square place-items-center text-xs font-semibold text-zinc-500">
                        Product Image Preview
                      </div>
                    )}
                    <div className="absolute top-2 left-2 bg-black/60 text-white text-[10px] px-2 py-1 rounded-md backdrop-blur-sm pointer-events-none">Product Image</div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-zinc-600 block pl-1">Video Info</label>
                    <input
                      value={video.title}
                      onChange={(event) => patchVideo(video.id, { title: event.target.value })}
                      placeholder="Video title"
                      title="Video title"
                      disabled={busy}
                    />
                    <textarea
                      value={video.description}
                      onChange={(event) => patchVideo(video.id, { description: event.target.value })}
                      placeholder="Short Video Subtitle (optional)"
                      title="Short Subtitle"
                      disabled={busy}
                      rows={2}
                    />
                    <div className="grid grid-cols-2 gap-2">
                       <input
                        value={video.category}
                        onChange={(event) => patchVideo(video.id, { category: event.target.value })}
                        placeholder="Category / Tag"
                        title="Category"
                        disabled={busy}
                      />
                      <input
                        value={video.duration}
                        onChange={(event) => patchVideo(video.id, { duration: event.target.value })}
                        placeholder="Duration (mm:ss)"
                        title="Duration (mm:ss)"
                        disabled={busy}
                      />
                    </div>
                  </div>

                  <div className="space-y-1 border-t border-zinc-100 pt-2">
                    <label className="text-xs font-semibold text-zinc-600 block pl-1">Product Info</label>
                    <input
                      value={video.productName ?? ''}
                      onChange={(event) => patchVideo(video.id, { productName: event.target.value })}
                      placeholder="Product name shown in strip"
                      title="Product name"
                      disabled={busy}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={typeof video.productPrice === 'number' ? String(video.productPrice) : ''}
                        onChange={(event) => {
                          const value = event.target.value
                          patchVideo(video.id, {
                            productPrice: value.trim() === '' ? undefined : Number(value),
                          })
                        }}
                        placeholder="Price (INR)"
                        title="Product price"
                        disabled={busy}
                      />
                      <input
                        value={video.productUrl ?? ''}
                        onChange={(event) => patchVideo(video.id, { productUrl: event.target.value })}
                        placeholder="/collections link"
                        title="Product link"
                        disabled={busy}
                      />
                    </div>
                  </div>
                  <div className="space-y-1 border-t border-zinc-100 pt-2 mt-2">
                    <label className="text-xs font-semibold text-zinc-600 block pl-1">Product Details</label>
                    <textarea
                      value={video.productDescription ?? ''}
                      onChange={(event) => patchVideo(video.id, { productDescription: event.target.value })}
                      placeholder="Detailed Product Description (Features, Ingredients, etc) - shown under images."
                      title="Product Description"
                      disabled={busy}
                      rows={6}
                    />
                  </div>
                  
                  <div className="space-y-4 border-t border-zinc-100 pt-3">
                    {/* Thumbnail Upload */}
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-brand-700 flex items-center justify-between">
                        1. Thumbnail Image *
                        <span className="text-[10px] font-normal text-zinc-500">Auto-saves on upload</span>
                      </label>
                      <div className="flex flex-col gap-1.5 bg-zinc-50 p-2 rounded-lg border border-zinc-200">
                        <input
                          type="url"
                          className="text-sm py-1.5 focus:bg-white"
                          value={video.thumbnail}
                          onChange={(event) => patchVideo(video.id, { thumbnail: event.target.value })}
                          placeholder="Or paste URL here"
                          disabled={busy}
                        />
                        <div className="relative">
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml"
                            disabled={busy}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                            title="Upload Thumbnail"
                            onChange={(event) => {
                              void handleThumbnailUpload(video.id, event.target.files?.[0] ?? null)
                              event.currentTarget.value = ''
                            }}
                          />
                          <div className="flex items-center justify-center gap-2 border border-dashed border-zinc-300 bg-white rounded-md p-2 text-sm font-medium text-brand-700 hover:bg-brand-50 transition pointer-events-none">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path></svg>
                            Upload Thumbnail File
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Main Video Upload */}
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-brand-700 flex items-center justify-between">
                        2. Main Video File *
                        <span className="text-[10px] font-normal text-zinc-500">Auto-saves on upload</span>
                      </label>
                      <div className="flex flex-col gap-1.5 bg-zinc-50 p-2 rounded-lg border border-zinc-200">
                        <input
                          type="url"
                          className="text-sm py-1.5 focus:bg-white"
                          value={video.videoUrl}
                          onChange={(event) => patchVideo(video.id, { videoUrl: event.target.value })}
                          placeholder="Or paste URL here"
                          disabled={busy}
                        />
                        <div className="relative">
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime"
                            disabled={busy}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                            title="Upload Video"
                            onChange={(event) => {
                              void handleVideoUpload(video.id, event.target.files?.[0] ?? null)
                              event.currentTarget.value = ''
                            }}
                          />
                          <div className="flex items-center justify-center gap-2 border border-dashed border-zinc-300 bg-white rounded-md p-2 text-sm font-medium text-brand-700 hover:bg-brand-50 transition pointer-events-none">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                            Upload Video File
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Product Image Upload */}
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-brand-700 flex items-center justify-between">
                        3. Product Images (Carousel)
                        <span className="text-[10px] font-normal text-zinc-500">{video.productImages?.length || 0} images added</span>
                      </label>
                      <div className="flex flex-col gap-1.5 bg-zinc-50 p-2 rounded-lg border border-zinc-200">
                        
                        {(video.productImages?.length ?? 0) > 0 && (
                          <div className="flex flex-col gap-1.5 mb-2">
                            {video.productImages?.map((imgUrl, imgIndex) => (
                              <div key={imgIndex} className="flex items-center gap-2 bg-white border border-zinc-200 rounded p-1.5 shadow-sm">
                                <img src={imgUrl} alt={`Product ${imgIndex}`} className="w-8 h-8 object-cover rounded bg-zinc-100 flex-shrink-0" />
                                <div className="text-[10px] text-zinc-500 truncate flex-1 font-mono" title={imgUrl}>{imgUrl}</div>
                                <button
                                  type="button"
                                  onClick={() => removeProductImage(video.id, imgIndex)}
                                  className="text-rose-500 hover:bg-rose-50 p-1 rounded transition"
                                  title="Remove Image"
                                >
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center gap-1.5">
                          <input
                            type="url"
                            className="text-sm py-1.5 focus:bg-white flex-1"
                            placeholder="Add image via URL"
                            disabled={busy}
                            id={`add-img-url-${video.id}`}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                const input = e.currentTarget
                                if (addProductImageByUrl(video.id, input.value)) {
                                  input.value = ''
                                }
                              }
                            }}
                          />
                          <button 
                            type="button" 
                            className="bg-brand-100 text-brand-700 hover:bg-brand-200 px-3 py-1.5 rounded text-xs font-semibold transition"
                            onClick={() => {
                              const input = document.getElementById(`add-img-url-${video.id}`) as HTMLInputElement
                              if (input && addProductImageByUrl(video.id, input.value)) {
                                input.value = ''
                              }
                            }}
                          >
                            Add
                          </button>
                        </div>
                        <div className="relative mt-1">
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml"
                            disabled={busy}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                            title="Upload Product Image"
                            onChange={(event) => {
                              void handleProductImageUpload(video.id, event.target.files?.[0] ?? null)
                              event.currentTarget.value = ''
                            }}
                          />
                          <div className="flex items-center justify-center gap-2 border border-dashed border-zinc-300 bg-white rounded-md p-2 text-sm font-medium text-brand-700 hover:bg-brand-50 transition pointer-events-none">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"></path></svg>
                            Upload Another Product Image
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-zinc-100 flex flex-wrap justify-between items-center gap-2">
                <div className="flex flex-wrap gap-2">
                  <button className="button" type="button" disabled={busy || index === 0} onClick={() => moveVideo(video.id, 'up')} title="Move Up">
                    ↑ Up
                  </button>
                  <button
                    className="button"
                    type="button"
                    disabled={busy || index === videos.length - 1}
                    onClick={() => moveVideo(video.id, 'down')}
                    title="Move Down"
                  >
                    ↓ Down
                  </button>
                  <button className="button transition hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200" type="button" disabled={busy} onClick={() => removeVideo(video.id)}>
                    Delete Card
                  </button>
                </div>
                
                {uploading?.id === video.id ? (
                  <span className="admin-product-meta text-brand-600 flex items-center gap-1.5 font-medium">
                    <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Uploading{' '}
                    {uploading.field === 'thumbnail'
                      ? 'thumbnail'
                      : uploading.field === 'productImage'
                        ? 'product image'
                        : 'video'}...
                  </span>
                ) : null}
              </div>
            </motion.article>
          ))}
        </div>
      )}
      
      {videos.length > 0 && (
        <div className="mt-4 flex justify-end pb-12">
           <button className="button brand px-8 py-3 text-[15px] shadow-lg" type="button" onClick={() => void handleSave()} disabled={busy}>
            {saving ? 'Saving Changes...' : 'Save All Shop By Videos Changes'}
          </button>
        </div>
      )}
    </div>
  )
}

