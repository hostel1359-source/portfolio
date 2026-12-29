'use client';

import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Outlines } from '@react-three/drei';
import { cssFont, makeTextTexture, wrapLines } from '@/lib/canvas-text';
import { PERSONAL } from '@/data/personal';
import { PROJECTS_START } from '@/lib/corridor-layout';

interface AboutNotebookProps {
  position: [number, number, number];
  scrollRef: React.MutableRefObject<number>;
}

// Camera distance (along the corridor) that drives the book
const SHOW_DIST = 15; // closed book appears once you are past the statue
const OPEN_FROM = 10; // starts opening
const OPEN_FULL = 6; // fully open (camera rests at ~5.4 so the whole spread fits on screen)
const FOLD_AT = 3.0; // walking past: folds shut
const HIDE_AT = 1.3;

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

function coverTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 600;
  c.height = 800;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const css = (v: string, fb: string) => {
    const f = getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    return f ? `${f}, ${fb}` : fb;
  };
  const draw = () => {
    ctx.fillStyle = '#2a251f';
    ctx.fillRect(0, 0, 600, 800);
    // leather grain
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = `rgba(239,231,214,${0.015 + ((i * 37) % 7) * 0.004})`;
      ctx.fillRect((i * 97) % 600, (i * 53) % 800, 2, 2);
    }
    ctx.strokeStyle = '#e3cf9e';
    ctx.lineWidth = 4;
    ctx.strokeRect(40, 40, 520, 720);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(54, 54, 492, 692);

    ctx.fillStyle = '#e3cf9e';
    ctx.textAlign = 'center';
    ctx.font = `700 26px ${css('--font-jetbrains-mono', 'monospace')}`;
    ctx.fillText('FIELD NOTES · VOL. 01', 300, 150);

    ctx.fillStyle = '#efe7d6';
    ctx.font = `italic 118px ${css('--font-instrument-serif', 'Georgia, serif')}`;
    ctx.fillText(PERSONAL.name.split(' ')[0] ?? 'Manvesh', 300, 380);

    ctx.fillStyle = '#b4472c';
    ctx.fillRect(220, 420, 160, 10);

    ctx.fillStyle = '#d9c9a3';
    ctx.font = `500 30px ${css('--font-space-grotesk', 'sans-serif')}`;
    ctx.fillText('about me  ·  interests', 300, 500);

    ctx.font = `700 20px ${css('--font-jetbrains-mono', 'monospace')}`;
    ctx.fillStyle = 'rgba(227,207,158,0.7)';
    ctx.fillText('walk closer to open  ↓', 300, 690);
  };
  draw();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  document.fonts?.ready.then(() => {
    draw();
    tex.needsUpdate = true;
  });
  return tex;
}

export default function AboutNotebook({ position, scrollRef }: AboutNotebookProps) {
  const groupRef = useRef<THREE.Group>(null);
  const leftPageRef = useRef<THREE.Group>(null);
  const rightPageRef = useRef<THREE.Group>(null);
  const openRef = useRef(0);

  const coverMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2a251f', roughness: 0.65 }), []);
  const pageMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#efe7d6', emissive: '#efe7d6', emissiveIntensity: 0.35, roughness: 0.75 }),
    []
  );
  const coverArtMat = useMemo(() => {
    const map = coverTexture();
    return new THREE.MeshStandardMaterial({ map: map ?? undefined, roughness: 0.7 });
  }, []);
  useEffect(() => () => {
    coverArtMat.map?.dispose();
    coverArtMat.dispose();
  }, [coverArtMat]);

  // Page text lives in textures on the paper itself (no CSS3D overlays) —
  // when the book is shut the cover simply hides it via the depth buffer.
  const { leftTextMat, rightTextMat } = useMemo(() => {
    const serif = () => cssFont('--font-instrument-serif', 'Georgia, serif');
    const sans = () => cssFont('--font-space-grotesk', 'sans-serif');
    const left = makeTextTexture(1024, 1384, (ctx, w) => {
      ctx.fillStyle = '#2a251f';
      ctx.textAlign = 'center';
      ctx.font = `italic 150px ${serif()}`;
      ctx.fillText('About Me', w / 2, 230);
      ctx.fillRect(w / 2 - 70, 285, 140, 10);
      ctx.textAlign = 'left';
      ctx.font = `400 50px ${sans()}`;
      wrapLines(ctx, PERSONAL.bio, w - 170).forEach((l, i) => ctx.fillText(l, 85, 410 + i * 76));
    });
    const right = makeTextTexture(1024, 1384, (ctx, w) => {
      ctx.fillStyle = '#2a251f';
      ctx.textAlign = 'center';
      ctx.font = `italic 140px ${serif()}`;
      ctx.fillText('Interests', w / 2, 220);
      ctx.fillStyle = '#b4472c';
      ctx.fillRect(w / 2 - 60, 270, 120, 10);
      ctx.textAlign = 'left';
      ctx.font = `500 48px ${sans()}`;
      let y = 390;
      PERSONAL.interests.forEach((item) => {
        const lines = wrapLines(ctx, item, w - 230);
        ctx.fillStyle = '#2a251f';
        ctx.beginPath();
        ctx.arc(110, y - 16, 10, 0, Math.PI * 2);
        ctx.fill();
        lines.forEach((l, i) => ctx.fillText(l, 145, y + i * 62));
        y += lines.length * 62 + 40;
      });
    });
    const mk = (map: THREE.CanvasTexture | null) =>
      new THREE.MeshBasicMaterial({ map: map ?? undefined, transparent: true, toneMapped: false });
    return { leftTextMat: mk(left), rightTextMat: mk(right) };
  }, []);
  useEffect(() => () => {
    [leftTextMat, rightTextMat].forEach((m) => {
      m.map?.dispose();
      m.dispose();
    });
  }, [leftTextMat, rightTextMat]);

  useFrame((state) => {
    if (!groupRef.current || !leftPageRef.current || !rightPageRef.current) return;

    const d = state.camera.position.z - position[2]; // >0 while the book is ahead of you
    const visible = d > HIDE_AT && d < SHOW_DIST && scrollRef.current < PROJECTS_START;
    groupRef.current.visible = visible;
    if (!visible) {
      openRef.current = 0;
      return;
    }

    // closed → opens as you walk up → folds shut as you walk past
    let target = smooth((OPEN_FROM - d) / (OPEN_FROM - OPEN_FULL));
    if (d < FOLD_AT) target *= smooth((d - HIDE_AT) / (FOLD_AT - HIDE_AT));
    openRef.current += (target - openRef.current) * 0.12;
    const eased = openRef.current;

    // Front cover (left board) swings from folded-shut (π) to open (0.16)
    leftPageRef.current.rotation.y = THREE.MathUtils.lerp(Math.PI - 0.002, 0.16, eased);
    rightPageRef.current.rotation.y = THREE.MathUtils.lerp(0, -0.16, eased);

    const s = 0.82 + eased * 0.18;
    groupRef.current.scale.setScalar(s);
    // keep the closed book centred (it only occupies the right half when shut)
    groupRef.current.position.x = position[0] - (pageW / 2) * s * (1 - eased);
  });

  const pageW = 3.0;
  const pageH = 4.0;

  return (
    <group ref={groupRef} position={position} visible={false}>
      {/* LEFT PAGE */}
      <group ref={leftPageRef}>
        <mesh position={[-pageW / 2, 0, -0.03]} material={coverMat}>
          <boxGeometry args={[pageW, pageH, 0.04]} />
          <Outlines thickness={0.015} color="#2a251f" />
        </mesh>
        {/* Front-cover artwork (outer face of the left board; faces you when the book is shut) */}
        <mesh position={[-pageW / 2, 0, -0.052]} rotation={[0, Math.PI, 0]} material={coverArtMat}>
          <planeGeometry args={[pageW - 0.06, pageH - 0.06]} />
        </mesh>
        <mesh position={[-pageW / 2, 0, 0.005]} material={pageMat}>
          <boxGeometry args={[pageW - 0.1, pageH - 0.1, 0.005]} />
        </mesh>
        <mesh position={[-pageW / 2, 0, 0.009]} material={leftTextMat}>
          <planeGeometry args={[pageW - 0.16, pageH - 0.16]} />
        </mesh>
      </group>

      {/* RIGHT PAGE */}
      <group ref={rightPageRef}>
        <mesh position={[pageW / 2, 0, -0.03]} material={coverMat}>
          <boxGeometry args={[pageW, pageH, 0.04]} />
          <Outlines thickness={0.015} color="#2a251f" />
        </mesh>
        <mesh position={[pageW / 2, 0, 0.005]} material={pageMat}>
          <boxGeometry args={[pageW - 0.1, pageH - 0.1, 0.005]} />
        </mesh>
        <mesh position={[pageW / 2, 0, 0.009]} material={rightTextMat}>
          <planeGeometry args={[pageW - 0.16, pageH - 0.16]} />
        </mesh>
      </group>

      {/* Spine */}
      <mesh material={pageMat} position={[0, 0, -0.03]}>
        <boxGeometry args={[0.08, pageH, 0.08]} />
        <Outlines thickness={0.01} color="#2a251f" />
      </mesh>
    </group>
  );
}
