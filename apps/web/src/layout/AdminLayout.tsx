import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { ToastViewport } from '../components/ui/ToastViewport'

export const AdminLayout = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const stored = localStorage.getItem('vaagay_admin_theme')
    return stored === 'dark' ? 'dark' : 'light'
  })
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    localStorage.setItem('vaagay_admin_theme', theme)
  }, [theme])

  useEffect(() => {
    const darkBodyClass = 'vaagay-admin-dark'
    const storefrontClass = 'vaagay-storefront'
    document.body.classList.remove(storefrontClass)
    if (theme === 'dark') {
      document.body.classList.add(darkBodyClass)
    } else {
      document.body.classList.remove(darkBodyClass)
    }

    return () => {
      document.body.classList.remove(darkBodyClass)
    }
  }, [theme])

  return (
    <div className={`site-shell admin-shell admin-theme-${theme}`}>
      <ToastViewport />
      <header className="site-header admin-header">
        <div className="site-header__inner admin-header__inner">
          <strong className="brand admin-brand">Vaagay Admin</strong>
          <nav aria-label="Admin navigation">
            <ul className="nav-list admin-nav">
              <li>
                <NavLink
                  to="/admin/dashboard"
                  className={({ isActive }) => `nav-link admin-nav-link${isActive ? ' active' : ''}`}
                >
                  <span aria-hidden="true">{'\u25C6'} </span>
                  Dashboard
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/admin/operations"
                  className={({ isActive }) => `nav-link admin-nav-link${isActive ? ' active' : ''}`}
                >
                  <span aria-hidden="true">{'\u2699'} </span>
                  Operations
                </NavLink>
              </li>
              <li>
                <Link to="/" className="nav-link admin-nav-link">
                  <span aria-hidden="true">{'\u{1F3EA}'} </span>
                  Storefront
                </Link>
              </li>
              <li>
                <button
                  className="button admin-theme-toggle"
                  type="button"
                  onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
                >
                  <span aria-hidden="true">{'\u25D0'} </span>
                  {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
                </button>
              </li>
            </ul>
          </nav>
        </div>
        <div className="admin-mobile-menu">
          <button
            className="admin-mobile-menu__toggle"
            type="button"
            aria-label="Open admin navigation"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((current) => !current)}
          >
            <span />
            <span />
            <span />
          </button>
          {mobileMenuOpen && (
            <nav className="admin-mobile-menu__panel" aria-label="Admin quick navigation">
              <NavLink
                to="/admin/dashboard"
                className={({ isActive }) => `nav-link admin-mobile-menu__link${isActive ? ' active' : ''}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <span aria-hidden="true">{'\u25C6'} </span>
                Dashboard
              </NavLink>
              <NavLink
                to="/admin/operations"
                className={({ isActive }) => `nav-link admin-mobile-menu__link${isActive ? ' active' : ''}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <span aria-hidden="true">{'\u2699'} </span>
                Operations
              </NavLink>
              <Link to="/" className="nav-link admin-mobile-menu__link" onClick={() => setMobileMenuOpen(false)}>
                <span aria-hidden="true">{'\u{1F3EA}'} </span>
                Storefront
              </Link>
              <button
                className="button admin-mobile-menu__theme"
                type="button"
                onClick={() => {
                  setTheme((current) => (current === 'light' ? 'dark' : 'light'))
                  setMobileMenuOpen(false)
                }}
              >
                <span aria-hidden="true">{'\u25D0'} </span>
                {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
              </button>
            </nav>
          )}
        </div>
      </header>
      <main className="section stack admin-main">
        <Outlet />
      </main>
    </div>
  )
}


