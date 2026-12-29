'use client';

import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { metreUV, slab } from '../build';
import { pbr, smooth, spring } from '../materials';
import { OPENING } from '../layout';
import { rt } from '../store';

/** MANVESH as a row of cast-bronze monuments. Plain, upright letterforms; the metal does the talking. */
const H = 4.4;
const T = 0.76;

const from = (pts: [number, number][]) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

function M() {
  const w = 3.7;
  return { p: from([[0, 0], [0, H], [0.92, H], [w / 2, 1.75], [w - 0.92, H], [w, H], [w, 0], [w - T, 0], [w - T, 2.85], [w / 2 + 0.33, 0.85], [w / 2 - 0.33, 0.85], [T, 2.85], [T, 0]]), w };
}
function A() {
  const w = 3.3;
  const k = 0.261;
  const p = from([[0, 0], [1.15, H], [2.15, H], [w, 0], [w - 0.82, 0], [w - 0.82 - k * 0.92, 0.92], [0.82 + k * 0.92, 0.92], [0.82, 0]]);
  p.holes.push(new THREE.Path([new THREE.Vector2(0.82 + k * 1.62, 1.62), new THREE.Vector2(w - 0.82 - k * 1.62, 1.62), new THREE.Vector2(w / 2, 3.18)]));
  return { p, w };
}
function N() {
  const w = 3.05;
  return { p: from([[0, 0], [0, H], [0.88, H], [w - T, 1.4], [w - T, H], [w, H], [w, 0], [w - 0.88, 0], [T, 3], [T, 0]]), w };
}
/** The V is where the name tears: two halves that share one ragged edge. */
const VW = 3.3;
const TEAR: [number, number][] = [[0, 1.35], [-0.06, 1.22], [0.09, 1.08], [-0.03, 0.95], [0.12, 0.8], [0.02, 0.66], [-0.11, 0.55], [0.05, 0.4], [-0.05, 0.27], [0.07, 0.13], [-0.02, 0]];
const tear = TEAR.map(([x, y]) => [VW / 2 + x, y] as [number, number]);
function VLeft() {
  return { p: from([[0, H], [0.86, H], ...tear, [VW / 2 - 0.5, 0]]), w: VW };
}
function VRight() {
  return { p: from([[VW, H], [VW - 0.86, H], ...tear, [VW / 2 + 0.5, 0]]), w: VW };
}
/** The raw face inside the tear, hot for a moment after it opens. */
function ember() {
  const pos: number[] = [];
  for (let i = 0; i < tear.length - 1; i++) {
    const [ax, ay] = tear[i];
    const [bx, by] = tear[i + 1];
    const z = DEPTH / 2 - 0.03;
    pos.push(ax, ay, z, bx, by, z, ax, ay, -z, ax, ay, -z, bx, by, z, bx, by, -z);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).translate(-VW / 2, 0, 0);
}
/** How far each half of the name slides aside. */
const PART = 2.55;
function E() {
  const w = 2.5;
  const m = (H - T) / 2;
  return { p: from([[0, 0], [0, H], [w, H], [w, H - T], [T, H - T], [T, m + T], [w - 0.22, m + T], [w - 0.22, m], [T, m], [T, T], [w, T], [w, 0]]), w };
}
function S() {
  const t = 0.8, r = (H - t) / 4, w = 2 * r + t;
  const line: [number, number, number][] = []; // x, y, heading of the outward normal
  const arc = (cy: number, a0: number, a1: number, flip: number) => {
    for (let i = 0; i <= 26; i++) {
      const a = a0 + ((a1 - a0) * i) / 26;
      line.push([w / 2 + Math.cos(a) * r, cy + Math.sin(a) * r, flip > 0 ? a : a + Math.PI]);
    }
  };
  arc(H - t / 2 - r, 0.12, Math.PI * 1.5, 1);
  arc(t / 2 + r, Math.PI / 2, -Math.PI + 0.12, -1);
  const side = (k: number) =>
    line.map(([x, y, a]) => new THREE.Vector2(x + Math.cos(a) * k, y + Math.sin(a) * k));
  return { p: new THREE.Shape([...side(t / 2), ...side(-t / 2).reverse()]), w };
}
function Hh() {
  const w = 3.0;
  const m = (H - T) / 2;
  return { p: from([[0, 0], [0, H], [T, H], [T, m + T], [w - T, m + T], [w - T, H], [w, H], [w, 0], [w - T, 0], [w - T, m], [T, m], [T, 0]]), w };
}

const GAP = 0.42;
const DEPTH = 0.92;

export default function Letters() {
  const letters = useMemo(() => {
    const defs = [
      M(),
      A(),
      N(),
      VLeft(),
      VRight(),
      E(),
      S(),
      Hh(),
    ];
    // lay out so the notch of the V sits exactly on the camera path (x = 0)
    const before = defs.slice(0, 3).reduce((a, d) => a + d.w + GAP, 0) + defs[3].w / 2;
    let x = -before;
    return defs.map((d, i) => {
      const half = i === 3 || i === 4;
      const geo = metreUV(slab(d.p, DEPTH, half ? 0.008 : 0.03));
      geo.translate(-d.w / 2, 0, 0);
      const cx = x + d.w / 2;
      if (i !== 3) x += d.w + GAP; // both halves of the V stand in the same place
      return { geo, x: cx, side: i < 4 ? -1 : 1, half };
    });
  }, []);

  const bronze = useMemo(() => pbr('bronze', { bump: 0.8 }), []);
  const hot = useMemo(() => ({ geo: ember(), mat: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: '#000' }) }), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const st = useRef(letters.map(() => ({ r: 0, vr: 0, turns: 0, hover: 0 })));

  useFrame((_, dt) => {
    if (rt.p > 0.14) return;
    // it cracks at the end of the opening shot, then opens as you walk up to it
    const crack = rt.reduced ? 0 : smooth(OPENING - 0.9, OPENING - 0.2, rt.open) * 0.022;
    const open = Math.max(crack, smooth(0.008, 0.052, rt.p));
    const strain = open > 0.001 && open < 0.98 && !rt.reduced ? Math.sin(rt.time * 43) * 0.006 * (1 - open) : 0;
    const heat = smooth(0.004, 0.022, open) * Math.exp(-open * 6.5) * 9;
    hot.mat.visible = heat > 0.03;
    hot.mat.color.setRGB(heat, heat * 0.26, heat * 0.05);
    refs.current.forEach((m, i) => {
      if (!m) return;
      const s = st.current[i];
      const l = letters[i];
      [s.r, s.vr] = spring(s.r, s.vr, s.turns * Math.PI * 2 + s.hover * 0.16, 5, 4.5, dt);
      m.position.x = l.x + l.side * open * PART + strain;
      m.rotation.y = s.r;
      m.rotation.z = l.half ? -l.side * open * 0.05 : 0;
    });
  });

  const turn = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 8 || rt.p > 0.02) return;
    e.stopPropagation();
    if (letters[i].half) return; // the torn halves only move together
    st.current[i].turns += 1;
  };

  return (
    <group>
      {letters.map((l, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m;
          }}
          geometry={l.geo}
          material={bronze}
          position={[l.x, 0, 0]}
          castShadow
          receiveShadow
          onClick={turn(i)}
          onPointerOver={() => {
            if (rt.p > 0.02 || l.half) return;
            st.current[i].hover = 1;
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            st.current[i].hover = 0;
            document.body.style.cursor = '';
          }}
        >
          {l.half && <mesh geometry={hot.geo} material={hot.mat} position={[-l.side * 0.004, 0, 0]} />}
        </mesh>
      ))}
    </group>
  );
}

