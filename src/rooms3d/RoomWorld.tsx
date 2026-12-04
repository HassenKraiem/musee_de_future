import { Suspense, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { SRGBColorSpace } from 'three'
import type { Grade } from '../game/scenes'
import { THEMES } from './themes'
import { GradeLights, Marker, Player, PortalDisc, focusOn, standPoint, useMoveKeys, type MarkState } from './shared'

interface Props {
  roomId: string
  roomColor: string
  /** State of the 5 exhibits, in story order. */
  states: MarkState[]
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

function Scene(props: Props) {
  const theme = THEMES[props.roomId]
  const tex = useTexture('/scenes/portal.webp')
  tex.colorSpace = SRGBColorSpace
  const exitPos = useMemo(() => standPoint(theme.exit[0], theme.exit[1], 0), [theme])
  const points = useMemo(() => [...theme.exhibits.map((e) => standPoint(e.x, e.z)), exitPos], [theme, exitPos])
  const focus = props.focusIndex !== null ? focusOn(theme.exhibits[props.focusIndex].x, theme.exhibits[props.focusIndex].z, theme.exhibits[props.focusIndex].top) : null
  const unlocked = props.states.map((s) => s !== 'locked')
  const Env = theme.Env

  return (
    <>
      <GradeLights grade={props.grade} glitch={props.glitch} scale={theme.light} size={theme.size} />
      <Env tex={tex} unlocked={unlocked} />
      {props.focusIndex === null &&
        theme.exhibits.map((e, i) => <Marker key={i} x={e.x} z={e.z} top={e.top} state={props.states[i]} near={props.nearIndex === i} />)}
      {/* exit portal on the floor, back to the hall */}
      <group position={[exitPos.x, 0.05, exitPos.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <PortalDisc tex={tex} color={props.roomColor} size={2.6} spin={props.nearIndex === EXIT_INDEX || props.exiting ? 2 : 0.6} intensity={1.2} />
      </group>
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
