import { useEffect, useState } from 'react'
import { getRoom, ROOMS } from './content'
import { getProgress, useGame } from './engine/gameState'
import { resolveEnding } from './engine/resolve'
import { useSettings } from './lib/settings'
import { sfx, startAmbient, stopAmbient } from './lib/sound'
import { SettingsPanel } from './components/SettingsPanel'
import { Prologue } from './game/Prologue'
import { Lobby } from './game/Lobby'
import { Room } from './game/Room'
import { getRecentRuns, subscribeGallery, supabase, type GalleryEntry } from './lib/supabase'

const INTRO_KEY = 'musee-des-futurs:intro-seen'

function introSeen() {
  try {
    return localStorage.getItem(INTRO_KEY) === '1'
  } catch {
    return false
  }
}

type View = { screen: 'prologue' } | { screen: 'lobby' } | { screen: 'room'; roomId: string }

export default function App() {
  const [state, dispatch] = useGame()
  const { settings, update } = useSettings()
  const [view, setView] = useState<View>(() => (introSeen() ? { screen: 'lobby' } : { screen: 'prologue' }))
  const [entering, setEntering] = useState<string | null>(null)
  const [fade, setFade] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [galleryOpen, setGalleryOpen] = useState(false)
  // Reset confirmation (game-styled), and a counter that remounts the room after a room reset.
  const [confirm, setConfirm] = useState<null | 'room' | 'all'>(null)
  const [roomRun, setRoomRun] = useState(0)
  const [recent, setRecent] = useState<GalleryEntry[]>([])

  // Live feed of other visitors' 2046 futures (Supabase, optional: hidden when not configured).
  useEffect(() => {
    if (!galleryOpen || !supabase) return
    getRecentRuns(6).then(setRecent)
    return subscribeGallery((run) => setRecent((r) => [run, ...r].slice(0, 6)))
  }, [galleryOpen])

  // Browsers only allow audio after a user gesture.
  useEffect(() => {
    if (!settings.sound) return stopAmbient()
    const start = () => startAmbient()
    window.addEventListener('pointerdown', start, { once: true })
    window.addEventListener('keydown', start, { once: true })
    return () => {
      window.removeEventListener('pointerdown', start)
      window.removeEventListener('keydown', start)
    }
  }, [settings.sound])

  /** Scene change: push the camera toward the door, then a warm light carries us into the next room. */
  const go = (next: View, door?: string) => {
    const delay = settings.reducedMotion ? 0 : 1000
    if (door) setEntering(door)
    sfx.door()
    window.setTimeout(() => setFade(true), delay * 0.55)
    window.setTimeout(() => {
      setView(next)
      setEntering(null)
    }, delay)
    window.setTimeout(() => setFade(false), delay + 450)
  }

  const endPrologue = () => {
    try {
      localStorage.setItem(INTRO_KEY, '1')
    } catch {
      // ignore
    }
    go({ screen: 'lobby' })
  }

  const done = ROOMS.filter((r) => state.progress[r.id]?.endingId)

  return (
    <>
      <main className="game">
        <h1 className="sr-only">Le Musée des Futurs, un jeu narratif</h1>
        {view.screen === 'prologue' && <Prologue onDone={endPrologue} />}
        {view.screen === 'lobby' && (
          <Lobby progress={state.progress} entering={entering} onEnter={(id) => go({ screen: 'room', roomId: id }, id)} />
        )}
        {view.screen === 'room' && (
          <Room
            key={view.roomId}
            resetToken={roomRun}
            room={getRoom(view.roomId)}
            progress={getProgress(state, view.roomId)}
            dispatch={dispatch}
            onLobby={() => go({ screen: 'lobby' })}
          />
        )}
      </main>

      {view.screen !== 'prologue' && (
        <nav className="hud2" aria-label="Menu">
          {view.screen === 'room' ? (
            <span className="hud2-left">
              <button className="hud2-btn" onClick={() => go({ screen: 'lobby' })}>
                <span aria-hidden="true">←</span> Le hall
              </button>
              {(() => {
                const p = getProgress(state, view.roomId)
                return p.choices.length > 0 || !!p.endingId ? (
                  <button className="hud2-btn hud2-btn--quiet" onClick={() => setConfirm('room')}>
                    <span aria-hidden="true">↺</span> Recommencer la salle
                  </button>
                ) : null
              })()}
            </span>
          ) : (
            <button className="hud2-btn" onClick={() => setGalleryOpen(true)}>
              Galerie des futurs · {done.length}/4
            </button>
          )}
          <span className="hud2-right">
            <button
              className="hud2-icon"
              onClick={() => update({ sound: !settings.sound })}
              aria-pressed={settings.sound}
              aria-label={settings.sound ? 'Couper le son' : 'Activer le son'}
            >
              {settings.sound ? '♪' : '✕'}
            </button>
            <button className="hud2-icon" onClick={() => setSettingsOpen(true)} aria-label="Accessibilité et réglages">
              ⚙
            </button>
          </span>
        </nav>
      )}

      {fade && <div className="scene-fade" aria-hidden="true" />}

      {galleryOpen && (
        <div className="gallery2" role="dialog" aria-modal="true" aria-labelledby="g2-title" onClick={() => setGalleryOpen(false)}>
          <div className="gallery2-sheet" onClick={(e) => e.stopPropagation()}>
            <h2 id="g2-title">Galerie des futurs</h2>
            <p className="gallery2-sub">Chaque salle terminée expose le futur de 2046 que tu as reconstruit.</p>
            <ul>
              {ROOMS.map((r) => {
                const p = getProgress(state, r.id)
                return (
                  <li key={r.id}>
                    <span className="g2-room">{r.title}</span>
                    <span className="g2-end">{p.endingId ? resolveEnding(r, p).title : 'Cadre vide : salle à explorer'}</span>
                  </li>
                )
              })}
            </ul>
            {recent.length > 0 && (
              <>
                <h3 className="g2-live">En direct : les futurs des autres visiteurs</h3>
                <ul aria-live="polite">
                  {recent.map((run) => {
                    const room = ROOMS.find((r) => r.id === run.room_id)
                    const end = room?.endings.find((e) => e.id === run.ending_id)
                    return (
                      <li key={run.id} className="g2-other">
                        <span className="g2-room">{room?.title ?? run.room_id}</span>
                        <span className="g2-end">{end?.title ?? run.ending_id}</span>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
            <div className="narr-actions">
              <button className="narr-btn narr-btn--danger" onClick={() => setConfirm('all')}>
                ↺ Nouvelle partie
              </button>
              <button
                className="narr-btn"
                onClick={() => {
                  setGalleryOpen(false)
                  setView({ screen: 'prologue' })
                }}
              >
                Revoir l'introduction
              </button>
              <button className="narr-btn narr-btn--primary" onClick={() => setGalleryOpen(false)} autoFocus>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      <SettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onResetAll={() => {
          setSettingsOpen(false)
          setConfirm('all')
        }}
      />

      {confirm && (
        <div className="gallery2 confirm" role="alertdialog" aria-modal="true" aria-labelledby="cf-title" aria-describedby="cf-text">
          <div className="gallery2-sheet confirm-sheet">
            <h2 id="cf-title">{confirm === 'room' ? 'Recommencer la salle ?' : 'Nouvelle partie ?'}</h2>
            <p id="cf-text" className="gallery2-sub">
              {confirm === 'room' && view.screen === 'room'
                ? `Tes trois choix et ton futur de 2046 dans la salle ${getRoom(view.roomId).title} seront effacés. Les souvenirs réels restent lus. Les autres salles ne changent pas.`
                : 'Les quatre salles, tes choix et ta Galerie des futurs seront effacés, et l’introduction recommencera. Cette action est définitive.'}
            </p>
            <div className="narr-actions">
              <button className="narr-btn" onClick={() => setConfirm(null)} autoFocus>
                Annuler
              </button>
              <button
                className="narr-btn narr-btn--danger"
                onClick={() => {
                  sfx.rewind()
                  if (confirm === 'room' && view.screen === 'room') {
                    dispatch({ type: 'resetRoom', roomId: view.roomId })
                    setRoomRun((n) => n + 1)
                  } else {
                    // Leave the 3D lobby first, then erase (avoids updating the lobby while it unmounts).
                    setGalleryOpen(false)
                    setView({ screen: 'prologue' })
                    window.setTimeout(() => dispatch({ type: 'resetAll' }), 60)
                  }
                  setConfirm(null)
                }}
              >
                {confirm === 'room' ? 'Oui, recommencer' : 'Oui, tout effacer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
