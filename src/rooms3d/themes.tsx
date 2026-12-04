import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import type { Group, Mesh, Points, Texture } from 'three'
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, RepeatWrapping, SRGBColorSpace } from 'three'
import type { Bounds, Obstacle } from './shared'
import { PortalDisc } from './shared'

/** Exhibit positions in story order: intro (2006–2026), 2030, 2035, 2040, ending (2046). */
export interface Exhibit {
  x: number
  z: number
  top: number
}

export interface Theme {
  bounds: Bounds
  start: [number, number]
  exit: [number, number]
  camUp: number
  camBack: number
  size: number
  light: number
  exhibits: Exhibit[]
  obstacles: Obstacle[]
  Env: (p: { tex: Texture; unlocked: boolean[] }) => ReactNode
}

// ---------- texture helpers ----------
function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, repeat = 1) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d')!, size)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  if (repeat !== 1) {
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(repeat, repeat)
  }
  return t
}

function veins(g: CanvasRenderingContext2D, s: number, color: string, n: number, seed0 = 7) {
  let seed = seed0
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  g.strokeStyle = color
  for (let i = 0; i < n; i++) {
    g.lineWidth = 0.5 + rnd() * 1.5
    g.beginPath()
    let x = rnd() * s
    let y = rnd() * s
    g.moveTo(x, y)
    for (let k = 0; k < 7; k++) {
      x += (rnd() - 0.5) * s * 0.08
      y += (rnd() - 0.5) * s * 0.08
      g.lineTo(x, y)
    }
    g.stroke()
  }
}

function screenTex(hue: number, kind = 0) {
  return canvasTex(128, (g) => {
    g.fillStyle = `hsl(${hue}, 60%, 10%)`
    g.fillRect(0, 0, 128, 128)
    g.strokeStyle = g.fillStyle = `hsl(${hue}, 90%, 65%)`
    g.lineWidth = 2
    if (kind === 0) {
      g.beginPath()
      for (let x = 0; x < 128; x += 4) g.lineTo(x, 70 + Math.sin(x * 0.1 + hue) * 22)
      g.stroke()
      for (let i = 0; i < 6; i++) g.fillRect(10 + i * 18, 118 - i * 8, 10, i * 8)
    } else {
      g.beginPath()
      g.arc(64, 64, 40, 0, Math.PI * 1.6)
      g.stroke()
      g.beginPath()
      g.arc(64, 64, 24, 0.5, Math.PI * 1.9)
      g.stroke()
      g.font = '14px monospace'
      g.fillText('2046', 46, 70)
    }
  })
}

// ---------- shared pieces ----------
const MARBLE = { color: '#e8d6b6', roughness: 0.55 }

/** Rectangular hall walls (back + sides; front cut away for the camera) with arches. */
function HallWalls({ w, d, h, color, arch = MARBLE.color, arches = true }: { w: number; d: number; h: number; color: string; arch?: string; arches?: boolean }) {
  const bays = Math.round(w / 4)
  return (
    <group>
      <mesh position={[0, h / 2, -d / 2]} receiveShadow>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * w) / 2, h / 2, 0]} rotation={[0, -s * (Math.PI / 2), 0]} receiveShadow>
          <planeGeometry args={[d, h]} />
          <meshStandardMaterial color={color} roughness={0.85} />
        </mesh>
      ))}
      {arches &&
        Array.from({ length: bays + 1 }, (_, i) => {
          const x = -w / 2 + (i * w) / bays
          return (
            <group key={i} position={[x, 0, -d / 2 + 0.35]}>
              <mesh position={[0, h / 2, 0]} castShadow>
                <cylinderGeometry args={[0.32, 0.38, h, 16]} />
                <meshStandardMaterial color={arch} roughness={0.4} />
              </mesh>
            </group>
          )
        })}
      {arches &&
        Array.from({ length: bays }, (_, i) => {
          const x = -w / 2 + ((i + 0.5) * w) / bays
          return (
            <mesh key={`a${i}`} position={[x, h * 0.62, -d / 2 + 0.3]}>
              <torusGeometry args={[w / bays / 2 - 0.35, 0.18, 8, 24, Math.PI]} />
              <meshStandardMaterial color={arch} roughness={0.5} />
            </mesh>
          )
        })}
    </group>
  )
}

/** The 2046 window: a golden portal on the back wall, dim until the ending is unlocked. */
function Window2046({ tex, x, z, y = 3.4, unlocked, size = 3.6 }: { tex: Texture; x: number; z: number; y?: number; unlocked: boolean; size?: number }) {
  return (
    <group position={[x, y, z + 0.2]}>
      <mesh position={[0, 0, -0.05]}>
        <circleGeometry args={[size * 0.46, 48]} />
        <meshStandardMaterial color="#1d1520" />
      </mesh>
      <mesh>
        <torusGeometry args={[size * 0.47, 0.12, 8, 48]} />
        <meshStandardMaterial color="#c99a52" metalness={0.7} roughness={0.3} />
      </mesh>
      <PortalDisc tex={tex} color={unlocked ? '#ffd27a' : '#5a5560'} size={size} spin={unlocked ? 0.5 : 0.1} intensity={unlocked ? 1.3 : 0.5} />
      {unlocked && <pointLight color="#ffd27a" intensity={12} distance={8} position={[0, 0, 1]} />}
    </group>
  )
}

function GlassTank({ x, z, h = 3, r = 0.9, color = '#5ff0e0', children }: { x: number; z: number; h?: number; r?: number; color?: string; children?: ReactNode }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r + 0.15, r + 0.2, 0.6, 28]} />
        <meshStandardMaterial color="#6b5a44" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.6 + h / 2, 0]}>
        <cylinderGeometry args={[r, r, h, 28, 1, true]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} transparent opacity={0.28} side={DoubleSide} roughness={0.05} />
      </mesh>
      <mesh position={[0, 0.65 + h, 0]}>
        <cylinderGeometry args={[r + 0.15, r + 0.15, 0.3, 28]} />
        <meshStandardMaterial color="#6b5a44" metalness={0.5} roughness={0.4} />
      </mesh>
      <group position={[0, 0.6 + h / 2, 0]}>{children}</group>
      <pointLight color={color} intensity={3} distance={4} position={[0, 0.6 + h / 2, 0]} />
    </group>
  )
}

function Helix({ height = 2.4, color = '#ff8fb0', speed = 0.6 }: { height?: number; color?: string; speed?: number }) {
  const g = useRef<Group>(null)
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y += dt * speed
  })
  const n = 18
  return (
    <group ref={g}>
      {Array.from({ length: n }, (_, i) => (
        <group key={i} position={[0, -height / 2 + (i * height) / n, 0]} rotation={[0, i * 0.5, 0]}>
          <mesh position={[0.32, 0, 0]}>
            <sphereGeometry args={[0.07, 10, 8]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.5} toneMapped={false} />
          </mesh>
          <mesh position={[-0.32, 0, 0]}>
            <sphereGeometry args={[0.07, 10, 8]} />
            <meshStandardMaterial color="#c8fbff" emissive="#7cf0ff" emissiveIntensity={1.5} toneMapped={false} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, 0.64]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Desk({ x, z, rot = 0, hue = 185 }: { x: number; z: number; rot?: number; hue?: number }) {
  const tex = useMemo(() => screenTex(hue), [hue])
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.84, 0.9]} />
        <meshStandardMaterial color="#e3dfd6" roughness={0.5} />
      </mesh>
      {[-0.55, 0.55].map((dx) => (
        <mesh key={dx} position={[dx, 1.2, -0.2]} rotation={[-0.15, 0, 0]}>
          <planeGeometry args={[0.9, 0.55]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

function Person({ x, z, rot = 0, coat = '#f4f4f0' }: { x: number; z: number; rot?: number; coat?: string }) {
  const g = useRef<Group>(null)
  const ph = useMemo(() => Math.random() * 10, [])
  useFrame((s) => {
    if (g.current) g.current.rotation.z = Math.sin(s.clock.elapsedTime * 0.8 + ph) * 0.03
  })
  return (
    <group ref={g} position={[x, 0, z]} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.75, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.32, 1.5, 12]} />
        <meshStandardMaterial color={coat} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.62, 0]} castShadow>
        <sphereGeometry args={[0.15, 12, 10]} />
        <meshStandardMaterial color="#c99a7a" roughness={0.7} />
      </mesh>
    </group>
  )
}

function Book({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.3, 1, 8]} />
        <meshStandardMaterial color="#5a3a1c" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.08, 0]} rotation={[-0.5, 0, 0]} castShadow>
        <boxGeometry args={[1, 0.08, 0.7]} />
        <meshStandardMaterial color="#6b2a1c" roughness={0.7} />
      </mesh>
      {[-0.24, 0.24].map((dx) => (
        <mesh key={dx} position={[dx, 1.14, 0.03]} rotation={[-0.5, 0, dx > 0 ? -0.08 : 0.08]}>
          <boxGeometry args={[0.46, 0.02, 0.64]} />
          <meshStandardMaterial color="#f4ecd8" emissive="#ffe7b0" emissiveIntensity={0.3} />
        </mesh>
      ))}
      <pointLight color="#ffd9a0" intensity={2.5} distance={3} position={[0, 1.6, 0.3]} />
    </group>
  )
}

// =====================================================================
// SANTÉ — an academy of medicine: glass tanks, a DNA column, a skylight
// =====================================================================
const santeFloor = () =>
  canvasTex(
    1024,
    (g, s) => {
      g.fillStyle = '#eadcc2'
      g.fillRect(0, 0, s, s)
      veins(g, s, 'rgba(120,95,60,0.12)', 120)
      g.strokeStyle = 'rgba(110, 88, 60, 0.35)'
      g.lineWidth = 3
      for (let i = 0; i <= 8; i++) {
        g.beginPath()
        g.moveTo((i * s) / 8, 0)
        g.lineTo((i * s) / 8, s)
        g.stroke()
        g.beginPath()
        g.moveTo(0, (i * s) / 8)
        g.lineTo(s, (i * s) / 8)
        g.stroke()
      }
      g.strokeStyle = '#2f9a92'
      g.lineWidth = 10
      g.strokeRect(s * 0.3, s * 0.18, s * 0.4, s * 0.5)
    },
    1,
  )

function SanteEnv({ tex, unlocked }: { tex: Texture; unlocked: boolean[] }) {
  const floor = useMemo(santeFloor, [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 4]} receiveShadow>
        <planeGeometry args={[22, 24]} />
        <meshStandardMaterial map={floor} roughness={0.3} metalness={0.1} />
      </mesh>
      <HallWalls w={22} d={16} h={8} color="#d9c6a2" />
      {/* skylight shaft onto the DNA column */}
      <mesh position={[0, 5, -2.5]}>
        <cylinderGeometry args={[1.6, 2.6, 10, 24, 1, true]} />
        <meshBasicMaterial color="#fff4d8" transparent opacity={0.08} blending={AdditiveBlending} side={DoubleSide} depthWrite={false} />
      </mesh>
      {/* central glass column with a rotating DNA helix */}
      <GlassTank x={0} z={-2.5} h={4.6} r={1.25} color="#9fdcff">
        <Helix height={3.8} color="#ff8fb0" />
      </GlassTank>
      {/* tanks along the walls */}
      <GlassTank x={-9.4} z={-5}>
        <mesh>
          <icosahedronGeometry args={[0.45, 1]} />
          <meshStandardMaterial color="#c7fff5" emissive="#7cf0e0" emissiveIntensity={0.8} wireframe />
        </mesh>
      </GlassTank>
      <GlassTank x={-9.4} z={-1}>
        <Helix height={2} color="#7cf0ff" speed={1} />
      </GlassTank>
      <GlassTank x={9.4} z={-5}>
        <mesh>
          <torusKnotGeometry args={[0.32, 0.1, 64, 8]} />
          <meshStandardMaterial color="#c7fff5" emissive="#7cf0e0" emissiveIntensity={0.8} />
        </mesh>
      </GlassTank>
      <GlassTank x={9.4} z={-1}>
        {/* a human figure of light */}
        <mesh position={[0, -0.3, 0]}>
          <capsuleGeometry args={[0.22, 1, 4, 10]} />
          <meshStandardMaterial color="#d8fff8" emissive="#7cf0e0" emissiveIntensity={0.9} transparent opacity={0.85} />
        </mesh>
        <mesh position={[0, 0.6, 0]}>
          <sphereGeometry args={[0.18, 12, 10]} />
          <meshStandardMaterial color="#d8fff8" emissive="#7cf0e0" emissiveIntensity={0.9} />
        </mesh>
      </GlassTank>
      <GlassTank x={-6} z={-6.6} h={2.4} r={0.7}>
        <Helix height={1.6} color="#ffd27a" speed={0.8} />
      </GlassTank>
      <GlassTank x={6} z={-6.6} h={2.4} r={0.7}>
        <mesh>
          <dodecahedronGeometry args={[0.35, 0]} />
          <meshStandardMaterial color="#c7fff5" emissive="#7cf0e0" emissiveIntensity={0.8} wireframe />
        </mesh>
      </GlassTank>
      <Book x={-6.5} z={2} />
      <Desk x={-3.5} z={4.2} hue={185} />
      <Desk x={4} z={4.2} hue={330} />
      <Person x={-3.5} z={5} rot={Math.PI} />
      <Person x={5.6} z={1.5} rot={-1} />
      <Window2046 tex={tex} x={0} z={-8} y={5.6} unlocked={unlocked[4]} />
      <Sparkles count={120} scale={[20, 7, 14]} position={[0, 3.5, 0]} size={2} speed={0.15} color="#fff1d0" opacity={0.6} />
    </group>
  )
}

// =====================================================================
// PLANÈTE — a glass-dome greenhouse: a great tree, a pond, flower beds
// =====================================================================
const planeteFloor = () =>
  canvasTex(1024, (g, s) => {
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
    grd.addColorStop(0, '#5f7a3a')
    grd.addColorStop(1, '#3d5226')
    g.fillStyle = grd
    g.fillRect(0, 0, s, s)
    let seed = 11
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = `rgba(${90 + rnd() * 60}, ${120 + rnd() * 60}, ${50 + rnd() * 30}, 0.5)`
      g.fillRect(rnd() * s, rnd() * s, 2, 4)
    }
    // stone path ring
    g.strokeStyle = '#b9a988'
    g.lineWidth = 34
    g.beginPath()
    g.arc(s / 2, s / 2, s * 0.33, 0, Math.PI * 2)
    g.stroke()
    g.strokeStyle = 'rgba(80,70,50,0.4)'
    g.lineWidth = 2
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2
      g.beginPath()
      g.moveTo(s / 2 + Math.cos(a) * s * 0.315, s / 2 + Math.sin(a) * s * 0.315)
      g.lineTo(s / 2 + Math.cos(a) * s * 0.345, s / 2 + Math.sin(a) * s * 0.345)
      g.stroke()
    }
  })

function Tree({ x, z }: { x: number; z: number }) {
  const g = useRef<Group>(null)
  useFrame((s) => {
    if (g.current) g.current.rotation.z = Math.sin(s.clock.elapsedTime * 0.5) * 0.015
  })
  const blobs: [number, number, number, number][] = [
    [0, 4.6, 0, 1.6],
    [1.2, 4.1, 0.4, 1.2],
    [-1.1, 4.2, -0.3, 1.25],
    [0.3, 5.4, -0.6, 1.1],
    [-0.4, 4, 1, 1],
    [0.6, 3.8, -1.1, 1],
  ]
  return (
    <group ref={g} position={[x, 0, z]}>
      <mesh position={[0, 1.8, 0]} castShadow>
        <cylinderGeometry args={[0.35, 0.6, 3.6, 10]} />
        <meshStandardMaterial color="#6b4a2a" roughness={0.9} />
      </mesh>
      {blobs.map(([bx, by, bz, r], i) => (
        <mesh key={i} position={[bx, by, bz]} castShadow>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={i % 2 ? '#4f8f3a' : '#3f7a30'} roughness={0.8} flatShading />
        </mesh>
      ))}
      <Sparkles count={40} scale={[4, 3, 4]} position={[0, 4.4, 0]} size={4} speed={0.4} color="#ffe98a" />
    </group>
  )
}

function Pond({ x, z, r = 2.2 }: { x: number; z: number; r?: number }) {
  const rip = useRef<Group>(null)
  useFrame((s) => {
    rip.current?.children.forEach((c, i) => {
      const k = ((s.clock.elapsedTime * 0.4 + i / 3) % 1) * 0.9 + 0.1
      c.scale.setScalar(k)
      ;((c as Mesh).material as { opacity: number }).opacity = 0.6 * (1 - k)
    })
  })
  return (
    <group position={[x, 0, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <circleGeometry args={[r + 0.35, 40]} />
        <meshStandardMaterial color="#8a7a5c" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <circleGeometry args={[r, 40]} />
        <meshStandardMaterial color="#2e7f8f" emissive="#1f6a7a" emissiveIntensity={0.5} roughness={0.05} metalness={0.4} />
      </mesh>
      <group ref={rip} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i}>
            <ringGeometry args={[r * 0.85, r * 0.9, 40]} />
            <meshBasicMaterial color="#cfffff" transparent opacity={0.4} />
          </mesh>
        ))}
      </group>
      {[0, 1.3, 2.6, 4].map((a, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[Math.cos(a) * r * 0.6, 0.09, Math.sin(a) * r * 0.6]}>
          <circleGeometry args={[0.28, 12]} />
          <meshStandardMaterial color="#4f9a3a" />
        </mesh>
      ))}
    </group>
  )
}

function Plants({ x, z, n = 9, spread = 1.6, tall = 1, colors = ['#3f7a30', '#2f6a28', '#5a9a3a'] }: { x: number; z: number; n?: number; spread?: number; tall?: number; colors?: string[] }) {
  const items = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => ({
        dx: Math.cos(i * 2.4) * spread * (0.3 + ((i * 37) % 10) / 14),
        dz: Math.sin(i * 2.4) * spread * (0.3 + ((i * 53) % 10) / 14),
        h: tall * (0.8 + ((i * 29) % 10) / 8),
      })),
    [n, spread, tall],
  )
  return (
    <group position={[x, 0, z]}>
      {items.map((p, i) => (
        <mesh key={i} position={[p.dx, p.h / 2, p.dz]} castShadow>
          <coneGeometry args={[0.35 * tall, p.h, 6]} />
          <meshStandardMaterial color={colors[i % colors.length]} roughness={0.8} flatShading />
        </mesh>
      ))}
    </group>
  )
}

function FlowerBed({ x, z }: { x: number; z: number }) {
  const flowers = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ a: i * 0.9, r: 0.3 + ((i * 41) % 10) / 9, c: ['#e8434a', '#ff9ac0', '#ffd27a', '#c84aff'][i % 4] })), [])
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.2, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.6, 1.7, 0.4, 28]} />
        <meshStandardMaterial color="#7a6a50" />
      </mesh>
      <mesh position={[0, 0.41, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.5, 28]} />
        <meshStandardMaterial color="#3a2a1a" />
      </mesh>
      {flowers.map((f, i) => (
        <group key={i} position={[Math.cos(f.a) * f.r, 0.4, Math.sin(f.a) * f.r]}>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.5]} />
            <meshStandardMaterial color="#3f7a30" />
          </mesh>
          <mesh position={[0, 0.52, 0]}>
            <sphereGeometry args={[0.1, 8, 6]} />
            <meshStandardMaterial color={f.c} emissive={f.c} emissiveIntensity={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function GlassDome({ r, color = '#cfeee6', ribs = '#d8d2c0' }: { r: number; color?: string; ribs?: string }) {
  // back half only (cutaway for the camera)
  return (
    <group>
      <mesh>
        <sphereGeometry args={[r, 40, 20, Math.PI, Math.PI, 0, Math.PI / 2]} />
        <meshStandardMaterial color={color} transparent opacity={0.12} roughness={0.05} side={DoubleSide} depthWrite={false} />
      </mesh>
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} rotation={[0, (i / 8) * Math.PI, 0]}>
          <torusGeometry args={[r, 0.05, 6, 48, Math.PI / 2]} />
          <meshStandardMaterial color={ribs} metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
      {[0.35, 0.7].map((k) => (
        <mesh key={k} position={[0, r * Math.sin(k * (Math.PI / 2)), 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r * Math.cos(k * (Math.PI / 2)), 0.05, 6, 48, Math.PI]} />
          <meshStandardMaterial color={ribs} metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

function PlaneteEnv({ tex, unlocked }: { tex: Texture; unlocked: boolean[] }) {
  const floor = useMemo(planeteFloor, [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[12, 80]} />
        <meshStandardMaterial map={floor} roughness={0.9} />
      </mesh>
      <GlassDome r={12} />
      <Tree x={0} z={-1} />
      <Pond x={-6} z={3} />
      <FlowerBed x={5} z={3} />
      <Plants x={7} z={-5} n={12} spread={1.8} tall={1.8} colors={['#2f6a28', '#3f8a30', '#1f5a20']} />
      <Plants x={-7.5} z={-5} n={10} spread={1.6} tall={1.4} />
      <Plants x={-9.5} z={1} n={6} spread={1} tall={1} />
      <Plants x={9.5} z={1} n={6} spread={1} tall={1} colors={['#3f7a30', '#c84a3a', '#5a9a3a']} />
      <Plants x={-3} z={-9} n={8} spread={1.4} tall={1.6} />
      <Plants x={3.5} z={-9} n={8} spread={1.4} tall={1.6} />
      {/* sunbeam through the glass */}
      <mesh position={[3, 6, -3]} rotation={[0, 0, 0.35]}>
        <cylinderGeometry args={[1.5, 3.2, 14, 20, 1, true]} />
        <meshBasicMaterial color="#fff2c0" transparent opacity={0.07} blending={AdditiveBlending} side={DoubleSide} depthWrite={false} />
      </mesh>
      <Person x={-3} z={4.5} rot={2.6} coat="#e8f0d8" />
      <Window2046 tex={tex} x={0} z={-11.4} y={5} unlocked={unlocked[4]} />
      <Sparkles count={90} scale={[20, 6, 20]} position={[0, 3, 0]} size={3} speed={0.3} color="#f3ffb8" opacity={0.7} />
    </group>
  )
}

// =====================================================================
// ESPACE — a planetarium: starry dome, hanging planets, telescopes
// =====================================================================
const espaceFloor = () =>
  canvasTex(1024, (g, s) => {
    const n = 16
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        g.fillStyle = (i + j) % 2 ? '#1c2440' : '#c9b48a'
        g.fillRect((i * s) / n, (j * s) / n, s / n, s / n)
      }
    const grd = g.createRadialGradient(s / 2, s / 2, s * 0.1, s / 2, s / 2, s * 0.5)
    grd.addColorStop(0, 'rgba(255, 220, 160, 0.35)')
    grd.addColorStop(1, 'rgba(10, 14, 30, 0.6)')
    g.fillStyle = grd
    g.fillRect(0, 0, s, s)
    g.strokeStyle = '#d9b46a'
    g.lineWidth = 6
    g.beginPath()
    g.arc(s / 2, s / 2, s * 0.2, 0, Math.PI * 2)
    g.stroke()
  })

function StarDome({ r }: { r: number }) {
  const pts = useRef<Points>(null)
  const geo = useMemo(() => {
    const g = new BufferGeometry()
    const n = 900
    const arr = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI
      const b = Math.random() * (Math.PI / 2)
      arr[i * 3] = Math.cos(a) * Math.cos(b) * (r - 0.2)
      arr[i * 3 + 1] = Math.sin(b) * (r - 0.2) + 0.5
      arr[i * 3 + 2] = -Math.sin(a) * Math.cos(b) * (r - 0.2)
    }
    g.setAttribute('position', new BufferAttribute(arr, 3))
    return g
  }, [r])
  useFrame((_, dt) => {
    if (pts.current) pts.current.rotation.y += dt * 0.01
  })
  return (
    <group>
      <mesh>
        <sphereGeometry args={[r, 40, 20, Math.PI, Math.PI, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#141c3a" emissive="#0c1230" emissiveIntensity={0.6} side={DoubleSide} />
      </mesh>
      <points ref={pts} geometry={geo}>
        <pointsMaterial color="#fff6d8" size={0.09} sizeAttenuation transparent opacity={0.95} />
      </points>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} rotation={[0, (i / 6) * Math.PI, 0]}>
          <torusGeometry args={[r - 0.1, 0.06, 6, 48, Math.PI / 2]} />
          <meshStandardMaterial color="#d9b46a" emissive="#d9b46a" emissiveIntensity={0.5} metalness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

function HangingPlanets() {
  const g = useRef<Group>(null)
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y += dt * 0.05
  })
  const planets: [number, number, number, number, string, boolean][] = [
    [5, 6.2, 0, 0.6, '#e8b87a', false],
    [-4, 7, 3, 0.45, '#9fc4ff', false],
    [2, 7.5, -6, 0.8, '#d8c8a8', true],
    [-6, 6, -3, 0.5, '#ff9a7a', false],
    [7, 7.4, 4, 0.35, '#c8ffdf', false],
  ]
  return (
    <group ref={g}>
      {planets.map(([x, y, z, r, c, ring], i) => (
        <group key={i} position={[x, y, z]}>
          <mesh position={[0, 2.5, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 5]} />
            <meshBasicMaterial color="#d9b46a" />
          </mesh>
          <mesh castShadow>
            <sphereGeometry args={[r, 24, 18]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.25} roughness={0.7} />
          </mesh>
          {ring && (
            <mesh rotation={[1.2, 0, 0.3]}>
              <torusGeometry args={[r * 1.7, r * 0.12, 4, 48]} />
              <meshStandardMaterial color="#e8d8b0" />
            </mesh>
          )}
        </group>
      ))}
      <mesh position={[0, 8.5, -2]}>
        <sphereGeometry args={[1.1, 32, 24]} />
        <meshStandardMaterial color="#ffe7a0" emissive="#ffc84a" emissiveIntensity={2.5} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 8.5, -2]} color="#ffd27a" intensity={40} distance={20} />
    </group>
  )
}

function Telescope({ x, z, scale = 1, rot = 0 }: { x: number; z: number; scale?: number; rot?: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]} scale={scale}>
      {[0, 2.1, 4.2].map((a) => (
        <mesh key={a} position={[Math.cos(a) * 0.35, 0.6, Math.sin(a) * 0.35]} rotation={[Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4]} castShadow>
          <cylinderGeometry args={[0.04, 0.05, 1.3]} />
          <meshStandardMaterial color="#2a2a30" metalness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, 1.4, 0]} rotation={[0, 0, -0.9]} castShadow>
        <cylinderGeometry args={[0.16, 0.22, 2, 16]} />
        <meshStandardMaterial color="#1f2a4a" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0.82, 1.98, 0]} rotation={[0, 0, -0.9]}>
        <cylinderGeometry args={[0.24, 0.24, 0.12, 16]} />
        <meshStandardMaterial color="#c99a52" metalness={0.8} roughness={0.25} />
      </mesh>
    </group>
  )
}

function Orrery({ x, z }: { x: number; z: number }) {
  const g = useRef<Group>(null)
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y += dt * 0.6
  })
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.25, 0.45, 1.2, 12]} />
        <meshStandardMaterial color="#3a2c22" />
      </mesh>
      <group ref={g} position={[0, 1.7, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.45, 24, 18]} />
          <meshStandardMaterial color="#d8c8a8" roughness={0.6} />
        </mesh>
        <mesh rotation={[1.2, 0, 0.2]}>
          <torusGeometry args={[0.8, 0.08, 4, 48]} />
          <meshStandardMaterial color="#e8d8b0" />
        </mesh>
      </group>
    </group>
  )
}

function CelestialGlobe({ x, z }: { x: number; z: number }) {
  const g = useRef<Group>(null)
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y += dt * 0.3
  })
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.5, 1.1, 12]} />
        <meshStandardMaterial color="#3a2c22" />
      </mesh>
      <group ref={g} position={[0, 1.6, 0]} rotation={[0.4, 0, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.6, 32, 24]} />
          <meshStandardMaterial color="#2a3a6a" emissive="#1a2a5a" emissiveIntensity={0.6} metalness={0.3} roughness={0.4} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.62, 16, 12]} />
          <meshBasicMaterial color="#ffd27a" wireframe transparent opacity={0.5} />
        </mesh>
        <mesh>
          <torusGeometry args={[0.72, 0.03, 6, 48]} />
          <meshStandardMaterial color="#c99a52" metalness={0.8} />
        </mesh>
      </group>
    </group>
  )
}

function EspaceEnv({ tex, unlocked }: { tex: Texture; unlocked: boolean[] }) {
  const floor = useMemo(espaceFloor, [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[12, 80]} />
        <meshStandardMaterial map={floor} roughness={0.25} metalness={0.2} />
      </mesh>
      <StarDome r={12} />
      <HangingPlanets />
      <CelestialGlobe x={-5} z={2} />
      <Orrery x={-7} z={-4} />
      <Telescope x={6} z={2} rot={2.4} />
      {/* big telescope on a stepped platform */}
      <group position={[0, 0, -5]}>
        {[0, 1, 2].map((k) => (
          <mesh key={k} position={[0, 0.15 + k * 0.3, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[2.2 - k * 0.5, 2.3 - k * 0.5, 0.3, 32]} />
            <meshStandardMaterial color="#c9b48a" roughness={0.5} />
          </mesh>
        ))}
        <group position={[0, 0.9, 0]}>
          <Telescope x={0} z={0} scale={1.7} rot={1.2} />
        </group>
      </group>
      <Telescope x={8.5} z={-4} scale={0.8} rot={2} />
      <Telescope x={-9} z={1} scale={0.8} rot={-0.4} />
      <Person x={4} z={4.5} rot={2.4} coat="#2a3460" />
      <Window2046 tex={tex} x={0} z={-11.4} y={4} unlocked={unlocked[4]} />
      <Sparkles count={100} scale={[20, 8, 20]} position={[0, 4, 0]} size={2.5} speed={0.2} color="#cfe0ff" />
    </group>
  )
}

// =====================================================================
// SOCIÉTÉ & NUMÉRIQUE — a hologram gallery: screens, light lines, data spiral
// =====================================================================
const societeFloor = () =>
  canvasTex(1024, (g, s) => {
    g.fillStyle = '#121826'
    g.fillRect(0, 0, s, s)
    g.lineWidth = 4
    const curves: [string, number][] = [
      ['#7cf0ff', 0],
      ['#7cf0ff', 1.7],
      ['#ff9ae0', 3.1],
      ['#c8ff3d', 4.4],
    ]
    for (const [c, ph] of curves) {
      g.strokeStyle = c
      g.shadowColor = c
      g.shadowBlur = 14
      g.beginPath()
      for (let x = 0; x <= s; x += 8) g.lineTo(x, s / 2 + Math.sin(x * 0.006 + ph) * s * 0.3 + Math.cos(x * 0.013 + ph) * s * 0.08)
      g.stroke()
    }
    g.shadowBlur = 0
    g.strokeStyle = 'rgba(124, 240, 255, 0.08)'
    g.lineWidth = 1
    for (let i = 0; i < s; i += 64) {
      g.beginPath()
      g.moveTo(i, 0)
      g.lineTo(i, s)
      g.stroke()
      g.beginPath()
      g.moveTo(0, i)
      g.lineTo(s, i)
      g.stroke()
    }
  })

function DataSpiral({ x, z }: { x: number; z: number }) {
  const g = useRef<Group>(null)
  useFrame((s) => {
    g.current?.children.forEach((c, i) => {
      c.rotation.y = s.clock.elapsedTime * (0.3 + i * 0.12) * (i % 2 ? -1 : 1)
      c.position.y = 1 + i * 0.75 + Math.sin(s.clock.elapsedTime + i) * 0.08
    })
  })
  return (
    <group position={[x, 0, z]}>
      <group ref={g}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.8 - i * 0.18, 0.04, 6, 64, Math.PI * 1.6]} />
            <meshBasicMaterial color={i % 2 ? '#7cf0ff' : '#b8fbff'} transparent opacity={0.85} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 2.6, 0]}>
        <cylinderGeometry args={[0.05, 1.6, 5, 24, 1, true]} />
        <meshBasicMaterial color="#7cf0ff" transparent opacity={0.06} blending={AdditiveBlending} side={DoubleSide} depthWrite={false} />
      </mesh>
      <pointLight color="#7cf0ff" intensity={10} distance={8} position={[0, 2.5, 0]} />
    </group>
  )
}

function HoloOrb({ x, z }: { x: number; z: number }) {
  const g = useRef<Group>(null)
  useFrame((_, dt) => {
    if (g.current) {
      g.current.rotation.y += dt * 0.7
      g.current.rotation.x += dt * 0.25
    }
  })
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.7, 0.85, 0.4, 32]} />
        <meshStandardMaterial color="#1a2236" metalness={0.7} roughness={0.3} />
      </mesh>
      <group ref={g} position={[0, 2, 0]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[i * 1.05, i * 0.6, 0]}>
            <torusGeometry args={[0.9, 0.03, 6, 48]} />
            <meshBasicMaterial color="#ff9ae0" toneMapped={false} />
          </mesh>
        ))}
        <mesh>
          <sphereGeometry args={[0.35, 24, 16]} />
          <meshBasicMaterial color="#ffd0f2" toneMapped={false} />
        </mesh>
      </group>
      <pointLight color="#ff9ae0" intensity={8} distance={6} position={[0, 2, 0]} />
    </group>
  )
}

function ScreenWall({ x, z, rot, hue }: { x: number; z: number; rot: number; hue: number }) {
  const texes = useMemo(() => [screenTex(hue, 0), screenTex(hue + 40, 1), screenTex(hue - 30, 0), screenTex(hue + 80, 1)], [hue])
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[((i % 3) - 1) * 1.5, 1.6 + Math.floor(i / 3) * 1.15, 0]}>
          <planeGeometry args={[1.35, 1]} />
          <meshBasicMaterial map={texes[i % 4]} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

function LightCircle({ x, z }: { x: number; z: number }) {
  const g = useRef<Group>(null)
  useFrame((s) => {
    g.current?.children.forEach((c, i) => {
      const k = ((s.clock.elapsedTime * 0.35 + i / 4) % 1) * 1.2 + 0.4
      c.scale.setScalar(k)
      ;((c as Mesh).material as { opacity: number }).opacity = 0.9 * (1.6 - k) / 1.2
    })
  })
  return (
    <group position={[x, 0.04, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <ringGeometry args={[1.4, 1.5, 64]} />
        <meshBasicMaterial color="#7cf0ff" toneMapped={false} />
      </mesh>
      <group ref={g}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i}>
            <ringGeometry args={[1, 1.06, 64]} />
            <meshBasicMaterial color="#b8fbff" transparent opacity={0.6} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function SocieteEnv({ tex, unlocked }: { tex: Texture; unlocked: boolean[] }) {
  const floor = useMemo(societeFloor, [])
  const archive = useMemo(() => [screenTex(30, 0), screenTex(200, 1), screenTex(120, 0)], [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 4]} receiveShadow>
        <planeGeometry args={[22, 24]} />
        <meshStandardMaterial map={floor} roughness={0.2} metalness={0.4} emissive="#ffffff" emissiveMap={floor} emissiveIntensity={0.6} />
      </mesh>
      <HallWalls w={22} d={16} h={8} color="#1c2438" arch="#2a3550" arches={false} />
      {/* balcony light line */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * 11) - s * 0.05, 4.2, 0]} rotation={[0, -s * (Math.PI / 2), 0]}>
          <planeGeometry args={[16, 0.08]} />
          <meshBasicMaterial color="#7cf0ff" toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 4.2, -7.95]}>
        <planeGeometry args={[22, 0.08]} />
        <meshBasicMaterial color="#7cf0ff" toneMapped={false} />
      </mesh>
      {/* archive gallery: framed pictures on the left wall */}
      <group position={[-10.9, 0, 2]} rotation={[0, Math.PI / 2, 0]}>
        {[-1.6, 0, 1.6].map((dx, i) => (
          <group key={dx} position={[dx, 2, 0]}>
            <mesh position={[0, 0, -0.02]}>
              <planeGeometry args={[1.4, 1.1]} />
              <meshStandardMaterial color="#e8dcc0" />
            </mesh>
            <mesh>
              <planeGeometry args={[1.2, 0.9]} />
              <meshBasicMaterial map={archive[i]} toneMapped={false} />
            </mesh>
          </group>
        ))}
        <pointLight color="#ffe7c0" intensity={5} distance={5} position={[0, 2.5, 1.5]} />
      </group>
      <HoloOrb x={-6} z={-3} />
      <ScreenWall x={10.9} z={-1} rot={-Math.PI / 2} hue={190} />
      <ScreenWall x={-3} z={-7.9} rot={0} hue={300} />
      <LightCircle x={3} z={3} />
      <DataSpiral x={4} z={-5.5} />
      {/* display cases */}
      {[
        [-8, 5],
        [8, 5],
      ].map(([x, z]) => (
        <group key={x} position={[x, 0, z]}>
          <mesh position={[0, 0.5, 0]} castShadow>
            <boxGeometry args={[1.6, 1, 1]} />
            <meshStandardMaterial color="#e8e8ee" />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <boxGeometry args={[1.5, 0.8, 0.9]} />
            <meshStandardMaterial color="#b8fbff" transparent opacity={0.2} emissive="#7cf0ff" emissiveIntensity={0.3} />
          </mesh>
        </group>
      ))}
      <Person x={-1} z={5} rot={0.4} coat="#3a3a4a" />
      <Person x={6.5} z={1} rot={-2} coat="#4a3a3a" />
      <Person x={-4} z={0.5} rot={2.8} coat="#2a3a4a" />
      <Window2046 tex={tex} x={4} z={-8} y={6} unlocked={unlocked[4]} size={3} />
      <Sparkles count={120} scale={[20, 7, 14]} position={[0, 3.5, 0]} size={2.5} speed={0.3} color="#b8fbff" />
    </group>
  )
}

// =====================================================================
export const THEMES: Record<string, Theme> = {
  sante: {
    bounds: { kind: 'rect', w: 22, d: 16 },
    start: [0, 4.6],
    exit: [0, 7],
    camUp: 11,
    camBack: 9.5,
    size: 14,
    light: 1,
    exhibits: [
      { x: -6.5, z: 2, top: 1.4 },
      { x: -9.4, z: -1, top: 3.9 },
      { x: 0, z: -2.5, top: 5.6 },
      { x: 9.4, z: -1, top: 3.9 },
      { x: 0, z: -7.6, top: 7.4 },
    ],
    obstacles: [
      { x: 0, z: -2.5, r: 1.5 },
      { x: -9.4, z: -5, r: 1.1 },
      { x: -9.4, z: -1, r: 1.1 },
      { x: 9.4, z: -5, r: 1.1 },
      { x: 9.4, z: -1, r: 1.1 },
      { x: -6, z: -6.6, r: 0.9 },
      { x: 6, z: -6.6, r: 0.9 },
      { x: -6.5, z: 2, r: 0.6 },
      { x: -4.6, z: 4.2, r: 0.6 },
      { x: -2.4, z: 4.2, r: 0.6 },
      { x: 2.9, z: 4.2, r: 0.6 },
      { x: 5.1, z: 4.2, r: 0.6 },
    ],
    Env: SanteEnv,
  },
  planete: {
    bounds: { kind: 'circle', r: 12 },
    start: [0, 6.6],
    exit: [0, 9.6],
    camUp: 11,
    camBack: 9.5,
    size: 14,
    light: 1.05,
    exhibits: [
      { x: 0, z: -1, top: 5.8 },
      { x: 5, z: 3, top: 1.2 },
      { x: 7, z: -5, top: 3.6 },
      { x: -6, z: 3, top: 0.6 },
      { x: 0, z: -11, top: 6.8 },
    ],
    obstacles: [
      { x: 0, z: -1, r: 1.1 },
      { x: -6, z: 3, r: 2.4 },
      { x: 5, z: 3, r: 1.7 },
      { x: 7, z: -5, r: 1.9 },
      { x: -7.5, z: -5, r: 1.7 },
      { x: -3, z: -9, r: 1.5 },
      { x: 3.5, z: -9, r: 1.5 },
    ],
    Env: PlaneteEnv,
  },
  espace: {
    bounds: { kind: 'circle', r: 12 },
    start: [0, 6.6],
    exit: [0, 9.6],
    camUp: 11,
    camBack: 9.5,
    size: 14,
    light: 0.7,
    exhibits: [
      { x: -5, z: 2, top: 2.3 },
      { x: -7, z: -4, top: 2.4 },
      { x: 6, z: 2, top: 2.2 },
      { x: 0, z: -5, top: 3.4 },
      { x: 0, z: -11, top: 5.8 },
    ],
    obstacles: [
      { x: -5, z: 2, r: 0.7 },
      { x: -7, z: -4, r: 0.8 },
      { x: 6, z: 2, r: 0.8 },
      { x: 0, z: -5, r: 2.3 },
      { x: 8.5, z: -4, r: 0.7 },
      { x: -9, z: 1, r: 0.7 },
    ],
    Env: EspaceEnv,
  },
  societe: {
    bounds: { kind: 'rect', w: 22, d: 16 },
    start: [0, 4.6],
    exit: [0, 7],
    camUp: 11,
    camBack: 9.5,
    size: 14,
    light: 0.8,
    exhibits: [
      { x: -10.4, z: 2, top: 3 },
      { x: -6, z: -3, top: 3 },
      { x: 10.4, z: -1, top: 3.5 },
      { x: 3, z: 3, top: 0.4 },
      { x: 4, z: -5.5, top: 5.6 },
    ],
    obstacles: [
      { x: -6, z: -3, r: 1 },
      { x: 4, z: -5.5, r: 1.9 },
      { x: -8, z: 5, r: 1 },
      { x: 8, z: 5, r: 1 },
    ],
    Env: SocieteEnv,
  },
}
