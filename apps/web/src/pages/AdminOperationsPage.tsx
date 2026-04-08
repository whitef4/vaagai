import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'

import { adminGet, adminPatch, adminPost, adminPut } from '../lib/admin-api'
import { formatRupees } from '../lib/api'

type Analytics = {
  aovPaise: number
  revenuePaise: number
  failedPayments: number
  cancellationRate: number
  repeatCustomers: number
  topProducts: Array<{ productName: string; quantity: number; revenuePaise: number }>
  topCustomers: Array<{
    userId: string | null
    customerName: string
    customerEmail: string
    avatarUrl: string | null
    orderCount: number
    totalSpendPaise: number
    lastOrderAt: string
  }>
  dailyRevenue: Array<{ date: string; revenuePaise: number }>
}

type ReturnRequest = {
  id: string
  reason: string
  status: string
  refundStatus: string
  order: {
    orderNumber: string
    customerName: string
    totalPaise: number
  }
}

type AlertItem = {
  id: string
  source: string
  level: string
  message: string
  resolvedAt: string | null
  createdAt: string
}

type DeliveryPincode = {
  pincode: string
  city?: string | null
  district?: string | null
  state?: string | null
}

type OperationsProduct = {
  id: string
  name: string
  category: string | null
  imageUrl: string | null
  stockStatus: string
  stockQuantity: number
}

const normalizeToken = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '')

const createOpsPlaceholder = (seed: string, label: string) => {
  const safeLabel = label.replace(/[<>&'"]/g, '').slice(0, 28) || 'Vaagay Product'
  const safeSeed = seed.replace(/[^a-z0-9-]/gi, '') || 'ops'
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 480 520'>
    <defs>
      <linearGradient id='bg-${safeSeed}' x1='0' y1='0' x2='1' y2='1'>
        <stop offset='0%' stop-color='#d9efe2'/>
        <stop offset='100%' stop-color='#9dc9b3'/>
      </linearGradient>
    </defs>
    <rect width='480' height='520' fill='url(#bg-${safeSeed})'/>
    <circle cx='390' cy='92' r='88' fill='rgba(255,255,255,0.35)'/>
    <circle cx='90' cy='420' r='110' fill='rgba(17,87,58,0.2)'/>
    <rect x='150' y='124' width='178' height='262' rx='34' fill='rgba(255,255,255,0.92)' stroke='rgba(20,84,58,0.2)'/>
    <rect x='205' y='104' width='66' height='24' rx='10' fill='rgba(20,84,58,0.7)'/>
    <text x='240' y='435' text-anchor='middle' fill='#174f39' font-family='Manrope,Segoe UI,sans-serif' font-size='34' font-weight='700'>${safeLabel}</text>
  </svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

const createAvatarFallback = (seed: string, name: string) => {
  const safeSeed = seed.replace(/[^a-z0-9-]/gi, '') || 'customer'
  const initials = name
    .split(' ')
    .map((part) => part.trim().charAt(0).toUpperCase())
    .filter(Boolean)
    .slice(0, 2)
    .join('')
  const text = initials || 'VA'
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 160'>
    <defs>
      <linearGradient id='g-${safeSeed}' x1='0' y1='0' x2='1' y2='1'>
        <stop offset='0%' stop-color='#66b18e'/>
        <stop offset='100%' stop-color='#2b7a58'/>
      </linearGradient>
    </defs>
    <rect width='160' height='160' fill='url(#g-${safeSeed})'/>
    <circle cx='80' cy='80' r='64' fill='rgba(255,255,255,0.18)'/>
    <text x='80' y='96' text-anchor='middle' fill='#f7fff9' font-family='Manrope,Segoe UI,sans-serif' font-size='54' font-weight='700'>${text}</text>
  </svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

const fadeInUp = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.18 },
  transition: { duration: 0.4, ease: 'easeOut' as const },
}

export const AdminOperationsPage = () => {
  const token = localStorage.getItem('vaagay_admin_token')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [returns, setReturns] = useState<ReturnRequest[]>([])
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const [products, setProducts] = useState<OperationsProduct[]>([])
  const [deliveryPincodes, setDeliveryPincodes] = useState<DeliveryPincode[]>([])
  const [newPincode, setNewPincode] = useState('')
  const [pincodeFilter, setPincodeFilter] = useState('')
  const [savingPincodes, setSavingPincodes] = useState(false)

  const unresolvedAlertCount = useMemo(
    () => alerts.filter((alert) => !alert.resolvedAt).length,
    [alerts],
  )

  const activeReturnCount = useMemo(
    () =>
      returns.filter(
        (request) => request.status !== 'COMPLETED' && request.refundStatus !== 'REFUNDED',
      ).length,
    [returns],
  )

  const topProductInsights = useMemo(() => {
    if (!analytics) return []
    const normalizedProducts = products.map((product) => ({
      product,
      token: normalizeToken(product.name),
    }))

    return analytics.topProducts.slice(0, 8).map((item, index) => {
      const topToken = normalizeToken(item.productName)
      const directMatch = normalizedProducts.find((entry) => entry.token === topToken)?.product
      const fuzzyMatch =
        directMatch ??
        normalizedProducts.find(
          (entry) => entry.token.includes(topToken) || topToken.includes(entry.token),
        )?.product
      const matchedProduct = fuzzyMatch ?? null
      return {
        ...item,
        imageUrl:
          matchedProduct?.imageUrl ??
          createOpsPlaceholder(`top-${index}`, item.productName),
        category: matchedProduct?.category ?? 'Best Seller',
        stockQuantity: matchedProduct?.stockQuantity ?? null,
      }
    })
  }, [analytics, products])

  const overviewMetrics = useMemo(
    () => [
      { label: 'Revenue 30d', value: analytics ? formatRupees(analytics.revenuePaise) : '--' },
      { label: 'AOV', value: analytics ? formatRupees(analytics.aovPaise) : '--' },
      { label: 'Open Returns', value: String(activeReturnCount) },
      { label: 'Unresolved Alerts', value: String(unresolvedAlertCount) },
      { label: 'Serviceable Pincodes', value: deliveryPincodes.length.toLocaleString('en-IN') },
    ],
    [activeReturnCount, analytics, deliveryPincodes.length, unresolvedAlertCount],
  )

  const analyticsHighlights = useMemo(() => {
    if (!analytics) return []
    return [
      {
        label: 'Revenue (30d)',
        value: formatRupees(analytics.revenuePaise),
        caption: `${analytics.repeatCustomers} repeat customers`,
      },
      {
        label: 'Average Order Value',
        value: formatRupees(analytics.aovPaise),
        caption: `${analytics.failedPayments} failed payments`,
      },
      {
        label: 'Cancellation Rate',
        value: `${analytics.cancellationRate}%`,
        caption: `${analytics.topProducts.length} top products driving sales`,
      },
      {
        label: 'Serviceability Reach',
        value: `${deliveryPincodes.length.toLocaleString('en-IN')} PINs`,
        caption: 'Configured delivery zones',
      },
    ]
  }, [analytics, deliveryPincodes.length])

  const bestCustomers = useMemo(() => (analytics?.topCustomers ?? []).slice(0, 8), [analytics])
  const topSeller = topProductInsights[0] ?? null
  const topCustomer = bestCustomers[0] ?? null

  const filteredDeliveryPincodes = useMemo(() => {
    const normalizedFilter = pincodeFilter.trim().toLowerCase()
    if (!normalizedFilter) {
      return deliveryPincodes
    }

    return deliveryPincodes.filter((entry) =>
      [entry.pincode, entry.city, entry.district, entry.state]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedFilter),
    )
  }, [deliveryPincodes, pincodeFilter])

  const formatPincodeLocation = (entry: DeliveryPincode) =>
    [entry.city, entry.district, entry.state].filter(Boolean).join(', ') || 'Location not set'

  const loadAll = useCallback(async () => {
    setLoading(true)
    setMessage('')
    try {
      const [analyticsData, returnsData, alertsData, deliveryConfigData, productsData] = await Promise.all([
        adminGet<{ analytics: Analytics }>('/api/admin/analytics'),
        adminGet<{ requests: ReturnRequest[] }>('/api/admin/orders/returns'),
        adminGet<{ alerts: AlertItem[] }>('/api/admin/alerts?limit=100'),
        adminGet<{ pincodes: DeliveryPincode[] }>('/api/admin/orders/delivery/config'),
        adminGet<{ products: OperationsProduct[] }>('/api/admin/products'),
      ])
      setAnalytics(analyticsData.analytics)
      setReturns(returnsData.requests)
      setAlerts(alertsData.alerts)
      setDeliveryPincodes(deliveryConfigData.pincodes)
      setProducts(productsData.products)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not load operations data.')
    } finally {
      setLoading(false)
    }
  }, [])

  const addPincodeToDraft = () => {
    const normalized = newPincode.trim()
    if (!/^\d{6}$/.test(normalized)) {
      setMessage('Please enter a valid 6-digit pincode.')
      return
    }
    if (deliveryPincodes.some((item) => item.pincode === normalized)) {
      setMessage('This pincode is already in the list.')
      return
    }
    setDeliveryPincodes((current) =>
      [...current, { pincode: normalized, state: 'Tamil Nadu' }].sort((a, b) =>
        a.pincode.localeCompare(b.pincode),
      ),
    )
    setNewPincode('')
    setMessage('')
  }

  const removePincodeFromDraft = (pincode: string) => {
    setDeliveryPincodes((current) => current.filter((entry) => entry.pincode !== pincode))
  }

  const savePincodeConfig = async () => {
    setSavingPincodes(true)
    setMessage('')
    try {
      const payload = {
        pincodes: deliveryPincodes.map((entry) => ({
          pincode: entry.pincode,
          city: entry.city?.trim() || undefined,
          district: entry.district?.trim() || undefined,
          state: entry.state?.trim() || undefined,
        })),
      }
      const response = await adminPut<{ pincodes: DeliveryPincode[] }>(
        '/api/admin/orders/delivery/pincodes',
        payload,
      )
      setDeliveryPincodes(response.pincodes)
      setMessage('Serviceable pincodes updated successfully.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save pincode configuration.')
    } finally {
      setSavingPincodes(false)
    }
  }

  useEffect(() => {
    if (!token) return
    void loadAll()
  }, [loadAll, token])

  if (!token) {
    return <Navigate to="/admin/login" replace />
  }

  return (
    <section className="stack admin-ops-page">
      <motion.section className="card admin-ops-hero" {...fadeInUp}>
        <div className="admin-ops-hero__copy">
          <p className="admin-ops-hero__eyebrow">Live Commerce Command Center</p>
          <h1 className="page-title">Admin Operations</h1>
          <p className="admin-ops-hero__lead">
            Monitor sales health, manage delivery zones, and resolve returns and alerts quickly.
          </p>
          <div className="admin-ops-metric-grid">
            {overviewMetrics.map((metric) => (
              <article key={metric.label} className="admin-ops-metric-card">
                <p className="admin-ops-metric-card__label">{metric.label}</p>
                <p className="admin-ops-metric-card__value">{metric.value}</p>
              </article>
            ))}
          </div>
        </div>
        <div className="admin-ops-hero__summary">
          <article className="admin-ops-hero__summary-card">
            <p className="admin-ops-hero__summary-label">Top Seller</p>
            {topSeller ? (
              <>
                <strong>{topSeller.productName}</strong>
                <span>
                  {topSeller.quantity} sold • {formatRupees(topSeller.revenuePaise)}
                </span>
              </>
            ) : (
              <span>No sales data yet.</span>
            )}
          </article>
          <article className="admin-ops-hero__summary-card">
            <p className="admin-ops-hero__summary-label">Top Customer</p>
            {topCustomer ? (
              <div className="admin-ops-hero__customer">
                <img
                  src={
                    topCustomer.avatarUrl ??
                    createAvatarFallback(`hero-customer-${topCustomer.customerEmail}`, topCustomer.customerName)
                  }
                  alt={`${topCustomer.customerName} profile`}
                  loading="lazy"
                  decoding="async"
                />
                <div>
                  <strong>{topCustomer.customerName}</strong>
                  <span>
                    {topCustomer.orderCount} orders • {formatRupees(topCustomer.totalSpendPaise)}
                  </span>
                </div>
              </div>
            ) : (
              <span>No customer data yet.</span>
            )}
          </article>
          <div className="admin-ops-hero__summary-note">
            Best sellers and best customers are shown below as separate sections.
          </div>
        </div>
      </motion.section>

      {message && (
        <motion.div className="card admin-ops-flash" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          {message}
        </motion.div>
      )}
      {loading && (
        <motion.div className="card admin-ops-flash" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          Loading operations...
        </motion.div>
      )}

      {analytics && (
        <motion.div className="card stack admin-ops-section admin-ops-analytics" {...fadeInUp}>
          <div className="admin-ops-section-head">
            <h3>Business Analytics</h3>
            <p className="admin-pill">Live performance view</p>
          </div>
          <div className="admin-ops-kpi-grid">
            {analyticsHighlights.map((item, index) => (
              <motion.article
                key={item.label}
                className="admin-ops-kpi-card"
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.26, delay: index * 0.04 }}
              >
                <p>{item.label}</p>
                <strong className="admin-ops-kpi-card__value">{item.value}</strong>
                <span className="admin-ops-kpi-card__caption">{item.caption}</span>
              </motion.article>
            ))}
          </div>
        </motion.div>
      )}

      <motion.div className="card stack admin-ops-section" {...fadeInUp}>
        <div className="admin-ops-section-head">
          <h3>Best Sellers</h3>
          <p className="admin-pill">{topProductInsights.length} top products</p>
        </div>
        {topProductInsights.length === 0 && <p>No best-seller data yet.</p>}
        {topProductInsights.length > 0 && (
          <div className="admin-ops-top-products">
            {topProductInsights.map((item, index) => (
              <motion.article
                key={`${item.productName}-${index}`}
                className="admin-ops-top-product"
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{ y: -2 }}
                viewport={{ once: true, amount: 0.24 }}
                transition={{ duration: 0.28, delay: index * 0.04 }}
                style={{ animationDelay: `${index * 70}ms` }}
              >
                <div className="admin-ops-top-product__media">
                  <img src={item.imageUrl} alt={item.productName} loading="lazy" decoding="async" />
                </div>
                <div className="admin-ops-top-product__info">
                  <strong>{item.productName}</strong>
                  <p className="admin-ops-top-product__meta">
                    {item.quantity} sold • {formatRupees(item.revenuePaise)}
                  </p>
                  <p className="admin-ops-top-product__meta">
                    {item.category}
                    {item.stockQuantity != null ? ` • Stock ${item.stockQuantity}` : ''}
                  </p>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </motion.div>

      <motion.div className="card stack admin-ops-section" {...fadeInUp}>
        <div className="admin-ops-section-head">
          <h3>Best Customers</h3>
          <p className="admin-pill">{bestCustomers.length} high-value customers</p>
        </div>
        {bestCustomers.length === 0 && <p>No best-customer data yet.</p>}
        {bestCustomers.length > 0 && (
          <div className="admin-ops-customer-grid">
            {bestCustomers.map((customer, index) => (
              <motion.article
                key={`${customer.customerEmail}-${index}`}
                className="admin-ops-customer-card"
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{ y: -2 }}
                viewport={{ once: true, amount: 0.26 }}
                transition={{ duration: 0.26, delay: index * 0.03 }}
              >
                <img
                  className="admin-ops-customer-avatar"
                  src={
                    customer.avatarUrl ??
                    createAvatarFallback(`customer-${customer.customerEmail}`, customer.customerName)
                  }
                  alt={`${customer.customerName} profile`}
                  loading="lazy"
                  decoding="async"
                />
                <div className="admin-ops-customer-info">
                  <strong>{customer.customerName}</strong>
                  <p>{customer.customerEmail}</p>
                  <p>
                    {customer.orderCount} orders • {formatRupees(customer.totalSpendPaise)}
                  </p>
                  <p>Last order: {new Date(customer.lastOrderAt).toLocaleDateString('en-IN')}</p>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </motion.div>

      <motion.div className="card stack admin-ops-section admin-ops-pincode" {...fadeInUp}>
        <div className="admin-ops-section-head">
          <h3>Delivery Pincodes</h3>
          <p className="admin-pill">{deliveryPincodes.length.toLocaleString('en-IN')} serviceable zones</p>
        </div>
        <p>Only these pincodes can place orders.</p>
        <div className="admin-inline-actions admin-ops-pincode-actions">
          <input
            type="text"
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            value={newPincode}
            onChange={(event) =>
              setNewPincode(event.target.value.replace(/\D/g, '').slice(0, 6))
            }
            placeholder="Enter 6-digit pincode"
            aria-label="Add serviceable pincode"
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                addPincodeToDraft()
              }
            }}
          />
          <button className="button" type="button" onClick={addPincodeToDraft}>
            Add Pincode
          </button>
          <button
            className="button brand"
            type="button"
            onClick={() => void savePincodeConfig()}
            disabled={savingPincodes}
          >
            {savingPincodes ? 'Saving...' : 'Save Pincode List'}
          </button>
        </div>
        {deliveryPincodes.length > 0 && (
          <div className="admin-pincode-toolbar">
            <input
              type="text"
              value={pincodeFilter}
              onChange={(event) => setPincodeFilter(event.target.value)}
              placeholder="Filter by pincode, city, district or state"
              aria-label="Filter serviceable pincode list"
            />
            <p className="admin-pincode-summary">
              Showing {filteredDeliveryPincodes.length} of {deliveryPincodes.length} pincodes
            </p>
          </div>
        )}
        {deliveryPincodes.length === 0 && <p>No serviceable pincodes configured.</p>}
        {deliveryPincodes.length > 0 && (
          <div className="admin-pincode-grid-wrap">
            {filteredDeliveryPincodes.length === 0 && (
              <p className="admin-pincode-empty">No pincodes match this filter.</p>
            )}
            <div className="admin-pincode-grid">
              {filteredDeliveryPincodes.map((entry) => (
                <motion.div
                  key={entry.pincode}
                  className="admin-pincode-card"
                  initial={{ opacity: 0, y: 6 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.2 }}
                >
                  <p className="admin-pincode-card__meta">
                    <strong>{entry.pincode}</strong>
                    <span>{formatPincodeLocation(entry)}</span>
                  </p>
                  <button
                    className="button"
                    type="button"
                    onClick={() => removePincodeFromDraft(entry.pincode)}
                  >
                    Remove
                  </button>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      <motion.div className="card stack admin-ops-section" {...fadeInUp}>
        <div className="admin-ops-section-head">
          <h3>Returns Portal</h3>
          <p className="admin-pill">{activeReturnCount} active return workflows</p>
        </div>
        {returns.length === 0 && <p>No return requests.</p>}
        {returns.length > 0 && (
          <div className="admin-ops-return-grid">
            {returns.map((request) => (
              <motion.article
                key={request.id}
                className="admin-ops-return-card"
                initial={{ opacity: 0, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{ y: -2 }}
                viewport={{ once: true, amount: 0.24 }}
                transition={{ duration: 0.24 }}
              >
                <p>
                  <strong>{request.order.orderNumber}</strong> • {request.order.customerName}
                </p>
                <p>{formatRupees(request.order.totalPaise)}</p>
                <p className="admin-ops-return-card__status">
                  Status: {request.status} • Refund: {request.refundStatus}
                </p>
                <p>Reason: {request.reason}</p>
                <div className="admin-inline-actions">
                  <button
                    className="button"
                    type="button"
                    onClick={() => {
                      void adminPatch(`/api/admin/orders/returns/${request.id}`, { status: 'APPROVED' })
                        .then(() => loadAll())
                        .catch((error) =>
                          setMessage(
                            error instanceof Error ? error.message : 'Could not approve return.',
                          ),
                        )
                    }}
                  >
                    Approve
                  </button>
                  <button
                    className="button"
                    type="button"
                    onClick={() => {
                      void adminPatch(`/api/admin/orders/returns/${request.id}`, {
                        status: 'COMPLETED',
                        refundStatus: 'REFUNDED',
                      })
                        .then(() => loadAll())
                        .catch((error) =>
                          setMessage(
                            error instanceof Error ? error.message : 'Could not complete return.',
                          ),
                        )
                    }}
                  >
                    Mark Refunded
                  </button>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </motion.div>

      <motion.div className="card stack admin-ops-section" {...fadeInUp}>
        <div className="admin-ops-section-head">
          <h3>Observability Alerts</h3>
          <p className="admin-pill">{unresolvedAlertCount} unresolved alerts</p>
        </div>
        {alerts.length === 0 && <p>No alerts.</p>}
        {alerts.length > 0 && (
          <div className="admin-ops-alert-grid">
            {alerts.map((alert) => (
              <motion.article
                key={alert.id}
                className="admin-ops-alert-card"
                initial={{ opacity: 0, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{ y: -2 }}
                viewport={{ once: true, amount: 0.26 }}
                transition={{ duration: 0.24 }}
              >
                <p className="admin-ops-alert-card__meta">
                  <strong>{alert.level}</strong> • {alert.source}
                </p>
                <p>{alert.message}</p>
                <p>{new Date(alert.createdAt).toLocaleString('en-IN')}</p>
                {!alert.resolvedAt && (
                  <button
                    className="button"
                    type="button"
                    onClick={() => {
                      void adminPatch(`/api/admin/alerts/${alert.id}/resolve`, {})
                        .then(() => loadAll())
                        .catch((error) =>
                          setMessage(
                            error instanceof Error ? error.message : 'Could not resolve alert.',
                          ),
                        )
                    }}
                  >
                    Resolve
                  </button>
                )}
              </motion.article>
            ))}
          </div>
        )}
      </motion.div>

      <motion.div className="card stack admin-ops-section admin-ops-marketing" {...fadeInUp}>
        <div className="admin-ops-marketing__copy">
          <h3>Marketing Automation</h3>
          <p>
            Trigger abandoned-cart reminders, back-in-stock notifications, and review nudges in one
            click.
          </p>
        </div>
        <button
          className="button brand admin-ops-marketing__cta"
          type="button"
          onClick={() => {
            void adminPost<{ message: string; summary: Record<string, number> }>(
              '/api/admin/marketing/run',
              {},
            )
              .then((response) => {
                setMessage(
                  `${response.message} Abandoned carts: ${response.summary.abandonedCartReminders}, Back-in-stock: ${response.summary.backInStockNotifications}, Review nudges: ${response.summary.reviewNudges}`,
                )
              })
              .catch((error) =>
                setMessage(
                  error instanceof Error ? error.message : 'Could not run marketing automation.',
                ),
              )
          }}
        >
          Run Automation
        </button>
      </motion.div>
    </section>
  )
}
