import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import { getRoom } from '../content'
import type { DoorIndex, RoomProgress, View } from '../engine/types'
import { emptyProgress } from '../engine/resolve'
import { CameraRig } from './CameraRig'
import { Lobby3D } from './Lobby3D'
import { RoomHall3D } from './RoomHall3D'
import { LOBBY_CAMERA, LOBBY_SHIFT_X, ROOM_CAMERA, ROOM_DOORS, cameraForDoor } from './layout'

interface Props {
  view: View
  progress: Record<string, RoomProgress>
  reducedMotion: boolean
  onEnterRoom: (id: string) => void
  onOpenDoor: (door: DoorIndex) => void
}

/**
 * Decorative 3D museum. Hidden from assistive tech: every action here also exists in the HTML overlay.
 */
export default function MuseumCanvas({ view, progress, reducedMotion, onEnterRoom, onOpenDoor }: Props) {
  const cam =
    view.screen === 'lobby'
      ? LOBBY_CAMERA
      : view.openDoor !== null
        ? cameraForDoor(ROOM_DOORS[view.openDoor])
        : ROOM_CAMERA

  return (
    <div className="stage" aria-hidden="true">
      <Canvas dpr={[1, 2]} camera={{ position: LOBBY_CAMERA.pos, fov: 55 }} gl={{ antialias: true }}>
        <color attach="background" args={['#05060f']} />
        <fog attach="fog" args={['#05060f', 12, 30]} />
        <ambientLight intensity={0.35} />
        <directionalLight position={[4, 8, 6]} intensity={0.6} />
        <Stars radius={60} depth={30} count={2500} factor={3} fade speed={reducedMotion ? 0 : 0.6} />

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[80, 80]} />
          <meshStandardMaterial color="#080b1c" metalness={0.5} roughness={0.6} />
        </mesh>
        <gridHelper args={[80, 80, '#2a3470', '#141a3d']} position={[0, 0.01, 0]} />

        <Suspense fallback={null}>
          {view.screen === 'lobby' ? (
            <Lobby3D progress={progress} onEnterRoom={onEnterRoom} />
          ) : (
            <RoomHall3D
              room={getRoom(view.roomId)}
              progress={progress[view.roomId] ?? emptyProgress()}
              openDoor={view.openDoor}
              onOpenDoor={onOpenDoor}
            />
          )}
        </Suspense>

        <CameraRig pos={cam.pos} look={cam.look} instant={reducedMotion} shiftX={view.screen === 'lobby' ? LOBBY_SHIFT_X : 0} />
      </Canvas>
    </div>
  )
}
