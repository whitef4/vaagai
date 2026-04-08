import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'

interface OptimizedImageProps {
  src: string
  alt: string
  className?: string
  containerClassName?: string
  width?: number
  height?: number
  priority?: boolean
  objectFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down'
  placeholderColor?: string
  onLoad?: () => void
  onError?: () => void
}

export const OptimizedImage = ({
  src,
  alt,
  className = '',
  containerClassName = '',
  width,
  height,
  priority = false,
  objectFit = 'cover',
  placeholderColor = '#e5e7eb',
  onLoad,
  onError,
}: OptimizedImageProps) => {
  const [isLoaded, setIsLoaded] = useState(false)
  const [isInView, setIsInView] = useState(priority)
  const [error, setError] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Intersection Observer for lazy loading
  useEffect(() => {
    if (priority) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsInView(true)
            observer.disconnect()
          }
        })
      },
      {
        rootMargin: '50px',
        threshold: 0.01,
      }
    )

    if (containerRef.current) {
      observer.observe(containerRef.current)
    }

    return () => observer.disconnect()
  }, [priority])

  const handleLoad = () => {
    setIsLoaded(true)
    onLoad?.()
  }

  const handleError = () => {
    setError(true)
    onError?.()
  }

  if (error) {
    return (
      <div
        ref={containerRef}
        className={`bg-gray-100 dark:bg-gray-800 flex items-center justify-center ${containerClassName}`}
        style={{ width, height, aspectRatio: width && height ? `${width}/${height}` : undefined }}
      >
        <svg
          className="w-12 h-12 text-gray-400"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden ${containerClassName}`}
      style={{
        backgroundColor: placeholderColor,
        width: width ? `${width}px` : '100%',
        height: height ? `${height}px` : '100%',
        aspectRatio: width && height ? `${width}/${height}` : undefined,
      }}
    >
      {/* Skeleton/Placeholder */}
      {!isLoaded && (
        <div className="absolute inset-0 skeleton" />
      )}

      {/* Actual Image */}
      {(isInView || priority) && (
        <motion.img
          ref={imgRef}
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          onLoad={handleLoad}
          onError={handleError}
          initial={{ opacity: 0 }}
          animate={{ opacity: isLoaded ? 1 : 0 }}
          transition={{ duration: 0.3 }}
          className={`${className} ${objectFit === 'cover' ? 'object-cover' : objectFit === 'contain' ? 'object-contain' : ''}`}
          style={{
            objectFit,
            width: '100%',
            height: '100%',
          }}
        />
      )}
    </div>
  )
}

// Progressive image with blur effect
export const ProgressiveImage = ({
  src,
  alt,
  className = '',
  containerClassName = '',
  width,
  height,
  priority = false,
  objectFit = 'cover',
}: OptimizedImageProps) => {
  const [isLoaded, setIsLoaded] = useState(false)
  const [blurUrl, setBlurUrl] = useState('')

  // Generate a low-quality placeholder
  useEffect(() => {
    if (src.includes('picsum.photos')) {
      // Use a tiny version for blur placeholder
      const blurSrc = src.replace(/\/\d+\/\d+$/, '/20/20')
      setBlurUrl(blurSrc)
    }
  }, [src])

  return (
    <div
      className={`relative overflow-hidden ${containerClassName}`}
      style={{
        width: width ? `${width}px` : '100%',
        height: height ? `${height}px` : '100%',
        aspectRatio: width && height ? `${width}/${height}` : undefined,
      }}
    >
      {/* Blur placeholder */}
      {blurUrl && !isLoaded && (
        <img
          src={blurUrl}
          alt=""
          className="absolute inset-0 w-full h-full object-cover blur-xl scale-110"
          aria-hidden="true"
        />
      )}

      {/* Main image */}
      <motion.img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        onLoad={() => setIsLoaded(true)}
        initial={{ opacity: 0 }}
        animate={{ opacity: isLoaded ? 1 : 0 }}
        transition={{ duration: 0.4 }}
        className={`${className} ${objectFit === 'cover' ? 'object-cover' : objectFit === 'contain' ? 'object-contain' : ''} relative z-10`}
        style={{
          objectFit,
          width: '100%',
          height: '100%',
        }}
      />
    </div>
  )
}

// Image with zoom on hover
export const ZoomImage = ({
  src,
  alt,
  className = '',
  containerClassName = '',
  width,
  height,
  zoomLevel = 1.2,
}: OptimizedImageProps & { zoomLevel?: number }) => {
  return (
    <div
      className={`relative overflow-hidden group cursor-pointer ${containerClassName}`}
      style={{
        width: width ? `${width}px` : '100%',
        height: height ? `${height}px` : '100%',
      }}
    >
      <motion.img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        className={`${className} transition-transform duration-500 ease-out group-hover:scale-110`}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        }}
        whileHover={{ scale: zoomLevel }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      />
    </div>
  )
}

// Gallery grid with lightbox support
export const ImageGallery = ({
  images,
  className = '',
}: {
  images: { src: string; alt: string }[]
  className?: string
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)

  return (
    <>
      <div className={`grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 ${className}`}>
        {images.map((image, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: index * 0.1 }}
            className="aspect-square rounded-xl overflow-hidden cursor-pointer group"
            onClick={() => setSelectedIndex(index)}
          >
            <img
              src={image.src}
              alt={image.alt}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            />
          </motion.div>
        ))}
      </div>

      {/* Lightbox */}
      {selectedIndex !== null && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          onClick={() => setSelectedIndex(null)}
        >
          <button
            className="absolute top-4 right-4 text-white/80 hover:text-white p-2"
            onClick={() => setSelectedIndex(null)}
          >
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <img
            src={images[selectedIndex].src}
            alt={images[selectedIndex].alt}
            className="max-w-full max-h-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />

          {images.length > 1 && (
            <>
              <button
                className="absolute left-4 top-1/2 -translate-y-1/2 text-white/80 hover:text-white p-2"
                onClick={(e) => {
                  e.stopPropagation()
                  setSelectedIndex((prev) => (prev === 0 ? images.length - 1 : (prev || 0) - 1))
                }}
              >
                <ChevronLeft className="w-8 h-8" />
              </button>
              <button
                className="absolute right-4 top-1/2 -translate-y-1/2 text-white/80 hover:text-white p-2"
                onClick={(e) => {
                  e.stopPropagation()
                  setSelectedIndex((prev) => ((prev || 0) + 1) % images.length)
                }}
              >
                <ChevronRight className="w-8 h-8" />
              </button>
            </>
          )}
        </motion.div>
      )}
    </>
  )
}

// Import Chevron icons for gallery
import { ChevronLeft, ChevronRight } from 'lucide-react'
