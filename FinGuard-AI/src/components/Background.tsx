import { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Points, PointMaterial, Sphere } from '@react-three/drei';
import * as THREE from 'three';

function ParticleField() {
  const ref = useRef<THREE.Points>(null!);
  
  const sphere = useMemo(() => {
    const positions = new Float32Array(5000 * 3);
    for (let i = 0; i < 5000; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 10;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    return positions;
  }, []);

  useFrame((state, delta) => {
    ref.current.rotation.x -= delta / 10;
    ref.current.rotation.y -= delta / 15;
  });

  return (
    <group rotation={[0, 0, Math.PI / 4]}>
      <Points ref={ref} positions={sphere} stride={3} frustumCulled={false}>
        <PointMaterial
          transparent
          color="#00f2ff"
          size={0.015}
          sizeAttenuation={true}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </Points>
    </group>
  );
}

function FloatingSpheres() {
  return (
    <>
      <Sphere args={[1, 32, 32]} position={[-4, 2, -5]}>
        <meshStandardMaterial color="#bc13fe" emissive="#bc13fe" emissiveIntensity={0.5} transparent opacity={0.2} />
      </Sphere>
      <Sphere args={[0.5, 32, 32]} position={[4, -2, -3]}>
        <meshStandardMaterial color="#00f2ff" emissive="#00f2ff" emissiveIntensity={0.5} transparent opacity={0.2} />
      </Sphere>
    </>
  );
}

export default function Background() {
  return (
    <div className="fixed inset-0 -z-10 bg-navy-950">
      <Canvas camera={{ position: [0, 0, 1] }}>
        <ambientLight intensity={0.5} />
        <pointLight position={[10, 10, 10]} />
        <ParticleField />
        <FloatingSpheres />
      </Canvas>
      <div className="absolute inset-0 bg-linear-to-b from-transparent via-navy-950/50 to-navy-950" />
    </div>
  );
}
