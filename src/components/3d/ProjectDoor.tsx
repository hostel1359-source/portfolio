'use client';

import React, { useMemo, useRef, useCallback, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Outlines } from '@react-three/drei';
import * as THREE from 'three';
import ProjectRoom from './ProjectRoom';
import { useIdleMount } from '@/hooks/useIdleMount';
import { cssFont, makeTextTexture, roundRect } from '@/lib/canvas-text';

interface ProjectDoorProps {
  projectId: string;
  title: string;
  icon: string;
  index: number;
  accentColor: string;
  position: [number, number, number];
  rotation: [number, number, number];
  onDoorClick: (projectId: string) => void;
}

const SHARED_FRAME_MAT = new THREE.MeshStandardMaterial({ color: '#2a251f', roughness: 0.55 });
const SHARED_HANDLE_MAT = new THREE.MeshStandardMaterial({ color: '#e3cf9e', roughness: 0.3, metalness: 0.35 });
const SHARED_SIGN_MAT = new THREE.MeshStandardMaterial({ color: '#f6f0e3', roughness: 0.85 });

/** "01  AutoForge  ENTER →" painted on the enamel sign (replaces a CSS3D overlay). */
function signTexture(index: number, title: string) {
  return makeTextTexture(1024, 312, (ctx, w, h) => {
    ctx.fillStyle = '#f6f0e3';
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = 'middle';
    const cy = h / 2 + 4;

    // number pill
    const num = String(index + 1).padStart(2, '0');
    ctx.font = `400 44px ${cssFont('--font-silkscreen', 'monospace')}`;
    const nw = ctx.measureText(num).width + 44;
    ctx.fillStyle = '#2a251f';
    roundRect(ctx, 40, cy - 38, nw, 76, 38);
    ctx.fill();
    ctx.fillStyle = '#efe7d6';
    ctx.fillText(num, 62, cy + 2);

    // ENTER pill on the right
    ctx.font = `700 38px ${cssFont('--font-jetbrains-mono', 'monospace')}`;
    const enter = 'ENTER →';
    const ew = ctx.measureText(enter).width + 40;
    const ex = w - 40 - ew;
    ctx.strokeStyle = '#b4472c';
    ctx.lineWidth = 5;
    ctx.strokeRect(ex, cy - 34, ew, 68);
    ctx.fillStyle = '#b4472c';
    ctx.fillText(enter, ex + 20, cy + 2);

    // title, shrunk to fit between the pills
    const maxW = ex - (40 + nw) - 60;
    let size = 120;
    const serif = cssFont('--font-instrument-serif', 'Georgia, serif');
    ctx.font = `italic ${size}px ${serif}`;
    while (ctx.measureText(title).width > maxW && size > 48) {
      size -= 4;
      ctx.font = `italic ${size}px ${serif}`;
    }
    ctx.fillStyle = '#2a251f';
    ctx.fillText(title, 40 + nw + 30, cy + 4);
  });
}

/** Soft warm halo that pulses around the ENTER pill (additive → picked up by bloom). */
let enterGlowTex: THREE.CanvasTexture | null = null;
function getEnterGlowTexture() {
  if (enterGlowTex) return enterGlowTex;
  enterGlowTex = makeTextTexture(256, 128, (ctx, w, h) => {
    ctx.shadowColor = 'rgba(255, 196, 120, 1)';
    ctx.shadowBlur = 26;
    ctx.strokeStyle = 'rgba(255, 214, 150, 0.95)';
    ctx.lineWidth = 7;
    roundRect(ctx, 30, 30, w - 60, h - 60, 12);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 210, 140, 0.16)';
    roundRect(ctx, 30, 30, w - 60, h - 60, 12);
    ctx.fill();
  });
  return enterGlowTex;
}

export default function ProjectDoor({
  projectId,
  title,
  index,
  accentColor,
  position,
  rotation,
  onDoorClick,
}: ProjectDoorProps) {
  const frameMat = SHARED_FRAME_MAT;
  const doorMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.65 }),
    [accentColor]
  );
  const handleMat = SHARED_HANDLE_MAT;

  const doorRef = useRef<THREE.Group>(null);
  const roomRef = useRef<THREE.Group>(null);
  const currentOpen = useRef(0); // current swing angle (radians)
  const hovered = useRef(false);
  const inThisRoom = useRef(false);
  // Build the room (textures, furniture) only once you get near it: keeps page start-up light
  const [roomMounted, setRoomMounted] = useState(false);
  const roomMountedRef = useRef(false);
  // ...or quietly in the background a few seconds after load, one room at a time
  const idleReady = useIdleMount(2500 + index * 900);

  useEffect(() => {
    const onEntered = (e: Event) => {
      inThisRoom.current = (e as CustomEvent).detail?.projectId === projectId;
    };
    const onExit = () => {
      inThisRoom.current = false;
    };
    window.addEventListener('doorEntered', onEntered);
    window.addEventListener('doorExit', onExit);
    return () => {
      window.removeEventListener('doorEntered', onEntered);
      window.removeEventListener('doorExit', onExit);
    };
  }, [projectId]);
  const glowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: getEnterGlowTexture() ?? undefined,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    []
  );
  useEffect(() => () => glowMat.dispose(), [glowMat]);

  const signMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: signTexture(index, title) ?? undefined, toneMapped: false }),
    [index, title]
  );
  useEffect(() => () => {
    signMat.map?.dispose();
    signMat.dispose();
  }, [signMat]);

  const doorWidth = 1.4;
  const doorHeight = 2.8;
  const isLeftWall = rotation[1] > 0;

  useFrame((state) => {
    const camZ = state.camera.position.z;
    const doorZ = position[2];
    const dist = Math.abs(camZ - doorZ);

    if (!roomMountedRef.current && dist < 40) {
      roomMountedRef.current = true;
      setRoomMounted(true);
    }

    // Only draw the room when it could actually be seen through the doorway
    if (roomRef.current) roomRef.current.visible = dist < 32;

    // ENTER pill breathes when you are close, and lights up fully on hover
    const near = Math.max(0, Math.min(1, (16 - dist) / 10));
    const pulse = 0.55 + 0.45 * Math.sin(state.clock.elapsedTime * 3.2);
    const glowTarget = hovered.current ? 1 : near * (0.35 + 0.5 * pulse);
    glowMat.opacity += (glowTarget - glowMat.opacity) * 0.15;

    if (!doorRef.current || dist > 45) return;

    // Always left ajar so you can peek into the room; swings wide as you approach
    let targetOpen = 0.32;
    if (dist < 10) {
      targetOpen = Math.max(targetOpen, 1 - dist / 12);
    }
    if (hovered.current) {
      targetOpen = Math.max(targetOpen, 0.85);
    }

    // While you are standing inside, fold the leaf flat against the wall so the doorway is clear
    const targetAngle = inThisRoom.current ? Math.PI * 0.97 : targetOpen * (Math.PI * 0.46);
    currentOpen.current += (targetAngle - currentOpen.current) * 0.1;

    doorRef.current.rotation.y = isLeftWall ? currentOpen.current : -currentOpen.current;
  });

  const handleClick = useCallback((e: THREE.Event) => {
    if (e && 'stopPropagation' in e) (e as { stopPropagation: () => void }).stopPropagation();

    window.dispatchEvent(new CustomEvent('doorEnter', {
      detail: {
        projectId,
        doorX: position[0],
        doorZ: position[2],
        isLeft: isLeftWall,
      },
    }));

    onDoorClick(projectId);
  }, [projectId, position, isLeftWall, onDoorClick]);


  return (
    <group position={position} rotation={rotation}>
      {/* Door frame */}
      <mesh position={[-doorWidth / 2 - 0.08, doorHeight / 2, 0]} material={frameMat}>
        <boxGeometry args={[0.15, doorHeight + 0.15, 0.15]} />
        <Outlines thickness={0.015} color="#2a251f" />
      </mesh>
      <mesh position={[doorWidth / 2 + 0.08, doorHeight / 2, 0]} material={frameMat}>
        <boxGeometry args={[0.15, doorHeight + 0.15, 0.15]} />
        <Outlines thickness={0.015} color="#2a251f" />
      </mesh>
      <mesh position={[0, doorHeight + 0.08, 0]} material={frameMat}>
        <boxGeometry args={[doorWidth + 0.3, 0.15, 0.15]} />
        <Outlines thickness={0.015} color="#2a251f" />
      </mesh>

      {/* The room behind the doorway */}
      <group ref={roomRef} visible={false}>
        {(roomMounted || idleReady) && <ProjectRoom projectId={projectId} index={index} accentColor={accentColor} />}
      </group>

      {/* Enamel sign above the door */}
      <mesh position={[0, doorHeight + 0.62, 0.0]} material={SHARED_SIGN_MAT}>
        <boxGeometry args={[1.9, 0.62, 0.04]} />
        <Outlines thickness={0.012} color="#2a251f" />
      </mesh>
      {/* glowing halo over the ENTER pill */}
      <mesh position={[0.668, doorHeight + 0.62, 0.03]} material={glowMat} renderOrder={3}>
        <planeGeometry args={[0.5, 0.25]} />
      </mesh>
      {/* Painted sign face (canvas texture) — click to step into the room */}
      <mesh
        position={[0, doorHeight + 0.62, 0.022]}
        material={signMat}
        onClick={handleClick}
        onPointerOver={() => { hovered.current = true; document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { hovered.current = false; document.body.style.cursor = 'auto'; }}
      >
        <planeGeometry args={[1.84, 0.56]} />
      </mesh>

      {/* Door panel — swings into the room */}
      <group ref={doorRef} position={[-doorWidth / 2, 0, 0]}>
        <mesh
          position={[doorWidth / 2, doorHeight / 2, 0]}
          material={doorMat}
          onClick={handleClick}
          onPointerOver={() => { hovered.current = true; document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { hovered.current = false; document.body.style.cursor = 'auto'; }}
        >
          <boxGeometry args={[doorWidth, doorHeight, 0.08]} />
          <Outlines thickness={0.016} color="#2a251f" />
        </mesh>

        {/* Door handle (Butter gold) */}
        <mesh position={[doorWidth - 0.2, doorHeight / 2, 0.06]} material={handleMat}>
          <sphereGeometry args={[0.06, 14, 14]} />
          <Outlines thickness={0.01} color="#2a251f" />
        </mesh>

        {/* Top ink header strip */}
        <mesh position={[doorWidth / 2, doorHeight - 0.1, 0.045]} material={frameMat}>
          <boxGeometry args={[doorWidth - 0.1, 0.08, 0.02]} />
        </mesh>

      </group>
    </group>
  );
}
