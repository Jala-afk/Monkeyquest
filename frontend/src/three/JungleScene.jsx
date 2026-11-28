// Monkey Quest - 3D jungle scene (Three.js via React Three Fiber)
// The monkey, trees and bananas are built from simple 3D shapes, so no external models are needed.
// Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.
// Libraries: three, @react-three/fiber, @react-three/drei (MIT licence)
import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, OrbitControls, Sparkles } from '@react-three/drei'
import { themeById } from '../services/themes'

const FACE = '#f2d3a8'

function Monkey({ color = '#8b5a2b', mood = 'idle' }) {
  const group = useRef()
  const tail = useRef()

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (!group.current) return
    if (mood === 'happy') {
      group.current.position.y = Math.abs(Math.sin(t * 6)) * 0.6
      group.current.rotation.y = Math.sin(t * 3) * 0.6
    } else if (mood === 'sad') {
      group.current.position.y = 0
      group.current.rotation.z = Math.sin(t * 20) * 0.08
    } else {
      group.current.position.y = Math.sin(t * 2) * 0.08
      group.current.rotation.y = Math.sin(t * 0.7) * 0.35
      group.current.rotation.z = 0
    }
    if (tail.current) tail.current.rotation.z = Math.sin(t * 3) * 0.3
  })

  return (
    <group ref={group}>
      {/* body + belly */}
      <mesh position={[0, 0, 0]} scale={[1, 1.15, 0.9]} castShadow>
        <sphereGeometry args={[0.55, 32, 32]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      <mesh position={[0, -0.05, 0.32]} scale={[1, 1.1, 0.6]}>
        <sphereGeometry args={[0.36, 32, 32]} />
        <meshStandardMaterial color={FACE} roughness={0.9} />
      </mesh>
      {/* head */}
      <group position={[0, 0.88, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.45, 32, 32]} />
          <meshStandardMaterial color={color} roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.06, 0.28]} scale={[1.1, 0.9, 0.7]}>
          <sphereGeometry args={[0.3, 32, 32]} />
          <meshStandardMaterial color={FACE} roughness={0.9} />
        </mesh>
        {[-0.14, 0.14].map((x) => (
          <group key={x} position={[x, 0.08, 0.4]}>
            <mesh>
              <sphereGeometry args={[0.075, 16, 16]} />
              <meshStandardMaterial color="white" />
            </mesh>
            <mesh position={[0, 0, 0.05]}>
              <sphereGeometry args={[0.045, 16, 16]} />
              <meshStandardMaterial color="#111" />
            </mesh>
          </group>
        ))}
        {/* smile */}
        <mesh position={[0, -0.14, 0.47]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.09, 0.02, 8, 16, Math.PI]} />
          <meshStandardMaterial color="#5c3a1a" />
        </mesh>
        {/* ears */}
        {[-0.46, 0.46].map((x) => (
          <group key={x} position={[x, 0.02, 0]}>
            <mesh scale={[0.6, 1, 1]}>
              <sphereGeometry args={[0.17, 16, 16]} />
              <meshStandardMaterial color={color} />
            </mesh>
            <mesh position={[x > 0 ? 0.02 : -0.02, 0, 0.06]} scale={[0.4, 0.7, 0.4]}>
              <sphereGeometry args={[0.15, 16, 16]} />
              <meshStandardMaterial color={FACE} />
            </mesh>
          </group>
        ))}
      </group>
      {/* arms */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.55, 0.1, 0.1]} rotation={[0, 0, side * -0.9]} castShadow>
          <capsuleGeometry args={[0.1, 0.5, 8, 16]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
      {/* legs */}
      {[-0.25, 0.25].map((x) => (
        <mesh key={x} position={[x, -0.62, 0.1]} castShadow>
          <capsuleGeometry args={[0.12, 0.25, 8, 16]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
      {/* tail */}
      <group ref={tail} position={[0, -0.2, -0.45]}>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.35, 0.06, 8, 24, Math.PI * 1.4]} />
          <meshStandardMaterial color={color} />
        </mesh>
      </group>
    </group>
  )
}

function Banana({ position, speed = 1 }) {
  const ref = useRef()
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * speed
  })
  return (
    <Float speed={2} floatIntensity={1.2} rotationIntensity={0.4}>
      <group ref={ref} position={position} rotation={[0, 0, Math.PI / 5]}>
        <mesh castShadow>
          <torusGeometry args={[0.32, 0.08, 12, 32, Math.PI * 0.75]} />
          <meshStandardMaterial color="#facc15" roughness={0.4} emissive="#a16207" emissiveIntensity={0.15} />
        </mesh>
        <mesh position={[0.32, 0, 0]}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshStandardMaterial color="#5c3a1a" />
        </mesh>
      </group>
    </Float>
  )
}

function Tree({ position, scale = 1, hue = '#15803d' }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.2, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.22, 2.4, 10]} />
        <meshStandardMaterial color="#6b4423" roughness={1} />
      </mesh>
      {[
        [0, 2.6, 0, 0.9],
        [0.55, 2.2, 0.2, 0.65],
        [-0.55, 2.25, -0.1, 0.7],
        [0.1, 3.1, -0.2, 0.6],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={hue} roughness={0.9} flatShading />
        </mesh>
      ))}
    </group>
  )
}

function Ground({ color }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.85, 0]} receiveShadow>
      <circleGeometry args={[9, 48]} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  )
}

export default function JungleScene({
  monkeyColor,
  mood = 'idle',
  interactive = true,
  bananas = 5,
  className = '',
  theme = 'jungle',
}) {
  const colors = themeById(theme)
  const bananaSpots = useMemo(
    () =>
      Array.from({ length: bananas }, (_, i) => {
        const angle = (i / bananas) * Math.PI * 2
        return [Math.cos(angle) * 2.1, 0.6 + (i % 3) * 0.45, Math.sin(angle) * 1.3 - 0.4]
      }),
    [bananas],
  )

  return (
    <div className={className}>
      <Canvas shadows camera={{ position: [0, 1.4, 5.2], fov: 45 }} dpr={[1, 2]} gl={{ alpha: true }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[4, 6, 4]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} />
        <hemisphereLight args={['#fef08a', '#14532d', 0.5]} />
        <Monkey color={monkeyColor} mood={mood} />
        {bananaSpots.map((pos, i) => (
          <Banana key={i} position={pos} speed={0.8 + i * 0.15} />
        ))}
        <Tree position={[-3.2, -0.85, -2]} scale={1.2} hue={colors.trees[0]} />
        <Tree position={[3.4, -0.85, -2.4]} scale={1.4} hue={colors.trees[1]} />
        <Tree position={[-1.8, -0.85, -4]} scale={1} hue={colors.trees[2]} />
        <Tree position={[2, -0.85, -4.5]} scale={1.1} hue={colors.trees[0]} />
        <Ground color={colors.ground} />
        <Sparkles count={40} scale={[8, 4, 6]} size={3} speed={0.4} color="#fde047" />
        {interactive && <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={1} maxPolarAngle={1.7} />}
      </Canvas>
    </div>
  )
}
