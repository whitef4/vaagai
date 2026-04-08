import { useEffect, useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useScroll, useTransform } from 'framer-motion'
import { ShoppingCart, Leaf, Award, Truck, ChevronRight, Globe2, HeartHandshake } from 'lucide-react'

import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import {
  fetchProducts,
  fetchTopReviews,
  formatRupees,
  type Product,
  type ReviewSummary,
  type TopReview,
} from '../lib/api'
import { FadeInUp, StaggerContainer, AnimatedItem, HoverScaleCard, TextReveal } from '../components/animations/AnimatedPage'
import { HeroCarousel } from '../components/ui/ModernCarousel'
import { OptimizedImage } from '../components/ui/OptimizedImage'

const bannerImages = [
  { src: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=1440&h=810&fit=crop', alt: 'Fresh cold pressed oils' },
  { src: 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=1440&h=810&fit=crop', alt: 'Organic ingredients' },
  { src: 'https://images.unsplash.com/photo-1509358271058-acd22cc93898?w=1440&h=810&fit=crop', alt: 'Farm fresh products' },
  { src: 'https://images.unsplash.com/photo-1518291344630-4857135fb581?w=1440&h=810&fit=crop', alt: 'Natural cooking oils' },
  { src: 'https://images.unsplash.com/photo-1622597467836-f3285f2131b8?w=1440&h=810&fit=crop', alt: 'Traditional oil making' },
]

const features = [
  { icon: Leaf, title: 'Native Sourcing', desc: 'Directly from local farms in Tamil Nadu', color: 'from-green-100 to-green-200' },
  { icon: Award, title: 'Traditional Processing', desc: 'Cold-pressed using traditional methods', color: 'from-amber-100 to-amber-200' },
  { icon: Globe2, title: 'Quality Certified', desc: 'ISO 22000, FSSAI certified products', color: 'from-brand-100 to-brand-200' },
  { icon: Truck, title: 'Farm to Door', desc: 'Fresh delivery across Tamil Nadu & India', color: 'from-teal-100 to-teal-200' },
]

const whyChooseUs = [
  { icon: HeartHandshake, title: '100% Pure', desc: 'No additives or preservatives ever' },
  { icon: Leaf, title: 'Organic Fruits', desc: 'We use quality farm-sourced produce' },
  { icon: Award, title: 'Traditional Mills', desc: 'Marachekku extracted for best quality' },
]

const HomePageEnhanced = () => {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { addItem } = useCart()
  const containerRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: containerRef, offset: ["start start", "end start"] })

  const backgroundY = useTransform(scrollYProgress, [0, 1], ["0%", "30%"])
  const textY = useTransform(scrollYProgress, [0, 1], ["0%", "50%"])
  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0])

  const [products, setProducts] = useState<Product[]>([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [topReviews, setTopReviews] = useState<TopReview[]>([])
  const [reviewSummary, setReviewSummary] = useState<ReviewSummary>({ totalReviews: 0, fiveStarReviews: 0 })
  const [reviewsLoading, setReviewsLoading] = useState(true)

  useEffect(() => {
    const run = async () => {
      try { const data = await fetchProducts(); setProducts(data) } finally { setProductsLoading(false) }
    }
    void run()
  }, [])

  useEffect(() => {
    const run = async () => {
      try { const data = await fetchTopReviews(); setTopReviews(data.reviews); setReviewSummary(data.summary) } finally { setReviewsLoading(false) }
    }
    void run()
  }, [])

  return (
    <div ref={containerRef} className="overflow-hidden" style={{ background: 'var(--color-bg-primary)' }}>
      {/* ==================== HERO ==================== */}
      <section className="relative h-[92vh] sm:h-screen w-full overflow-hidden">
        <motion.div className="absolute inset-0" style={{ y: backgroundY }}>
          <HeroCarousel images={bannerImages} interval={6000} />
        </motion.div>

        <motion.div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/20 to-black/60" style={{ opacity }} />

        <div className="absolute inset-0 flex items-center justify-center z-10">
          <motion.div className="text-center px-4 sm:px-6 w-full max-w-4xl" style={{ y: textY }}>
            <motion.span
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.6 }}
              className="inline-block px-5 py-2 mb-6 text-xs sm:text-sm font-semibold tracking-[0.12em] text-white bg-brand-800/80 backdrop-blur-sm rounded-full"
            >
              Cold Pressed • Farm Fresh • Organic
            </motion.span>

            <motion.h1
              initial={{ opacity: 0, y: 30, filter: 'blur(10px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ delay: 0.5, duration: 0.8 }}
              className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-4 sm:mb-6 leading-[1.1] tracking-tight"
            >
              The Only Cooking Oil
              <span className="block text-green-400">You'll Ever Need</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, duration: 0.6 }}
              className="text-base sm:text-xl text-white/90 mb-6 sm:mb-8 max-w-2xl mx-auto leading-relaxed"
            >
              Fresh flavor, pure quality. Cold-pressed oils delivered straight from our farms to your kitchen.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9, duration: 0.6 }}
              className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center"
            >
              <Link to="/collections">
                <motion.button
                  whileHover={{ scale: 1.05, y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-7 sm:px-8 py-3.5 sm:py-4 bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-700 hover:to-brand-800 text-white font-semibold text-sm sm:text-base rounded-xl shadow-lg shadow-brand-900/30 transition-all"
                >
                  Shop Now
                </motion.button>
              </Link>
              <Link to="/pages/about-us">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-7 sm:px-8 py-3.5 sm:py-4 bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white font-semibold text-sm sm:text-base rounded-xl border border-white/30 transition-all"
                >
                  Our Story
                </motion.button>
              </Link>
            </motion.div>

            {!reviewsLoading && reviewSummary.fiveStarReviews > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.1, duration: 0.6 }}
                className="mt-6 sm:mt-8 flex items-center justify-center gap-2 text-white/80"
              >
                <span className="text-yellow-400 text-lg sm:text-2xl">★★★★★</span>
                <span className="font-semibold">{reviewSummary.fiveStarReviews.toLocaleString()}</span>
                <span>5-star reviews</span>
              </motion.div>
            )}
          </motion.div>
        </div>

        {/* Floating particles */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {[...Array(6)].map((_, i) => (
            <motion.div
              key={i} className="absolute w-1.5 h-1.5 sm:w-2 sm:h-2 bg-white/20 rounded-full"
              style={{ left: `${15 + i * 15}%`, top: `${20 + (i % 3) * 25}%` }}
              animate={{ y: [0, -30, 0], opacity: [0.2, 0.5, 0.2] }}
              transition={{ duration: 3 + i * 0.5, repeat: Infinity, ease: "easeInOut", delay: i * 0.3 }}
            />
          ))}
        </div>
      </section>

      {/* ==================== FEATURES ==================== */}
      <section className="py-14 sm:py-20 lg:py-28 px-4 sm:px-6 bg-subtle-green relative overflow-hidden">
        {/* Decorative background */}
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(rgba(46,125,50,0.15) 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
        <div className="max-w-7xl mx-auto relative z-10">
          <FadeInUp className="text-center mb-12 sm:mb-16">
            <span className="inline-block px-4 py-1.5 mb-4 text-xs font-bold uppercase tracking-[0.15em] text-brand-700 bg-brand-100 rounded-full">
              Why Vaagay?
            </span>
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-3 sm:mb-4">
              Why Choose <span className="text-brand-600">Vaagay</span>?
            </h2>
            <p className="text-sm sm:text-lg text-zinc-500 max-w-2xl mx-auto">
              We bring you the finest cold-pressed oils, sourced directly from local farms.
            </p>
          </FadeInUp>

          <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
            {features.map((feature) => (
              <AnimatedItem key={feature.title}>
                <HoverScaleCard>
                  <div className="p-6 sm:p-8 rounded-2xl bg-white shadow-premium border border-brand-100/60 text-center group hover:border-brand-300 hover:shadow-premium-lg transition-all">
                    <div className={`w-14 h-14 sm:w-16 sm:h-16 mx-auto mb-4 sm:mb-6 rounded-2xl bg-gradient-to-br ${feature.color} flex items-center justify-center group-hover:scale-110 transition-transform duration-300 group-hover:rotate-3`}>
                      <feature.icon className="w-6 h-6 sm:w-7 sm:h-7 text-brand-700" />
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-2">{feature.title}</h3>
                    <p className="text-xs sm:text-sm text-zinc-500">{feature.desc}</p>
                  </div>
                </HoverScaleCard>
              </AnimatedItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* ==================== WHY CHOOSE US MARQUEE ==================== */}
      <section className="py-8 sm:py-12 overflow-hidden bg-gradient-to-r from-brand-800 via-brand-700 to-brand-800 animate-gradient-shift" style={{ backgroundSize: '200% 200%', backgroundImage: 'linear-gradient(90deg, #07120d 0%, #0d1d16 25%, #184032 50%, #0d1d16 75%, #07120d 100%)' }}>
        <motion.div
          className="flex items-center gap-8 sm:gap-16 whitespace-nowrap"
          animate={{ x: ["0%", "-50%"] }}
          transition={{ x: { repeat: Infinity, repeatType: "loop", duration: 20, ease: "linear" } }}
        >
          {[...whyChooseUs, ...whyChooseUs, ...whyChooseUs, ...whyChooseUs].map((item, i) => (
            <div key={i} className="flex items-center gap-3 text-white/90 shrink-0">
              <item.icon className="w-5 h-5 text-green-300" />
              <span className="text-sm sm:text-base font-semibold">{item.title}</span>
              <span className="text-xs sm:text-sm ml-1 text-white/60">&mdash;</span>
              <span className="text-xs sm:text-sm ml-1 text-white/70">{item.desc}</span>
            </div>
          ))}
        </motion.div>
      </section>

      {/* ==================== PRODUCTS ==================== */}
      <section className="py-14 sm:py-20 lg:py-28 px-4 sm:px-6 bg-cream-50 relative">
        <div className="max-w-7xl mx-auto">
          <FadeInUp className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10 sm:mb-12">
            <div>
              <span className="inline-block px-4 py-1.5 mb-3 text-xs font-bold uppercase tracking-[0.15em] text-brand-700 bg-brand-100 rounded-full">
                Our Collection
              </span>
              <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-2">
                Popular Products
              </h2>
              <p className="text-sm sm:text-base text-zinc-500">Loved for everyday cooking</p>
            </div>
            <Link to="/collections">
              <motion.button
                whileHover={{ x: 5 }}
                className="btn-premium text-sm px-5 py-3"
              >
                View All
                <ChevronRight className="w-4 h-4" />
              </motion.button>
            </Link>
          </FadeInUp>

          {productsLoading ? (
            <div className="responsive-grid-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="aspect-[3/4] bg-zinc-200 rounded-2xl" />
                  <div className="mt-4 h-4 bg-zinc-200 rounded w-3/4" />
                  <div className="mt-2 h-4 bg-zinc-100 rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : (
            <StaggerContainer className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5 lg:gap-6">
              {products.slice(0, 8).map((product) => {
                const variant = product.variants[0]
                const currentPrice = variant?.pricePaise ?? 0
                const mrp = variant?.comparePaise && variant.comparePaise > currentPrice ? variant.comparePaise : null
                const discount = mrp && mrp > 0 ? Math.round(((mrp - currentPrice) / mrp) * 100) : 0
                const canBuy = product.stockStatus === 'IN_STOCK' && product.stockQuantity > 0 && !!variant

                return (
                  <AnimatedItem key={product.id}>
                    <HoverScaleCard>
                      <Link to={`/products/${product.slug}`} className="block group">
                        <article className="bg-white rounded-2xl overflow-hidden shadow-premium border border-brand-100/50 hover:border-brand-300 hover:shadow-premium-lg transition-all duration-300">
                          <div className="relative aspect-[3/4] overflow-hidden bg-gradient-to-b from-cream-100 to-white">
                            <OptimizedImage
                              src={product.imageUrl || `https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=520&h=700&fit=crop&random=${product.id}`}
                              alt={product.name}
                              containerClassName="w-full h-full"
                              className="group-hover:scale-110 transition-transform duration-500"
                            />
                            {discount > 0 && (
                              <span className="absolute top-2.5 sm:top-3 left-2.5 sm:left-3 px-2.5 sm:px-3 py-1 bg-gradient-to-r from-red-500 to-orange-500 text-white text-[10px] sm:text-xs font-bold rounded-full shadow-lg">
                                {discount}% OFF
                              </span>
                            )}
                            <motion.button
                              whileHover={{ scale: 1.15 }}
                              whileTap={{ scale: 0.85 }}
                              disabled={!canBuy}
                              onClick={(e) => {
                                e.preventDefault()
                                if (!isAuthenticated) { navigate('/account/login'); return }
                                if (variant) {
                                  const image = product.imageUrl || `https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=520&h=700&fit=crop&random=${product.id}`
                                  const unitPrice = variant.pricePaise / 100
                                  const originalPrice = Math.max(unitPrice, (variant.comparePaise ?? variant.pricePaise) / 100)
                                  addItem({ productId: product.id, variantId: variant.id, slug: product.slug, name: product.name, image, category: product.category ?? 'General', variantWeight: variant.label || 'Standard', unitPrice, originalPrice, quantity: 1 })
                                }
                              }}
                              className="absolute bottom-2.5 sm:bottom-3 right-2.5 sm:right-3 w-10 h-10 sm:w-12 sm:h-12 bg-white rounded-full shadow-premium flex items-center justify-center text-brand-600 hover:bg-brand-600 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
                            </motion.button>
                          </div>
                          <div className="p-3 sm:p-4 space-y-1.5">
                            <p className="text-[10px] sm:text-xs text-zinc-400 uppercase tracking-wide truncate">
                              {product.shortDescription || product.category || 'Cold Pressed'}
                            </p>
                            <h3 className="text-xs sm:text-sm md:text-base font-semibold text-gray-900 line-clamp-2 group-hover:text-brand-700 transition-colors">
                              {product.name}
                            </h3>
                            <div className="flex items-baseline gap-1.5 pt-1">
                              <span className="text-sm sm:text-lg font-bold text-brand-700">{formatRupees(currentPrice)}</span>
                              {mrp && <span className="text-[10px] sm:text-xs text-zinc-400 line-through">{formatRupees(mrp)}</span>}
                            </div>
                            {!canBuy && <p className="text-xs text-red-500 mt-1">Out of Stock</p>}
                          </div>
                        </article>
                      </Link>
                    </HoverScaleCard>
                  </AnimatedItem>
                )
              })}
            </StaggerContainer>
          )}
        </div>
      </section>

      {/* ==================== REVIEWS ==================== */}
      <section className="py-14 sm:py-20 lg:py-28 px-4 sm:px-6 bg-white relative overflow-hidden">
        {/* Subtle dot pattern */}
        <div className="absolute inset-0 opacity-[0.02] pattern-dots" />
        <div className="max-w-7xl mx-auto relative z-10">
          <FadeInUp className="text-center mb-10 sm:mb-16">
            <span className="inline-block px-4 py-1.5 mb-4 text-xs font-bold uppercase tracking-[0.15em] text-gold-700 bg-gold-100 rounded-full">
              Testimonials
            </span>
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-3 sm:mb-4">
              What Our <span className="gold-text">Customers</span> Say
            </h2>
            <p className="text-sm sm:text-lg text-zinc-500 max-w-2xl mx-auto">
              Trusted by thousands of families across India
            </p>
          </FadeInUp>

          {!reviewsLoading && topReviews.length > 0 && (
            <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {topReviews.slice(0, 6).map((review) => (
                <AnimatedItem key={review.id}>
                  <motion.div
                    whileHover={{ y: -6 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                    className="p-5 sm:p-6 rounded-2xl bg-white shadow-premium border border-brand-100/50 hover:border-brand-300 hover:shadow-premium-lg transition-all group"
                  >
                    <div className="flex text-yellow-400 mb-3 text-sm sm:text-base">
                      {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                    </div>
                    <p className="text-sm sm:text-base text-zinc-600 mb-4 line-clamp-3 leading-relaxed italic">
                      "{review.comment}"
                    </p>
                    <div className="flex items-center gap-3 pt-3 border-t border-zinc-100">
                      <img
                        src={review.user.avatarUrl}
                        alt={review.user.name}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover ring-2 ring-brand-100"
                        onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(review.user.name)}&background=2e7d32&color=fff&size=80` }}
                      />
                      <div>
                        <p className="font-semibold text-sm text-gray-900">{review.user.name}</p>
                        <p className="text-xs text-zinc-400">{review.user.orderCount} orders</p>
                      </div>
                    </div>
                  </motion.div>
                </AnimatedItem>
              ))}
            </StaggerContainer>
          )}
        </div>
      </section>

      {/* ==================== CTA ==================== */}
      <section className="py-16 sm:py-20 lg:py-28 px-4 sm:px-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-forest-900 via-brand-800 to-forest-900" />
        <div className="absolute inset-0 bg-[url(https://www.transparenttextures.com/patterns/cubes.png)] opacity-[0.03]" />
        {/* Floating circles */}
        {[...Array(4)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full bg-white/5"
            style={{
              width: `${80 + i * 60}px`, height: `${80 + i * 60}px`,
              left: `${10 + i * 25}%`, top: `${10 + i * 20}%`,
            }}
            animate={{ y: [0, -15, 0], x: [0, 8, 0] }}
            transition={{ duration: 5 + i, repeat: Infinity, ease: "easeInOut" }}
          />
        ))}

        <div className="max-w-4xl mx-auto relative z-10 text-center">
          <FadeInUp>
            <span className="inline-block px-5 py-1.5 mb-5 text-xs font-bold uppercase tracking-[0.15em] text-green-300 bg-white/10 backdrop-blur-sm rounded-full">
              Start Your Healthy Journey
            </span>
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-white mb-4 sm:mb-6">
              Ready to Experience Pure Goodness?
            </h2>
            <p className="text-base sm:text-xl text-white/80 mb-6 sm:mb-8 max-w-2xl mx-auto">
              Join thousands of families who have made the switch to healthier, cold-pressed oils.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
              <Link to="/collections">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-7 sm:px-8 py-3.5 sm:py-4 bg-white text-brand-800 font-semibold text-sm sm:text-base rounded-xl shadow-lg shadow-black/20 hover:shadow-xl transition-shadow"
                >
                  Shop Now
                </motion.button>
              </Link>
              <Link to="/pages/contact">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-7 sm:px-8 py-3.5 sm:py-4 bg-transparent text-white font-semibold text-sm sm:text-base rounded-xl border-2 border-white/30 hover:bg-white/10 hover:border-white/50 transition-all"
                >
                  Contact Us
                </motion.button>
              </Link>
            </div>
          </FadeInUp>
        </div>
      </section>
    </div>
  )
}

export { HomePageEnhanced }
