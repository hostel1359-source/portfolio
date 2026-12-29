'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { buildMaterials, pbr } from '../materials';
import { Builder, circleHole, rectHole, slab, wallShape, type Chunk } from '../build';
import { GALLERY_Z, PAV, PAVILIONS, PIER_END_Z, TOWER_Z, type PavilionSpec } from '../layout';
import type { Textures } from '../textures';

const BASE = -1.9; // foundations run below the waterline
const PALE = 'concrete#e6dfd4';
const DARK = 'concrete#77736e';
const BLACK = 'steel#1b1c1e';

export interface Plant {
  kind: 'olive' | 'cypress' | 'grass';
  x: number;
  y: number;
  z: number;
  s: number;
}

let plants: Plant[] = [];
const plant = (kind: Plant['kind'], x: number, z: number, s = 1, y = 0) => plants.push({ kind, x, y, z, s });

/** A bed of grasses, scattered but repeatable. */
function bed(x0: number, x1: number, z0: number, z1: number, n: number, y = 0, s = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.abs(Math.sin((i + 1) * 12.9898 + x0 * 3.1 + z0) * 43758.5) % 1;
    const b = Math.abs(Math.sin((i + 1) * 78.233 + z0 * 1.7) * 24634.6) % 1;
    plant('grass', x0 + (x1 - x0) * a, z0 + (z1 - z0) * b, s * (0.75 + 0.5 * Math.abs(Math.sin(i * 5.1))), y);
  }
}

/** Polished paving on a concrete body, with a shadow line under the lip. */
function terrace(b: Builder, x0: number, x1: number, z0: number, z1: number, top = 0) {
  const x = (x0 + x1) / 2;
  const z = (z0 + z1) / 2;
  const w = Math.abs(x1 - x0);
  const d = Math.abs(z1 - z0);
  b.box('floor', x, top - 0.14, z, w, 0.14, d);
  b.box(DARK, x, BASE, z, w - 0.16, top - 0.14 - BASE, d - 0.16);
}

/** Low planter: weathered steel edge, dark soil. */
function planter(b: Builder, x: number, z: number, w: number, d: number, h = 0.42, y = 0) {
  b.box('corten', x, y, z, w, h, d);
  b.box('concrete#2b2622', x, y + h - 0.05, z, w - 0.08, 0.06, d - 0.08);
}

function hero(b: Builder) {
  // long enough for both halves of the name to slide apart on
  terrace(b, -16.4, 14.9, -4, 4.5);
  terrace(b, -15.6, 14.1, 4.5, 5.5, -0.16);
  terrace(b, -14.8, 13.3, 5.5, 6.5, -0.32);
  b.box('glow', -0.75, -0.09, 4.53, 29.2, 0.018, 0.02);
  b.box('glow', -0.75, -0.25, 5.53, 27.6, 0.018, 0.02);
  // screens behind the name
  b.box('concrete', -17.4, BASE, -8.6, 6.4, 9.6, 0.9);
  const screen = wallShape(8.6, 7.6);
  screen.holes.push(rectHole(-1.6, 3.4, 0.9, 5.2), rectHole(0.4, 3.4, 0.9, 5.2), rectHole(2.4, 3.4, 0.9, 5.2));
  b.add(slab(screen, 0.8), 'travertine', 16.4, -0.62, -10.2);
  terrace(b, -21, -13.8, -9, -3.6, -0.1);
  terrace(b, 11.4, 21, -10.4, -4.6, -0.1);
  planter(b, -16.6, -6.4, 4.6, 1.8, 0.42, -0.1);
  planter(b, 15.4, -7.4, 5.4, 1.8, 0.42, -0.1);
  plant('olive', -17.4, -6.4, 1.35, 0.25);
  plant('cypress', -14.9, -6.7, 1.22, 0.25);
  plant('cypress', 17.4, -7.6, 1.42, 0.25);
  plant('cypress', 15.9, -7.3, 1.12, 0.25);
  plant('olive', 13.6, -7.2, 1.05, 0.25);
  bed(-18.7, -14.5, -7.1, -5.7, 26, 0.3);
  bed(12.9, 17.9, -8.1, -6.7, 28, 0.3);
}

function about(b: Builder) {
  terrace(b, -2.7, 2.7, -4, -24);
  terrace(b, -5.8, 8.8, -24, -37);
  // colonnade: square piers, a deep beam, fins that comb the light
  for (let i = 0; i < 6; i++) b.box('travertine', -4.5, i < 4 ? BASE : 0, -9 - i * 4.4, 0.5, (i < 4 ? -BASE : 0) + 4.9, 0.5);
  b.box('concrete', -4.5, 4.9, -20, 0.62, 0.55, 24.6);
  for (let i = 0; i < 40; i++) b.box('wood', -3.9, 5.02, -8.1 - i * 0.61, 2.6, 0.24, 0.07);
  // the court behind the book
  b.box('corten', 4.2, 0, -36.4, 9, 5.8, 0.5);
  b.add(slab(wallShape(7, 4.4, { x: 0.6, w: 2.2, h: 3.2 }), 0.6), 'concrete', 8.6, 0, -32.6, -Math.PI / 2);
  b.box('steel#151617', 3.3, 0, -30.5, 7.4, 0.08, 2.1);
  b.box('travertine#d8cfc2', 3.3, 0.08, -30.5, 7.2, 0.42, 1.9);
  b.box('glow', 3.3, 0.02, -29.42, 7.2, 0.03, 0.02);
  planter(b, 7.3, -27.2, 2, 2);
  plant('olive', 7.3, -27.2, 1.0, 0.36);
  bed(6.5, 8.1, -28, -26.4, 12, 0.36, 0.8);
  planter(b, -4.9, -33.6, 1.1, 5.4);
  bed(-5.3, -4.5, -36, -31.2, 24, 0.36);
  b.box('wood', -2.9, 0.4, -33.6, 0.6, 0.09, 3);
  for (const z of [-34.6, -32.6]) b.box(BLACK, -2.9, 0, z, 0.5, 0.4, 0.05);
}

const GATES: { z: number; finish: string; w: number; h: number; kind: 'portal' | 'ring' | 'fins' | 'arch' }[] = [
  { z: -41, finish: PALE, w: 4.2, h: 6.4, kind: 'portal' },
  { z: -59.6, finish: 'travertine', w: 0, h: 6.7, kind: 'ring' },
  { z: -77.6, finish: 'corten', w: 4, h: 6.2, kind: 'portal' },
  { z: -95.6, finish: DARK, w: 4.4, h: 6.7, kind: 'arch' },
];

export const QUOTE_SPOTS = GATES.map((g, i) => ({ z: g.z, side: i === 0 ? -1 : -PAVILIONS[i - 1].side, light: i > 1 }));

function gate(b: Builder, g: (typeof GATES)[number]) {
  const t = 1;
  const W = 17;
  let s: THREE.Shape;
  if (g.kind === 'ring') {
    s = wallShape(W, g.h);
    s.holes.push(circleHole(0, 2.72, 2.68));
  } else s = wallShape(W, g.h, { x: 0, w: g.w, h: g.kind === 'arch' ? 5.4 : 4.7, round: g.kind === 'arch' });
  b.add(slab(s, t, 0.02, 64), g.finish, 0, 0, g.z);
  // thin metal reveal around the opening
  if (g.kind === 'ring') {
    const r = new THREE.Shape();
    r.absarc(0, 2.72, 2.7, 0, Math.PI * 2, false);
    r.holes.push(circleHole(0, 2.72, 2.62));
    b.add(slab(r, t + 0.08, 0.006, 72), 'bronze', 0, 0, g.z);
  } else if (g.kind === 'portal') {
    for (const k of [-1, 1]) b.box(BLACK, k * (g.w / 2 - 0.02), 0, g.z, 0.05, 4.7, t + 0.08);
    b.box(BLACK, 0, 4.66, g.z, g.w, 0.05, t + 0.08);
  }
  for (const k of [-1, 1]) {
    b.box(DARK, k * 5.7, BASE, g.z, 5.8, -BASE, t);
    b.box('concrete#3a3835', k * (W / 4 + 1.3), 0, g.z, W / 2 - 2.9, 0.09, t + 0.05);
  }
}

function pavilion(b: Builder, v: PavilionSpec) {
  const { w, d, h, doorW, doorH, doorShift } = PAV;
  const t = 0.42;
  const doorX = -doorShift * v.side;
  b.within(v.x, 0, v.z, (-Math.PI / 2) * v.side, () => {
    b.box(DARK, 0, BASE, 0, w + 0.6, -BASE - 0.12, d + 0.6);
    b.box('floor', 0, -0.12, 0, w + 0.8, 0.12, d + 0.8);
    b.box(DARK, 0, BASE, d / 2 + 1.4, w + 0.6, -BASE - 0.12, 2.2);
    b.box('floor', 0, -0.12, d / 2 + 1.5, w + 0.8, 0.12, 2.4);
    const front = wallShape(w, h, { x: doorX, w: doorW, h: doorH });
    const winX = 2.2 * v.side;
    if (v.index === 0) front.holes.push(rectHole(winX, 4.35, 3.4, 0.7));
    if (v.index === 1) for (let i = 0; i < 6; i++) front.holes.push(rectHole(winX - 1.5 + i * 0.6, 4.35, 0.26, 1.3));
    if (v.index === 2) front.holes.push(rectHole(winX - 0.9, 4.35, 1.2, 1.2), rectHole(winX + 0.9, 4.35, 1.2, 1.2));
    if (v.index === 3) front.holes.push(rectHole(winX, 4.7, 4, 0.34), rectHole(winX, 4.1, 4, 0.34));
    b.add(slab(front, t), v.wall, 0, 0, d / 2 - t / 2);
    // side walls stop short of the roof on one side, so light slides in
    b.box(v.wall, -w / 2 + t / 2, 0, -t / 2, t, h, d - t);
    b.box(v.wall, w / 2 - t / 2, 0, -t / 2, t, h - 1.2, d - t);
    for (const z of [-2.9, 0, 2.9]) b.box(BLACK, w / 2 - t / 2, h - 1.2, z, 0.1, 1.2, 0.1);
    const back = wallShape(w - t * 2, h);
    back.holes.push(rectHole(-2.6 * v.side, 2.9, 0.8, 4.6));
    b.add(slab(back, t), v.back, 0, 0, -d / 2 + t / 2);
    // roof slab with one big opening to the sky
    const roof = new THREE.Shape();
    const rw = w / 2 + 0.55;
    const rd = d / 2 + 0.55;
    roof.moveTo(-rw, -rd);
    roof.lineTo(rw, -rd);
    roof.lineTo(rw, rd);
    roof.lineTo(-rw, rd);
    roof.closePath();
    roof.holes.push(rectHole(0, 0, 5.6, 5));
    b.add(slab(roof, 0.3).rotateX(-Math.PI / 2), PALE, 0, h + 0.15, 0);
    // round plinth, bench, wall light
    b.cyl(BLACK, 0, 0, 0, 1.16, 0.06, 72);
    b.cyl('travertine#e4dccf', 0, 0.06, 0, 1.25, 0.6, 96);
    b.box('wood', 0.6, 0.38, -d / 2 + 0.95, w - 3, 0.09, 0.62);
    b.box(BLACK, 0.6, 0, -d / 2 + 0.95, w - 3.6, 0.38, 0.3);
    // threshold
    b.box('bronze', doorX, 0, d / 2 - t / 2, doorW, 0.012, t + 0.1);
  });
  // planting stands on its own islet across the water, clear of the way in
  const far = -v.side * 8.8;
  b.cyl(DARK, far, BASE, v.z - 1.5, 2.3, -BASE - 0.2, 72);
  b.cyl('corten', far, BASE, v.z - 1.5, 2.34, -BASE - 0.1, 72);
  b.cyl('concrete#2b2622', far, -0.12, v.z - 1.5, 2.28, 0.05, 72);
  if (v.index % 2 === 0) {
    plant('cypress', far - 0.8, v.z - 2.1, 1.35, -0.1);
    plant('cypress', far + 0.75, v.z - 0.9, 1.05, -0.1);
  } else plant('olive', far, v.z - 1.5, 1.35, -0.1);
  bed(far - 1.5, far + 1.5, v.z - 3, v.z, 26, -0.08);
  // a strip of grasses where the path meets the building
  planter(b, v.side * 4.3, v.z - 6.8, 1.6, 2.6);
  bed(v.side * 4.3 - 0.6, v.side * 4.3 + 0.6, v.z - 7.9, v.z - 5.7, 16, 0.36, 0.9);
}

export const FRAMES = [
  { x: -5.6, z: GALLERY_Z + 1.2, rotY: 0.92 },
  { x: 5.6, z: GALLERY_Z + 1.2, rotY: -0.92 },
];

function gallery(b: Builder) {
  terrace(b, -9, 9, -116.5, -130);
  FRAMES.forEach((f) => {
    b.within(f.x, 0, f.z, f.rotY, () => {
      b.box(PALE, 0, 0, -0.35, 7.8, 5, 0.6);
      b.box('concrete#3a3835', 0, 0, -0.35, 7.82, 0.09, 0.64);
      for (const s of [-1, 1]) {
        b.box(BLACK, s * 1.8, 0.96, -0.01, 2.78, 3.62, 0.1);
        b.box(BLACK, s * 1.8, 4.72, 0.14, 1.5, 0.05, 0.07);
        b.box('glow', s * 1.8, 4.705, 0.14, 1.4, 0.014, 0.04);
      }
    });
  });
  planter(b, -7.9, -128.6, 1.4, 2);
  planter(b, 7.9, -128.6, 1.4, 2);
  bed(-8.4, -7.4, -129.4, -127.8, 14, 0.36);
  bed(7.4, 8.4, -129.4, -127.8, 14, 0.36);
}

function skills(b: Builder) {
  terrace(b, -2.7, 2.7, -130, -141);
  terrace(b, -9.6, 9.6, -141, -146);
  planter(b, -8.5, -142.7, 1.7, 2);
  planter(b, 8.5, -142.7, 1.7, 2);
  plant('cypress', -8.5, -142.7, 1.2, 0.36);
  plant('cypress', 8.5, -142.7, 1.34, 0.36);
  bed(-9.2, -7.8, -143.5, -141.9, 12, 0.36);
  bed(7.8, 9.2, -143.5, -141.9, 12, 0.36);
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) bollard(b, k * 2.4, -131.6 - i * 2.8);
}

export const WINDOW = { w: 3, h: 2.2, xs: [-4.1, 0, 4.1], ys: [11.1, 8.1, 5.1] };

function bollard(b: Builder, x: number, z: number, y = 0) {
  b.box(BLACK, x, y, z, 0.1, 0.62, 0.1);
  b.box('glow', x, y + 0.5, z, 0.105, 0.05, 0.105);
}

function tower(b: Builder) {
  terrace(b, -9.8, 9.8, TOWER_Z + 6, TOWER_Z - 5);
  terrace(b, -2.7, 2.7, -146, TOWER_Z + 6);
  const door = { x: 0, w: 4.8, h: 4.1 };
  const face = wallShape(14.4, 14.4, door);
  for (const x of WINDOW.xs) for (const y of WINDOW.ys) face.holes.push(rectHole(x, y + WINDOW.h / 2, WINDOW.w, WINDOW.h));
  b.add(slab(face, 0.9), 'concrete#b9b2a8', 0, 0, TOWER_Z + 1.6);
  b.add(slab(wallShape(14.4, 14.4, door), 2.6), 'concrete#b9b2a8', 0, 0, TOWER_Z - 0.6);
  for (const x of WINDOW.xs)
    for (const y of WINDOW.ys) {
      // slim steel sash in each opening
      for (const k of [-1, 1]) b.box(BLACK, x + k * (WINDOW.w / 2 - 0.04), y, TOWER_Z + 1.5, 0.08, WINDOW.h, 0.12);
      b.box(BLACK, x, y, TOWER_Z + 1.5, WINDOW.w, 0.07, 0.12);
      b.box(BLACK, x, y + WINDOW.h - 0.07, TOWER_Z + 1.5, WINDOW.w, 0.07, 0.12);
    }
  b.box('corten', -8.7, 0, TOWER_Z - 0.4, 3, 8.2, 3.6);
  b.box('travertine', 8.6, 0, TOWER_Z - 0.4, 2.8, 5.2, 3.6);
  b.box('glow', 0, 4.06, TOWER_Z + 1.9, 4.7, 0.03, 0.05);
  planter(b, -6.2, TOWER_Z + 4.4, 5, 1.3);
  planter(b, 6.2, TOWER_Z + 4.4, 5, 1.3);
  plant('olive', -7, TOWER_Z + 4.4, 1.1, 0.36);
  plant('cypress', 7.4, TOWER_Z + 4.4, 1.15, 0.36);
  bed(-8.5, -3.9, TOWER_Z + 3.9, TOWER_Z + 4.9, 24, 0.36);
  bed(3.9, 8.5, TOWER_Z + 3.9, TOWER_Z + 4.9, 24, 0.36);
  for (const k of [-1, 1]) for (let i = 0; i < 7; i++) bollard(b, k * 2.4, -157.5 - i * 3.2);
}

function pier(b: Builder) {
  terrace(b, -1.9, 1.9, TOWER_Z - 5, PIER_END_Z + 6);
  b.cyl(DARK, 0, BASE, PIER_END_Z + 3, 5.1, -BASE - 0.14, 96);
  b.cyl('floor', 0, -0.14, PIER_END_Z + 3, 5.2, 0.14, 96);
  b.add(slab(wallShape(8.4, 9.4, { x: 0, w: 5.4, h: 8, round: true }), 1.1, 0.02, 72), 'travertine', 0, 0, PIER_END_Z);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) bollard(b, s * 1.65, -193 - i * 2.2);
}

let built: { chunks: Chunk[]; plants: Plant[] } | null = null;

/** The whole site, built once: merged geometry per stretch and finish, plus where everything grows. */
export function site() {
  if (built) return built;
  plants = [];
  const make = (fn: (b: Builder) => void) => {
    const b = new Builder();
    fn(b);
    return b.build();
  };
  const chunks = [
    make(hero),
    make(about),
    ...PAVILIONS.map((v, i) =>
      make((b) => {
        terrace(b, -2.7, 2.7, i === 0 ? -37 : v.z + 10, i === PAVILIONS.length - 1 ? -116.5 : v.z - 8);
        pavilion(b, v);
        if (GATES[i]) gate(b, GATES[i]);
      })
    ),
    make(gallery),
    make(skills),
    make(tower),
    make(pier),
  ].flat();
  built = { chunks, plants };
  return built;
}

const plane = new THREE.PlaneGeometry(1, 1);

export default function Architecture({ tex }: { tex: Textures }) {
  const { chunks } = useMemo(site, []);

  const decals = useMemo(() => {
    // lettering set into the wall: takes the light of the wall, and stays legible in its shade
    const inlay = (map: THREE.Texture, lift: number) =>
      pbr(null, {
        rough: 0.5,
        extra: { map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, emissiveMap: map, emissive: new THREE.Color('#ffffff'), emissiveIntensity: lift },
      });
    return {
      titles: tex.titles.map((t, i) => inlay(t, i > 1 ? 0.1 : 0.02)),
      quotes: tex.quotes.map((t, i) => inlay(t, i > 1 ? 0.08 : 0.02)),
      art: tex.art.map((map) => pbr(null, { rough: 0.55, extra: { map, emissiveMap: map, emissive: new THREE.Color('#fff1dc'), emissiveIntensity: 0.16 } })),
    };
  }, [tex]);

  return (
    <group>
      {chunks.map(({ geo, mat }, i) => (
        <mesh
          key={i}
          geometry={geo}
          material={buildMaterials[mat]}
          castShadow={mat !== 'glow'}
          receiveShadow={mat !== 'glow'}
          onUpdate={(m) => {
            if (mat === 'floor') m.layers.set(1);
          }}
        />
      ))}

      {PAVILIONS.map((v, i) => (
        <mesh
          key={v.id}
          geometry={plane}
          material={decals.titles[i]}
          position={[v.side * (PAV.front - 0.012), 2.15, v.z + 2.1]}
          rotation={[0, (-Math.PI / 2) * v.side, 0]}
          scale={[4.6, 2.01, 1]}
          receiveShadow
        />
      ))}

      {QUOTE_SPOTS.map((q, i) => (
        <mesh key={i} geometry={plane} material={decals.quotes[i]} position={[q.side * 5.3, 2.7, q.z + 0.515]} scale={[4.6, 4.6, 1]} receiveShadow />
      ))}

      {FRAMES.map((f, i) => (
        <group key={i} position={[f.x, 0, f.z]} rotation={[0, f.rotY, 0]}>
          {[-1, 1].map((s, j) => (
            <mesh key={s} geometry={plane} material={decals.art[i * 2 + j]} position={[s * 1.8, 2.77, 0.046]} scale={[2.62, 3.49, 1]} receiveShadow />
          ))}
        </group>
      ))}
    </group>
  );
}
