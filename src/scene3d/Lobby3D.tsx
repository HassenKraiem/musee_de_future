import { Suspense, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Float, Text } from '@react-three/drei'
import type { Mesh } from 'three'
import fontUrl from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff?url'
import { ROOMS } from '../content'
import type { RoomProgress } from '../engine/types'
import { LOBBY_DOORS } from './layout'
import { Door3D } from './Door3D'

interface Props {
  progress: Record<string, RoomProgress>
  onEnterRoom: (id: string) => void
}

function Hologram() {
  const ref = useRef<Mesh>(null)
  useFrame((_, dt) => {
    if (ref.current) {
      ref.current.rotation.y += dt * 0.4
      ref.current.rotation.x += dt * 0.15
    }
  })
  return (
    <Float speed={2} floatIntensity={0.6}>
      <group position={[0, 5.2, -6]}>
        <mesh ref={ref}>
          <icosahedronGeometry args={[0.9, 1]} />
          <meshBasicMaterial color="#9fb4ff" wireframe toneMapped={false} />
        </mesh>
        <Suspense fallback={null}>
          <Text font={fontUrl} position={[0, -1.4, 0]} fontSize={0.42} color="#ffd34d" anchorX="center">
            2006 - 2046
          </Text>
        </Suspense>
      </group>
    </Float>
  )
}

export function Lobby3D({ progress, onEnterRoom }: Props) {
  return (
    <group>
      <Hologram />
      {ROOMS.map((room, i) => (
        <Door3D
          key={room.id}
          {...LOBBY_DOORS[i]}
          color={room.color}
          label={room.title}
          sublabel={progress[room.id]?.endingId ? 'futur exposé' : room.tagline}
          state={progress[room.id]?.endingId ? 'done' : 'open'}
          opened={false}
          onClick={() => onEnterRoom(room.id)}
        />
      ))}
    </group>
  )
}
