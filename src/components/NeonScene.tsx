import { Suspense, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { Environment, Float, Grid, Stars, Trail } from '@react-three/drei'
import type { GestureState, ObjectState } from '../hooks/useHoloControls'
import { AdditiveBlending } from 'three'
import type { Mesh, Points } from 'three'

interface NeonSceneProps {
  objectState: ObjectState
  gestureState: GestureState
}

const energyColorForGesture = (gesture: GestureState) => {
  if (gesture.scaling) return '#ff6bff'
  if (gesture.rotating) return '#00f5ff'
  if (gesture.grabbing) return '#ffe066'
  return '#3ff0ff'
}

const ParticleField = ({ intensity }: { intensity: number }) => {
  const count = 140
  const positions = useMemo(() => {
    const data = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      data[i * 3] = (Math.random() - 0.5) * 2.2
      data[i * 3 + 1] = (Math.random() - 0.5) * 2
      data[i * 3 + 2] = (Math.random() - 0.5) * 2.2
    }
    return data
  }, [count])

  const pointsRef = useRef<Points>(null)

  useFrame((_, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.08
      pointsRef.current.rotation.x += delta * 0.02
    }
  })

  return (
    <points ref={pointsRef} scale={1.1}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#8cf6ff"
        size={0.05 + intensity * 0.05}
        sizeAttenuation
        transparent
        opacity={0.8}
        depthWrite={false}
      />
    </points>
  )
}

const HoloObject = ({
  position,
  rotation,
  scale,
  gestureState,
}: ObjectState & { gestureState: GestureState }) => {
  const coreRef = useRef<Mesh>(null)
  const ringRef = useRef<Mesh>(null)
  const glowPulse = useMemo(
    () => 1.1 + gestureState.pinchStrength * 1.6 + (gestureState.grabbing ? 0.8 : 0),
    [gestureState.pinchStrength, gestureState.grabbing],
  )
  const energyColor = energyColorForGesture(gestureState)

  useFrame((_, delta) => {
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.45
      coreRef.current.rotation.x += delta * 0.1
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.5
    }
  })

  return (
    <Float speed={2} rotationIntensity={0.2} floatIntensity={1.2}>
      <group position={position} rotation={rotation} scale={scale}>
        <mesh ref={coreRef}>
          <icosahedronGeometry args={[0.6, 2]} />
          <meshStandardMaterial
            color={energyColor}
            emissive={energyColor}
            emissiveIntensity={glowPulse}
            metalness={0.2}
            roughness={0.2}
          />
        </mesh>

        <mesh scale={1.05 + gestureState.pinchStrength * 0.3}>
          <sphereGeometry args={[0.85, 48, 48]} />
          <meshBasicMaterial
            color={energyColor}
            transparent
            opacity={0.18}
            blending={AdditiveBlending}
          />
        </mesh>

        <ParticleField intensity={gestureState.pinchStrength} />

        <Trail
          width={0.18}
          length={6}
          decay={0.8}
          color={energyColor}
          attenuation={(t) => t}
        >
          <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.4, 0]}>
            <ringGeometry args={[0.8, 1.05, 90]} />
            <meshBasicMaterial color="#ff00e4" transparent opacity={0.45} />
          </mesh>
        </Trail>

        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.4, 0]}>
          <ringGeometry args={[0.2, 0.22, 64]} />
          <meshBasicMaterial color="#00f0ff" transparent opacity={0.8} />
        </mesh>

        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.8, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.4, 32]} />
          <meshBasicMaterial color="#1cc8ff" transparent opacity={0.7} />
        </mesh>
      </group>
    </Float>
  )
}

const NeonGrid = () => (
  <Grid
    position={[0, -1.4, 0]}
    args={[20, 20]}
    cellSize={0.6}
    cellThickness={0.6}
    cellColor="#0fe4ff"
    sectionSize={3}
    sectionThickness={1.5}
    sectionColor="#ff00d4"
    fadeDistance={25}
    fadeStrength={1}
    infiniteGrid
  />
)

const NeonScene = ({ objectState, gestureState }: NeonSceneProps) => {
  const { position, rotation, scale } = objectState

  return (
    <Canvas
      camera={{ position: [0, 1.6, 3.8], fov: 50 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#04050f']} />
      <fog attach="fog" args={['#04050f', 6, 14]} />
      <ambientLight intensity={0.3} />
      <pointLight position={[0, 2.5, 2]} intensity={1.2} color="#2ae0ff" />
      <spotLight
        position={[3, 6, 2]}
        angle={0.5}
        penumbra={0.8}
        intensity={1.4}
        color="#ff2de1"
        castShadow
      />

      <Suspense fallback={null}>
        <NeonGrid />
        <Stars depth={40} count={6000} factor={4} fade />
        <Environment preset="night" />
        <HoloObject position={position} rotation={rotation} scale={scale} gestureState={gestureState} />
        <EffectComposer>
          <Bloom intensity={1.5} luminanceThreshold={0.2} luminanceSmoothing={0.6} />
          <Vignette eskil={false} offset={0.15} darkness={1.1} />
        </EffectComposer>
      </Suspense>
    </Canvas>
  )
}

export default NeonScene

