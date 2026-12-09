// Generated with gltfjsx; types adapted for React 19.
import * as THREE from 'three'
import { useRef } from 'react'
import { useFrame, type ThreeElements } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import type { GLTF } from 'three-stdlib'

type GLTFResult = GLTF & {
  nodes: {
    Trunk: THREE.Mesh
    Crown: THREE.Mesh
  }
  materials: {
    TrunkSurface: THREE.MeshStandardMaterial
  }
}

export function DatePalm({ phase, ...props }: ThreeElements['group'] & { phase: number }) {
  const { nodes, materials } = useGLTF('/models/date-palm.glb') as unknown as GLTFResult
  const crown = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!crown.current) return
    const bend = 0.008 * Math.sin(clock.elapsedTime * 1.04 + phase) + 0.003 * Math.sin(clock.elapsedTime * 2.1 + phase * 0.3)
    crown.current.rotation.z = bend
    crown.current.position.x = 4.96 * Math.sin(bend)
  })
  return (
    <group {...props} dispose={null}>
      <mesh castShadow receiveShadow geometry={nodes.Trunk.geometry} material={materials.TrunkSurface} />
      <mesh ref={crown} castShadow receiveShadow geometry={nodes.Crown.geometry} material={materials.TrunkSurface} />
    </group>
  )
}
