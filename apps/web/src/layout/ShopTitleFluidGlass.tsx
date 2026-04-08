import * as THREE from 'three'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber'
import { MeshTransmissionMaterial, Text, useFBO } from '@react-three/drei'
import { easing } from 'maath'
import { throttle } from '../utils/throttle'

type ShopTitleFluidGlassProps = {
  title?: string
}

type PointerPosition = {
  x: number
  y: number
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export default function ShopTitleFluidGlass({ title = 'Vaagay Naturals' }: ShopTitleFluidGlassProps) {
  const wrapperRef = useRef<HTMLSpanElement>(null)
  const [hovered, setHovered] = useState(false)
  const [pointer, setPointer] = useState<PointerPosition>({ x: 0, y: 0 })

  const updatePointer = (clientX: number, clientY: number) => {
    const rect = wrapperRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return

    const nextX = ((clientX - rect.left) / rect.width) * 2 - 1
    const nextY = -(((clientY - rect.top) / rect.height) * 2 - 1)
    setPointer({
      x: clamp(nextX, -1, 1),
      y: clamp(nextY, -1, 1),
    })
  }

  return (
    <span
      ref={wrapperRef}
      onPointerEnter={(event) => {
        setHovered(true)
        updatePointer(event.clientX, event.clientY)
      }}
      onPointerMove={(event) => updatePointer(event.clientX, event.clientY)}
      onPointerLeave={() => {
        setHovered(false)
        setPointer({ x: 0, y: 0 })
      }}
      style={{
        position: 'relative',
        display: 'inline-block',
        width: 'clamp(160px, 21vw, 230px)',
        height: 'clamp(36px, 4vw, 52px)',
      }}
      aria-hidden="true"
    >
      <Canvas
        camera={{ position: [0, 0, 20], fov: 15 }}
        gl={{ alpha: true }}
        dpr={[1, 2]}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        <LensTitle title={title} hovered={hovered} pointer={pointer} />
      </Canvas>
    </span>
  )
}

const LensTitle = memo(function LensTitle({
  title,
  hovered,
  pointer,
}: {
  title: string
  hovered: boolean
  pointer: PointerPosition
}) {
  const lensRef = useRef<THREE.Mesh>(null)
  const buffer = useFBO()
  const { viewport } = useThree()
  const [scene] = useState(() => new THREE.Scene())
  const geometry = useMemo(() => new THREE.CylinderGeometry(1.35, 1.35, 0.4, 64), [])

  useEffect(() => {
    return () => geometry.dispose()
  }, [geometry])

  useFrame((state, delta) => {
    if (!lensRef.current) return
    const { gl, camera, clock } = state
    const v = state.viewport.getCurrentViewport(camera, [0, 0, 15])
    const targetX = (pointer.x * v.width) / 2
    const targetY = (pointer.y * v.height) / 2
    const targetScale = hovered ? 0.12 : 0.0001

    easing.damp3(lensRef.current.position, [targetX, targetY, 15], hovered ? 0.18 : 0.28, delta)
    easing.damp3(lensRef.current.scale, [targetScale, targetScale, targetScale], 0.2, delta)
    lensRef.current.rotation.z = hovered ? Math.sin(clock.elapsedTime * 2.2) * 0.035 : 0
    lensRef.current.visible = hovered || lensRef.current.scale.x > 0.002

    gl.setRenderTarget(buffer)
    gl.render(scene, camera)
    gl.setRenderTarget(null)
  })

  return (
    <>
      {createPortal(<Typography title={title} />, scene)}
      <mesh scale={[viewport.width, viewport.height, 1]}>
        <planeGeometry />
        <meshBasicMaterial map={buffer.texture} transparent />
      </mesh>
      <mesh ref={lensRef} scale={0.0001} rotation-x={Math.PI / 2} geometry={geometry}>
        <MeshTransmissionMaterial
          buffer={buffer.texture}
          transmission={1}
          roughness={0}
          ior={1.15}
          thickness={4.6}
          anisotropy={0.02}
          chromaticAberration={0.03}
        />
      </mesh>
    </>
  )
})

function Typography({ title }: { title: string }) {
  const getFontSize = () => {
    const w = window.innerWidth
    if (w <= 639) return 0.24
    if (w <= 1023) return 0.33
    return 0.4
  }

  const [fontSize, setFontSize] = useState(getFontSize())

  useEffect(() => {
    const onResize = throttle(() => setFontSize(getFontSize()), 120)
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      onResize.cancel()
    }
  }, [])

  return (
    <Text
      position={[0, 0, 12]}
      fontSize={fontSize}
      letterSpacing={-0.03}
      outlineWidth={0}
      outlineBlur="20%"
      outlineColor="#000"
      outlineOpacity={0.35}
      color="#0d5a3e"
      anchorX="center"
      anchorY="middle"
    >
      {title}
    </Text>
  )
}
