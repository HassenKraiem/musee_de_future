import { useMemo } from 'react'
import { Billboard, useTexture } from '@react-three/drei'
import type { Texture } from 'three'
import { AdditiveBlending, Color, DoubleSide, MeshDepthMaterial, PlaneGeometry, RGBADepthPacking, SRGBColorSpace } from 'three'

/**
 * Images provided by the team (public/components/). Solid objects are cut-outs with alpha and are turned into
 * 3D volumes ("inflated" from their silhouette); "glow" images have a black background that disappears through
 * additive blending (like the portal).
 */
export const COMPONENTS: Record<string, { w: number; h: number; glow?: boolean }> = {
  'espace-0-globe': { w: 671, h: 897 },
  'espace-1-orrery': { w: 845, h: 768 },
  'espace-2-telescope': { w: 750, h: 844 },
  'espace-3-big-telescope': { w: 694, h: 894 },
  'espace-4-sun': { w: 1024, h: 1024, glow: true },
  'exit-portal': { w: 1024, h: 1024, glow: true },
  'marker-crystal': { w: 1024, h: 1024, glow: true },
  'marker-ring': { w: 1024, h: 1024, glow: true },
  'planete-0-tree': { w: 982, h: 967 },
  'planete-1-flowerbed': { w: 889, h: 595 },
  'planete-2-jungle': { w: 864, h: 735 },
  'planete-3-pond': { w: 885, h: 599 },
  'planete-window-2046': { w: 502, h: 558 },
  'sante-0-book': { w: 795, h: 753 },
  'sante-1-tank': { w: 376, h: 844 },
  'sante-2-column': { w: 413, h: 949 },
  'sante-3-body': { w: 404, h: 904 },
  'sante-window-2046': { w: 502, h: 556 },
  'societe-0-archive': { w: 901, h: 551 },
  'societe-1-holo': { w: 1024, h: 1024, glow: true },
  'societe-2-screens': { w: 791, h: 620 },
  'societe-3-circle': { w: 1024, h: 1024, glow: true },
  'societe-4-spiral': { w: 1024, h: 1024, glow: true },
}

const SEG = 112

/**
 * Builds a relief from the image's silhouette: each pixel is pushed forward according to its distance from the
 * edge (rounded profile), so a tank becomes a half-cylinder, a globe a half-sphere, a tree a rounded crown.
 */
function inflatedGeometry(tex: Texture, w: number, h: number, depth: number) {
  const img = tex.image as CanvasImageSource & { width: number; height: number }
  const sx = w >= h ? SEG : Math.max(8, Math.round((SEG * w) / h))
  const sy = h >= w ? SEG : Math.max(8, Math.round((SEG * h) / w))
  const c = document.createElement('canvas')
  c.width = sx + 1
  c.height = sy + 1
  const g = c.getContext('2d')!
  g.drawImage(img, 0, 0, sx + 1, sy + 1)
  const a = g.getImageData(0, 0, sx + 1, sy + 1).data
  const W = sx + 1
  const H = sy + 1
  const INF = 1e9
  const d = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) d[i] = a[i * 4 + 3] > 90 ? INF : 0
  // chamfer distance transform (distance to the silhouette edge)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      if (!d[i]) continue
      let v = d[i]
      if (x > 0) v = Math.min(v, d[i - 1] + 1)
      if (y > 0) v = Math.min(v, d[i - W] + 1)
      if (x > 0 && y > 0) v = Math.min(v, d[i - W - 1] + 1.414)
      if (x < W - 1 && y > 0) v = Math.min(v, d[i - W + 1] + 1.414)
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) v = Math.min(v, 1)
      d[i] = v
    }
  let max = 1
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x
      if (!d[i]) continue
      let v = d[i]
      if (x < W - 1) v = Math.min(v, d[i + 1] + 1)
      if (y < H - 1) v = Math.min(v, d[i + W] + 1)
      if (x < W - 1 && y < H - 1) v = Math.min(v, d[i + W + 1] + 1.414)
      if (x > 0 && y < H - 1) v = Math.min(v, d[i + W - 1] + 1.414)
      d[i] = v
      if (v > max) max = v
    }
  // rounded profile, then a light blur so the surface is smooth
  let z = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) {
    const t = Math.min(1, d[i] / (max * 0.85))
    z[i] = depth * Math.sqrt(1 - (1 - t) * (1 - t))
  }
  for (let pass = 0; pass < 4; pass++) {
    const n = new Float32Array(W * H)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let s = 0
        let k = 0
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx
            const yy = y + dy
            if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue
            s += z[yy * W + xx]
            k++
          }
        n[y * W + x] = d[y * W + x] ? s / k : 0
      }
    z = n
  }
  const front = new PlaneGeometry(w, h, sx, sy)
  const back = new PlaneGeometry(w, h, sx, sy)
  const pf = front.attributes.position.array as Float32Array
  const pb = back.attributes.position.array as Float32Array
  for (let i = 0; i < W * H; i++) {
    pf[i * 3 + 2] = z[i]
    pb[i * 3 + 2] = -z[i]
  }
  front.computeVertexNormals()
  // the back is the mirrored relief, facing backwards
  back.scale(1, 1, 1)
  back.computeVertexNormals()
  const nb = back.attributes.normal.array as Float32Array
  for (let i = 0; i < nb.length; i++) nb[i] = -nb[i]
  return { front, back }
}

interface Props {
  name: keyof typeof COMPONENTS | string
  /** Height in metres (width follows the image's proportions). */
  height: number
  position: [number, number, number]
  /**
   * solid: a 3D volume standing on the floor, facing the camera side (+z), leaning back slightly (default).
   * flat: a volume lying tilted on the floor (pond, flower bed: things drawn seen from above).
   * face: a glowing image that always faces the camera (energy, holograms, light effects).
   * wall: fixed, mounted on a wall; `rotationY` gives its orientation.
   */
  mode?: 'solid' | 'flat' | 'face' | 'wall' | 'upright'
  rotationY?: number
  /** Thickest relief, in metres (default: 30 % of the smaller side). */
  depth?: number
  /** Tint (e.g. dim a locked 2046 window, recolour a marker). */
  color?: string
  opacity?: number
}

/** One of the team's images in the 3D room. `position` is the base (bottom centre) of the image. */
export function ImageProp({ name, height, position, mode = 'solid', rotationY = 0, depth, color = '#ffffff', opacity = 1 }: Props) {
  const meta = COMPONENTS[name]
  const tex = useTexture(`/components/${name}.webp`)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 8
  const col = useMemo(() => new Color(color), [color])
  const w = (height * meta.w) / meta.h
  const glow = meta.glow
  const solidMode = !glow && mode !== 'face'
  const relief = depth ?? Math.min(w, height) * 0.3
  const geo = useMemo(() => (solidMode ? inflatedGeometry(tex, w, height, mode === 'wall' ? relief * 0.35 : relief) : null), [tex, w, height, relief, solidMode, mode])
  const depthMat = useMemo(() => new MeshDepthMaterial({ depthPacking: RGBADepthPacking, map: tex, alphaTest: 0.4 }), [tex])

  if (!solidMode || !geo) {
    const plane = (
      <mesh position={[0, height / 2, 0]}>
        <planeGeometry args={[w, height]} />
        {glow ? (
          <meshBasicMaterial map={tex} color={col} transparent opacity={opacity} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        ) : (
          <meshBasicMaterial map={tex} color={col} transparent opacity={opacity} alphaTest={0.35} toneMapped={false} />
        )}
      </mesh>
    )
    return (
      <group position={position}>
        <Billboard>{plane}</Billboard>
      </group>
    )
  }

  const mat = (
    <meshStandardMaterial
      map={tex}
      color={col}
      alphaTest={0.4}
      transparent={opacity < 1}
      opacity={opacity}
      roughness={0.55}
      metalness={0.08}
      emissive="#ffffff"
      emissiveMap={tex}
      emissiveIntensity={0.28}
      side={DoubleSide}
    />
  )
  // Lean solids back toward the high camera (the pictures were drawn from slightly above), lay flat ones down.
  const tilt = mode === 'flat' ? -0.75 : mode === 'solid' ? -0.28 : 0
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group rotation={[tilt, 0, 0]} position={[0, mode === 'flat' ? 0.05 : 0, 0]}>
        <mesh geometry={geo.front} position={[0, height / 2, 0]} castShadow receiveShadow customDepthMaterial={depthMat}>
          {mat}
        </mesh>
        {mode !== 'wall' && (
          <mesh geometry={geo.back} position={[0, height / 2, 0]} castShadow customDepthMaterial={depthMat}>
            {mat}
          </mesh>
        )}
      </group>
    </group>
  )
}
