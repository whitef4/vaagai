import { useEffect, useState, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const COLORS = [
  '#123025', '#184032', '#2d6d54',
  '#f9a825', '#fdd835', '#ffee58',
  '#42a5f5', '#26c6da',
  '#ab47bc', '#ec407a',
  '#ff9800',
]

interface Particle {
  id: number
  color: string
  left: number
  delay: number
  duration: number
  shape: 'rect' | 'circle'
  width: number
  height: number
}

function useConfettiActive(durationMs = 4000) {
  const [active, setActive] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setActive(false), durationMs)
    return () => clearTimeout(t)
  }, [durationMs])
  return active
}

const ConfettiParticle = memo(({ p }: { p: Particle }) => {
  const rotateEnd = Math.random() * 720 - 360
  const swayAmount = Math.random() * 100 + 40
  const swayDir = Math.random() > 0.5 ? 1 : -1

  return (
    <motion.div
      initial={{
        x: 0,
        y: -20,
        opacity: 1,
        rotate: 0,
        scaleY: 1,
      }}
      animate={{
        x: [0, swayDir * swayAmount, swayDir * swayAmount * 0.5],
        y: [0, window.innerHeight + 50],
        rotate: [0, rotateEnd],
        scaleY: [1, 0.4, 1.2, 0.6],
        opacity: [1, 1, 1, 0],
      }}
      transition={{
        duration: p.duration,
        delay: p.delay,
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
      style={{
        position: 'fixed',
        top: 0,
        left: `${p.left}%`,
        zIndex: 9999,
        pointerEvents: 'none',
        width: p.width,
        height: p.height,
        borderRadius: p.shape === 'circle' ? '50%' : '2px',
        backgroundColor: p.color,
      }}
    />
  )
})

export const ConfettiExplosion = memo(() => {
  const active = useConfettiActive(4000)

  const [particles] = useState<Particle[]>(() =>
    Array.from({ length: 120 }, (_, i) => ({
      id: i,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      left: Math.random() * 100,
      delay: Math.random() * 0.8,
      duration: 2.5 + Math.random() * 2,
      shape: (Math.random() > 0.5 ? 'rect' : 'circle') as 'rect' | 'circle',
      width: 6 + Math.random() * 8,
      height: 6 + Math.random() * 12,
    })),
  )

  return (
    <AnimatePresence>
      {active && (
        <div aria-hidden="true">
          {particles.map((p) => (
            <ConfettiParticle key={p.id} p={p} />
          ))}
        </div>
      )}
    </AnimatePresence>
  )
})

/** Floating stars/bursts for a smaller sparkle effect */
export const SparkleBurst = memo(() => {
  const [bursts] = useState(
    () =>
      Array.from({ length: 20 }, (_, i) => ({
        id: i,
        x: Math.random() * window.innerWidth,
        y: Math.random() * (window.innerHeight * 0.6),
        delay: Math.random() * 1.5,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        size: 4 + Math.random() * 8,
      })),
  )

  const active = useConfettiActive(2500)

  return (
    <AnimatePresence>
      {active && (
        <div aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: 9998, pointerEvents: 'none' }}>
          {bursts.map((b) => (
            <motion.div
              key={b.id}
              initial={{ x: b.x, y: b.y, scale: 0, opacity: 1, rotate: 0 }}
              animate={{
                scale: [0, 1.5, 0],
                opacity: [1, 1, 0],
                rotate: 180,
                y: b.y - 40,
              }}
              transition={{ duration: 0.8, delay: b.delay, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                width: b.size,
                height: b.size,
                borderRadius: '50%',
                backgroundColor: b.color,
                boxShadow: `0 0 ${b.size * 2}px ${b.color}`,
              }}
            />
          ))}
        </div>
      )}
    </AnimatePresence>
  )
})
