'use client';

import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { block, metreUV } from '../build';
import { brushed, damp, kinetic, pbr, smooth, type Mat } from '../materials';
import { PAV, PAVILIONS, type PavilionSpec } from '../layout';
import { enterRoom, getUI, rt } from '../store';

const obj = new THREE.Object3D();
const tint = new THREE.Color();
/** Polished tones for rings and spheres. */
const P = {
  nickel: new THREE.Color('#d3cec5'),
  bronze: new THREE.Color('#b98a58'),
  copper: new THREE.Color('#a8563a'),
};
/** Alloys, written as multipliers on the brushed bronze texture (hence values above 1). */
const C = {
  nickel: new THREE.Color(0.95, 1.28, 1.88),
  bronze: new THREE.Color(0.66, 0.56, 0.46),
  copper: new THREE.Color(0.95, 0.66, 0.66),
  pewter: new THREE.Color(0.56, 0.73, 1.04),
  gunmetal: new THREE.Color(0.15, 0.19, 0.27),
  verdigris: new THREE.Color(0.36, 0.6, 0.84),
  ink: new THREE.Color(0.08, 0.12, 0.19),
};

function put(m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  obj.position.set(x, y, z);
  obj.scale.set(Math.max(sx, 0.0001), Math.max(sy, 0.0001), Math.max(sz, 0.0001));
  obj.rotation.set(rx, ry, rz);
  obj.updateMatrix();
  m.setMatrixAt(i, obj.matrix);
}
const flush = (m: THREE.InstancedMesh) => {
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
};
const instanced = (g: THREE.BufferGeometry, n: number, mat: THREE.Material = brushed) => {
  const m = new THREE.InstancedMesh(g, mat, n);
  m.castShadow = true;
  m.receiveShadow = true;
  m.frustumCulled = false;
  for (let i = 0; i < n; i++) m.setColorAt(i, C.nickel);
  return m;
};
const box = () => block(1, 1, 1, 0.022).translate(0, -0.5, 0);

type Tick = (t: number) => void;
type Sculpture = { object: THREE.Object3D; tick: Tick };

/** AutoForge: a cube of code. A block goes bad, is pulled out, and a fresh one slots in. */
function selfRepair(): Sculpture {
  const m = instanced(box(), 28);
  const S = 0.62;
  // surface blocks, front-ish first, so the repair is always visible
  const order = [16, 5, 14, 21, 25, 7, 10, 18, 23, 1];
  return {
    object: m,
    tick: (t) => {
      const cycle = t / 3.6;
      const n = Math.floor(cycle);
      const f = cycle - n;
      const bad = order[n % order.length];
      for (let i = 0; i < 27; i++) {
        const x = (i % 3) - 1, y = (Math.floor(i / 3) % 3) - 1, z = Math.floor(i / 9) - 1;
        const isBad = i === bad;
        const pull = isBad ? smooth(0.2, 0.5, f) : 0;
        const k = 1 + pull * 1.6;
        const jitter = isBad && f < 0.22 ? Math.sin(t * 60) * 0.015 : 0;
        const fall = isBad ? smooth(0.42, 0.62, f) : 0;
        put(m, i, x * S * k + jitter, y * S * (isBad ? k : 1) - fall * 1.1, z * S * k, S * 0.93 * (1 - fall));
        tint.copy(i % 2 ? C.gunmetal : C.bronze);
        if (isBad) tint.lerp(C.ink, smooth(0, 0.14, f));
        m.setColorAt(i, tint);
      }
      // the replacement
      const x = (bad % 3) - 1, y = (Math.floor(bad / 3) % 3) - 1, z = Math.floor(bad / 9) - 1;
      const inn = 1 - smooth(0.56, 0.86, f);
      const k = 1 + inn * 1.7;
      put(m, 27, x * S * k, y * S * k + inn * 0.7, z * S * k, S * 0.93 * smooth(0.54, 0.66, f), undefined, undefined, 0, inn * 3);
      tint.copy(C.nickel).lerp(bad % 2 ? C.gunmetal : C.bronze, smooth(0.88, 1, f));
      m.setColorAt(27, tint);
      flush(m);
    },
  };
}

/** HydraHarness: seven checks in a ring. The ball only stays gold if every gate passes it. */
function sevenChecks(): Sculpture {
  const g = new THREE.Group();
  const rings = instanced(new THREE.TorusGeometry(0.44, 0.034, 20, 96), 7, kinetic);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.21, 40, 28), pbr(null, { color: '#e0aa62', metal: 1, rough: 0.12 }));
  ball.castShadow = true;
  g.add(rings, ball);
  const R = 1.35;
  return {
    object: g,
    tick: (t) => {
      const lap = t / 7;
      const f = lap - Math.floor(lap);
      const a = f * Math.PI * 2;
      for (let i = 0; i < 7; i++) {
        const b = ((i + 0.5) / 7) * Math.PI * 2;
        const since = f * 7 - (i + 0.5);
        const hit = since > 0 && since < 0.7 ? 1 - since / 0.7 : 0;
        put(rings, i, Math.cos(b) * R, Math.sin(b * 2) * 0.24, Math.sin(b) * R, 1 + hit * 0.28, undefined, undefined, 0, -b, 0);
        tint.copy(P.nickel).lerp(P.copper, smooth(0, 0.12, since) * (1 - smooth(0.97, 1, f)));
        rings.setColorAt(i, tint);
      }
      ball.position.set(Math.cos(a) * R, Math.sin(a * 2) * 0.24, Math.sin(a) * R);
      flush(rings);
    },
  };
}

/** DevOS: eleven packages and three apps that click together into one block, then open up again. */
function modules(): Sculpture {
  const m = instanced(box(), 14);
  const parts: { p: number[]; s: number[]; c: THREE.Color }[] = [];
  [C.gunmetal, C.copper, C.verdigris].forEach((c, i) => parts.push({ p: [0, -0.78 + i * 0.78, 0.47], s: [1.9, 0.72, 0.72], c }));
  for (let i = 0; i < 11; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const wide = row === 2 ? 1.9 / 3 : 1.9 / 4;
    parts.push({ p: [-0.95 + wide * (col + 0.5), -0.78 + row * 0.78, -0.33], s: [wide - 0.05, 0.72, 0.72], c: i % 2 ? C.nickel : C.pewter });
  }
  return {
    object: m,
    tick: (t) => {
      const f = (t / 7) % 1;
      const o = smooth(0.12, 0.38, f) * (1 - smooth(0.66, 0.92, f));
      parts.forEach((q, i) => {
        const e = 1 + o * (0.62 + (i % 3) * 0.16);
        put(m, i, q.p[0] * e, q.p[1] * e + Math.sin(t * 1.4 + i) * 0.05 * o, q.p[2] * (1 + o * 1.5), q.s[0], q.s[1], q.s[2], o * Math.sin(i * 2.1) * 0.32, o * Math.cos(i * 1.7) * 0.42, 0);
        m.setColorAt(i, q.c);
      });
      flush(m);
    },
  };
}

/** ForgeQueue: five workers, a queue circling above. One crashes; its job is picked up by the next. */
function workers(): Sculpture {
  const g = new THREE.Group();
  const col = instanced(new THREE.CylinderGeometry(0.3, 0.3, 1, 56), 5);
  const jobs = instanced(new THREE.SphereGeometry(0.17, 40, 28), 9, kinetic);
  g.add(col, jobs);
  const tones = [C.copper, C.bronze, C.pewter, C.gunmetal, C.nickel];
  return {
    object: g,
    tick: (t) => {
      const f = (t / 8) % 1;
      const dead = Math.floor(t / 8) % 5;
      const down = smooth(0.3, 0.36, f) * (1 - smooth(0.68, 0.8, f));
      const height: number[] = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const k = i === dead ? 1 - down * 0.82 : 1;
        const h = (1.15 + Math.sin(t * 2.4 + i * 1.3) * 0.32) * k;
        height.push(h);
        put(col, i, Math.cos(a) * 0.92, -1.05 + h / 2, Math.sin(a) * 0.92, 1, h, 1);
        tint.copy(tones[i]).lerp(C.ink, i === dead ? down * 0.85 : 0);
        col.setColorAt(i, tint);
      }
      for (let j = 0; j < 9; j++) {
        const u = (j / 9 + t * 0.055) % 1;
        const a = u * Math.PI * 2;
        const slot = u * 5;
        const w = Math.round(slot) % 5;
        const over = Math.max(0, 1 - Math.abs(slot - Math.round(slot)) * 3.2);
        const lift = 0.85;
        const land = -1.05 + height[w] + 0.17;
        const y = lift + (land - lift) * over * (w === dead ? 1 - down : 1);
        put(jobs, j, Math.cos(a) * 0.92, y, Math.sin(a) * 0.92, 1);
        jobs.setColorAt(j, tint.copy(P.nickel).lerp(P.bronze, over));
      }
      flush(col);
      flush(jobs);
    },
  };
}

const MAKERS = [selfRepair, sevenChecks, modules, workers];

function Room({ v }: { v: PavilionSpec }) {
  const door = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const swing = useRef(0);
  const hover = useRef(false);

  const { art, slabGeo, hitGeo, doorMat, pull } = useMemo(() => {
    const w = PAV.doorW - 0.1;
    const h = PAV.doorH - 0.04;
    const leaf = metreUV(block(w, h, 0.12, 0.012)).translate(w / 2, 0.02, 0); // hinged at its left edge
    const [finish, color] = v.door.split('#') as [Mat, string | undefined];
    const doorMat = finish === 'steel' ? pbr(null, { color: `#${color}`, metal: 0.8, rough: 0.4 }) : pbr(finish as 'wood' | 'bronze', { color: finish === 'wood' ? '#ffffff' : '#8f8074' });
    const pull = pbr(null, { color: '#1a1a1b', metal: 0.9, rough: 0.35 });
    return { art: MAKERS[v.index % MAKERS.length](), slabGeo: leaf, doorMat, pull, hitGeo: new THREE.PlaneGeometry(PAV.w, PAV.h).translate(0, PAV.h / 2, 0) };
  }, [v.index, v.door]);

  useFrame((s, dt) => {
    const dz = Math.abs(s.camera.position.z - v.z);
    if (dz > 34) return;
    const ui = getUI();
    const mine = ui.room === v.id && ui.phase !== 'path';
    const want = mine ? 1 : Math.max(smooth(0.03, 0.004, Math.abs(rt.p - v.rest)) * 0.42, hover.current ? 0.66 : 0);
    swing.current = damp(swing.current, want, mine ? 6 : 4, dt);
    if (door.current) door.current.rotation.y = swing.current * Math.PI * 0.6 + 0.03;
    if (dz < 22) {
      art.tick(rt.time);
      if (spin.current) {
        spin.current.rotation.y = rt.time * 0.12;
        spin.current.position.y = 2.35 + Math.sin(rt.time * 0.8) * 0.05;
      }
    }
  });

  const enter = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 8 || getUI().phase !== 'path' || Math.abs(rt.p - v.rest) > 0.07) return;
    e.stopPropagation();
    document.body.style.cursor = '';
    enterRoom(v.id);
  };

  return (
    <>
      <group position={[v.x, 0, v.z]} rotation={[0, (-Math.PI / 2) * v.side, 0]}>
        {/* hinged on the outer jamb (mirrored on left-hand rooms), so it folds away from the view */}
        <group position={[-v.side * (PAV.doorShift + PAV.doorW / 2 - 0.05), 0, PAV.d / 2 - 0.2]} scale={[v.side, 1, 1]}>
        <group ref={door}>
          <mesh geometry={slabGeo} material={doorMat} castShadow receiveShadow />
          <mesh position={[PAV.doorW - 0.36, 1.75, 0.13]} material={pull} castShadow>
            <boxGeometry args={[0.045, 2.2, 0.045]} />
          </mesh>
        </group>
        </group>
        {/* the whole facade is the button */}
        <mesh
          geometry={hitGeo}
          position={[0, 0, PAV.d / 2 + 0.1]}
          onClick={enter}
          onPointerOver={() => {
            if (getUI().phase !== 'path' || Math.abs(rt.p - v.rest) > 0.07) return;
            hover.current = true;
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            hover.current = false;
            document.body.style.cursor = '';
          }}
        >
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      </group>
      <group ref={spin} position={[v.x, 2.35, v.z]} scale={0.8}>
        <primitive object={art.object} />
      </group>
    </>
  );
}

export default function Rooms() {
  return (
    <>
      {PAVILIONS.map((v) => (
        <Room key={v.id} v={v} />
      ))}
    </>
  );
}
