import { useState } from 'react'
import type { Room } from '../engine/types'
import { useNarration } from '../lib/speech'

interface Props {
  room: Room
  onFinish: () => void
}

/** Door 1: storytelling of real achievements 2006–2026, ending with the challenge to the player. */
export function IntroDoor({ room, onFinish }: Props) {
  const scenes = room.intro.scenes
  const [step, setStep] = useState(0)
  const isHook = step === scenes.length
  const scene = scenes[step]

  useNarration(isHook ? room.intro.hook : `${scene.year}. ${scene.title}. ${scene.text}`)

  return (
    <div className="door-content">
      <p className="eyebrow">Porte 1 · Souvenirs réels · {room.intro.range}</p>
      <div className="progress-dots" aria-hidden="true">
        {[...scenes, null].map((_, i) => (
          <span key={i} className={i === step ? 'dot dot--on' : i < step ? 'dot dot--done' : 'dot'} />
        ))}
      </div>

      <div className="scene" key={step} aria-live="polite">
        {isHook ? (
          <>
            <p className="scene-year">2026 → 2046</p>
            <p className="hook">{room.intro.hook}</p>
            <p className="muted">
              Trois portes vers le futur t'attendent. Tes souvenirs de 2046 s'effacent : à chaque porte, complète
              le souvenir brouillé. Chaque choix change la suite de l'histoire.
            </p>
          </>
        ) : (
          <>
            <p className="scene-year">{scene.year}</p>
            <h3 className="scene-title">{scene.title}</h3>
            <p>{scene.text}</p>
          </>
        )}
      </div>

      <p className="sr-only">
        Étape {step + 1} sur {scenes.length + 1}
      </p>
      <div className="actions">
        <button className="btn btn--ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0}>
          ← Précédent
        </button>
        {isHook ? (
          <button className="btn btn--primary" onClick={onFinish}>
            J'accepte le défi : vers 2030 →
          </button>
        ) : (
          <button className="btn btn--primary" onClick={() => setStep((s) => s + 1)}>
            Suivant →
          </button>
        )}
      </div>
    </div>
  )
}
