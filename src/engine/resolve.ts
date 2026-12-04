import type { Choice, DoorIndex, Ending, Room, RoomProgress, Variant } from './types.js'

export const FUTURE_DOORS = 3

export function emptyProgress(): RoomProgress {
  return { introDone: false, choices: [] }
}

/** Walks the choices made so far and returns, for each future door, the variant shown and the choice made. */
export function resolvePath(room: Room, choices: RoomProgress['choices']) {
  const steps: { variant: Variant; choice?: Choice }[] = []
  let prevGood: boolean | null = null
  for (let i = 0; i < room.doors.length; i++) {
    const variant = pickVariant(room, i, prevGood)
    const choice = variant.choices.find((c) => c.id === choices[i])
    steps.push({ variant, choice })
    if (!choice) break
    prevGood = choice.good
  }
  return steps
}

export function pickVariant(room: Room, doorIdx: number, prevGood: boolean | null): Variant {
  const door = room.doors[doorIdx]
  return (
    door.variants.find((v) => v.when.prevGood === prevGood) ??
    door.variants.find((v) => v.when.prevGood === null) ??
    door.variants[0]
  )
}

/** The variant to show at future door `doorIdx` (0-based), given the choices already made. */
export function currentVariant(room: Room, progress: RoomProgress, doorIdx: number): Variant {
  const steps = resolvePath(room, progress.choices.slice(0, doorIdx))
  const prev = steps[doorIdx - 1]?.choice
  return pickVariant(room, doorIdx, prev ? prev.good : null)
}

export function prevGoodFor(room: Room, progress: RoomProgress, doorIdx: number): boolean | null {
  if (doorIdx === 0) return null
  const prev = resolvePath(room, progress.choices.slice(0, doorIdx))[doorIdx - 1]?.choice
  return prev ? prev.good : null
}

export function score(room: Room, progress: RoomProgress): number {
  return resolvePath(room, progress.choices).filter((s) => s.choice?.good).length
}

export function resolveEnding(room: Room, progress: RoomProgress): Ending {
  const s = score(room, progress)
  return room.endings.find((e) => e.score === s) ?? room.endings[0]
}

export type DoorState = 'locked' | 'open' | 'done'

/** Which doors in a room hall are locked, available or completed. */
export function doorStates(progress: RoomProgress): DoorState[] {
  const states: DoorState[] = []
  states.push(progress.introDone ? 'done' : 'open')
  for (let i = 0; i < FUTURE_DOORS; i++) {
    if (!progress.introDone || progress.choices.length < i) states.push('locked')
    else states.push(progress.choices.length > i ? 'done' : 'open')
  }
  const finished = progress.choices.length >= FUTURE_DOORS
  states.push(progress.endingId ? 'done' : finished ? 'open' : 'locked')
  return states
}

/**
 * The single permission check for entering a point of a room (0 = real history, 1–3 = decisions in
 * chronological order, 4 = final outcome). Completed points stay enterable; future ones are refused.
 */
export function canEnter(progress: RoomProgress, door: number): boolean {
  return doorStates(progress)[door] !== 'locked'
}

/** Repairs saved progress that breaks chronological rules (e.g. edited or older saves). */
export function sanitizeProgress(p: RoomProgress): RoomProgress {
  const choices = p.introDone ? (p.choices ?? []).filter((c) => c === 'A' || c === 'B').slice(0, FUTURE_DOORS) : []
  return { introDone: !!p.introDone, choices, endingId: choices.length >= FUTURE_DOORS ? p.endingId : undefined }
}

export function nextDoor(progress: RoomProgress): DoorIndex {
  const i = doorStates(progress).findIndex((s) => s === 'open')
  return (i === -1 ? 4 : i) as DoorIndex
}

export function fillTemplate(template: string, fills: (string | null)[]): string {
  return template.replace(/\{(\d+)\}/g, (_, n) => fills[Number(n)] ?? '…')
}
