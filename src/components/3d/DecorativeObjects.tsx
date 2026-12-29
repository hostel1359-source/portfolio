'use client';

import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Outlines } from '@react-three/drei';
import { CORRIDOR_LENGTH, SKILLS_Z } from '@/lib/corridor-layout';

function PaperAirplane({ position, color = '#d9c9a3' }: { position: [number, number, number]; color?: string }) {
  const groupRef = useRef<THREE.Group>(null);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide }), [color]);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 2 + position[0]) * 0.1;
      groupRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 3) * 0.1;
    }
  });

  return (
    <group ref={groupRef} position={position} rotation={[0, Math.PI / 4, 0]}>
      <mesh material={material} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.2, 0.6, 3]} />
        <Outlines thickness={0.02} color="#2a251f" />
      </mesh>
    </group>
  );
}

function PottedPlant({ position, potColor = '#2a251f' }: { position: [number, number, number]; potColor?: string }) {
  const potMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: potColor }), [potColor]);
  const plantMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#d9c9a3' }), []);

  return (
    <group position={position}>
      <mesh position={[0, 0.2, 0]} material={potMaterial}>
        <cylinderGeometry args={[0.2, 0.15, 0.4]} />
        <Outlines thickness={0.02} color="#2a251f" />
      </mesh>
      <mesh position={[0, 0.6, 0]} material={plantMaterial}>
        <coneGeometry args={[0.3, 0.6, 4]} />
        <Outlines thickness={0.02} color="#2a251f" />
      </mesh>
    </group>
  );
}

export default function DecorativeObjects() {
  const lightCount = Math.floor((CORRIDOR_LENGTH - 15) / 15);
  const cordMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2a251f' }), []);
  const shadeMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#e3cf9e', emissive: '#fff9e0', emissiveIntensity: 0.35 }),
    []
  );

  return (
    <group>
      <PaperAirplane position={[2, 3, -5]} color="#d9c9a3" />
      <PaperAirplane position={[-2, 3.5, -25]} color="#e3cf9e" />

      <PottedPlant position={[-3.5, 0, -10]} potColor="#2a251f" />
      <PottedPlant position={[3.5, 0, -30]} potColor="#b4472c" />
      <PottedPlant position={[-3.5, 0, SKILLS_Z + 5]} potColor="#2a251f" />

      {/* Hanging lights along ceiling */}
      {Array.from({ length: lightCount }).map((_, i) => (
        <group key={`light-${i}`} position={[0, 5, -i * 15 - 5]}>
          <mesh material={cordMaterial} position={[0, -0.2, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.4]} />
          </mesh>
          <mesh material={shadeMaterial} position={[0, -0.4, 0]}>
            <coneGeometry args={[0.3, 0.4, 8]} />
            <Outlines thickness={0.02} color="#2a251f" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
