import { useState } from 'react'
import type { Choice, ChoiceId, Room, RoomProgress } from '../engine/types'
import { currentVariant, prevGoodFor } from '../engine/resolve'
import { getChoiceStats, saveChoice } from '../lib/supabase'
import { useNarration } from '../lib/speech'
import { GlitchText } from './GlitchText'

interface Props {
  room: Room
  progress: RoomProgress
  /** 0-based index among the 3 future doors. */
  doorIdx: number
  onConfirm: (choice: ChoiceId) => void
}

export function FutureDoor({ room, progress, doorIdx, onConfirm }: Props) {
  const door = room.doors[doorIdx]
  const variant = currentVariant(room, progress, doorIdx)
  const prevGood = prevGoodFor(room, progress, doorIdx)
  const alreadyChosen = variant.choices.find((c) => c.id === progress.choices[doorIdx])

  const [preview, setPreview] = useState<Choice | null>(null)
  const [chosen, setChosen] = useState<Choice | null>(alreadyChosen ?? null)
  const [stats, setStats] = useState<Record<ChoiceId, number> | null>(null)

  const blankText = variant.glitch.replace(/\{\d+\}/g, '… mot effacé …')
  useNarration(
    chosen
      ? `${chosen.outcome.title}. ${chosen.outcome.text}`
      : `${door.year}. Souvenir brouillé : ${blankText}. Choisis comment le compléter.`,
  )

  async function pick(choice: Choice) {
    setChosen(choice)
    if (alreadyChosen) return
    saveChoice(room.id, door.year, prevGood, choice.id)
    setStats(await getChoiceStats(room.id, door.year, prevGood))
  }

  const shown = chosen ?? preview
  return (
    <div className="door-content">
      <p className="eyebrow">
        Porte {doorIdx + 2} · Souvenir du futur · {door.year}
      </p>
      <p className="scene-year scene-year--future">{door.year}</p>

      <GlitchText
        template={variant.glitch}
        fills={shown ? shown.fills : []}
        state={chosen ? 'restored' : preview ? 'preview' : 'erased'}
      />

      {!chosen && (
        <fieldset className="choices">
          <legend>Ce souvenir est brouillé. Comment le compléter ?</legend>
          {variant.choices.map((c) => (
            <button
              key={c.id}
              className="choice"
              onMouseEnter={() => setPreview(c)}
              onMouseLeave={() => setPreview(null)}
              onFocus={() => setPreview(c)}
              onBlur={() => setPreview(null)}
              onClick={() => pick(c)}
            >
              <span className="choice-id" aria-hidden="true">
                {c.id}
              </span>
              <span>{c.fills.join(' · ')}</span>
            </button>
          ))}
        </fieldset>
      )}

      {chosen && (
        <div className={`outcome ${chosen.good ? 'outcome--good' : 'outcome--bad'}`} aria-live="polite">
          <p className="outcome-tag">{chosen.good ? '✦ Avancée' : '⚠ Crise'}</p>
          <h3 className="scene-title">{chosen.outcome.title}</h3>
          <p>{chosen.outcome.text}</p>
          {stats && (
            <p className="stats">
              {stats[chosen.id]} % des visiteurs du musée ont choisi ce futur.
            </p>
          )}
          {!alreadyChosen && (
            <div className="actions">
              <button className="btn btn--primary" onClick={() => onConfirm(chosen.id)} autoFocus>
                {doorIdx < room.doors.length - 1 ? `Vers ${room.doors[doorIdx + 1].year} →` : 'Découvrir 2046 →'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
