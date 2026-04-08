import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Leaf,
  Mail,
  Phone,
  MapPin,
  ChevronRight,
  Instagram,
  Facebook,
  Youtube,
  Send,
} from 'lucide-react'

import { fetchProducts } from '../../lib/api'
import { slugify } from '../../utils/slugify'

const QUICK_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/pages/about-us', label: 'About Us' },
  { to: '/pages/contact', label: 'Contact Us' },
  { to: '/collections', label: 'All Products' },
  { to: '/track', label: 'Track Order' },
]

const POLICY_LINKS = [
  { to: '/pages/privacy-policy', label: 'Privacy Policy' },
  { to: '/pages/refund-policy', label: 'Refund Policy' },
  { to: '/pages/terms', label: 'Terms & Conditions' },
]

type CategoryLink = {
  to: string
  label: string
}

const socialLinks = [
  { icon: Instagram, href: 'https://instagram.com/officialvaagay', label: 'Instagram' },
  { icon: Facebook, href: 'https://www.facebook.com/profile.php?id=100072371128787', label: 'Facebook' },
  { icon: Youtube, href: 'https://www.youtube.com/@VaagaytheFarmfresh', label: 'YouTube' },
]

const PAYMENT_METHOD_LOGOS = [
  { src: '/images/payments/upi.svg', alt: 'UPI payment' },
  { src: '/images/payments/netbanking.svg', alt: 'Net banking payment' },
  { src: '/images/payments/visa.svg', alt: 'Visa card payment' },
  { src: '/images/payments/mastercard.svg', alt: 'Mastercard payment' },
  { src: '/images/payments/rupay.svg', alt: 'RuPay card payment' },
]

const staggerContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
}

const footerItemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
}

export const Footer = () => {
  const [email, setEmail] = useState('')
  const [categoryLinks, setCategoryLinks] = useState<CategoryLink[]>([])

  useEffect(() => {
    let active = true

    const loadCategoryLinks = async () => {
      try {
        const products = await fetchProducts()
        if (!active) return

        const categoryMap = new Map<string, CategoryLink>()
        for (const product of products) {
          const categoryName = product.category?.trim() || 'Organic Essentials'
          const categorySlug = slugify(categoryName)
          if (!categorySlug) continue
          if (categoryMap.has(categorySlug)) continue

          categoryMap.set(categorySlug, {
            to: `/collections/${categorySlug}`,
            label: categoryName,
          })
        }

        setCategoryLinks(
          Array.from(categoryMap.values()).sort((left, right) =>
            left.label.localeCompare(right.label, 'en'),
          ),
        )
      } catch {
        if (!active) return
        setCategoryLinks([])
      }
    }

    void loadCategoryLinks()
    return () => {
      active = false
    }
  }, [])

  return (
    <footer
      className="relative mt-24 border-t border-brand-300/30 bg-gradient-to-b from-cream-50 via-cream-100 to-brand-800 text-zinc-800 overflow-hidden"
    >
      {/* Decorative Wave */}
      <div className="absolute top-0 left-0 right-0 -mt-12 h-24 bg-none">
        <svg
          className="absolute bottom-0 w-full h-12"
          viewBox="0 0 1200 40"
          preserveAspectRatio="none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0 40C200 12 400 24 600 12C800 0 1000 28 1200 12V0H0V40Z"
            fill="#f5f7f0"
          />
        </svg>
      </div>

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-10">
        {/* Newsletter + Trust Banner */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="mb-16 flex flex-col items-center gap-4 pt-10 text-center"
        >
          <div className="flex items-center gap-2 text-sm font-bold tracking-[0.08em] uppercase text-brand-700">
            <Leaf className="h-4 w-4" />
            <span>Join the Farm Fresh Family</span>
          </div>
          <p className="max-w-md text-xs text-zinc-700">
            Subscribe for exclusive early access, weekly drops, and farm-to-table tips.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (email) {
                alert('Thanks for subscribing!')
                setEmail('')
              }
            }}
            className="flex w-full max-w-md gap-2"
          >
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              className="flex-1 rounded-xl border border-brand-300/40 bg-white/80 px-4 py-2.5 text-sm font-medium text-zinc-800 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-200 placeholder:text-zinc-400"
              required
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-brand-200 transition-all hover:bg-brand-700 hover:shadow-xl hover:shadow-brand-200"
            >
              <Send className="h-4 w-4" />
              <span className="sr-only hidden sm:inline">Subscribe</span>
            </button>
          </form>
        </motion.div>

        {/* Main Footer Grid */}
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="grid grid-cols-1 gap-y-10 gap-x-8 text-sm sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-6"
        >
          {/* Brand Column */}
          <motion.section variants={footerItemVariants} className="flex flex-col items-start gap-3 sm:items-center lg:items-start">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-brand-800 shadow-lg shadow-brand-200">
                <Leaf className="h-5 w-5 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold tracking-tight text-brand-800">Vaagay</h3>
                <p className="-mt-1 text-[0.65rem] font-semibold uppercase tracking-[0.15em] text-brand-600">
                  Farm Fresh
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-zinc-800">
              Healthy, trustworthy, farm-fresh Indian organic essentials for modern homes.
            </p>
            <p className="text-[11px] font-medium text-zinc-800">
              Curating clean oils, pantry staples, and eco-conscious products since 2025.
            </p>
            <div className="flex items-center gap-2 pt-1">
              {socialLinks.map(({ icon: Icon, href, label }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  className="group inline-flex h-9 w-9 items-center justify-center rounded-full border border-brand-300/50 text-brand-600 transition-all duration-300 hover:bg-brand-600 hover:text-white hover:border-brand-600 hover:shadow-lg hover:shadow-brand-100 hover:scale-110"
                >
                  <Icon className="h-4 w-4 transition-transform duration-300 group-hover:scale-110" />
                </a>
              ))}
            </div>
            <div className="w-full pt-4">
              <p className="text-[0.9rem] font-bold uppercase tracking-[0.08em] text-zinc-800">
                100% secure payment
              </p>
              <div className="mt-3 grid w-[25.5rem] max-w-full grid-cols-5 gap-1.5">
                {PAYMENT_METHOD_LOGOS.map((logo) => (
                  <div
                    key={logo.src}
                    className="flex h-[1.95rem] items-center justify-center rounded-[4px] border border-zinc-300/90 bg-white px-1"
                  >
                    <img
                      src={logo.src}
                      alt={logo.alt}
                      loading="lazy"
                      decoding="async"
                      className="h-[1.25rem] w-full object-contain"
                    />
                  </div>
                ))}
              </div>
            </div>
          </motion.section>

          {/* Quick Links */}
          <motion.section variants={footerItemVariants} className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-[0.12em] text-zinc-800">Quick Links</h3>
            <div className="grid gap-1">
              {QUICK_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className="group flex items-center gap-1.5 text-xs text-zinc-800 transition-all hover:text-brand-700"
                >
                  <ChevronRight className="h-3 w-3 transition-transform text-zinc-500 group-hover:translate-x-0.5 group-hover:text-brand-500" />
                  {link.label}
                </NavLink>
              ))}
            </div>
          </motion.section>

          {/* Categories */}
          <motion.section variants={footerItemVariants} className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-[0.12em] text-zinc-800">Shop By Category</h3>
            {categoryLinks.length === 0 ? (
              <p className="text-xs text-zinc-700">
                Categories update automatically as you add products.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {categoryLinks.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    className="text-xs text-zinc-800 transition-all hover:text-brand-700"
                  >
                    {link.label}
                  </NavLink>
                ))}
              </div>
            )}
          </motion.section>

          {/* Contact */}
          <motion.section variants={footerItemVariants} className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-[0.12em] text-zinc-800">Get In Touch</h3>
            <div className="space-y-2.5 text-xs">
              <a href="tel:+919000000000" className="group flex items-start gap-2.5 text-zinc-800 transition-all hover:text-brand-700">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-500 transition-all" />
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-600">Phone</span>
                  <span className="group-hover:text-brand-700">+91 90000 00000</span>
                </div>
              </a>
              <a href="mailto:hello@vaagay.in" className="group flex items-start gap-2.5 text-zinc-800 transition-all hover:text-brand-700">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-500 transition-all" />
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-600">Email</span>
                  <span className="group-hover:text-brand-700">hello@vaagay.in</span>
                </div>
              </a>
              <div className="group flex items-start gap-2.5 text-zinc-800">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-600">Address</span>
                  <span>Tamil Nadu, India</span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-zinc-800 ring-1 ring-inset ring-brand-200">
                FSSAI Certified
              </span>
              <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-zinc-800 ring-1 ring-inset ring-green-200">
                100% Organic
              </span>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-zinc-800 ring-1 ring-inset ring-amber-200">
                Pan India Delivery
              </span>
            </div>
          </motion.section>
        </motion.div>

        {/* Divider */}
        <div className="divider-gold my-8" />

        {/* Bottom Bar */}
        <div className="flex flex-col items-center justify-between gap-3 pb-4 text-center text-[11px] text-cream-700 sm:flex-row sm:text-left lg:gap-4">
          <p className="text-cream-700">
            &copy; {new Date().getFullYear()} Vaagay the farm fresh. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            {POLICY_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className="text-cream-700 transition-colors hover:text-white"
              >
                {link.label}
              </NavLink>
            ))}
          </div>
          <p className="text-cream-700">
            Founded 2025 | Stores in Erode, Salem, Coimbatore, Chennai, Nagercoil
          </p>
        </div>
      </div>
    </footer>
  )
}
