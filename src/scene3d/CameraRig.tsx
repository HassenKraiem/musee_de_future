import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import gsap from 'gsap'
import type { Vec3 } from './layout'

/**
 * On narrow (portrait) screens, back the camera away so the doors still fit, and aim lower so the scene sits
 * in the top half, above the bottom sheet of the overlay.
 */
function fitToAspect(pos: Vec3, look: Vec3, aspect: number, shiftX: number): { pos: Vec3; look: Vec3 } {
  if (aspect >= 1.2) return { pos: [pos[0] + shiftX, pos[1], pos[2]], look: [look[0] + shiftX, look[1], look[2]] }
  const k = Math.min(1.2 / aspect, 1.9)
  return {
    pos: [look[0] + (pos[0] - look[0]) * k, pos[1] + 3, look[2] + (pos[2] - look[2]) * k],
    look: [look[0], look[1] - 3.5, look[2]],
  }
}

/** Flies the camera to `pos`, looking at `look`, with a GSAP tween. */
interface Props {
  pos: Vec3
  look: Vec3
  instant: boolean
  /** Horizontal offset applied on wide screens, to keep the scene clear of a side panel. */
  shiftX?: number
}

export function CameraRig({ pos: basePos, look: baseLook, instant, shiftX = 0 }: Props) {
  const camera = useThree((s) => s.camera)
  const { width, height } = useThree((s) => s.size)
  const { pos, look } = fitToAspect(basePos, baseLook, width / height, shiftX)
  const lookAt = useRef(new Vector3(...look))
  const pointer = useThree((s) => s.pointer)

  useEffect(() => {
    if (instant) {
      camera.position.set(...pos)
      lookAt.current.set(...look)
      return
    }
    const tl = gsap.timeline({ defaults: { duration: 1.6, ease: 'power3.inOut' } })
    tl.to(camera.position, { x: pos[0], y: pos[1], z: pos[2] }, 0)
    tl.to(lookAt.current, { x: look[0], y: look[1], z: look[2] }, 0)
    return () => {
      tl.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos.join(','), look.join(','), instant])

  // Gentle parallax with the mouse, for depth.
  const offset = useRef(new Vector3())
  useFrame(() => {
    if (!instant) offset.current.lerp(new Vector3(pointer.x * 0.4, pointer.y * 0.2, 0), 0.05)
    camera.lookAt(lookAt.current.clone().add(offset.current))
  })
  return null
}
