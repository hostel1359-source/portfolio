'use client';

import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { slab } from '../build';
import { plaster, spring } from '../materials';
import { PALETTE } from '../layout';
import { getUI, rt } from '../store';

/** MANVESH drawn as small buildings: every counter is an arch, a slot or a window. */
const H = 4.4;

const from = (pts: [number, number][]) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

function M() {
  const w = 3.5, s = 0.68, o = (w - 3 * s) / 2, r = o / 2, top = H - 0.85;
  const p = new THREE.Shape();
  p.moveTo(0, 0);
  p.lineTo(0, H);
  p.lineTo(w - 1.3, H);
  p.absarc(w - 1.3, H - 1.3, 1.3, Math.PI / 2, 0, true);
  p.lineTo(w, 0);
  p.lineTo(w - s, 0);
  p.lineTo(w - s, top - r);
  p.absarc(w - s - r, top - r, r, 0, Math.PI, false);
  p.lineTo(w - s - o, 0);
  p.lineTo(s + o, 0);
  p.lineTo(s + o, top - r);
  p.absarc(s + r, top - r, r, 0, Math.PI, false);
  p.lineTo(s, 0);
  return { p, w };
}
function A() {
  const w = 2.9, s = 0.78, r = w / 2, ri = r - s;
  const p = new THREE.Shape();
  p.moveTo(0, 0);
  p.lineTo(0, H - r);
  p.absarc(r, H - r, r, Math.PI, 0, true);
  p.lineTo(w, 0);
  p.lineTo(w - s, 0);
  p.lineTo(w - s, 1.25);
  p.lineTo(s, 1.25);
  p.lineTo(s, 0);
  const win = new THREE.Path();
  win.moveTo(s, 2.05);
  win.lineTo(s, H - r);
  win.absarc(r, H - r, ri, Math.PI, 0, true);
  win.lineTo(w - s, 2.05);
  win.closePath();
  p.holes.push(win);
  return { p, w };
}
function N() {
  const w = 2.8, s = 0.78, r = w / 2, ri = r - s;
  const p = new THREE.Shape();
  p.moveTo(0, 0);
  p.lineTo(0, H);
  p.lineTo(r, H);
  p.absarc(r, H - r, r, Math.PI / 2, 0, true);
  p.lineTo(w, 0);
  p.lineTo(w - s, 0);
  p.lineTo(w - s, H - 0.85 - ri);
  p.absarc(r, H - 0.85 - ri, ri, 0, Math.PI, false);
  p.lineTo(s, 0);
  return { p, w };
}
function V() {
  const w = 3.3, s = 0.92;
  return { p: from([[0, H], [s, H], [w / 2, 1.35], [w - s, H], [w, H], [w / 2 + 0.52, 0], [w / 2 - 0.52, 0]]), w };
}
function E() {
  const w = 2.4, bar = 0.9, gap = (H - bar * 3) / 2, r = gap / 2, s = 0.8;
  const p = new THREE.Shape();
  p.moveTo(0, 0);
  p.lineTo(0, H);
  p.lineTo(w, H);
  for (let i = 1; i >= 0; i--) {
    const y = bar + i * (bar + gap); // slot floor
    p.lineTo(w, y + gap);
    p.lineTo(s + r, y + gap);
    p.absarc(s + r, y + r, r, Math.PI / 2, (Math.PI * 3) / 2, false);
    p.lineTo(w, y);
  }
  p.lineTo(w, 0);
  return { p, w };
}
function S() {
  const t = 0.9, r = (H - t) / 4, w = 2 * r + t;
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
  const w = 2.9, s = 0.82, o = w - 2 * s, r = o / 2, lo = 1.65, hi = 2.65;
  const p = new THREE.Shape();
  p.moveTo(0, 0);
  p.lineTo(0, H);
  p.lineTo(s, H);
  p.lineTo(s, hi + r);
  p.absarc(w / 2, hi + r, r, Math.PI, Math.PI * 2, false);
  p.lineTo(w - s, H);
  p.lineTo(w, H);
  p.lineTo(w, 0);
  p.lineTo(w - s, 0);
  p.lineTo(w - s, lo - r);
  p.absarc(w / 2, lo - r, r, 0, Math.PI, false);
  p.lineTo(s, 0);
  return { p, w };
}

const { coral, marigold, cobalt, rosa, bone, teal, plum } = PALETTE;
const GAP = 0.38;
const DEPTH = 1.35;
const REST = [0, 0.05, -0.04, 0, 0.05, -0.03, 0.04];

export default function Letters() {
  const letters = useMemo(() => {
    const defs = [
      { ...M(), color: coral },
      { ...A(), color: marigold },
      { ...N(), color: cobalt },
      { ...V(), color: rosa },
      { ...E(), color: bone },
      { ...S(), color: teal },
      { ...Hh(), color: plum },
    ];
    // lay out so the notch of the V sits exactly on the camera path (x = 0)
    const before = defs.slice(0, 3).reduce((a, d) => a + d.w + GAP, 0) + defs[3].w / 2;
    let x = -before;
    return defs.map((d) => {
      const geo = slab(d.p, DEPTH, 0.045);
      geo.translate(-d.w / 2, 0, 0);
      const cx = x + d.w / 2;
      x += d.w + GAP;
      return { geo, x: cx, mat: plaster(d.color) };
    });
  }, []);

  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const st = useRef(letters.map(() => ({ y: -7, vy: 0, r: 0, vr: 0, turns: 0, hover: 0 })));
  const born = useRef(-1);

  useFrame((_, dt) => {
    if (rt.p > 0.14) return;
    if (getUI().started && born.current < 0) born.current = rt.time;
    const age = born.current < 0 && !rt.reduced ? -1 : rt.time - Math.max(born.current, 0);
    refs.current.forEach((m, i) => {
      if (!m) return;
      const s = st.current[i];
      const up = rt.reduced || age > 0.15 + Math.abs(i - 3) * 0.11;
      [s.y, s.vy] = spring(s.y, s.vy, up ? s.hover * 0.28 : -7, 62, 9, dt);
      [s.r, s.vr] = spring(s.r, s.vr, s.turns * Math.PI * 2 + REST[i], 42, 7.5, dt);
      m.position.y = s.y;
      m.rotation.y = s.r;
    });
  });

  const hop = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 8 || rt.p > 0.05) return;
    e.stopPropagation();
    const s = st.current[i];
    s.vy = 12;
    s.turns += 1;
    // neighbours feel the landing
    [i - 1, i + 1].forEach((n) => st.current[n] && (st.current[n].vy += 3.4));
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
          material={l.mat}
          position={[l.x, -7, 0]}
          castShadow
          receiveShadow
          onClick={hop(i)}
          onPointerOver={() => {
            if (rt.p > 0.05) return;
            st.current[i].hover = 1;
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            st.current[i].hover = 0;
            document.body.style.cursor = '';
          }}
        />
      ))}
    </group>
  );
}

