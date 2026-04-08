import { AnimatePresence, motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { useMemo } from 'react'
import { NavLink, useLocation } from 'react-router-dom'

import { useAuthStore } from '../../store/authStore'

type MobileNavItem = {
  id: string
  label: string
  to: string
  icon: ReactNode
  isActive: (pathname: string, mode: string | null) => boolean
}

const HomeIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3.5 10.4L12 3.5l8.5 6.9" />
    <path d="M5.5 9.9v10.2h13V9.9" />
  </svg>
)

const CategoriesIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.6" />
    <rect x="13" y="3.5" width="7.5" height="7.5" rx="1.6" />
    <rect x="3.5" y="13" width="7.5" height="7.5" rx="1.6" />
    <rect x="13" y="13" width="7.5" height="7.5" rx="1.6" />
  </svg>
)

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="11" cy="11" r="6.8" />
    <path d="M20 20l-3.4-3.4" />
  </svg>
)

const HeartIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M20.8 8.8c0 5.2-8.8 10.4-8.8 10.4S3.2 14 3.2 8.8a5 5 0 019-3 5 5 0 018.6 3z" />
  </svg>
)

const AccountIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="8.1" r="3.5" />
    <path d="M4.5 19a7.5 7.5 0 0 1 15 0" />
  </svg>
)

export const MobileBottomNav = () => {
  const location = useLocation()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated && state.hasValidSession())
  const mode = useMemo(() => new URLSearchParams(location.search).get('mode'), [location.search])

  const navItems = useMemo<MobileNavItem[]>(
    () => [
      {
        id: 'home',
        label: 'Home',
        to: '/',
        icon: <HomeIcon />,
        isActive: (pathname) => pathname === '/',
      },
      {
        id: 'categories',
        label: 'Categories',
        to: '/collections',
        icon: <CategoriesIcon />,
        isActive: (pathname, currentMode) =>
          pathname.startsWith('/collections') && currentMode !== 'search',
      },
      {
        id: 'search',
        label: 'Search',
        to: '/collections?mode=search',
        icon: <SearchIcon />,
        isActive: (pathname, currentMode) =>
          pathname.startsWith('/collections') && currentMode === 'search',
      },
      {
        id: 'wishlist',
        label: 'Wishlist',
        to: '/wishlist',
        icon: <HeartIcon />,
        isActive: (pathname) => pathname.startsWith('/wishlist'),
      },
      {
        id: 'account',
        label: 'Account',
        to: isAuthenticated ? '/account' : '/account/login',
        icon: <AccountIcon />,
        isActive: (pathname) => pathname.startsWith('/account'),
      },
    ],
    [isAuthenticated],
  )

  return (
    <nav className="fixed inset-x-0 bottom-0 z-[55] border-t border-brand-300/35 bg-white/95 px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur-xl lg:hidden">
      <ul className="mx-auto grid max-w-[520px] grid-cols-5 gap-0.5">
        {navItems.map((item) => {
          const active = item.isActive(location.pathname, mode)
          return (
            <li key={item.id}>
              <NavLink
                to={item.to}
                className={`relative flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold transition ${
                  active ? 'text-brand-600' : 'text-zinc-500'
                }`}
              >
                <span className="inline-flex h-5 w-5 items-center justify-center">{item.icon}</span>
                <span className="leading-none">{item.label}</span>
                <AnimatePresence>
                  {active && (
                    <motion.span
                      layoutId="mobile-bottom-nav-dot"
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.6 }}
                      transition={{ duration: 0.18, ease: 'easeOut' }}
                      className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-brand-600"
                    />
                  )}
                </AnimatePresence>
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
