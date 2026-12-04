import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../lib/settings'
import { sfx } from '../lib/sound'
import type { Walk } from './scenes'
import { Hotspot } from './ui'

export interface ExplorerSpot {
  id: string
  x: number
  y: number
  label: string
  state: 'open' | 'next' | 'done' | 'locked'
  /** Draw a time portal instead of a glowing marker. */
  portal?: { color: string; hue: number; name: string; badge?: string }
}

interface Props {
  walk: Walk
  spots: ExplorerSpot[]
  /** Spot being entered: the traveller steps into it and dissolves. */
  exiting?: string | null
  /** Remember where the traveller stood (per scene). */
  memoryKey: string
  onActivate: (id: string) => void
}

const SPEED = 17 // % of the painting per second
const lastPos = new Map<string, { x: number; y: number }>()

/** 0 at the back of the floor, 1 at the front. */
const depth = (w: Walk, y: number) => (y - w.yMin) / Math.max(0.01, w.y - w.yMin)
/** Where the traveller stands to use a spot: at its foot, at the back of the floor. */
const standPoint = (w: Walk, s: ExplorerSpot) => ({ x: s.x, y: w.yMin + (w.y - w.yMin) * 0.12 })

/** The future traveller: light armour, glowing visor, chrono-gauntlet, a time core on the back, a hovering orb. */
function Traveller() {
  return (
    <svg className="ex-fig" viewBox="0 0 60 140" aria-hidden="true">
      <defs>
        <linearGradient id="tv-suit" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0d1424" />
          <stop offset="0.65" stopColor="#1f2c45" />
          <stop offset="1" stopColor="#4a5d80" />
        </linearGradient>
        <linearGradient id="tv-coat" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2238" />
          <stop offset="1" stopColor="#141020" />
        </linearGradient>
        <radialGradient id="tv-core">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.4" stopColor="#7cf0ff" />
          <stop offset="1" stopColor="#7cf0ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* back leg */}
      <g className="ex-leg ex-leg--b">
        <path d="M26 90 L25 127 L31 127 L32 90 Z" fill="#0b111d" />
        <path d="M22 125 h11 v6 h-13 z" fill="#0a0f1a" />
        <path d="M22 130 h11" stroke="#7cf0ff" strokeWidth="1.2" className="tv-glow" />
      </g>
      {/* back arm */}
      <g className="ex-arm ex-arm--b">
        <path d="M23 50 q-3 17 -1 32 l5 0 q0 -15 2 -30 z" fill="#111a2c" />
      </g>
      {/* time core backpack */}
      <g className="tv-pack">
        <rect x="13" y="50" width="9" height="22" rx="3" fill="#1a2238" stroke="#33415e" />
        <circle cx="17.5" cy="61" r="7" fill="url(#tv-core)" className="tv-core" />
        <circle cx="17.5" cy="61" r="2.2" fill="#e8fdff" />
      </g>
      {/* body: suit + long open coat */}
      <g className="ex-body">
        <path d="M20 47 q10 -8 20 0 l2 44 q-12 4 -24 0 z" fill="url(#tv-suit)" />
        <path d="M30 48 v40" stroke="#7cf0ff" strokeWidth="1" className="tv-glow" />
        <path d="M22 70 h16" stroke="#7cf0ff" strokeWidth="0.8" opacity="0.7" className="tv-glow" />
        <path d="M19 47 l-5 54 q4 4 9 2 l2 -50 z" fill="url(#tv-coat)" className="tv-flap" />
        <path d="M14 101 q4 4 9 2" stroke="#c8ff3d" strokeWidth="0.8" fill="none" opacity="0.8" />
        <path d="M21 44 q9 6 18 0 l-1 6 q-8 4 -16 0 z" fill="#2c2440" />
        {/* helmet with visor and antenna */}
        <path d="M21 36 q0 -13 9 -13 q10 0 10 13 q0 8 -9 9 q-10 0 -10 -9 z" fill="#1c2640" />
        <path d="M28 31 q8 -2 12 1 q0 6 -5 7 q-6 1 -7 -2 z" fill="#7cf0ff" className="tv-visor" />
        <path d="M30 32 q4 -1 7 0.5" stroke="#ffffff" strokeWidth="0.8" opacity="0.8" />
        <path d="M24 24 l-3 -6" stroke="#4a5d80" strokeWidth="1.5" />
        <circle cx="21" cy="17.5" r="1.4" fill="#c8ff3d" className="tv-glow" />
      </g>
      {/* front leg */}
      <g className="ex-leg ex-leg--f">
        <path d="M30 90 L30 127 L36 127 L36 90 Z" fill="#16203a" />
        <path d="M29 125 h12 v6 h-13 z" fill="#0f1628" />
        <path d="M29 130 h12" stroke="#7cf0ff" strokeWidth="1.2" className="tv-glow" />
        <path d="M33 104 v8" stroke="#7cf0ff" strokeWidth="0.8" opacity="0.6" />
      </g>
      {/* front arm with chrono-gauntlet */}
      <g className="ex-arm ex-arm--f">
        <path d="M34 50 q5 14 6 28 l-5 1 q-2 -14 -6 -27 z" fill="#25324f" />
        <rect x="34" y="72" width="8" height="6" rx="1.5" fill="#33415e" />
        <rect x="35.5" y="73.5" width="5" height="3" rx="1" fill="#7cf0ff" className="tv-glow" />
      </g>
      {/* hovering time orb */}
      <g className="tv-orb">
        <circle cx="47" cy="78" r="9" fill="url(#tv-core)" opacity="0.7" />
        <circle cx="47" cy="78" r="3" fill="#e8fdff" />
        <ellipse cx="47" cy="78" rx="6" ry="2" fill="none" stroke="#c8ff3d" strokeWidth="0.7" />
      </g>
    </svg>
  )
}

/** A swirling time portal in a doorway. */
function Portal({ spot, near, exiting, onClick }: { spot: ExplorerSpot; near: boolean; exiting: boolean; onClick: () => void }) {
  const p = spot.portal!
  return (
    <button
      className={`portal ${near ? 'portal--near' : ''} ${exiting ? 'portal--entering' : ''} portal--${spot.state}`}
      style={{ left: `${spot.x}%`, top: `${spot.y}%`, ['--pc' as string]: p.color, ['--hue' as string]: `${p.hue}deg` }}
      onClick={onClick}
      aria-label={spot.label}
    >
      <span className="portal-glow" aria-hidden="true" />
      <img className="portal-art" src="/scenes/portal.webp" alt="" aria-hidden="true" />
      <img className="portal-art portal-art--2" src="/scenes/portal.webp" alt="" aria-hidden="true" />
      <span className="portal-sparks" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <i key={i} style={{ left: `${15 + ((i * 37) % 70)}%`, animationDelay: `${-i * 0.6}s` }} />
        ))}
      </span>
      <span className="portal-plaque" aria-hidden="true">
        {p.name}
        {p.badge && <small>{p.badge}</small>}
      </span>
    </button>
  )
}

/**
 * Free exploration: the traveller walks anywhere on the floor of the painting (arrows / WASD / ZQSD, or click),
 * getting smaller toward the back for depth. Walk to a spot and press E (or click it) to use it.
 * Positions are % of the painting, so everything stays anchored to the scene.
 */
export function Explorer({ walk, spots, exiting, memoryKey, onActivate }: Props) {
  const { settings } = useSettings()
  const fig = useRef<HTMLDivElement>(null)
  const pos = useRef(lastPos.get(memoryKey) ?? { x: walk.start, y: walk.startY ?? walk.y - (walk.y - walk.yMin) * 0.25 })
  const target = useRef<{ x: number; y: number } | null>(null)
  const pending = useRef<string | null>(null)
  const keys = useRef({ l: false, r: false, u: false, d: false })
  const facing = useRef<1 | -1>(1)
  const [near, setNear] = useState<ExplorerSpot | null>(null)
  const nearRef = useRef<ExplorerSpot | null>(null)
  const touched = useRef<string | null>(null)
  const spotsRef = useRef(spots)
  const activate = useRef(onActivate)
  spotsRef.current = spots
  activate.current = onActivate

  const clamp = (x: number, y: number) => ({
    x: Math.max(walk.min, Math.min(walk.max, x)),
    y: Math.max(walk.yMin, Math.min(walk.y, y)),
  })

  const trigger = (id: string) => {
    const s = spotsRef.current.find((x) => x.id === id)
    if (!s) return
    if (s.state === 'locked') return sfx.bad()
    sfx.click()
    activate.current(id)
  }

  const goTo = (x: number, y: number, spotId: string | null) => {
    if (exiting) return
    const t = clamp(x, y)
    if (settings.reducedMotion) {
      pos.current = t
      if (spotId) trigger(spotId)
      return
    }
    target.current = t
    pending.current = spotId
  }

  const goToSpot = (s: ExplorerSpot) => {
    const sp = standPoint(walk, s)
    goTo(sp.x, sp.y, s.id)
  }

  // Movement loop.
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let stepAcc = 0
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      let vx = 0
      let vy = 0
      const kx = (keys.current.r ? 1 : 0) - (keys.current.l ? 1 : 0)
      const ky = (keys.current.d ? 1 : 0) - (keys.current.u ? 1 : 0)
      // Further away = slower on screen (perspective).
      const speed = SPEED * (0.55 + 0.45 * depth(walk, pos.current.y))
      if (exiting) {
        // stepping into the portal: no movement
      } else if (kx || ky) {
        const n = Math.hypot(kx, ky)
        vx = (kx / n) * speed
        vy = (ky / n) * speed * 0.6
        target.current = null
        pending.current = null
      } else if (target.current) {
        const dx = target.current.x - pos.current.x
        const dy = target.current.y - pos.current.y
        const d = Math.hypot(dx, dy)
        if (d < 0.5) {
          pos.current = { ...target.current }
          target.current = null
          const id = pending.current
          pending.current = null
          if (id) trigger(id)
        } else {
          const s = Math.min(speed, d * 6 + 4)
          vx = (dx / d) * s
          vy = (dy / d) * s
        }
      }
      pos.current = clamp(pos.current.x + vx * dt, pos.current.y + vy * dt)
      lastPos.set(memoryKey, pos.current)
      const moving = Math.abs(vx) + Math.abs(vy) > 0.01
      if (Math.abs(vx) > 0.5) facing.current = vx > 0 ? 1 : -1
      if (moving) {
        stepAcc += Math.hypot(vx, vy) * dt
        if (stepAcc > 4) {
          stepAcc = 0
          sfx.step()
        }
      }
      const el = fig.current
      if (el) {
        const z = depth(walk, pos.current.y)
        el.style.left = `${pos.current.x}%`
        el.style.top = `${pos.current.y}%`
        el.style.height = `${walk.h * (walk.far + (1 - walk.far) * z)}%`
        el.style.zIndex = String(3 + Math.round(z * 10))
        el.dataset.walking = moving ? 'true' : 'false'
        el.style.setProperty('--face', String(facing.current))
        // Portrait screens: keep the traveller in view by panning the painting.
        const pan = el.closest('.sv-pan') as HTMLElement | null
        if (pan && pan.scrollWidth > pan.clientWidth) {
          const want = (pos.current.x / 100) * pan.scrollWidth - pan.clientWidth / 2
          pan.scrollLeft += (want - pan.scrollLeft) * 0.12
        }
      }
      // Nearest usable spot, measured from where one would stand to use it.
      let best: ExplorerSpot | null = null
      let bd = 7
      for (const s of spotsRef.current) {
        const sp = standPoint(walk, s)
        const d = Math.hypot(sp.x - pos.current.x, (sp.y - pos.current.y) * 0.6)
        if (d < bd) {
          bd = d
          best = s
        }
      }
      // Portals: walking into one goes through it (no key needed), once.
      if (best?.portal && bd < 2.2 && !exiting && touched.current !== best.id && best.state !== 'locked') {
        touched.current = best.id
        trigger(best.id)
      }
      if (!best || bd > 4) touched.current = null
      if (best?.id !== nearRef.current?.id) {
        nearRef.current = best
        setNear(best)
        if (best && best.state !== 'locked') sfx.hover()
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walk, exiting, memoryKey])

  // Keyboard: arrows, WASD and ZQSD.
  useEffect(() => {
    const map: Record<string, 'l' | 'r' | 'u' | 'd'> = {
      arrowleft: 'l',
      a: 'l',
      q: 'l',
      arrowright: 'r',
      d: 'r',
      arrowup: 'u',
      w: 'u',
      z: 'u',
      arrowdown: 'd',
      s: 'd',
    }
    const isField = (e: KeyboardEvent) => (e.target as HTMLElement).closest('input, textarea, select, dialog')
    const down = (e: KeyboardEvent) => {
      if (isField(e)) return
      const k = e.key.toLowerCase()
      if (map[k]) {
        keys.current[map[k]] = true
        e.preventDefault()
      } else if (nearRef.current && (k === 'e' || (k === 'enter' && !(e.target as HTMLElement).closest('button')))) {
        e.preventDefault()
        trigger(nearRef.current.id)
      }
    }
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (map[k]) keys.current[map[k]] = false
    }
    const blur = () => (keys.current = { l: false, r: false, u: false, d: false })
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      {/* Click anywhere: walk there (clicks above the floor go to the back of the floor). */}
      <div
        className="ex-floor"
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          goTo(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100, null)
        }}
        aria-hidden="true"
      />
      {spots.map((s) =>
        s.portal ? (
          <Portal key={s.id} spot={s} near={near?.id === s.id} exiting={exiting === s.id} onClick={() => goToSpot(s)} />
        ) : exiting ? null : (
          <Hotspot
            key={s.id}
            spot={s}
            label={s.label}
            state={near?.id === s.id && s.state !== 'locked' ? 'next' : s.state}
            onClick={() => goToSpot(s)}
            silent
          />
        ),
      )}
      <div ref={fig} className={`ex ${exiting ? 'ex--exiting' : ''}`} aria-hidden="true">
        <span className="ex-shadow" />
        <Traveller />
        {near && !exiting && (
          <button className={`ex-prompt ${near.state === 'locked' ? 'ex-prompt--locked' : ''}`} tabIndex={-1} onClick={() => trigger(near.id)}>
            <kbd>E</kbd> {near.state === 'locked' ? `${near.label} · verrouillé` : near.label}
          </button>
        )}
      </div>
    </>
  )
}
