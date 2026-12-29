'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { metreUV } from '../build';
import { pbr } from '../materials';
import { useQuality } from '../quality';
import { site, type Plant } from './Architecture';

let seed = 7;
const R = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** A small spray of leaves, drawn once and used on every card. */
function sprig(narrow: boolean) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  x.translate(S / 2, S);
  const leaf = (l: number, w: number, tone: string, rib: string) => {
    x.fillStyle = tone;
    x.beginPath();
    x.moveTo(0, 0);
    x.quadraticCurveTo(w, -l * 0.45, 0, -l);
    x.quadraticCurveTo(-w, -l * 0.45, 0, 0);
    x.fill();
    x.strokeStyle = rib;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(0, -l * 0.9);
    x.stroke();
  };
  const branch = (bx: number, a0: number, len: number, n: number) => {
    x.save();
    x.translate(bx, 0);
    x.rotate(a0);
    x.strokeStyle = '#4a4030';
    x.lineWidth = 6;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(0, -len);
    x.stroke();
    for (let i = 0; i < n; i++) {
      const t = 0.12 + (i / n) * 0.9;
      const g = 86 + R() * 46;
      x.save();
      x.translate(0, -len * t);
      x.rotate((i % 2 ? 1 : -1) * (narrow ? 0.35 + R() * 0.3 : 0.7 + R() * 0.5));
      leaf(narrow ? 60 + R() * 40 : 84 + R() * 44, narrow ? 12 : 26, `rgb(${g * 0.86},${g},${g * 0.62})`, `rgb(${g * 1.12},${g * 1.2},${g * 0.85})`);
      x.restore();
    }
    x.restore();
  };
  branch(0, 0, 420, narrow ? 44 : 22);
  branch(0, -0.62, 350, narrow ? 34 : 16);
  branch(0, 0.62, 350, narrow ? 34 : 16);
  if (narrow) {
    branch(0, -0.3, 400, 40);
    branch(0, 0.3, 400, 40);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const card = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0);

function cards(list: { p: THREE.Vector3; out: THREE.Vector3; s: number }[]) {
  const o = new THREE.Object3D();
  const up = V(0, 1, 0);
  return mergeGeometries(
    list.map(({ p, out, s }) => {
      const g = card.clone();
      o.position.copy(p);
      o.quaternion.setFromUnitVectors(up, out.clone().add(V(R() - 0.5, R() - 0.3, R() - 0.5).multiplyScalar(0.9)).normalize());
      o.rotateY(R() * 6.28);
      o.scale.setScalar(s);
      o.updateMatrix();
      g.applyMatrix4(o.matrix);
      // light the canopy as one soft volume rather than as flat cards
      const n = g.attributes.normal;
      for (let i = 0; i < n.count; i++) n.setXYZ(i, out.x, out.y * 0.8 + 0.25, out.z);
      return g;
    })
  )!;
}

function limb(from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, bend: number) {
  const mid = from.clone().lerp(to, 0.5).add(V(R() - 0.5, 0, R() - 0.5).multiplyScalar(bend));
  const curve = new THREE.CatmullRomCurve3([from, mid, to]);
  const g = new THREE.TubeGeometry(curve, 10, 1, 9);
  const p = g.attributes.position;
  const a = V();
  const q = V();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 10) / 10;
    curve.getPointAt(Math.min(t, 1), a);
    q.fromBufferAttribute(p, i).sub(a);
    const r = THREE.MathUtils.lerp(r0, r1, t) * (0.86 + 0.28 * Math.sin((i % 10) * 2.1 + t * 7));
    q.multiplyScalar(r).add(a);
    p.setXYZ(i, q.x, q.y, q.z);
  }
  g.computeVertexNormals();
  return metreUV(g.toNonIndexed());
}

/** Old olive: twisted trunk, a few limbs, cloud-like clumps of leaves. */
function olive() {
  seed = 41;
  const wood: THREE.BufferGeometry[] = [];
  const leaves: { p: THREE.Vector3; out: THREE.Vector3; s: number }[] = [];
  const fork = V(0.12, 1.15, 0.06);
  wood.push(limb(V(0, -0.1, 0), fork, 0.24, 0.16, 0.35));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28 + R() * 0.7;
    const r = 0.75 + R() * 0.75;
    const tip = V(Math.cos(a) * r, 2.25 + R() * 1.0 + (i % 2) * 0.35, Math.sin(a) * r);
    wood.push(limb(fork, tip, 0.1, 0.025, 0.5));
    const rad = 0.62 + R() * 0.3;
    for (let k = 0; k < 150; k++) {
      const out = V(R() * 2 - 1, R() * 1.7 - 0.7, R() * 2 - 1).normalize();
      leaves.push({ p: tip.clone().addScaledVector(out, rad * (0.35 + 0.65 * Math.sqrt(R()))), out, s: 0.26 + R() * 0.17 });
    }
  }
  return { wood: mergeGeometries(wood)!, leaves: cards(leaves) };
}

/** Italian cypress: one tight upright flame. */
function cypress() {
  seed = 97;
  const leaves: { p: THREE.Vector3; out: THREE.Vector3; s: number }[] = [];
  for (let i = 0; i < 1100; i++) {
    const t = Math.pow(R(), 0.85);
    const a = R() * 6.28;
    const wob = 0.86 + 0.24 * Math.sin(a * 3 + t * 9) * Math.sin(t * 17 + a);
    const r = 0.5 * Math.pow(Math.sin(Math.min(1, t * 0.94 + 0.07) * Math.PI), 0.62) * (1 - t * 0.42) * wob;
    const out = V(Math.cos(a), 1.5, Math.sin(a)).normalize();
    const deep = 0.72 + 0.28 * R();
    leaves.push({ p: V(Math.cos(a) * r * deep, 0.15 + t * 4.7, Math.sin(a) * r * deep), out, s: 0.3 + R() * 0.2 });
  }
  return { wood: limb(V(0, -0.1, 0), V(0, 1.2, 0), 0.11, 0.07, 0), leaves: cards(leaves) };
}

/** Tall ornamental grass: real blades, bending outward. */
function grass() {
  seed = 13;
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const base = new THREE.Color('#39431f');
  const tip = new THREE.Color('#b9a56a');
  const c = new THREE.Color();
  for (let i = 0; i < 84; i++) {
    const a = R() * 6.28;
    const lean = 0.18 + R() * 0.62;
    const h = 0.5 + R() * 0.62;
    const w = 0.006 + R() * 0.006;
    const ox = Math.cos(a) * R() * 0.13;
    const oz = Math.sin(a) * R() * 0.13;
    const sx = -Math.sin(a) * w;
    const sz = Math.cos(a) * w;
    const at = (t: number) => V(ox + Math.cos(a) * lean * t * t * h, h * t * (1 - 0.18 * lean * t), oz + Math.sin(a) * lean * t * t * h);
    const N = 5;
    for (let k = 0; k < N; k++) {
      const p = at(k / N);
      const q = at((k + 1) / N);
      const wa = 1 - k / N;
      const wb = 1 - (k + 1) / N;
      const tri = [[p, 1, wa, k], [p, -1, wa, k], [q, 1, wb, k + 1], [q, 1, wb, k + 1], [p, -1, wa, k], [q, -1, wb, k + 1]] as [THREE.Vector3, number, number, number][];
      for (const [v, s, ww, kk] of tri) {
        pos.push(v.x + sx * s * ww, v.y, v.z + sz * s * ww);
        nor.push(Math.cos(a) * 0.35, 0.9, Math.sin(a) * 0.35);
        c.lerpColors(base, tip, Math.pow(kk / N, 1.3));
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}

export default function Greens() {
  const meshes = useMemo(() => {
    const bark = pbr('wood', { color: '#8d8478', rough: 1.5, bump: 1.6 });
    const foliage = (map: THREE.Texture, color: string) =>
      pbr(null, { color, rough: 0.72, leaf: true, extra: { map, alphaTest: 0.42, side: THREE.DoubleSide } });
    const o = new THREE.Object3D();
    const spread = (geo: THREE.BufferGeometry, mat: THREE.Material, list: Plant[], tint = 0) => {
      const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
      m.count = list.length;
      const c = new THREE.Color();
      list.forEach((p, i) => {
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(0, p.x * 7.3 + p.z * 3.1, 0);
        const w = 1 + Math.sin(p.x * 3.7 + p.z) * 0.1;
        o.scale.set(p.s * w, p.s, p.s * w);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        if (tint) m.setColorAt(i, c.setHSL(0.18 + Math.sin(p.z * 1.7) * 0.02, 0.15, 0.82 + Math.sin(p.x * 5) * 0.12));
      });
      m.castShadow = m.receiveShadow = true;
      m.computeBoundingSphere();
      return m;
    };
    const by = (k: Plant['kind']) => site().plants.filter((p) => p.kind === k);
    const ol = olive();
    const cy = cypress();
    const blades = pbr(null, { rough: 0.8, vertexColors: true, leaf: true, extra: { side: THREE.DoubleSide } });
    // grass in runs along the walk, so whole beds can be skipped when out of view
    const g = grass();
    const beds = new Map<number, Plant[]>();
    by('grass').forEach((p) => {
      const k = Math.round(p.z / 24);
      beds.set(k, [...(beds.get(k) ?? []), p]);
    });
    return [
      spread(ol.wood, bark, by('olive')),
      spread(ol.leaves, foliage(sprig(false), '#9aa286'), by('olive'), 1),
      spread(cy.wood, bark, by('cypress')),
      spread(cy.leaves, foliage(sprig(true), '#5f7050'), by('cypress'), 1),
      ...Array.from(beds.values()).map((list) => {
        const m = spread(g, blades, list, 1);
        m.layers.set(1); // too small to see in the water: left out of the reflection pass
        return m;
      }),
    ];
  }, []);
  const { greens } = useQuality();
  useEffect(() => {
    meshes.forEach((m, i) => {
      if (i === 1 || i === 3) {
        // whole leaf cards, spread evenly through the crown because they were built in random order
        const n = m.geometry.index!.count;
        m.geometry.setDrawRange(0, Math.floor((n * greens) / 6) * 6);
      } else if (i > 3) m.count = Math.ceil(m.instanceMatrix.count * greens);
    });
  }, [greens, meshes]);
  return (
    <>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </>
  );
}
