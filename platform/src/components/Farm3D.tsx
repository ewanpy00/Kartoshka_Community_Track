import './farm3d.css'
import { WalkInput, keyDirection, walkControls } from './grove/walkInput'
import Walk from './grove/Walk'
import { DatePalm } from './grove/DatePalm'
import { Sand, DateBunch, Dunes, Watercourse, MajlisRug, OrchardFloor } from './grove/Landscape'
import { EffectComposer, Vignette, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { Html, OrbitControls, Environment, Sky, useProgress } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Component, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { fmtDate, STATUS, summarySentence, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import { latestUpdate, useStore } from '../store'
import type { HarvestUpdate, Status, VarietyId } from '../data/types'
import { cls, StatusPill, Txt, Voice } from './ui'

class WalkBoundary extends Component<{ onFailure: (error: Error) => void; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error) {
    console.error('Farm walk failed to initialize', error)
    this.props.onFailure(error)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

type View = 'entrance' | 'majlis' | 'grove' | 'above'
const VIEWS: Record<
  View,
  {
    pos: [number, number, number]
    target: [number, number, number]
    label: string
  }
> = {
  entrance: {
    pos: [0.6, 1.85, 12.55],
    target: [-1.8, 3.15, -4],
    label: 'Entrance',
  },
  majlis: { pos: [9.5, 3, 15.5], target: [4.5, 0.8, 10.5], label: 'Majlis' },
  grove: { pos: [-2.5, 2.1, 4], target: [2.5, 3, -5], label: 'Grove' },
  above: { pos: [0.01, 30, 8], target: [0, 0, -1], label: 'From above' },
}

const ROW_Z = [6, 1.5, -3, -7.5, -12]
const PALM_X = [-8.5, -4.8, 4.8, 8.5]

export function Farm3D({
  farmId,
  buyerId,
  onClose,
  initialVariety,
  renderUpdate,
  embedded = false,
  presentationView,
  presentationVariety,
}: {
  embedded?: boolean
  presentationView?: View
  presentationVariety?: VarietyId
  farmId: string
  buyerId: string
  onClose?: () => void
  initialVariety?: VarietyId
  renderUpdate?: (update: HarvestUpdate) => ReactNode
}) {
  const st = useStore()
  const farm = st.farms.find((f) => f.id === farmId)!
  const buyer = st.buyers.find((b) => b.id === buyerId)!
  const [localView, setView] = useState<View>('entrance')
  const view = embedded && presentationView ? presentationView : localView
  const [walking, setWalking] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const tour = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(!embedded)
  const [nativeFull, setNativeFull] = useState(false)
  const [labels, setLabels] = useState(!!renderUpdate)
  useLayoutEffect(() => {
    const el = dialog.current!
    if (el.open) el.close()
    if (expanded && !embedded) el.showModal()
    else el.show()
    if (!expanded) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [expanded, embedded])
  useEffect(() => {
    const sync = () => setNativeFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  function resizeTour() {
    if (document.fullscreenElement) void document.exitFullscreen()
    if (expanded && onClose) onClose()
    else setExpanded(!expanded)
  }
  const [move] = useState(() => new WalkInput())
  const [walkError, setWalkError] = useState('')
  const handleWalkFailure = useCallback(
    (error: Error) => {
      move.clear()
      setWalking(false)
      setWalkReady(false)
      setWalkError(error.message || 'The physics engine failed to initialize')
      console.error('Farm walk failed to initialize', error)
    },
    [move]
  )
  const [walkReady, setWalkReady] = useState(false)
  const markWalkReady = useCallback(() => setWalkReady(true), [])
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const target = event.target
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select')))
      )
        return
      if (!expanded && !(target instanceof Node && tour.current?.contains(target))) return
      const direction = keyDirection(event)
      if (!direction) return
      event.preventDefault()
      move.press(event.code || event.key, direction)
      setWalkError('')
      setWalking(true)
    }
    const up = (event: KeyboardEvent) => move.release(event.code || event.key)
    const clear = () => move.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', clear)
      clear()
    }
  }, [expanded, move])
  const loading = useProgress((s) => s.active)
  const [localSelected, setSelected] = useState<VarietyId | null>(initialVariety ?? null)
  const selected = embedded ? presentationVariety ?? null : localSelected
  const rows = farm.varieties.map((v, i) => ({
    v,
    z: ROW_Z[i],
    status: st.status[`${farmId}:${v}`]?.status ?? 'off_season',
  }))
  const upd = selected ? latestUpdate(st, farmId, selected) : undefined
  // Labels go into this div: a stable target, so drei's <Html> never re-creates its roots (which left them empty).
  const overlay = useRef<HTMLDivElement>(null)
  // the buyer's palm, once the farmer said yes; its number is on the farm, the ring marks one of this row's palms
  const adoption = st.adoptions.find((a) => a.buyerId === buyerId && a.farmId === farmId)
  const mine = adoption?.status === 'approved' && adoption.palm ? { variety: adoption.variety, palm: adoption.palm } : undefined
  const adopt = (v: VarietyId) => st.requestPalm(buyerId, farmId, v)

  return (
    <dialog
      ref={dialog}
      aria-label={farm.name + ' farm tour'}
      className={cls('tour-dialog', expanded && 'expanded', embedded && 'film-embedded-grove')}
      onCancel={(e) => {
        e.preventDefault()
        if (onClose) onClose()
        else setExpanded(false)
      }}
    >
      <div ref={tour} className="farm3d">
        <header className="tour-header">
          <div>
            <strong>{farm.name}</strong>
            <small>
              {farm.area}
              {renderUpdate ? ' · Illustrated grove' : ''}
            </small>
          </div>
          <nav aria-label="Tour display">
            <button aria-pressed={labels} onClick={() => setLabels(!labels)}>
              Palm labels
            </button>
            {expanded && document.fullscreenEnabled && !nativeFull && (
              <button
                aria-label="Enter browser full screen"
                title="Enter browser full screen"
                onClick={() => void tour.current?.requestFullscreen().catch(() => {})}
              >
                ⛶
              </button>
            )}
            <button onClick={resizeTour}>{expanded ? 'Back to page' : 'Full screen'}</button>
          </nav>
        </header>
        <div className="farm3d-canvas" ref={overlay}>
          <Canvas shadows camera={{ fov: 50, position: VIEWS.entrance.pos }} dpr={[1, 1.5]}>
            <Suspense fallback={null}>
              <Scene
                labels={labels}
                onWalkReady={markWalkReady}
                onWalkFailure={handleWalkFailure}
                walking={walking}
                move={move}
                rows={rows}
                selected={selected}
                onSelect={setSelected}
                view={view}
                lang={buyer.lang}
                portal={overlay}
                adopted={
                  mine
                    ? {
                        variety: mine.variety,
                        palm: (mine.palm - 1) % PALM_X.length,
                        name: buyer.name,
                      }
                    : undefined
                }
              />
            </Suspense>
          </Canvas>
          {walkError && (
            <span className="grove-loading" role="alert">
              Walk could not start: {walkError}
            </span>
          )}
          {loading && (
            <span className="grove-loading" role="status">
              Loading grove…
            </span>
          )}
          <div className="farm3d-views">
            {(Object.keys(VIEWS) as View[]).map((k) => (
              <button
                key={k}
                className={cls(!walking && view === k && 'on')}
                onClick={() => {
                  move.clear()
                  setWalkReady(false)
                  setWalking(false)
                  setWalkError('')
                  setView(k)
                }}
              >
                {VIEWS[k].label}
              </button>
            ))}
            <button
              className={cls(walking && 'on')}
              aria-pressed={walking}
              onClick={() => {
                move.clear()
                setWalkReady(false)
                setWalkError('')
                setWalking(!walking)
              }}
            >
              Walk
            </button>
          </div>
          <div className="grove-steps" role="group" aria-label="Walking controls">
            {walkControls.map(({ direction, label, glyph }) => (
              <button
                key={direction}
                aria-label={label}
                title={label}
                onPointerDown={(e) => {
                  e.preventDefault()
                  e.currentTarget.setPointerCapture(e.pointerId)
                  move.press(String(e.pointerId), direction)
                  setWalkError('')
                  setWalking(true)
                }}
                onPointerUp={(e) => move.release(String(e.pointerId))}
                onLostPointerCapture={(e) => move.release(String(e.pointerId))}
                onPointerCancel={(e) => move.cancel(String(e.pointerId))}
                onClick={(e) => {
                  if (e.detail !== 0) return
                  move.press('activate', direction)
                  move.release('activate')
                  setWalkError('')
                  setWalking(true)
                }}
              >
                {glyph}
              </button>
            ))}
          </div>
          <div className="farm3d-hint">{walking && !walkReady ? 'Preparing walk…' : '↑ ↓ Walk · ← → Turn · Drag to look around'}</div>
          {mine && (
            <div className="farm3d-adopt">
              <span className="adopt-tag">
                🌴 Your palm: {tr(VARIETY[mine.variety], buyer.lang)} #{mine.palm} · gold ring
              </span>
            </div>
          )}
        </div>
        {renderUpdate ? (
          <div className="farm3d-panel journey-tour-panel">
            {upd ? renderUpdate(upd) : <p className="muted">Select a labelled palm to read the family’s latest harvest update.</p>}
          </div>
        ) : selected ? (
          <div className="farm3d-panel">
            <button className="tour-dismiss" aria-label="Close palm details" onClick={() => setSelected(null)}>
              ×
            </button>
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
                  <span>
                    From {farm.farmer.split(' ')[0]}’s update, {fmtDate(upd.ts)}
                  </span>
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
                <span className="chip chip-adopt">🌴 Your palm #{mine.palm}</span>
              ) : (
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => adopt(selected)}
                  title="Ask the farmer for one palm of this variety; the request goes to WhatsApp"
                >
                  🌴 Adopt a palm here
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="farm3d-panel muted">Select a palm to see its variety and the farmer’s latest harvest update.</div>
        )}
      </div>
    </dialog>
  )
}

function Scene({
  onWalkFailure,
  onWalkReady,
  labels,
  walking,
  move,
  rows,
  selected,
  onSelect,
  view,
  lang,
  adopted,
  portal,
}: {
  onWalkFailure: (error: Error) => void
  onWalkReady: () => void
  labels: boolean
  walking: boolean
  move: WalkInput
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
        position={[-21, 12, -26]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
        intensity={2.6}
        color="#ffebcf"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
      />
      <Environment files="/grove/sunset.hdr" environmentIntensity={0.52} />
      <Sky sunPosition={[-30, 12, -45]} turbidity={3.2} rayleigh={1.35} />
      {walking ? (
        <WalkBoundary onFailure={onWalkFailure}>
          <Suspense fallback={null}>
            <Walk
              onReady={onWalkReady}
              move={move}
              trees={rows.flatMap((r, i) =>
                PALM_X.map((x, j) => [x + Math.sin(i * 3 + j) * 0.4, r.z + Math.cos(i + j * 2) * 0.4] as [number, number])
              )}
            />
          </Suspense>
        </WalkBoundary>
      ) : (
        <>
          <CameraRig view={view} />
          <OrbitControls makeDefault enablePan={false} maxPolarAngle={Math.PI / 2.1} minDistance={3} maxDistance={45} />
        </>
      )}
      <EffectComposer multisampling={2}>
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.3} darkness={0.22} />
      </EffectComposer>
      <Sand />
      <OrchardFloor rows={rows.map((r) => r.z)} />
      <Dunes />
      {/* path and irrigation channel */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, -1]} receiveShadow>
        <planeGeometry args={[1.8, 30]} />
        <meshStandardMaterial color="#ab9067" transparent opacity={0.17} depthWrite={false} />
      </mesh>
      <Watercourse x={1.5} z={-1} width={0.46} length={30} />
      {rows.map((r) => (
        <Watercourse key={r.v} x={0} z={r.z} width={0.23} length={20} cross />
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
        ))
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
          <Html
            key="adopted-tag"
            portal={portal as React.RefObject<HTMLElement>}
            position={[x, 2.4, z]}
            center
            distanceFactor={20}
            zIndexRange={[12, 0]}
          >
            <span className="adopt-tag">🌴 {adopted.name}</span>
          </Html>,
        ]
      })}

      {labels &&
        rows.map((r, i) => (
          <Html
            key={r.v}
            portal={portal as React.RefObject<HTMLElement>}
            position={[i % 2 ? 3.4 : -2.6, 0.9, r.z]}
            center
            distanceFactor={11}
            zIndexRange={[10, 0]}
          >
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
  const { camera, controls } = useThree() as unknown as {
    camera: THREE.PerspectiveCamera
    controls: OrbitControlsImpl | null
  }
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
    if (camera.position.distanceTo(pos) < 0.05 && controls.target.distanceTo(tgt) < 0.05) animating.current = false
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
  return (
    <group
      position={position}
      rotation-y={seed * 2.4}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
    >
      <DatePalm phase={seed} scale={[0.92, height / 5, 0.92]} />
      {(status === 'ready' || status === 'ripening') && <DateBunch height={height} color={status === 'ready' ? clusterColor : '#9eaa4b'} />}
      {selected && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.045}>
          <ringGeometry args={[0.78, 0.82, 48]} />
          <meshBasicMaterial color="#e4be76" />
        </mesh>
      )}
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
      <MajlisRug />
      <WovenCanopy />
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 1.52, 0.69, 0]} castShadow>
          <boxGeometry args={[0.22, 0.42, 2.38]} />
          <meshStandardMaterial color="#833d30" roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, 0.5, 0.2]}>
        <cylinderGeometry args={[0.45, 0.45, 0.12, 20]} />
        <meshStandardMaterial color="#b8892c" metalness={0.4} roughness={0.4} />
      </mesh>
    </group>
  )
}

function WovenCanopy() {
  const fabric = useMemo(() => {
    const cloth = new THREE.PlaneGeometry(4.15, 3.35, 40, 30)
    cloth.rotateX(-Math.PI / 2)
    const points = cloth.attributes.position
    const colors: number[] = []
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i),
        z = points.getZ(i)
      const hem = Math.min(1, Math.abs(x) / 2.075)
      points.setY(i, 2.94 - 0.62 * Math.sin((hem * Math.PI) / 2) - 0.16 * Math.cos(z * 1.75) + 0.025 * Math.cos(z * 28))
      const stripe = (i % 41) % 8
      const color = new THREE.Color(stripe < 2 ? '#433129' : stripe === 2 ? '#a58262' : '#dfccb0')
      colors.push(color.r, color.g, color.b)
    }
    cloth.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    cloth.computeVertexNormals()
    return cloth
  }, [])
  return (
    <mesh geometry={fabric} castShadow receiveShadow>
      <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={1} />
    </mesh>
  )
}

function Gate({ position }: { position: [number, number, number] }) {
  const arch = useMemo(() => {
    // Trace the inner opening and the outside of the earthen portal as one silhouette.
    const outline = new THREE.Shape()
    outline.moveTo(-1.92, 0)
    outline.lineTo(-1.4, 0)
    outline.lineTo(-1.4, 1.92)
    outline.bezierCurveTo(-1.38, 2.34, -0.56, 2.82, 0, 2.96)
    outline.bezierCurveTo(0.56, 2.82, 1.38, 2.34, 1.4, 1.92)
    outline.lineTo(1.4, 0)
    outline.lineTo(1.92, 0)
    outline.lineTo(1.84, 3.42)
    outline.lineTo(-1.84, 3.42)
    outline.closePath()
    return new THREE.ExtrudeGeometry(outline, {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.045,
      bevelSegments: 3,
    })
  }, [])
  return (
    <group position={position}>
      <mesh geometry={arch} position-z={-0.22} castShadow receiveShadow>
        <meshStandardMaterial color="#bd9974" roughness={1} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * 3.06}>
          <mesh position-y={0.56} castShadow receiveShadow>
            <boxGeometry args={[2.35, 1.12, 0.44]} />
            <meshStandardMaterial color="#bb9774" roughness={1} />
          </mesh>
          <mesh position-y={1.14} castShadow>
            <boxGeometry args={[2.4, 0.09, 0.5]} />
            <meshStandardMaterial color="#cbaa83" />
          </mesh>
        </group>
      ))}
    </group>
  )
}
