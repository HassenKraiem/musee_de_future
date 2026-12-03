import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSettings } from '../lib/settings'
import type { Grade, Scene } from './scenes'

interface Props {
  scene: Scene
  grade?: Grade
  /** Corrupted memory: RGB split and flicker on the painting. */
  glitch?: boolean
  /** Slow camera push toward a point of the painting (percent coordinates). */
  focus?: { x: number; y: number } | null
  /** Hotspots, positioned in % of the painting. */
  children?: ReactNode
}

/** Dust motes drifting in the light (canvas, very light on the CPU). */
function Dust({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c || !active) return
    const g = c.getContext('2d')!
    let raf = 0
    const resize = () => {
      c.width = c.offsetWidth
      c.height = c.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)
    const motes = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.8,
      vx: (Math.random() - 0.5) * 0.00012,
      vy: -0.00004 - Math.random() * 0.0001,
      p: Math.random() * Math.PI * 2,
    }))
    const tick = (t: number) => {
      g.clearRect(0, 0, c.width, c.height)
      for (const m of motes) {
        m.x += m.vx + Math.sin(t * 0.0004 + m.p) * 0.00008
        m.y += m.vy
        if (m.y < -0.02) m.y = 1.02
        if (m.x < 0) m.x = 1
        if (m.x > 1) m.x = 0
        const a = 0.25 + 0.35 * Math.sin(t * 0.001 + m.p) ** 2
        g.fillStyle = `rgba(255, 236, 200, ${a})`
        g.beginPath()
        g.arc(m.x * c.width, m.y * c.height, m.r, 0, Math.PI * 2)
        g.fill()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [active])
  return <canvas ref={ref} className="sv-dust" aria-hidden="true" />
}

/**
 * A painted scene that fills the screen (cover), with living layers: slow camera drift, sunbeams,
 * flickering lamps, dust, fluttering pages, colour grade, vignette. Hotspot positions follow the painting.
 */
export function SceneView({ scene, grade = 'warm', glitch, focus, children }: Props) {
  const { settings } = useSettings()
  const motion = !settings.reducedMotion
  const [ar, setAr] = useState(16 / 9)
  const pan = useRef<HTMLDivElement>(null)

  // Portrait screens: the painting is wider than the screen, so the visitor can pan; start on the focus.
  useEffect(() => {
    const el = pan.current
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = ((focus?.x ?? 50) / 100) * el.scrollWidth - el.clientWidth / 2
  }, [focus, scene.image])

  return (
    <div className={`sv sv--${grade} ${glitch ? 'sv--glitch' : ''} ${motion ? 'sv--live' : ''}`} style={{ ['--ar' as string]: ar }}>
      <div className="sv-pan" ref={pan}>
        <div
          className="sv-stage"
          style={{
            ['--ay' as string]: `${scene.anchorY ?? 50}%`,
            ...(focus ? { transformOrigin: `${focus.x}% ${focus.y}%`, ['--zoom' as string]: 1.45 } : {}),
          }}
          data-focused={focus ? 'true' : 'false'}
        >
          <div className="sv-drift">
            <img
              className="sv-img"
              src={scene.image}
              alt={scene.alt}
              onLoad={(e) => setAr(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
            />
            {glitch && (
              <>
                <img className="sv-img sv-img--r" src={scene.image} alt="" aria-hidden="true" />
                <img className="sv-img sv-img--b" src={scene.image} alt="" aria-hidden="true" />
              </>
            )}
            {scene.overlays?.map((o, i) => (
              <img
                key={i}
                className="sv-overlay"
                src={o.image}
                alt=""
                aria-hidden="true"
                style={{ left: `${o.x}%`, top: `${o.y}%`, width: `${o.w}%`, animationDuration: o.spin ? `${o.spin}s` : undefined }}
                data-spin={o.spin ? 'true' : 'false'}
              />
            ))}
            {scene.tint && <div className="sv-tint" style={{ background: scene.tint }} aria-hidden="true" />}
            <div className="sv-rays" aria-hidden="true">
              {scene.rays.map((r, i) => (
                <span
                  key={i}
                  className="sv-ray"
                  style={{
                    left: `${r.x}%`,
                    top: `${r.y}%`,
                    width: `${r.width}%`,
                    height: `${r.length}%`,
                    transform: `translateX(-50%) rotate(${r.angle}deg)`,
                    animationDelay: `${-i * 2.3}s`,
                  }}
                />
              ))}
            </div>
            <div className="sv-lights" aria-hidden="true">
              {scene.lights.map((l, i) => (
                <span
                  key={i}
                  className="sv-light"
                  style={{
                    left: `${l.x}%`,
                    top: `${l.y}%`,
                    width: `${l.r * 2}%`,
                    ['--c' as string]: l.color,
                    animationDelay: `${-i * 0.37}s`,
                  }}
                />
              ))}
            </div>
            {scene.papers && motion && (
              <div
                className="sv-papers"
                style={{ left: `${scene.papers.x}%`, top: `${scene.papers.y}%`, width: `${scene.papers.w}%`, height: `${scene.papers.h}%` }}
                aria-hidden="true"
              >
                {Array.from({ length: 7 }, (_, i) => (
                  <span key={i} style={{ animationDelay: `${-i * 1.6}s`, left: `${(i * 37) % 80}%` }} />
                ))}
              </div>
            )}
          </div>
          <div className="sv-hotspots">{children}</div>
        </div>
      </div>
      <Dust active={motion} />
      <div className="sv-grade" aria-hidden="true" />
      <div className="sv-vignette" aria-hidden="true" />
      {scene.placeholder && <p className="sv-placeholder">Image provisoire</p>}
    </div>
  )
}
