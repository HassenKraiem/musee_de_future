import { ROOMS } from '../content'
import type { RoomProgress } from '../engine/types'
import { doorStates, emptyProgress } from '../engine/resolve'
import { useNarration } from '../lib/speech'
import { Gallery } from './Gallery'

interface Props {
  progress: Record<string, RoomProgress>
  onEnter: (roomId: string) => void
}

const WELCOME =
  "Bienvenue au Musée des Futurs. Tu reviens de 2046, mais tes souvenirs s'effacent déjà. Entre dans une salle pour revivre les réussites de l'Humanité, de 2006 à aujourd'hui, puis reconstruis le futur que tu as aperçu."

export function Lobby({ progress, onEnter }: Props) {
  useNarration(WELCOME)
  return (
    <div className="panel panel--lobby">
      <p className="eyebrow">Nuit de l'Info 2026 · 20ème édition</p>
      <h1 className="title">
        Musée des <span className="title-accent">Futurs</span>
      </h1>
      <p className="lead">{WELCOME}</p>

      <h2 className="section-title">Les salles</h2>
      <ul className="room-list">
        {ROOMS.map((room) => {
          const p = progress[room.id] ?? emptyProgress()
          const done = doorStates(p).filter((s) => s === 'done').length
          return (
            <li key={room.id}>
              <button className="room-card" style={{ ['--room' as string]: room.color }} onClick={() => onEnter(room.id)}>
                <span className="room-emoji" aria-hidden="true">
                  {room.emoji}
                </span>
                <span className="room-text">
                  <span className="room-title">{room.title}</span>
                  <span className="room-tagline">{room.tagline}</span>
                </span>
                <span className="room-progress" aria-label={`${done} portes sur 5 franchies`}>
                  {p.endingId ? '✦ Exposé' : `${done}/5`}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <Gallery progress={progress} />
    </div>
  )
}
