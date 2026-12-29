'use client';

import React, { useRef, useMemo, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Outlines } from '@react-three/drei';
import { CORRIDOR_END_Z } from '@/lib/corridor-layout';

/* ─── Toy Supercar (streamlined draw calls) ─── */
function ToySupercar({
  color,
  accentColor,
  scale = 1,
}: {
  color: string;
  accentColor: string;
  scale?: number;
}) {
  const bodyMat = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.45 }), [color]);
  const glassMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#88ccff', roughness: 0.15, metalness: 0.7, transparent: true, opacity: 0.65 }), []);
  const wheelMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2a251f', roughness: 0.9 }), []);
  const accentMat = useMemo(() => new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.4, metalness: 0.4 }), [accentColor]);

  return (
    <group scale={[scale, scale, scale]}>
      {/* Main body */}
      <mesh position={[0, 0.08, 0]} material={bodyMat}>
        <boxGeometry args={[0.22, 0.07, 0.55]} />
        <Outlines thickness={0.012} color="#2a251f" />
      </mesh>

      {/* Cabin / windshield */}
      <mesh position={[0, 0.14, 0.02]} material={glassMat}>
        <boxGeometry args={[0.18, 0.06, 0.2]} />
      </mesh>

      {/* Rear spoiler */}
      <mesh position={[0, 0.155, 0.24]} material={accentMat}>
        <boxGeometry args={[0.24, 0.02, 0.04]} />
      </mesh>

      {/* Wheels — 4 corners */}
      {[
        [-0.12, 0.03, -0.17],
        [0.12, 0.03, -0.17],
        [-0.12, 0.03, 0.17],
        [0.12, 0.03, 0.17],
      ].map((pos, i) => (
        <mesh
          key={i}
          position={pos as [number, number, number]}
          rotation={[0, 0, Math.PI / 2]}
          material={wheelMat}
        >
          <cylinderGeometry args={[0.035, 0.035, 0.025, 10]} />
        </mesh>
      ))}
    </group>
  );
}

/* ─── Track marks on the floor (single instanced draw call) ─── */
function TrackMarks() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const trackMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#2a251f', transparent: true, opacity: 0.22, side: THREE.DoubleSide }),
    []
  );

  const zPositions = useMemo(() => {
    const arr: number[] = [];
    for (let z = 0; z > CORRIDOR_END_Z; z -= 4) {
      arr.push(z);
    }
    return arr;
  }, []);

  const totalInstances = zPositions.length * 2;

  useLayoutEffect(() => {
    const inst = meshRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (const z of zPositions) {
      dummy.position.set(-1.2, 0.005, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(idx++, dummy.matrix);

      dummy.position.set(1.2, 0.005, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(idx++, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }, [zPositions]);

  return (
    <instancedMesh ref={meshRef} args={[undefined, trackMat, totalInstances]}>
      <planeGeometry args={[0.08, 2.0]} />
    </instancedMesh>
  );
}

interface VehicleConfig {
  color: string;
  accentColor: string;
  lane: number;
  speed: number;
  startZ: number;
  scale: number;
  direction: 1 | -1;
}

function AnimatedVehicle({ config }: { config: VehicleConfig }) {
  const ref = useRef<THREE.Group>(null);
  const zRef = useRef(config.startZ);

  const corridorStart = 8;
  const corridorEnd = CORRIDOR_END_Z + 2;

  useFrame((_, delta) => {
    if (!ref.current) return;

    const dt = Math.min(delta, 0.05);
    zRef.current -= config.speed * dt * config.direction;

    if (config.direction === 1 && zRef.current < corridorEnd) {
      zRef.current = corridorStart;
    } else if (config.direction === -1 && zRef.current > corridorStart) {
      zRef.current = corridorEnd;
    }

    ref.current.position.set(
      config.lane + Math.sin(zRef.current * 2) * 0.02,
      0,
      zRef.current
    );
    ref.current.rotation.y = config.direction === 1 ? 0 : Math.PI;
  });

  return (
    <group ref={ref}>
      <ToySupercar color={config.color} accentColor={config.accentColor} scale={config.scale} />
    </group>
  );
}

export default function ToyVehicles() {
  const vehicles: VehicleConfig[] = useMemo(
    () => [
      { color: '#b4472c', accentColor: '#e3cf9e', lane: -1.4, speed: 4.0, startZ: -8, scale: 1.0, direction: 1 },
      { color: '#2a251f', accentColor: '#d9c9a3', lane: -1.1, speed: 3.4, startZ: -65, scale: 0.88, direction: 1 },
      { color: '#d9c9a3', accentColor: '#2a251f', lane: -1.6, speed: 4.8, startZ: -125, scale: 0.92, direction: 1 },
      { color: '#e3cf9e', accentColor: '#b4472c', lane: 1.4, speed: 3.6, startZ: -35, scale: 0.9, direction: -1 },
      { color: '#2a251f', accentColor: '#e3cf9e', lane: 1.1, speed: 4.5, startZ: -95, scale: 1.0, direction: -1 },
      { color: '#b4472c', accentColor: '#2a251f', lane: 1.6, speed: 3.9, startZ: -145, scale: 0.85, direction: -1 },
    ],
    []
  );

  return (
    <group>
      <TrackMarks />
      {vehicles.map((v, i) => (
        <AnimatedVehicle key={i} config={v} />
      ))}
    </group>
  );
}
