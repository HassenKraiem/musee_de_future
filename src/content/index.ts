import type { Room } from '../engine/types'
import sante from './rooms/sante.json'
import planete from './rooms/planete.json'
import espace from './rooms/espace.json'
import societe from './rooms/societe.json'

export const ROOMS = [sante, planete, espace, societe] as unknown as Room[]

export function getRoom(id: string): Room {
  const room = ROOMS.find((r) => r.id === id)
  if (!room) throw new Error(`Unknown room: ${id}`)
  return room
}
