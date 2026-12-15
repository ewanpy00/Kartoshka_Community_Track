import type { WalkInput } from './walkInput'
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CapsuleCollider, CuboidCollider, Physics, useBeforePhysicsStep, RigidBody, type RapierRigidBody } from '@react-three/rapier'

function Visitor({ move, onReady }: { move: WalkInput; onReady: () => void }) {
  const body = useRef<RapierRigidBody>(null)
  const yaw = useRef(0)
  const pitch = useRef(0.04)
  const { gl, camera } = useThree()
  useEffect(() => {
    const canvas = gl.domElement
    canvas.tabIndex = 0
    canvas.focus({ preventScroll: true })
    onReady()
    let last: [number, number] | undefined
    const start = (e: PointerEvent) => {
      last = [e.clientX, e.clientY]
      canvas.focus({ preventScroll: true })
    }
    const end = () => {
      last = undefined
    }
    const drag = (e: PointerEvent) => {
      if (!last) return
      yaw.current -= (e.clientX - last[0]) * 0.004
      pitch.current = Math.max(-0.65, Math.min(0.9, pitch.current - (e.clientY - last[1]) * 0.004))
      last = [e.clientX, e.clientY]
    }
    canvas.addEventListener('pointerdown', start)
    canvas.addEventListener('pointermove', drag)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      canvas.removeEventListener('pointerdown', start)
      canvas.removeEventListener('pointermove', drag)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      canvas.removeAttribute('tabindex')
    }
  }, [gl, move, onReady])
  useBeforePhysicsStep((world) => {
    if (!body.current) return
    const { travel, turn } = move.step(world.timestep)
    yaw.current += turn * world.timestep * 1.6
    const speed = travel * 2.8
    body.current.setLinvel({ x: -Math.sin(yaw.current) * speed, y: 0, z: -Math.cos(yaw.current) * speed }, true)
  })
  useFrame(() => {
    if (!body.current) return
    const p = body.current.translation()
    camera.position.set(p.x, 1.65, p.z)
    camera.rotation.set(pitch.current, yaw.current, 0, 'YXZ')
  })
  return (
    <RigidBody ref={body} colliders={false} lockRotations enabledTranslations={[true, false, true]} position={[0, 1, 16]}>
      <CapsuleCollider args={[0.55, 0.32]} />
    </RigidBody>
  )
}
export default function Walk({ move, trees, onReady }: { move: WalkInput; trees: [number, number][]; onReady: () => void }) {
  return (
    <Physics gravity={[0, 0, 0]}>
      <Visitor move={move} onReady={onReady} />
      <RigidBody type="fixed" colliders={false}>
        {trees.map(([x, z]) => (
          <CapsuleCollider key={x + ',' + z} position={[x, 1, z]} args={[1, 0.32]} />
        ))}
        <CuboidCollider position={[4.6, 1, 10.8]} args={[1.9, 1, 1.5]} />
        {[-2.82, 2.82].map((x) => (
          <CuboidCollider key={x} position={[x, 1, 13.6]} args={[1.42, 1, 0.25]} />
        ))}
        {[-13, 13].map((x) => (
          <CuboidCollider key={x} position={[x, 1, 0]} args={[0.3, 1, 20]} />
        ))}
        {[-16, 18].map((z) => (
          <CuboidCollider key={z} position={[0, 1, z]} args={[14, 1, 0.3]} />
        ))}
      </RigidBody>
    </Physics>
  )
}
