type ThrottledFunction<TArgs extends unknown[]> = ((...args: TArgs) => void) & {
  cancel: () => void
}

export const throttle = <TArgs extends unknown[]>(
  callback: (...args: TArgs) => void,
  waitMs: number,
): ThrottledFunction<TArgs> => {
  let lastRunAt = 0
  let timeoutId: number | null = null
  let trailingArgs: TArgs | null = null

  const invoke = (args: TArgs) => {
    lastRunAt = Date.now()
    callback(...args)
  }

  const throttled = ((...args: TArgs) => {
    const now = Date.now()
    const elapsed = now - lastRunAt

    if (lastRunAt === 0 || elapsed >= waitMs) {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId)
        timeoutId = null
      }
      trailingArgs = null
      invoke(args)
      return
    }

    trailingArgs = args
    if (timeoutId !== null) return

    timeoutId = window.setTimeout(() => {
      timeoutId = null
      if (!trailingArgs) return
      invoke(trailingArgs)
      trailingArgs = null
    }, waitMs - elapsed)
  }) as ThrottledFunction<TArgs>

  throttled.cancel = () => {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId)
      timeoutId = null
    }
    trailingArgs = null
  }

  return throttled
}
