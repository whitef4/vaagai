import { AnimatePresence, motion } from 'framer-motion'
import { type FormEvent, type ReactNode, useEffect, useMemo, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'

import { fetchProducts } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { useCartStore } from '../../store/cartStore'
import { useCartDrawerStore } from '../../store/cartDrawerStore'
import { useWishlistStore } from '../../store/wishlistStore'
import { formatCurrency } from '../../utils/formatCurrency'
import { slugify } from '../../utils/slugify'
import { throttle } from '../../utils/throttle'

type CategoryMenuItem = {
  id: string
  slug: string
  name: string
  image: string
  productCount: number
}

type NavIcon = 'home' | 'best' | 'special'
type NavBadgeTone = 'red' | 'green'

type NavItem = {
  to: string
  label: string
  icon?: NavIcon
  badge?: {
    label: string
    tone: NavBadgeTone
  }
}

type MobileDrawerTab = 'categories' | 'menu'
type MobileBadgeTone = 'hot' | 'best' | 'offers'

type MobileCategoryRow = {
  id: string
  to: string
  label: string
  icon: ReactNode
  badgeLabel?: string
  badgeTone?: MobileBadgeTone
  trailing?: 'chevron' | 'plus'
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/collections', label: 'All Categories' },
  { to: '/collections/best-selling', label: 'Best Selling', icon: 'best', badge: { label: 'HOT', tone: 'red' } },
  { to: '/collections/vaagy-special', label: 'Vaagy Special', icon: 'special', badge: { label: 'BEST', tone: 'green' } },
  { to: '/collections/special-combo', label: 'Special Combo', badge: { label: 'Offers', tone: 'red' } },
  { to: '/track', label: 'Track Order' },
]

const CATEGORY_PLACEHOLDER_IMAGE =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 240 240'%3E%3Crect width='240' height='240' fill='%230d1d16'/%3E%3Ccircle cx='120' cy='120' r='58' fill='%23184032'/%3E%3C/svg%3E"

const SearchIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-[20px] w-[20px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="10.5" cy="10.5" r="6.6" />
    <path d="M16 16l4.2 4.2" />
  </svg>
)

const SparkIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[20px] w-[20px]" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3.8 14.8c1.9-.4 3.1-1.3 4.1-3" />
    <path d="M5.1 19c1.2-1.3 2.4-2 4.2-2.2" />
    <path d="M13.1 4.2l-2 6.1 3.6.4-2.4 8.8 8-11h-4l2.1-4.3z" fill="#f59e0b" stroke="#f59e0b" />
  </svg>
)

const HeartIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-[20px] w-[20px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M20.8 8.8c0 5.2-8.8 10.4-8.8 10.4S3.2 14 3.2 8.8a5 5 0 019-3 5 5 0 018.6 3z" />
  </svg>
)

const BagIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-[20px] w-[20px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="5" y="8.6" width="14" height="12.5" />
    <path d="M9.2 8.6V7.5a2.8 2.8 0 0 1 5.6 0v1.1" />
  </svg>
)

const AccountIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-[20px] w-[20px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="8" r="3.4" />
    <path d="M4.8 19.5c1.8-3.1 4.4-4.7 7.2-4.7s5.4 1.6 7.2 4.7" />
  </svg>
)

const NavHomeIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-[18px] w-[18px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3.8 10.4L12 4l8.2 6.4" />
    <path d="M6 8.8v10.2h12V8.8" />
    <path d="M10 19v-4.4h4V19" />
  </svg>
)

const NavBestIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-[18px] w-[18px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 4.2c2.1 2.5 3.4 4.7 3.4 6.7A3.4 3.4 0 0 1 12 14.3a3.4 3.4 0 0 1-3.4-3.4c0-1.8 1-3.8 3.4-6.7z" />
    <path d="M8.3 11.9a5.1 5.1 0 1 0 7.4 0" />
  </svg>
)

const NavSpecialIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-[18px] w-[18px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M20.2 8.8c0 4.7-8.2 9.6-8.2 9.6s-8.2-4.9-8.2-9.6a4.7 4.7 0 0 1 8.2-3 4.7 4.7 0 0 1 8.2 3z" />
  </svg>
)

const MenuIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[20px] w-[20px]" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
)

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[20px] w-[20px]" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

const CategoryListIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9">
    <path d="M5 7h14M5 12h14M5 17h10" strokeLinecap="round" />
  </svg>
)

const ChevronRightIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const mobileDrawerVariants = {
  hidden: { x: '-100%' },
  show: { x: 0 },
  exit: { x: '-100%' },
}

const mobileNavListVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.07,
      delayChildren: 0.05,
    },
  },
}

const mobileNavItemVariants = {
  hidden: { opacity: 0, x: -16 },
  show: { opacity: 1, x: 0 },
}

const NAV_BADGE_CLASS_BY_TONE: Record<NavBadgeTone, string> = {
  red: 'bg-[#ef1e26] text-white',
  green: 'bg-brand-500 text-white',
}

const MOBILE_BADGE_CLASS_BY_TONE: Record<MobileBadgeTone, string> = {
  hot: 'bg-[#ff2d7a] text-white',
  best: 'bg-[#1f7a2e] text-white',
  offers: 'bg-[#ef1e26] text-white',
}

const renderDesktopNavIcon = (icon: NavIcon) => {
  switch (icon) {
    case 'home':
      return <NavHomeIcon />
    case 'best':
      return <NavBestIcon />
    case 'special':
      return <NavSpecialIcon />
    default:
      return null
  }
}

export const Navbar = () => {
  const location = useLocation()
  const navigate = useNavigate()

  const cartItems = useCartStore((state) => state.items)
  const openCartDrawer = useCartDrawerStore((state) => state.open)
  const wishlistCount = useWishlistStore((state) => state.itemCount)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated && state.hasValidSession())
  const user = useAuthStore((state) => state.user)

  const [mobileOpen, setMobileOpen] = useState(false)
  const [mobileDrawerTab, setMobileDrawerTab] = useState<MobileDrawerTab>('categories')
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [searchCategory, setSearchCategory] = useState('all')
  const [isScrolled, setIsScrolled] = useState(false)
  const [megaOpen, setMegaOpen] = useState(false)
  const [hoveredPath, setHoveredPath] = useState<string | null>(null)
  const [categoryMenuItems, setCategoryMenuItems] = useState<CategoryMenuItem[]>([])
  const [accountAvatarLoadFailed, setAccountAvatarLoadFailed] = useState(false)

  useEffect(() => {
    const onScroll = throttle(() => {
      setIsScrolled(window.scrollY > 12)
    }, 80)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      onScroll.cancel()
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMegaOpen(false)
      setSearchOpen(false)
      setMobileOpen(false)
      setMobileDrawerTab('categories')
    }, 0)
    return () => window.clearTimeout(timer)
  }, [location.pathname])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMegaOpen(false)
      setSearchOpen(false)
      setMobileOpen(false)
      setMobileDrawerTab('categories')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (!searchOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [searchOpen])

  useEffect(() => {
    let active = true
    const run = async () => {
      try {
        const products = await fetchProducts()
        if (!active) return

        const categoryMap = new Map<string, CategoryMenuItem>()
        for (const product of products) {
          const categoryName = product.category?.trim() || 'Organic Essentials'
          const slug = slugify(categoryName)
          const image = product.imageUrl?.trim() || product.hoverImageUrls[0]?.trim() || CATEGORY_PLACEHOLDER_IMAGE
          const existing = categoryMap.get(slug)
          if (existing) {
            existing.productCount += 1
            if (!existing.image || existing.image === CATEGORY_PLACEHOLDER_IMAGE) {
              existing.image = image
            }
            continue
          }
          categoryMap.set(slug, {
            id: `cat-${slug}`,
            slug,
            name: categoryName,
            image,
            productCount: 1,
          })
        }

        setCategoryMenuItems(
          Array.from(categoryMap.values())
            .sort((a, b) => a.name.localeCompare(b.name, 'en'))
            .slice(0, 12),
        )
      } catch {
        if (!active) return
        setCategoryMenuItems([])
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [])

  const isHome = location.pathname === '/'
  const isTransparent = isHome && !isScrolled && !mobileOpen && !megaOpen
  const accountAvatarUrl = user?.avatarUrl?.trim() ?? ''

  useEffect(() => {
    setAccountAvatarLoadFailed(false)
  }, [accountAvatarUrl])

  const desktopTone = useMemo(
    () => (isTransparent ? 'text-zinc-50' : 'text-zinc-100 hover:text-white'),
    [isTransparent],
  )
  const { cartItemCount, cartTotal } = useMemo(
    () =>
      cartItems.reduce(
        (accumulator, item) => {
          const quantity = Number.isFinite(item.quantity) ? Math.max(0, Math.floor(item.quantity)) : 0
          const unitPrice = Number.isFinite(item.unitPrice) ? Math.max(0, item.unitPrice) : 0
          return {
            cartItemCount: accumulator.cartItemCount + quantity,
            cartTotal: accumulator.cartTotal + quantity * unitPrice,
          }
        },
        { cartItemCount: 0, cartTotal: 0 },
      ),
    [cartItems],
  )
  const quickSearchText = useMemo(() => {
    if (categoryMenuItems.length === 0) return 'Oil, Coconut oil, Groundnut oil'
    return categoryMenuItems.map((category) => category.name).join(', ')
  }, [categoryMenuItems])

  const mobileCategoryRows = useMemo<MobileCategoryRow[]>(() => {
    const featuredRows: MobileCategoryRow[] = [
      {
        id: 'mobile-best-selling',
        to: '/collections/best-selling',
        label: 'Best Selling',
        icon: <NavBestIcon />,
        badgeLabel: 'Hot',
        badgeTone: 'hot',
        trailing: 'chevron',
      },
      {
        id: 'mobile-vaagy-special',
        to: '/collections/vaagy-special',
        label: 'Vaagy Special',
        icon: <HeartIcon />,
        badgeLabel: 'Best',
        badgeTone: 'best',
        trailing: 'chevron',
      },
      {
        id: 'mobile-special-combo',
        to: '/collections/special-combo',
        label: 'Special Combo',
        icon: <SparkIcon />,
        badgeLabel: 'Offers',
        badgeTone: 'offers',
        trailing: 'chevron',
      },
    ]

    const blockedSlugs = new Set(['best-selling', 'vaagy-special', 'special-combo'])
    const dynamicRows: MobileCategoryRow[] = categoryMenuItems
      .filter((item) => !blockedSlugs.has(item.slug))
      .map((item) => {
        const normalized = item.name.toLowerCase()
        const trailing: MobileCategoryRow['trailing'] =
          normalized.includes('grocery') || normalized.includes('snacks') || normalized.includes('sweets')
            ? 'plus'
            : 'chevron'

        return {
          id: `mobile-${item.id}`,
          to: `/collections/${item.slug}`,
          label: item.name,
          icon: <CategoryListIcon />,
          trailing,
        }
      })

    return [...featuredRows, ...dynamicRows]
  }, [categoryMenuItems])

  const handleSearchToggle = () => {
    setSearchOpen((open) => !open)
    setMegaOpen(false)
  }

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextQuery = searchText.trim()
    const categoryQuery = searchCategory === 'all' ? '' : searchCategory.replace(/-/g, ' ')
    const mergedQuery = [nextQuery, categoryQuery].filter(Boolean).join(' ').trim()
    if (mergedQuery) navigate(`/collections?q=${encodeURIComponent(mergedQuery)}`)
    else navigate('/collections')
    setSearchOpen(false)
  }

  const handleOpenCart = () => {
    setMobileOpen(false)
    openCartDrawer()
  }

  return (
    <header
      style={{
        backgroundColor: isTransparent ? 'rgba(11, 29, 21, 0.92)' : 'rgba(5, 15, 11, 0.96)',
        borderColor: 'rgba(255, 255, 255, 0.24)',
        boxShadow: isTransparent ? '0 0 0 rgba(0,0,0,0)' : '0 12px 30px rgba(3, 18, 11, 0.4)',
        transition: 'background-color 0.3s ease-out, box-shadow 0.3s ease-out',
      }}
      className="sticky top-0 z-40 border-b"
    >
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3 lg:gap-4 lg:px-6 xl:gap-5 2xl:max-w-[1680px] 2xl:px-8 min-[2200px]:max-w-[1920px] min-[2200px]:px-10">
        <button
          type="button"
          onClick={() => {
            setMobileDrawerTab('categories')
            setMobileOpen(true)
          }}
          className={`rounded-full p-2 transition ${desktopTone} hover:bg-brand-300/20 xl:hidden`}
          aria-label="Open menu"
        >
          <MenuIcon />
        </button>

        <NavLink
          to="/"
          className="font-heading shrink-0 text-[0.95rem] font-semibold tracking-[0.022em] text-white sm:text-[1.35rem] lg:whitespace-nowrap"
        >
          Vaagay the farm fresh
        </NavLink>

        <nav className="hidden flex-1 items-center justify-center gap-4 text-[0.9rem] font-medium tracking-[0.01em] xl:flex xl:gap-5 2xl:gap-6">
          {NAV_ITEMS.map((item) => {
            if (item.to === '/collections') {
              return (
                <div
                  key={item.to}
                  className="relative"
                  onMouseEnter={() => setMegaOpen(true)}
                  onMouseLeave={() => setMegaOpen(false)}
                >
                  <NavLink
                    to={item.to}
                    onFocus={() => setMegaOpen(true)}
                    onBlur={() => setMegaOpen(false)}
                    onMouseEnter={() => setHoveredPath(item.to)}
                    onMouseLeave={() => setHoveredPath(null)}
                    className={`relative shrink-0 px-1 ${item.badge ? 'pb-2 pt-4' : 'py-2'}`}
                  >
                    {({ isActive }) => (
                      <span
                        className={`relative inline-flex items-center gap-1.5 whitespace-nowrap transition ${isActive ? 'text-white' : desktopTone}`}
                      >
                        {item.icon ? <span className="shrink-0">{renderDesktopNavIcon(item.icon)}</span> : null}
                        <span>{item.label}</span>
                        {item.badge ? (
                          <span
                            className={`pointer-events-none absolute left-1/2 -top-3.5 -translate-x-1/2 rounded-full px-2 py-[2px] text-[10px] font-semibold leading-none ${NAV_BADGE_CLASS_BY_TONE[item.badge.tone]}`}
                          >
                            {item.badge.label}
                          </span>
                        ) : null}
                        <motion.span
                          initial={false}
                          animate={{
                            scaleX: isActive || hoveredPath === item.to || megaOpen ? 1 : 0,
                            opacity: isActive || hoveredPath === item.to || megaOpen ? 1 : 0.7,
                          }}
                          transition={{ duration: 0.22, ease: 'easeOut' }}
                          className="absolute -bottom-1 left-0 h-[2px] w-full origin-left rounded-full bg-white"
                        />
                      </span>
                    )}
                  </NavLink>

                  <AnimatePresence>
                    {megaOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 12, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.98 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className="absolute left-1/2 top-full z-50 mt-3 w-[min(86vw,760px)] -translate-x-1/2 overflow-hidden rounded-3xl border border-brand-300/40 bg-white/95 p-4 shadow-[0_20px_42px_rgba(26,107,58,0.18)] backdrop-blur-xl"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-600">Shop by Category</p>
                          <NavLink
                            to="/collections"
                            onClick={() => setMegaOpen(false)}
                            className="text-xs font-semibold text-zinc-600 hover:text-brand-600"
                          >
                            View all categories
                          </NavLink>
                        </div>

                        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                          {categoryMenuItems.map((category) => (
                            <NavLink
                              key={category.id}
                              to={`/collections/${category.slug}`}
                              onClick={() => setMegaOpen(false)}
                              className="group flex items-center gap-3 rounded-2xl border border-brand-300/25 bg-white/90 p-2 transition hover:-translate-y-0.5 hover:border-brand-500/45 hover:shadow-[0_10px_22px_rgba(26,107,58,0.12)]"
                            >
                              <img
                                src={category.image}
                                alt={category.name}
                                loading="lazy"
                                decoding="async"
                                className="h-11 w-11 rounded-full object-cover ring-1 ring-brand-300/35 transition duration-300 group-hover:scale-105 group-hover:ring-brand-500/55"
                              />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-zinc-900">{category.name}</p>
                                <p className="text-xs text-zinc-500">{category.productCount} products</p>
                              </div>
                            </NavLink>
                          ))}
                          {categoryMenuItems.length === 0 && (
                            <p className="col-span-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-600">
                              Live categories are loading.
                            </p>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            }

            return (
              <NavLink
                key={item.to}
                to={item.to}
                onMouseEnter={() => setHoveredPath(item.to)}
                onMouseLeave={() => setHoveredPath(null)}
                className={`relative shrink-0 px-1 ${item.badge ? 'pb-2 pt-4' : 'py-2'}`}
              >
                {({ isActive }) => (
                  <span
                    className={`relative inline-flex items-center gap-1.5 whitespace-nowrap transition ${isActive ? 'text-white' : desktopTone}`}
                  >
                    {item.icon ? <span className="shrink-0">{renderDesktopNavIcon(item.icon)}</span> : null}
                    <span>{item.label}</span>
                    {item.badge ? (
                      <span
                        className={`pointer-events-none absolute left-1/2 -top-3.5 -translate-x-1/2 rounded-full px-2 py-[2px] text-[10px] font-semibold leading-none ${NAV_BADGE_CLASS_BY_TONE[item.badge.tone]}`}
                      >
                        {item.badge.label}
                      </span>
                    ) : null}
                    <motion.span
                      initial={false}
                      animate={{
                        scaleX: isActive || hoveredPath === item.to ? 1 : 0,
                        opacity: isActive || hoveredPath === item.to ? 1 : 0.7,
                      }}
                      transition={{ duration: 0.22, ease: 'easeOut' }}
                      className="absolute -bottom-1 left-0 h-[2px] w-full origin-left rounded-full bg-white"
                    />
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={handleSearchToggle}
            className={`rounded-sm p-1 transition ${desktopTone} hover:bg-brand-300/20`}
            aria-label="Search products"
          >
            <SearchIcon />
          </button>

          <NavLink
            to="/collections/vaagy-special"
            className={`relative rounded-sm p-1 transition ${desktopTone} hover:bg-brand-300/20`}
            aria-label="Offers"
          >
            <SparkIcon />
            <span className="absolute -right-1.5 -top-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-black px-1 text-[10px] font-bold leading-none text-white">
              0
            </span>
          </NavLink>

          <NavLink
            to="/wishlist"
            className={`relative rounded-sm p-1 transition ${desktopTone} hover:bg-brand-300/20`}
            aria-label="Wishlist"
          >
            <HeartIcon />
          </NavLink>

          <motion.div key={`cart-${cartItemCount}`} initial={{ scale: 1 }} animate={{ scale: [1, 1.14, 1] }} transition={{ duration: 0.42, ease: 'easeOut' }}>
            <button
              type="button"
              onClick={handleOpenCart}
              className={`relative inline-flex items-center rounded-sm p-1 transition hover:bg-brand-300/20 ${desktopTone}`}
              aria-label="Cart"
            >
              <BagIcon />
              <span className="absolute -right-1.5 -top-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-black px-1 text-[10px] font-bold leading-none text-white">
                {cartItemCount > 99 ? '99+' : cartItemCount}
              </span>
            </button>
          </motion.div>

          <NavLink
            to="/account"
            className={`hidden rounded-sm p-1 transition hover:bg-brand-300/20 sm:inline-flex ${desktopTone}`}
            aria-label="Account"
            title="Account"
          >
            {isAuthenticated && accountAvatarUrl && !accountAvatarLoadFailed ? (
              <img
                src={accountAvatarUrl}
                alt={`${user?.name ?? 'User'} profile`}
                className="h-7 w-7 rounded-full border border-white/55 object-cover shadow-[0_2px_8px_rgba(0,0,0,0.2)]"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setAccountAvatarLoadFailed(true)}
              />
            ) : (
              <AccountIcon />
            )}
          </NavLink>
        </div>
      </div>

      <AnimatePresence>
        {searchOpen && (
          <>
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-black/55"
              onClick={() => setSearchOpen(false)}
              aria-label="Close search overlay"
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.26, ease: 'easeOut' }}
              className="fixed right-0 top-0 z-50 flex h-screen w-full max-w-[414px] flex-col border-l border-zinc-300 bg-white shadow-2xl"
              aria-label="Search drawer"
            >
              <div className="flex items-center justify-between border-b border-zinc-300 px-5 py-4">
                <h2 className="text-[22px] font-medium tracking-[0.01em] text-zinc-900">SEARCH OUR SITE</h2>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="rounded-sm p-1 text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
                  aria-label="Close search"
                >
                  <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleSearchSubmit} className="space-y-5 px-5 py-5">
                <div className="relative">
                  <select
                    value={searchCategory}
                    onChange={(event) => setSearchCategory(event.target.value)}
                    className="h-[46px] w-full appearance-none rounded-none border border-zinc-300 bg-white px-4 pr-10 text-[15px] font-normal leading-none text-zinc-900 outline-none focus:border-zinc-400"
                  >
                    <option value="all">All Categories</option>
                    {categoryMenuItems.map((category) => (
                      <option key={category.id} value={category.slug}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500">
                    <svg viewBox="0 0 24 24" className="h-[14px] w-[14px]" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </span>
                </div>

                <div className="relative">
                  <input
                    value={searchText}
                    onChange={(event) => setSearchText(event.target.value)}
                    className="h-[46px] w-full rounded-none border border-zinc-300 bg-white px-4 pr-10 text-[15px] leading-none text-zinc-900 outline-none placeholder:text-zinc-500 focus:border-zinc-400"
                    placeholder="Search"
                  />
                  <button
                    type="submit"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-sm p-1 text-zinc-500 transition hover:text-zinc-800"
                    aria-label="Submit search"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-[17px] w-[17px]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="10.5" cy="10.5" r="6.6" />
                      <path d="M16 16l4.2 4.2" />
                    </svg>
                  </button>
                </div>

                <div className="border-t border-zinc-300 pt-3 text-zinc-900">
                  <p className="text-[17px] font-medium">Quick search:</p>
                  <p className="mt-1 text-[16px] leading-[1.45]">{quickSearchText}</p>
                </div>
              </form>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-zinc-900/58 xl:hidden"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation overlay"
            />

            <motion.aside
              variants={mobileDrawerVariants}
              initial="hidden"
              animate="show"
              exit="exit"
              transition={{ duration: 0.26, ease: 'easeOut' }}
              className="fixed inset-y-0 left-0 z-50 flex w-[min(92vw,390px)] flex-col overflow-hidden bg-white shadow-2xl xl:hidden"
              aria-hidden={!mobileOpen}
            >
              <div className="grid grid-cols-[1fr_1fr_60px] border-b border-zinc-300 bg-zinc-100/80">
                <button
                  type="button"
                  onClick={() => setMobileDrawerTab('categories')}
                  className={`h-16 border-r border-zinc-300 text-sm font-semibold tracking-[0.08em] transition-colors ${
                    mobileDrawerTab === 'categories'
                      ? 'border-b-2 border-b-brand-600 bg-white text-zinc-900'
                      : 'text-zinc-600 hover:bg-zinc-100'
                  }`}
                >
                  CATEGORIES
                </button>
                <button
                  type="button"
                  onClick={() => setMobileDrawerTab('menu')}
                  className={`h-16 border-r border-zinc-300 text-sm font-semibold tracking-[0.08em] transition-colors ${
                    mobileDrawerTab === 'menu'
                      ? 'border-b-2 border-b-brand-600 bg-white text-zinc-900'
                      : 'text-zinc-600 hover:bg-zinc-100'
                  }`}
                >
                  MENU
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false)
                    setMobileDrawerTab('categories')
                  }}
                  className="inline-flex h-16 items-center justify-center text-zinc-700 transition-colors hover:bg-zinc-100"
                  aria-label="Close menu"
                >
                  <CloseIcon />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white">
                <AnimatePresence mode="wait">
                  {mobileDrawerTab === 'categories' ? (
                    <motion.ul
                      key="mobile-categories-tab"
                      variants={mobileNavListVariants}
                      initial="hidden"
                      animate="show"
                      exit="hidden"
                      className="divide-y divide-zinc-200"
                    >
                      {mobileCategoryRows.map((row) => (
                        <motion.li
                          key={row.id}
                          variants={mobileNavItemVariants}
                          transition={{ duration: 0.18, ease: 'easeOut' }}
                        >
                          <NavLink
                            to={row.to}
                            className="flex items-center gap-3 px-5 py-4 text-zinc-900 transition-colors hover:bg-zinc-50"
                            onClick={() => {
                              setMobileOpen(false)
                              setMobileDrawerTab('categories')
                            }}
                          >
                            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center text-zinc-500">
                              {row.icon}
                            </span>
                            <span className="flex-1 text-[1.05rem] font-medium leading-snug">
                              {row.label}
                            </span>
                            {row.badgeLabel && row.badgeTone ? (
                              <span
                                className={`rounded-full px-2 py-[2px] text-[0.68rem] font-bold leading-none ${MOBILE_BADGE_CLASS_BY_TONE[row.badgeTone]}`}
                              >
                                {row.badgeLabel}
                              </span>
                            ) : null}
                            {row.trailing === 'plus' ? (
                              <span className="text-[1.45rem] leading-none text-zinc-500">+</span>
                            ) : (
                              <span className="text-zinc-500">
                                <ChevronRightIcon />
                              </span>
                            )}
                          </NavLink>
                        </motion.li>
                      ))}
                      {mobileCategoryRows.length === 0 && (
                        <li className="px-5 py-4 text-sm text-zinc-500">Categories are loading...</li>
                      )}
                    </motion.ul>
                  ) : (
                    <motion.div
                      key="mobile-menu-tab"
                      variants={mobileNavListVariants}
                      initial="hidden"
                      animate="show"
                      exit="hidden"
                      className="divide-y divide-zinc-200"
                    >
                      <motion.div variants={mobileNavItemVariants} transition={{ duration: 0.18, ease: 'easeOut' }}>
                        <NavLink
                          to="/"
                          className="flex items-center justify-between px-5 py-4 text-[1.05rem] font-medium text-zinc-900 transition-colors hover:bg-zinc-50"
                          onClick={() => setMobileOpen(false)}
                        >
                          <span>Home</span>
                          <span className="text-zinc-500"><ChevronRightIcon /></span>
                        </NavLink>
                      </motion.div>
                      <motion.div variants={mobileNavItemVariants} transition={{ duration: 0.18, ease: 'easeOut' }}>
                        <NavLink
                          to="/collections"
                          className="flex items-center justify-between px-5 py-4 text-[1.05rem] font-medium text-zinc-900 transition-colors hover:bg-zinc-50"
                          onClick={() => setMobileOpen(false)}
                        >
                          <span>Collections</span>
                          <span className="text-zinc-500"><ChevronRightIcon /></span>
                        </NavLink>
                      </motion.div>
                      <motion.div variants={mobileNavItemVariants} transition={{ duration: 0.18, ease: 'easeOut' }}>
                        <button
                          type="button"
                          onClick={handleOpenCart}
                          className="flex w-full items-center justify-between px-5 py-4 text-left text-[1.05rem] font-medium text-zinc-900 transition-colors hover:bg-zinc-50"
                        >
                          <span>Cart ({cartItemCount})</span>
                          <span className="text-sm font-semibold text-zinc-600">{formatCurrency(cartTotal)}</span>
                        </button>
                      </motion.div>
                      <motion.div variants={mobileNavItemVariants} transition={{ duration: 0.18, ease: 'easeOut' }}>
                        <NavLink
                          to="/wishlist"
                          className="flex items-center justify-between px-5 py-4 text-[1.05rem] font-medium text-zinc-900 transition-colors hover:bg-zinc-50"
                          onClick={() => setMobileOpen(false)}
                        >
                          <span>Wishlist ({wishlistCount})</span>
                          <span className="text-zinc-500"><ChevronRightIcon /></span>
                        </NavLink>
                      </motion.div>
                      <motion.div variants={mobileNavItemVariants} transition={{ duration: 0.18, ease: 'easeOut' }}>
                        <NavLink
                          to={isAuthenticated ? '/account' : '/account/login'}
                          className="flex items-center justify-between px-5 py-4 text-[1.05rem] font-medium text-zinc-900 transition-colors hover:bg-zinc-50"
                          onClick={() => setMobileOpen(false)}
                        >
                          <span>{isAuthenticated ? 'My Account' : 'Login / Signup'}</span>
                          <span className="text-zinc-500"><ChevronRightIcon /></span>
                        </NavLink>
                      </motion.div>
                      <motion.div variants={mobileNavItemVariants} transition={{ duration: 0.18, ease: 'easeOut' }}>
                        <NavLink
                          to="/track"
                          className="flex items-center justify-between px-5 py-4 text-[1.05rem] font-medium text-zinc-900 transition-colors hover:bg-zinc-50"
                          onClick={() => setMobileOpen(false)}
                        >
                          <span>Track Order</span>
                          <span className="text-zinc-500"><ChevronRightIcon /></span>
                        </NavLink>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </header>
  )
}
