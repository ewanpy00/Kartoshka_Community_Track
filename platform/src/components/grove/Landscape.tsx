import { useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

export function Sand() {
  const [color, normal] = useTexture(['/grove/sand.jpg', '/grove/sand-normal.jpg'])
  useLayoutEffect(() => {
    for (const texture of [color, normal]) {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping
      texture.repeat.set(45, 45)
      texture.anisotropy = 4
      texture.needsUpdate = true
    }
    color.colorSpace = THREE.SRGBColorSpace
  }, [color, normal])
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[170, 170]} />
      <meshStandardMaterial map={color} normalMap={normal} roughness={0.94} color="#f2d6af" />
    </mesh>
  )
}
export function Dunes() {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(160, 160, 120, 120)
    g.rotateX(-Math.PI / 2)
    const points = g.attributes.position
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i),
        z = points.getZ(i)
      const distance = Math.hypot(x, z)
      const edge = THREE.MathUtils.smoothstep(distance, 23, 48)
      const ridge = Math.sin(z * 0.14 + x * 0.052 + 1.1 * Math.sin(x * 0.09))
      points.setY(i, -0.18 + edge * (0.6 + 5 * (0.5 + 0.5 * ridge) ** 2 + 1.6 * Math.cos(x * 0.17 - z * 0.07)))
    }
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial color="#d0a678" roughness={1} />
    </mesh>
  )
}
export function DateBunch({ height, color }: { height: number; color: string }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const fruit = new THREE.Object3D()
    const dates = mesh.current!
    for (let i = 0; i < 96; i++) {
      const bunch = (Math.floor(i / 24) * Math.PI) / 2,
        j = i % 24
      const a = j * 2.4,
        spread = 0.17 * Math.sin((Math.PI * (j + 0.5)) / 24) ** 0.6
      fruit.position.set(
        0.12 + 0.49 * Math.cos(bunch) + spread * Math.cos(a),
        height - 0.14 - j * 0.029,
        0.49 * Math.sin(bunch) + spread * Math.sin(a),
      )
      fruit.scale.set(0.047, 0.085, 0.048)
      fruit.rotation.z = 0.2 * Math.sin(a)
      fruit.updateMatrix()
      dates.setMatrixAt(i, fruit.matrix)
      dates.setColorAt(i, new THREE.Color(color).multiplyScalar(0.66 + 0.32 * (0.5 + 0.5 * Math.cos(j * 8))))
    }
    dates.instanceMatrix.needsUpdate = true
    if (dates.instanceColor) dates.instanceColor.needsUpdate = true
    dates.computeBoundingSphere()
  }, [height, color])
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 96]} castShadow>
      <sphereGeometry args={[1, 7, 5]} />
      <meshStandardMaterial roughness={0.46} />
    </instancedMesh>
  )
}

// A narrow falaj with raised earthen banks. Moving normals catch light from the sky.
export function Watercourse({
  x,
  z,
  length,
  width,
  cross = false,
}: {
  x: number
  z: number
  length: number
  width: number
  cross?: boolean
}) {
  const normal = useMemo(() => {
    const size = 128,
      pixels = new Uint8Array(size * size * 4)
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const a = (i / size) * Math.PI * 2,
          b = (j / size) * Math.PI * 2,
          k = (j * size + i) * 4
        pixels[k] = 128 + 20 * Math.cos(a * 2 + b * 3)
        pixels[k + 1] = 128 + 32 * Math.sin(b * 4 + Math.sin(a * 3))
        pixels[k + 2] = 248
        pixels[k + 3] = 255
      }
    const t = new THREE.DataTexture(pixels, size, size)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.magFilter = t.minFilter = THREE.LinearFilter
    t.repeat.set(1, length / 1.7)
    t.needsUpdate = true
    return t
  }, [length])
  useEffect(() => () => normal.dispose(), [normal])
  useFrame((_, dt) => {
    normal.offset.y += Math.min(dt, 0.08) * 0.16
  })
  return (
    <group position={[x, cross ? 0.018 : 0.025, z]} rotation-y={cross ? Math.PI / 2 : 0}>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[width, length]} />
        <meshPhysicalMaterial color="#517164" roughness={0.16} normalMap={normal} clearcoat={0.95} clearcoatNormalMap={normal} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position-x={side * (width / 2 + 0.035)} castShadow receiveShadow>
          <boxGeometry args={[0.075, 0.095, length]} />
          <meshStandardMaterial color="#aa916e" roughness={0.99} />
        </mesh>
      ))}
    </group>
  )
}

export function MajlisRug() {
  const textile = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 256
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#85382a'
    ctx.fillRect(0, 0, 512, 256)
    for (const y of [6, 23, 47, 196, 224, 244]) {
      ctx.fillStyle = '#d6b88d'
      ctx.fillRect(0, y, 512, 3)
      ctx.fillStyle = '#432f26'
      ctx.fillRect(0, y + 3, 512, 4)
    }
    for (let i = 0; i < 8; i++) {
      const x = i * 64 + 32
      for (const [r, fill] of [
        [29, '#dfc295'],
        [22, '#382f28'],
        [13, '#bb7653'],
      ] as const) {
        ctx.fillStyle = fill
        ctx.beginPath()
        ctx.moveTo(x - r, 128)
        ctx.lineTo(x, 128 - r * 1.6)
        ctx.lineTo(x + r, 128)
        ctx.lineTo(x, 128 + r * 1.6)
        ctx.fill()
      }
    }
    ctx.fillStyle = '#38281d33'
    for (let y = 0; y < 256; y += 3) ctx.fillRect(0, y, 512, 1)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [])
  useEffect(() => () => textile.dispose(), [textile])
  return (
    <mesh position={[0, 0.307, 0.18]} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[2.62, 1.82]} />
      <meshStandardMaterial map={textile} roughness={1} />
    </mesh>
  )
}

// Low growth follows the irrigated rows, with open ground down the visitor path.
export function OrchardFloor({ rows }: { rows: number[] }) {
  const geometry = useMemo(() => {
    const pos: number[] = [],
      colors: number[] = []
    let seed = 9182
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (const z of rows)
      for (let tuft = 0; tuft < 180; tuft++) {
        const side = random() < 0.5 ? -1 : 1
        const x = side * (2.5 + random() * 8.3),
          baseZ = z + (random() - 0.5) * 2
        const height = 0.08 + random() * 0.29
        for (let blade = 0; blade < 8; blade++) {
          const angle = random() * Math.PI * 2,
            dx = Math.cos(angle),
            dz = Math.sin(angle),
            radius = random() * 0.1
          const bx = x + dx * radius,
            bz = baseZ + dz * radius
          const length = height * (0.6 + random()),
            width = 0.009 + random() * 0.013
          pos.push(
            bx - width * dz,
            0,
            bz + width * dx,
            bx + width * dz,
            0,
            bz - width * dx,
            bx + dx * length * 0.46,
            length,
            bz + dz * length * 0.46,
          )
          const tone = new THREE.Color().setHSL(0.17 + random() * 0.045, 0.22 + random() * 0.1, 0.12 + random() * 0.12)
          colors.push(
            tone.r * 0.52,
            tone.g * 0.52,
            tone.b * 0.52,
            tone.r * 0.62,
            tone.g * 0.62,
            tone.b * 0.62,
            tone.r * 1.35,
            tone.g * 1.35,
            tone.b,
          )
        }
      }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    return geo
  }, [rows.join(',')])
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.95} />
    </mesh>
  )
}
