import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

import { AddToCartCelebration } from '../animations/AddToCartCelebration'
import { ApiUnauthorizedError, fetchWishlist } from '../../lib/api'
import { CART_CELEBRATION_EVENT } from '../../lib/cartCelebration'
import { useAuthStore } from '../../store/authStore'
import { useCartStore } from '../../store/cartStore'
import { useCartDrawerStore } from '../../store/cartDrawerStore'
import { useOrderStore } from '../../store/orderStore'
import { useWishlistStore } from '../../store/wishlistStore'
import { mapApiWishlistItemToLocal } from '../../utils/wishlistMapper'
import { CartDrawer } from '../cart/CartDrawer'
import { MobileBottomNav } from './MobileBottomNav'
import { ToastViewport } from '../ui/ToastViewport'
import { AnnouncementBar } from './AnnouncementBar'
import { Footer } from './Footer'
import { GuestLoginPrompt } from './GuestLoginPrompt'
import { Navbar } from './Navbar'

export const Layout = () => {
  const location = useLocation()
  const token = useAuthStore((state) => state.accessToken)
  const userId = useAuthStore((state) => state.user?.id ?? null)
  const logout = useAuthStore((state) => state.logout)
  const clearCart = useCartStore((state) => state.clear)
  const openCartDrawer = useCartDrawerStore((state) => state.open)
  const clearOrders = useOrderStore((state) => state.clearOrders)
  const setWishlistItems = useWishlistStore((state) => state.setItems)
  const previousUserIdRef = useRef<string | null>(userId)
  const [cartCelebrationTrigger, setCartCelebrationTrigger] = useState(0)

  useEffect(() => {
    const previousUserId = previousUserIdRef.current
    const switchedUsers = Boolean(previousUserId && userId && previousUserId !== userId)
    const loggedOut = Boolean(previousUserId && !userId)
    if (switchedUsers || loggedOut) {
      clearCart()
      clearOrders()
      setWishlistItems([])
    }
    previousUserIdRef.current = userId
  }, [clearCart, clearOrders, setWishlistItems, userId])

  useEffect(() => {
    if (!token) {
      clearCart()
      clearOrders()
      setWishlistItems([])
      return
    }
    let active = true
    const run = async () => {
      try {
        const wishlist = await fetchWishlist(token)
        if (!active) return
        setWishlistItems(wishlist.map(mapApiWishlistItemToLocal))
      } catch (error) {
        if (!active) return
        if (error instanceof ApiUnauthorizedError) {
          logout()
        }
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [clearCart, clearOrders, logout, setWishlistItems, token])

  useEffect(() => {
    document.documentElement.classList.remove('dark')
    document.documentElement.removeAttribute('data-theme')
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const handleCartCelebration = () => {
      setCartCelebrationTrigger((current) => current + 1)
      openCartDrawer()
    }

    window.addEventListener(CART_CELEBRATION_EVENT, handleCartCelebration)
    return () => {
      window.removeEventListener(CART_CELEBRATION_EVENT, handleCartCelebration)
    }
  }, [openCartDrawer])

  useLayoutEffect(() => {
    if (typeof window === 'undefined') return

    const resetScrollPosition = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
      document.documentElement.scrollTop = 0
      document.body.scrollTop = 0
      const rootElement = document.getElementById('root')
      if (rootElement) {
        rootElement.scrollTop = 0
      }
    }

    resetScrollPosition()
    const rafId = window.requestAnimationFrame(resetScrollPosition)
    const timerId = window.setTimeout(resetScrollPosition, 60)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.clearTimeout(timerId)
    }
  }, [location.key])

  return (
    <div className="min-h-screen text-zinc-900 bg-cream-100" style={{ backgroundColor: 'var(--color-bg-primary)' }}>
      <AnnouncementBar />
      <Navbar />
      <GuestLoginPrompt />
      <AddToCartCelebration trigger={cartCelebrationTrigger} />
      <CartDrawer />
      <MobileBottomNav />
      <ToastViewport />
      <main className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 2xl:px-10">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
