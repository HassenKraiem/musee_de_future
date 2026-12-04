import { useEffect, useState } from 'react'
import { useSettings } from '../lib/settings'
import { sfx, startAmbient } from '../lib/sound'
import { YearCounter } from '../components/YearCounter'
import { SceneView } from './SceneView'
import { LOBBY, type Grade } from './scenes'
import { ChapterTitle, Narration } from './ui'

/**
 * Opening, as told in the subject: in the deserted museum, a strange machine answers a prompt,
 * throws you twenty years ahead, lets you glimpse 2046, then a temporal error sends you back to 2026.
 * Uses the team's own rotunda painting (the attic placeholder can't be published).
 */
type Phase = 'start' | 'title' | 'prompt' | 'warp' | 'visions' | 'error' | 'back'
const AUTO: Partial<Record<Phase, number>> = { title: 4200, warp: 3200, error: 2400 }
const PROMPT = "Montre-moi l'Humanité dans vingt ans"
const VISIONS = [
  'La fusion nucléaire éclaire les villes.',
  'Des pas humains sur le sol de Mars.',
  'Les océans grouillent de nouveau de vie.',
  'Les maladies rares appartiennent au passé.',
]

export function Prologue({ onDone }: { onDone: () => void }) {
  const { settings } = useSettings()
  const auto = !settings.reducedMotion
  const [phase, setPhase] = useState<Phase>('start')
  const [typed, setTyped] = useState('')
  const [vision, setVision] = useState(0)

  useEffect(() => {
    const d = AUTO[phase]
    if (!auto || !d) return
    const next: Phase = phase === 'title' ? 'prompt' : phase === 'warp' ? 'visions' : 'back'
    const t = window.setTimeout(() => setPhase(next), d)
    return () => window.clearTimeout(t)
  }, [phase, auto])

  useEffect(() => {
    if (phase !== 'prompt') return
    if (!auto) return setTyped(PROMPT)
    let i = 0
    const t = window.setInterval(() => {
      i++
      setTyped(PROMPT.slice(0, i))
      sfx.type()
      if (i >= PROMPT.length) window.clearInterval(t)
    }, 110)
    return () => window.clearInterval(t)
  }, [phase, auto])

  useEffect(() => {
    if (phase === 'warp') sfx.warp()
    if (phase === 'error') {
      sfx.glitch()
      sfx.rewind()
    }
    if (phase === 'back') sfx.reveal()
  }, [phase])

  const grade: Grade =
    phase === 'warp' || phase === 'visions' ? 'golden' : phase === 'error' ? 'ruin' : phase === 'prompt' ? 'night' : 'warm'

  return (
    <div className={`prologue2 prologue2--${phase}`} role="dialog" aria-modal="true" aria-label="Introduction">
      {/* The rotunda without the walking layer; the camera pushes toward the central machine when it is used. */}
      <SceneView scene={LOBBY} grade={grade} glitch={phase === 'error'} focus={phase === 'prompt' || phase === 'warp' ? { x: 50, y: 62 } : null} />

      {phase === 'start' && (
        <div className="pro2-start">
          <p className="cc-kicker">Nuit de l'Info 2026 · 20ème édition</p>
          <h1 className="pro2-title">Le Musée des Futurs</h1>
          <p className="pro2-lead">Un jeu narratif. Active le son pour une meilleure immersion.</p>
          <button
            className="narr-btn narr-btn--primary narr-btn--big"
            autoFocus
            onClick={() => {
              sfx.click()
              if (settings.sound) startAmbient()
              setPhase('title')
            }}
          >
            Commencer l'histoire
          </button>
        </div>
      )}

      {phase === 'title' && <ChapterTitle kicker="Jeudi 3 décembre 2026 · 16h39" title="Quelques minutes avant la Nuit de l'Info" sub="Au centre du Musée des Futurs, une étrange machine attend une question…" />}

      {phase === 'prompt' && (
        <>
          <div className="pro2-paper" aria-live="polite">
            <p className="pro2-machine">— La Machine aux Souvenirs —</p>
            <p>Quel futur veux-tu voir ?</p>
            <p className="pro2-typed">
              {typed}
              <span className="narr-caret">▍</span>
            </p>
          </div>
          {typed === PROMPT && (
            <Narration speaker="La machine" text="Le portail se met à tourner de plus en plus vite. Une lumière aveuglante t'aspire…" onNext={() => setPhase('warp')} nextLabel="Traverser la lumière" />
          )}
        </>
      )}

      {phase === 'warp' && (
        <div className="pro2-warp" aria-hidden="true">
          <div className="pro2-clock">
            <span className="hand hand--h" />
            <span className="hand hand--m" />
          </div>
          <YearCounter from={2026} to={2046} duration={auto ? 2600 : 0} className="pro2-year" />
        </div>
      )}

      {phase === 'visions' && (
        <Narration
          speaker="2046"
          kicker="Des visions du futur"
          title={VISIONS[vision]}
          text="Malgré des évènements parfois terribles, l'Humanité a trouvé un moyen de vivre et de se développer de manière intelligente."
          nextLabel={vision < VISIONS.length - 1 ? 'Vision suivante' : 'Rester en 2046…'}
          onNext={() => (vision < VISIONS.length - 1 ? setVision(vision + 1) : setPhase('error'))}
        />
      )}

      {phase === 'error' && <ChapterTitle kicker="Erreur temporelle" title="Retour forcé vers 2026" />}

      {phase === 'back' && (
        <Narration
          text="Salut ! Je suis Mémo, l'archiviste du Musée des Futurs. C'est ma machine qui t'a envoyé en 2046… oups. Tes souvenirs du futur s'effacent déjà. Viens au musée : aide-moi à les retrouver avant qu'il ne soit trop tard !"
          nextLabel="Entrer dans le musée"
          onNext={onDone}
        />
      )}

      {phase !== 'back' && (
        <button className="pro2-skip" onClick={onDone}>
          Passer l'introduction
        </button>
      )}
      {!auto && AUTO[phase] && (
        <button className="pro2-next narr-btn narr-btn--primary" onClick={() => setPhase(phase === 'title' ? 'prompt' : phase === 'warp' ? 'visions' : 'back')}>
          Suivant
        </button>
      )}
    </div>
  )
}
