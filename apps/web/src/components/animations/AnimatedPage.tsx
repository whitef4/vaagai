import { motion, type Variants } from 'framer-motion'
import type { ReactNode } from 'react'

interface AnimatedPageProps {
  children: ReactNode
  className?: string
}

const smoothEase: [number, number, number, number] = [0.25, 0.46, 0.45, 0.94]

const pageVariants: Variants = {
  initial: {
    opacity: 0,
    y: 20,
    scale: 0.98,
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.5,
      ease: smoothEase,
      staggerChildren: 0.1,
    },
  },
  exit: {
    opacity: 0,
    y: -20,
    scale: 0.98,
    transition: {
      duration: 0.3,
    },
  },
}

export const AnimatedPage = ({ children, className = '' }: AnimatedPageProps) => {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
    >
      {children}
    </motion.div>
  )
}

// Stagger container for child animations
export const StaggerContainer = ({ children, className = '' }: AnimatedPageProps) => {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: { opacity: 0 },
        visible: {
          opacity: 1,
          transition: {
            staggerChildren: 0.1,
            delayChildren: 0.1,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// Animated item for use within StaggerContainer
export const AnimatedItem = ({ children, className = '' }: AnimatedPageProps) => {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 30 },
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            duration: 0.5,
            ease: smoothEase,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// Fade in from bottom animation
export const FadeInUp = ({ children, className = '', delay = 0 }: AnimatedPageProps & { delay?: number }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{
        duration: 0.6,
        delay,
        ease: smoothEase,
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// Scale on hover card
export const HoverScaleCard = ({ children, className = '' }: AnimatedPageProps) => {
  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -5 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// Parallax scroll wrapper
export const ParallaxSection = ({ children, className = '', speed = 0.5 }: AnimatedPageProps & { speed?: number }) => {
  return (
    <motion.div
      initial={{ y: 0 }}
      whileInView={{ y: speed * 50 }}
      viewport={{ once: false }}
      transition={{ type: 'spring', stiffness: 100 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// Text reveal animation
export const TextReveal = ({ children, className = '', delay = 0 }: AnimatedPageProps & { delay?: number }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true }}
      transition={{
        duration: 0.7,
        delay,
        ease: smoothEase,
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// Magnetic button effect wrapper
export const MagneticWrapper = ({ children, className = '' }: AnimatedPageProps) => {
  return (
    <motion.div
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 400, damping: 17 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
