import { lazy, Suspense, useEffect, useState } from 'react'
import { useSettings } from '../lib/settings'
import { ROOMS } from '../content'
import type { RoomProgress } from '../engine/types'
import { doorStates, emptyProgress, resolveEnding } from '../engine/resolve'
import { SceneView } from './SceneView'
import { ChapterTitle, Narration } from './ui'
import { Explorer, type ExplorerSpot } from './Explorer'
import { LOBBY } from './scenes'

const LobbyWorld = lazy(() => import('../lobby3d/LobbyWorld'))

/** Hue rotation of the portal artwork (blue/gold) for each room's colour. */
const HUE: Record<string, number> = { sante: 130, planete: -70, espace: 25, societe: 180 }

interface Props {
  progress: Record<string, RoomProgress>
  /** Door being entered (the explorer walks in, the camera pushes toward it). */
  entering: string | null
  onEnter: (roomId: string) => void
  /** Arriving through the /ai link: no « Le Musée des Futurs » title card. */
  skipTitle?: boolean
}

/** The museum's entrance hall: walk between the four doors, one per theme. */
export function Lobby({ progress, entering, onEnter, skipTitle }: Props) {
  const { settings } = useSettings()
  const [title, setTitle] = useState(!skipTitle)
  const [nearId, setNearId] = useState<string | null>(null)
  const [enterRequest, setEnterRequest] = useState(0)
  const use3d = settings.mode3d

  // 3D lobby: E / Enter at a portal.
  useEffect(() => {
    if (!use3d) return
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if ((k === 'e' || (k === 'enter' && !(e.target as HTMLElement).closest('button'))) && nearId && !entering) {
        e.preventDefault()
        setEnterRequest((n) => n + 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [use3d, nearId, entering])
  const [step, setStep] = useState(0)
  useEffect(() => {
    const t = window.setTimeout(() => setTitle(false), 3400)
    return () => window.clearTimeout(t)
  }, [])

  const done = ROOMS.filter((r) => progress[r.id]?.endingId)
  const lines = [
    done.length === 0
      ? "Bienvenue au Musée des Futurs. Ici sont gardés les souvenirs des réussites de l'Humanité, de 2006 jusqu'en 2046."
      : `Te revoilà. ${done.length} futur${done.length > 1 ? 's' : ''} sur 4 ${done.length > 1 ? 'sont' : 'est'} déjà exposé${done.length > 1 ? 's' : ''} dans la Galerie.`,
    'Déplace-toi avec les flèches (ou clique sur le sol), approche-toi d’un portail et appuie sur E pour le traverser. Santé, Planète, Espace, Société : à toi de choisir.',
  ]

  const spots: ExplorerSpot[] = ROOMS.flatMap((r) => {
    const d = LOBBY.doors?.[r.id]
    if (!d) return []
    const p = progress[r.id] ?? emptyProgress()
    const found = doorStates(p).filter((s) => s === 'done').length
    return [
      {
        id: r.id,
        x: d.x,
        y: d.y,
        label: `${r.title} · ${p.endingId ? resolveEnding(r, p).title.split(':')[0].trim() : `${found}/5 souvenirs`}`,
        state: p.endingId ? ('done' as const) : ('open' as const),
        portal: { color: r.color, hue: HUE[r.id] ?? 0, name: r.title, badge: p.endingId ? '✦ futur exposé' : `${found}/5` },
      },
    ]
  })
  const door = entering ? LOBBY.doors?.[entering] : null

  const nearSpot = spots.find((x) => x.id === nearId)

  return (
    <div className="lobby">
      {use3d ? (
        <Suspense fallback={<div className="lobby3d lobby3d--loading" />}>
          <LobbyWorld
            portals={spots.map((x) => ({ id: x.id, name: x.portal!.name, badge: x.portal!.badge ?? '', color: x.portal!.color, done: x.state === 'done' }))}
            entering={entering}
            nearId={nearId}
            onNear={setNearId}
            onEnter={onEnter}
            enterRequest={enterRequest}
          />
          {nearSpot && !entering && (
            <button className="lobby3d-prompt" onClick={() => onEnter(nearSpot.id)}>
              <kbd>E</kbd> Traverser le portail · {nearSpot.label}
            </button>
          )}
          <nav className="sr-only" aria-label="Portails du hall">
            {spots.map((x) => (
              <button key={x.id} onClick={() => onEnter(x.id)}>
                Entrer : {x.label}
              </button>
            ))}
          </nav>
        </Suspense>
      ) : (
        <SceneView scene={LOBBY} grade="warm" focus={door ?? null}>
          {LOBBY.walk && <Explorer walk={LOBBY.walk} spots={spots} exiting={entering} memoryKey="lobby" onActivate={onEnter} />}
        </SceneView>
      )}
      {title && <ChapterTitle kicker="Nuit de l'Info 2026" title="Le Musée des Futurs" sub="Le hall des quatre portails" />}
      {!entering && !title && (
        <Narration
          compact
          key={step}
          text={lines[Math.min(step, lines.length - 1)]}
          onNext={step < lines.length - 1 ? () => setStep(step + 1) : undefined}
        />
      )}
    </div>
  )
}
