import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useAuthStore } from '../store/authStore'

export const ProtectedRoute = () => {
  const location = useLocation()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const hasValidSession = useAuthStore((state) => state.hasValidSession)

  if (!isAuthenticated || !hasValidSession()) {
    return <Navigate to="/account/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
