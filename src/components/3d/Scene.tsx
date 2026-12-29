'use client';

import React, { Suspense, useRef, useCallback, memo, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import CorridorEnvironment from './CorridorEnvironment';
import CameraRig from './CameraRig';
import SkillCloud from './SkillCloud';
import DeskSetup from './DeskSetup';
import StudioCharacter from './StudioCharacter';
import DoorFrame from './DoorFrame';
import DecorativeObjects from './DecorativeObjects';
import PaintingFrame from './PaintingFrame';
import AboutNotebook from './AboutNotebook';
import ProjectDoor from './ProjectDoor';
import ContactWall from './ContactWall';
import ToyVehicles from './ToyVehicles';
import FloatingQuote from './FloatingQuote';
import SketchPostProcessing from './SketchPostProcessing';
import {
  CONTACT_WALL_Z,
  DOOR_LAYOUT,
  DOOR_START_Z,
  GITHUB_DESK_Z,
  LETS_BUILD_DOOR_Z,
  NOTEBOOK_Z,
  PAINTING_BUST_Z,
  PAINTING_MONA_Z,
  SKILLS_Z,
  WELCOME_DOOR_Z,
} from '@/lib/corridor-layout';

interface SceneProps {
  scrollRef: React.MutableRefObject<number>;
  mouseRef: React.RefObject<{ x: number; y: number }>;
  performanceTier?: 'high' | 'medium' | 'low';
}

/**
 * Render-resolution budget. A 4K or high-DPI screen at devicePixelRatio 1.5
 * means 15-20 million pixels per frame through bloom + grain — that is what made
 * it crawl even on strong GPUs. We cap the total rendered pixels instead; the
 * grainy vintage post-processing hides the softer upscale completely.
 */
const PIXEL_BUDGET = { high: 2_300_000, medium: 1_600_000, low: 1_000_000 } as const;
const MIN_DPR = 0.5;

function budgetDpr(tier: 'high' | 'medium' | 'low'): number {
  if (typeof window === 'undefined') return 1;
  const px = window.innerWidth * window.innerHeight;
  const ideal = Math.sqrt(PIXEL_BUDGET[tier] / Math.max(1, px));
  return Math.max(MIN_DPR, Math.min(window.devicePixelRatio || 1, 1.25, ideal));
}

function SceneComponent({ scrollRef, mouseRef, performanceTier = 'high' }: SceneProps) {
  const lookAtOverrideRef = useRef<[number, number, number] | null>(null);
  const [maxDpr, setMaxDpr] = useState(1);
  const [dpr, setDpr] = useState(1);
  const factorRef = useRef(1);

  // Recompute the ceiling on resize; the PerformanceMonitor then scales inside it.
  useEffect(() => {
    const apply = () => {
      const ceiling = budgetDpr(performanceTier);
      setMaxDpr(ceiling);
      setDpr(Math.round((MIN_DPR + (ceiling - MIN_DPR) * factorRef.current) * 100) / 100);
    };
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [performanceTier]);

  // Door click is handled internally by ProjectDoor dispatching doorEnter event
  const handleDoorClick = useCallback(() => {}, []);

  return (
    <Canvas
      camera={{ position: [0, 1.6, 5], fov: 50, near: 0.1, far: 140 }}
      dpr={dpr}
      gl={{
        antialias: false,
        stencil: false,
        powerPreference: 'high-performance',
      }}
      style={{ pointerEvents: 'auto' }}
    >
      <PerformanceMonitor
        factor={1}
        flipflops={4}
        onChange={({ factor }) => {
          factorRef.current = factor;
          setDpr(Math.round((MIN_DPR + (maxDpr - MIN_DPR) * factor) * 100) / 100);
        }}
      />
      <Suspense fallback={null}>
        <CorridorEnvironment />
        <CameraRig scrollRef={scrollRef} mouseRef={mouseRef} lookAtOverride={lookAtOverrideRef} />

        {/* --- z=0: ENTRANCE statue, Welcome door a good walk behind it --- */}
        <StudioCharacter position={[0, 0, 0]} mouseRef={mouseRef} />
        <DoorFrame position={[0, 0, WELCOME_DOOR_Z]} label="Welcome" color="#2a251f" />

        {/* --- Notebook: visible closed through the door, opens as you walk up --- */}
        <AboutNotebook position={[0, 1.6, NOTEBOOK_Z]} scrollRef={scrollRef} />

        {/* Naruto art in the corridor — Itachi & Obito only */}
        <PaintingFrame position={[-3.85, 2, -20]} rotation={[0, Math.PI / 2, 0]} width={1.6} height={2.1} imagePath="/itachi.jpg" label="Itachi Uchiha" />
        <PaintingFrame position={[3.85, 2, -28]} rotation={[0, -Math.PI / 2, 0]} width={1.6} height={2.1} imagePath="/obito.jpg" label="Obito Uchiha" />

        {/* --- PROJECT DOORS along corridor walls --- */}
        {DOOR_LAYOUT.map(({ project, index, x, z, rotationY }) => (
          <ProjectDoor
            key={project.id}
            projectId={project.id}
            title={project.title}
            icon={project.icon}
            index={index}
            accentColor={project.accentColor}
            position={[x, 0, z]}
            rotation={[0, rotationY, 0]}
            onDoorClick={handleDoorClick}
          />
        ))}

        {/* === FLOATING QUOTES — alternate left/right, slide in on approach === */}
        <FloatingQuote text={'"First, solve the problem.\nThen, write the code."'} author="John Johnson" position={[0, 1.8, -25]} side="left" />
        <FloatingQuote text={"Any fool can write code\nthat a computer can understand.\nGood programmers write code\nthat humans can understand."} author="Martin Fowler" position={[0, 1.8, DOOR_START_Z - 8]} side="right" />
        <FloatingQuote text={'"Simplicity is the\nsoul of efficiency."'} author="Austin Freeman" position={[0, 1.8, DOOR_START_Z - 28]} side="left" />
        <FloatingQuote text={'"It\'s not a bug,\nit\'s an undocumented feature."'} position={[0, 1.8, DOOR_START_Z - 36]} side="left" />
        <FloatingQuote text={'"Talk is cheap.\nShow me the code."'} author="Linus Torvalds" position={[0, 1.8, GITHUB_DESK_Z + 12]} side="right" />
        <FloatingQuote text={'"Code never lies,\ncomments sometimes do."'} author="Ron Jeffries" position={[0, 1.8, LETS_BUILD_DOOR_Z + 9]} side="left" />

        {/* --- SKILLS CLOUD --- */}
        <SkillCloud position={[0, 1.5, SKILLS_Z]} />

        {/* --- GITHUB TERMINAL --- */}
        <group position={[0, 0, GITHUB_DESK_Z]}>
          <DeskSetup position={[0, 0, 0]} />
        </group>

        {/* Paintings between computer and Let's Build door */}
        <PaintingFrame position={[-3.85, 2, PAINTING_MONA_Z]} rotation={[0, Math.PI / 2, 0]} width={1.8} height={2.4} imagePath="/mona-lisa.jpg" label="Mona Lisa" />
        <PaintingFrame position={[3.85, 2, PAINTING_BUST_Z]} rotation={[0, -Math.PI / 2, 0]} width={1.8} height={2.4} imagePath="/greek-bust.jpg" label="Greek Philosopher" />

        {/* --- DOOR before CONTACT --- */}
        <DoorFrame position={[0, 0, LETS_BUILD_DOOR_Z]} label="Let's Build" color="#b4472c" />

        {/* --- CONTACT WALL --- */}
        <ContactWall position={[0, 0, CONTACT_WALL_Z]} />
        <DecorativeObjects />
        <ToyVehicles />

        <SketchPostProcessing tier={performanceTier} />
      </Suspense>
    </Canvas>
  );
}

const Scene = memo(SceneComponent);
export default Scene;
