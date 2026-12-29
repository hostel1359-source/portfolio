'use client';

import React from 'react';
import { useTexture } from '@react-three/drei';
import { Outlines } from '@react-three/drei';
import * as THREE from 'three';

const SHARED_PAINTING_FRAME_MAT = new THREE.MeshStandardMaterial({ color: '#3d2e22', roughness: 0.5 });

interface PaintingFrameProps {
  position: [number, number, number];
  rotation: [number, number, number];
  width: number;
  height: number;
  imagePath: string;
  label: string;
}

export default function PaintingFrame({ position, rotation, width, height, imagePath }: PaintingFrameProps) {
  const texture = useTexture(imagePath);
  const frameMat = SHARED_PAINTING_FRAME_MAT;

  return (
    <group position={position} rotation={rotation}>
      {/* Frame */}
      <mesh position={[0, 0, -0.03]} material={frameMat}>
        <boxGeometry args={[width + 0.2, height + 0.2, 0.06]} />
        <Outlines thickness={0.02} color="#2a251f" />
      </mesh>

      {/* Canvas/painting */}
      <mesh position={[0, 0, 0.01]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial map={texture} />
      </mesh>
    </group>
  );
}
