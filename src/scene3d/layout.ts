export type Vec3 = [number, number, number]

/** Places `n` doors on an arc facing the viewer. Returns position and Y rotation for each. */
export function arc(n: number, radius: number, spread: number, centerZ: number) {
  return Array.from({ length: n }, (_, i) => {
    const a = n === 1 ? 0 : -spread / 2 + (spread * i) / (n - 1)
    const position: Vec3 = [radius * Math.sin(a), 0, centerZ - radius * Math.cos(a)]
    return { position, rotationY: -a }
  })
}

export const LOBBY_DOORS = arc(4, 8, 1.6, 2)
export const ROOM_DOORS = arc(5, 8.5, 2, 2)

export const LOBBY_CAMERA = { pos: [0, 2.4, 8] as Vec3, look: [0, 1.6, -3] as Vec3 }
/** On wide screens the lobby panel covers the left side: shift the lobby view so the doors sit on the right. */
export const LOBBY_SHIFT_X = -2.4
export const ROOM_CAMERA = { pos: [0, 2.6, 8.5] as Vec3, look: [0, 1.6, -3] as Vec3 }

/**
 * Camera placement in front of a door, `dist` units away. The view is shifted `side` units to the door's
 * right so the door sits on the left of the screen, beside the story panel.
 */
export function cameraForDoor(d: { position: Vec3; rotationY: number }, dist = 6.5, side = 2.2) {
  const [x, , z] = d.position
  const r = d.rotationY
  // Door front normal is (sin r, 0, cos r); its right-hand axis is (cos r, 0, -sin r).
  const sx = Math.cos(r) * side
  const sz = -Math.sin(r) * side
  const pos: Vec3 = [x + Math.sin(r) * dist + sx, 1.9, z + Math.cos(r) * dist + sz]
  return { pos, look: [x + sx, 1.5, z + sz] as Vec3 }
}
