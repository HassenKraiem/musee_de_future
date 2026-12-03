import { useEffect, useReducer } from 'react'
import { emptyProgress } from './resolve'
import type { ChoiceId, DoorIndex, RoomProgress, View } from './types'

export interface GameState {
  view: View
  progress: Record<string, RoomProgress>
}

export type Action =
  | { type: 'goLobby' }
  | { type: 'enterRoom'; roomId: string }
  | { type: 'openDoor'; door: DoorIndex }
  | { type: 'closeDoor' }
  | { type: 'finishIntro'; roomId: string }
  | { type: 'choose'; roomId: string; choice: ChoiceId }
  | { type: 'setEnding'; roomId: string; endingId: string }
  | { type: 'resetRoom'; roomId: string }
  | { type: 'resetAll' }

const STORAGE_KEY = 'musee-des-futurs:v1'

function load(): GameState {
  const fallback: GameState = { view: { screen: 'lobby' }, progress: {} }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    return { ...fallback, progress: JSON.parse(raw).progress ?? {} }
  } catch {
    return fallback
  }
}

function getProgress(state: GameState, roomId: string): RoomProgress {
  return state.progress[roomId] ?? emptyProgress()
}

function withProgress(state: GameState, roomId: string, p: RoomProgress): GameState {
  return { ...state, progress: { ...state.progress, [roomId]: p } }
}

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'goLobby':
      return { ...state, view: { screen: 'lobby' } }
    case 'enterRoom':
      return { ...state, view: { screen: 'room', roomId: action.roomId, openDoor: null } }
    case 'openDoor':
      if (state.view.screen !== 'room') return state
      return { ...state, view: { ...state.view, openDoor: action.door } }
    case 'closeDoor':
      if (state.view.screen !== 'room') return state
      return { ...state, view: { ...state.view, openDoor: null } }
    case 'finishIntro':
      return withProgress(state, action.roomId, { ...getProgress(state, action.roomId), introDone: true })
    case 'choose': {
      const p = getProgress(state, action.roomId)
      return withProgress(state, action.roomId, { ...p, choices: [...p.choices, action.choice] })
    }
    case 'setEnding':
      return withProgress(state, action.roomId, { ...getProgress(state, action.roomId), endingId: action.endingId })
    case 'resetRoom':
      // Keep the real-history intro as seen; replay only the future.
      return withProgress(state, action.roomId, { ...emptyProgress(), introDone: true })
    case 'resetAll':
      return { view: { screen: 'lobby' }, progress: {} }
  }
}

export function useGame() {
  const [state, dispatch] = useReducer(reducer, undefined, load)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ progress: state.progress }))
    } catch {
      // Storage unavailable (private mode): progress just won't persist.
    }
  }, [state.progress])
  return [state, dispatch] as const
}

export { getProgress }
