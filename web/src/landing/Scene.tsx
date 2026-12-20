import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Float, RoundedBox, Sparkles } from '@react-three/drei'
import * as THREE from 'three'

/** A small, procedurally generated housing society: towers, lit windows, a clubhouse and trees. */

type Tower = { x: number; z: number; w: number; d: number; floors: number }

const TOWERS: Tower[] = [
  { x: -3.2, z: -1.2, w: 1.5, d: 1.5, floors: 14 },
  { x: -1.1, z: -2.6, w: 1.4, d: 1.4, floors: 18 },
  { x: 1.2, z: -2.4, w: 1.5, d: 1.5, floors: 16 },
  { x: 3.3, z: -1.0, w: 1.4, d: 1.4, floors: 12 },
  { x: -2.4, z: 1.6, w: 1.3, d: 1.3, floors: 9 },
  { x: 2.6, z: 1.8, w: 1.3, d: 1.3, floors: 10 },
]
const FLOOR_H = 0.26

function rand(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280
  return x - Math.floor(x)
}

function Windows() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const { positions, normals } = useMemo(() => {
    const positions: THREE.Vector3[] = []
    const normals: THREE.Euler[] = []
    TOWERS.forEach((t) => {
      const cols = 3
      for (let f = 1; f < t.floors; f++) {
        const y = f * FLOOR_H + 0.05
        for (let c = 0; c < cols; c++) {
          const off = ((c + 0.5) / cols - 0.5) * (t.w * 0.8)
          // four faces
          positions.push(new THREE.Vector3(t.x + off, y, t.z + t.d / 2 + 0.004)); normals.push(new THREE.Euler(0, 0, 0))
          positions.push(new THREE.Vector3(t.x + off, y, t.z - t.d / 2 - 0.004)); normals.push(new THREE.Euler(0, Math.PI, 0))
          positions.push(new THREE.Vector3(t.x + t.w / 2 + 0.004, y, t.z + off)); normals.push(new THREE.Euler(0, Math.PI / 2, 0))
          positions.push(new THREE.Vector3(t.x - t.w / 2 - 0.004, y, t.z + off)); normals.push(new THREE.Euler(0, -Math.PI / 2, 0))
        }
      }
    })
    return { positions, normals }
  }, [])

  const lit = useRef<number[]>([])
  const warm = useMemo(() => new THREE.Color('#ffd8a0'), [])
  const green = useMemo(() => new THREE.Color('#34d399'), [])
  const off = useMemo(() => new THREE.Color('#141a20'), [])

  useEffect(() => {
    const m = ref.current!
    const o = new THREE.Object3D()
    positions.forEach((p, i) => {
      o.position.copy(p)
      o.rotation.copy(normals[i])
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      lit.current[i] = rand(i) > 0.45 ? 1 : 0
      m.setColorAt(i, lit.current[i] ? (rand(i * 3) > 0.85 ? green : warm) : off)
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [positions, normals, warm, green, off])

  // windows switch on and off slowly, like a living building
  const acc = useRef(0)
  useFrame((_, dt) => {
    acc.current += dt
    if (acc.current < 0.12) return
    acc.current = 0
    const m = ref.current
    if (!m) return
    for (let k = 0; k < 3; k++) {
      const i = Math.floor(Math.random() * positions.length)
      lit.current[i] = lit.current[i] ? 0 : 1
      m.setColorAt(i, lit.current[i] ? (Math.random() > 0.85 ? green : warm) : off)
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, positions.length]}>
      <planeGeometry args={[0.24, 0.13]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

function Towers() {
  return (
    <group>
      {TOWERS.map((t, i) => {
        const h = t.floors * FLOOR_H
        return (
          <group key={i} position={[t.x, 0, t.z]}>
            <RoundedBox args={[t.w, h, t.d]} radius={0.04} smoothness={2} position={[0, h / 2, 0]} castShadow receiveShadow>
              <meshStandardMaterial color="#1a2027" roughness={0.55} metalness={0.25} />
            </RoundedBox>
            {/* roof edge glow */}
            <lineSegments position={[0, h + 0.01, 0]}>
              <edgesGeometry args={[new THREE.BoxGeometry(t.w * 1.01, 0.02, t.d * 1.01)]} />
              <lineBasicMaterial color="#34d399" toneMapped={false} />
            </lineSegments>
            {/* water tank */}
            <mesh position={[t.w * 0.2, h + 0.18, -t.d * 0.2]} castShadow>
              <cylinderGeometry args={[0.16, 0.16, 0.28, 16]} />
              <meshStandardMaterial color="#2a323c" roughness={0.6} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function Trees() {
  const trees = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2
        const r = 4.9 + rand(i) * 0.6
        return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.5 + rand(i * 7) * 0.4 }
      }),
    [],
  )
  return (
    <group>
      {trees.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]} scale={t.s}>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.05, 0.07, 0.6, 6]} />
            <meshStandardMaterial color="#3b2f25" />
          </mesh>
          <mesh position={[0, 0.85, 0]} castShadow>
            <icosahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#0f5132" roughness={0.9} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Plaza() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[6, 64]} />
        <meshStandardMaterial color="#0d1115" roughness={0.95} />
      </mesh>
      {/* glowing ring road */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, 0]}>
        <ringGeometry args={[4.25, 4.32, 128]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.55} toneMapped={false} />
      </mesh>
      {/* central garden + pool */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 0]}>
        <circleGeometry args={[1.0, 48]} />
        <meshStandardMaterial color="#0c3b2a" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0.05]}>
        <planeGeometry args={[0.9, 0.5]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.6} roughness={0.1} metalness={0.2} />
      </mesh>
      {/* clubhouse */}
      <RoundedBox args={[1.2, 0.35, 0.7]} radius={0.05} position={[0, 0.18, 2.6]} castShadow>
        <meshStandardMaterial color="#202830" roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 0.2, 2.96]}>
        <planeGeometry args={[0.9, 0.12]} />
        <meshBasicMaterial color="#ffd8a0" toneMapped={false} />
      </mesh>
      {/* gate */}
      {[-0.45, 0.45].map((x) => (
        <mesh key={x} position={[x, 0.25, 4.3]}>
          <boxGeometry args={[0.08, 0.5, 0.08]} />
          <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={1.2} />
        </mesh>
      ))}
      <gridHelper args={[30, 60, '#11221c', '#0b1411']} position={[0, -0.01, 0]} />
    </group>
  )
}

function Rig() {
  const { camera, pointer, size } = useThree()
  const scroll = useRef(0)
  useEffect(() => {
    const on = () => (scroll.current = Math.min(window.scrollY / window.innerHeight, 1.2))
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const target = useMemo(() => new THREE.Vector3(0, 3.4, 0), [])
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime * 0.06 + pointer.x * 0.25
    const narrow = size.width < size.height ? 1.45 : 1
    const radius = (15 - scroll.current * 4) * narrow
    const height = 6.5 + pointer.y * 0.8 - scroll.current * 2
    const want = new THREE.Vector3(Math.sin(t) * radius, height, Math.cos(t) * radius)
    camera.position.lerp(want, 1 - Math.pow(0.001, dt))
    camera.lookAt(target)
  })
  return null
}

export default function Scene() {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [0, 6.5, 15], fov: 38 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        scene.fog = new THREE.Fog('#07090c', 14, 30)
      }}
    >
      <color attach="background" args={['#07090c']} />
      <ambientLight intensity={0.35} />
      <hemisphereLight args={['#5eead4', '#07090c', 0.35]} />
      <directionalLight position={[6, 10, 4]} intensity={1.1} castShadow shadow-mapSize={[1024, 1024]} color="#e6fff5" />
      <pointLight position={[0, 1.2, 0]} intensity={6} distance={6} color="#10b981" />
      <Float speed={1.2} rotationIntensity={0.05} floatIntensity={0.25}>
        <group position={[0, -0.4, 0]}>
          <Plaza />
          <Towers />
          <Windows />
          <Trees />
        </group>
      </Float>
      <Sparkles count={70} scale={[14, 6, 14]} position={[0, 3, 0]} size={2.2} speed={0.25} color="#6ee7b7" opacity={0.6} />
      <Rig />
    </Canvas>
  )
}
