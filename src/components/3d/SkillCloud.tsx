'use client';

import React, { useRef, useMemo, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { makeTextTexture, cssFont, roundRect } from '@/lib/canvas-text';

interface Skill {
  name: string;
  category: string;
  color: string;
}

const SKILLS: Skill[] = [
  // Languages � Vamsi risograph & ink palette
  { name: 'TypeScript', category: 'language', color: '#2a251f' },
  { name: 'Python', category: 'language', color: '#e3cf9e' },
  { name: 'Go', category: 'language', color: '#d9c9a3' },
  { name: 'Rust', category: 'language', color: '#b4472c' },
  { name: 'JavaScript', category: 'language', color: '#e3cf9e' },
  { name: 'Batch / PS', category: 'language', color: '#2a251f' },
  // Frontend & Desktop
  { name: 'React 19', category: 'frontend', color: '#d9c9a3' },
  { name: 'Next.js', category: 'frontend', color: '#efe7d6' },
  { name: 'Three.js', category: 'frontend', color: '#2a251f' },
  { name: 'Tailwind CSS', category: 'frontend', color: '#d9c9a3' },
  { name: 'Electron', category: 'frontend', color: '#d9c9a3' },
  // Backend & Infra
  { name: 'Fastify', category: 'backend', color: '#d9c9a3' },
  { name: 'Tokio / Axum', category: 'backend', color: '#b4472c' },
  { name: 'PostgreSQL', category: 'backend', color: '#2a251f' },
  { name: 'Redis Streams', category: 'backend', color: '#b4472c' },
  { name: 'Docker', category: 'devops', color: '#2a251f' },
  { name: 'WebSockets', category: 'backend', color: '#b4472c' },
  // AI, Agents & Web3
  { name: 'MCP v2', category: 'ai', color: '#b4472c' },
  { name: 'AI Agents', category: 'ai', color: '#d9c9a3' },
  { name: 'Tor / SOCKS5', category: 'systems', color: '#2a251f' },
  { name: 'Solana', category: 'web3', color: '#e3cf9e' },
  { name: 'Prometheus', category: 'devops', color: '#b4472c' },
];

interface SkillCloudProps {
  position: [number, number, number];
}

const _vec3 = new THREE.Vector3();

const PLAQUE_W = 1.28;
const PLAQUE_H = 0.42;

/** One small texture per skill: paper plaque, ink border, colour tab, label. */
function plaqueTexture(skill: Skill): THREE.CanvasTexture | null {
  return makeTextTexture(384, 126, (ctx, w, h) => {
    ctx.fillStyle = '#2a251f';
    roundRect(ctx, 0, 0, w, h, 14);
    ctx.fill();
    ctx.fillStyle = '#efe7d6';
    roundRect(ctx, 5, 5, w - 10, h - 10, 10);
    ctx.fill();
    ctx.fillStyle = skill.color === '#efe7d6' ? '#2a251f' : skill.color;
    ctx.fillRect(5, 5, 22, h - 10);
    ctx.fillStyle = '#2a251f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 40;
    const family = cssFont('--font-jetbrains-mono', 'monospace');
    ctx.font = `700 ${size}px ${family}`;
    while (ctx.measureText(skill.name).width > w - 70 && size > 20) {
      size -= 2;
      ctx.font = `700 ${size}px ${family}`;
    }
    ctx.fillText(skill.name, w / 2 + 12, h / 2 + 2);
  });
}

export default function SkillCloud({ position }: SkillCloudProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [inRange, setInRange] = useState(false);
  const inRangeRef = useRef(false);

  const skillData = useMemo(() => {
    return SKILLS.map((_, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = i % 3;
      const row = Math.floor(i / 2);
      const baseX = side * (1.65 + lane * 0.62);
      const baseY = ((row % 4) - 1.5) * 0.68 + 0.35;
      const baseZ = (row - 5) * 0.85;
      return {
        baseX,
        baseY,
        baseZ,
        speed: ((i * 7) % 10) * 0.03 + 0.25,
        offset: (i * 1.1) % (Math.PI * 2),
      };
    });
  }, []);

  // Textures/materials are created lazily the first time the cloud comes into range
  const materials = useMemo(() => {
    if (!inRange) return null;
    return SKILLS.map(
      (skill) =>
        new THREE.MeshBasicMaterial({
          map: plaqueTexture(skill) ?? undefined,
          transparent: true,
          toneMapped: false,
        })
    );
  }, [inRange]);

  useEffect(() => {
    return () => {
      materials?.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
    };
  }, [materials]);

  const plane = useMemo(() => new THREE.PlaneGeometry(PLAQUE_W, PLAQUE_H), []);
  useEffect(() => () => plane.dispose(), [plane]);

  useFrame((state) => {
    const dist = Math.abs(state.camera.position.z - position[2]);
    const near = inRangeRef.current ? dist < 21 : dist < 18;
    if (near !== inRangeRef.current) {
      inRangeRef.current = near;
      setInRange(near);
    }

    if (!near || !groupRef.current) return;

    const spread = dist < 24 ? 1.2 : 0.75;
    const t = state.clock.elapsedTime;

    groupRef.current.children.forEach((child, i) => {
      if (i >= skillData.length) return;
      const data = skillData[i];

      const x = data.baseX * spread + Math.sin(t * data.speed + data.offset) * 0.16;
      const y = data.baseY * spread + Math.cos(t * data.speed * 0.8 + data.offset) * 0.16;
      const z = data.baseZ * spread + Math.sin(t * data.speed * 1.2 + data.offset) * 0.16;

      _vec3.set(x, y, z);
      child.position.lerp(_vec3, 0.08);
      child.rotation.y = Math.sin(t * 0.2 + data.offset) * 0.08;
    });
  });

  return (
    <group position={position} ref={groupRef} visible={inRange}>
      {inRange &&
        materials &&
        SKILLS.map((skill, i) => <mesh key={skill.name} geometry={plane} material={materials[i]} />)}
    </group>
  );
}
