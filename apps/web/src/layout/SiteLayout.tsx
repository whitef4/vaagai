import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '../context/useAuth'
import { useCart } from '../context/useCart'
import { fetchProducts, subscribeToNewsletter, type Product } from '../lib/api'
import ShopTitleFluidGlass from './ShopTitleFluidGlass'

const navItems = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/products', label: 'Products' },
  { to: '/offers', label: 'Offers' },
  { to: '/my-orders', label: 'My Orders' },
  { to: '/wishlist', label: 'Wishlist' },
  { to: '/contact', label: 'Contact' },
  { to: '/privacy-policy', label: 'Privacy' },
  { to: '/terms-and-conditions', label: 'Terms' },
]

const certificateItems = [
  'ISO 9001:2015',
  'ISO 22000:2018',
  'FSSAI',
  'FDA',
  'GMP Certified',
  'HACCP',
  'IAF',
]

export const SiteLayout = () => {
  const { itemCount } = useCart()
  const { isAuthenticated, clearSession } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [searchSuggestionsOpen, setSearchSuggestionsOpen] = useState(false)
  const [productsForSearch, setProductsForSearch] = useState<Product[]>([])
  const [searchLoaded, setSearchLoaded] = useState(false)
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [newsletterLoading, setNewsletterLoading] = useState(false)
  const [newsletterMessage, setNewsletterMessage] = useState<string | null>(null)
  const [newsletterError, setNewsletterError] = useState<string | null>(null)
  const searchWrapRef = useRef<HTMLDivElement | null>(null)
  const showCertificates = location.pathname === '/' || location.pathname.startsWith('/products')
  const isHomePage = location.pathname === '/'
  const isProductsPage = location.pathname.startsWith('/products')

  useEffect(() => {
    const storefrontClass = 'vaagay-storefront'
    const brandThemeClass = 'brand-theme'
    document.body.classList.add(storefrontClass, brandThemeClass)
    return () => {
      document.body.classList.remove(storefrontClass, brandThemeClass)
    }
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }

    const selector = [
      '.site-shell > section',
      '.site-shell > .stack > section',
      '.site-shell .page-title',
      '.site-shell .card',
      '.site-shell .feature-strip__item',
      '.site-shell .home-product-card',
      '.site-shell .ingredient-showcase__card',
      '.site-shell .customer-feedback__card',
      '.site-shell .fresh-promo__media',
      '.site-shell .fresh-promo__content',
      '.site-shell .products-grid .product-card',
      '.site-shell .products-categories-strip',
    ].join(',')

    const seenNodes = new WeakSet<HTMLElement>()
    let revealIndex = 0
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const target = entry.target as HTMLElement
          if (!entry.isIntersecting) continue
          target.classList.add('motion-reveal--visible')
          observer.unobserve(target)
        }
      },
      { threshold: 0.16, rootMargin: '0px 0px -10% 0px' },
    )

    const attachRevealTargets = () => {
      const nodes = document.querySelectorAll<HTMLElement>(selector)
      for (const node of nodes) {
        if (seenNodes.has(node)) continue
        seenNodes.add(node)
        node.classList.add('motion-reveal')
        const delay = Math.min((revealIndex % 9) * 55, 440)
        node.style.setProperty('--motion-delay', `${delay}ms`)
        revealIndex += 1
        observer.observe(node)
      }
    }

    attachRevealTargets()
    const pollTimer = window.setInterval(attachRevealTargets, 360)
    const stopTimer = window.setTimeout(() => window.clearInterval(pollTimer), 3200)

    return () => {
      window.clearInterval(pollTimer)
      window.clearTimeout(stopTimer)
      observer.disconnect()
    }
  }, [location.pathname])

  useEffect(() => {
    setMobileNavOpen(false)
    setSearchOpen(false)
    setAccountMenuOpen(false)
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    if (!searchOpen || searchLoaded) return
    const run = async () => {
      try {
        const products = await fetchProducts()
        setProductsForSearch(products)
      } catch {
        // Ignore suggestion loading failure.
      } finally {
        setSearchLoaded(true)
      }
    }
    void run()
  }, [searchLoaded, searchOpen])

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!searchWrapRef.current) return
      if (!searchWrapRef.current.contains(event.target as Node)) {
        setSearchSuggestionsOpen(false)
      }
    }
    window.addEventListener('mousedown', onPointerDown)
    return () => window.removeEventListener('mousedown', onPointerDown)
  }, [])

  const searchSuggestions = useMemo(() => {
    const keyword = searchText.trim().toLowerCase()
    const terms = new Set<string>()
    for (const product of productsForSearch) {
      terms.add(product.name)
      if (product.shortDescription) terms.add(product.shortDescription)
      for (const variant of product.variants) terms.add(variant.label)
    }
    const all = Array.from(terms).filter((value) => value.trim().length > 0)
    if (!keyword) return all.slice(0, 8)

    const prefixMatches = all.filter((value) => value.toLowerCase().startsWith(keyword))
    const partialMatches = all.filter(
      (value) => !value.toLowerCase().startsWith(keyword) && value.toLowerCase().includes(keyword),
    )
    return [...prefixMatches, ...partialMatches].slice(0, 8)
  }, [productsForSearch, searchText])

  const submitSearch = () => {
    const query = searchText.trim()
    if (!query) {
      navigate('/products')
      return
    }
    navigate(`/products?q=${encodeURIComponent(query)}`)
  }

  const submitNewsletter = async () => {
    const email = newsletterEmail.trim()
    if (!email) {
      setNewsletterError('Please enter your email.')
      setNewsletterMessage(null)
      return
    }

    setNewsletterLoading(true)
    setNewsletterError(null)
    setNewsletterMessage(null)
    try {
      const message = await subscribeToNewsletter(email)
      setNewsletterMessage(message)
      setNewsletterEmail('')
    } catch (error) {
      setNewsletterError(error instanceof Error ? error.message : 'Unable to subscribe right now')
    } finally {
      setNewsletterLoading(false)
    }
  }

  const mobileBottomItems = [
    { to: '/', label: 'Home', end: true, icon: 'home' as const },
    { to: '/products', label: 'All Products', icon: 'products' as const },
    { to: '/offers', label: 'Offers', icon: 'offers' as const },
    { to: '/my-orders', label: 'My Orders', icon: 'orders' as const },
    { to: isAuthenticated ? '/account' : '/login', label: 'Account', icon: 'account' as const },
  ]

  return (
    <>
      <div className="storefront-motion-layer" aria-hidden="true">
        <span className="storefront-motion-layer__orb storefront-motion-layer__orb--one" />
        <span className="storefront-motion-layer__orb storefront-motion-layer__orb--two" />
        <span className="storefront-motion-layer__orb storefront-motion-layer__orb--three" />
        <span className="storefront-motion-layer__grid" />
      </div>
      <div className="site-topbar">
        <p>Cold Pressed Oils | Farm Fresh Dispatch | Tamil Nadu Delivery</p>
      </div>
      <header className="site-header">
        <div className="site-header__inner">
          <NavLink to="/" className="brand" aria-label="Vaagay Naturals">
            <ShopTitleFluidGlass title="Vaagay Naturals" />
          </NavLink>
          <button
            className="nav-toggle"
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
          <nav aria-label="Main navigation" className={`site-nav${mobileNavOpen ? ' open' : ''}`}>
            <ul className="nav-list">
              {navItems.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                    end={item.to === '/'}
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className={`site-header__actions${mobileNavOpen ? ' is-hidden-when-nav-open' : ''}`}>
            <button
              className="header-icon-btn"
              type="button"
              aria-label="Search products"
              onClick={() => setSearchOpen((open) => !open)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="m16 16 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            <div className="header-account">
              <button
                className="header-icon-btn"
                type="button"
                aria-label="User account"
                onClick={() => setAccountMenuOpen((open) => !open)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <circle cx="12" cy="8" r="3.4" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path
                    d="M4.5 19.5c1.9-3.3 4.5-5 7.5-5s5.6 1.7 7.5 5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
              {accountMenuOpen && (
                <div className="header-account__menu">
                  {!isAuthenticated && (
                    <>
                      <NavLink to="/login">Login</NavLink>
                      <NavLink to="/signup">Sign Up</NavLink>
                    </>
                  )}
                  {isAuthenticated && (
                    <>
                      <NavLink to="/account">Account</NavLink>
                      <NavLink to="/wishlist">Wishlist</NavLink>
                      <button
                        type="button"
                        onClick={() => {
                          clearSession()
                          navigate('/login')
                        }}
                      >
                        Logout
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
            <NavLink to="/cart" className="header-icon-btn header-icon-btn--cart" aria-label="Cart">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  d="M3 5h2l2.1 9.1a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.6L20 8H7.2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="10" cy="19" r="1.5" fill="currentColor" />
                <circle cx="17" cy="19" r="1.5" fill="currentColor" />
              </svg>
              {itemCount > 0 && <span className="header-cart-count">{itemCount}</span>}
            </NavLink>
          </div>
        </div>
        {searchOpen && (
          <div className="site-search-bar" ref={searchWrapRef}>
            <input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              onFocus={() => setSearchSuggestionsOpen(true)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  setSearchSuggestionsOpen(false)
                  submitSearch()
                }
              }}
            />
            <button className="button brand" type="button" onClick={submitSearch}>
              Search
            </button>
            {searchSuggestionsOpen && searchSuggestions.length > 0 && (
              <div className="site-search-suggestions">
                {searchSuggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setSearchText(suggestion)
                      setSearchSuggestionsOpen(false)
                      navigate(`/products?q=${encodeURIComponent(suggestion)}`)
                    }}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </header>

      <main
        className={`site-shell${isHomePage ? ' site-shell--home' : ''}${isProductsPage ? ' site-shell--products' : ''}`}
      >
        <Outlet />
      </main>

      {showCertificates && (
        <section className="footer-cert-strip" aria-label="Quality certifications">
          <div className="footer-cert-strip__inner">
            <div className="footer-cert-track">
              <div className="footer-cert-group">
                {certificateItems.map((item) => (
                  <div className="footer-cert-item" key={`cert-a-${item}`}>
                    {item}
                  </div>
                ))}
              </div>
              <div className="footer-cert-group" aria-hidden="true">
                {certificateItems.map((item) => (
                  <div className="footer-cert-item" key={`cert-b-${item}`}>
                    {item}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      <footer className="site-footer">
        <div className="site-footer__inner">
          <div className="site-footer__col site-footer__col--brand">
            <p className="site-footer__logo">Vaagay</p>
            <p>
              <strong>Corporate Office:</strong> Coimbatore, Tamil Nadu
            </p>
            <p>
              <strong>Registered Office:</strong> Erode, Tamil Nadu
            </p>
            <p>
              <strong>Grievance Officer:</strong> support@vaagay.com
            </p>
            <div className="site-footer__newsletter">
              <label htmlFor="newsletter-email">SUBSCRIBE TO OUR NEWSLETTER</label>
              <input
                id="newsletter-email"
                type="email"
                placeholder="Email"
                value={newsletterEmail}
                onChange={(event) => setNewsletterEmail(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    void submitNewsletter()
                  }
                }}
              />
              <button
                className="button site-footer__newsletter-btn"
                type="button"
                onClick={() => void submitNewsletter()}
                disabled={newsletterLoading}
              >
                {newsletterLoading ? 'Subscribing...' : 'Subscribe'}
              </button>
              {newsletterMessage && <p className="site-footer__newsletter-feedback">{newsletterMessage}</p>}
              {newsletterError && (
                <p className="site-footer__newsletter-feedback site-footer__newsletter-feedback--error">
                  {newsletterError}
                </p>
              )}
            </div>
            <p className="site-footer__copy">Copyright © 2026 Vaagay Farm Fresh Pvt. Ltd.</p>
          </div>

          <div className="site-footer__col site-footer__col--menu">
            <h3>SERVICES</h3>
            <a href="/products">Shop</a>
            <a href="/my-orders">Track Your Order</a>
            <a href="/about">Our Story</a>
            <a href="/contact">Contact Us</a>
          </div>

          <div className="site-footer__col site-footer__col--menu">
            <h3>POLICIES</h3>
            <a href="/privacy-policy">Privacy Policy</a>
            <a href="/terms-and-conditions">Terms Of Service</a>
            <a href="/terms-and-conditions">Shipping Policy</a>
            <a href="/terms-and-conditions">Refund Policy</a>
          </div>

          <div className="site-footer__col site-footer__col--help">
            <h3>NEED HELP?</h3>
            <a className="site-footer__contact-btn" href="/contact">
              Contact Us
            </a>
            <div className="site-footer__social">
              <a href="#" aria-label="Facebook">
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path
                    fill="currentColor"
                    d="M14 8h2V5h-2c-2.2 0-4 1.8-4 4v2H8v3h2v5h3v-5h2.2l.8-3H13V9c0-.6.4-1 1-1Z"
                  />
                </svg>
              </a>
              <a href="#" aria-label="Instagram">
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path
                    fill="currentColor"
                    d="M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm0 2a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H7Zm5 3.5A4.5 4.5 0 1 1 7.5 13 4.5 4.5 0 0 1 12 8.5Zm0 2A2.5 2.5 0 1 0 14.5 13 2.5 2.5 0 0 0 12 10.5Zm4.8-3.3a1.1 1.1 0 1 1-1.1 1.1 1.1 1.1 0 0 1 1.1-1.1Z"
                  />
                </svg>
              </a>
              <a href="#" aria-label="Email">
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path
                    fill="currentColor"
                    d="M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v.4L12 13 3 6.4V6Zm0 3 8.4 6.1a1 1 0 0 0 1.2 0L21 9v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z"
                  />
                </svg>
              </a>
              <a href="#" aria-label="X">
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path
                    fill="currentColor"
                    d="M18.9 3H22l-6.8 7.8L23 21h-6.2l-4.9-6.4L6.3 21H3.2l7.3-8.3L1 3h6.4l4.4 5.8L18.9 3Zm-1.1 16h1.7L6.5 4.9H4.7L17.8 19Z"
                  />
                </svg>
              </a>
            </div>
            <p className="site-footer__apps-title">Download App</p>
            <div className="site-footer__apps">
              <span>Google Play</span>
              <span>App Store</span>
            </div>
          </div>
        </div>
      </footer>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {mobileBottomItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `mobile-bottom-nav__item${isActive ? ' active' : ''}`}
          >
            {item.icon === 'home' && (
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  d="M4 10.8 12 4l8 6.8V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-9.2Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            {item.icon === 'products' && (
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <rect x="3.5" y="4" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <rect x="13.5" y="4" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <rect x="3.5" y="13" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <rect x="13.5" y="13" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
              </svg>
            )}
            {item.icon === 'offers' && (
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  d="m20 11.3-7.3-7.3H5v7.7L12.3 19 20 11.3Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <circle cx="8.3" cy="8.3" r="1.3" fill="currentColor" />
                <path d="m9.2 15.2 6-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            )}
            {item.icon === 'orders' && (
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <rect x="4" y="3.5" width="16" height="17" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path d="M8 8.5h8M8 12h8M8 15.5h5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            )}
            {item.icon === 'account' && (
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <circle cx="12" cy="8" r="3.3" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path
                  d="M4.8 19.5c1.8-3.1 4.4-4.7 7.2-4.7s5.4 1.6 7.2 4.7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            )}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <a
        href="https://wa.me/919000000000"
        target="_blank"
        rel="noreferrer"
        className="whatsapp-fab"
        aria-label="Chat on WhatsApp"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path
            fill="currentColor"
            d="M19.05 4.94A9.9 9.9 0 0 0 12.03 2c-5.49 0-9.95 4.45-9.95 9.95 0 1.75.46 3.46 1.33 4.96L2 22l5.22-1.37a9.9 9.9 0 0 0 4.81 1.23h.01c5.49 0 9.95-4.45 9.95-9.95 0-2.66-1.04-5.16-2.94-6.97Zm-7.02 15.24h-.01a8.24 8.24 0 0 1-4.2-1.15l-.3-.18-3.1.81.83-3.02-.19-.31a8.25 8.25 0 1 1 6.97 3.85Zm4.52-6.2c-.25-.12-1.47-.73-1.7-.81-.23-.09-.4-.12-.57.12-.17.25-.65.81-.8.98-.15.17-.3.19-.56.06-.25-.13-1.08-.4-2.06-1.28-.76-.68-1.27-1.52-1.42-1.77-.15-.25-.02-.38.11-.5.11-.11.25-.3.38-.45.13-.15.17-.25.26-.42.09-.17.04-.31-.02-.43-.06-.13-.57-1.38-.79-1.89-.21-.5-.42-.43-.57-.44h-.49c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1s.9 2.44 1.03 2.61c.13.17 1.77 2.7 4.3 3.79.6.26 1.07.41 1.44.53.61.19 1.17.16 1.61.1.49-.07 1.47-.6 1.68-1.17.21-.57.21-1.06.15-1.17-.06-.1-.22-.16-.47-.28Z"
          />
        </svg>
      </a>
    </>
  )
}
