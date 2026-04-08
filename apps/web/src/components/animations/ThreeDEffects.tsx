import { useRef, useMemo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Environment, ContactShadows } from '@react-three/drei'
import * as THREE from 'three'

// 3D Floating Element for hero sections
const FloatingElement = ({ position, color, scale = 1 }: { position: [number, number, number], color: string, scale?: number }) => {
  const meshRef = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.5) * 0.1
      meshRef.current.rotation.y += 0.005
      meshRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime) * 0.1
    }
  })

  return (
    <Float
      speed={2}
      rotationIntensity={0.5}
      floatIntensity={0.5}
    >
      <mesh ref={meshRef} position={position} scale={scale}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color={color}
          roughness={0.2}
          metalness={0.8}
          envMapIntensity={1}
        />
      </mesh>
    </Float>
  )
}

// Animated oil drop
const OilDrop = ({ position }: { position: [number, number, number] }) => {
  const meshRef = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    if (meshRef.current) {
      const time = state.clock.elapsedTime
      meshRef.current.position.y = position[1] + Math.sin(time * 1.5) * 0.15
      meshRef.current.scale.setScalar(1 + Math.sin(time * 2) * 0.05)
    }
  })

  return (
    <mesh ref={meshRef} position={position}>
      <sphereGeometry args={[0.5, 32, 32]} />
      <meshPhysicalMaterial
        color="#FFD700"
        transmission={0.9}
        opacity={0.9}
        metalness={0.1}
        roughness={0.05}
        ior={1.47}
        thickness={0.5}
        clearcoat={1}
        clearcoatRoughness={0.1}
      />
    </mesh>
  )
}

// Organic leaf shape
const OrganicLeaf = ({ position, rotation }: { position: [number, number, number], rotation: [number, number, number] }) => {
  const meshRef = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.z = rotation[2] + Math.sin(state.clock.elapsedTime * 0.5) * 0.1
    }
  })

  return (
    <Float speed={1.5} rotationIntensity={0.3}>
      <mesh ref={meshRef} position={position} rotation={rotation}>
        <coneGeometry args={[0.8, 2, 3]} />
        <meshStandardMaterial
          color="#4CAF50"
          roughness={0.4}
          metalness={0.1}
        />
      </mesh>
    </Float>
  )
}

// Main scene for hero section
export const Hero3DScene = () => {
  return (
    <div className="absolute inset-0 -z-10">
      <Canvas
        camera={{ position: [0, 0, 8], fov: 45 }}
        style={{ background: 'transparent' }}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[10, 10, 5]} intensity={1} />
        <pointLight position={[-10, -10, -10]} color="#4CAF50" intensity={0.5} />

        <FloatingElement position={[-3, 1, 0]} color="#2E7D32" scale={0.8} />
        <FloatingElement position={[3, -1, -2]} color="#81C784" scale={0.6} />
        <OilDrop position={[2, 2, -1]} />
        <OilDrop position={[-2, -2, -1]} />
        <OrganicLeaf position={[-4, -1, -3]} rotation={[0, 0, Math.PI / 4]} />
        <OrganicLeaf position={[4, 1, -3]} rotation={[0, 0, -Math.PI / 6]} />

        <ContactShadows
          position={[0, -3.5, 0]}
          opacity={0.3}
          scale={20}
          blur={2}
          far={4.5}
        />

        <Environment preset="city" />
      </Canvas>
    </div>
  )
}

// Simpler 3D scene for cards
export const Card3DEffect = ({ children }: { children: React.ReactNode }) => {
  const containerRef = useRef<HTMLDivElement>(null)

  return (
    <div
      ref={containerRef}
      className="relative transform-gpu transition-transform duration-200 ease-out"
      style={{
        transformStyle: 'preserve-3d',
        perspective: '1000px',
      }}
      onMouseMove={(e) => {
        const rect = containerRef.current?.getBoundingClientRect()
        if (!rect) return
        const x = (e.clientX - rect.left) / rect.width - 0.5
        const y = (e.clientY - rect.top) / rect.height - 0.5
        containerRef.current!.style.transform = `
          perspective(1000px)
          rotateY(${x * 10}deg)
          rotateX(${-y * 10}deg)
          scale3d(1.02, 1.02, 1.02)
        `
      }}
      onMouseLeave={() => {
        if (containerRef.current) {
          containerRef.current.style.transform = 'perspective(1000px) rotateY(0deg) rotateX(0deg) scale3d(1, 1, 1)'
        }
      }}
    >
      {children}
    </div>
  )
}

// 3D Button with depth
export const Button3D = ({ children, onClick, className = '' }: { children: React.ReactNode, onClick?: () => void, className?: string }) => {
  return (
    <button
      onClick={onClick}
      className={`
        relative transform-gpu
        transition-all duration-150 ease-out
        active:scale-95 active:translate-y-1
        hover:-translate-y-0.5
        ${className}
      `}
      style={{
        transformStyle: 'preserve-3d',
        boxShadow: `
          0 4px 6px -1px rgba(0, 0, 0, 0.1),
          0 2px 4px -1px rgba(0, 0, 0, 0.06),
          inset 0 -2px 0 rgba(0, 0, 0, 0.1)
        `,
      }}
    >
      {children}
    </button>
  )
}

// Animated particles background
export const ParticleBackground = () => {
  const particles = useMemo(() => {
    return Array.from({ length: 20 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 4 + 2,
      duration: Math.random() * 10 + 10,
      delay: Math.random() * 5,
    }))
  }, [])

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((particle) => (
        <div
          key={particle.id}
          className="absolute rounded-full bg-primary-500/20 animate-float"
          style={{
            left: `${particle.x}%`,
            top: `${particle.y}%`,
            width: `${particle.size}px`,
            height: `${particle.size}px`,
            animation: `float ${particle.duration}s ease-in-out ${particle.delay}s infinite`,
          }}
        />
      ))}
    </div>
  )
}
