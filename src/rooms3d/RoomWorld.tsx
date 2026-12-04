import { Suspense, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { MathUtils } from 'three'
import { ImageProp } from './ImageProp'
import { useTexture } from '@react-three/drei'
import { SRGBColorSpace } from 'three'
import type { Grade } from '../game/scenes'
import { THEMES } from './themes'
import { GradeLights, Marker, Player, focusOn, standPoint, useMoveKeys, type MarkState } from './shared'

interface Props {
  roomId: string
  roomColor: string
  /** State of the 5 exhibits, in story order. */
  states: MarkState[]
  /** Label shown above each exhibit: COMMENCE ICI / SUIVANT / ✓ / 🔒. */
  tags: (string | null)[]
  nearIndex: number | null
  /** Exhibit whose story is open (camera frames it), or null while exploring. */
  focusIndex: number | null
  grade: Grade
  glitch: boolean
  exiting: boolean
  activateRequest: number
  onNear: (i: number | null) => void
  /** 0–4 = exhibits, 5 = exit portal back to the hall. */
  onActivate: (i: number) => void
}

export const EXIT_INDEX = 5

function ExitPortal({ x, z, active, color }: { x: number; z: number; active: boolean; color: string }) {
  const g = useRef<Group>(null)
  useFrame((s, dt) => {
    if (g.current) g.current.scale.setScalar(MathUtils.damp(g.current.scale.x, active ? 1.2 + Math.sin(s.clock.elapsedTime * 6) * 0.04 : 1, 5, dt))
  })
  return (
    <group ref={g} position={[x, 0, z]}>
      <ImageProp name="exit-portal" mode="face" height={2.2} position={[0, -0.5, 0]} />
      <pointLight color={color} intensity={active ? 8 : 3} distance={5} position={[0, 0.6, 0]} />
    </group>
  )
}

function Scene(props: Props) {
  const theme = THEMES[props.roomId]
  const tex = useTexture('/scenes/portal.webp')
  tex.colorSpace = SRGBColorSpace
  const exitPos = useMemo(() => standPoint(theme.exit[0], theme.exit[1], 0), [theme])
  const points = useMemo(() => [...theme.exhibits.map((e) => standPoint(e.x, e.z)), exitPos], [theme, exitPos])
  const focused = props.focusIndex !== null ? theme.exhibits[props.focusIndex] : null
  const focus = focused ? focusOn(focused.x, focused.z, focused.top, props.focusIndex === theme.exhibits.length - 1) : null
  const unlocked = props.states.map((s) => s !== 'locked')
  const Env = theme.Env

  return (
    <>
      <GradeLights grade={props.grade} glitch={props.glitch} scale={theme.light} size={theme.size} />
      <Env tex={tex} unlocked={unlocked} />
      {props.focusIndex === null &&
        theme.exhibits.map((e, i) => <Marker key={i} x={e.x} z={e.z} top={e.top} state={props.states[i]} near={props.nearIndex === i} tag={props.tags[i]} />)}
      {/* exit portal (team image) at the entrance, back to the hall */}
      <ExitPortal x={exitPos.x} z={exitPos.z} active={props.nearIndex === EXIT_INDEX || props.exiting} color={props.roomColor} />
      <Player
        start={theme.start}
        bounds={theme.bounds}
        obstacles={theme.obstacles}
        points={points}
        focus={focus}
        exiting={props.exiting ? exitPos : null}
        camUp={theme.camUp}
        camBack={theme.camBack}
        onNear={props.onNear}
        onArrive={props.onActivate}
        activateRequest={props.activateRequest}
        onActivate={props.onActivate}
        autoIndex={EXIT_INDEX}
      />
      {/* click the floor to walk; click an exhibit to walk to it */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.01, 0]}
        visible={false}
        onPointerDown={(e) => {
          e.stopPropagation()
          window.dispatchEvent(new CustomEvent('world-go', { detail: { x: e.point.x, z: e.point.z } }))
        }}
      >
        <planeGeometry args={[40, 40]} />
        <meshBasicMaterial />
      </mesh>
      {theme.exhibits.map((e, i) => (
        <mesh
          key={i}
          position={[e.x, Math.max(1, e.top / 2), e.z]}
          visible={false}
          onPointerDown={(ev) => {
            ev.stopPropagation()
            window.dispatchEvent(new CustomEvent('world-go', { detail: { x: 0, z: 0, point: i } }))
          }}
          onPointerOver={() => (document.body.style.cursor = 'pointer')}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <cylinderGeometry args={[1, 1, Math.max(2, e.top), 12]} />
          <meshBasicMaterial />
        </mesh>
      ))}
    </>
  )
}

/** A themed room in 3D (same camera and controls as the hall). */
export default function RoomWorld(props: Props) {
  useMoveKeys()
  return (
    <div className="lobby3d" aria-hidden="true">
      <Canvas shadows dpr={[1, 1.75]} camera={{ fov: 42, near: 0.1, far: 120, position: [0, 11, 16] }} gl={{ antialias: true }}>
        <Suspense fallback={null}>
          <Scene {...props} />
        </Suspense>
      </Canvas>
    </div>
  )
}
