'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { architecture } from '../materials';
import { Builder, circleHole, rectHole, slab, wallShape } from '../build';
import { GALLERY_Z, PALETTE, PAV, PAVILIONS, PIER_END_Z, TOWER_Z, type PavilionSpec } from '../layout';
import type { Textures } from '../textures';

const { bone, salmon, coral, rosa, marigold, cobalt, teal, plum } = PALETTE;
const FLOOR = '#ffc9b0';
const BASE = -1.4; // foundations run below the waterline

function floor(b: Builder, color: string, x0: number, x1: number, z0: number, z1: number, top = 0) {
  b.box(color, (x0 + x1) / 2, BASE, (z0 + z1) / 2, Math.abs(x1 - x0), top - BASE, Math.abs(z1 - z0));
}

/** Tall slim cypress and a flowering ball tree: the only organic shapes, so they carry the scale. */
function cypress(b: Builder, x: number, z: number, h: number) {
  b.cyl('#5b3140', x, 0, z, 0.09, 0.7, 10);
  b.ball('#1d6b58', x, 0.5 + h / 2, z, h * 0.15, 3.35);
}
function bloom(b: Builder, x: number, z: number, h: number, color: string = rosa, y = 0) {
  b.cyl('#5b3140', x, y, z, 0.1, h, 10);
  b.ball(color, x, y + h + 0.55, z, 1.05, 0.88);
  b.ball(color, x + 0.7, y + h + 0.15, z + 0.3, 0.68, 0.88);
  b.ball(color, x - 0.6, y + h + 0.25, z - 0.35, 0.74, 0.88);
}

function hero(b: Builder) {
  floor(b, FLOOR, -13.5, 12, -4, 4.5);
  floor(b, FLOOR, -12.3, 10.8, 4.5, 5.6, -0.2);
  floor(b, FLOOR, -11.1, 9.6, 5.6, 6.7, -0.38);
  // screens behind the name
  b.box(cobalt, -17.5, BASE, -8, 7, 9.4, 0.7);
  b.add(slab(wallShape(9, 7.2, { x: 1.2, w: 3.2, h: 5.2 }), 0.7), marigold, 15.8, -0.55, -9.5);
  floor(b, salmon, -21, -14, -8, -4, -0.3);
  floor(b, salmon, 11, 20, -9, -5, -0.3);
  cypress(b, -12.6, -3.1, 6.2);
  cypress(b, 17.6, -7.4, 7.2);
  cypress(b, 12.4, -7.6, 5.2);
  b.ball(coral, 15.2, 0.35, -6.4, 0.68);
}

function about(b: Builder) {
  floor(b, FLOOR, -2.7, 2.7, -4, -24);
  floor(b, FLOOR, -5.5, 8.5, -24, -37);
  // colonnade
  for (let i = 0; i < 6; i++) b.cyl(bone, -4.6, i < 4 ? BASE : 0, -9 - i * 4.4, 0.42, i < 4 ? 6.4 - BASE - 1 : 5.4);
  b.box(coral, -4.6, 5.4, -20, 1.15, 0.75, 24);
  // the court behind the book
  b.box(teal, 4.2, 0, -36.4, 8.6, 6.4, 0.6);
  b.add(slab(wallShape(6.5, 4.4), 0.5), salmon, 8.4, 0, -32.6, -Math.PI / 2);
  b.box(plum, 3.3, 0, -30.5, 7.2, 0.5, 1.9);
  bloom(b, 7.4, -27.6, 1.5, '#ff6f91');
  b.ball(marigold, -3.6, 0.7, -33.5, 0.7);
}

const GATES = [
  { z: -41, color: rosa, door: { x: 0, w: 4.4, h: 5.2 }, h: 7.4 },
  { z: -59.6, color: salmon, circle: true, h: 7.8 },
  { z: -77.6, color: bone, door: { x: 0, w: 4.2, h: 5.6, round: false }, h: 7.2 },
  { z: -95.6, color: cobalt, door: { x: 0, w: 4.6, h: 5.8 }, h: 8 },
];

export const QUOTE_SPOTS = GATES.map((g, i) => ({ z: g.z, side: i === 0 ? -1 : -PAVILIONS[i - 1].side }));

function gate(b: Builder, g: (typeof GATES)[number]) {
  if (g.circle) {
    const s = wallShape(18, g.h);
    s.holes.push(circleHole(0, 2.75, 2.7));
    b.add(slab(s, 0.8), g.color, 0, 0, g.z);
  } else {
    b.add(slab(wallShape(18, g.h, g.door), 0.8), g.color, 0, 0, g.z);
  }
  b.box(g.color, -6, BASE, g.z, 6, -BASE, 0.8);
  b.box(g.color, 6, BASE, g.z, 6, -BASE, 0.8);
}

function pavilion(b: Builder, v: PavilionSpec) {
  const { w, d, h, doorW, doorH, doorShift } = PAV;
  const t = 0.35;
  const doorX = -doorShift * v.side;
  b.within(v.x, 0, v.z, (-Math.PI / 2) * v.side, () => {
    // foundation and floor
    b.box(FLOOR, 0, BASE, 0, w + 0.8, -BASE, d + 0.8);
    b.box(FLOOR, 0, BASE, d / 2 + 1.5, w + 0.8, -BASE, 2.4);
    const front = wallShape(w, h, { x: doorX, w: doorW, h: doorH });
    const winX = 2.2 * v.side;
    if (v.index === 0) front.holes.push(circleHole(winX, 4.55, 0.85));
    if (v.index === 1) for (let i = 0; i < 4; i++) front.holes.push(rectHole(winX - 1.2 + i * 0.8, 4.5, 0.32, 1.9));
    if (v.index === 2) for (let i = 0; i < 4; i++) front.holes.push(rectHole(winX - 0.6 + (i % 2) * 1.2, 4 + Math.floor(i / 2) * 1.2, 0.86, 0.86));
    if (v.index === 3) for (let i = 0; i < 3; i++) front.holes.push(circleHole(winX - 1.35 + i * 1.35, 4.5, 0.48));
    b.add(slab(front, t), v.wall, 0, 0, d / 2 - t / 2);
    // side walls, one lower so the sun gets in
    b.box(v.wall, -w / 2 + t / 2, 0, -t / 2, t, h, d - t);
    b.box(v.wall, w / 2 - t / 2, 0, -t / 2, t, h - 1.6, d - t);
    // tall back wall with a slot of open sky
    const back = wallShape(w - t * 2, h + 1.6);
    back.holes.push(rectHole(-2.6 * v.side, 3.6, 1, 5.4));
    b.add(slab(back, t), v.back, 0, 0, -d / 2 + t / 2);
    // plinth and bench
    b.cyl(bone, 0, 0, 0, 1.25, 0.7, 56);
    b.box(v.back, 0, 0, -d / 2 + 0.8, w - 1.2, 0.45, 0.8);
  });
  // planting stands on its own islet across the water, clear of the way in
  const far = -v.side * 8.6;
  b.cyl(FLOOR, far, BASE, v.z - 1.5, 2.3, -BASE - 0.25, 48);
  if (v.index % 2 === 0) {
    cypress(b, far - 0.7, v.z - 1.9, 6.4);
    cypress(b, far + 0.7, v.z - 1, 4.6);
    b.ball(v.back, v.side * 4.3, 0.55, v.z - 6, 0.55);
  } else {
    bloom(b, far, v.z - 1.4, 2, v.index === 1 ? rosa : coral, -0.25);
    cypress(b, v.side * 4.4, v.z - 6, 4.8);
  }
}

export const FRAMES = [
  { x: -5.6, z: GALLERY_Z + 1.2, rotY: 0.92 },
  { x: 5.6, z: GALLERY_Z + 1.2, rotY: -0.92 },
];

function gallery(b: Builder) {
  floor(b, FLOOR, -8.4, 8.4, -116.5, -130);
  FRAMES.forEach((f, i) => {
    b.within(f.x, 0, f.z, f.rotY, () => {
      b.box(i ? cobalt : coral, 0, 0, -0.35, 7.4, 5.2, 0.6);
      for (const s of [-1, 1]) b.box(bone, s * 1.75, 0.95, 0, 2.86, 3.62, 0.16);
    });
  });
}

function skills(b: Builder) {
  floor(b, FLOOR, -2.7, 2.7, -130, -141);
  floor(b, FLOOR, -9.4, 9.4, -141, -146);
  cypress(b, -8.4, -142.6, 5.6);
  cypress(b, 8.4, -142.6, 6.4);
  bloom(b, -11.2, -150, 2.4, coral, -0.6);
  floor(b, plum, -12.6, -9.8, -148.4, -151.6, -0.35);
}

export const WINDOW = { w: 2.7, h: 2.35, xs: [-4.1, 0, 4.1], ys: [11.2, 8.25, 5.3] };

export function archWindow(w: number, h: number) {
  const s = new THREE.Shape();
  const r = w / 2;
  s.moveTo(-r, 0);
  s.lineTo(r, 0);
  s.lineTo(r, h - r * 0.8);
  s.absellipse(0, h - r * 0.8, r, r * 0.8, 0, Math.PI, false, 0);
  s.closePath();
  return s;
}

function tower(b: Builder) {
  floor(b, plum, -9.5, 9.5, TOWER_Z + 6, TOWER_Z - 5);
  floor(b, plum, -2.7, 2.7, -156, TOWER_Z + 6);
  const face = wallShape(14.4, 14.6, { x: 0, w: 4.8, h: 4.4 });
  for (const x of WINDOW.xs)
    for (const y of WINDOW.ys) {
      const pts = archWindow(WINDOW.w, WINDOW.h).getPoints(18).map((p) => new THREE.Vector2(p.x + x, p.y + y));
      face.holes.push(new THREE.Path(pts.reverse()));
    }
  b.add(slab(face, 0.8), rosa, 0, 0, TOWER_Z + 1.6);
  b.add(slab(wallShape(14.4, 14.6, { x: 0, w: 4.8, h: 4.4 }), 2.6), rosa, 0, 0, TOWER_Z - 0.6);
  b.box(cobalt, -8.6, 0, TOWER_Z - 0.6, 2.8, 8.4, 3.4);
  b.box(marigold, 8.4, 0, TOWER_Z - 0.6, 2.4, 5.4, 3.4);
  b.ball(coral, 8.4, 6.3, TOWER_Z - 0.6, 0.9);
  bloom(b, -7.6, TOWER_Z + 3.6, 1.7, '#ff6f91');
}

function pier(b: Builder) {
  floor(b, plum, -1.9, 1.9, TOWER_Z - 5, PIER_END_Z + 6);
  b.cyl(plum, 0, BASE, PIER_END_Z + 3, 5.2, -BASE, 72);
  b.cyl(rosa, 0, 0, PIER_END_Z + 3, 4, 0.12, 72);
  b.add(slab(wallShape(8.6, 9.6, { x: 0, w: 5.4, h: 8 }), 0.8), salmon, 0, 0.1, PIER_END_Z);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.cyl(bone, s * 1.6, 0, -193 - i * 2.2, 0.11, 0.55, 14);
}

const plane = new THREE.PlaneGeometry(1, 1);

export default function Architecture({ tex }: { tex: Textures }) {
  const chunks = useMemo(() => {
    const make = (fn: (b: Builder) => void) => {
      const b = new Builder();
      fn(b);
      return b.build();
    };
    return [
      make(hero),
      make(about),
      ...PAVILIONS.map((v, i) =>
        make((b) => {
          floor(b, FLOOR, -2.7, 2.7, i === 0 ? -37 : v.z + 10, i === PAVILIONS.length - 1 ? -116.5 : v.z - 8);
          pavilion(b, v);
          if (GATES[i]) gate(b, GATES[i]);
        })
      ),
      make(gallery),
      make(skills),
      make(tower),
      make(pier),
    ];
  }, []);

  const decals = useMemo(() => {
    const flat = (map: THREE.Texture) =>
      new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    return {
      // slightly self-lit, so a title still reads when its wall falls into shade
      titles: tex.titles.map((map) => {
        const m = flat(map);
        m.emissiveMap = map;
        m.emissive.set('#ffffff');
        m.emissiveIntensity = 0.42;
        return m;
      }),
      quotes: tex.quotes.map(flat),
      art: tex.art.map((map) => new THREE.MeshLambertMaterial({ map })),
    };
  }, [tex]);

  return (
    <group>
      {chunks.map((g, i) => (
        <mesh key={i} geometry={g} material={architecture} castShadow receiveShadow />
      ))}

      {/* room titles, painted on each facade */}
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
        <mesh
          key={i}
          geometry={plane}
          material={decals.quotes[i]}
          position={[q.side * 5.45, 3.1, q.z + 0.415]}
          scale={[4.8, 4.8, 1]}
          receiveShadow
        />
      ))}

      {FRAMES.map((f, i) => (
        <group key={i} position={[f.x, 0, f.z]} rotation={[0, f.rotY, 0]}>
          {[-1, 1].map((s, j) => (
            <mesh key={s} geometry={plane} material={decals.art[i * 2 + j]} position={[s * 1.75, 2.76, 0.085]} scale={[2.55, 3.4, 1]} receiveShadow />
          ))}
        </group>
      ))}
    </group>
  );
}
