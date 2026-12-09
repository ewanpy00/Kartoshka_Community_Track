// Author a Phoenix dactylifera with staggered leaf scars and pinnate fronds.
// Run from platform/ with npm run model:palm.
import { Document, NodeIO } from '@gltf-transform/core'
import { dedup, weld, prune } from '@gltf-transform/functions'
import { BufferGeometry, Float32BufferAttribute, Color, Vector3 } from 'three'

const doc = new Document()
const scene = doc.createScene()
const buffer = doc.createBuffer()
let positions = [],
  colors = []
const vec = (x, y, z) => new Vector3(x, y, z)
function tri(a, b, c, color) {
  positions.push(...a.toArray(), ...b.toArray(), ...c.toArray())
  for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b)
}
function finish(name) {
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  const accessor = (array) => doc.createAccessor().setType('VEC3').setArray(new Float32Array(array)).setBuffer(buffer)
  const mesh = doc.createMesh(name).addPrimitive(
    doc
      .createPrimitive()
      .setAttribute('POSITION', accessor(positions))
      .setAttribute('COLOR_0', accessor(colors))
      .setAttribute('NORMAL', accessor(geo.getAttribute('normal').array))
      .setMaterial(
        doc
          .createMaterial(name + 'Surface')
          .setDoubleSided(true)
          .setMetallicFactor(0)
          .setRoughnessFactor(0.87),
      ),
  )
  scene.addChild(doc.createNode(name).setMesh(mesh))
  positions = []
  colors = []
}
const tau = 2 * Math.PI
function bark(y, angle, r) {
  return vec(Math.sin(y * 0.4) * 0.16 + r * Math.cos(angle), y, r * Math.sin(angle))
}
for (let row = 0; row < 36; row++) {
  const y = row * 0.14,
    r = 0.24 + 0.09 * Math.exp(-y * 2) + 0.05 * (y / 5) ** 4
  for (let j = 0; j < 11; j++) {
    const a = ((j + row * 0.5) * tau) / 11,
      half = Math.PI / 11
    const left = bark(y, a - half, r),
      right = bark(y, a + half, r),
      tip = bark(y + 0.23, a, r + 0.045)
    const low = bark(y - 0.1, a, r - 0.012),
      high = bark(y + 0.29, a, r - 0.02)
    const tone = new Color().setHSL(0.078, 0.24, 0.15 + 0.08 * (0.5 + 0.5 * Math.sin(j * 29 + row)))
    tri(left, tip, right, tone)
    tri(left, right, low, tone.clone().multiplyScalar(0.74))
    tri(high, right, tip, tone)
    tri(high, tip, left, tone.clone().multiplyScalar(1.15))
  }
}
finish('Trunk')
for (let f = 0; f < 32; f++) {
  const tier = f % 4,
    a = f * 2.39996,
    length = 3.35 - tier * 0.38,
    lift = 0.8 + tier * 0.84,
    drop = 2.25 - tier * 0.27
  const point = (t, w = 0, h = 0) =>
    vec(
      0.14 + Math.cos(a) * length * t - Math.sin(a) * w,
      4.96 + lift * t - drop * t * t + h,
      Math.sin(a) * length * t + Math.cos(a) * w,
    )
  const green = new Color(tier === 0 ? '#77834d' : tier === 1 ? '#61784b' : tier === 2 ? '#64825a' : '#889b68')
  for (let i = 0; i < 34; i++) {
    const t = i / 34,
      n = (i + 1) / 34,
      w = 0.035 * (1 - t) + 0.004
    tri(point(t, -w), point(n, w * 0.9), point(t, w), green)
    tri(point(t, -w), point(n, -w * 0.9), point(n, w * 0.9), green)
    for (const side of [-1, 1]) {
      const span = (0.12 + 0.47 * Math.sin(Math.PI * t) ** 0.72) * (1 - 0.23 * t)
      const root = point(t),
        ridge = point(t + 0.045, side * span * 0.5, 0.08)
      const tip = point(t + 0.075, side * span, -0.1 - 0.17 * t)
      const edge = point(t + 0.032, side * span * 0.43, 0.015)
      tri(root, ridge, tip, green)
      tri(root, tip, edge, green.clone().multiplyScalar(0.7 + 0.12 * Math.sin(i + f)))
    }
  }
}
finish('Crown')
await doc.transform(weld(), dedup(), prune())
await new NodeIO().write('public/models/date-palm.glb', doc)
