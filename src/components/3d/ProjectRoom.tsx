'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Outlines } from '@react-three/drei';
import { PROJECTS } from '@/data/projects';
import { makeTextTexture, roundRect as rr } from '@/lib/canvas-text';

/**
 * A small lived-in studio room behind each project door. It sits behind the
 * corridor wall (local -z), so you can look into it through the doorway cut-out.
 * Everything is cheap: MeshStandard/Basic materials, two canvas textures per
 * room, one InstancedMesh for the books, no extra lights (the lamp "glows" via bloom).
 */

const W = 6.0; // along the wall
const H = 3.3;
const D = 5.0; // depth into the room
const Z0 = -0.1; // wall plane in door-local space
const CZ = Z0 - D / 2;
const BACK_Z = Z0 - D + 0.01;
const DOOR_HALF = 0.75; // matches the corridor doorway cut-out
const DOOR_TOP = 2.86;
// furniture anchors (door-local space)
const DESK_X = W / 2 - 1.1;
const DESK_Z = Z0 - D + 1.2;
const SHELF_X = -W / 2 + 0.13;
const SHELF_Z = CZ - 0.6;

const INK = '#2a251f';
const CREAM = '#efe7d6';
const MANILA = '#e3cf9e';
const RUST = '#b4472c';

// ---------- shared, created once ----------
let shared: {
  shell: THREE.MeshStandardMaterial;
  shellFront: THREE.MeshStandardMaterial;
  hidden: THREE.MeshBasicMaterial;
  floor: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  ink: THREE.MeshStandardMaterial;
  shade: THREE.MeshStandardMaterial;
  bulb: THREE.MeshBasicMaterial;
  pool: THREE.MeshBasicMaterial;
  books: THREE.MeshStandardMaterial;
} | null = null;

function radialTexture(inner: string, outer: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function plankTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#b9a580';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(42,37,31,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    const y = i * 32;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    const off = (i * 97) % 256;
    ctx.beginPath();
    ctx.moveTo(off, y);
    ctx.lineTo(off, y + 32);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function getShared() {
  if (shared) return shared;
  shared = {
    shell: new THREE.MeshStandardMaterial({ color: '#d6c299', roughness: 0.95, side: THREE.BackSide }),
    shellFront: new THREE.MeshStandardMaterial({ color: '#d6c299', roughness: 0.95 }),
    hidden: new THREE.MeshBasicMaterial({ visible: false }),
    floor: new THREE.MeshStandardMaterial({ color: '#ffffff', map: plankTexture() ?? undefined, roughness: 0.9 }),
    wood: new THREE.MeshStandardMaterial({ color: '#6b5a45', roughness: 0.8 }),
    ink: new THREE.MeshStandardMaterial({ color: INK, roughness: 0.6 }),
    shade: new THREE.MeshStandardMaterial({
      color: MANILA,
      emissive: MANILA,
      emissiveIntensity: 0.55,
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
    bulb: new THREE.MeshBasicMaterial({ color: '#fff4d8', toneMapped: false }),
    pool: new THREE.MeshBasicMaterial({
      map: radialTexture('rgba(255,236,196,0.55)', 'rgba(255,236,196,0)') ?? undefined,
      transparent: true,
      depthWrite: false,
    }),
    books: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75 }),
  };
  return shared;
}

// ---------- canvas helpers ----------
function cssFont(varName: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v ? `${v}, ${fallback}` : fallback;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

type RoomProject = (typeof PROJECTS)[number];

function drawPoster(ctx: CanvasRenderingContext2D, p: RoomProject, index: number) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const serif = cssFont('--font-instrument-serif', 'Georgia, serif');
  const mono = cssFont('--font-jetbrains-mono', 'monospace');
  const sans = cssFont('--font-space-grotesk', 'sans-serif');

  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(42,37,31,0.08)';
  ctx.lineWidth = 2;
  for (let x = 0; x < w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.fillStyle = INK;
  ctx.font = `700 26px ${mono}`;
  ctx.fillText(`ROOM ${String(index + 1).padStart(2, '0')} · ${(p.language ?? 'CODE').toUpperCase()}`, 64, 82);

  ctx.font = `italic 128px ${serif}`;
  ctx.fillText(p.title, 60, 220);

  ctx.fillStyle = RUST;
  ctx.fillRect(64, 250, 120, 8);

  ctx.fillStyle = INK;
  ctx.font = `500 36px ${sans}`;
  wrap(ctx, p.description, w - 128)
    .slice(0, 2)
    .forEach((l, i) => ctx.fillText(l, 64, 320 + i * 48));

  if (p.proof) {
    ctx.fillStyle = MANILA;
    ctx.fillRect(64, 440, w - 128, 120);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.strokeRect(64, 440, w - 128, 120);
    ctx.fillStyle = INK;
    ctx.font = `italic 72px ${serif}`;
    ctx.fillText(p.proof.value, 92, 522);
    const vw = ctx.measureText(p.proof.value).width;
    ctx.font = `600 24px ${mono}`;
    wrap(ctx, p.proof.label, w - 128 - vw - 80)
      .slice(0, 2)
      .forEach((l, i) => ctx.fillText(l, 92 + vw + 32, 492 + i * 32));
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, w - 12, h - 12);
}

function drawScreen(ctx: CanvasRenderingContext2D, p: RoomProject) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const mono = cssFont('--font-jetbrains-mono', 'monospace');
  ctx.fillStyle = '#221e19';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(227,207,158,0.06)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);

  ctx.font = `700 22px ${mono}`;
  ctx.fillStyle = '#d9c9a3';
  ctx.fillText(`~/${p.id}`, 24, 44);
  ctx.fillStyle = MANILA;
  ctx.font = `500 20px ${mono}`;
  wrap(ctx, `$ ${p.command ?? `git clone ${p.githubUrl}`}`, w - 48)
    .slice(0, 3)
    .forEach((l, i) => ctx.fillText(l, 24, 92 + i * 28));
  if (p.proof) {
    ctx.fillStyle = '#d9c9a3';
    ctx.fillText(`✓ ${p.proof.value} ${p.proof.label}`.slice(0, 40), 24, 184);
  }
  // VIEW REPOSITORY button — the clickable mesh sits exactly over this rectangle
  ctx.fillStyle = MANILA;
  ctx.fillRect(24, 222, w - 48, 60);
  ctx.fillStyle = '#221e19';
  ctx.font = `700 24px ${mono}`;
  ctx.textAlign = 'center';
  ctx.fillText('▶  VIEW REPOSITORY  ↗', w / 2, 260);
  ctx.textAlign = 'left';
}

function useCanvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const tex = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    draw(ctx);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height]);

  // Redraw once the web fonts are ready so canvas text uses the real typefaces.
  useEffect(() => {
    if (!tex || typeof document === 'undefined' || !document.fonts) return;
    let alive = true;
    document.fonts.ready.then(() => {
      if (!alive) return;
      const ctx = (tex.image as HTMLCanvasElement).getContext('2d');
      if (!ctx) return;
      draw(ctx);
      tex.needsUpdate = true;
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tex]);

  useEffect(() => () => tex?.dispose(), [tex]);
  return tex;
}

const BOOK_COLORS = [INK, RUST, MANILA, '#6b5a45', CREAM, INK, RUST, '#8a7f6d', MANILA, INK, '#6b5a45', RUST];

export default function ProjectRoom({ projectId, index, accentColor }: { projectId: string; index: number; accentColor: string }) {
  const project = useMemo(() => PROJECTS.find((p) => p.id === projectId), [projectId]);
  const m = getShared();

  const accentMat = useMemo(() => new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.85 }), [accentColor]);
  useEffect(() => () => accentMat.dispose(), [accentMat]);

  const posterTex = useCanvasTexture(1024, 640, (ctx) => project && drawPoster(ctx, project, index));
  const screenTex = useCanvasTexture(512, 300, (ctx) => project && drawScreen(ctx, project));

  const posterMat = useMemo(() => new THREE.MeshStandardMaterial({ map: posterTex ?? undefined, roughness: 0.9 }), [posterTex]);
  const screenMat = useMemo(() => new THREE.MeshBasicMaterial({ map: screenTex ?? undefined, toneMapped: false }), [screenTex]);
  useEffect(() => () => {
    posterMat.dispose();
    screenMat.dispose();
  }, [posterMat, screenMat]);

  // Books: one InstancedMesh across two shelves
  const books = useMemo(() => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m.books, BOOK_COLORS.length);
    const mtx = new THREE.Matrix4();
    const color = new THREE.Color();
    let z = SHELF_Z + 0.5;
    BOOK_COLORS.forEach((c, i) => {
      const shelfY = i < 6 ? 1.04 : 1.54;
      if (i === 6) z = SHELF_Z + 0.5;
      const thick = 0.07 + ((i * 37) % 5) * 0.012;
      const tall = 0.26 + ((i * 53) % 4) * 0.035;
      const lean = i === 4 || i === 10 ? 0.22 : 0;
      mtx.compose(
        new THREE.Vector3(SHELF_X - 0.01, shelfY + tall / 2, z - thick / 2),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, 0, 0)),
        new THREE.Vector3(0.2, tall, thick)
      );
      mesh.setMatrixAt(i, mtx);
      mesh.setColorAt(i, color.set(c));
      z -= thick + 0.012;
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return mesh;
  }, [m.books]);
  useEffect(() => () => books.geometry.dispose(), [books]);

  // ---- interactive bits: View Repository on the monitor, doorway exit, glowing exit sign ----
  const hoverRepo = useRef(false);
  const hoverExit = useRef(false);
  const fx = useMemo(() => {
    const glow = (color: string) =>
      new THREE.MeshBasicMaterial({
        color,
        map: getHaloTexture() ?? undefined,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
    return {
      hit: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
      repoGlow: glow('#ffd9a0'),
      exitGlow: glow('#ffd9a0'),
      exitSign: new THREE.MeshBasicMaterial({ map: getExitSignTexture() ?? undefined, toneMapped: false }),
    };
  }, []);
  useEffect(() => () => Object.values(fx).forEach((mat) => mat.dispose()), [fx]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    const repoTarget = hoverRepo.current ? 1 : 0.25 + 0.35 * pulse;
    const exitTarget = hoverExit.current ? 1 : 0.2 + 0.3 * pulse;
    fx.repoGlow.opacity += (repoTarget - fx.repoGlow.opacity) * 0.15;
    fx.exitGlow.opacity += (exitTarget - fx.exitGlow.opacity) * 0.15;
  });

  const openRepo = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return; // that was a look-around drag, not a click
    e.stopPropagation();
    if (project) window.open(project.githubUrl, '_blank', 'noopener,noreferrer');
  };
  const exitRoom = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    window.dispatchEvent(new CustomEvent('doorExit'));
  };
  const hover = (ref: React.MutableRefObject<boolean>, on: boolean) => () => {
    ref.current = on;
    document.body.style.cursor = on ? 'pointer' : 'auto';
  };

  if (!project) return null;

  return (
    <group>
      {/* Room shell: inside faces only, with the doorway side left open (BoxGeometry face 4 = +z) */}
      <mesh position={[0, H / 2, CZ]} material={[m.shell, m.shell, m.shell, m.shell, m.hidden, m.shell]}>
        <boxGeometry args={[W, H, D]} />
      </mesh>
      {/* Inner face of the doorway wall (with the opening), seen when you turn around inside */}
      <group position={[0, 0, Z0 - 0.01]} rotation={[0, Math.PI, 0]}>
        <mesh position={[(W / 2 + DOOR_HALF) / 2, H / 2, 0]} material={m.shellFront}>
          <planeGeometry args={[W / 2 - DOOR_HALF, H]} />
        </mesh>
        <mesh position={[-(W / 2 + DOOR_HALF) / 2, H / 2, 0]} material={m.shellFront}>
          <planeGeometry args={[W / 2 - DOOR_HALF, H]} />
        </mesh>
        <mesh position={[0, (DOOR_TOP + H) / 2, 0]} material={m.shellFront}>
          <planeGeometry args={[DOOR_HALF * 2, H - DOOR_TOP]} />
        </mesh>
      </group>

      {/* Plank floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, CZ]} material={m.floor}>
        <planeGeometry args={[W, D]} />
      </mesh>

      {/* Painted wainscot on the back wall in the door's colour */}
      <mesh position={[0, 0.5, BACK_Z]} material={accentMat}>
        <planeGeometry args={[W, 1]} />
      </mesh>
      <mesh position={[0, 1.01, BACK_Z + 0.01]} material={m.ink}>
        <boxGeometry args={[W, 0.04, 0.02]} />
      </mesh>

      {/* Project poster */}
      <mesh position={[0, 1.95, BACK_Z + 0.02]} material={posterMat}>
        <planeGeometry args={[2.8, 1.75]} />
      </mesh>

      {/* Desk + terminal */}
      <group position={[DESK_X, 0, DESK_Z]}>
        <mesh position={[0, 0.78, 0]} material={m.wood}>
          <boxGeometry args={[1.4, 0.06, 0.66]} />
          <Outlines thickness={0.012} color={INK} />
        </mesh>
        <mesh position={[-0.64, 0.375, 0]} material={m.ink}>
          <boxGeometry args={[0.05, 0.75, 0.58]} />
        </mesh>
        <mesh position={[0.64, 0.375, 0]} material={m.ink}>
          <boxGeometry args={[0.05, 0.75, 0.58]} />
        </mesh>
        <mesh position={[0, 1.13, -0.16]} material={m.ink}>
          <boxGeometry args={[0.78, 0.5, 0.05]} />
        </mesh>
        <mesh position={[0, 1.13, -0.133]} material={screenMat}>
          <planeGeometry args={[0.72, 0.42]} />
        </mesh>
        {/* VIEW REPOSITORY: pulsing halo + invisible click target over the on-screen button */}
        <mesh position={[0, 0.987, -0.129]} material={fx.repoGlow} renderOrder={3}>
          <planeGeometry args={[0.78, 0.16]} />
        </mesh>
        <mesh
          position={[0, 0.987, -0.127]}
          material={fx.hit}
          onClick={openRepo}
          onPointerOver={hover(hoverRepo, true)}
          onPointerOut={hover(hoverRepo, false)}
        >
          <planeGeometry args={[0.66, 0.09]} />
        </mesh>
        <mesh position={[0, 0.85, -0.16]} material={m.ink}>
          <boxGeometry args={[0.06, 0.1, 0.06]} />
        </mesh>
        {/* mug */}
        <mesh position={[0.5, 0.86, 0.12]} material={accentMat}>
          <cylinderGeometry args={[0.045, 0.04, 0.1, 12]} />
        </mesh>
        {/* chair */}
        <mesh position={[-0.1, 0.48, 0.62]} material={m.ink}>
          <boxGeometry args={[0.46, 0.05, 0.44]} />
        </mesh>
        <mesh position={[-0.1, 0.78, 0.84]} material={m.ink}>
          <boxGeometry args={[0.46, 0.55, 0.05]} />
        </mesh>
        <mesh position={[-0.1, 0.24, 0.62]} material={m.ink}>
          <cylinderGeometry args={[0.03, 0.03, 0.46, 8]} />
        </mesh>
      </group>

      {/* An open repository floating above the desk, slowly turning */}
      <RepoBook project={project} position={[DESK_X - 0.2, 2.2, DESK_Z + 0.3]} />

      {/* Way out: glowing sign over the doorway + the whole doorway is clickable from inside */}
      <mesh position={[0, 3.07, Z0 - 0.04]} rotation={[0, Math.PI, 0]} material={fx.exitSign}>
        <planeGeometry args={[1.3, 0.26]} />
      </mesh>
      <mesh position={[0, 3.07, Z0 - 0.05]} rotation={[0, Math.PI, 0]} material={fx.exitGlow} renderOrder={3}>
        <planeGeometry args={[1.6, 0.48]} />
      </mesh>
      <mesh
        position={[0, 1.43, Z0 - 0.04]}
        rotation={[0, Math.PI, 0]}
        material={fx.hit}
        onClick={exitRoom}
        onPointerOver={hover(hoverExit, true)}
        onPointerOut={hover(hoverExit, false)}
      >
        <planeGeometry args={[1.5, 2.86]} />
      </mesh>

      {/* Wall shelves + books */}
      <mesh position={[SHELF_X + 0.01, 1.02, SHELF_Z]} material={m.wood}>
        <boxGeometry args={[0.28, 0.04, 1.2]} />
      </mesh>
      <mesh position={[SHELF_X + 0.01, 1.52, SHELF_Z]} material={m.wood}>
        <boxGeometry args={[0.28, 0.04, 1.2]} />
      </mesh>
      <primitive object={books} />

      {/* Rug */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.4, 0.006, CZ + 0.2]} material={accentMat}>
        <planeGeometry args={[1.9, 1.25]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.4, 0.005, CZ + 0.2]} material={m.ink}>
        <planeGeometry args={[2.0, 1.35]} />
      </mesh>

      {/* Pendant lamp: glowing shade + bulb (bloom does the lighting) */}
      <mesh position={[0, H - 0.2, CZ]} material={m.ink}>
        <cylinderGeometry args={[0.008, 0.008, 0.4, 4]} />
      </mesh>
      <mesh position={[0, H - 0.5, CZ]} material={m.shade}>
        <coneGeometry args={[0.3, 0.32, 20, 1, true]} />
      </mesh>
      <mesh position={[0, H - 0.62, CZ]} material={m.bulb}>
        <sphereGeometry args={[0.07, 12, 12]} />
      </mesh>

      {/* Warm light pool in the room and spilling into the corridor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, CZ]} material={m.pool}>
        <planeGeometry args={[4.2, 4.2]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0.75]} material={m.pool}>
        <planeGeometry args={[1.9, 1.6]} />
      </mesh>
    </group>
  );
}

// ---------- shared glow + exit-sign textures ----------
let haloTex: THREE.CanvasTexture | null = null;
function getHaloTexture() {
  if (haloTex) return haloTex;
  haloTex = makeTextTexture(256, 96, (ctx, w, h) => {
    ctx.shadowColor = 'rgba(255, 255, 255, 1)';
    ctx.shadowBlur = 22;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 6;
    rr(ctx, 26, 24, w - 52, h - 48, 10);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    rr(ctx, 26, 24, w - 52, h - 48, 10);
    ctx.fill();
  });
  return haloTex;
}

let exitTex: THREE.CanvasTexture | null = null;
function getExitSignTexture() {
  if (exitTex) return exitTex;
  exitTex = makeTextTexture(640, 128, (ctx, w, h) => {
    ctx.fillStyle = '#221e19';
    rr(ctx, 0, 0, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = '#e3cf9e';
    ctx.lineWidth = 4;
    rr(ctx, 8, 8, w - 16, h - 16, 12);
    ctx.stroke();
    ctx.fillStyle = '#ffe2b0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 44px ${cssFont('--font-jetbrains-mono', 'monospace')}`;
    ctx.fillText('\u21a9  BACK TO CORRIDOR', w / 2, h / 2 + 2);
  });
  return exitTex;
}

// ---------- the rotating open repository ----------
const BOOK_W = 0.72;
const BOOK_H = 0.92;
const BOOK_OPEN = 0.28; // half-angle of the spread (flatter = easier to read)
// Turn the open book toward the room entrance (camera stands at local x=0, z=-1.3)
const FACE_ENTRANCE_YAW = Math.atan2(0 - (DESK_X - 0.2), -1.3 - (DESK_Z + 0.3));

function RepoBook({ project, position }: { project: RoomProject; position: [number, number, number] }) {
  const spinRef = useRef<THREE.Group>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const mats = useMemo(() => {
    const serif = () => cssFont('--font-instrument-serif', 'Georgia, serif');
    const mono = () => cssFont('--font-jetbrains-mono', 'monospace');
    const page = (draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) =>
      makeTextTexture(520, 660, (ctx, w, h) => {
        ctx.fillStyle = '#f6f0e3';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(42,37,31,0.08)';
        ctx.lineWidth = 2;
        for (let y = 60; y < h; y += 40) {
          ctx.beginPath();
          ctx.moveTo(30, y);
          ctx.lineTo(w - 30, y);
          ctx.stroke();
        }
        draw(ctx, w, h);
      });

    const left = page((ctx, w) => {
      ctx.fillStyle = RUST;
      ctx.font = `700 22px ${mono()}`;
      ctx.fillText('OPEN REPOSITORY', 40, 70);
      // folder glyph
      ctx.fillStyle = INK;
      ctx.fillRect(40, 110, 64, 46);
      ctx.fillRect(40, 100, 28, 14);
      ctx.fillStyle = MANILA;
      ctx.fillRect(46, 120, 52, 30);
      ctx.fillStyle = INK;
      ctx.font = `600 26px ${mono()}`;
      ctx.fillText('mnvvshu /', 40, 220);
      let size = 84;
      ctx.font = `italic ${size}px ${serif()}`;
      while (ctx.measureText(project.title).width > w - 80 && size > 40) {
        size -= 4;
        ctx.font = `italic ${size}px ${serif()}`;
      }
      ctx.fillText(project.title, 38, 300);
      ctx.fillStyle = RUST;
      ctx.fillRect(40, 330, 90, 6);
      ctx.fillStyle = INK;
      ctx.font = `600 24px ${mono()}`;
      ctx.fillText(`\u25cf ${project.language ?? 'Code'}`, 40, 400);
      if (project.updatedAt) ctx.fillText(`updated ${project.updatedAt}`, 40, 440);
      ctx.font = `500 20px ${mono()}`;
      ctx.fillStyle = 'rgba(42,37,31,0.7)';
      ctx.fillText(project.githubUrl.replace('https://', ''), 40, 600);
    });

    const right = page((ctx, w) => {
      ctx.fillStyle = RUST;
      ctx.font = `italic 150px ${serif()}`;
      ctx.fillText('\u201c', 30, 150);
      ctx.fillStyle = INK;
      ctx.font = `italic 46px ${serif()}`;
      wrap(ctx, project.description, w - 80)
        .slice(0, 5)
        .forEach((l, i) => ctx.fillText(l, 40, 190 + i * 58));
      if (project.proof) {
        ctx.fillStyle = MANILA;
        ctx.fillRect(40, 500, w - 80, 104);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeRect(40, 500, w - 80, 104);
        ctx.fillStyle = INK;
        ctx.font = `italic 50px ${serif()}`;
        ctx.fillText(project.proof.value, 60, 566);
        const vw = ctx.measureText(project.proof.value).width;
        ctx.font = `600 18px ${mono()}`;
        wrap(ctx, project.proof.label, w - 80 - vw - 60)
          .slice(0, 3)
          .forEach((l, i) => ctx.fillText(l, 80 + vw, 540 + i * 24));
      }
    });

    const cover = makeTextTexture(520, 660, (ctx, w, h) => {
      ctx.fillStyle = INK;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = MANILA;
      ctx.lineWidth = 5;
      ctx.strokeRect(24, 24, w - 48, h - 48);
      ctx.fillStyle = MANILA;
      ctx.textAlign = 'center';
      ctx.font = `700 26px ${mono()}`;
      ctx.fillText('REPOSITORY', w / 2, 130);
      ctx.fillStyle = CREAM;
      let size = 76;
      ctx.font = `italic ${size}px ${serif()}`;
      while (ctx.measureText(project.title).width > w - 90 && size > 36) {
        size -= 4;
        ctx.font = `italic ${size}px ${serif()}`;
      }
      ctx.fillText(project.title, w / 2, h / 2 + 20);
      ctx.fillStyle = RUST;
      ctx.fillRect(w / 2 - 50, h / 2 + 50, 100, 6);
    });

    const mk = (map: THREE.CanvasTexture | null) => new THREE.MeshBasicMaterial({ map: map ?? undefined, toneMapped: false });
    return { left: mk(left), right: mk(right), cover: mk(cover) };
  }, [project]);

  useEffect(
    () => () =>
      Object.values(mats).forEach((m) => {
        m.map?.dispose();
        m.dispose();
      }),
    [mats]
  );

  useFrame((state) => {
    if (!spinRef.current) return;
    spinRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.2) * 0.04;
    if (ringMatRef.current) ringMatRef.current.opacity = 0.35 + 0.25 * Math.sin(state.clock.elapsedTime * 2.4);
  });

  return (
    <group position={position}>
      {/* Fixed, opened toward the doorway where you stand — only a gentle float, no spin */}
      <group ref={spinRef} rotation={[0, FACE_ENTRANCE_YAW, 0]}>
        {/* left leaf: inner page faces +z, cover on the outside */}
        <group rotation={[0, BOOK_OPEN, 0]}>
          <mesh position={[-BOOK_W / 2, 0, 0]} material={mats.left}>
            <planeGeometry args={[BOOK_W, BOOK_H]} />
          </mesh>
          <mesh position={[-BOOK_W / 2, 0, -0.004]} rotation={[0, Math.PI, 0]} material={mats.cover}>
            <planeGeometry args={[BOOK_W, BOOK_H]} />
          </mesh>
        </group>
        {/* right leaf */}
        <group rotation={[0, -BOOK_OPEN, 0]}>
          <mesh position={[BOOK_W / 2, 0, 0]} material={mats.right}>
            <planeGeometry args={[BOOK_W, BOOK_H]} />
          </mesh>
          <mesh position={[BOOK_W / 2, 0, -0.004]} rotation={[0, Math.PI, 0]} material={mats.cover}>
            <planeGeometry args={[BOOK_W, BOOK_H]} />
          </mesh>
        </group>
      </group>
      {/* soft glowing ring underneath */}
      <mesh position={[0, -0.6, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.5, 0.56, 48]} />
        <meshBasicMaterial
          ref={ringMatRef}
          color="#ffd9a0"
          transparent
          opacity={0.4}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
