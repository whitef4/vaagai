import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { useCartDrawerStore } from '../store/cartDrawerStore'

type CartRouteState = {
  from?: string
}

export const CartRouteStep10 = () => {
  const location = useLocation()
  const openDrawer = useCartDrawerStore((state) => state.open)
  const state = location.state as CartRouteState | null

  useEffect(() => {
    openDrawer()
  }, [openDrawer])

  return <Navigate to={state?.from ?? '/'} replace />
}
