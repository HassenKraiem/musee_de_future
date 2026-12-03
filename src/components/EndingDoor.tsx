import { useEffect } from 'react'
import type { Room, RoomProgress } from '../engine/types'
import { resolveEnding, resolvePath, score } from '../engine/resolve'
import { saveRun } from '../lib/supabase'
import { useNarration } from '../lib/speech'

interface Props {
  room: Room
  progress: RoomProgress
  onSave: (endingId: string) => void
  onReplay: () => void
  onLobby: () => void
}

export function EndingDoor({ room, progress, onSave, onReplay, onLobby }: Props) {
  const ending = resolveEnding(room, progress)
  const s = score(room, progress)
  const path = resolvePath(room, progress.choices)
  const lost = s === 0

  useEffect(() => {
    if (progress.endingId) return
    onSave(ending.id)
    saveRun(room.id, progress.choices, s, ending.id)
    // Run once when the ending is first reached.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useNarration(`2046. ${ending.title}. ${ending.text}`)

  return (
    <div className="door-content">
      <p className="eyebrow">Porte finale · 2046</p>
      <p className="scene-year scene-year--future">2046</p>
      <div className={`exhibit ${lost ? 'exhibit--lost' : ''}`} style={{ ['--room' as string]: room.color }}>
        <p className="exhibit-score" aria-label={`${s} avancées sur 3`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={i < s ? 'star star--on' : 'star'} aria-hidden="true">
              ✦
            </span>
          ))}
        </p>
        <h3 className="scene-title">{ending.title}</h3>
        <p>{ending.text}</p>
      </div>

      <details className="recap">
        <summary>Ton chemin vers 2046</summary>
        <ol>
          {path.map((step, i) =>
            step.choice ? (
              <li key={i}>
                <strong>{room.doors[i].year}</strong> : {step.choice.outcome.title}{' '}
                <span className={step.choice.good ? 'tag tag--good' : 'tag tag--bad'}>
                  {step.choice.good ? 'avancée' : 'crise'}
                </span>
              </li>
            ) : null,
          )}
        </ol>
      </details>

      {!lost && <p className="muted">Ce futur est désormais exposé dans ta Galerie des futurs, dans le hall du musée.</p>}
      <div className="actions">
        <button className="btn btn--ghost" onClick={onReplay}>
          {lost ? 'Retenter ma chance' : 'Explorer un autre futur'}
        </button>
        <button className="btn btn--primary" onClick={onLobby}>
          Retour au hall du musée
        </button>
      </div>
    </div>
  )
}
