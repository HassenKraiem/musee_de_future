import { useEffect, useRef } from 'react'
import type { Action } from '../engine/gameState'
import type { DoorIndex, Room, RoomProgress } from '../engine/types'
import { doorStates, nextDoor } from '../engine/resolve'
import { EndingDoor } from './EndingDoor'
import { FutureDoor } from './FutureDoor'
import { IntroDoor } from './IntroDoor'

interface Props {
  room: Room
  progress: RoomProgress
  openDoor: DoorIndex | null
  dispatch: (a: Action) => void
}

function doorLabel(room: Room, i: number) {
  if (i === 0) return room.intro.range
  if (i === 4) return '2046'
  return String(room.doors[i - 1].year)
}

export function RoomView({ room, progress, openDoor, dispatch }: Props) {
  const states = doorStates(progress)
  const suggested = nextDoor(progress)
  const panelRef = useRef<HTMLHeadingElement>(null)

  // Move focus into the door panel when a door opens, so keyboard and screen-reader users follow along.
  useEffect(() => {
    if (openDoor !== null) panelRef.current?.focus()
  }, [openDoor])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openDoor !== null) dispatch({ type: 'closeDoor' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openDoor, dispatch])

  const open = (door: DoorIndex) => dispatch({ type: 'openDoor', door })

  return (
    <>
      <div className="panel panel--roombar" style={{ ['--room' as string]: room.color }}>
        <button className="btn btn--ghost btn--small" onClick={() => dispatch({ type: 'goLobby' })}>
          ← Hall du musée
        </button>
        <h1 className="room-heading">
          <span aria-hidden="true">{room.emoji}</span> Salle {room.title}
        </h1>
      </div>

      <nav className="panel panel--doors" aria-label="Portes de la salle" style={{ ['--room' as string]: room.color }}>
        <ol>
          {states.map((state, i) => (
            <li key={i}>
              <button
                className={`door-btn door-btn--${state} ${i === suggested && state === 'open' ? 'door-btn--next' : ''} ${openDoor === i ? 'door-btn--current' : ''}`}
                disabled={state === 'locked'}
                aria-current={openDoor === i ? 'step' : undefined}
                onClick={() => open(i as DoorIndex)}
              >
                <span className="door-year">{doorLabel(room, i)}</span>
                <span className="door-state">
                  {state === 'locked' ? '🔒 Verrouillée' : state === 'done' ? '✓ Franchie' : 'Ouvrir'}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {openDoor === null ? (
        <div className="panel panel--hint" role="status">
          <p>
            Choisis une porte pour voyager dans le temps
            {states[suggested] === 'open' ? ` : la porte ${doorLabel(room, suggested)} t'attend.` : '.'}
          </p>
          {states[suggested] === 'open' && (
            <button className="btn btn--primary" onClick={() => open(suggested)}>
              Ouvrir la porte {doorLabel(room, suggested)}
            </button>
          )}
        </div>
      ) : (
        <section
          className="panel panel--door"
          style={{ ['--room' as string]: room.color }}
          aria-labelledby="door-heading"
        >
          <div className="door-head">
            <h2 id="door-heading" tabIndex={-1} ref={panelRef}>
              Porte {doorLabel(room, openDoor)}
            </h2>
            <button className="btn btn--ghost btn--small" onClick={() => dispatch({ type: 'closeDoor' })}>
              Fermer <span className="sr-only">la porte</span> ✕
            </button>
          </div>

          {openDoor === 0 && (
            <IntroDoor
              room={room}
              onFinish={() => {
                dispatch({ type: 'finishIntro', roomId: room.id })
                dispatch({ type: 'openDoor', door: 1 })
              }}
            />
          )}
          {openDoor >= 1 && openDoor <= 3 && (
            <FutureDoor
              key={`${room.id}-${openDoor}-${progress.choices.length}`}
              room={room}
              progress={progress}
              doorIdx={openDoor - 1}
              onConfirm={(choice) => {
                dispatch({ type: 'choose', roomId: room.id, choice })
                dispatch({ type: 'openDoor', door: (openDoor + 1) as DoorIndex })
              }}
            />
          )}
          {openDoor === 4 && (
            <EndingDoor
              key={`${room.id}-${progress.choices.join('')}`}
              room={room}
              progress={progress}
              onSave={(endingId) => dispatch({ type: 'setEnding', roomId: room.id, endingId })}
              onReplay={() => {
                dispatch({ type: 'resetRoom', roomId: room.id })
                dispatch({ type: 'openDoor', door: 1 })
              }}
              onLobby={() => dispatch({ type: 'goLobby' })}
            />
          )}
        </section>
      )}
    </>
  )
}
