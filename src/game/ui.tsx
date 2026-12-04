import { useEffect, useState, type ReactNode } from 'react'
import { useSettings } from '../lib/settings'
import { GlitchVideo } from './GlitchVideo'
import { sfx } from '../lib/sound'
import type { Spot } from './scenes'

/** A glowing object in the painting the player can examine. */
export function Hotspot({
  spot,
  label,
  state = 'open',
  onClick,
  silent,
}: {
  spot: Spot
  label: string
  state?: 'open' | 'next' | 'done' | 'locked'
  onClick: () => void
  /** The explorer walks there first and handles sounds and locks on arrival. */
  silent?: boolean
}) {
  return (
    <button
      className={`hs hs--${state}`}
      style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
      onClick={() => {
        if (silent) return onClick()
        if (state === 'locked') return sfx.bad()
        sfx.click()
        onClick()
      }}
      onMouseEnter={() => !silent && state !== 'locked' && sfx.hover()}
      aria-disabled={state === 'locked'}
      aria-label={`${label}${state === 'locked' ? ' (verrouillé)' : state === 'done' ? ' (déjà exploré)' : ''}`}
    >
      <span className="hs-ring" aria-hidden="true" />
      <span className="hs-core" aria-hidden="true">
        {state === 'locked' ? '🔒' : state === 'done' ? '✓' : ''}
      </span>
      <span className="hs-label" aria-hidden="true">
        {label}
      </span>
    </button>
  )
}

function useTypewriter(text: string, instant: boolean) {
  const [n, setN] = useState(instant ? text.length : 0)
  useEffect(() => {
    if (instant) return setN(text.length)
    setN(0)
    let i = 0
    const t = window.setInterval(() => {
      i += 2
      setN(i)
      if (i % 6 === 0) sfx.type()
      if (i >= text.length) window.clearInterval(t)
    }, 24)
    return () => window.clearInterval(t)
  }, [text, instant])
  return { shown: text.slice(0, n), done: n >= text.length, skip: () => setN(text.length) }
}

/**
 * The storyteller's box, at the bottom of the scene (adventure-game style): speaker, typewritten text,
 * then either "continue" or interactive content (choices). Clicking while typing reveals the full text.
 */
export function Narration({
  speaker = 'Mémo, l’archiviste',
  kicker,
  title,
  text,
  children,
  onNext,
  nextLabel = 'Continuer',
  compact,
}: {
  speaker?: string
  kicker?: string
  title?: string
  text: string
  children?: ReactNode
  onNext?: () => void
  nextLabel?: string
  /** Small speech bubble at the top while exploring (Enter is then left to the explorer). */
  compact?: boolean
}) {
  const { settings } = useSettings()
  const { shown, done, skip } = useTypewriter(text, settings.reducedMotion)
  // Hint bubbles (compact) can be dismissed; a new hint (new key) shows again.
  const [closed, setClosed] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (compact) return
      if ((e.key === 'Enter' || e.key === ' ') && !(e.target as HTMLElement).closest('button')) {
        e.preventDefault()
        if (!done) skip()
        else onNext?.()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done, skip, onNext, compact])

  if (closed) return null
  return (
    <section className={`narr ${compact ? 'narr--top' : ''}`} aria-live="polite" onClick={() => !done && skip()}>
      <div className="narr-frame">
        {compact && (
          <button
            className="narr-close"
            onClick={(e) => {
              e.stopPropagation()
              setClosed(true)
            }}
            aria-label="Masquer ce message"
            title="Masquer"
          >
            ✕
          </button>
        )}
        <p className="narr-speaker">
          <span className="narr-seal" aria-hidden="true" />
          {speaker}
        </p>
        {kicker && <p className="narr-kicker">{kicker}</p>}
        {title && <h2 className="narr-title">{title}</h2>}
        <p className="sr-only">{text}</p>
        <p className="narr-text" aria-hidden="true">
          {shown}
          {!done && <span className="narr-caret">▍</span>}
        </p>
        {done && children}
        {done && onNext && (
          <button className="narr-next" onClick={onNext} autoFocus>
            {nextLabel} <span aria-hidden="true">▸</span>
          </button>
        )}
      </div>
    </section>
  )
}

/** Large chapter title over the scene, fading in and out. */
export function ChapterTitle({ kicker, title, sub }: { kicker?: string; title: string; sub?: string }) {
  return (
    <div className="chapter-card" aria-hidden="true">
      {kicker && <p className="cc-kicker">{kicker}</p>}
      <p className="cc-title">{title}</p>
      <span className="cc-rule" />
      {sub && <p className="cc-sub">{sub}</p>}
    </div>
  )
}

/** An old photograph pinned in the scene (archive picture for real events). */
export function PinnedPhoto({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  return (
    <figure className="pinned" key={src}>
      <img src={src} alt={alt} />
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

/** An animated memory scene (GIF) shown above the storyteller box. Restarts whenever the source changes. */
export function MemoryFilm(props: { src: string; alt: string }) {
  // Remount per file so a missing one doesn't hide the next.
  return <MemoryFilmInner key={props.src} {...props} />
}

function MemoryFilmInner({ src, alt }: { src: string; alt: string }) {
  const { settings } = useSettings()
  const [missing, setMissing] = useState(false)
  if (missing) return null
  const video = /\.(mp4|webm)$/i.test(src)
  return (
    <figure className="film" key={src}>
      {video ? (
        // Live glitch layer over the video (files untouched); muted so browsers allow autoplay.
        <GlitchVideo
          src={src}
          label={alt}
          kind={/-(success|salvation)\./.test(src) ? 'success' : /-(failure|destruction)\./.test(src) ? 'failure' : 'decision'}
          calm={settings.reducedMotion}
          onError={() => setMissing(true)}
        />
      ) : (
        <img src={src} alt={alt} onError={() => setMissing(true)} />
      )}
    </figure>
  )
}
