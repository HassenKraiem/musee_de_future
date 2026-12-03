import { useEffect, useState } from 'react'
import { useSettings } from '../lib/settings'

const GLYPHS = '▓▒░█<>/\\|#%&*@$'

/** Scrambles `text` then decodes it letter by letter, like a memory coming back. */
function useDecode(text: string, enabled: boolean) {
  const [out, setOut] = useState('')
  useEffect(() => {
    if (!enabled) return
    let frame = 0
    const total = 24
    const id = window.setInterval(() => {
      frame++
      const revealed = Math.floor((frame / total) * text.length)
      setOut(
        text
          .split('')
          .map((ch, i) => (i < revealed || ch === ' ' ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]))
          .join(''),
      )
      if (frame >= total) window.clearInterval(id)
    }, 40)
    return () => window.clearInterval(id)
  }, [text, enabled])
  return enabled ? out : text
}

function Segment({ text, animate }: { text: string; animate: boolean }) {
  const decoded = useDecode(text, animate)
  return (
    <span className="glitch-seg" data-text={text}>
      {decoded}
    </span>
  )
}

interface Props {
  template: string
  /** Words shown in the gaps: null = gap still erased, otherwise preview or final words. */
  fills: (string | null)[]
  state: 'erased' | 'preview' | 'restored'
}

/**
 * Visual glitch is aria-hidden; screen readers get a clean sentence where gaps are announced as erased words.
 */
export function GlitchText({ template, fills, state }: Props) {
  const { settings } = useSettings()
  const animate = !settings.reducedMotion
  const parts = template.split(/(\{\d+\})/)

  const srText = parts
    .map((p) => {
      const m = p.match(/^\{(\d+)\}$/)
      if (!m) return p
      const word = fills[Number(m[1])]
      return state === 'erased' || !word ? ' [mot effacé] ' : word
    })
    .join('')

  return (
    <p className={`glitch glitch--${state}`}>
      <span className="sr-only">{srText}</span>
      <span aria-hidden="true">
        {parts.map((p, i) => {
          const m = p.match(/^\{(\d+)\}$/)
          if (!m) return <Segment key={i} text={p} animate={animate} />
          const word = fills[Number(m[1])]
          if (state === 'erased' || !word) {
            return (
              <span key={i} className="gap">
                ▓▓▓▓▓▓
              </span>
            )
          }
          return (
            <span key={i} className={`gap gap--filled gap--${state}`}>
              {word}
            </span>
          )
        })}
      </span>
    </p>
  )
}
