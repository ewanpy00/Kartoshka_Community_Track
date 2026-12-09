import { Html, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { fmtDate, STATUS, summarySentence, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import { latestUpdate, useStore } from '../store'
import type { Status, VarietyId } from '../data/types'
import { cls, StatusPill, Txt, Voice } from './ui'

type View = 'entrance' | 'majlis' | 'grove' | 'above'
const VIEWS: Record<View, { pos: [number, number, number]; target: [number, number, number]; label: string }> = {
  entrance: { pos: [-2, 11, 22], target: [0, 0.5, -1], label: 'Entrance' },
  majlis: { pos: [9.5, 3, 15.5], target: [4.5, 0.8, 10.5], label: 'Majlis' },
  grove: { pos: [-15, 9, 6], target: [0, 2, -3], label: 'Grove' },
  above: { pos: [0.01, 30, 8], target: [0, 0, -1], label: 'From above' },
}

const ROW_Z = [6, 1.5, -3, -7.5, -12]
const PALM_X = [-8.5, -4.8, 4.8, 8.5]

export function Farm3D({ farmId, buyerId }: { farmId: string; buyerId: string }) {
  const st = useStore()
  const farm = st.farms.find((f) => f.id === farmId)!
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const [view, setView] = useState<View>('entrance')
  const [selected, setSelected] = useState<VarietyId | null>(null)
  const rows = farm.varieties.map((v, i) => ({ v, z: ROW_Z[i], status: st.status[`${farmId}:${v}`]?.status ?? 'off_season' }))
  const upd = selected ? latestUpdate(st, farmId, selected) : undefined
  // Labels go into this div: a stable target, so drei's <Html> never re-creates its roots (which left them empty).
  const overlay = useRef<HTMLDivElement>(null)
  const mine = st.adoptions.find((a) => a.buyerId === buyerId && a.farmId === farmId)
  const taken = (v: VarietyId) => st.adoptions.filter((a) => a.farmId === farmId && a.variety === v && a.buyerId !== buyerId).map((a) => a.palm)
  const adopt = (v: VarietyId) => {
    const free = [0, 1, 2, 3].find((p) => !taken(v).includes(p)) ?? 0
    st.adoptPalm(buyerId, farmId, v, free)
  }

  return (
    <div className="farm3d">
      <div className="farm3d-canvas" ref={overlay}>
        <Canvas shadows camera={{ fov: 50, position: VIEWS.above.pos }} dpr={[1, 2]}>
          <Scene rows={rows} selected={selected} onSelect={setSelected} view={view} lang={buyer.lang} portal={overlay} adopted={mine && { variety: mine.variety, palm: mine.palm, name: buyer.name }} />
        </Canvas>
        <div className="farm3d-views">
          {(Object.keys(VIEWS) as View[]).map((k) => (
            <button key={k} className={cls(view === k && 'on')} onClick={() => setView(k)}>
              {VIEWS[k].label}
            </button>
          ))}
        </div>
        <div className="farm3d-hint">Drag to look around · tap a palm</div>
        {mine && (
          <div className="farm3d-adopt">
            <span className="adopt-tag">
              🌴 Your palm: {tr(VARIETY[mine.variety], buyer.lang)} #{mine.palm + 1} · gold ring
            </span>
          </div>
        )}
      </div>
      {selected ? (
        <div className="farm3d-panel">
          <div className="row between">
            <strong>
              <Txt t={VARIETY[selected]} lang={buyer.lang} />
            </strong>
            <StatusPill status={st.status[`${farmId}:${selected}`]?.status ?? 'off_season'} lang={buyer.lang} />
          </div>
          <p className="muted small">{VARIETY_INFO[selected].taste}</p>
          {upd?.summary ? (
            <>
              <p>
                <Txt t={summarySentence(upd.summary, buyer.lang)} lang={buyer.lang} />
              </p>
              <div className="row gap small muted">
                <span>From {farm.farmer.split(' ')[0]}’s update, {fmtDate(upd.ts)}</span>
              </div>
              {upd.audio && <Voice audio={upd.audio} />}
            </>
          ) : (
            <p className="muted">No harvest update for this variety yet this season.</p>
          )}
          <div className="row gap">
            <button className="btn btn-primary btn-sm" onClick={() => st.openChat(buyerId, farmId)}>
              Ask {farm.farmer.split(' ')[0]} about it
            </button>
            {mine?.variety === selected ? (
              <span className="chip chip-adopt">🌴 Your palm #{mine.palm + 1}</span>
            ) : (
              <button className="btn btn-ghost btn-sm" onClick={() => adopt(selected)} title="Follow one palm through the season; part of its harvest is reserved for you">
                🌴 Adopt a palm here
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="farm3d-panel muted">
          Follow the path from the majlis into the grove. Palms with glowing clusters are ripe — their status comes from the farmer’s latest voice
          update.
        </div>
      )}
    </div>
  )
}

function Scene({
  rows,
  selected,
  onSelect,
  view,
  lang,
  adopted,
  portal,
}: {
  rows: { v: VarietyId; z: number; status: Status }[]
  selected: VarietyId | null
  onSelect: (v: VarietyId) => void
  view: View
  lang: Parameters<typeof tr>[1]
  adopted?: { variety: VarietyId; palm: number; name: string }
  portal: React.RefObject<HTMLDivElement | null>
}) {
  return (
    <>
      <color attach="background" args={['#f2dfba']} />
      <fog attach="fog" args={['#f2dfba', 30, 75]} />
      <hemisphereLight args={['#fff4dc', '#b08850', 0.9]} />
      <directionalLight
        position={[-14, 18, 10]}
        intensity={1.6}
        color="#ffe2b0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
      />
      <CameraRig view={view} />
      <OrbitControls makeDefault enablePan={false} maxPolarAngle={Math.PI / 2.1} minDistance={4} maxDistance={45} />

      {/* ground and dunes */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[160, 160]} />
        <meshStandardMaterial color="#e6cd98" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, -3]} receiveShadow>
        <planeGeometry args={[24, 26]} />
        <meshStandardMaterial color="#c9a46d" />
      </mesh>
      {[
        [-30, -30, 14, 4],
        [25, -35, 18, 5],
        [-38, 5, 12, 3],
        [36, 4, 14, 3.5],
        [0, -48, 26, 6],
      ].map(([x, z, r, h], i) => (
        <mesh key={i} position={[x, 0, z]} scale={[r, h, r * 0.7]}>
          <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#e3c387" />
        </mesh>
      ))}

      {/* path and irrigation channel */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, -1]} receiveShadow>
        <planeGeometry args={[1.8, 30]} />
        <meshStandardMaterial color="#efdcb4" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[1.5, 0.03, -1]}>
        <planeGeometry args={[0.45, 30]} />
        <meshStandardMaterial color="#5aa6b8" emissive="#2c6f80" emissiveIntensity={0.25} roughness={0.2} />
      </mesh>
      {rows.map((r) => (
        <mesh key={r.v} rotation-x={-Math.PI / 2} position={[0, 0.03, r.z]}>
          <planeGeometry args={[20, 0.25]} />
          <meshStandardMaterial color="#5aa6b8" emissive="#2c6f80" emissiveIntensity={0.2} roughness={0.2} />
        </mesh>
      ))}

      <Majlis position={[4.6, 0, 10.8]} />
      <Gate position={[0, 0, 13.6]} />

      {rows.map((r, ri) =>
        PALM_X.map((x, pi) => (
          <Palm
            key={`${r.v}-${pi}`}
            position={[x + Math.sin(ri * 3 + pi) * 0.4, 0, r.z + Math.cos(ri + pi * 2) * 0.4]}
            height={4.2 + ((ri * 7 + pi * 3) % 5) * 0.35}
            status={r.status}
            clusterColor={VARIETY_INFO[r.v].color}
            selected={selected === r.v}
            seed={ri * 10 + pi}
            onClick={() => onSelect(r.v)}
          />
        )),
      )}

      {rows.map((r, ri) => {
        if (adopted?.variety !== r.v) return null
        const pi = adopted.palm
        const x = PALM_X[pi] + Math.sin(ri * 3 + pi) * 0.4
        const z = r.z + Math.cos(ri + pi * 2) * 0.4
        return [
          <mesh key="adopted-ring" rotation-x={-Math.PI / 2} position={[x, 0.06, z]}>
            <ringGeometry args={[0.9, 1.15, 40]} />
            <meshStandardMaterial color="#f5b82e" emissive="#f5b82e" emissiveIntensity={0.8} />
          </mesh>,
          <Html key="adopted-tag" portal={portal as React.RefObject<HTMLElement>} position={[x, 2.4, z]} center distanceFactor={20} zIndexRange={[12, 0]}>
            <span className="adopt-tag">🌴 {adopted.name}</span>
          </Html>,
        ]
      })}

      {rows.map((r, i) => (
        <Html key={r.v} portal={portal as React.RefObject<HTMLElement>} position={[i % 2 ? 3.4 : -2.6, 0.9, r.z]} center distanceFactor={20} zIndexRange={[10, 0]}>
          <button className={cls('hotspot', `hotspot-${r.status}`, selected === r.v && 'on')} onClick={() => onSelect(r.v)}>
            <span className="hotspot-dot" />
            {tr(VARIETY[r.v], lang)} · {tr(STATUS[r.status], lang)}
          </button>
        </Html>
      ))}
    </>
  )
}

function CameraRig({ view }: { view: View }) {
  const { camera, controls } = useThree() as unknown as { camera: THREE.PerspectiveCamera; controls: OrbitControlsImpl | null }
  const animating = useRef(true)
  const last = useRef<View>(view)
  if (last.current !== view) {
    last.current = view
    animating.current = true
  }
  const pos = useMemo(() => new THREE.Vector3(), [])
  const tgt = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    if (!animating.current || !controls) return
    pos.set(...VIEWS[view].pos)
    tgt.set(...VIEWS[view].target)
    const k = 1 - Math.pow(0.04, dt)
    camera.position.lerp(pos, k)
    controls.target.lerp(tgt, k)
    controls.update()
    if (camera.position.distanceTo(pos) < 0.05) animating.current = false
  })
  return null
}

function Palm({
  position,
  height,
  status,
  clusterColor,
  selected,
  seed,
  onClick,
}: {
  position: [number, number, number]
  height: number
  status: Status
  clusterColor: string
  selected: boolean
  seed: number
  onClick: () => void
}) {
  const glow = useRef<THREE.MeshStandardMaterial>(null)
  const ring = useRef<THREE.Mesh>(null)
  const [hover, setHover] = useState(false)
  const lean = useMemo(() => [Math.sin(seed) * 0.05, 0, Math.cos(seed * 1.3) * 0.05] as [number, number, number], [seed])
  const fronds = useMemo(
    () =>
      Array.from({ length: 13 }, (_, i) => ({
        a: (i / 13) * Math.PI * 2 + seed,
        tilt: i % 2 ? 0.55 + (i % 3) * 0.12 : -0.15 + (i % 4) * 0.1,
        len: 2 + ((i * 5 + seed) % 4) * 0.18,
      })),
    [seed],
  )

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (glow.current) glow.current.emissiveIntensity = status === 'ready' ? 0.55 + Math.sin(t * 3 + seed) * 0.35 : 0
    if (ring.current) {
      const s = 1 + (status === 'ready' ? Math.sin(t * 2 + seed) * 0.08 : 0)
      ring.current.scale.set(s, s, s)
    }
  })

  const showClusters = status === 'ready' || status === 'ripening'
  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHover(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHover(false)
        document.body.style.cursor = ''
      }}
    >
      {(status === 'ready' || selected || hover) && (
        <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.05, 0]}>
          <ringGeometry args={[1.2, 1.45, 40]} />
          <meshBasicMaterial color={selected ? '#164f43' : status === 'ready' ? '#f0a531' : '#ffffff'} transparent opacity={0.85} />
        </mesh>
      )}
      <group rotation={lean}>
        {/* trunk, built from slightly offset segments to look ringed */}
        {Array.from({ length: Math.round(height / 0.45) }, (_, i) => (
          <mesh key={i} position={[0, 0.22 + i * 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.2 - i * 0.004, 0.25 - i * 0.004, 0.47, 9]} />
            <meshStandardMaterial color={i % 2 ? '#7b5b3a' : '#8a6744'} roughness={1} />
          </mesh>
        ))}
        <group position={[0, height, 0]}>
          {fronds.map((f, i) => (
            <group key={i} rotation={[0, f.a, 0]}>
              <group rotation={[f.tilt, 0, 0]}>
                <mesh position={[0, 0, f.len / 2]} castShadow>
                  <boxGeometry args={[0.34, 0.03, f.len]} />
                  <meshStandardMaterial color={i % 3 ? '#4d7a35' : '#5f8c3e'} roughness={0.9} />
                </mesh>
              </group>
            </group>
          ))}
          {showClusters &&
            [0, 1, 2].map((k) => (
              <group key={k} rotation={[0, (k / 3) * Math.PI * 2 + seed, 0]}>
                <mesh position={[0, -0.45, 0.42]} castShadow>
                  <sphereGeometry args={[0.24, 12, 10]} />
                  <meshStandardMaterial
                    ref={k === 0 ? glow : undefined}
                    color={status === 'ready' ? clusterColor : '#c7b54a'}
                    emissive={status === 'ready' ? '#ff9a1f' : '#000000'}
                    emissiveIntensity={0}
                  />
                </mesh>
                <mesh position={[0.12, -0.68, 0.48]}>
                  <sphereGeometry args={[0.17, 10, 8]} />
                  <meshStandardMaterial color={status === 'ready' ? clusterColor : '#c7b54a'} />
                </mesh>
              </group>
            ))}
        </group>
      </group>
    </group>
  )
}

function Majlis({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.6, 0.3, 2.8]} />
        <meshStandardMaterial color="#d8c19a" />
      </mesh>
      {[
        [0, 0.4, -1.1, 3.2, 0.3, 0.5],
        [-1.55, 0.4, 0, 0.5, 0.3, 2.4],
        [1.55, 0.4, 0, 0.5, 0.3, 2.4],
      ].map(([x, y, z, w, h, d], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color="#9c2f25" />
        </mesh>
      ))}
      {[
        [-1.7, -1.3],
        [1.7, -1.3],
        [-1.7, 1.3],
        [1.7, 1.3],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 1.25, z]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 2.2, 6]} />
          <meshStandardMaterial color="#6b4b2c" />
        </mesh>
      ))}
      <mesh position={[0, 2.55, 0]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[2.8, 0.9, 4]} />
        <meshStandardMaterial color="#f3ead8" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.5, 0.2]}>
        <cylinderGeometry args={[0.45, 0.45, 0.12, 20]} />
        <meshStandardMaterial color="#b8892c" metalness={0.4} roughness={0.4} />
      </mesh>
    </group>
  )
}

function Gate({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[-1.6, 1.6].map((x) => (
        <mesh key={x} position={[x, 1.3, 0]} castShadow>
          <boxGeometry args={[0.5, 2.6, 0.5]} />
          <meshStandardMaterial color="#c79d64" />
        </mesh>
      ))}
      <mesh position={[0, 2.75, 0]} castShadow>
        <boxGeometry args={[3.9, 0.4, 0.55]} />
        <meshStandardMaterial color="#b98d55" />
      </mesh>
    </group>
  )
}
