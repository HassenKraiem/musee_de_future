import { lazy, Suspense, useState } from 'react'
import { getRoom } from './content'
import { getProgress, useGame } from './engine/gameState'
import { useSettings } from './lib/settings'
import { Lobby } from './components/Lobby'
import { RoomView } from './components/RoomView'
import { SettingsPanel } from './components/SettingsPanel'

// three.js is only downloaded when the 3D mode is on.
const MuseumCanvas = lazy(() => import('./scene3d/MuseumCanvas'))

export default function App() {
  const [state, dispatch] = useGame()
  const { settings } = useSettings()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { view } = state
  const room = view.screen === 'room' ? getRoom(view.roomId) : null

  return (
    <>
      {settings.mode3d ? (
        <Suspense fallback={<div className="stage stage--2d" aria-hidden="true" />}>
          <MuseumCanvas
            view={view}
            progress={state.progress}
            reducedMotion={settings.reducedMotion}
            onEnterRoom={(roomId) => dispatch({ type: 'enterRoom', roomId })}
            onOpenDoor={(door) => dispatch({ type: 'openDoor', door })}
          />
        </Suspense>
      ) : (
        <div
          className="stage stage--2d"
          aria-hidden="true"
          style={room ? { ['--room' as string]: room.color } : undefined}
        />
      )}

      <a className="skip-link" href="#main">
        Aller au contenu
      </a>
      <button className="settings-btn btn btn--ghost btn--small" onClick={() => setSettingsOpen(true)}>
        <span aria-hidden="true">⚙</span> Accessibilité
      </button>

      <main id="main" className={`overlay overlay--${view.screen} ${settings.mode3d ? '' : 'is-2d'}`}>
        {view.screen === 'lobby' || !room ? (
          <Lobby progress={state.progress} onEnter={(roomId) => dispatch({ type: 'enterRoom', roomId })} />
        ) : (
          <RoomView room={room} progress={getProgress(state, room.id)} openDoor={view.openDoor} dispatch={dispatch} />
        )}
      </main>

      <SettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onResetAll={() => {
          dispatch({ type: 'resetAll' })
          setSettingsOpen(false)
        }}
      />
    </>
  )
}
