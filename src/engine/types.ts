export type ChoiceId = 'A' | 'B'

export interface Outcome {
  title: string
  text: string
}

export interface Choice {
  id: ChoiceId
  /** Words that fill the gaps of the glitched sentence, in order ({0}, {1}…). */
  fills: string[]
  good: boolean
  outcome: Outcome
}

export interface Variant {
  /** null = no condition (first future door); otherwise depends on whether the previous choice was good. */
  when: { prevGood: boolean | null }
  /** Sentence with gaps: "En 2030, des {0} permettent de {1}." */
  glitch: string
  choices: [Choice, Choice]
}

export interface Door {
  year: number
  /** Tie-breaker when two decision points share the same year (lower first). */
  order?: number
  variants: Variant[]
}

export interface IntroScene {
  year: string
  title: string
  text: string
  /** Real archive photo (see src/content/credits.json for license and author). */
  image?: string
  alt?: string
}

export interface Ending {
  /** Number of good choices (0–3) that leads to this ending. */
  score: number
  id: string
  title: string
  text: string
}

export interface Room {
  id: string
  title: string
  emoji: string
  color: string
  tagline: string
  intro: {
    range: string
    scenes: IntroScene[]
    hook: string
  }
  doors: Door[]
  endings: Ending[]
}

export interface RoomProgress {
  introDone: boolean
  choices: ChoiceId[]
  endingId?: string
}

/** Index of the doors in a room hall: 0 = real history, 1..3 = future doors, 4 = 2046 ending. */
export type DoorIndex = 0 | 1 | 2 | 3 | 4

export type View =
  | { screen: 'lobby' }
  | { screen: 'room'; roomId: string; openDoor: DoorIndex | null }
