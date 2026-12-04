import { useEffect, useMemo, useRef } from 'react'
import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import type { AmbientLight, DirectionalLight, Group, HemisphereLight, Mesh, Texture } from 'three'
import { AdditiveBlending, Color, MathUtils, Vector3 } from 'three'
import { sfx } from '../lib/sound'
import type { Grade } from '../game/scenes'
import { Traveller3D } from '../lobby3d/Traveller3D'
import { ImageProp } from './ImageProp'

// ---------- Keyboard (shared by all 3D scenes) ----------
export const keysDown = { l: false, r: false, u: false, d: false }
const KEYMAP: Record<string, keyof typeof keysDown> = {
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
export function useMoveKeys() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, dialog')) return
      const k = KEYMAP[e.key.toLowerCase()]
      if (k) {
        keysDown[k] = true
        e.preventDefault()
      }
    }
    const up = (e: KeyboardEvent) => {
      const k = KEYMAP[e.key.toLowerCase()]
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
}

// ---------- Geometry helpers ----------
export type Bounds = { kind: 'circle'; r: number } | { kind: 'rect'; w: number; d: number }
export interface Obstacle {
  x: number
  z: number
  r: number
}

export function collide(p: Vector3, bounds: Bounds, obstacles: Obstacle[]) {
  if (bounds.kind === 'circle') {
    const r = Math.hypot(p.x, p.z)
    const max = bounds.r - 1.2
    if (r > max) {
      p.x *= max / r
      p.z *= max / r
    }
  } else {
    p.x = Math.max(-bounds.w / 2 + 1, Math.min(bounds.w / 2 - 1, p.x))
    p.z = Math.max(-bounds.d / 2 + 1, Math.min(bounds.d / 2 - 0.6, p.z))
  }
  for (const o of obstacles) {
    const dx = p.x - o.x
    const dz = p.z - o.z
    const d = Math.hypot(dx, dz)
    const min = o.r + 0.4
    if (d < min) {
      const k = min / Math.max(d, 0.001)
      p.x = o.x + dx * k
      p.z = o.z + dz * k
    }
  }
}

/** Point in front of an exhibit, toward the centre of the room, where the traveller stands to use it. */
export function standPoint(x: number, z: number, dist = 1.8) {
  const d = Math.hypot(x, z) || 1
  return new Vector3(x - (x / d) * dist, 0, z - (z / d) * dist)
}

// ---------- Portal artwork disc ----------
export function PortalDisc({ tex, color, size, spin, intensity = 1 }: { tex: Texture; color: string; size: number; spin: number; intensity?: number }) {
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

// ---------- Interactive marker on an exhibit ----------
export type MarkState = 'open' | 'next' | 'done' | 'locked'
const MARK_COLOR: Record<MarkState, string> = { open: '#f6d9a0', next: '#ffd27a', done: '#7cf0e0', locked: '#6d6a66' }

/** Glowing floor ring (team image) where to stand, and a floating crystal (team image) above the exhibit. */
export function Marker({ x, z, top, state, near, tag }: { x: number; z: number; top: number; state: MarkState; near: boolean; tag?: string | null }) {
  const ring = useRef<Group>(null)
  const gem = useRef<Group>(null)
  const sp = standPoint(x, z)
  const color = MARK_COLOR[state]
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime
    if (ring.current) ring.current.scale.setScalar(state === 'next' || near ? 1 + Math.sin(t * 4) * 0.1 : 1)
    if (gem.current) {
      gem.current.position.y = top + 0.15 + Math.sin(t * 2) * 0.12
      gem.current.scale.setScalar(MathUtils.damp(gem.current.scale.x, near ? 1.35 : 1, 6, dt))
    }
  })
  return (
    <group>
      <group ref={ring} position={[sp.x, 0, sp.z]}>
        <ImageProp name="marker-ring" mode="face" height={0.9} position={[0, 0.02, 0]} color={color} opacity={state === 'locked' ? 0.35 : 1} />
      </group>
      {/* progression label on the floor spot in front of the exhibit (always on screen) */}
      {tag && !(near && state !== 'next') && (
        <Html center position={[sp.x, state === 'next' ? 1.5 : 1.1, sp.z]} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <span className={`mk-tag mk-tag--${state}`}>{tag}</span>
        </Html>
      )}
      <group ref={gem} position={[x, top + 0.15, z]}>
        <ImageProp name="marker-crystal" mode="face" height={state === 'locked' ? 0.9 : 1.35} position={[0, 0, 0]} color={color} opacity={state === 'locked' ? 0.4 : 1} />
        {state !== 'locked' && <pointLight color={color} intensity={near ? 6 : state === 'next' ? 4 : 1.5} distance={4} position={[0, 0.5, 0]} />}
      </group>
    </group>
  )
}

// ---------- Lighting that follows the story ----------
const GRADES: Record<Grade, { sky: string; ground: string; hemi: number; sun: string; sunI: number; fog: string }> = {
  warm: { sky: '#fff1d6', ground: '#6b5338', hemi: 0.9, sun: '#fff3dc', sunI: 2.2, fog: '#2a1e14' },
  golden: { sky: '#ffe7a8', ground: '#8a6a3a', hemi: 1.25, sun: '#ffd27a', sunI: 3, fog: '#3a2a12' },
  cold: { sky: '#a9c4ff', ground: '#2a3346', hemi: 0.55, sun: '#b8ccff', sunI: 1.2, fog: '#121a2a' },
  ruin: { sky: '#ff9a8a', ground: '#2a1414', hemi: 0.45, sun: '#ff7060', sunI: 0.9, fog: '#1e0c0c' },
  memory: { sky: '#cfe0ff', ground: '#3a3550', hemi: 0.6, sun: '#d8e4ff', sunI: 1.4, fog: '#1a1a2c' },
  night: { sky: '#5a6aa0', ground: '#101420', hemi: 0.3, sun: '#7080c0', sunI: 0.5, fog: '#080a14' },
}

export function GradeLights({ grade, glitch, scale = 1, size = 14 }: { grade: Grade; glitch?: boolean; scale?: number; size?: number }) {
  const hemi = useRef<HemisphereLight>(null)
  const sun = useRef<DirectionalLight>(null)
  const amb = useRef<AmbientLight>(null)
  const scene = useThree((s) => s.scene)
  const c = useMemo(() => ({ sky: new Color(), ground: new Color(), sun: new Color(), fog: new Color() }), [])
  useFrame((s, dt) => {
    const g = GRADES[grade]
    const k = 1 - Math.exp(-dt * 1.5)
    c.sky.set(g.sky)
    c.ground.set(g.ground)
    c.sun.set(g.sun)
    c.fog.set(g.fog)
    const flick = glitch ? (Math.random() > 0.9 ? 0.3 : 1) : 1
    if (hemi.current) {
      hemi.current.color.lerp(c.sky, k)
      hemi.current.groundColor.lerp(c.ground, k)
      hemi.current.intensity = MathUtils.lerp(hemi.current.intensity, g.hemi * scale * flick, k * 3)
    }
    if (sun.current) {
      sun.current.color.lerp(c.sun, k)
      sun.current.intensity = MathUtils.lerp(sun.current.intensity, g.sunI * scale * flick, k * 3)
    }
    if (amb.current) amb.current.intensity = 0.15 * scale + Math.sin(s.clock.elapsedTime * 0.5) * 0.02
    scene.fog?.color.lerp(c.fog, k)
    ;(scene.background as Color | null)?.lerp(c.fog, k)
  })
  return (
    <>
      <color attach="background" args={['#1a130d']} />
      <fog attach="fog" args={['#2a1e14', size * 1.8, size * 3.6]} />
      <ambientLight ref={amb} intensity={0.15} />
      <hemisphereLight ref={hemi} args={['#fff1d6', '#6b5338', 0.9]} />
      <directionalLight
        ref={sun}
        position={[6, 22, 8]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-size}
        shadow-camera-right={size}
        shadow-camera-top={size}
        shadow-camera-bottom={-size}
        shadow-bias={-0.0004}
      />
    </>
  )
}

// ---------- Player + camera ----------
export interface PlayerProps {
  start: [number, number]
  bounds: Bounds
  obstacles: Obstacle[]
  /** Stand points of the interactive things (exhibits, exit portal), in order. */
  points: Vector3[]
  /** Story open on this exhibit: the camera frames it. */
  focus: { pos: Vector3; look: Vector3 } | null
  /** Exit portal (walking into it), or null. */
  exiting: Vector3 | null
  camUp: number
  camBack: number
  onNear: (i: number | null) => void
  onArrive: (i: number) => void
  activateRequest: number
  onActivate: (i: number) => void
  /** Point that activates by simply walking onto it (the exit portal). */
  autoIndex?: number
}

const WALK = 4.2

export function Player({ start, bounds, obstacles, points, focus, exiting, camUp, camBack, onNear, onArrive, activateRequest, onActivate, autoIndex }: PlayerProps) {
  // Inside the auto zone at the previous frame (starts true so spawning near it doesn't trigger).
  const wasInAuto = useRef(true)
  const root = useRef<Group>(null)
  const speed = useRef(0)
  const pos = useRef(new Vector3(start[0], 0, start[1]))
  const target = useRef<Vector3 | null>(null)
  const pending = useRef<number | null>(null)
  const heading = useRef(Math.PI)
  const nearRef = useRef<number | null>(null)
  const stepAcc = useRef(0)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const camPos = useRef(new Vector3(start[0], camUp, start[1] + camBack))
  const camLook = useRef(new Vector3(start[0], 1, start[1]))

  useEffect(() => {
    const onGo = (e: Event) => {
      const d = (e as CustomEvent).detail as { x: number; z: number; point?: number }
      if (d.point !== undefined) {
        target.current = points[d.point].clone()
        pending.current = d.point
      } else {
        target.current = new Vector3(d.x, 0, d.z)
        pending.current = null
      }
    }
    window.addEventListener('world-go', onGo)
    return () => window.removeEventListener('world-go', onGo)
  }, [points])

  useEffect(() => {
    if (activateRequest > 0 && nearRef.current !== null) onActivate(nearRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activateRequest])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const p = pos.current
    let vx = 0
    let vz = 0
    if (exiting) {
      const dx = exiting.x - p.x
      const dz = exiting.z - p.z
      const d = Math.hypot(dx, dz)
      if (d > 0.2) {
        vx = (dx / d) * WALK
        vz = (dz / d) * WALK
      }
    } else if (!focus) {
      const kx = (keysDown.r ? 1 : 0) - (keysDown.l ? 1 : 0)
      const kz = (keysDown.d ? 1 : 0) - (keysDown.u ? 1 : 0)
      if (kx || kz) {
        const n = Math.hypot(kx, kz)
        vx = (kx / n) * WALK
        vz = (kz / n) * WALK
        target.current = null
        pending.current = null
      } else if (target.current) {
        const dx = target.current.x - p.x
        const dz = target.current.z - p.z
        const d = Math.hypot(dx, dz)
        if (d < 0.25) {
          target.current = null
          if (pending.current !== null) {
            const i = pending.current
            pending.current = null
            onArrive(i)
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
    if (!exiting) collide(p, bounds, obstacles)
    const v = Math.hypot(vx, vz)
    speed.current = MathUtils.damp(speed.current, v, 10, dt)
    let want: number | null = v > 0.1 ? Math.atan2(vx, vz) : null
    if (focus && want === null) want = Math.atan2(focus.look.x - p.x, focus.look.z - p.z)
    if (want !== null) {
      let diff = want - heading.current
      diff = Math.atan2(Math.sin(diff), Math.cos(diff))
      heading.current += diff * Math.min(1, dt * 10)
    }
    if (v > 0.1) {
      stepAcc.current += v * dt
      if (stepAcc.current > 0.75) {
        stepAcc.current = 0
        sfx.step()
      }
    }
    if (root.current) {
      root.current.position.copy(p)
      root.current.rotation.y = heading.current
      root.current.scale.setScalar(MathUtils.damp(root.current.scale.x, exiting ? 0.2 : 1, 2.5, dt))
    }

    // Walking onto the auto point (exit portal) activates it, once, when entering its zone.
    if (autoIndex !== undefined && !exiting && !focus) {
      const ap = points[autoIndex]
      const inside = Math.hypot(ap.x - p.x, ap.z - p.z) < 0.9
      if (inside && !wasInAuto.current) onActivate(autoIndex)
      wasInAuto.current = inside
    }

    let best: number | null = null
    let bd = 2.2
    points.forEach((s, i) => {
      const d = Math.hypot(s.x - p.x, s.z - p.z)
      if (d < bd) {
        bd = d
        best = i
      }
    })
    if (best !== nearRef.current) {
      nearRef.current = best
      onNear(best)
      if (best !== null) sfx.hover()
    }

    // High-angle follow camera (portrait screens: further back). Story open: frame the exhibit.
    const portrait = size.width / size.height < 0.9
    const k = 1 - Math.exp(-dt * (focus || exiting ? 2.2 : 3))
    if (exiting) {
      camPos.current.lerp(new Vector3(exiting.x * 0.6, 4, exiting.z * 0.6 + 6), k)
      camLook.current.lerp(new Vector3(exiting.x, 1.6, exiting.z), k)
    } else if (focus) {
      camPos.current.lerp(focus.pos, k)
      camLook.current.lerp(focus.look, k)
    } else {
      camPos.current.lerp(new Vector3(p.x * 0.85, portrait ? camUp * 1.35 : camUp, p.z + (portrait ? camBack * 1.35 : camBack)), k)
      camLook.current.lerp(new Vector3(p.x, 1, p.z - 1.5), 1 - Math.exp(-dt * 4))
    }
    camera.position.copy(camPos.current)
    camera.lookAt(camLook.current)
  })

  return (
    <group ref={root}>
      <Traveller3D speed={speed} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.38, 0.5, 32]} />
        <meshBasicMaterial color="#7cf0ff" transparent opacity={0.45} toneMapped={false} />
      </mesh>
    </group>
  )
}

/**
 * Camera framing for a story moment on an exhibit at (x, z) with its top at `top`.
 * The exhibits are cut-out pictures facing the front of the room (+z), so the camera stands in front of them
 * (slightly toward the centre to stay clear of the side walls), far enough for tall ones to fit, and looks
 * low so the exhibit sits above the story box at the bottom of the screen.
 */
export function focusOn(x: number, z: number, top: number, back = false) {
  // The 2046 piece at the back of the room: a closer, higher view that stays in front of the exhibits standing before it.
  if (back) {
    const d = Math.hypot(x, z) || 1
    return {
      pos: new Vector3(x - (x / d) * 5.2, Math.max(3.2, top + 1.6), z - (z / d) * 5.2 + 1.2),
      look: new Vector3(x, Math.max(1.2, top * 0.6), z),
    }
  }
  const dist = 4.2 + top * 0.75
  return {
    pos: new Vector3(x * 0.82, Math.max(2.4, top * 0.75 + 1), z + dist),
    look: new Vector3(x, Math.max(0.5, top * 0.32), z),
  }
}
