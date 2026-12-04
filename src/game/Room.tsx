import { lazy, Suspense, useEffect, useState, useRef } from 'react'
import { useSettings } from '../lib/settings'
import credits from '../content/credits.json'
import type { Action } from '../engine/gameState'
import type { Choice, ChoiceId, Room as RoomData, RoomProgress } from '../engine/types'
import { canEnter, currentVariant, doorStates, prevGoodFor, resolveEnding, resolvePath, score } from '../engine/resolve'
import { GlitchText } from '../components/GlitchText'
import { Burst, shockScreen } from '../components/Burst'
import { getChoiceStats, saveChoice, saveRun } from '../lib/supabase'
import { useNarration } from '../lib/speech'
import { objectSound, sfx, startRoomAmbience, type ObjectSound } from '../lib/sound'
import { SceneView } from './SceneView'
import { ChapterTitle, MemoryFilm, Narration, PinnedPhoto } from './ui'
import cinematics from '../content/cinematics.json'
import { Explorer, type ExplorerSpot } from './Explorer'
import { roomScene, type Grade } from './scenes'

const RoomWorld = lazy(() => import('../rooms3d/RoomWorld'))

/** Sound of each exhibit (story order: history, 2030, 2035, 2040, 2046). */
const OBJECT_SOUNDS: Record<string, ObjectSound[]> = {
  sante: ['book', 'tank', 'dna', 'body', 'window'],
  planete: ['tree', 'flowers', 'jungle', 'pond', 'window'],
  espace: ['globe', 'orrery', 'telescope', 'bigTelescope', 'sun'],
  societe: ['archive', 'holo', 'screens', 'circle', 'spiral'],
}
const EXIT = 5

type Mode =
  | { kind: 'explore' }
  | { kind: 'intro'; step: number }
  | { kind: 'future'; idx: number; chosen: Choice | null; stats: Record<ChoiceId, number> | null; review?: boolean }
  | { kind: 'ending' }

type Credit = { author: string; license: string }
const CREDITS = credits as Record<string, Credit>

/** Objects of the room, in story order: 0 = real history, 1–3 = future memories, 4 = 2046. */
const OBJECT_KEYS = ['intro', '0', '1', '2', 'ending'] as const

interface Props {
  room: RoomData
  progress: RoomProgress
  dispatch: (a: Action) => void
  onLobby: () => void
  /** Changes when the room is restarted: back to exploring (without rebuilding the 3D scene). */
  resetToken?: number
}

/** The room lights up or darkens with the visitor's choices so far. */
function roomGrade(room: RoomData, p: RoomProgress): Grade {
  const path = resolvePath(room, p.choices).filter((s) => s.choice)
  if (!path.length) return 'warm'
  const good = path.filter((s) => s.choice!.good).length
  const bad = path.length - good
  return bad === 0 ? 'golden' : bad > good ? 'cold' : 'warm'
}

/**
 * A themed room: a painted scene with five objects to examine. The story plays inside the scene:
 * the camera moves toward the object, the storyteller speaks, the room reacts to every choice.
 */
export function Room({ room, progress, dispatch, onLobby, resetToken }: Props) {
  const scene = roomScene(room.id)
  const { settings } = useSettings()
  const use3d = settings.mode3d
  const [nearIndex, setNearIndex] = useState<number | null>(null)
  const [activateRequest, setActivateRequest] = useState(0)
  const [exiting, setExiting] = useState(false)

  // Room atmosphere (soft background events), stopped when leaving the room.
  useEffect(() => startRoomAmbience(room.id), [room.id])
  const [mode, setMode] = useState<Mode>({ kind: 'explore' })
  useEffect(() => {
    if (resetToken) setMode({ kind: 'explore' })
  }, [resetToken])
  const [title, setTitle] = useState(true)
  const states = doorStates(progress)
  // The next point the progression allows (chronological), or -1 when the room is complete.
  const next = states.findIndex((s) => s === 'open')
  const [refusal, setRefusal] = useState<{ n: number; text: string } | null>(null)
  useEffect(() => {
    if (!refusal) return
    const t = window.setTimeout(() => setRefusal(null), 5000)
    return () => window.clearTimeout(t)
  }, [refusal])

  useEffect(() => {
    const t = window.setTimeout(() => setTitle(false), 3200)
    return () => window.clearTimeout(t)
  }, [room.id])

  const pointName = (i: number) => {
    const label = scene.objects?.[OBJECT_KEYS[i]]?.label ?? 'ce souvenir'
    return `${label.toLowerCase()} (${i === 0 ? '2006 – 2026' : i === 4 ? '2046' : room.doors[i - 1].year})`
  }

  /** Every entry into a point goes through here: future points are refused until their prerequisites are done. */
  const open = (i: number) => {
    if (!canEnter(progress, i)) {
      sfx.bad()
      setRefusal((r) => ({
        n: (r?.n ?? 0) + 1,
        text: `Ce souvenir est encore verrouillé. Les souvenirs se restaurent dans l'ordre : va d'abord vers ${pointName(next)}.`,
      }))
      return
    }
    setRefusal(null)
    if (i === 0) setMode({ kind: 'intro', step: 0 })
    else if (i <= 3) {
      // Already restored: show the future chosen back then, without changing it.
      const made = states[i] === 'done' ? resolvePath(room, progress.choices)[i - 1]?.choice ?? null : null
      setMode({ kind: 'future', idx: i - 1, chosen: made, stats: null, review: !!made })
    } else setMode({ kind: 'ending' })
    sfx.door()
  }

  const activate = (i: number) => {
    if (i === EXIT) {
      if (exiting) return
      setExiting(true)
      onLobby()
    } else open(i)
  }

  // 3D: E / Enter uses the exhibit (or the exit portal) the traveller stands at.
  useEffect(() => {
    if (!use3d || mode.kind !== 'explore') return
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if ((k === 'e' || (k === 'enter' && !(e.target as HTMLElement).closest('button'))) && nearIndex !== null) {
        e.preventDefault()
        setActivateRequest((n) => n + 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [use3d, mode.kind, nearIndex])

  // ---------------- Grade, glitch and camera, per moment of the story ----------------
  let grade: Grade = roomGrade(room, progress)
  let glitch = false
  let focusKey: string | null = null
  if (mode.kind === 'intro') {
    grade = 'memory'
    focusKey = 'intro'
  } else if (mode.kind === 'future') {
    focusKey = String(mode.idx)
    if (!mode.chosen) {
      grade = 'memory'
      glitch = true
    } else grade = mode.chosen.good ? 'golden' : 'ruin'
  } else if (mode.kind === 'ending') {
    focusKey = 'ending'
    const s = score(room, progress)
    grade = s === 3 ? 'golden' : s === 2 ? 'warm' : s === 1 ? 'cold' : 'night'
    glitch = s === 0
  }
  const focus = focusKey ? scene.objects?.[focusKey] ?? null : null

  // ---------------- Story content ----------------
  let narration: React.ReactNode = null

  if (mode.kind === 'explore') {
    const nextLabel = next >= 0 ? scene.objects?.[OBJECT_KEYS[next]]?.label : null
    narration = title ? null : refusal ? (
      <Narration compact key={`refusal-${refusal.n}`} speaker="Mémo, l’archiviste" text={refusal.text} />
    ) : (
      <Narration
        compact
        key={`explore-${next}`}
        text={
          next === -1
            ? `Tu as restauré tous les souvenirs de la salle ${room.title}. Ton futur de 2046 est exposé dans la Galerie.`
            : next === 0
              ? `Bienvenue dans la salle ${room.title}. Chaque objet garde un souvenir. Commence par ${nextLabel?.toLowerCase()} : ce souvenir raconte ce qui s'est vraiment passé entre 2006 et 2026.`
              : next === 4
                ? `Les trois souvenirs sont restaurés. Approche-toi de ${nextLabel?.toLowerCase()} pour découvrir le monde de 2046 que tu as construit.`
                : `Examine ${nextLabel?.toLowerCase()}. Un souvenir du futur s'y cache, mais il s'efface…`
        }
      />
    )
  }

  if (mode.kind === 'intro') {
    const scenes = room.intro.scenes
    const isHook = mode.step >= scenes.length
    const sc = scenes[mode.step]
    const key = sc?.image?.split('/').pop()?.replace('.jpg', '')
    const credit = key ? CREDITS[key] : undefined
    narration = (
      <>
        {!isHook && sc.image && (
          <PinnedPhoto src={sc.image} alt={sc.alt ?? sc.title} caption={`${sc.year}${credit ? ` · Photo : ${credit.author} (${credit.license})` : ''}`} />
        )}
        <Narration
          key={`intro-${mode.step}`}
          kicker={isHook ? '2026 → 2046' : `${sc.year} · Souvenir réel`}
          title={isHook ? 'Et toi, sauras-tu faire de même ?' : sc.title}
          text={isHook ? room.intro.hook : sc.text}
          nextLabel={isHook ? 'J’accepte le défi' : 'Souvenir suivant'}
          onNext={() => {
            if (!isHook) return setMode({ kind: 'intro', step: mode.step + 1 })
            dispatch({ type: 'finishIntro', roomId: room.id })
            setMode({ kind: 'explore' })
          }}
        />
      </>
    )
  }

  if (mode.kind === 'future') {
    const door = room.doors[mode.idx]
    const variant = currentVariant(room, progress, mode.idx)
    const prevGood = prevGoodFor(room, progress, mode.idx)
    const filmKey = `${room.id}/${door.year}-${prevGood === null ? 'n' : prevGood ? 'g' : 'b'}`
    const filmExt = (cinematics.available as Record<string, string>)[filmKey]
    const film = filmExt
      ? `/cinematics/${filmKey}-${mode.chosen ? (mode.chosen.good ? 'success' : 'failure') : 'decision'}.${filmExt}`
      : null
    const filmEl = film && (
      <MemoryFilm
        src={film}
        alt={mode.chosen ? `Animation : ${mode.chosen.outcome.title}` : `Animation : le souvenir brouillé de ${door.year}`}
      />
    )
    narration = mode.chosen ? (
      <>
      {filmEl}
      <Narration
        key={`outcome-${mode.idx}`}
        kicker={mode.chosen.good ? `✦ ${door.year} · Une avancée` : `⚠ ${door.year} · Une crise`}
        title={mode.chosen.outcome.title}
        text={mode.chosen.outcome.text}
        nextLabel={mode.review || mode.idx < 2 ? 'Retourner dans la salle' : 'Il reste un dernier souvenir…'}
        onNext={() => {
          if (!mode.review) dispatch({ type: 'choose', roomId: room.id, choice: mode.chosen!.id })
          setMode({ kind: 'explore' })
        }}
      >
        <GlitchText template={variant.glitch} fills={mode.chosen.fills} state="restored" />
        {mode.stats && <p className="narr-stats">{mode.stats[mode.chosen.id]} % des visiteurs ont choisi ce futur.</p>}
      </Narration>
      </>
    ) : (
      <>
      {filmEl}
      <FutureChoice
        key={`future-${mode.idx}`}
        year={door.year}
        template={variant.glitch}
        choices={variant.choices}
        onPick={async (c) => {
          if (c.good) sfx.good()
          else {
            sfx.bad()
            shockScreen()
          }
          setMode({ kind: 'future', idx: mode.idx, chosen: c, stats: null })
          saveChoice(room.id, door.year, prevGood, c.id)
          const stats = await getChoiceStats(room.id, door.year, prevGood)
          setMode((m) => (m.kind === 'future' && m.chosen === c ? { ...m, stats } : m))
        }}
      />
      </>
    )
  }

  if (mode.kind === 'ending') narration = <Ending room={room} progress={progress} dispatch={dispatch} onLobby={onLobby} onReplay={() => setMode({ kind: 'explore' })} />

  const spots: ExplorerSpot[] = OBJECT_KEYS.flatMap((k, i) => {
    const spot = scene.objects?.[k]
    if (!spot) return []
    const st = states[i]
    return [
      {
        id: String(i),
        x: spot.x,
        y: spot.y,
        label: `${i === next ? (next === 0 && !progress.introDone ? 'COMMENCE ICI · ' : 'SUIVANT · ') : ''}${spot.label} · ${i === 0 ? '2006 – 2026' : i === 4 ? '2046' : room.doors[i - 1].year}`,
        state: st === 'locked' ? ('locked' as const) : st === 'done' ? ('done' as const) : i === next ? ('next' as const) : ('open' as const),
      },
    ]
  })

  return (
    <div className="room">
      {use3d ? (
        <Suspense fallback={<div className="lobby3d" />}>
          <RoomWorld
            roomId={room.id}
            roomColor={room.color}
            states={spots.map((x) => x.state)}
            tags={spots.map((x, i) =>
              x.state === 'next' ? (next === 0 && !progress.introDone ? 'COMMENCE ICI' : 'SUIVANT') : x.state === 'done' ? '✓' : x.state === 'locked' ? '🔒' : i === next ? 'SUIVANT' : null,
            )}
            nearIndex={nearIndex}
            focusIndex={mode.kind === 'explore' ? null : focusKey === 'intro' ? 0 : focusKey === 'ending' ? 4 : Number(focusKey) + 1}
            grade={grade}
            glitch={glitch}
            exiting={exiting}
            activateRequest={activateRequest}
            onNear={(i) => {
              setNearIndex(i)
              // Each exhibit has its own sound when the traveller walks up to it (dull thud if locked).
              if (i === EXIT) objectSound('portal')
              else if (i !== null) objectSound(OBJECT_SOUNDS[room.id]?.[i] ?? 'holo', states[i] === 'locked')
            }}
            onActivate={activate}
          />
          {mode.kind === 'explore' && nearIndex !== null && !exiting && (
            <button className="lobby3d-prompt" onClick={() => activate(nearIndex)}>
              <kbd>E</kbd>{' '}
              {nearIndex === EXIT
                ? 'Retour au hall du musée'
                : spots[nearIndex]?.state === 'locked'
                  ? `${spots[nearIndex].label} · verrouillé`
                  : spots[nearIndex]?.label}
            </button>
          )}
          {mode.kind === 'explore' && (
            <nav className="sr-only" aria-label="Objets de la salle">
              {spots.map((x, i) => (
                <button key={x.id} onClick={() => activate(i)} disabled={x.state === 'locked'}>
                  {x.label}
                </button>
              ))}
            </nav>
          )}
        </Suspense>
      ) : (
        <SceneView scene={scene} grade={grade} glitch={glitch} focus={focus}>
          {mode.kind === 'explore' && scene.walk && (
            <Explorer walk={scene.walk} spots={spots} memoryKey={room.id} onActivate={(id) => open(Number(id))} />
          )}
        </SceneView>
      )}
      {mode.kind === 'explore' && next === -1 && !title && <p className="room-complete">✦ Salle terminée · tous les souvenirs sont restaurés</p>}
      {title && mode.kind === 'explore' && <ChapterTitle kicker="Salle" title={room.title} sub={room.tagline} />}
      {mode.kind === 'future' && mode.chosen?.good && (
        <div className="room-burst">
          <Burst color="#ffd27a" />
        </div>
      )}
      {narration}
    </div>
  )
}

/** A corrupted memory: the sentence has gaps; two ways to fill them, one good and one bad. */
function FutureChoice({
  year,
  template,
  choices,
  onPick,
}: {
  year: number
  template: string
  choices: Choice[]
  onPick: (c: Choice) => void
}) {
  const [preview, setPreview] = useState<Choice | null>(null)
  useNarration(`${year}. Souvenir brouillé. Choisis comment le compléter.`)
  return (
    <Narration key={year} kicker={`${year} · Souvenir brouillé`} text="Ce souvenir est abîmé : des mots se sont effacés. Comment le compléter ? Réfléchis, chaque choix change la suite.">
      <GlitchText template={template} fills={preview ? preview.fills : []} state={preview ? 'preview' : 'erased'} />
      <div className="narr-choices" role="group" aria-label="Deux futurs possibles">
        {choices.map((c, i) => (
          <button
            key={c.id}
            className="narr-choice"
            onMouseEnter={() => {
              setPreview(c)
              sfx.hover()
            }}
            onMouseLeave={() => setPreview(null)}
            onFocus={() => setPreview(c)}
            onBlur={() => setPreview(null)}
            onClick={() => onPick(c)}
          >
            <span className="narr-choice-key" aria-hidden="true">
              {String.fromCharCode(65 + i)}
            </span>
            {c.fills.join(' · ')}
          </button>
        ))}
      </div>
    </Narration>
  )
}

function Ending({
  room,
  progress,
  dispatch,
  onLobby,
  onReplay,
}: {
  room: RoomData
  progress: RoomProgress
  dispatch: (a: Action) => void
  onLobby: () => void
  onReplay: () => void
}) {
  const ending = resolveEnding(room, progress)
  const s = score(room, progress)
  const saved = useRef(false)
  useEffect(() => {
    // Guard: record the ending only once, even if the effect runs twice (React dev mode).
    if (progress.endingId || saved.current) return
    saved.current = true
    s === 0 ? sfx.bad() : sfx.reveal()
    dispatch({ type: 'setEnding', roomId: room.id, endingId: ending.id })
    saveRun(room.id, progress.choices, s, ending.id)
    // Only when the ending is first reached.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <>
      {/* Final result film: salvation (2–3 good choices) or destruction (0–1); hidden if the file is missing. */}
      <MemoryFilm
        src={`/cinematics/${room.id}/ending-${s >= 2 ? 'salvation' : 'destruction'}.mp4`}
        alt={`Animation : ${ending.title}`}
      />
      <ChapterTitle kicker={`2046 · ${'✦'.repeat(s)}${'✧'.repeat(3 - s)}`} title={ending.title.split(':')[0].trim()} />
      <Narration kicker="2046 · Ton futur" title={ending.title} text={ending.text}>
        <div className="narr-actions">
          <button
            className="narr-btn"
            onClick={() => {
              dispatch({ type: 'resetRoom', roomId: room.id })
              onReplay()
            }}
          >
            {s === 0 ? 'Retenter ma chance' : 'Vivre un autre futur'}
          </button>
          <button className="narr-btn narr-btn--primary" onClick={onLobby}>
            Retour au hall du musée
          </button>
        </div>
      </Narration>
    </>
  )
}
