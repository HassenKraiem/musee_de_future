import { useEffect, useRef } from 'react'
import { glitchBurst, memoryRestored } from '../lib/sound'

export type GlitchKind = 'decision' | 'success' | 'failure'

interface Props {
  src: string
  label: string
  kind: GlitchKind
  /** No glitch at all (reduced motion). */
  calm?: boolean
  /** The file could not be loaded (missing). */
  onError?: () => void
}

const W = 960
const H = 540

/**
 * Plays a video through a canvas and adds live glitches on top (the video files are not modified):
 * RGB channel split, sliding horizontal slices, colour bars, flicker and scanlines.
 * decision = frequent "corrupted memory" bursts · success = strong at first, then the memory clears ·
 * failure = colder, recurring bursts.
 */
export function GlitchVideo({ src, label, kind, calm, onError }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const c = canvas.current!
    const v = video.current!
    const g = c.getContext('2d')!
    const tint = document.createElement('canvas')
    tint.width = W
    tint.height = H
    const tg = tint.getContext('2d')!
    let raf = 0
    let burstUntil = 0
    let nextBurst = performance.now() + 300
    const start = performance.now()
    let restored = false
    let openingCrackle = false

    const channel = (color: string, dx: number) => {
      tg.globalCompositeOperation = 'source-over'
      tg.drawImage(v, 0, 0, W, H)
      tg.globalCompositeOperation = 'multiply'
      tg.fillStyle = color
      tg.fillRect(0, 0, W, H)
      g.drawImage(tint, dx, 0)
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (v.readyState < 2) return
      const t = (now - start) / 1000

      // How strong the glitch is right now.
      let level = 0
      if (!calm) {
        if (kind === 'success') {
          level = Math.max(0, 1 - t / 1.1)
          // Sound: a crackle as the memory opens, then a chime when it comes into focus.
          if (!openingCrackle && v.currentTime > 0) {
            openingCrackle = true
            glitchBurst(1)
          }
          if (!restored && openingCrackle && level === 0) {
            restored = true
            memoryRestored()
          }
        }
        if (now > nextBurst) {
          const dur = kind === 'decision' ? 220 + Math.random() * 380 : 120 + Math.random() * 220
          burstUntil = now + dur
          if (!v.paused && !v.ended) glitchBurst(kind === 'decision' ? 0.7 : 0.55, kind === 'failure')
          nextBurst = burstUntil + (kind === 'decision' ? 200 + Math.random() * 500 : kind === 'failure' ? 700 + Math.random() * 1400 : 1e9)
        }
        if (now < burstUntil) level = Math.max(level, kind === 'decision' ? 0.85 : 0.6)
        if (kind === 'decision') level = Math.max(level, 0.25) // always slightly unstable
      }

      g.globalCompositeOperation = 'source-over'
      g.globalAlpha = 1
      if (level > 0.3) {
        // RGB split: draw the three channels shifted and add them together.
        const s = 4 + level * 14
        g.fillStyle = '#000'
        g.fillRect(0, 0, W, H)
        g.globalCompositeOperation = 'lighter'
        channel('#ff0000', -s)
        channel('#00ff00', 0)
        channel('#0000ff', s)
        g.globalCompositeOperation = 'source-over'
      } else {
        g.drawImage(v, 0, 0, W, H)
      }

      if (level > 0.2) {
        // Sliding slices of the picture.
        const n = Math.floor(2 + level * 7)
        for (let i = 0; i < n; i++) {
          const y = Math.random() * H
          const h = 4 + Math.random() * 40 * level
          const dx = (Math.random() - 0.5) * 120 * level
          g.drawImage(c, 0, y, W, h, dx, y, W, h)
        }
        // Colour bars.
        const cold = kind === 'failure'
        for (let i = 0; i < Math.floor(level * 5); i++) {
          g.fillStyle = Math.random() > 0.5 ? (cold ? 'rgba(0,220,255,0.35)' : 'rgba(255,40,210,0.35)') : cold ? 'rgba(140,170,255,0.3)' : 'rgba(0,240,255,0.3)'
          g.fillRect(Math.random() * W * 0.6, Math.random() * H, 80 + Math.random() * 300, 2 + Math.random() * 10)
        }
        // Flicker.
        if (Math.random() < level * 0.3) {
          g.fillStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.12})`
          g.fillRect(0, 0, W, H)
        }
      }

      if (!calm && (kind !== 'success' || level > 0)) {
        // Scanlines + cold tint for failures.
        g.fillStyle = 'rgba(0,0,0,0.12)'
        for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1)
        if (kind === 'failure') {
          g.fillStyle = 'rgba(40,70,120,0.18)'
          g.fillRect(0, 0, W, H)
        }
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [src, kind, calm])

  return (
    <>
      <video ref={video} src={src} muted playsInline autoPlay={!calm} controls={false} preload="auto" crossOrigin="anonymous" onError={onError} style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} />
      <canvas ref={canvas} width={W} height={H} role="img" aria-label={label} onClick={() => video.current?.play()} />
    </>
  )
}
