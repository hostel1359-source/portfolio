'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOTEBOOK_Z } from '@/lib/corridor-layout';
import { cssFont, makeTextTexture, roundRect } from '@/lib/canvas-text';
import { useIdleMount } from '@/hooks/useIdleMount';

/**
 * Corridor quote: a faint handwritten line on the wall that slides out into a
 * paper card as you approach. Both are textured planes inside the WebGL scene
 * (no CSS3D overlays), so they cost one draw call each and are naturally hidden
 * behind anything in front of them — like the About notebook.
 */

const BOOK_CLEAR_Z = NOTEBOOK_Z + 1;
const CARD_W = 3.0; // world units
const WALL_W = 1.7;

interface FloatingQuoteProps {
  text: string;
  author?: string;
  position: [number, number, number];
  side?: 'left' | 'right';
  triggerDistance?: number;
}

function cardTexture(text: string, author?: string) {
  const lines = text.split('\n');
  const lineH = 84;
  const pad = 70;
  const shadow = 14;
  const h = pad + lines.length * lineH + (author ? 72 : 0) + pad * 0.7 + shadow;
  const tex = makeTextTexture(1024, Math.round(h), (ctx, w, hh) => {
    // offset rust shadow + ink border + paper
    ctx.fillStyle = '#b4472c';
    roundRect(ctx, shadow, shadow, w - shadow - 4, hh - shadow - 4, 26);
    ctx.fill();
    ctx.fillStyle = '#2a251f';
    roundRect(ctx, 4, 4, w - shadow - 4, hh - shadow - 4, 26);
    ctx.fill();
    ctx.fillStyle = '#efe7d6';
    roundRect(ctx, 10, 10, w - shadow - 16, hh - shadow - 16, 21);
    ctx.fill();

    ctx.fillStyle = '#16120e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `italic 66px ${cssFont('--font-instrument-serif', 'Georgia, serif')}`;
    const cx = (w - shadow) / 2;
    lines.forEach((l, i) => ctx.fillText(l, cx, pad + 50 + i * lineH));
    if (author) {
      ctx.font = `700 32px ${cssFont('--font-jetbrains-mono', 'monospace')}`;
      ctx.fillStyle = '#9a3a22';
      ctx.fillText(`\u2014 ${author}`, cx, pad + 50 + lines.length * lineH + 30);
    }
  });
  return { tex, aspect: h / 1024 };
}

function wallTexture(text: string, align: 'left' | 'right') {
  const lines = text.split('\n');
  const lineH = 78;
  const h = 40 + lines.length * lineH;
  const tex = makeTextTexture(768, Math.round(h), (ctx, w) => {
    ctx.fillStyle = 'rgba(42, 37, 31, 0.8)';
    ctx.font = `700 60px ${cssFont('--font-caveat', 'cursive')}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    const x = align === 'left' ? 16 : w - 16;
    lines.forEach((l, i) => ctx.fillText(l, x, 64 + i * lineH));
  });
  return { tex, aspect: h / 768 };
}

export default function FloatingQuote({ text, author, position, side = 'left', triggerDistance = 18 }: FloatingQuoteProps) {
  const rootRef = useRef<THREE.Group>(null);
  const cardRef = useRef<THREE.Group>(null);
  const wallX = side === 'left' ? -3.5 : 3.5;
  const slideToX = side === 'left' ? -1.55 : 1.55;
  const currentX = useRef(wallX);
  const currentOpacity = useRef(0);
  // Textures are drawn lazily the first time you get near this quote (lighter page start)
  const [nearReady, setReady] = useState(false);
  const readyRef = useRef(false);
  const idleReady = useIdleMount(1800 + (Math.abs(position[2]) % 7) * 250);
  const ready = nearReady || idleReady;

  const card = useMemo(() => {
    if (!ready) return null;
    const { tex, aspect } = cardTexture(text, author);
    const mat = new THREE.MeshBasicMaterial({ map: tex ?? undefined, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    return { mat, geo: new THREE.PlaneGeometry(CARD_W, CARD_W * aspect) };
  }, [text, author, ready]);

  const wall = useMemo(() => {
    if (!ready) return null;
    const { tex, aspect } = wallTexture(text, side === 'left' ? 'left' : 'right');
    const mat = new THREE.MeshBasicMaterial({ map: tex ?? undefined, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false });
    return { mat, geo: new THREE.PlaneGeometry(WALL_W, WALL_W * aspect) };
  }, [text, side, ready]);

  useEffect(() => {
    return () => {
      [card, wall].forEach((part) => {
        if (!part) return;
        part.mat.map?.dispose();
        part.mat.dispose();
        part.geo.dispose();
      });
    };
  }, [card, wall]);

  useFrame((state) => {
    const camZ = state.camera.position.z;
    const dist = Math.abs(camZ - position[2]);
    if (!readyRef.current && dist < 40) {
      readyRef.current = true;
      setReady(true);
    }
    const root = rootRef.current;
    if (!root || !cardRef.current || !card || !wall) return;
    const blockedByBook = camZ > BOOK_CLEAR_Z && position[2] < NOTEBOOK_Z;

    const near = !blockedByBook && dist < 32;
    root.visible = near;
    if (!near) {
      currentOpacity.current = 0;
      currentX.current = wallX;
      return;
    }

    let targetX = wallX;
    let slideProgress = 0;
    if (dist < triggerDistance) {
      // Fully out and readable well before you reach it (by ~55% of the trigger range)
      const t = Math.min(1, (triggerDistance - dist) / (triggerDistance * 0.45));
      slideProgress = t * t * (3 - 2 * t);
      targetX = THREE.MathUtils.lerp(wallX, slideToX, slideProgress);
    }

    // Bow out when you are right on top of it so the card never fills the screen
    const c = Math.min(1, Math.max(0, (dist - 5) / 4));
    const closeFade = c * c * (3 - 2 * c);
    const visibility = slideProgress * closeFade;

    currentX.current += (targetX - currentX.current) * 0.1;
    currentOpacity.current += (visibility - currentOpacity.current) * 0.12;

    cardRef.current.position.x = currentX.current;
    cardRef.current.visible = currentOpacity.current > 0.01;
    // Snap to fully opaque quickly so the text never sits half-faded and unreadable
    card.mat.opacity = Math.min(1, currentOpacity.current * 2.5);
    wall.mat.opacity = Math.max(0.15, 0.7 - currentOpacity.current * 0.7);
  });

  const rotY = side === 'left' ? Math.PI / 2 : -Math.PI / 2;

  if (!card || !wall) return null;

  return (
    <group ref={rootRef} position={[0, position[1], position[2]]} visible={false}>
      {/* Faint handwriting on the wall */}
      <mesh
        geometry={wall.geo}
        material={wall.mat}
        position={[side === 'left' ? -3.95 : 3.95, 0, 0]}
        rotation={[0, rotY, 0]}
        renderOrder={1}
      />
      {/* Slide-out paper card */}
      <group ref={cardRef} position={[wallX, 0, 0]} visible={false}>
        <mesh geometry={card.geo} material={card.mat} renderOrder={2} />
      </group>
    </group>
  );
}
