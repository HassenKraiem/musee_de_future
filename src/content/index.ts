import type { Room } from '../engine/types'
import sante from './rooms/sante.json'
import planete from './rooms/planete.json'
import espace from './rooms/espace.json'
import societe from './rooms/societe.json'

/**
 * Decision points are sorted by their actual year (then by `order` for the same year) when the content is loaded,
 * so the whole game — progression, saved choices, rendering — follows chronological order, whatever the order in
 * which they are declared in the JSON.
 */
function chronological(room: Room): Room {
  const doors = [...room.doors].sort((a, b) => a.year - b.year || (a.order ?? 0) - (b.order ?? 0))
  return { ...room, doors }
}

export const ROOMS = ([sante, planete, espace, societe] as unknown as Room[]).map(chronological)

export function getRoom(id: string): Room {
  const room = ROOMS.find((r) => r.id === id)
  if (!room) throw new Error(`Unknown room: ${id}`)
  return room
}
