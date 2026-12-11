/**
 * The farm in 3D: a gate, a majlis, the irrigation channel and one row of palms
 * per variety. Palms carry glowing clusters only when the farmer's latest note
 * says that variety is ripe, so the scene always matches what he said.
 */
import { Html, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { VarietyState } from '../data/harvest'
import { fmtDate, fmtSeason, STATUS, summarySentence, tr, VARIETY, VARIETY_INFO } from '../data/i18n'
import type { Farm, UiLang, VarietyId } from '../data/types'
import { say } from '../strings'
import { cls } from '../ui'

const ROW_Z = [6, 1.5, -3, -7.5, -12]
const PALM_X = [-8.5, -4.8, 4.8, 8.5]
const MINE_PI = 2
type Fruit = VarietyState['fruit']

export default function Grove3D({ farm, states, lang, mine }: { farm: Farm; states: VarietyState[]; lang: UiLang; mine?: VarietyId }) {
  const [selected, setSelected] = useState<VarietyId | null>(null)
  const [spinning, setSpinning] = useState(true)
  const overlay = useRef<HTMLDivElement>(null)
  const rows = states.map((s, i) => ({ ...s, z: ROW_Z[i] }))
  const sel = states.find((s) => s.variety === selected)
  const name = tr(farm.short, lang)

  return (
    <div className="grove-3d">
      <div className="grove-stage" ref={overlay}>
        <Canvas shadows camera={{ fov: 45, position: [-5, 9.5, 19] }} dpr={[1, 2]}>
          <Scene rows={rows} selected={selected} onSelect={setSelected} lang={lang} portal={overlay} spinning={spinning} onTouch={() => setSpinning(false)} mine={mine} />
        </Canvas>
        <div className="grove-hint">{say(lang, 'groveHint')}</div>
      </div>
      {sel && (
        <div className="grove-panel">
          <div className="grove-panel-head">
            <span className="variety-dot" style={{ background: VARIETY_INFO[sel.variety].color }} />
            <strong>{tr(VARIETY[sel.variety], lang)}</strong>
            <span className="muted">· {tr(VARIETY_INFO[sel.variety].taste, lang)}</span>
          </div>
          {sel.fresh && sel.note?.summary ? (
            <p>
              {summarySentence(sel.note.summary, lang)}{' '}
              <span className="muted small">
                ({name}, {fmtDate(sel.note.ts, lang)})
              </span>
            </p>
          ) : (
            <p className="muted">
              {say(lang, 'noNoteYet')} {say(lang, 'season', { months: fmtSeason(VARIETY_INFO[sel.variety].months, lang) })}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function Scene({
  rows,
  selected,
  onSelect,
  lang,
  portal,
  spinning,
  onTouch,
  mine,
}: {
  rows: (VarietyState & { z: number })[]
  selected: VarietyId | null
  onSelect: (v: VarietyId) => void
  lang: UiLang
  portal: React.RefObject<HTMLDivElement | null>
  spinning: boolean
  onTouch: () => void
  /** the visitor's adopted palm stands in this row (second from the path, on the right) */
  mine?: VarietyId
}) {
  const at = (ri: number, pi: number) => [PALM_X[pi] + Math.sin(ri * 3 + pi) * 0.4, 0, rows[ri].z + Math.cos(ri + pi * 2) * 0.4] as [number, number, number]
  const heightOf = (ri: number, pi: number) => 4.2 + ((ri * 7 + pi * 3) % 5) * 0.35
  const mineRow = rows.findIndex((r) => r.variety === mine)
  return (
    <>
      <color attach="background" args={['#f3e2c0']} />
      <fog attach="fog" args={['#f3e2c0', 34, 80]} />
      <hemisphereLight args={['#fff4dc', '#b08850', 0.95]} />
      <directionalLight
        position={[-14, 18, 10]}
        intensity={1.7}
        color="#ffdcaa"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
      />
      <OrbitControls
        makeDefault
        target={[0, 1, -2]}
        enablePan={false}
        maxPolarAngle={Math.PI / 2.15}
        minDistance={8}
        maxDistance={42}
        autoRotate={spinning}
        autoRotateSpeed={0.45}
        onStart={onTouch}
      />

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

      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, -1]} receiveShadow>
        <planeGeometry args={[1.8, 30]} />
        <meshStandardMaterial color="#efdcb4" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[1.5, 0.03, -1]}>
        <planeGeometry args={[0.45, 30]} />
        <meshStandardMaterial color="#5aa6b8" emissive="#2c6f80" emissiveIntensity={0.25} roughness={0.2} />
      </mesh>
      {rows.map((r) => (
        <mesh key={r.variety} rotation-x={-Math.PI / 2} position={[0, 0.03, r.z]}>
          <planeGeometry args={[20, 0.25]} />
          <meshStandardMaterial color="#5aa6b8" emissive="#2c6f80" emissiveIntensity={0.2} roughness={0.2} />
        </mesh>
      ))}

      <Majlis position={[4.6, 0, 10.8]} />
      <Gate position={[0, 0, 13.6]} />

      {rows.map((r, ri) =>
        PALM_X.map((_, pi) => (
          <Palm
            key={`${r.variety}-${pi}`}
            position={at(ri, pi)}
            height={heightOf(ri, pi)}
            mine={ri === mineRow && pi === MINE_PI}
            fruit={r.fruit}
            clusterColor={VARIETY_INFO[r.variety].color}
            selected={selected === r.variety}
            seed={ri * 10 + pi}
            onClick={() => {
              onTouch()
              onSelect(r.variety)
            }}
          />
        )),
      )}

      {mineRow >= 0 && (
        <Html
          portal={portal as React.RefObject<HTMLElement>}
          position={[at(mineRow, MINE_PI)[0], heightOf(mineRow, MINE_PI) + 2.4, at(mineRow, MINE_PI)[2]]}
          center
          distanceFactor={20}
          zIndexRange={[12, 0]}
        >
          <span className="mine-tag">🌴 {say(lang, 'groveMine')}</span>
        </Html>
      )}

      {rows.map((r, i) => (
        <Html key={r.variety} portal={portal as React.RefObject<HTMLElement>} position={[i % 2 ? 3.4 : -2.6, 0.9, r.z]} center distanceFactor={20} zIndexRange={[10, 0]}>
          <button
            className={cls('hotspot', `hotspot-${r.fruit}`, selected === r.variety && 'on')}
            onClick={() => {
              onTouch()
              onSelect(r.variety)
            }}
          >
            <span className="hotspot-dot" />
            {tr(VARIETY[r.variety], lang)}
            {r.fresh && ` · ${tr(STATUS[r.status], lang)}`}
          </button>
        </Html>
      ))}
    </>
  )
}

function Palm({
  position,
  height,
  fruit,
  clusterColor,
  selected,
  seed,
  onClick,
  mine,
}: {
  position: [number, number, number]
  height: number
  fruit: Fruit
  clusterColor: string
  selected: boolean
  seed: number
  onClick: () => void
  mine?: boolean
}) {
  const glow = useRef<THREE.MeshStandardMaterial>(null)
  const ring = useRef<THREE.Mesh>(null)
  const crown = useRef<THREE.Group>(null)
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
    // a light breeze in the crowns
    if (crown.current) crown.current.rotation.z = Math.sin(t * 0.9 + seed) * 0.025
    if (glow.current) glow.current.emissiveIntensity = fruit === 'ripe' ? 0.55 + Math.sin(t * 3 + seed) * 0.35 : 0
    if (ring.current) {
      const s = 1 + (fruit === 'ripe' || mine ? Math.sin(t * 2 + seed) * 0.08 : 0)
      ring.current.scale.set(s, s, s)
    }
  })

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
      {(fruit === 'ripe' || selected || hover || mine) && (
        <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.05, 0]}>
          <ringGeometry args={[1.2, 1.45, 40]} />
          <meshBasicMaterial color={mine ? '#d4a017' : selected ? '#164f43' : fruit === 'ripe' ? '#f0a531' : '#ffffff'} transparent opacity={0.85} />
        </mesh>
      )}
      <group rotation={lean}>
        {Array.from({ length: Math.round(height / 0.45) }, (_, i) => (
          <mesh key={i} position={[0, 0.22 + i * 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.2 - i * 0.004, 0.25 - i * 0.004, 0.47, 9]} />
            <meshStandardMaterial color={i % 2 ? '#7b5b3a' : '#8a6744'} roughness={1} />
          </mesh>
        ))}
        <group position={[0, height, 0]} ref={crown}>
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
          {fruit !== 'none' &&
            [0, 1, 2].map((k) => (
              <group key={k} rotation={[0, (k / 3) * Math.PI * 2 + seed, 0]}>
                <mesh position={[0, -0.45, 0.42]} castShadow>
                  <sphereGeometry args={[0.24, 12, 10]} />
                  <meshStandardMaterial
                    ref={k === 0 ? glow : undefined}
                    color={fruit === 'ripe' ? clusterColor : '#c7b54a'}
                    emissive={fruit === 'ripe' ? '#ff9a1f' : '#000000'}
                    emissiveIntensity={0}
                  />
                </mesh>
                <mesh position={[0.12, -0.68, 0.48]}>
                  <sphereGeometry args={[0.17, 10, 8]} />
                  <meshStandardMaterial color={fruit === 'ripe' ? clusterColor : '#c7b54a'} />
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
