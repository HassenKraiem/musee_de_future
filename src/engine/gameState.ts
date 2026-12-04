import { useEffect, useReducer } from 'react'
import { emptyProgress, FUTURE_DOORS, sanitizeProgress } from './resolve'
import type { ChoiceId, RoomProgress } from './types'

/** Persistent game state: progress in each themed room of the museum. */
export interface GameState {
  progress: Record<string, RoomProgress>
}

export type Action =
  | { type: 'finishIntro'; roomId: string }
  | { type: 'choose'; roomId: string; choice: ChoiceId }
  | { type: 'setEnding'; roomId: string; endingId: string }
  | { type: 'resetRoom'; roomId: string }
  | { type: 'resetAll' }

const STORAGE_KEY = 'musee-des-futurs:v3'
const OLDER_KEYS = ['musee-des-futurs:v2', 'musee-des-futurs:v1']

function clean(progress: Record<string, RoomProgress>): GameState {
  const out: Record<string, RoomProgress> = {}
  for (const [id, p] of Object.entries(progress ?? {})) out[id] = sanitizeProgress(p)
  return { progress: out }
}

function load(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return clean(JSON.parse(raw).progress)
    // Keep room progress saved by earlier versions of the game.
    for (const k of OLDER_KEYS) {
      const old = localStorage.getItem(k)
      if (old) return clean(JSON.parse(old).progress)
    }
  } catch {
    // ignore corrupted storage
  }
  return { progress: {} }
}

export function getProgress(state: GameState, roomId: string): RoomProgress {
  return state.progress[roomId] ?? emptyProgress()
}

function withProgress(state: GameState, roomId: string, p: RoomProgress): GameState {
  return { progress: { ...state.progress, [roomId]: p } }
}

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'finishIntro':
      return withProgress(state, action.roomId, { ...getProgress(state, action.roomId), introDone: true })
    case 'choose': {
      // Chronological rule, enforced in the state itself: a decision is recorded only after the history
      // memory and all earlier decisions of this room.
      const p = getProgress(state, action.roomId)
      if (!p.introDone || p.choices.length >= FUTURE_DOORS) return state
      return withProgress(state, action.roomId, { ...p, choices: [...p.choices, action.choice] })
    }
    case 'setEnding': {
      const p = getProgress(state, action.roomId)
      if (p.choices.length < FUTURE_DOORS) return state
      return withProgress(state, action.roomId, { ...p, endingId: action.endingId })
    }
    case 'resetRoom':
      return withProgress(state, action.roomId, { ...emptyProgress(), introDone: true })
    case 'resetAll':
      return { progress: {} }
  }
}

export function useGame() {
  const [state, dispatch] = useReducer(reducer, undefined, load)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Storage unavailable: progress just won't persist.
    }
  }, [state])
  return [state, dispatch] as const
}
