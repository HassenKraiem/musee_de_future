import { useEffect, useState } from 'react'

/** Rolls a year number from `from` to `to`, like a time machine's display. */
export function YearCounter({
  from,
  to,
  duration,
  className,
  suffix = '',
}: {
  from: number
  to: number
  duration: number
  className?: string
  suffix?: string
}) {
  const [value, setValue] = useState(duration > 0 ? from : to)
  useEffect(() => {
    if (duration <= 0) return
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setValue(Math.round(from + (to - from) * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [from, to, duration])
  return (
    <p className={className} aria-label={`${to}${suffix}`}>
      <span aria-hidden="true">
        {duration > 0 ? value : to}
        {suffix}
      </span>
    </p>
  )
}
