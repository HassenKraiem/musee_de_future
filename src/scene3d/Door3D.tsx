import { Suspense, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles, Text } from '@react-three/drei'
import type { Group, MeshStandardMaterial } from 'three'
import { MathUtils } from 'three'
import fontUrl from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff?url'
import type { DoorState } from '../engine/resolve'
import type { Vec3 } from './layout'

interface Props {
  position: Vec3
  rotationY: number
  color: string
  label: string
  sublabel?: string
  state: DoorState
  /** The door the player should open next: it pulses. */
  highlighted?: boolean
  opened: boolean
  onClick?: () => void
}

const W = 1.7
const H = 2.9

export function Door3D({ position, rotationY, color, label, sublabel, state, highlighted, opened, onClick }: Props) {
  const leaf = useRef<Group>(null)
  const leafMat = useRef<MeshStandardMaterial>(null)
  const [hover, setHover] = useState(false)
  const locked = state === 'locked'
  const tint = locked ? '#3a4060' : color

  useFrame((s, dt) => {
    if (leaf.current) {
      // Positive rotation swings the leaf away from the viewer, into the portal.
      const target = opened ? 1.9 : hover && !locked ? 0.3 : 0
      leaf.current.rotation.y = MathUtils.damp(leaf.current.rotation.y, target, 4, dt)
    }
    if (leafMat.current) {
      const pulse = highlighted ? 0.35 + Math.sin(s.clock.elapsedTime * 3) * 0.25 : state === 'done' ? 0.25 : 0.08
      leafMat.current.emissiveIntensity = locked ? 0 : pulse
    }
  })

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group
        onClick={(e) => {
          e.stopPropagation()
          if (!locked) onClick?.()
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
          document.body.style.cursor = locked ? 'not-allowed' : 'pointer'
        }}
        onPointerOut={() => {
          setHover(false)
          document.body.style.cursor = ''
        }}
      >
        {/* Frame */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[(side * (W + 0.2)) / 2, H / 2 + 0.05, 0]} castShadow>
            <boxGeometry args={[0.2, H + 0.1, 0.35]} />
            <meshStandardMaterial color="#1a1f38" emissive={tint} emissiveIntensity={0.35} metalness={0.6} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, H + 0.15, 0]}>
          <boxGeometry args={[W + 0.4, 0.2, 0.35]} />
          <meshStandardMaterial color="#1a1f38" emissive={tint} emissiveIntensity={0.35} metalness={0.6} roughness={0.3} />
        </mesh>

        {/* Light of the time portal behind the door */}
        <mesh position={[0, H / 2, -0.06]}>
          <planeGeometry args={[W, H]} />
          <meshBasicMaterial color={locked ? '#0b0e1c' : color} toneMapped={false} />
        </mesh>

        {/* Door leaf, hinged on the left edge */}
        <group ref={leaf} position={[-W / 2, 0, 0.02]}>
          <mesh position={[W / 2, H / 2, 0]}>
            <boxGeometry args={[W, H, 0.08]} />
            <meshStandardMaterial ref={leafMat} color={locked ? '#151829' : '#0e1226'} emissive={color} metalness={0.4} roughness={0.5} />
          </mesh>
          <mesh position={[W - 0.25, H / 2, 0.06]}>
            <sphereGeometry args={[0.06, 12, 12]} />
            <meshStandardMaterial color={tint} emissive={tint} emissiveIntensity={0.8} />
          </mesh>
        </group>
      </group>

      {/* Labels load their font asynchronously: keep them in their own Suspense so the door shows immediately. */}
      <Suspense fallback={null}>
        <Text font={fontUrl} position={[0, H + 0.75, 0]} fontSize={0.36} color={locked ? '#6b7299' : '#ffffff'} anchorX="center" anchorY="middle">
          {label}
        </Text>
        {sublabel && (
          <Text font={fontUrl} position={[0, H + 0.4, 0]} fontSize={0.17} color={locked ? '#555b80' : color} anchorX="center" anchorY="middle">
            {sublabel}
          </Text>
        )}
      </Suspense>
      {opened && <Sparkles count={50} scale={[W * 1.4, H, 1.5]} position={[0, H / 2, 0.6]} size={5} speed={0.6} color={color} />}
      {(opened || highlighted) && <pointLight position={[0, 1.6, 1.2]} color={color} intensity={opened ? 12 : 5} distance={6} />}
    </group>
  )
}
