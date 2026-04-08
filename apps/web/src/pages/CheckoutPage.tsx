import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'

import { useAuth } from '../context/useAuth'
import { useCart } from '../context/useCart'
import { fetchDeliveryOptions, fetchProducts, formatRupees } from '../lib/api'
import { CART_MAX_QUANTITY, CART_MIN_QUANTITY } from '../lib/cart'
import { computeOfferDiscountPaise } from '../lib/pricing'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000'
const GST_PERCENTAGE = 5
const SHIPPING_FLAT_PAISE = 6500
const FREE_SHIPPING_MIN_PAISE = 150000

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

export const CheckoutPage = () => {
  const navigate = useNavigate()
  const { token, user, isAuthenticated, clearSession } = useAuth()
  const { items, subtotalPaise, clearCart } = useCart()

  const [customerName, setCustomerName] = useState('')
  const [customerMobile, setCustomerMobile] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [addressLine1, setAddressLine1] = useState('')
  const [addressLine2, setAddressLine2] = useState('')
  const [landmark, setLandmark] = useState('')
  const [city, setCity] = useState('')
  const [district, setDistrict] = useState('')
  const [state, setState] = useState('Tamil Nadu')
  const [pincode, setPincode] = useState('')
  const [deliveryServiceable, setDeliveryServiceable] = useState<boolean | null>(null)
  const [referralCode, setReferralCode] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const offerDiscountPaise = computeOfferDiscountPaise(subtotalPaise)
  const discountedSubtotalPaise = Math.max(subtotalPaise - offerDiscountPaise, 0)
  const estimatedGstPaise = Math.round((discountedSubtotalPaise * GST_PERCENTAGE) / 100)
  const estimatedShippingPaise = subtotalPaise >= FREE_SHIPPING_MIN_PAISE ? 0 : SHIPPING_FLAT_PAISE
  const estimatedTotalPaise = discountedSubtotalPaise + estimatedGstPaise + estimatedShippingPaise

  useEffect(() => {
    if (!user) return
    setCustomerName((current) => current || user.name)
    setCustomerEmail((current) => current || user.email)
    setCustomerMobile((current) => current || user.mobile || '')
  }, [user])

  useEffect(() => {
    if (!/^\d{6}$/.test(pincode)) {
      setDeliveryServiceable(null)
      return
    }
    let cancelled = false
    const run = async () => {
      try {
        const data = await fetchDeliveryOptions(pincode)
        if (cancelled) return
        setDeliveryServiceable(data.serviceable)
      } catch {
        if (cancelled) return
        setDeliveryServiceable(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [pincode])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (items.length === 0) {
      setMessage('Your cart is empty.')
      return
    }
    const invalidItem = items.find(
      (item) =>
        !Number.isInteger(item.quantity) ||
        item.quantity < CART_MIN_QUANTITY ||
        item.quantity > CART_MAX_QUANTITY,
    )
    if (invalidItem) {
      setMessage(
        `Invalid quantity for ${invalidItem.productName} (${invalidItem.variantLabel}). Please set quantity between ${CART_MIN_QUANTITY} and ${CART_MAX_QUANTITY}.`,
      )
      return
    }

    if (state.trim().toLowerCase() !== 'tamil nadu') {
      setMessage('Delivery is available only in Tamil Nadu.')
      return
    }
    if (deliveryServiceable === false) {
      setMessage('This pincode is not serviceable right now.')
      return
    }

    try {
      const products = await fetchProducts()
      const variantToProduct = new Map<
        string,
        { productId: string; productName: string; stockQuantity: number; stockStatus: string }
      >()

      for (const product of products) {
        for (const variant of product.variants) {
          variantToProduct.set(variant.id, {
            productId: product.id,
            productName: product.name,
            stockQuantity: product.stockQuantity,
            stockStatus: product.stockStatus,
          })
        }
      }

      const requestedByProduct = new Map<string, number>()
      const productMetaById = new Map<
        string,
        { productName: string; stockQuantity: number; stockStatus: string }
      >()

      for (const item of items) {
        const variantMeta = variantToProduct.get(item.variantId)
        if (!variantMeta) {
          setMessage('One or more products in your cart are no longer available.')
          return
        }

        requestedByProduct.set(
          variantMeta.productId,
          (requestedByProduct.get(variantMeta.productId) ?? 0) + item.quantity,
        )
        productMetaById.set(variantMeta.productId, {
          productName: variantMeta.productName,
          stockQuantity: variantMeta.stockQuantity,
          stockStatus: variantMeta.stockStatus,
        })
      }

      for (const [productId, requestedQty] of requestedByProduct.entries()) {
        const meta = productMetaById.get(productId)
        if (!meta) continue
        if (meta.stockStatus !== 'IN_STOCK' || requestedQty > Math.max(meta.stockQuantity, 0)) {
          setMessage(`${meta.productName} has only ${Math.max(meta.stockQuantity, 0)} units left.`)
          return
        }
      }
    } catch {
      setMessage('Unable to validate stock right now. Please try again.')
      return
    }

    setLoading(true)
    setMessage('Creating order...')

    try {
      const checkoutResponse = await fetch(`${apiBaseUrl}/api/orders/checkout-intent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          customerName,
          customerMobile,
          customerEmail,
          addressLine1,
          addressLine2: addressLine2 || undefined,
          landmark: landmark || undefined,
          city,
          district,
          state,
          pincode,
          referralCode: referralCode.trim().toUpperCase() || undefined,
          items: items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        }),
      })

      if (!checkoutResponse.ok) {
        const data = (await checkoutResponse.json()) as {
          message?: string
          errors?: { fieldErrors?: Record<string, string[]> }
        }
        if (checkoutResponse.status === 401) {
          clearSession()
          navigate('/login')
          setMessage(data.message ?? 'Session expired. Please login again.')
          setLoading(false)
          return
        }
        const fieldErrors = data.errors?.fieldErrors
        const firstErrorList = fieldErrors
          ? Object.values(fieldErrors).find((items) => Array.isArray(items) && items.length > 0)
          : undefined
        setMessage(firstErrorList?.[0] ?? data.message ?? 'Could not start checkout')
        setLoading(false)
        return
      }

      const intent = (await checkoutResponse.json()) as {
        orderId: string
        orderNumber: string
        amountPaise: number
        currency: string
        razorpayOrderId: string
        razorpayKeyId: string
      }

      const loaded = await loadRazorpayScript()
      if (!loaded || !window.Razorpay) {
        setMessage('Payment service unavailable. Please try again later.')
        setLoading(false)
        return
      }

      const payment = new window.Razorpay({
        key: intent.razorpayKeyId,
        amount: intent.amountPaise,
        currency: intent.currency,
        name: 'Vaagay Farm Fresh',
        description: 'Order Payment',
        order_id: intent.razorpayOrderId,
        prefill: {
          name: customerName,
          email: customerEmail,
          contact: customerMobile,
        },
        notes: {
          orderNumber: intent.orderNumber,
        },
        method: {
          upi: true,
          card: true,
          netbanking: true,
          wallet: true,
          emi: true,
          paylater: true,
        },
        retry: {
          enabled: true,
          max_count: 2,
        },
        theme: {
          color: '#0f4c35',
        },
        modal: {
          ondismiss: () => {
            setMessage('Payment was cancelled. You can try again.')
          },
        },
        handler: async (response) => {
          const verifyResponse = await fetch(`${apiBaseUrl}/api/payments/verify`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              orderId: intent.orderId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          })

          if (!verifyResponse.ok) {
            const verifyError = (await verifyResponse.json().catch(() => null)) as { message?: string } | null
            if (verifyResponse.status === 401) {
              clearSession()
              navigate('/login')
              setMessage(verifyError?.message ?? 'Session expired. Please login again.')
              return
            }
            setMessage(
              verifyError?.message ??
                'Payment verification failed. Contact support with payment reference.',
            )
            return
          }

          const verifyData = (await verifyResponse.json()) as { orderNumber: string }
          clearCart()
          navigate(`/order-success?orderNumber=${encodeURIComponent(verifyData.orderNumber)}`)
        },
      })

      payment.on('payment.failed', (response) => {
        const reason = response.error?.description || response.error?.reason
        setMessage(reason ? `Payment failed: ${reason}` : 'Payment failed. Please retry.')
      })

      payment.open()
      setMessage('Complete the payment in Razorpay window.')
    } catch {
      setMessage('Checkout failed. Please retry.')
    } finally {
      setLoading(false)
    }
  }

  if (!isAuthenticated || !token) {
    return <Navigate to="/login" replace />
  }

  return (
    <section className="section stack">
      <h1 className="page-title">Checkout</h1>
      <div className="card stack">
        <p>
          Subtotal: <strong>{formatRupees(subtotalPaise)}</strong>
        </p>
        {offerDiscountPaise > 0 && (
          <p>
            Offer Discount (10%): <strong>-{formatRupees(offerDiscountPaise)}</strong>
          </p>
        )}
        <p>
          GST (5%): <strong>{formatRupees(estimatedGstPaise)}</strong>
        </p>
        <p>
          Shipping: <strong>{formatRupees(estimatedShippingPaise)}</strong>
        </p>
        <p>
          Estimated Total: <strong>{formatRupees(estimatedTotalPaise)}</strong>
        </p>
      </div>

      <form className="card form-grid" onSubmit={handleSubmit}>
        <input value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Full Name" required />
        <input value={customerMobile} onChange={(event) => setCustomerMobile(event.target.value)} placeholder="Mobile Number" required />
        <input value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)} type="email" placeholder="Email Address" required />
        <input value={addressLine1} onChange={(event) => setAddressLine1(event.target.value)} placeholder="Address Line 1" required />
        <input value={addressLine2} onChange={(event) => setAddressLine2(event.target.value)} placeholder="Address Line 2 (Optional)" />
        <input value={landmark} onChange={(event) => setLandmark(event.target.value)} placeholder="Landmark (Optional)" />
        <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="City" required />
        <input value={district} onChange={(event) => setDistrict(event.target.value)} placeholder="District" required />
        <input value={state} onChange={(event) => setState(event.target.value)} placeholder="State (Tamil Nadu only)" required />
        <input value={pincode} onChange={(event) => setPincode(event.target.value)} placeholder="Pincode" required />
        {deliveryServiceable === false && <p>This pincode is currently not serviceable.</p>}
        <input
          value={referralCode}
          onChange={(event) => setReferralCode(event.target.value.toUpperCase())}
          placeholder="Referral Code (optional)"
          maxLength={16}
        />
        <button className="button brand" type="submit" disabled={loading}>
          {loading ? 'Please wait...' : 'Pay Securely'}
        </button>
        {message && <p>{message}</p>}
      </form>
    </section>
  )
}
