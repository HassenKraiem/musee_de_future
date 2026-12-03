import { useEffect, useState } from 'react'
import credits from '../content/credits.json'
import type { Action } from '../engine/gameState'
import type { Choice, ChoiceId, Room as RoomData, RoomProgress } from '../engine/types'
import { currentVariant, doorStates, prevGoodFor, resolveEnding, resolvePath, score } from '../engine/resolve'
import { GlitchText } from '../components/GlitchText'
import { Burst, shockScreen } from '../components/Burst'
import { getChoiceStats, saveChoice, saveRun } from '../lib/supabase'
import { useNarration } from '../lib/speech'
import { sfx } from '../lib/sound'
import { SceneView } from './SceneView'
import { ChapterTitle, Narration, PinnedPhoto } from './ui'
import { Explorer, type ExplorerSpot } from './Explorer'
import { roomScene, type Grade } from './scenes'

type Mode =
  | { kind: 'explore' }
  | { kind: 'intro'; step: number }
  | { kind: 'future'; idx: number; chosen: Choice | null; stats: Record<ChoiceId, number> | null }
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
export function Room({ room, progress, dispatch, onLobby }: Props) {
  const scene = roomScene(room.id)
  const [mode, setMode] = useState<Mode>({ kind: 'explore' })
  const [title, setTitle] = useState(true)
  const states = doorStates(progress)
  const next = states.findIndex((s) => s === 'open')

  useEffect(() => {
    const t = window.setTimeout(() => setTitle(false), 3200)
    return () => window.clearTimeout(t)
  }, [room.id])

  const open = (i: number) => {
    if (i === 0) setMode({ kind: 'intro', step: 0 })
    else if (i <= 3) setMode({ kind: 'future', idx: i - 1, chosen: null, stats: null })
    else setMode({ kind: 'ending' })
    sfx.door()
  }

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
    narration = title ? null : (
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
    narration = mode.chosen ? (
      <Narration
        key={`outcome-${mode.idx}`}
        kicker={mode.chosen.good ? `✦ ${door.year} · Une avancée` : `⚠ ${door.year} · Une crise`}
        title={mode.chosen.outcome.title}
        text={mode.chosen.outcome.text}
        nextLabel={mode.idx < 2 ? 'Retourner dans la salle' : 'Il reste un dernier souvenir…'}
        onNext={() => {
          dispatch({ type: 'choose', roomId: room.id, choice: mode.chosen!.id })
          setMode({ kind: 'explore' })
        }}
      >
        <GlitchText template={variant.glitch} fills={mode.chosen.fills} state="restored" />
        {mode.stats && <p className="narr-stats">{mode.stats[mode.chosen.id]} % des visiteurs ont choisi ce futur.</p>}
      </Narration>
    ) : (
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
        label: `${spot.label} · ${i === 0 ? '2006 – 2026' : i === 4 ? '2046' : room.doors[i - 1].year}`,
        state: st === 'locked' ? ('locked' as const) : st === 'done' ? ('done' as const) : i === next ? ('next' as const) : ('open' as const),
      },
    ]
  })

  return (
    <div className="room">
      <SceneView scene={scene} grade={grade} glitch={glitch} focus={focus}>
        {mode.kind === 'explore' && scene.walk && (
          <Explorer walk={scene.walk} spots={spots} memoryKey={room.id} onActivate={(id) => open(Number(id))} />
        )}
      </SceneView>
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
  useEffect(() => {
    if (progress.endingId) return
    s === 0 ? sfx.bad() : sfx.reveal()
    dispatch({ type: 'setEnding', roomId: room.id, endingId: ending.id })
    saveRun(room.id, progress.choices, s, ending.id)
    // Only when the ending is first reached.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <>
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
