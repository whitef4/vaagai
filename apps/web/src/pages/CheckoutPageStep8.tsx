import { zodResolver } from '@hookform/resolvers/zod'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { z } from 'zod'

import { CheckoutStepIndicator } from '../components/checkout/CheckoutStepIndicator'
import { buildStockIssueReport, useLiveStockSnapshot } from '../hooks/useLiveStockSnapshot'
import {
  abandonCheckoutIntent,
  ApiUnauthorizedError,
  createCheckoutIntent,
  fetchDeliveryOptions,
  verifyCheckoutPayment,
} from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { useCartDrawerStore } from '../store/cartDrawerStore'
import { useCartStore } from '../store/cartStore'
import { type PaymentMethod, useOrderStore } from '../store/orderStore'
import { useToastStore } from '../store/toastStore'
import { formatCurrency } from '../utils/formatCurrency'
import {
  type DeliveryOption,
  FREE_DELIVERY_THRESHOLD,
  getDeliveryCharge,
  getEstimatedDeliveryDate,
} from '../utils/checkoutPricing'

const checkoutAddressSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.'),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'),
  email: z.string().trim().email('Enter a valid email address.'),
  address: z.string().trim().min(8, 'Address must be at least 8 characters.'),
  city: z.string().trim().min(2, 'City is required.'),
  state: z.string().trim().min(2, 'State is required.'),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode.'),
})

type CheckoutAddressFormValues = z.infer<typeof checkoutAddressSchema>

const deliveryOptions: {
  value: DeliveryOption
  label: string
  eta: string
  description: string
}[] = [
  {
    value: 'standard',
    label: 'Standard Delivery',
    eta: '3-5 days',
    description: 'Reliable delivery to your doorstep.',
  },
  {
    value: 'express',
    label: 'Express Delivery',
    eta: '1-2 days',
    description: 'Priority packing and faster dispatch.',
  },
]

const paymentOptions: { value: PaymentMethod; label: string; description: string }[] = [
  {
    value: 'upi',
    label: 'UPI',
    description: 'Pay instantly using any UPI app.',
  },
  {
    value: 'netbanking',
    label: 'Net Banking',
    description: 'Secure payment through your bank.',
  },
  {
    value: 'card',
    label: 'Card',
    description: 'Credit or debit card payment.',
  },
]

const inputClassName =
  'w-full rounded-xl border border-brand-300/40 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none ring-brand-300/40 focus:ring-2'
const inputWrapperClass = 'group relative'
const inputUnderlineClass =
  'pointer-events-none absolute inset-x-3 bottom-1 h-0.5 origin-left scale-x-0 rounded-full bg-brand-600 transition-transform duration-200 group-focus-within:scale-x-100'

type CheckoutUiStepKey = 'address' | 'delivery' | 'payment' | 'review'

const CHECKOUT_UI_STEPS: { key: CheckoutUiStepKey; label: string }[] = [
  { key: 'address', label: 'Address' },
  { key: 'delivery', label: 'Delivery' },
  { key: 'payment', label: 'Payment' },
  { key: 'review', label: 'Review' },
]

const loadRazorpayScript = async () => {
  if (window.Razorpay) return true

  return new Promise<boolean>((resolve) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

const toRazorpayMethodConfig = (method: PaymentMethod) => {
  if (method === 'upi') {
    return {
      upi: true,
      card: false,
      netbanking: false,
      wallet: false,
      emi: false,
      paylater: false,
    }
  }

  if (method === 'netbanking') {
    return {
      upi: false,
      card: false,
      netbanking: true,
      wallet: false,
      emi: false,
      paylater: false,
    }
  }

  if (method === 'card') {
    return {
      upi: false,
      card: true,
      netbanking: false,
      wallet: false,
      emi: false,
      paylater: false,
    }
  }

  return {
    upi: true,
    card: true,
    netbanking: true,
    wallet: true,
    emi: true,
    paylater: true,
  }
}

export const CheckoutPageStep8 = () => {
  const navigate = useNavigate()

  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.accessToken)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const hasValidSession = useAuthStore((state) => state.hasValidSession)
  const logout = useAuthStore((state) => state.logout)
  const closeCartDrawer = useCartDrawerStore((state) => state.close)
  const canAccessCheckout = isAuthenticated && hasValidSession() && Boolean(token)

  const items = useCartStore((state) => state.items)
  const clearCart = useCartStore((state) => state.clear)

  const placeOrder = useOrderStore((state) => state.placeOrder)
  const pushToast = useToastStore((state) => state.pushToast)

  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>('standard')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi')
  const [isPlacingOrder, setIsPlacingOrder] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [activeStepIndex, setActiveStepIndex] = useState(0)
  const [stepDirection, setStepDirection] = useState(1)
  const [placeOrderVisualState, setPlaceOrderVisualState] = useState<'idle' | 'loading' | 'success'>('idle')
  const [backendSummary, setBackendSummary] = useState<{
    subtotal: number
    shipping: number
    total: number
  } | null>(null)

  useEffect(() => {
    closeCartDrawer()
  }, [closeCartDrawer])

  const {
    register,
    handleSubmit,
    control,
    trigger,
    formState: { errors },
  } = useForm<CheckoutAddressFormValues>({
    resolver: zodResolver(checkoutAddressSchema),
    defaultValues: {
      name: user?.name ?? '',
      phone: user?.phone ?? '',
      email: user?.email ?? '',
      address: '',
      city: '',
      state: 'Tamil Nadu',
      pincode: '',
    },
  })

  const watchedPincode = useWatch({
    control,
    name: 'pincode',
    defaultValue: '',
  })

  const pincodeFeedback = useMemo(() => {
    const trimmed = watchedPincode.trim()
    if (!trimmed) return null
    if (!/^[1-9]\d{5}$/.test(trimmed)) {
      return { tone: 'error' as const, message: 'Please enter a valid 6-digit Indian pincode.' }
    }
    return {
      tone: 'success' as const,
      message: 'Pincode format looks valid. Serviceability will be checked before placing order.',
    }
  }, [watchedPincode])

  const itemCount = useMemo(
    () =>
      items.reduce((sum, item) => {
        const quantity = Number.isFinite(item.quantity) ? Math.max(0, Math.floor(item.quantity)) : 0
        return sum + quantity
      }, 0),
    [items],
  )
  const subtotal = useMemo(
    () =>
      items.reduce((sum, item) => {
        const quantity = Number.isFinite(item.quantity) ? Math.max(0, Math.floor(item.quantity)) : 0
        const unitPrice = Number.isFinite(item.unitPrice) ? Math.max(0, item.unitPrice) : 0
        return sum + quantity * unitPrice
      }, 0),
    [items],
  )
  const hasCheckoutItems = items.length > 0 && itemCount > 0

  const uiDeliveryCharge = getDeliveryCharge(subtotal, deliveryOption)
  const deliveryCharge = backendSummary?.shipping ?? uiDeliveryCharge
  const effectiveSubtotal = backendSummary?.subtotal ?? subtotal
  const total = backendSummary?.total ?? subtotal + deliveryCharge
  const freeDeliveryUnlocked = subtotal >= FREE_DELIVERY_THRESHOLD
  const amountToFreeDelivery = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal)
  const stockWatchItems = useMemo(
    () =>
      items.map((item) => ({
        key: `${item.productId}::${item.variantWeight}`,
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        name: item.name,
      })),
    [items],
  )
  const { snapshot, stockReport, isSyncing, syncError, lastSyncedAt, refreshStock } = useLiveStockSnapshot(stockWatchItems)
  const checkoutBlockedByStock = stockReport.hasBlockingIssues
  const watchedAddress = useWatch({ control })
  const activeStep = CHECKOUT_UI_STEPS[activeStepIndex]
  const activeStepKey = activeStep.key
  const canGoBack = activeStepIndex > 0
  const nextStep = CHECKOUT_UI_STEPS[activeStepIndex + 1]
  const stepProgress = (activeStepIndex / (CHECKOUT_UI_STEPS.length - 1)) * 100

  const goToStep = (targetIndex: number) => {
    if (targetIndex < 0 || targetIndex > CHECKOUT_UI_STEPS.length - 1 || targetIndex === activeStepIndex) {
      return
    }
    setStepDirection(targetIndex > activeStepIndex ? 1 : -1)
    setActiveStepIndex(targetIndex)
    setSubmitError(null)
  }

  const handleContinue = async () => {
    if (!nextStep) return

    if (activeStepKey === 'address') {
      const validAddress = await trigger(['name', 'phone', 'email', 'address', 'city', 'state', 'pincode'], {
        shouldFocus: true,
      })
      if (!validAddress) {
        setSubmitError('Please complete valid address details before continuing.')
        return
      }
    }

    goToStep(activeStepIndex + 1)
  }

  const onSubmit = handleSubmit(async (values) => {
    if (!hasCheckoutItems) {
      setSubmitError('Your cart is empty. Please add products before checkout.')
      setPlaceOrderVisualState('idle')
      return
    }

    if (!token) {
      setSubmitError('Your session expired. Please login again and retry checkout.')
      setPlaceOrderVisualState('idle')
      logout()
      navigate('/account/login', { replace: true, state: { from: '/checkout' } })
      return
    }

    const missingVariant = items.find((item) => !item.variantId)
    if (missingVariant) {
      setSubmitError('One or more cart items are missing variant mapping. Remove and add the item again.')
      setPlaceOrderVisualState('idle')
      return
    }

    const freshSnapshot = await refreshStock()
    const latestReport = buildStockIssueReport(stockWatchItems, freshSnapshot ?? snapshot)
    if (latestReport.hasBlockingIssues) {
      const firstIssue = latestReport.blockingItems[0]
      const message = firstIssue?.isOutOfStock
        ? `${firstIssue.productName} is out of stock.`
        : `${firstIssue.productName} exceeds available stock. Please update cart.`
      setSubmitError(message)
      pushToast(message, 'error')
      setPlaceOrderVisualState('idle')
      return
    }

    setSubmitError(null)
    setPlaceOrderVisualState('loading')
    setIsPlacingOrder(true)

    let checkoutIntentOrderId: string | null = null
    let paymentFlowCompleted = false
    let abandonInFlight = false
    const abandonPendingIntent = async (reason: string) => {
      if (!checkoutIntentOrderId || paymentFlowCompleted || abandonInFlight) return
      abandonInFlight = true
      try {
        await abandonCheckoutIntent(token, checkoutIntentOrderId, reason)
      } catch {
        abandonInFlight = false
      }
    }

    try {
      const deliveryOptions = await fetchDeliveryOptions(values.pincode)
      if (!deliveryOptions.serviceable) {
        setSubmitError('This pincode is not serviceable at the moment.')
        pushToast('This pincode is not serviceable.', 'error')
        return
      }

      const checkoutIntent = await createCheckoutIntent(token, {
        customerName: values.name,
        customerMobile: values.phone,
        customerEmail: values.email,
        addressLine1: values.address,
        city: values.city,
        district: values.city,
        state: values.state,
        pincode: values.pincode,
        items: items.map((item) => ({
          variantId: item.variantId!,
          quantity: item.quantity,
        })),
      })
      checkoutIntentOrderId = checkoutIntent.orderId

      const now = new Date()
      const estimatedDate = getEstimatedDeliveryDate(deliveryOption, now)
      const resolvedSubtotal = checkoutIntent.subtotalPaise / 100
      const resolvedShipping = checkoutIntent.shippingPaise / 100
      const resolvedTotal = checkoutIntent.amountPaise / 100

      setBackendSummary({
        subtotal: resolvedSubtotal,
        shipping: resolvedShipping,
        total: resolvedTotal,
      })

      const scriptLoaded = await loadRazorpayScript()
      if (!scriptLoaded || !window.Razorpay) {
        await abandonPendingIntent('Razorpay script failed to load.')
        throw new Error('Payment service is unavailable right now. Please try again.')
      }

      const checkoutItems = items.map((item) => ({
        productId: item.productId,
        slug: item.slug,
        name: item.name,
        image: item.image,
        category: item.category,
        variantWeight: item.variantWeight,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        lineTotal: item.unitPrice * item.quantity,
      }))

      const payment = new window.Razorpay({
        key: checkoutIntent.razorpayKeyId,
        amount: checkoutIntent.amountPaise,
        currency: checkoutIntent.currency,
        name: 'Vaagay Farm Fresh',
        description: `Order ${checkoutIntent.orderNumber}`,
        order_id: checkoutIntent.razorpayOrderId,
        prefill: {
          name: values.name,
          email: values.email,
          contact: values.phone,
        },
        notes: {
          orderNumber: checkoutIntent.orderNumber,
        },
        method: toRazorpayMethodConfig(paymentMethod),
        retry: {
          enabled: true,
          max_count: 2,
        },
        theme: {
          color: '#184032',
        },
        modal: {
          ondismiss: () => {
            void abandonPendingIntent('User dismissed Razorpay checkout before completing payment.')
            const message = 'Payment was cancelled. You can try again.'
            setSubmitError(message)
            pushToast(message, 'info')
            setPlaceOrderVisualState('idle')
          },
        },
        handler: async (response) => {
          paymentFlowCompleted = true
          try {
            await verifyCheckoutPayment(token, {
              orderId: checkoutIntent.orderId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            })

            placeOrder({
              orderId: checkoutIntent.orderNumber,
              placedAtIso: now.toISOString(),
              estimatedDeliveryIso: estimatedDate.toISOString(),
              deliveryOption,
              paymentMethod,
              address: values,
              items: checkoutItems,
              itemCount,
              subtotal: resolvedSubtotal,
              deliveryCharge: resolvedShipping,
              total: resolvedTotal,
            })

            if (typeof window !== 'undefined') {
              try {
                window.sessionStorage.setItem('vaagay_order_completed', checkoutIntent.orderNumber)
              } catch {
                // Non-blocking if session storage is unavailable.
              }
            }

            clearCart()
            pushToast('Payment successful. Order confirmed.', 'success')
            setPlaceOrderVisualState('success')
            await new Promise((resolve) => window.setTimeout(resolve, 420))
            navigate(
              `/order-success?orderNumber=${encodeURIComponent(checkoutIntent.orderNumber)}&amount=${checkoutIntent.amountPaise / 100}`,
            )
          } catch (error) {
            const message =
              error instanceof Error
                ? error.message
                : 'Payment verification failed. Contact support if amount was debited.'
            setSubmitError(message)
            pushToast(message, 'error')
            setPlaceOrderVisualState('idle')
          }
        },
      })

      payment.on('payment.failed', (response) => {
        const reason = response.error?.description || response.error?.reason || 'Payment failed. Please retry.'
        setSubmitError(reason)
        pushToast(reason, 'error')
        setPlaceOrderVisualState('idle')
      })

      payment.open()
      pushToast('Complete your payment in Razorpay secure window.', 'info')
    } catch (error) {
      if (error instanceof ApiUnauthorizedError) {
        logout()
        setSubmitError(error.message)
        pushToast(error.message, 'error')
        setPlaceOrderVisualState('idle')
        navigate('/account/login', { replace: true, state: { from: '/checkout' } })
        return
      }
      if (checkoutIntentOrderId && !paymentFlowCompleted) {
        void abandonPendingIntent('Checkout failed before payment confirmation.')
      }
      const message = error instanceof Error ? error.message : 'Unable to place order right now.'
      setSubmitError(message)
      pushToast(message, 'error')
      setPlaceOrderVisualState('idle')
    } finally {
      setIsPlacingOrder(false)
    }
  })

  if (!canAccessCheckout) {
    return <Navigate to="/account/login" replace state={{ from: '/checkout' }} />
  }

  if (!hasCheckoutItems) {
    return (
      <section className="space-y-6">
        <CheckoutStepIndicator current="address" completed={['cart']} />

        <div className="rounded-3xl border border-brand-300/40 bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-semibold text-zinc-900">No items available for checkout</h1>
          <p className="mt-2 text-sm text-zinc-600">
            Your cart is currently empty. Add products and return to checkout.
          </p>
          <Link
            to="/collections"
            className="mt-5 inline-flex items-center rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500"
          >
            Browse Products
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="space-y-6">
      <CheckoutStepIndicator current="payment" completed={['cart', 'address']} />

      <header className="rounded-3xl border border-brand-300/40 bg-white p-5 shadow-sm sm:p-6">
        <h1 className="text-2xl font-semibold text-zinc-900 sm:text-3xl">Checkout</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Fill in delivery details and choose payment method to place your order.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-zinc-600">
          <span>
            {isSyncing
              ? 'Syncing live stock...'
              : lastSyncedAt
                ? `Live stock updated at ${new Date(lastSyncedAt).toLocaleTimeString('en-IN')}`
                : 'Live stock status pending'}
          </span>
          <button
            type="button"
            onClick={() => {
              void refreshStock()
            }}
            className="rounded-full border border-brand-300/50 px-2.5 py-1 font-semibold text-brand-600 hover:border-brand-600"
          >
            Refresh Stock
          </button>
        </div>
        {syncError && <p className="mt-2 text-xs text-amber-600">{syncError}</p>}
        {checkoutBlockedByStock && (
          <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            Live stock changed. Please resolve unavailable quantities in cart before payment.
          </p>
        )}
      </header>

      <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {CHECKOUT_UI_STEPS.map((step, index) => {
                const isActive = index === activeStepIndex
                const isCompleted = index < activeStepIndex
                const canNavigate = index <= activeStepIndex
                return (
                  <button
                    key={step.key}
                    type="button"
                    onClick={() => {
                      if (!canNavigate) return
                      goToStep(index)
                    }}
                    className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold sm:text-sm ${
                      isActive
                        ? 'bg-brand-600 text-white'
                        : isCompleted
                          ? 'bg-brand-300/25 text-brand-600'
                          : 'bg-zinc-100 text-zinc-500'
                    }`}
                  >
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : isCompleted
                            ? 'bg-brand-600 text-white'
                            : 'bg-zinc-300 text-zinc-600'
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span>{step.label}</span>
                  </button>
                )
              })}
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-brand-300/30">
              <motion.div
                className="h-full rounded-full bg-brand-600"
                initial={{ width: '0%' }}
                animate={{ width: `${stepProgress}%` }}
                transition={{ duration: 0.32, ease: 'easeOut' }}
              />
            </div>
          </section>

          <AnimatePresence mode="wait" initial={false}>
            <motion.section
              key={activeStepKey}
              initial={{ opacity: 0, x: stepDirection > 0 ? 36 : -36 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: stepDirection > 0 ? -32 : 32 }}
              transition={{ duration: 0.26, ease: 'easeOut' }}
              className="rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm sm:p-5"
            >
              {activeStepKey === 'address' && (
                <>
                  <h2 className="text-lg font-semibold text-zinc-900">Delivery Address</h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <div className={inputWrapperClass}>
                        <input {...register('name')} placeholder="Full Name" className={inputClassName} />
                        <span className={inputUnderlineClass} />
                      </div>
                      {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
                    </div>

                    <div>
                      <div className={inputWrapperClass}>
                        <input {...register('phone')} placeholder="Phone Number" className={inputClassName} />
                        <span className={inputUnderlineClass} />
                      </div>
                      {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
                    </div>

                    <div>
                      <div className={inputWrapperClass}>
                        <input {...register('email')} placeholder="Email Address" className={inputClassName} />
                        <span className={inputUnderlineClass} />
                      </div>
                      {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
                    </div>

                    <div className="sm:col-span-2">
                      <div className={inputWrapperClass}>
                        <input {...register('address')} placeholder="Flat, Street, Area" className={inputClassName} />
                        <span className={inputUnderlineClass} />
                      </div>
                      {errors.address && <p className="mt-1 text-xs text-red-600">{errors.address.message}</p>}
                    </div>

                    <div>
                      <div className={inputWrapperClass}>
                        <input {...register('city')} placeholder="City" className={inputClassName} />
                        <span className={inputUnderlineClass} />
                      </div>
                      {errors.city && <p className="mt-1 text-xs text-red-600">{errors.city.message}</p>}
                    </div>

                    <div>
                      <div className={inputWrapperClass}>
                        <input {...register('state')} placeholder="State" className={inputClassName} />
                        <span className={inputUnderlineClass} />
                      </div>
                      {errors.state && <p className="mt-1 text-xs text-red-600">{errors.state.message}</p>}
                    </div>

                    <div>
                      <div className={inputWrapperClass}>
                        <input {...register('pincode')} placeholder="Pincode" className={inputClassName} />
                        <span className={inputUnderlineClass} />
                      </div>
                      {errors.pincode && <p className="mt-1 text-xs text-red-600">{errors.pincode.message}</p>}
                    </div>
                  </div>

                  {pincodeFeedback && (
                    <p
                      aria-live="polite"
                      className={`mt-3 text-xs ${
                        pincodeFeedback.tone === 'success' ? 'text-brand-600' : 'text-red-600'
                      }`}
                    >
                      {pincodeFeedback.message}
                    </p>
                  )}
                </>
              )}

              {activeStepKey === 'delivery' && (
                <>
                  <h2 className="text-lg font-semibold text-zinc-900">Delivery Options</h2>
                  <div className="mt-4 grid gap-3">
                    {deliveryOptions.map((option) => {
                      const selected = deliveryOption === option.value
                      const optionCharge = getDeliveryCharge(subtotal, option.value)
                      return (
                        <label
                          key={option.value}
                          className={`cursor-pointer rounded-xl border p-3 ${
                            selected
                              ? 'border-brand-600 bg-brand-600/5'
                              : 'border-brand-300/40 hover:border-brand-500'
                          }`}
                        >
                          <input
                            type="radio"
                            name="deliveryOption"
                            value={option.value}
                            checked={selected}
                            onChange={() => setDeliveryOption(option.value)}
                            className="sr-only"
                          />
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-zinc-900">{option.label}</p>
                              <p className="text-xs text-zinc-600">{option.description}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs font-semibold text-brand-600">{option.eta}</p>
                              <p className="text-xs text-zinc-600">
                                {optionCharge === 0 ? 'Free' : formatCurrency(optionCharge)}
                              </p>
                            </div>
                          </div>
                        </label>
                      )
                    })}
                  </div>
                </>
              )}

              {activeStepKey === 'payment' && (
                <>
                  <h2 className="text-lg font-semibold text-zinc-900">Payment Method</h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {paymentOptions.map((option) => {
                      const selected = paymentMethod === option.value
                      return (
                        <label
                          key={option.value}
                          className={`cursor-pointer rounded-xl border p-3 ${
                            selected
                              ? 'border-brand-600 bg-brand-600/5'
                              : 'border-brand-300/40 hover:border-brand-500'
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            value={option.value}
                            checked={selected}
                            onChange={() => setPaymentMethod(option.value)}
                            className="sr-only"
                          />
                          <p className="text-sm font-semibold text-zinc-900">{option.label}</p>
                          <p className="mt-1 text-xs text-zinc-600">{option.description}</p>
                        </label>
                      )
                    })}
                  </div>
                  <p className="mt-3 text-xs text-zinc-500">
                    Payments are processed securely by Razorpay.
                  </p>
                </>
              )}

              {activeStepKey === 'review' && (
                <>
                  <h2 className="text-lg font-semibold text-zinc-900">Review & Confirm</h2>
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="rounded-xl border border-brand-300/35 bg-brand-300/10 p-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-600">Address</p>
                      <p className="mt-1 font-semibold text-zinc-900">{watchedAddress.name || 'Not provided'}</p>
                      <p className="text-zinc-700">
                        {[watchedAddress.address, watchedAddress.city, watchedAddress.state]
                          .filter(Boolean)
                          .join(', ') || 'Address pending'}
                      </p>
                      <p className="text-zinc-600">
                        {[watchedAddress.phone, watchedAddress.email, watchedAddress.pincode]
                          .filter(Boolean)
                          .join(' | ')}
                      </p>
                    </div>
                    <div className="rounded-xl border border-brand-300/35 bg-white p-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-600">Delivery & Payment</p>
                      <p className="mt-1 text-zinc-700">Delivery: {deliveryOption === 'express' ? 'Express' : 'Standard'}</p>
                      <p className="text-zinc-700">Payment: {paymentMethod.toUpperCase()}</p>
                      <p className="mt-1 text-zinc-600">
                        {freeDeliveryUnlocked
                          ? `Free delivery unlocked above ${formatCurrency(FREE_DELIVERY_THRESHOLD)}.`
                          : `Add ${formatCurrency(amountToFreeDelivery)} more for free delivery.`}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </motion.section>
          </AnimatePresence>

          {submitError && <p className="text-sm text-red-600">{submitError}</p>}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
          <section className="rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-lg font-semibold text-zinc-900">Order Summary</h2>

            <div className="mt-4 max-h-56 space-y-2 overflow-auto pr-1">
              {items.map((item) => {
                const itemKey = `${item.productId}::${item.variantWeight}`
                const stockInfo = stockReport.itemInfoByKey[itemKey]
                const stockProgress =
                  stockInfo?.available != null
                    ? Math.max(8, Math.min(100, Math.round((Math.min(stockInfo.available, 10) / 10) * 100)))
                    : 0

                return (
                  <div
                    key={`${item.productId}-${item.variantWeight}`}
                    className="flex items-start justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-800">{item.name}</p>
                      <p className="text-xs text-zinc-500">
                        {item.variantWeight} x {item.quantity}
                      </p>
                      {stockInfo && (
                        <p
                          className={`mt-1 text-[11px] font-semibold ${
                            stockInfo.isOutOfStock
                              ? 'text-red-600'
                              : stockInfo.status === 'low'
                                ? 'text-amber-600'
                                : 'text-brand-700'
                          }`}
                        >
                          {stockInfo.isOutOfStock
                            ? 'Out of stock'
                            : stockInfo.status === 'low'
                              ? `Hurry up! Only ${stockInfo.available} left`
                              : `Stock left: ${stockInfo.available}`}
                        </p>
                      )}
                      {stockInfo?.status === 'low' && (
                        <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-amber-100">
                          <div
                            className="h-full rounded-full bg-amber-500 transition-[width] duration-500"
                            style={{ width: `${stockProgress}%` }}
                          />
                        </div>
                      )}
                    </div>
                    <p className="font-semibold text-zinc-800">
                      {formatCurrency(item.unitPrice * item.quantity)}
                    </p>
                  </div>
                )
              })}
            </div>

            <div className="my-4 h-px bg-brand-300/35" />

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-zinc-700">
                <span>Subtotal</span>
                <span>{formatCurrency(effectiveSubtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-zinc-700">
                <span>Delivery</span>
                <span>{deliveryCharge === 0 ? 'Free' : formatCurrency(deliveryCharge)}</span>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="font-semibold text-zinc-900">Total</span>
                <span className="text-lg font-semibold text-brand-600">{formatCurrency(total)}</span>
              </div>
            </div>

            <p className="mt-2 text-xs text-zinc-600">
              {freeDeliveryUnlocked
                ? `Free delivery unlocked above ${formatCurrency(FREE_DELIVERY_THRESHOLD)}.`
                : `Add ${formatCurrency(amountToFreeDelivery)} more for free delivery.`}
            </p>

            {activeStepKey !== 'review' ? (
              <button
                type="button"
                onClick={() => {
                  void handleContinue()
                }}
                className="mt-4 w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500"
              >
                Continue to {nextStep?.label}
              </button>
            ) : (
              <motion.button
                type="submit"
                disabled={isPlacingOrder || checkoutBlockedByStock || placeOrderVisualState === 'loading'}
                whileTap={{ scale: 0.98 }}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 disabled:cursor-not-allowed disabled:bg-zinc-300"
              >
                {placeOrderVisualState === 'success' ? (
                  <>
                    <span aria-hidden="true">[OK]</span>
                    Order Confirmed
                  </>
                ) : placeOrderVisualState === 'loading' ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="inline-flex h-4 w-4 animate-spin rounded-full border-2 border-white/45 border-t-white"
                    />
                    Preparing Payment...
                  </>
                ) : checkoutBlockedByStock ? (
                  'Resolve Stock Issues'
                ) : (
                  'Pay with Razorpay'
                )}
              </motion.button>
            )}

            {canGoBack && (
              <button
                type="button"
                onClick={() => goToStep(activeStepIndex - 1)}
                className="mt-2 inline-flex w-full items-center justify-center rounded-xl border border-brand-300/50 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:border-brand-600 hover:text-brand-600"
              >
                Back
              </button>
            )}

            <Link
              to="/cart"
              state={{ from: '/checkout' }}
              className="mt-2 inline-flex w-full items-center justify-center rounded-xl border border-brand-300/50 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:border-brand-600 hover:text-brand-600"
            >
              Back to Cart
            </Link>
          </section>
        </aside>
      </form>
    </section>
  )
}

