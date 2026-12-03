import { useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { DoubleSide, MathUtils } from 'three'

const SUIT = { color: '#1c2843', metalness: 0.55, roughness: 0.35 }
const GLOW = { color: '#7cf0ff', emissive: '#7cf0ff', emissiveIntensity: 2.2, toneMapped: false }
const LIME = { color: '#c8ff3d', emissive: '#c8ff3d', emissiveIntensity: 2, toneMapped: false }

/**
 * The future traveller in 3D: armoured suit with light seams, open coat, helmet with a glowing visor,
 * time-core backpack and a hovering orb. `speed` is read every frame to drive the walk cycle.
 */
export function Traveller3D({ speed }: { speed: RefObject<number> }) {
  const body = useRef<Group>(null)
  const legL = useRef<Group>(null)
  const legR = useRef<Group>(null)
  const armL = useRef<Group>(null)
  const armR = useRef<Group>(null)
  const coat = useRef<Group>(null)
  const orb = useRef<Group>(null)
  const phase = useRef(0)

  useFrame((s, dt) => {
    const v = speed.current ?? 0
    const t = s.clock.elapsedTime
    phase.current += dt * (v > 0.1 ? 3 + v * 1.6 : 0)
    const sw = Math.min(1, v / 4) * 0.8
    const p = phase.current
    if (legL.current && legR.current && armL.current && armR.current) {
      legL.current.rotation.x = Math.sin(p) * sw
      legR.current.rotation.x = -Math.sin(p) * sw
      armL.current.rotation.x = -Math.sin(p) * sw * 0.8
      armR.current.rotation.x = Math.sin(p) * sw * 0.8
    }
    if (body.current) body.current.position.y = v > 0.1 ? Math.abs(Math.sin(p)) * 0.05 : Math.sin(t * 1.6) * 0.012
    if (coat.current) coat.current.rotation.x = MathUtils.damp(coat.current.rotation.x, -Math.min(0.35, v * 0.08), 5, dt)
    if (orb.current) {
      orb.current.position.set(0.55 + Math.sin(t * 1.3) * 0.08, 1.45 + Math.sin(t * 2.1) * 0.1, 0.15 + Math.cos(t * 1.3) * 0.08)
      orb.current.rotation.y += dt * 2
    }
  })

  return (
    <group>
      <group ref={body}>
        {/* legs (pivot at hips) */}
        {[
          [legL, -0.11],
          [legR, 0.11],
        ].map(([ref, x]) => (
          <group key={x as number} ref={ref as RefObject<Group>} position={[x as number, 0.9, 0]}>
            <mesh position={[0, -0.42, 0]} castShadow>
              <capsuleGeometry args={[0.085, 0.62, 4, 10]} />
              <meshStandardMaterial {...SUIT} />
            </mesh>
            <mesh position={[0, -0.84, 0.04]} castShadow>
              <boxGeometry args={[0.14, 0.09, 0.26]} />
              <meshStandardMaterial color="#0f1628" metalness={0.6} roughness={0.3} />
            </mesh>
            <mesh position={[0, -0.86, 0.04]}>
              <boxGeometry args={[0.15, 0.02, 0.27]} />
              <meshStandardMaterial {...GLOW} />
            </mesh>
          </group>
        ))}
        {/* torso */}
        <mesh position={[0, 1.24, 0]} castShadow>
          <capsuleGeometry args={[0.21, 0.42, 6, 12]} />
          <meshStandardMaterial {...SUIT} />
        </mesh>
        <mesh position={[0, 1.24, 0.205]}>
          <boxGeometry args={[0.025, 0.5, 0.02]} />
          <meshStandardMaterial {...GLOW} />
        </mesh>
        <mesh position={[0, 1.12, 0.2]}>
          <boxGeometry args={[0.3, 0.02, 0.02]} />
          <meshStandardMaterial {...GLOW} />
        </mesh>
        {/* open coat */}
        <group ref={coat} position={[0, 1.48, 0]}>
          <mesh position={[0, -0.42, -0.02]} castShadow>
            <cylinderGeometry args={[0.25, 0.4, 0.86, 18, 1, true, Math.PI * 0.62, Math.PI * 1.76]} />
            <meshStandardMaterial color="#2a2238" roughness={0.8} side={DoubleSide} />
          </mesh>
          <mesh position={[0, -0.85, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.4, 0.008, 4, 30, Math.PI * 1.2]} />
            <meshStandardMaterial {...LIME} />
          </mesh>
        </group>
        {/* collar + helmet */}
        <mesh position={[0, 1.58, 0]}>
          <cylinderGeometry args={[0.16, 0.2, 0.1, 16]} />
          <meshStandardMaterial color="#2c2440" />
        </mesh>
        <mesh position={[0, 1.8, 0]} castShadow>
          <sphereGeometry args={[0.19, 24, 18]} />
          <meshStandardMaterial {...SUIT} />
        </mesh>
        <mesh position={[0, 1.81, 0.1]} scale={[1, 0.5, 0.7]}>
          <sphereGeometry args={[0.15, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial {...GLOW} emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[-0.12, 2.02, 0]} rotation={[0, 0, 0.4]}>
          <cylinderGeometry args={[0.01, 0.01, 0.2]} />
          <meshStandardMaterial color="#4a5d80" />
        </mesh>
        <mesh position={[-0.165, 2.11, 0]}>
          <sphereGeometry args={[0.028, 10, 8]} />
          <meshStandardMaterial {...LIME} />
        </mesh>
        {/* time-core backpack */}
        <mesh position={[0, 1.28, -0.24]} castShadow>
          <boxGeometry args={[0.3, 0.42, 0.14]} />
          <meshStandardMaterial color="#1a2238" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0, 1.3, -0.32]}>
          <sphereGeometry args={[0.08, 16, 12]} />
          <meshStandardMaterial {...GLOW} emissiveIntensity={3} />
        </mesh>
        {/* arms (pivot at shoulders) */}
        {[
          [armL, -0.3],
          [armR, 0.3],
        ].map(([ref, x]) => (
          <group key={x as number} ref={ref as RefObject<Group>} position={[x as number, 1.48, 0]}>
            <mesh position={[0, -0.28, 0]} castShadow>
              <capsuleGeometry args={[0.065, 0.44, 4, 8]} />
              <meshStandardMaterial {...SUIT} />
            </mesh>
            {x === 0.3 && (
              <mesh position={[0, -0.42, 0.03]}>
                <boxGeometry args={[0.13, 0.08, 0.12]} />
                <meshStandardMaterial {...GLOW} emissiveIntensity={1.2} />
              </mesh>
            )}
          </group>
        ))}
      </group>
      {/* hovering time orb */}
      <group ref={orb}>
        <mesh>
          <sphereGeometry args={[0.07, 16, 12]} />
          <meshStandardMaterial {...GLOW} emissiveIntensity={4} />
        </mesh>
        <mesh rotation={[Math.PI / 2.4, 0, 0]}>
          <torusGeometry args={[0.13, 0.006, 6, 32]} />
          <meshStandardMaterial {...LIME} />
        </mesh>
        <pointLight color="#7cf0ff" intensity={1.5} distance={3} />
      </group>
    </group>
  )
}
