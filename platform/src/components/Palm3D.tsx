/**
 * The visitor's adopted palm in 3D (react-three-fiber), loaded only when shown.
 *
 * No scenery and no frame: the canvas is transparent, so the palm simply stands
 * on the page, on a soft shadow. It turns slowly, sways in the wind, and a tap
 * shakes it. Its bunches follow the farmer's notes (see `palmPhase`):
 *   resting / harvested   no fruit
 *   kimri                 small green bunches
 *   khalal                bigger bunches, yellow or red depending on the variety
 *   rutab / tamr          the harvest is ready: the dates ripen on the palm for a
 *                         moment, then the palm sinks away and a box of dates drops
 *                         in its place, the lid lifts and the dates shine.
 * "sapling" is a young offshoot, shown while the farmer has not answered yet.
 */
import { ContactShadows, Sparkles } from '@react-three/drei'
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { harvestReady, type PalmPhase } from '../data/harvest'
import { VARIETY_INFO } from '../data/i18n'
import type { VarietyId } from '../data/types'

/** Shared, mutable motion state of one scene (read every frame, so not React state). */
type M = React.RefObject<Motion>
interface Motion {
  /** 0…1.5, how hard the palm is shaking; decays by itself */
  rustle: number
  calm: boolean
}
/** Timeline of the scene, in clock seconds; -1 means "not started". */
type A = React.RefObject<{ born: number; readySince: number; boxStart: number; palm: number; close: number }>

export interface BoxLabel {
  title: string
  sub: string
  rtl: boolean
}

const REDUCED = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// ---------------- shapes ----------------

const H = 4.6 // trunk height
const SEG = 8 // segments per frond
const FROND_LEN = 3
const SEG_LEN = FROND_LEN / SEG
/** the trunk leans a little towards +x as it rises */
const leanX = (y: number) => 0.3 * Math.sin((y / H) * Math.PI * 0.55)
const CROWN: [number, number, number] = [leanX(H), H, 0]

/** One frond segment: a piece of the rib with three pairs of leaflets in a shallow V, merged into one mesh. */
const COMB = (() => {
  const parts: THREE.BufferGeometry[] = []
  const rib = new THREE.BoxGeometry(0.05, 0.04, SEG_LEN * 1.04)
  rib.translate(0, 0, SEG_LEN / 2)
  parts.push(rib)
  for (let k = 0; k < 3; k++)
    for (const side of [1, -1]) {
      const g = new THREE.BoxGeometry(0.95, 0.008, 0.075)
      g.translate(0.475, 0, 0)
      g.applyMatrix4(new THREE.Matrix4().makeRotationZ(0.3 + k * 0.04)) // lift: the V shape
      g.applyMatrix4(new THREE.Matrix4().makeRotationY(-0.78)) // sweep towards the tip
      if (side < 0) g.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1))
      g.translate(0, 0, ((k + 0.3) * SEG_LEN) / 3)
      parts.push(g)
    }
  return mergeGeometries(parts)!
})()

const DATE_GEO = (() => {
  const g = new THREE.SphereGeometry(0.062, 9, 7)
  g.scale(1, 1.4, 1)
  return g
})()

const leafMat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide })
/** old (low) fronds, middle fronds, young fronds */
const FROND_MATS = [leafMat('#557f33'), leafMat('#62923a'), leafMat('#7bab4a')]

interface FrondSpec {
  yaw: number
  pitch: number
  droop: number
  mat: number
  seed: number
  scale: number
}

/** Four tiers: old fronds hang low, young ones and the spear leaves point up. */
const CROWN_FRONDS: FrondSpec[] = [
  { n: 7, pitch: 0.05, droop: 0.12, mat: 0, off: 0, scale: 1 },
  { n: 7, pitch: -0.42, droop: 0.1, mat: 1, off: 0.45, scale: 1 },
  { n: 6, pitch: -0.88, droop: 0.075, mat: 2, off: 0.2, scale: 0.92 },
  { n: 3, pitch: -1.3, droop: 0.035, mat: 2, off: 0.9, scale: 0.6 },
].flatMap((tier, ti) =>
  Array.from({ length: tier.n }, (_, i) => ({
    yaw: (i / tier.n) * Math.PI * 2 + tier.off,
    pitch: tier.pitch + Math.sin(i * 2.3 + ti) * 0.08,
    droop: tier.droop,
    mat: tier.mat,
    seed: ti * 10 + i,
    scale: tier.scale,
  })),
)

const OFFSHOOT: FrondSpec[] = Array.from({ length: 7 }, (_, i) => ({ yaw: (i / 7) * Math.PI * 2, pitch: -0.8 + (i % 3) * 0.2, droop: 0.09, mat: 2, seed: 60 + i, scale: 1 }))

const TRUNK = Array.from({ length: 18 }, (_, i) => {
  const h = H / 18
  const y0 = i * h
  const r = (y: number) => 0.34 - 0.11 * (y / H)
  return {
    pos: [(leanX(y0) + leanX(y0 + h)) / 2, y0 + h / 2, 0] as [number, number, number],
    // each ring is wider at the bottom: the old leaf bases give the trunk its scales
    args: [r(y0 + h) * 0.84, r(y0), h * 1.05, 7, 1] as [number, number, number, number, number],
    rot: [0, i % 2 ? Math.PI / 7 : 0, -(leanX(y0 + h) - leanX(y0)) / h] as [number, number, number],
    color: i % 2 ? '#7d5c3a' : '#8e6b46',
  }
})

/** Bunches hang from the crown between the fronds; each is one instanced mesh of dates. */
const BUNCH_YAWS = [0.5, 2.1, 3.7, 5.2]
const STALK_END = new THREE.Vector3(0.72, -0.82, 0)
const STALK_GEO = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, -0.12, 0), new THREE.Vector3(0.6, -0.05, 0), STALK_END), 12, 0.035, 6)
const BUNCH_DATES: THREE.Vector3[] = (() => {
  const out: THREE.Vector3[] = []
  for (let s = 0; s < 12; s++) {
    const a = (s / 12) * Math.PI * 2 + (s % 3) * 0.3
    const n = 4 + (s % 2)
    for (let j = 0; j < n; j++) {
      const r = 0.07 + j * 0.035
      out.push(new THREE.Vector3(Math.cos(a) * r + ((s % 4) - 1.5) * 0.012, -0.06 - j * 0.11 - (s % 3) * 0.03, Math.sin(a) * r))
    }
  }
  return out
})()

// The harvest box: kraft card, a green ribbon, a label with the palm's number.
const BOX = { w: 1.7, h: 0.72, d: 1.15, t: 0.06 }
const BOX_DATES: THREE.Vector3[] = (() => {
  const out: THREE.Vector3[] = []
  const xr = BOX.w / 2 - 0.14
  const zr = BOX.d / 2 - 0.13
  for (let i = 0; i < 190; i++) {
    const x = (((i * 37) % 100) / 100 - 0.5) * 2 * xr
    const z = (((i * 61) % 100) / 100 - 0.5) * 2 * zr
    const dome = (1 - (x / xr) ** 2 * 0.7) * (1 - (z / zr) ** 2 * 0.7)
    out.push(new THREE.Vector3(x + Math.sin(i * 3.1) * 0.03, 0.42 + dome * 0.5 * ((i % 5) / 5 + 0.3), z + Math.cos(i * 2.3) * 0.03))
  }
  return out
})()

/** Khalal is yellow on most varieties but red on Khenaizi and Fard. */
const KHALAL: Record<VarietyId, string> = { khenaizi: '#c4372a', khalas: '#e7b52c', barhi: '#ecc531', lulu: '#e3a02c', fard: '#b8432a' }

function fruitColor(phase: PalmPhase, variety: VarietyId) {
  if (phase === 'kimri') return '#86a843'
  if (phase === 'khalal') return KHALAL[variety]
  return VARIETY_INFO[variety].color
}

const SUN: Record<PalmPhase, { color: string; light: number }> = {
  resting: { color: '#f4f0e8', light: 1.6 },
  kimri: { color: '#fff3dc', light: 1.8 },
  khalal: { color: '#ffe6b8', light: 1.9 },
  rutab: { color: '#ffd59c', light: 2.1 },
  tamr: { color: '#ffdcaa', light: 1.95 },
  harvested: { color: '#f4f0e8', light: 1.6 },
}

/** Ease an animated value towards a target at a rate that does not depend on the frame rate. */
const approach = (dt: number, rate: number) => 1 - Math.exp(-dt * rate)
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const easeOut = (x: number) => 1 - (1 - x) ** 3
function bounce(x: number) {
  const n = 7.5625
  const d = 2.75
  if (x < 1 / d) return n * x * x
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375
  return n * (x -= 2.625 / d) * x + 0.984375
}

/** What the camera keeps in view: centre height, half height and half width, in scene units. */
const FRAME = {
  tree: { cy: 3.15, hh: 3.75, hw: 3.7 },
  box: { cy: 0.78, hh: 1.4, hw: 1.6 },
  sapling: { cy: 0.62, hh: 1.15, hw: 1.9 },
}

// ---------------- the canvas ----------------

export default function Palm3D({ phase, variety, sapling = false, label }: { phase: PalmPhase; variety: VarietyId; sapling?: boolean; label?: BoxLabel }) {
  const wrap = useRef<HTMLDivElement>(null)
  const visible = useOnScreen(wrap)
  return (
    <div ref={wrap} className="palm3d">
      <Canvas frameloop={visible ? 'always' : 'never'} dpr={[1, 2]} camera={{ fov: 30, position: [0, 3.6, 16] }} gl={{ alpha: true, antialias: true }}>
        <World phase={phase} variety={variety} sapling={sapling} label={label ?? { title: '', sub: '', rtl: false }} />
      </Canvas>
    </div>
  )
}

function useOnScreen(ref: React.RefObject<HTMLElement | null>) {
  const [on, setOn] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.01 })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return on
}

function World({ phase, variety, sapling, label }: { phase: PalmPhase; variety: VarietyId; sapling: boolean; label: BoxLabel }) {
  const m = useRef<Motion>({ rustle: 0, calm: REDUCED })
  const anim = useRef({ born: -1, readySince: -1, boxStart: -1, palm: 1, close: sapling ? 1 : 0 })
  const palm = useRef<THREE.Group>(null)
  const turn = useRef<THREE.Group>(null)
  const sun = useRef<THREE.DirectionalLight>(null)
  const tint = useRef(new THREE.Color())
  const prev = useRef(phase)
  const ready = harvestReady(phase) && !sapling

  // A new stage from the farmer: the crown shakes.
  useEffect(() => {
    if (prev.current === phase) return
    prev.current = phase
    m.current.rustle = 1
  }, [phase])

  useFrame(({ clock, camera, size }, dt) => {
    const t = clock.elapsedTime
    const a = anim.current
    if (a.born < 0) {
      a.born = t
      // Ready when the page opens: go straight to the box, with no palm sinking first.
      if (ready) {
        a.readySince = t - 10
        a.palm = 0
        a.close = 1
      }
    }
    m.current.rustle *= Math.exp(-dt * 1.3)

    // When the harvest is ready, the dates ripen on the palm for a moment, then go into the box.
    if (!ready) a.readySince = -1
    else if (a.readySince === -1) a.readySince = t
    const boxWanted = ready && t - a.readySince > 1.4
    if (boxWanted && a.boxStart < 0) a.boxStart = t
    if (!boxWanted) a.boxStart = -1

    a.palm += ((boxWanted ? 0 : 1) - a.palm) * approach(dt, 2.6)
    a.close += ((sapling || boxWanted ? 1 : 0) - a.close) * approach(dt, 1.8)

    // The palm grows out of the ground when it first appears, and sinks away when the box comes.
    const grow = REDUCED ? 1 : easeOut(clamp01((t - a.born) / 2))
    if (palm.current) {
      // growing: it rises (height first); leaving: it shrinks evenly into the sand
      const k = Math.max(0.001, a.palm)
      palm.current.scale.set((0.5 + 0.5 * grow) * k, Math.max(0.001, grow) * k, (0.5 + 0.5 * grow) * k)
      palm.current.visible = k > 0.02
    }
    if (turn.current && !REDUCED) turn.current.rotation.y = Math.sin(t * 0.22) * 0.5

    if (sun.current) {
      sun.current.color.lerp(tint.current.set(SUN[phase].color), approach(dt, 1.5))
      sun.current.intensity += (SUN[phase].light - sun.current.intensity) * approach(dt, 1.5)
    }

    // Keep the palm (or the box) filling the canvas, whatever its shape.
    const near = sapling ? FRAME.sapling : FRAME.box
    const k = a.close
    const cy = FRAME.tree.cy + (near.cy - FRAME.tree.cy) * k
    const hh = FRAME.tree.hh + (near.hh - FRAME.tree.hh) * k
    const hw = FRAME.tree.hw + (near.hw - FRAME.tree.hw) * k
    const tv = Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360)
    const d = Math.max(hh / tv, hw / (tv * (size.width / size.height))) * 1.04
    camera.position.set(0, cy + d * 0.17, d)
    camera.lookAt(0, cy, 0)
  })

  const shake = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    m.current.rustle = Math.min(1.5, m.current.rustle + 0.9)
  }

  return (
    <>
      <hemisphereLight args={['#fffaf0', '#d8bf94', 1.2]} />
      <directionalLight ref={sun} position={[-5, 10, 8]} intensity={SUN[phase].light} color={SUN[phase].color} />
      <directionalLight position={[6, 5, -6]} intensity={0.6} color="#ffe6c0" />
      <ContactShadows position={[0, 0, 0]} opacity={0.34} scale={12} blur={2.6} far={8} resolution={512} color="#6b4a22" />

      <group ref={turn}>
        <group ref={palm} onPointerDown={shake}>
          {sapling ? (
            <Offshoot m={m} scale={0.55} />
          ) : (
            <>
              <PalmTree m={m} phase={phase} color={fruitColor(phase, variety)} />
              <mesh scale={[1.05, 0.16, 1.05]}>
                <sphereGeometry args={[1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#d6b98a" roughness={1} />
              </mesh>
            </>
          )}
        </group>
      </group>

      {!sapling && <HarvestBox anim={anim} m={m} phase={phase} variety={variety} label={label} onTap={shake} />}
    </>
  )
}

// ---------------- the palm ----------------

function PalmTree({ m, phase, color }: { m: M; phase: PalmPhase; color: string }) {
  const sway = useRef<THREE.Group>(null)
  const crown = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const { calm, rustle } = m.current
    const a = calm ? 0.3 : 1
    if (sway.current) {
      sway.current.rotation.z = (Math.sin(t * 0.55) * 0.013 + Math.sin(t * 1.4) * 0.004) * a + Math.sin(t * 9) * 0.022 * rustle
      sway.current.rotation.x = Math.sin(t * 0.43 + 1) * 0.009 * a + Math.cos(t * 7.5) * 0.016 * rustle
    }
    if (crown.current) crown.current.rotation.y = Math.sin(t * 0.3) * 0.05 * a + Math.sin(t * 6) * 0.05 * rustle
  })
  return (
    <group ref={sway} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
      {TRUNK.map((r, i) => (
        <mesh key={i} position={r.pos} rotation={r.rot}>
          <cylinderGeometry args={r.args} />
          <meshStandardMaterial color={r.color} roughness={1} flatShading />
        </mesh>
      ))}
      <group position={CROWN} ref={crown}>
        <mesh>
          <sphereGeometry args={[0.36, 12, 10]} />
          <meshStandardMaterial color="#7a5a36" roughness={1} flatShading />
        </mesh>
        {CROWN_FRONDS.map((f) => (
          <Frond key={f.seed} spec={f} m={m} />
        ))}
        <Bunches m={m} phase={phase} color={color} />
      </group>
    </group>
  )
}

/** A frond: a chain of segments, so a gust bends it like a whip, from the base to the tip. */
function Frond({ spec, m }: { spec: FrondSpec; m: M }) {
  const segs = useRef<(THREE.Group | null)[]>([])
  const rotation = useMemo(() => new THREE.Euler(spec.pitch, spec.yaw, 0, 'YXZ'), [spec])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const gust = 0.65 + 0.35 * Math.sin(t * 0.37 + spec.seed * 0.1) * Math.sin(t * 0.13 + 1)
    const amp = (m.current.calm ? 0.25 : 1) * gust + m.current.rustle * 2.6
    for (let i = 0; i < SEG; i++) {
      const g = segs.current[i]
      if (!g) continue
      const k = (i + 1) / SEG
      g.rotation.x = spec.droop + Math.sin(t * 1.7 + spec.seed + i * 0.55) * 0.03 * amp * (0.3 + k)
      g.rotation.y = Math.sin(t * 1.15 + spec.seed * 1.7 + i * 0.4) * 0.02 * amp
      g.rotation.z = Math.sin(t * 2.4 + spec.seed + i) * 0.06 * amp * k
    }
  })
  return (
    <group rotation={rotation} scale={spec.scale}>
      <Chain
        i={0}
        register={(i, el) => {
          segs.current[i] = el
        }}
        mat={FROND_MATS[spec.mat]}
      />
    </group>
  )
}

/** Segment i of a frond, holding segment i + 1: rotations add up along the chain. */
function Chain({ i, register, mat }: { i: number; register: (i: number, el: THREE.Group | null) => void; mat: THREE.Material }) {
  // leaflets are short at the base (spines) and near the tip
  const span = 0.22 + 0.78 * Math.sin(Math.PI * Math.min(0.97, (i + 0.7) / SEG))
  return (
    <group ref={(el) => register(i, el)} position={[0, 0, i === 0 ? 0 : SEG_LEN]}>
      <mesh geometry={COMB} material={mat} scale={[span, 1, 1]} />
      {i < SEG - 1 && <Chain i={i + 1} register={register} mat={mat} />}
    </group>
  )
}

/** Bunches of dates: they swell and change colour with each stage, and swing in the wind. */
function Bunches({ m, phase, color }: { m: M; phase: PalmPhase; color: string }) {
  const mats = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  const target = useRef(new THREE.Color())
  const swings = useRef<(THREE.Group | null)[]>([])
  const fruits = useRef<(THREE.Group | null)[]>([])
  const stalks = useRef<(THREE.Mesh | null)[]>([])
  const size = useRef(0)
  const stalk = useRef(0)
  const fruitSize = phase === 'kimri' ? 0.95 : phase === 'khalal' ? 1.15 : phase === 'rutab' ? 1.3 : 0
  const stalkSize = phase === 'resting' ? 0 : 1

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    target.current.set(color)
    for (const mat of mats.current) {
      if (!mat) continue
      mat.color.lerp(target.current, approach(dt, 2.4))
      mat.emissiveIntensity = phase === 'rutab' ? 0.16 + Math.sin(t * 2.6) * 0.1 : Math.max(0, mat.emissiveIntensity - dt)
    }
    const { calm, rustle } = m.current
    size.current += (fruitSize - size.current) * approach(dt, 1.6)
    stalk.current += (stalkSize - stalk.current) * approach(dt, 1.6)
    const a = calm ? 0.3 : 1
    BUNCH_YAWS.forEach((_, i) => {
      const s = swings.current[i]
      if (s) {
        s.rotation.x = Math.sin(t * 0.9 + i * 1.7) * 0.06 * a + Math.sin(t * 7 + i) * 0.14 * rustle
        s.rotation.z = Math.sin(t * 0.7 + i * 2.3) * 0.05 * a + Math.cos(t * 6 + i) * 0.1 * rustle
      }
      fruits.current[i]?.scale.setScalar(Math.max(0.001, size.current))
      stalks.current[i]?.scale.setScalar(Math.max(0.001, stalk.current))
    })
  })

  return (
    <>
      {BUNCH_YAWS.map((yaw, i) => (
        <group key={i} rotation-y={yaw}>
          <group
            ref={(el) => {
              swings.current[i] = el
            }}
          >
            <mesh
              ref={(el) => {
                stalks.current[i] = el
              }}
              geometry={STALK_GEO}
            >
              <meshStandardMaterial color="#d39a3e" roughness={0.8} />
            </mesh>
            <group
              position={STALK_END}
              ref={(el) => {
                fruits.current[i] = el
              }}
            >
              <Dates positions={BUNCH_DATES}>
                <meshStandardMaterial
                  ref={(el) => {
                    mats.current[i] = el
                  }}
                  color={color}
                  roughness={0.42}
                  emissive="#ff9a1f"
                  emissiveIntensity={0}
                />
              </Dates>
            </group>
          </group>
        </group>
      ))}
    </>
  )
}

function Dates({ positions, children }: { positions: THREE.Vector3[]; children: React.ReactNode }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const o = new THREE.Object3D()
    positions.forEach((p, i) => {
      o.position.copy(p)
      o.rotation.set(Math.sin(i) * 0.35, i, Math.cos(i * 1.3) * 0.35)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [positions])
  return (
    <instancedMesh ref={ref} args={[DATE_GEO, undefined, positions.length]}>
      {children}
    </instancedMesh>
  )
}

/** A young offshoot, while the farmer has not answered yet. It breathes. */
function Offshoot({ m, scale }: { m: M; scale: number }) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!g.current || m.current.calm) return
    g.current.scale.setScalar(scale * (1 + Math.sin(clock.elapsedTime * 1.6) * 0.04))
  })
  return (
    <group ref={g} scale={scale}>
      <mesh position={[0, 0.15, 0]}>
        <sphereGeometry args={[0.32, 10, 8]} />
        <meshStandardMaterial color="#7a5a36" roughness={1} flatShading />
      </mesh>
      <mesh scale={[1.3, 0.25, 1.3]}>
        <sphereGeometry args={[1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#d6b98a" roughness={1} />
      </mesh>
      {OFFSHOOT.map((f) => (
        <Frond key={f.seed} spec={f} m={m} />
      ))}
    </group>
  )
}

// ---------------- the harvest box ----------------

/** The label on the front of the box, drawn once on a canvas. */
function labelTexture({ title, sub, rtl }: BoxLabel) {
  const c = document.createElement('canvas')
  c.width = 640
  c.height = 240
  const x = c.getContext('2d')!
  x.fillStyle = '#fbf3e2'
  x.beginPath()
  x.roundRect(8, 8, 624, 224, 28)
  x.fill()
  x.strokeStyle = '#c58b2a'
  x.lineWidth = 6
  x.stroke()
  x.textAlign = 'center'
  x.direction = rtl ? 'rtl' : 'ltr'
  x.fillStyle = '#7a3e1d'
  x.font = rtl ? '600 80px "Noto Naskh Arabic", serif' : '500 84px Fraunces, Georgia, serif'
  x.fillText(title, 320, 120)
  x.fillStyle = '#6d5f4e'
  x.font = rtl ? '500 46px "Noto Naskh Arabic", serif' : '500 44px Inter, system-ui, sans-serif'
  x.fillText(sub, 320, 190)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function HarvestBox({ anim, m, phase, variety, label, onTap }: { anim: A; m: M; phase: PalmPhase; variety: VarietyId; label: BoxLabel; onTap: (e: ThreeEvent<PointerEvent>) => void }) {
  const g = useRef<THREE.Group>(null)
  const lid = useRef<THREE.Group>(null)
  const heap = useRef<THREE.Group>(null)
  const vis = useRef(0)
  const { title, sub, rtl } = label
  const tex = useMemo(() => labelTexture({ title, sub, rtl }), [title, sub, rtl])
  useEffect(() => () => tex.dispose(), [tex])
  // fresh rutab in the variety's colour; tamr dried and darker. Keep the last ready colour while the box leaves.
  const fresh = VARIETY_INFO[variety].color
  const dried = useMemo(() => '#' + new THREE.Color(fresh).lerp(new THREE.Color('#3a1e0c'), 0.6).getHexString(), [fresh])
  const [dry, setDry] = useState(phase === 'tamr')
  if (harvestReady(phase) && dry !== (phase === 'tamr')) setDry(phase === 'tamr')

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const start = anim.current.boxStart
    const on = start >= 0
    vis.current += ((on ? 1 : 0) - vis.current) * approach(dt, on ? 8 : 3)
    if (!g.current) return
    g.current.visible = vis.current > 0.01
    const bt = on ? t - start : 99
    const rustle = m.current.rustle
    // it drops in and bounces, then the lid lifts off and floats, and the dates rise
    const p = REDUCED ? 1 : clamp01(bt / 1)
    g.current.position.y = on ? (1 - bounce(p)) * 2.4 + Math.abs(Math.sin(t * 9)) * 0.05 * rustle : 0
    g.current.scale.setScalar(Math.max(0.001, vis.current))
    g.current.rotation.y = 0.45 + (REDUCED ? 0 : Math.sin(t * 0.35) * 0.32)
    const q = REDUCED ? 1 : easeOut(clamp01((bt - 1) / 0.9))
    if (lid.current) {
      lid.current.position.set(q * 0.22, BOX.h + 0.05 + q * (0.62 + Math.sin(t * 1.5) * 0.06) + rustle * 0.12, -q * 0.35)
      lid.current.rotation.set(-q * 0.42 + Math.sin(t * 1.2) * 0.03 * q, 0, q * 0.12)
    }
    if (heap.current) heap.current.scale.set(1, Math.max(0.001, REDUCED ? 1 : easeOut(clamp01((bt - 1.15) / 0.8))), 1)
  })

  const { w, h, d, t } = BOX
  const kraft = '#c9995c'
  const ribbon = '#1f6a5a'
  return (
    <group ref={g} onPointerDown={onTap} visible={false}>
      <mesh position={[0, t / 2, 0]}>
        <boxGeometry args={[w, t, d]} />
        <meshStandardMaterial color={kraft} roughness={0.9} />
      </mesh>
      {[
        [0, h / 2, d / 2 - t / 2, w, h, t],
        [0, h / 2, -d / 2 + t / 2, w, h, t],
        [w / 2 - t / 2, h / 2, 0, t, h, d - 2 * t],
        [-w / 2 + t / 2, h / 2, 0, t, h, d - 2 * t],
      ].map(([x, y, z, bw, bh, bd], i) => (
        <mesh key={i} position={[x, y, z]}>
          <boxGeometry args={[bw, bh, bd]} />
          <meshStandardMaterial color={kraft} roughness={0.9} />
        </mesh>
      ))}
      {/* a darker rim along the top edges */}
      {[
        [0, d / 2 - t / 2, w + 0.02, t + 0.02],
        [0, -d / 2 + t / 2, w + 0.02, t + 0.02],
        [w / 2 - t / 2, 0, t + 0.02, d],
        [-w / 2 + t / 2, 0, t + 0.02, d],
      ].map(([x, z, bw, bd], i) => (
        <mesh key={i} position={[x, h, z]}>
          <boxGeometry args={[bw, 0.04, bd]} />
          <meshStandardMaterial color="#b0814a" roughness={0.9} />
        </mesh>
      ))}
      {/* the ribbon round the box, and the label in front */}
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[0.16, h + 0.004, d + 0.012]} />
        <meshStandardMaterial color={ribbon} roughness={0.5} />
      </mesh>
      <mesh position={[0, h * 0.5, d / 2 + 0.008]}>
        <planeGeometry args={[1.1, 0.41]} />
        <meshStandardMaterial map={tex} roughness={0.8} />
      </mesh>
      {/* the dates rise when the lid comes off, with a palm frond tucked in at the back */}
      <group ref={heap}>
        <mesh geometry={COMB} position={[-w / 2 + 0.12, h - 0.02, -d / 2 + 0.08]} rotation={[-0.35, 0.9, 0.15]} scale={[0.32, 1, 1.1]}>
          <meshStandardMaterial color="#6f9e43" side={THREE.DoubleSide} />
        </mesh>
        <Dates positions={BOX_DATES}>
          <meshStandardMaterial color={dry ? dried : fresh} roughness={dry ? 0.65 : 0.38} />
        </Dates>
      </group>

      <group ref={lid}>
        <mesh>
          <boxGeometry args={[w + 0.08, 0.1, d + 0.08]} />
          <meshStandardMaterial color={kraft} roughness={0.9} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.16, 0.104, d + 0.09]} />
          <meshStandardMaterial color={ribbon} roughness={0.5} />
        </mesh>
        <mesh>
          <boxGeometry args={[w + 0.09, 0.104, 0.16]} />
          <meshStandardMaterial color={ribbon} roughness={0.5} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.13, 0.13, 0]} rotation={[Math.PI / 2, s * 0.5, 0]} scale={[1, 1, 0.6]}>
            <torusGeometry args={[0.13, 0.04, 8, 20]} />
            <meshStandardMaterial color={ribbon} roughness={0.5} />
          </mesh>
        ))}
      </group>

      <Sparkles count={30} scale={[2.6, 1.4, 2]} position={[0, 1.05, 0]} size={4} speed={0.45} color="#ffcf63" />
    </group>
  )
}
