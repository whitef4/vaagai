import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link, Navigate } from 'react-router-dom'
import { User, CreditCard, MapPin, ShoppingBag, ArrowRight, Gift } from 'lucide-react'

import { ApiUnauthorizedError, fetchCurrentUser, fetchLoyalty, fetchUserOrders, formatRupees } from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { GlassCard, PageShell } from '../components/ui/PageShell'

type AccountOrder = {
  id: string
  orderNumber: string
  status: string
  totalPaise: number
  createdAt: string
  customerName: string
  customerMobile: string
  customerEmail: string
  addressLine1: string
  addressLine2: string | null
  city: string
  district: string
  state: string
  pincode: string
  items?: Array<{
    id: string
    productName: string
    variantLabel: string
    quantity: number
    productImageUrl?: string | null
  }>
}

const inputClassName =
  'w-full rounded-xl border border-brand-300/40 bg-white px-3 py-2 text-sm text-zinc-900 outline-none ring-brand-300/40 focus:ring-2'
const premiumCardClassName =
  'border-cream-800/60 bg-cream-50/95 shadow-[0_18px_38px_-26px_rgba(5,15,11,0.45)] dark:border-cream-800/60 dark:bg-cream-50/95'

const toStatusClassName = (status: string) => {
  if (status === 'DELIVERED' || status === 'PAID') return 'bg-brand-100 text-brand-700'
  if (status === 'SHIPPED' || status === 'PACKED') return 'bg-blue-100 text-blue-700'
  if (status === 'PENDING') return 'bg-amber-100 text-amber-700'
  if (status === 'CANCELLED') return 'bg-red-100 text-red-700'
  return 'bg-zinc-100 text-zinc-700'
}

const toStatusLabel = (status: string) => {
  if (!status) return 'Unknown'
  const normalized = status.trim().toLowerCase()
  return normalized.charAt(0).toUpperCase() + normalized.slice(1)
}

const fallbackOrderImage = 'https://picsum.photos/seed/vaagy-order-item/200/200'

export const AccountPageStep10 = () => {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.accessToken)
  const updateUser = useAuthStore((state) => state.updateUser)
  const logout = useAuthStore((state) => state.logout)

  const [name, setName] = useState(user?.name ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [email, setEmail] = useState(user?.email ?? '')

  const [orders, setOrders] = useState<AccountOrder[]>([])
  const [loyaltyPoints, setLoyaltyPoints] = useState<number>(0)
  const [referralCode, setReferralCode] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [profileMessage, setProfileMessage] = useState<string | null>(null)

  useEffect(() => {
    setName(user?.name ?? '')
    setPhone(user?.phone ?? '')
    setEmail(user?.email ?? '')
  }, [user])

  useEffect(() => {
    if (!token) return
    let active = true
    const run = async () => {
      try {
        setLoading(true)
        setError(null)
        const [me, loyalty, orderHistory] = await Promise.all([
          fetchCurrentUser(token),
          fetchLoyalty(token),
          fetchUserOrders<AccountOrder>(token),
        ])
        if (!active) return
        setName(me.user.name)
        setEmail(me.user.email)
        setPhone(me.user.mobile ?? '')
        updateUser({
          name: me.user.name,
          email: me.user.email,
          phone: me.user.mobile ?? '',
          avatarUrl: me.user.avatarUrl ?? null,
        })
        setLoyaltyPoints(loyalty.loyalty.points)
        setReferralCode(loyalty.loyalty.referralCode)
        setOrders(orderHistory)
      } catch (loadError) {
        if (!active) return
        if (loadError instanceof ApiUnauthorizedError) {
          logout()
          return
        }
        setError(loadError instanceof Error ? loadError.message : 'Unable to load account details.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [logout, token, updateUser])

  const savedAddresses = useMemo(() => {
    const unique = new Map<string, AccountOrder>()
    for (const order of orders) {
      const key = `${order.addressLine1}|${order.city}|${order.state}|${order.pincode}`
      if (!unique.has(key)) unique.set(key, order)
    }
    return Array.from(unique.values()).slice(0, 4)
  }, [orders])

  const sortedOrders = useMemo(
    () =>
      [...orders].sort(
        (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
      ),
    [orders],
  )

  if (!token || !user) {
    return <Navigate to="/account/login" replace />
  }

  const handleProfileSave = () => {
    if (!name.trim()) {
      setProfileMessage('Name is required.')
      return
    }
    updateUser({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
    })
    setProfileMessage('Profile updated locally. Server profile sync will be added in API update flow.')
  }

  return (
    <PageShell>
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900 sm:text-3xl">My Account</h1>
          <p className="mt-1 text-sm text-zinc-500">Manage your profile, orders, and rewards.</p>
        </div>
        <Link to="/track" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-500">
          Track Order <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {error && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </motion.div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Main column */}
        <div className="space-y-6">
          <GlassCard className={premiumCardClassName}>
            <AnimatePresence>
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                <div className="flex items-center gap-2 mb-4">
                  <span className="p-2 rounded-xl bg-brand-50">
                    <User className="w-4 h-4 text-brand-600" />
                  </span>
                  <h3 className="text-base font-semibold text-zinc-900">Profile</h3>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <input
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Full Name"
                      className={inputClassName}
                    />
                  </div>
                  <div>
                    <input
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="Phone Number"
                      className={inputClassName}
                    />
                  </div>
                  <div>
                    <input
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="Email Address"
                      className={inputClassName}
                    />
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleProfileSave}
                    className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500 transition-colors"
                  >
                    Save Profile
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="rounded-xl border border-brand-300/50 px-4 py-2 text-sm font-semibold text-zinc-700 hover:border-brand-600 hover:text-brand-700 transition-colors"
                  >
                    Logout
                  </button>
                </div>
                {profileMessage && <p className="mt-2 text-xs text-zinc-600">{profileMessage}</p>}
              </motion.div>
            </AnimatePresence>
          </GlassCard>

          <GlassCard hover={false} className={premiumCardClassName}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-blue-50">
                  <ShoppingBag className="w-4 h-4 text-blue-600" />
                </span>
                <h3 className="text-base font-semibold text-zinc-900">My Orders</h3>
              </div>
            </div>

            {loading ? (
              <div className="grid gap-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={`order-skeleton-${index}`} className="h-24 animate-pulse rounded-xl bg-brand-300/15" />
                ))}
              </div>
            ) : orders.length === 0 ? (
              <p className="text-sm text-zinc-500">No orders yet. Start shopping!</p>
            ) : (
              <div className="space-y-3">
                {sortedOrders.map((order, i) => (
                  <motion.article
                    key={order.id}
                    whileHover={{ y: -1 }}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05, duration: 0.25 }}
                    className="group rounded-xl border border-zinc-200/50 bg-zinc-50 p-3 sm:p-4 hover:shadow-md hover:border-brand-300/30 transition-all"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[64px_minmax(0,1fr)_auto] sm:items-start">
                      <img
                        src={order.items?.[0]?.productImageUrl || fallbackOrderImage}
                        alt={order.items?.[0]?.productName ?? 'Ordered product'}
                        loading="lazy"
                        decoding="async"
                        className="h-16 w-16 rounded-lg border border-zinc-200 bg-white object-contain p-1 group-hover:scale-105 transition-transform"
                      />

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-zinc-900">
                          {order.items?.[0]?.productName ?? 'Product details unavailable'}
                        </p>
                        {order.items?.[0] && (
                          <p className="mt-0.5 truncate text-xs text-zinc-500">
                            {order.items[0].variantLabel} x {order.items[0].quantity}
                            {(order.items?.length ?? 0) > 1 ? ` | +${(order.items?.length ?? 0) - 1} more item(s)` : ''}
                          </p>
                        )}
                        <p className="mt-1 text-xs font-semibold text-zinc-800">{order.orderNumber}</p>
                        <p className="text-xs text-zinc-500">
                          {new Date(order.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-brand-600">{formatRupees(order.totalPaise)}</p>
                      </div>

                      <div className="sm:text-right">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${toStatusClassName(order.status)}`}>
                          {toStatusLabel(order.status)}
                        </span>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            )}
          </GlassCard>
        </div>

        {/* Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
          <GlassCard hover={false} className={premiumCardClassName}>
            <div className="flex items-center gap-2 mb-3">
              <span className="p-2 rounded-xl bg-gold-50">
                <Gift className="w-4 h-4 text-gold-600" />
              </span>
              <h3 className="text-base font-semibold text-zinc-900">Rewards</h3>
            </div>
            <p className="text-2xl font-semibold text-brand-700">{loyaltyPoints}</p>
            <p className="text-xs text-zinc-600">Loyalty points available</p>
            {referralCode && (
              <p className="mt-3 rounded-lg bg-brand-100/65 px-3 py-2 text-xs font-semibold text-brand-700">
                Referral Code: <span className="font-mono">{referralCode}</span>
              </p>
            )}
          </GlassCard>

          <GlassCard hover={false} className={premiumCardClassName}>
            <div className="flex items-center gap-2 mb-3">
              <span className="p-2 rounded-xl bg-blue-50">
                <MapPin className="w-4 h-4 text-blue-600" />
              </span>
              <h3 className="text-base font-semibold text-zinc-900">Saved Addresses</h3>
            </div>
            {savedAddresses.length === 0 ? (
              <p className="text-sm text-zinc-500">No saved addresses yet.</p>
            ) : (
              <div className="space-y-2">
                {savedAddresses.map((address) => (
                  <div key={address.id} className="rounded-xl border border-zinc-200/50 bg-zinc-50 p-3 text-sm text-zinc-700">
                    <p className="font-semibold text-zinc-900">{address.customerName}</p>
                    <p>
                      {address.addressLine1}
                      {address.addressLine2 ? `, ${address.addressLine2}` : ''}
                    </p>
                    <p>
                      {address.city}, {address.state} - {address.pincode}
                    </p>
                    <p className="text-xs text-zinc-500">{address.customerMobile}</p>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </aside>
      </div>
    </PageShell>
  )
}


