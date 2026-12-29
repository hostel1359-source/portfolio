'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { day } from '../daylight';
import { samplePath } from '../layout';
import { clamp01, damp, pbr, smooth } from '../materials';
import { getUI, rt } from '../store';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/* ---------- a light business jet, 15 m long, nose toward -z ---------- */
const STATIONS: [number, number, number][] = [
  // z, radius, centre height
  [-7.6, 0.03, -0.27], [-7.35, 0.21, -0.24], [-6.8, 0.44, -0.18], [-6, 0.68, -0.09], [-5, 0.87, -0.02], [-3.8, 0.95, 0],
  [3, 0.95, 0], [4.5, 0.85, 0.09], [5.8, 0.62, 0.24], [7, 0.34, 0.4], [7.8, 0.08, 0.5],
];
function hull(z: number) {
  let i = 0;
  while (i < STATIONS.length - 2 && z > STATIONS[i + 1][0]) i++;
  const [za, ra, ya] = STATIONS[i];
  const [zb, rb, yb] = STATIONS[i + 1];
  const [z0, r0, y0] = STATIONS[Math.max(0, i - 1)];
  const [z3, r3, y3] = STATIONS[Math.min(STATIONS.length - 1, i + 2)];
  const t = clamp01((z - za) / (zb - za));
  const h = zb - za;
  const herm = (a: number, b: number, a0: number, b3: number) => {
    const ma = i === 0 ? (b - a) / h : (b - a0) / (zb - z0);
    const mb = (b3 - a) / (z3 - za);
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * ma + (-2 * t3 + 3 * t2) * b + (t3 - t2) * h * mb;
  };
  return { r: Math.max(0.01, herm(ra, rb, r0, r3)), y: herm(ya, yb, y0, y3) };
}
/** A piece of the fuselage skin: z range, angle range (0 = top), lifted slightly off the body. */
function skin(z0: number, z1: number, a0: number, a1: number, lift: number, nz: number, na: number) {
  const g = new THREE.PlaneGeometry(1, 1, na, nz);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = a0 + (p.getX(i) + 0.5) * (a1 - a0);
    const z = z0 + (0.5 - p.getY(i)) * (z1 - z0);
    const { r, y } = hull(z);
    p.setXYZ(i, Math.sin(a) * (r + lift), y + Math.cos(a) * (r + lift), z);
  }
  g.computeVertexNormals();
  return g;
}

/** Lifting surface: an aerofoil carried through sections of (leading edge, chord, thickness). */
function loft(sections: { at: THREE.Vector3; chord: number; thick: number }[], up: THREE.Vector3) {
  const n = 13;
  const ring: [number, number][] = [];
  const half = (x: number) => 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  for (let i = 0; i <= n; i++) ring.push([0.5 * (1 + Math.cos((Math.PI * i) / n)), 1]);
  for (let i = 1; i < n; i++) ring.push([0.5 * (1 - Math.cos((Math.PI * i) / n)), -1]);
  const m = ring.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const s of sections)
    for (const [x, k] of ring) {
      const q = s.at.clone().add(V(0, 0, x * s.chord)).addScaledVector(up, half(x) * s.thick * s.chord * (k > 0 ? 1 : 0.7) * k);
      pos.push(q.x, q.y, q.z);
    }
  for (let s = 0; s < sections.length - 1; s++)
    for (let i = 0; i < m; i++) {
      const a = s * m + i;
      const b = s * m + ((i + 1) % m);
      idx.push(a, b, a + m, b, b + m, a + m);
    }
  const tip = (sections.length - 1) * m;
  for (let i = 1; i < m - 1; i++) idx.push(tip, tip + i, tip + i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const mirrorX = (g: THREE.BufferGeometry) => {
  const m = g.clone().scale(-1, 1, 1);
  const i = m.index!;
  for (let k = 0; k < i.count; k += 3) {
    const a = i.getX(k);
    i.setX(k, i.getX(k + 1));
    i.setX(k + 1, a);
  }
  m.computeVertexNormals();
  return m;
};

function buildJet() {
  const lists = { paint: [] as THREE.BufferGeometry[], glass: [] as THREE.BufferGeometry[], metal: [] as THREE.BufferGeometry[] };
  const put = (to: keyof typeof lists, g: THREE.BufferGeometry, color: string, tint?: (p: THREE.Vector3, c: THREE.Color) => void) => {
    const f = g.index ? g.toNonIndexed() : g;
    f.deleteAttribute('uv');
    const n = f.attributes.position.count;
    const col = new Float32Array(n * 3);
    const c = new THREE.Color();
    const p = V(0, 0, 0);
    for (let i = 0; i < n; i++) {
      c.set(color);
      tint?.(p.fromBufferAttribute(f.attributes.position, i), c);
      col.set([c.r, c.g, c.b], i * 3);
    }
    f.setAttribute('color', new THREE.BufferAttribute(col, 3));
    f.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    lists[to].push(f);
  };
  const WHITE = '#e9e8e4';
  const SLATE = '#39404a';
  put('paint', skin(-7.6, 7.8, 0, Math.PI * 2, 0, 90, 56), WHITE);
  put('paint', skin(-7.2, 7.4, 1.98, Math.PI * 2 - 1.98, 0.006, 80, 30), SLATE);
  for (const k of [1, -1]) {
    put('metal', skin(-7, 7.2, k * 1.9, k * 1.97, 0.01, 70, 2), '#b98d5e');
    for (let i = 0; i < 7; i++) put('glass', skin(-3.4 + i * 0.86, -3.02 + i * 0.86, k * 1.08, k * 1.42, 0.012, 3, 4), '#0a0d11');
    put('glass', skin(-5.95, -5.15, k * 0.62, k * 1.2, 0.012, 6, 8), '#0a0d11');
  }
  put('glass', skin(-6.35, -5.35, -0.56, -0.03, 0.012, 6, 8), '#0a0d11');
  put('glass', skin(-6.35, -5.35, 0.03, 0.56, 0.012, 6, 8), '#0a0d11');

  const Y = V(0, 1, 0);
  const wing = loft(
    [
      { at: V(0.2, -0.62, -1.3), chord: 3.9, thick: 0.13 },
      { at: V(1.1, -0.56, -0.5), chord: 3.0, thick: 0.125 },
      { at: V(4.2, -0.3, 1.25), chord: 1.9, thick: 0.11 },
      { at: V(7.1, -0.05, 2.85), chord: 1.05, thick: 0.1 },
      { at: V(7.45, 0.12, 3.1), chord: 0.9, thick: 0.09 },
      { at: V(7.72, 0.55, 3.5), chord: 0.7, thick: 0.08 },
      { at: V(7.85, 1.05, 3.95), chord: 0.42, thick: 0.08 },
    ],
    Y
  );
  const tail = loft([{ at: V(0, 3.0, 6.55), chord: 1.55, thick: 0.1 }, { at: V(2.9, 3.05, 7.7), chord: 0.75, thick: 0.09 }], Y);
  const fin = loft([{ at: V(0, 0.6, 3.7), chord: 3.3, thick: 0.1 }, { at: V(0, 1.4, 4.9), chord: 2.35, thick: 0.1 }, { at: V(0, 3.05, 6.4), chord: 1.75, thick: 0.1 }], V(1, 0, 0));
  put('paint', wing, WHITE);
  put('paint', mirrorX(wing), WHITE);
  put('paint', tail, WHITE);
  put('paint', mirrorX(tail), WHITE);
  put('paint', fin, SLATE);

  // engines on the rear fuselage: polished lip, painted cowl, dark intake
  const cowl = new THREE.LatheGeometry(
    [[0.4, -1.28], [0.5, -1.34], [0.58, -1.24], [0.64, -0.8], [0.63, 0.2], [0.5, 1.15], [0.4, 1.4], [0.36, 1.38]].map(([r, y]) => new THREE.Vector2(r, y)),
    36
  ).rotateX(Math.PI / 2);
  const lip = new THREE.TorusGeometry(0.49, 0.085, 10, 36).translate(0, 0, -1.28);
  const dark = new THREE.CircleGeometry(0.42, 28).rotateY(Math.PI).translate(0, 0, -1.02);
  const vent = new THREE.CircleGeometry(0.37, 28).translate(0, 0, 1.3);
  const pylon = loft([{ at: V(0.55, 0.42, 2.9), chord: 1.7, thick: 0.12 }, { at: V(1.35, 0.48, 3.0), chord: 1.5, thick: 0.12 }], Y);
  for (const k of [1, -1]) {
    const at = (g: THREE.BufferGeometry) => g.clone().translate(k * 1.62, 0.5, 3.6);
    put('paint', at(cowl), WHITE);
    put('metal', at(lip), '#c9ccd0');
    put('glass', at(dark), '#07080a');
    put('glass', at(vent), '#120f0d');
    put('paint', k > 0 ? pylon : mirrorX(pylon), WHITE);
  }
  return Object.fromEntries(Object.entries(lists).map(([k, l]) => [k, mergeGeometries(l)!])) as Record<keyof typeof lists, THREE.BufferGeometry>;
}

/**
 * Where the jet sits in the picture, stop by stop: scroll position, degrees right and up from the
 * centre of the view, distance in metres, heading relative to the view (0 = flying away, 90 = to the right).
 */
const SHOTS: [number, number, number, number, number][] = [
  [0, 9, 13.5, 62, 42],
  [0.05, 6, 13, 74, 30],
  [0.1, -3, 15, 88, 20],
  [0.158, -11, 14, 84, 34],
  [0.215, -6, 15, 96, 14],
  [0.27, -14, 15.5, 88, 40],
  [0.325, 2, 15, 100, -8],
  [0.38, -13, 15.5, 88, 40],
  [0.435, 2, 15, 100, 6],
  [0.49, 13, 15.5, 88, -40],
  [0.545, -2, 15, 100, 8],
  [0.6, 13, 15.5, 88, -40],
  [0.65, 0, 16, 104, 6],
  [0.71, -8, 14, 104, 24],
  [0.768, -19, 11, 92, 48],
  [0.83, -9, 13, 110, 20],
  [0.885, 17, 13, 118, 30],
  [0.945, 4, 14, 150, 10],
  [1, 0, 12, 250, 70],
];
const shot = [0, 0, 0, 0];
function shotAt(p: number) {
  let i = 0;
  while (i < SHOTS.length - 2 && p > SHOTS[i + 1][0]) i++;
  const a = SHOTS[i];
  const b = SHOTS[i + 1];
  const t = smooth(a[0], b[0], p);
  for (let k = 0; k < 4; k++) shot[k] = a[k + 1] + (b[k + 1] - a[k + 1]) * t;
  return shot;
}

const RAD = Math.PI / 180;

/** The jet that leads the walk: always in the sky ahead, easing after your scroll. */
export default function Plane() {
  const root = useRef<THREE.Group>(null);
  const lamps = useRef<THREE.Group>(null);
  const j = useMemo(() => {
    const geo = buildJet();
    const trail = new THREE.BufferGeometry();
    const pos: number[] = [];
    const uv: number[] = [];
    for (const x of [-1.62, 1.62])
      for (const flat of [0, 1])
        for (let i = 0; i < 24; i++) {
          const at = (t: number, s: number) => {
            const w = 0.16 + t * 1.5;
            pos.push(x * (1 + t * 0.4) + (flat ? s * w : 0), 0.5 + (flat ? 0 : s * w), 5.4 + t * 95);
            uv.push(t, s);
          };
          const a = i / 24;
          const b = (i + 1) / 24;
          at(a, -1); at(b, -1); at(a, 1); at(a, 1); at(b, -1); at(b, 1);
        }
    trail.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    trail.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const trailMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uA: { value: 0 }, uC: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 vT; void main(){ vT = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vT; uniform float uA; uniform vec3 uC;
        void main(){ float e = max(1.0 - vT.y * vT.y, 0.0); float a = e * e * smoothstep(0.0, 0.05, vT.x) * pow(clamp(1.0 - vT.x, 0.0, 1.0), 1.8) * uA; gl_FragColor = vec4(uC, a);
        #include <colorspace_fragment>
        }`,
    });
    const lamp = (c: string) => new THREE.MeshBasicMaterial({ color: c });
    return {
      geo,
      paint: pbr(null, { vertexColors: true, rough: 0.24, metal: 0.05 }),
      glass: pbr(null, { vertexColors: true, rough: 0.06, metal: 0.2 }),
      metal: pbr(null, { vertexColors: true, rough: 0.2, metal: 1 }),
      trail,
      trailMat,
      bulb: new THREE.SphereGeometry(0.075, 10, 8),
      red: lamp('#ff2a1a'),
      green: lamp('#1cff7a'),
      white: lamp('#ffffff'),
    };
  }, []);

  const q = useRef({ p: 0, yaw: 0, bank: 0, dir: 1, v: 0, begun: false });
  const t3 = useMemo(() => ({ pos: V(0, 0, 0), look: V(0, 0, 0), d: V(0, 0, 0) }), []);

  useFrame((_, delta) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const s = q.current;
    g.visible = getUI().started && rt.roomBlend < 0.98;
    if (!getUI().started) return;
    if (!s.begun) {
      s.begun = true;
      s.p = rt.p;
    }
    const was = s.p;
    s.p = damp(s.p, rt.p, rt.reduced ? 60 : 2.1, dt);
    const speed = dt > 0 ? (s.p - was) / dt : 0;
    s.v = damp(s.v, speed, 4, dt);
    // scroll back and it comes round in a wide turn to fly the other way
    s.dir = damp(s.dir, s.v < -0.006 ? -1 : s.v > -0.0015 ? 1 : Math.sign(s.dir) || 1, 1.7, dt);

    const n = rt.narrow;
    samplePath(s.p, n, t3.pos, t3.look);
    t3.d.subVectors(t3.look, t3.pos);
    const az = Math.atan2(t3.d.x, -t3.d.z);
    const el = Math.atan2(t3.d.y, Math.hypot(t3.d.x, t3.d.z));
    const [yaw, pitch, dist, head] = shotAt(s.p);
    const end = smooth(0.955, 1, s.p);
    const t = rt.time;
    const drift = Math.sin(t * 0.13);
    const sx = 1 - n * 0.66;
    const far = dist * (1 - n * 0.18);
    let A = az + (yaw * sx + drift * 1.6 * sx) * RAD;
    let E = el + (pitch * (1 + n * 0.32) + Math.sin(t * 0.21) * 0.35) * RAD;
    // the last shot: out over the water, crossing in front of the moon
    if (end > 0) {
      const mA = Math.atan2(day.orb.x, -day.orb.z);
      const mE = Math.asin(day.orb.y);
      A = THREE.MathUtils.lerp(A, mA + Math.sin(t * 0.11) * 1.5 * RAD, end);
      E = THREE.MathUtils.lerp(E, mE + Math.cos(t * 0.11) * 0.5 * RAD, end);
    }
    g.position.set(
      t3.pos.x + Math.sin(A) * Math.cos(E) * far,
      t3.pos.y + Math.sin(E) * far,
      t3.pos.z - Math.cos(A) * Math.cos(E) * far
    );
    const back = (1 - s.dir) / 2;
    const H = az + head * RAD + back * Math.PI;
    const turning = dt > 0 ? (A - s.yaw) / dt : 0;
    s.yaw = A;
    const lean = THREE.MathUtils.clamp(turning * 0.9, -0.55, 0.55) + Math.sin(back * Math.PI) * 0.7 + Math.cos(t * 0.13) * 0.06 + end * 0.2;
    s.bank = damp(s.bank, lean, 2.2, dt);
    g.rotation.set((0.05 + Math.sin(t * 0.21) * 0.012) * s.dir, -H, -s.bank, 'YXZ');

    j.trailMat.uniforms.uA.value = damp(j.trailMat.uniforms.uA.value, 0.1 + clamp01(Math.abs(s.v) * 14) * 0.5, 2, dt) * (1 - rt.night * 0.55);
    j.trailMat.uniforms.uC.value.copy(day.sun).multiplyScalar(0.35).add(day.horizon).multiplyScalar(day.skyI);
    // strobes and position lights
    const beat = t % 1.25;
    const strobe = beat < 0.05 || (beat > 0.13 && beat < 0.18) ? 1 : 0;
    j.white.color.setScalar(0.4 + strobe * (12 + rt.night * 20));
    const lit = 1.2 + rt.night * 7;
    j.red.color.setRGB(lit, 0.08 * lit, 0.04 * lit);
    j.green.color.setRGB(0.05 * lit, lit, 0.35 * lit);
  });

  return (
    <group ref={root} visible={false}>
      <mesh geometry={j.geo.paint} material={j.paint} />
      <mesh geometry={j.geo.glass} material={j.glass} />
      <mesh geometry={j.geo.metal} material={j.metal} />
      <mesh geometry={j.trail} material={j.trailMat} renderOrder={8} />
      <group ref={lamps}>
        <mesh geometry={j.bulb} material={j.red} position={[-7.85, 0.95, 4.05]} />
        <mesh geometry={j.bulb} material={j.green} position={[7.85, 0.95, 4.05]} />
        <mesh geometry={j.bulb} material={j.white} position={[0, 0.58, 7.8]} />
        <mesh geometry={j.bulb} material={j.white} position={[0, -1.0, 0.6]} />
      </group>
    </group>
  );
}
