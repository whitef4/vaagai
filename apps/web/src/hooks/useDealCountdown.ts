import { useEffect, useMemo, useState } from 'react'

const DEAL_WINDOW_MIN_SECONDS = 20 * 60
const DEAL_WINDOW_MAX_SECONDS = 45 * 60

const toSeedHash = (seed: string) =>
  Array.from(seed).reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0, 0)

const toInitialSeconds = (seed: string) => {
  const hash = toSeedHash(seed)
  const spread = DEAL_WINDOW_MAX_SECONDS - DEAL_WINDOW_MIN_SECONDS
  return DEAL_WINDOW_MIN_SECONDS + (spread > 0 ? hash % spread : 0)
}

const formatCountdown = (totalSeconds: number) => {
  const bounded = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(bounded / 3600)
  const minutes = Math.floor((bounded % 3600) / 60)
  const seconds = bounded % 60
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export const useDealCountdown = (seed: string, enabled = true) => {
  const initialSeconds = useMemo(() => toInitialSeconds(seed), [seed])
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds)

  useEffect(() => {
    setSecondsLeft(initialSeconds)
  }, [initialSeconds])

  useEffect(() => {
    if (!enabled) return
    const timerId = window.setInterval(() => {
      setSecondsLeft((current) => (current > 0 ? current - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timerId)
  }, [enabled])

  return {
    secondsLeft,
    countdownLabel: formatCountdown(secondsLeft),
    isExpired: secondsLeft <= 0,
  }
}

