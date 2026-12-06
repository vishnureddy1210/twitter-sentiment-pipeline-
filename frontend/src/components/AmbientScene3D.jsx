import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Sparkles } from '@react-three/drei'
import * as THREE from 'three'

function SentimentOrb({ accentColor }) {
  const groupRef = useRef(null)
  const coreMatRef = useRef(null)
  const ringMatRef = useRef(null)
  const targetColor = useMemo(() => new THREE.Color(accentColor), [accentColor])

  useFrame((state, delta) => {
    if (!groupRef.current) return

    const targetX = state.pointer.y * 0.28
    const targetY = state.pointer.x * 0.42
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetX, 0.05)
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetY + state.clock.elapsedTime * 0.12, 0.05)

    if (coreMatRef.current) {
      coreMatRef.current.color.lerp(targetColor, Math.min(1, delta * 3))
    }
    if (ringMatRef.current) {
      ringMatRef.current.color.lerp(targetColor, Math.min(1, delta * 3))
    }
  })

  return (
    <group ref={groupRef} position={[0, 0.65, -1]}>
      <Float speed={1.8} rotationIntensity={0.45} floatIntensity={0.7}>
        <mesh>
          <icosahedronGeometry args={[1.45, 1]} />
          <meshStandardMaterial
            ref={coreMatRef}
            color={accentColor}
            wireframe
            transparent
            opacity={0.22}
          />
        </mesh>

        <mesh rotation={[Math.PI / 3, 0.4, 0]}>
          <torusGeometry args={[2.05, 0.018, 16, 96]} />
          <meshStandardMaterial
            ref={ringMatRef}
            color={accentColor}
            transparent
            opacity={0.28}
          />
        </mesh>

        <mesh rotation={[-Math.PI / 4, -0.5, 0.3]}>
          <torusGeometry args={[2.45, 0.012, 16, 96]} />
          <meshStandardMaterial
            color="#8ea0ff"
            transparent
            opacity={0.18}
          />
        </mesh>
      </Float>

      <Sparkles
        count={42}
        scale={[10, 6, 4]}
        size={2.2}
        speed={0.35}
        opacity={0.45}
        color={accentColor}
      />
    </group>
  )
}

export default function AmbientScene3D({ accentColor = '#6574d7' }) {
  return (
    <div className="ambient-3d" aria-hidden="true">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 6], fov: 45 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
        style={{ pointerEvents: 'none' }}
      >
        <ambientLight intensity={0.9} />
        <directionalLight position={[4, 6, 5]} intensity={1.1} />
        <SentimentOrb accentColor={accentColor} />
      </Canvas>
    </div>
  )
}
