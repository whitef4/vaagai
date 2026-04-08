# Quick Integration Guide

## Step 1: Start the Development Server

```bash
cd apps/web
npm run dev
```

## Step 2: Test the Homepage

Visit `http://localhost:5173` (or whatever port Vite shows).

You should see:
- **Animated hero section** with rotating images and parallax effect
- **Smooth animations** on scroll
- **Responsive cards** with hover effects
- **Modern carousel** in the hero

## Step 3: Test Admin Dashboard

Visit `http://localhost:5173/admin/dashboard`

You should see:
- **Modern sidebar** with animations
- **Dark mode toggle** (click the sun/moon icon)
- **Responsive layout** (resize browser to see mobile view)

## Step 4: How to Add Animations to Other Pages

### Option A: Import and Use Animation Components

```tsx
// In any page file
import { FadeInUp, HoverScaleCard } from '../components/animations'

// Wrap your content
<FadeInUp>
  <h2>Your Section Title</h2>
</FadeInUp>

<HoverScaleCard>
  <YourCardComponent />
</HoverScaleCard>
```

### Option B: Use Framer Motion Directly

```tsx
import { motion } from 'framer-motion'

// Animated element
<motion.div
  initial={{ opacity: 0, y: 20 }}
  whileInView={{ opacity: 1, y: 0 }}
  viewport={{ once: true }}
  transition={{ duration: 0.6 }}
>
  Your content
</motion.div>
```

## Step 5: How to Use the Carousel

```tsx
import { ModernCarousel } from '../components/ui'

<ModernCarousel
  itemsPerView={3}
  mobileItemsPerView={1}
  autoPlay={true}
  interval={5000}
>
  {products.map(product => (
    <ProductCard key={product.id} {...product} />
  ))}
</ModernCarousel>
```

## Step 6: How to Add Payment Success Animation

```tsx
import { PaymentSuccessAnimation } from '../components/animations'
import { useState } from 'react'

function CheckoutPage() {
  const [showSuccess, setShowSuccess] = useState(false)

  const handlePayment = async () => {
    // Process payment...
    setShowSuccess(true)
  }

  return (
    <>
      {/* Your checkout form */}

      <PaymentSuccessAnimation
        isVisible={showSuccess}
        orderNumber={order.orderNumber}
        amount={order.total}
        onComplete={() => {
          setShowSuccess(false)
          navigate('/orders')
        }}
      />
    </>
  )
}
```

## Troubleshooting

### "Module not found" errors

Make sure you're importing from the correct path:
- Animations: `../components/animations`
- UI components: `../components/ui`

### Images not loading

The homepage uses Unsplash images as placeholders. Replace them with your actual images:

```tsx
const bannerImages = [
  { src: '/your-image-1.jpg', alt: 'Description' },
  { src: '/your-image-2.jpg', alt: 'Description' },
]
```

### Dark mode not working

Ensure the `dark` class is on the HTML element. The AdminLayoutEnhanced handles this automatically.

### Animations feel slow

Add this CSS to your `index.css` if you prefer reduced animations:

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

## Need More Help?

1. Check `UI_UPGRADE_SUMMARY.md` for detailed documentation
2. Look at `HomePageEnhanced.tsx` for a complete example
3. Check the Framer Motion docs: https://www.framer.com/motion/

## Next Steps

1. ✅ Replace placeholder images with your actual product photos
2. ✅ Add animations to product detail pages
3. ✅ Implement payment success animation on checkout
4. ✅ Customize colors in `index.css` to match your brand
5. ✅ Test on mobile devices

You're all set! The website is now modern, responsive, and animated. 🎉
