import { useMemo } from 'react'

/** Particle burst for good outcomes (pure CSS, removed by the parent after it plays). */
export function Burst({ color }: { color: string }) {
  const parts = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        angle: (i / 28) * 360 + Math.random() * 12,
        dist: 70 + Math.random() * 90,
        size: 4 + Math.random() * 6,
        delay: Math.random() * 0.12,
      })),
    [],
  )
  return (
    <div className="burst" aria-hidden="true" style={{ ['--room' as string]: color }}>
      {parts.map((p, i) => (
        <span
          key={i}
          style={{
            ['--a' as string]: `${p.angle}deg`,
            ['--d' as string]: `${p.dist}px`,
            width: p.size,
            height: p.size,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
    </div>
  )
}

/** Brief full-screen glitch for bad outcomes. */
export function shockScreen() {
  const root = document.documentElement
  if (root.classList.contains('reduced-motion')) return
  root.classList.remove('shock')
  void root.offsetWidth
  root.classList.add('shock')
  window.setTimeout(() => root.classList.remove('shock'), 700)
}
