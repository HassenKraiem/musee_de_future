import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Billboard, Sparkles, Text, useTexture } from '@react-three/drei'
import type { Group, Mesh, Texture } from 'three'
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, MathUtils, SRGBColorSpace, Vector3 } from 'three'
import fontUrl from '@fontsource/cinzel/files/cinzel-latin-700-normal.woff?url'
import { sfx } from '../lib/sound'
import { Traveller3D } from './Traveller3D'

export interface PortalSpot {
  id: string
  name: string
  badge: string
  color: string
  done: boolean
}

interface Props {
  portals: PortalSpot[]
  entering: string | null
  onNear: (id: string | null) => void
  onEnter: (id: string) => void
  /** Increments when the HTML prompt asks to enter the near portal. */
  enterRequest: number
}

// ---------- Layout (metres) ----------
const R = 14 // rotunda radius
const BAYS = 16
const WALL_H = 10
/** Bays holding the room portals, from left to right as seen from the entrance (south). */
const PORTAL_BAYS = [7, 5, 3, 1]
const ENTRANCE_BAY = 12
const DESK_IN = 5
const DESK_OUT = 6.6
const DESK_GAPS = [0, 90, 180, 270] // degrees, aisles through the ring of desks
const GAP = 16 // half-width of an aisle, degrees
const CONSOLE_R = 2.7

const bayAngle = (i: number) => (i / BAYS) * Math.PI * 2
/** Cutaway: the walls on the camera's side (south) are not drawn, like a dollhouse view. */
const CUT_FROM = 200
const CUT_TO = 340
const isCut = (a: number) => {
  const d = (((a * 180) / Math.PI) % 360 + 360) % 360
  return d > CUT_FROM && d < CUT_TO
}
/** Polar (angle from +x, counter-clockwise seen from above; north = -z) to world. */
const polar = (a: number, r: number, y = 0) => new Vector3(Math.cos(a) * r, y, -Math.sin(a) * r)

export const PORTAL_POS = PORTAL_BAYS.map((b) => polar(bayAngle(b), R - 1.15, 2.35))
/** Where the traveller stands in front of a portal. */
const STAND = PORTAL_BAYS.map((b) => polar(bayAngle(b), R - 3.2))

// ---------- Procedural textures ----------
function marbleFloor() {
  const S = 1024
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  grad.addColorStop(0, '#f2e6cf')
  grad.addColorStop(1, '#d9c4a0')
  g.fillStyle = grad
  g.fillRect(0, 0, S, S)
  // veins
  let seed = 3
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  g.strokeStyle = 'rgba(120, 95, 60, 0.12)'
  for (let i = 0; i < 140; i++) {
    g.lineWidth = 0.5 + rnd() * 1.5
    g.beginPath()
    let x = rnd() * S
    let y = rnd() * S
    g.moveTo(x, y)
    for (let k = 0; k < 8; k++) {
      x += (rnd() - 0.5) * 70
      y += (rnd() - 0.5) * 70
      g.lineTo(x, y)
    }
    g.stroke()
  }
  // inlaid rings (as in the painting)
  const rings: [number, number, string][] = [
    [0.2, 10, '#5a4630'],
    [0.235, 4, '#2f7f86'],
    [0.47, 14, '#6b5338'],
    [0.5, 5, '#2f7f86'],
    [0.53, 3, '#c9a46a'],
    [0.86, 16, '#5a4630'],
    [0.9, 4, '#c9a46a'],
  ]
  for (const [rr, w, col] of rings) {
    g.strokeStyle = col
    g.lineWidth = w
    g.beginPath()
    g.arc(S / 2, S / 2, rr * (S / 2), 0, Math.PI * 2)
    g.stroke()
  }
  // compass rose of radial lines in the inner ring
  g.strokeStyle = 'rgba(90, 70, 48, 0.35)'
  g.lineWidth = 2
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2
    g.beginPath()
    g.moveTo(S / 2 + Math.cos(a) * S * 0.25, S / 2 + Math.sin(a) * S * 0.25)
    g.lineTo(S / 2 + Math.cos(a) * S * 0.46, S / 2 + Math.sin(a) * S * 0.46)
    g.stroke()
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

function screenTexture(hue: number) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 72
  const g = c.getContext('2d')!
  g.fillStyle = `hsl(${hue}, 70%, 12%)`
  g.fillRect(0, 0, 128, 72)
  g.strokeStyle = `hsl(${hue}, 90%, 65%)`
  g.fillStyle = `hsl(${hue}, 90%, 70%)`
  g.lineWidth = 1.5
  g.beginPath()
  for (let x = 0; x < 128; x += 4) g.lineTo(x, 40 + Math.sin(x * 0.12 + hue) * 14)
  g.stroke()
  for (let i = 0; i < 6; i++) g.fillRect(8 + i * 18, 60 - i * 5, 10, 5 + i * 5)
  g.beginPath()
  g.arc(105, 18, 10, 0, Math.PI * 1.4)
  g.stroke()
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

// ---------- Architecture ----------
const MARBLE = { color: '#e8d6b6', roughness: 0.55, metalness: 0.05 }
const MARBLE_DARK = { color: '#bfa57c', roughness: 0.6 }

function Column({ a }: { a: number }) {
  const p = polar(a, R - 0.35)
  return (
    <group position={p}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 0.6, 1.1]} />
        <meshStandardMaterial {...MARBLE_DARK} />
      </mesh>
      <mesh position={[0, WALL_H / 2, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.44, WALL_H - 1.2, 20]} />
        <meshStandardMaterial color="#d8b98e" roughness={0.35} metalness={0.1} />
      </mesh>
      <mesh position={[0, WALL_H - 0.45, 0]}>
        <boxGeometry args={[1.05, 0.5, 1.05]} />
        <meshStandardMaterial {...MARBLE_DARK} />
      </mesh>
    </group>
  )
}

/** One wall bay: an arch with either a portal recess or a glowing display case with a statue. */
function Bay({ i, portal }: { i: number; portal: boolean }) {
  const a = bayAngle(i)
  const chord = 2 * R * Math.sin(Math.PI / BAYS)
  const p = polar(a, R)
  const archR = chord / 2 - 0.75
  return (
    <group position={p} rotation={[0, a - Math.PI / 2, 0]}>
      {/* back wall (darker recess) */}
      <mesh position={[0, WALL_H / 2, 0.15]} receiveShadow>
        <planeGeometry args={[chord, WALL_H]} />
        <meshStandardMaterial color={portal ? '#3a3040' : '#cdb894'} roughness={0.8} side={DoubleSide} />
      </mesh>
      {/* arch frame */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (archR + 0.25), 2, -0.2]} castShadow>
          <boxGeometry args={[0.5, 4, 0.6]} />
          <meshStandardMaterial {...MARBLE} />
        </mesh>
      ))}
      <mesh position={[0, 4, -0.2]} rotation={[0, 0, 0]}>
        <torusGeometry args={[archR + 0.25, 0.25, 8, 24, Math.PI]} />
        <meshStandardMaterial {...MARBLE} />
      </mesh>
      {/* wall above the arch, with a carved frieze panel */}
      <mesh position={[0, 7.4, -0.15]}>
        <boxGeometry args={[chord, 5.2 - archR, 0.3]} />
        <meshStandardMaterial {...MARBLE} />
      </mesh>
      <mesh position={[0, 7.6, -0.32]}>
        <boxGeometry args={[chord - 1.4, 1.4, 0.05]} />
        <meshStandardMaterial color="#d9c6a4" roughness={0.9} />
      </mesh>
      {/* sconces */}
      {[-1, 1].map((s) => (
        <group key={`l${s}`} position={[s * (archR + 0.25), 3.3, -0.55]}>
          <mesh>
            <sphereGeometry args={[0.12, 10, 8]} />
            <meshStandardMaterial color="#ffd27a" emissive="#ffb347" emissiveIntensity={3} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {!portal && (
        <group position={[0, 0, -0.6]}>
          {/* display case with a statue, glowing teal */}
          <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.6, 0.8, 1]} />
            <meshStandardMaterial color="#5c5040" roughness={0.6} />
          </mesh>
          <mesh position={[0, 1.95, 0]}>
            <boxGeometry args={[1.5, 2.3, 0.9]} />
            <meshStandardMaterial color="#5ff0e0" emissive="#2fd6c8" emissiveIntensity={0.5} transparent opacity={0.35} roughness={0.1} />
          </mesh>
          <mesh position={[0, 1.85, 0]}>
            <capsuleGeometry args={[0.2, 1.1, 4, 10]} />
            <meshStandardMaterial color="#c7fff5" emissive="#7cf0e0" emissiveIntensity={0.6} />
          </mesh>
          <mesh position={[0, 2.65, 0]}>
            <sphereGeometry args={[0.17, 12, 10]} />
            <meshStandardMaterial color="#c7fff5" emissive="#7cf0e0" emissiveIntensity={0.6} />
          </mesh>
        </group>
      )}
    </group>
  )
}

function Rotunda() {
  const floor = useMemo(marbleFloor, [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[R, 96]} />
        <meshStandardMaterial map={floor} roughness={0.25} metalness={0.15} />
      </mesh>
      {Array.from({ length: BAYS }, (_, i) =>
        i === ENTRANCE_BAY || isCut(bayAngle(i)) ? null : <Bay key={i} i={i} portal={PORTAL_BAYS.includes(i)} />,
      )}
      {Array.from({ length: BAYS }, (_, i) => {
        const a = bayAngle(i) + Math.PI / BAYS
        return isCut(a) ? null : <Column key={i} a={a} />
      })}
      {/* cornice (back half only, cutaway) */}
      {/* rotation -90° on X maps the torus angle t to our polar angle a = t, so the arc starts at CUT_TO */}
      <mesh position={[0, WALL_H, 0]} rotation={[-Math.PI / 2, 0, (CUT_TO * Math.PI) / 180]}>
        <torusGeometry args={[R - 0.5, 0.45, 8, 96, ((360 - (CUT_TO - CUT_FROM)) * Math.PI) / 180]} />
        <meshStandardMaterial {...MARBLE_DARK} />
      </mesh>
      {/* low marble rim where the wall is cut away */}
      <mesh position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, (CUT_FROM * Math.PI) / 180]}>
        <torusGeometry args={[R - 0.3, 0.3, 6, 64, ((CUT_TO - CUT_FROM) * Math.PI) / 180]} />
        <meshStandardMaterial {...MARBLE_DARK} />
      </mesh>
    </group>
  )
}

function Desks() {
  const screens = useMemo(() => [190, 175, 200, 160].map(screenTexture), [])
  const segments = useMemo(() => {
    const list: { a0: number; a1: number }[] = []
    for (let k = 0; k < 4; k++) {
      const start = DESK_GAPS[k] + GAP
      const end = (DESK_GAPS[(k + 1) % 4] || 360) - GAP
      list.push({ a0: (start * Math.PI) / 180, a1: (end * Math.PI) / 180 })
    }
    return list
  }, [])
  return (
    <group>
      {segments.map((s, k) => {
        const mid = (DESK_IN + DESK_OUT) / 2
        const n = 5
        return (
          <group key={k}>
            {/* curved desk top */}
            <mesh position={[0, 0.82, 0]} rotation={[-Math.PI / 2, 0, s.a0]} castShadow receiveShadow>
              <ringGeometry args={[DESK_IN, DESK_OUT, 40, 1, 0, s.a1 - s.a0]} />
              <meshStandardMaterial color="#e9e6df" roughness={0.4} side={DoubleSide} />
            </mesh>
            <mesh position={[0, 0.4, 0]} rotation={[0, s.a0, 0]} castShadow>
              <cylinderGeometry args={[DESK_OUT - 0.05, DESK_OUT - 0.05, 0.8, 40, 1, true, Math.PI / 2, s.a1 - s.a0]} />
              <meshStandardMaterial color="#cfcbc2" roughness={0.6} side={DoubleSide} />
            </mesh>
            {/* glowing screens facing the centre */}
            {Array.from({ length: n }, (_, j) => {
              const a = s.a0 + ((j + 0.5) / n) * (s.a1 - s.a0)
              const p = polar(a, mid + 0.35, 1.25)
              return (
                <mesh key={j} position={p} rotation={[0, a + Math.PI / 2 + Math.PI, 0]}>
                  <planeGeometry args={[0.95, 0.55]} />
                  <meshBasicMaterial map={screens[(k + j) % 4]} toneMapped={false} side={DoubleSide} />
                </mesh>
              )
            })}
          </group>
        )
      })}
    </group>
  )
}

/** A scientist at work: white coat, idle sway (decor). */
function Scientist({ a, r, face }: { a: number; r: number; face: number }) {
  const g = useRef<Group>(null)
  const p = polar(a, r)
  const ph = useMemo(() => Math.random() * 10, [])
  useFrame((s) => {
    if (g.current) g.current.rotation.z = Math.sin(s.clock.elapsedTime * 0.8 + ph) * 0.03
  })
  return (
    <group ref={g} position={p} rotation={[0, face, 0]}>
      <mesh position={[0, 0.75, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.32, 1.5, 12]} />
        <meshStandardMaterial color="#f4f4f0" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.62, 0]} castShadow>
        <sphereGeometry args={[0.15, 12, 10]} />
        <meshStandardMaterial color="#c99a7a" roughness={0.7} />
      </mesh>
    </group>
  )
}

/** Portal disc using the portal artwork (black background removed by additive blending). */
function PortalDisc({ tex, color, size, spin, intensity = 1 }: { tex: Texture; color: string; size: number; spin: number; intensity?: number }) {
  const a = useRef<Mesh>(null)
  const b = useRef<Mesh>(null)
  const col = useMemo(() => new Color(color).multiplyScalar(intensity), [color, intensity])
  useFrame((_, dt) => {
    if (a.current) a.current.rotation.z -= dt * spin
    if (b.current) b.current.rotation.z += dt * spin * 1.6
  })
  return (
    <group>
      <mesh ref={a}>
        <planeGeometry args={[size, size]} />
        <meshBasicMaterial map={tex} color={col} transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={b} scale={0.72}>
        <planeGeometry args={[size, size]} />
        <meshBasicMaterial map={tex} color={col} transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

function CentralPortal({ tex }: { tex: Texture }) {
  const beam = useRef<Mesh>(null)
  useFrame((s) => {
    if (beam.current) (beam.current.material as { opacity: number }).opacity = 0.1 + Math.sin(s.clock.elapsedTime * 2) * 0.04
  })
  return (
    <group>
      {/* console */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[CONSOLE_R - 0.2, CONSOLE_R, 0.9, 40]} />
        <meshStandardMaterial color="#d8d4ca" roughness={0.45} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.91, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.2, CONSOLE_R - 0.3, 48]} />
        <meshStandardMaterial color="#8ff5ff" emissive="#4fe0ff" emissiveIntensity={0.8} />
      </mesh>
      <mesh ref={beam} position={[0, 2.8, 0]}>
        <cylinderGeometry args={[0.6, 1.2, 3.8, 24, 1, true]} />
        <meshBasicMaterial color="#9fefff" transparent opacity={0.12} blending={AdditiveBlending} side={DoubleSide} depthWrite={false} />
      </mesh>
      <Billboard position={[0, 5.6, 0]}>
        <PortalDisc tex={tex} color="#bcd8ff" size={8} spin={0.25} intensity={0.75} />
      </Billboard>
      <pointLight position={[0, 5, 1]} color="#a8e4ff" intensity={30} distance={16} />
      <Sparkles count={80} scale={[7, 7, 3]} position={[0, 5.5, 0]} size={4} speed={0.6} color="#cfefff" />
    </group>
  )
}

function RoomPortal({ tex, spot, index, near, entering }: { tex: Texture; spot: PortalSpot; index: number; near: boolean; entering: boolean }) {
  const pos = PORTAL_POS[index]
  const color = spot.done ? '#ffd27a' : spot.color
  const g = useRef<Group>(null)
  useFrame((_, dt) => {
    if (!g.current) return
    const k = entering ? 1.5 : near ? 1.15 : 1
    g.current.scale.setScalar(MathUtils.damp(g.current.scale.x, k, 4, dt))
  })
  return (
    <group position={pos} rotation={[0, Math.atan2(-pos.x, -pos.z), 0]}>
      <group ref={g}>
        <PortalDisc tex={tex} color={color} size={3.6} spin={entering ? 3 : near ? 1.1 : 0.45} intensity={near || entering ? 1.6 : 1.1} />
      </group>
      <pointLight color={color} intensity={near ? 22 : 10} distance={7} position={[0, 0, 1]} />
      <Suspense fallback={null}>
        <Text font={fontUrl} position={[0, 2.55, 0.1]} fontSize={0.42} color="#ffe2a8" anchorX="center" outlineWidth={0.02} outlineColor="#3a2410">
          {spot.name}
        </Text>
        <Text font={fontUrl} position={[0, 2.12, 0.1]} fontSize={0.24} color="#f6d9a0" anchorX="center" outlineWidth={0.015} outlineColor="#3a2410">
          {spot.badge}
        </Text>
      </Suspense>
      <Sparkles count={24} scale={[2.6, 3, 1]} size={3} speed={0.5} color={color} />
    </group>
  )
}

// ---------- Player, collisions, camera ----------
const WALK = 4.2
const keysDown = { l: false, r: false, u: false, d: false }

/** Keeps the traveller inside the rotunda and out of the console and the desks (except through the aisles). */
function collide(p: Vector3) {
  const r = Math.hypot(p.x, p.z)
  const a = (((Math.atan2(-p.z, p.x) * 180) / Math.PI) % 360 + 360) % 360
  const scale = (nr: number) => {
    const k = nr / Math.max(r, 0.001)
    p.x *= k
    p.z *= k
  }
  if (r > R - 1.6) scale(R - 1.6)
  if (r < CONSOLE_R + 0.45) scale(CONSOLE_R + 0.45)
  const inAisle = DESK_GAPS.some((g) => Math.min(Math.abs(a - g), 360 - Math.abs(a - g)) < GAP - 3)
  if (!inAisle && r > DESK_IN - 0.4 && r < DESK_OUT + 0.4) scale(r < (DESK_IN + DESK_OUT) / 2 ? DESK_IN - 0.4 : DESK_OUT + 0.4)
}

function Player({ portals, entering, onNear, onEnter, enterRequest }: Props & { nearId?: string | null }) {
  const root = useRef<Group>(null)
  const speed = useRef(0)
  const pos = useRef(new Vector3(0, 0, 10))
  const target = useRef<Vector3 | null>(null)
  const pendingPortal = useRef<number | null>(null)
  const heading = useRef(Math.PI)
  const nearRef = useRef<number | null>(null)
  const touchedRef = useRef<number | null>(null)
  const stepAcc = useRef(0)
  const camera = useThree((s) => s.camera)
  const camPos = useRef(new Vector3(0, 12, 21))
  const camLook = useRef(new Vector3(0, 1, 9))
  const size = useThree((s) => s.size)

  // Floor clicks and portal clicks come in through this event.
  useEffect(() => {
    const onGo = (e: Event) => {
      const d = (e as CustomEvent).detail as { x: number; z: number; portal?: number }
      if (d.portal !== undefined) {
        target.current = STAND[d.portal].clone()
        pendingPortal.current = d.portal
      } else {
        target.current = new Vector3(d.x, 0, d.z)
        pendingPortal.current = null
      }
    }
    window.addEventListener('lobby-go', onGo)
    return () => window.removeEventListener('lobby-go', onGo)
  }, [])

  useEffect(() => {
    if (enterRequest > 0 && nearRef.current !== null) onEnter(portals[nearRef.current].id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enterRequest])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const p = pos.current
    const enteringIdx = entering ? portals.findIndex((x) => x.id === entering) : -1
    let vx = 0
    let vz = 0
    if (enteringIdx >= 0) {
      // walk into the portal
      const to = PORTAL_POS[enteringIdx]
      const dx = to.x - p.x
      const dz = to.z - p.z
      const d = Math.hypot(dx, dz)
      if (d > 0.2) {
        vx = (dx / d) * WALK
        vz = (dz / d) * WALK
      }
    } else {
      const kx = (keysDown.r ? 1 : 0) - (keysDown.l ? 1 : 0)
      const kz = (keysDown.d ? 1 : 0) - (keysDown.u ? 1 : 0)
      if (kx || kz) {
        const n = Math.hypot(kx, kz)
        vx = (kx / n) * WALK
        vz = (kz / n) * WALK
        target.current = null
        pendingPortal.current = null
      } else if (target.current) {
        const dx = target.current.x - p.x
        const dz = target.current.z - p.z
        const d = Math.hypot(dx, dz)
        if (d < 0.25) {
          target.current = null
          if (pendingPortal.current !== null) {
            const i = pendingPortal.current
            pendingPortal.current = null
            onEnter(portals[i].id)
          }
        } else {
          const s = Math.min(WALK, d * 3 + 1)
          vx = (dx / d) * s
          vz = (dz / d) * s
        }
      }
    }
    p.x += vx * dt
    p.z += vz * dt
    if (enteringIdx < 0) collide(p)
    const v = Math.hypot(vx, vz)
    speed.current = MathUtils.damp(speed.current, v, 10, dt)
    if (v > 0.1) {
      const want = Math.atan2(vx, vz)
      let diff = want - heading.current
      diff = Math.atan2(Math.sin(diff), Math.cos(diff))
      heading.current += diff * Math.min(1, dt * 12)
      stepAcc.current += v * dt
      if (stepAcc.current > 0.75) {
        stepAcc.current = 0
        sfx.step()
      }
    }
    if (root.current) {
      root.current.position.copy(p)
      root.current.rotation.y = heading.current
      if (enteringIdx >= 0) root.current.scale.setScalar(MathUtils.damp(root.current.scale.x, 0.2, 2.5, dt))
    }

    // Walking into a portal goes through it (no key needed).
    if (enteringIdx < 0) {
      PORTAL_POS.forEach((pp, i) => {
        if (touchedRef.current === null && Math.hypot(pp.x - p.x, pp.z - p.z) < 1.7) {
          touchedRef.current = i
          onEnter(portals[i].id)
        }
      })
    }

    // Nearest portal.
    let best: number | null = null
    let bd = 2.6
    STAND.forEach((s, i) => {
      const d = Math.hypot(s.x - p.x, s.z - p.z)
      if (d < bd) {
        bd = d
        best = i
      }
    })
    if (best !== nearRef.current) {
      nearRef.current = best
      onNear(best === null ? null : portals[best].id)
      if (best !== null) sfx.hover()
    }

    // Identity V–style camera: high angle, behind and above, smooth follow. Portrait screens: further back.
    const portrait = size.width / size.height < 0.9
    const back = portrait ? 13 : 9.5
    const up = portrait ? 15 : 11
    if (enteringIdx >= 0) {
      const to = PORTAL_POS[enteringIdx]
      const inward = new Vector3(-to.x, 0, -to.z).normalize()
      camPos.current.lerp(new Vector3(to.x + inward.x * 6, 4, to.z + inward.z * 6), 1 - Math.exp(-dt * 2.5))
      camLook.current.lerp(to, 1 - Math.exp(-dt * 3))
    } else {
      camPos.current.lerp(new Vector3(p.x * 0.85, up, p.z + back), 1 - Math.exp(-dt * 3))
      camLook.current.lerp(new Vector3(p.x, 1, p.z - 1.5), 1 - Math.exp(-dt * 4))
    }
    camera.position.copy(camPos.current)
    camera.lookAt(camLook.current)
  })

  return (
    <group ref={root}>
      <Traveller3D speed={speed} />
      {/* soft contact glow under the feet */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.38, 0.5, 32]} />
        <meshBasicMaterial color="#7cf0ff" transparent opacity={0.45} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Scene(props: Props & { nearId: string | null }) {
  const tex = useTexture('/scenes/portal.webp')
  tex.colorSpace = SRGBColorSpace
  return (
    <>
      <color attach="background" args={['#1a130d']} />
      <fog attach="fog" args={['#2a1e14', 24, 48]} />
      <hemisphereLight args={['#fff1d6', '#6b5338', 0.9]} />
      <directionalLight
        position={[6, 22, 8]}
        intensity={2.2}
        color="#fff3dc"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-bias={-0.0004}
      />
      <Rotunda />
      <Desks />
      <CentralPortal tex={tex} />
      {props.portals.map((s, i) => (
        <RoomPortal key={s.id} tex={tex} spot={s} index={i} near={props.nearId === s.id} entering={props.entering === s.id} />
      ))}
      {[
        [40, 7.2, 1],
        [60, 4.4, 0],
        [135, 7.3, 1],
        [205, 4.4, 0],
        [235, 7.2, 1],
        [330, 4.4, 0],
      ].map(([deg, r, outer], i) => {
        const a = (deg * Math.PI) / 180
        return <Scientist key={i} a={a} r={r} face={outer ? Math.atan2(-Math.cos(a), Math.sin(a)) + Math.PI : Math.atan2(Math.cos(a), -Math.sin(a)) + Math.PI} />
      })}
      {/* dust in the light */}
      <Sparkles count={160} scale={[26, 9, 26]} position={[0, 4.5, 0]} size={2} speed={0.15} color="#fff1d0" opacity={0.6} />
      <Player {...props} />
      {/* clickable floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.01, 0]}
        visible={false}
        onPointerDown={(e) => {
          e.stopPropagation()
          window.dispatchEvent(new CustomEvent('lobby-go', { detail: { x: e.point.x, z: e.point.z } }))
        }}
      >
        <circleGeometry args={[R, 48]} />
        <meshBasicMaterial />
      </mesh>
      {/* clickable portals */}
      {PORTAL_POS.map((p, i) => (
        <mesh
          key={i}
          position={p}
          rotation={[0, Math.atan2(-p.x, -p.z), 0]}
          visible={false}
          onPointerDown={(e) => {
            e.stopPropagation()
            window.dispatchEvent(new CustomEvent('lobby-go', { detail: { x: 0, z: 0, portal: i } }))
          }}
          onPointerOver={() => (document.body.style.cursor = 'pointer')}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <planeGeometry args={[3, 3.6]} />
          <meshBasicMaterial />
        </mesh>
      ))}
    </>
  )
}

/** The 3D lobby. Keyboard: arrows / WASD / ZQSD; E or Enter at a portal. Click the floor or a portal to walk. */
export default function LobbyWorld(props: Props & { nearId: string | null }) {
  useEffect(() => {
    const map: Record<string, keyof typeof keysDown> = {
      arrowleft: 'l',
      a: 'l',
      q: 'l',
      arrowright: 'r',
      d: 'r',
      arrowup: 'u',
      w: 'u',
      z: 'u',
      arrowdown: 'd',
      s: 'd',
    }
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, dialog')) return
      const k = map[e.key.toLowerCase()]
      if (k) {
        keysDown[k] = true
        e.preventDefault()
      }
    }
    const up = (e: KeyboardEvent) => {
      const k = map[e.key.toLowerCase()]
      if (k) keysDown[k] = false
    }
    const blur = () => Object.keys(keysDown).forEach((k) => (keysDown[k as keyof typeof keysDown] = false))
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      blur()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [])

  return (
    <div className="lobby3d" aria-hidden="true">
      <Canvas shadows dpr={[1, 1.75]} camera={{ fov: 42, near: 0.1, far: 120, position: [0, 12, 21] }} gl={{ antialias: true }}>
        <Suspense fallback={null}>
          <Scene {...props} />
        </Suspense>
      </Canvas>
    </div>
  )
}
