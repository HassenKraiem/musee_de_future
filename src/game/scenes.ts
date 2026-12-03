import data from '../content/scenes.json'

/** Positions are percentages of the painting (x from the left, y from the top). */
export interface Ray {
  x: number
  y: number
  angle: number
  width: number
  length: number
}
export interface Light {
  x: number
  y: number
  r: number
  color: string
}
export interface Spot {
  x: number
  y: number
  label?: string
}
/**
 * The floor the traveller walks on (all in % of the painting): from yMin (back) to y (front), x from min to max.
 * h = traveller height at the front; far = size multiplier at the back (perspective).
 */
export interface Walk {
  y: number
  yMin: number
  h: number
  far: number
  min: number
  max: number
  start: number
  startY?: number
}
/** A transparent-black image blended over the painting (e.g. a portal), optionally spinning (seconds per turn). */
export interface Overlay {
  image: string
  x: number
  y: number
  w: number
  spin?: number
}
export interface Scene {
  walk?: Walk
  /** Which part of the painting stays visible when the screen crops it (0 = top, 100 = bottom). Default 50. */
  anchorY?: number
  overlays?: Overlay[]
  image: string
  alt: string
  placeholder?: boolean
  tint?: string
  rays: Ray[]
  lights: Light[]
  papers: { x: number; y: number; w: number; h: number } | null
  doors?: Record<string, Spot>
  objects?: Record<string, Spot>
}

const scenes = data as unknown as { attic: Scene; lobby: Scene; rooms: Record<string, Scene> }

export const ATTIC = scenes.attic
export const LOBBY = scenes.lobby
export const roomScene = (id: string): Scene => scenes.rooms[id]

/** How a scene is lit right now: the room changes with the visitor's choices. */
export type Grade = 'warm' | 'golden' | 'cold' | 'ruin' | 'memory' | 'night'
