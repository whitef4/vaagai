import { Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { Layout } from '../components/layout/Layout'
import { ProtectedRoute } from './ProtectedRoute'
import { lazyWithRetry } from './lazyWithRetry'

const AdminLayout = lazyWithRetry(() => import('../layout/AdminLayoutEnhanced').then((module) => ({ default: module.AdminLayoutEnhanced })))
const AccountPageStep10 = lazyWithRetry(() => import('../pages/AccountPageStep10').then((module) => ({ default: module.AccountPageStep10 })))
const AboutPageStep11 = lazyWithRetry(() => import('../pages/AboutPageStep11').then((module) => ({ default: module.AboutPageStep11 })))
const AdminDashboardPage = lazyWithRetry(() => import('../pages/AdminDashboardPage').then((module) => ({ default: module.AdminDashboardPage })))
const AdminLoginPage = lazyWithRetry(() => import('../pages/AdminLoginPage').then((module) => ({ default: module.AdminLoginPage })))
const AdminOperationsPage = lazyWithRetry(() => import('../pages/AdminOperationsPage').then((module) => ({ default: module.AdminOperationsPage })))
const CartRouteStep10 = lazyWithRetry(() => import('../pages/CartRouteStep10').then((module) => ({ default: module.CartRouteStep10 })))
const CheckoutPageStep8 = lazyWithRetry(() => import('../pages/CheckoutPageStep8').then((module) => ({ default: module.CheckoutPageStep8 })))
const CollectionsPageStep6 = lazyWithRetry(() => import('../pages/CollectionsPageStep6').then((module) => ({ default: module.CollectionsPageStep6 })))
const ContactPageStep11 = lazyWithRetry(() => import('../pages/ContactPageStep11').then((module) => ({ default: module.ContactPageStep11 })))
const HomePageEnhanced = lazyWithRetry(() => import('../pages/HomePageEnhanced').then((module) => ({ default: module.HomePageEnhanced })))
const LoginPageStep9 = lazyWithRetry(() => import('../pages/LoginPageStep9').then((module) => ({ default: module.LoginPageStep9 })))
const NotFoundPage = lazyWithRetry(() => import('../pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })))
const OrderSuccessPage = lazyWithRetry(() => import('../pages/OrderSuccessPage').then((module) => ({ default: module.OrderSuccessPage })))
const ProductDetailPageStep7 = lazyWithRetry(() => import('../pages/ProductDetailPageStep7').then((module) => ({ default: module.ProductDetailPageStep7 })))
const RegisterPageStep9 = lazyWithRetry(() => import('../pages/RegisterPageStep9').then((module) => ({ default: module.RegisterPageStep9 })))
const ScaffoldPage = lazyWithRetry(() => import('../pages/ScaffoldPage').then((module) => ({ default: module.ScaffoldPage })))
const TrackOrderPageStep10 = lazyWithRetry(() => import('../pages/TrackOrderPageStep10').then((module) => ({ default: module.TrackOrderPageStep10 })))
const WishlistPageStep10 = lazyWithRetry(() => import('../pages/WishlistPageStep10').then((module) => ({ default: module.WishlistPageStep10 })))

const RouteLoadingFallback = () => (
  <div className="mx-auto flex min-h-[48vh] w-full max-w-7xl items-center justify-center px-4 py-12 lg:px-6">
    <div className="flex items-center gap-3 rounded-2xl border border-brand-300/40 bg-white/90 px-5 py-3 text-sm font-medium text-zinc-700 shadow-sm">
      <span
        aria-hidden="true"
        className="inline-flex h-5 w-5 animate-spin rounded-full border-2 border-brand-300 border-t-brand-600"
      />
      Loading page...
    </div>
  </div>
)

export const AppRouter = () => {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePageEnhanced />} />
          <Route path="/collections" element={<CollectionsPageStep6 />} />
          <Route path="/collections/:category" element={<CollectionsPageStep6 />} />
          <Route path="/products/:slug" element={<ProductDetailPageStep7 />} />
          <Route path="/cart" element={<CartRouteStep10 />} />
          <Route path="/order-success" element={<OrderSuccessPage />} />
          <Route path="/track" element={<TrackOrderPageStep10 />} />
          <Route path="/login" element={<Navigate to="/account/login" replace />} />
          <Route path="/signup" element={<Navigate to="/account/register" replace />} />
          <Route path="/my-orders" element={<Navigate to="/account" replace />} />
          <Route path="/about" element={<Navigate to="/pages/about-us" replace />} />
          <Route path="/contact" element={<Navigate to="/pages/contact" replace />} />
          <Route path="/privacy-policy" element={<Navigate to="/pages/privacy-policy" replace />} />
          <Route path="/refund-policy" element={<Navigate to="/pages/refund-policy" replace />} />
          <Route path="/terms" element={<Navigate to="/pages/terms" replace />} />
          <Route path="/terms-and-conditions" element={<Navigate to="/pages/terms" replace />} />
          <Route path="/account/login" element={<LoginPageStep9 />} />
          <Route path="/account/register" element={<RegisterPageStep9 />} />
          <Route path="/pages/about-us" element={<AboutPageStep11 />} />
          <Route path="/pages/contact" element={<ContactPageStep11 />} />
          <Route path="/pages/privacy-policy" element={<ScaffoldPage title="Privacy Policy" />} />
          <Route path="/pages/refund-policy" element={<ScaffoldPage title="Refund Policy" />} />
          <Route path="/pages/terms" element={<ScaffoldPage title="Terms & Conditions" />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/checkout" element={<CheckoutPageStep8 />} />
            <Route path="/account" element={<AccountPageStep10 />} />
            <Route path="/wishlist" element={<WishlistPageStep10 />} />
          </Route>
        </Route>

        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="operations" element={<AdminOperationsPage />} />
        </Route>

        <Route path="/404" element={<NotFoundPage />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Routes>
    </Suspense>
  )
}
