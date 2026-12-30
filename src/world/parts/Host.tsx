'use client';

import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HOST, HOST_FILE } from '../layout';
import { damp, pbr, smooth } from '../materials';
import { rt } from '../store';

interface Part {
  name: string;
  count: number;
  tris: number;
  pos: number;
  nor: number;
  col: number;
  uv: number;
  si: number;
  sw: number;
  idx: number;
}
type Joints = Record<'chest' | 'head' | 'upper' | 'fore' | 'hand', [number, number, number]>;

/** Rest positions of the joints. The same numbers the sculpting script uses (tools/host.py). */
const JOINTS: Joints = {
  chest: [0, 1.05, 0],
  head: [0, 1.575, -0.02],
  upper: [-0.186, 1.468, -0.012],
  fore: [-0.408, 1.3, 0.07],
  hand: [-0.452, 1.556, 0.118],
};

const scaled = (from: Int16Array | Int8Array, by: number) => {
  const out = new Float32Array(from.length);
  for (let i = 0; i < out.length; i++) out[i] = from[i] / by;
  return out;
};

/** public/host.dat: gzip of [header length, JSON header, packed attributes]. */
async function load(signal: AbortSignal) {
  // asked for by the loading screen, before any of this code had arrived
  const w = window as unknown as { __host?: Promise<Response | null> };
  const early = w.__host;
  w.__host = undefined;
  const res = (await early) ?? (await fetch(HOST_FILE, { signal }));
  if (!res.ok || !res.body) throw new Error('host.dat');
  const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as { parts: Part[] };
  const at = 4 + n;
  const out: Record<string, THREE.BufferGeometry> = {};
  for (const p of head.parts) {
    await new Promise((r) => setTimeout(r)); // a piece at a time: the scene may already be moving
    const g = new THREE.BufferGeometry();
    const raw = new Int16Array(buf, at + p.pos, p.count * 3);
    const uvs = new Int16Array(buf, at + p.uv, p.count * 2);
    const tint = new Uint8Array(buf, at + p.col, p.count * 4);
    const col = new Uint8Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const ao = tint[i * 4 + 3] / 255;
      for (let k = 0; k < 3; k++) col[i * 4 + k] = Math.round((tint[i * 4 + k] / 255) ** 2 * ao * 255);
    }
    g.setAttribute('position', new THREE.BufferAttribute(scaled(raw, 16000), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(scaled(new Int8Array(buf, at + p.nor, p.count * 3), 127), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(scaled(uvs, 8000), 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, at + p.si, p.count * 4), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, at + p.sw, p.count * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, at + p.idx, p.tris * 3), 1));
    out[p.name] = g;
  }
  return out;
}

/** Merge vertices that fall in the same small box: far fewer triangles for machines without a graphics card. */
function coarse(g: THREE.BufferGeometry, cell: number) {
  const p = g.attributes.position;
  const seen = new Map<string, number>();
  const to = new Uint32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i) / cell)},${Math.round(p.getY(i) / cell)},${Math.round(p.getZ(i) / cell)}`;
    const first = seen.get(key);
    if (first === undefined) seen.set(key, i);
    to[i] = first ?? i;
  }
  const from = g.index!.array;
  const idx: number[] = [];
  for (let i = 0; i < from.length; i += 3) {
    const [a, b, c] = [to[from[i]], to[from[i + 1]], to[from[i + 2]]];
    if (a !== b && b !== c && a !== c) idx.push(a, b, c);
  }
  g.setIndex(idx);
}

/** One invisible triangle with the right attributes, so the shaders are compiled before he has loaded. */
function stand() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9).fill(0.577), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(12), 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(12), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0]), 4, true));
  return g;
}

/** The man behind the name. He turns to whoever walks in, and waves. */
export default function Host() {
  const h = useMemo(() => {
    const plain = (rough: number, color = '#ffffff', metal = 0) => pbr(null, { vertexColors: true, rough, color, metal });
    const skin = plain(0.52);
    const mats: Record<string, THREE.MeshStandardMaterial> = {
      skin,
      hand: skin,
      teeth: plain(0.25, '#e9e3d6'),
      hair: plain(0.5),
      frame: plain(0.22, '#1a1817'),
      lens: plain(0.05, '#0b0c0e', 0.35),
      tee: plain(0.92, '#dcd8cf'),
      jacket: pbr('linen', { vertexColors: true, color: '#66758c', bump: 0.7 }),
      trousers: pbr('linen', { vertexColors: true, color: '#c3b49c', bump: 0.5 }),
      shoe: plain(0.55, '#e4e1da'),
      sole: plain(0.8, '#d9d5cb'),
    };
    const root = new THREE.Group();
    const bones = Array.from({ length: 6 }, () => new THREE.Bone());
    const [hips, chest, head, upper, fore, hand] = bones;
    const link = (parent: THREE.Bone, b: THREE.Bone, at: number[], from: number[] = [0, 0, 0]) => {
      b.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
      parent.add(b);
    };
    link(hips, chest, JOINTS.chest);
    link(chest, head, JOINTS.head, JOINTS.chest);
    link(chest, upper, JOINTS.upper, JOINTS.chest);
    link(upper, fore, JOINTS.fore, JOINTS.upper);
    link(fore, hand, JOINTS.hand, JOINTS.fore);
    root.add(hips);
    root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones);
    const blank = stand();
    const meshes = Object.entries(mats).map(([name, mat]) => {
      const m = new THREE.SkinnedMesh(blank, mat);
      m.name = name;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.bind(skeleton, new THREE.Matrix4());
      root.add(m);
      return m;
    });
    root.position.set(HOST.x, 0, HOST.z);
    return { root, meshes, hips, chest, head, upper, fore, hand, yaw: 0, ready: false, sent: false, queue: [] as [THREE.SkinnedMesh, THREE.BufferGeometry][] };
  }, []);

  useEffect(() => {
    const stop = new AbortController();
    load(stop.signal)
      .then((geo) => {
        h.meshes.forEach((m) => {
          const g = geo[m.name];
          if (!g) return;
          if (rt.soft) coarse(g, m.name === 'teeth' || m.name === 'frame' || m.name === 'lens' ? 0.006 : 0.016);
          h.queue.push([m, g]);
        });
      })
      .catch(() => {
        /* without him the walk still works */
      });
    return () => stop.abort();
  }, [h]);

  useFrame(({ camera }, dt) => {
    if (!h.ready) {
      // hand the graphics card one piece per frame, drawn empty, so that he never makes the picture stutter
      h.meshes.forEach((m) => m.geometry.setDrawRange(0, 0));
      const next = h.queue.shift();
      if (next) {
        next[0].geometry = next[1];
        next[1].setDrawRange(0, 0);
        h.sent = true;
      } else if (h.sent) {
        h.meshes.forEach((m) => m.geometry.setDrawRange(0, Infinity));
        h.ready = true;
      }
      h.root.visible = h.sent;
      if (!h.ready) return;
    }
    const seen = h.ready && rt.p < 0.165 && (rt.reduced || rt.p > 0.0015); // out of sight until the name starts to part
    h.root.visible = seen;
    if (!seen) return;
    const t = rt.time;
    const want = THREE.MathUtils.clamp(Math.atan2(camera.position.x - HOST.x, camera.position.z - HOST.z), -1.5, 1.5);
    h.yaw = damp(h.yaw, want, 3.2, Math.min(dt, 0.05));
    // a few easy waves, a pause with the hand up, then again
    const beat = t % 3.4;
    const go = rt.reduced ? 0 : smooth(0, 0.35, beat) * (1 - smooth(2.05, 2.5, beat));
    const swing = Math.sin(beat * 8.2);
    const late = Math.sin(beat * 8.2 - 0.75);
    const breath = Math.sin(t * 1.5);
    const sway = Math.sin(t * 0.55);
    h.root.rotation.y = h.yaw * 0.55;
    h.hips.position.x = sway * 0.006;
    h.chest.rotation.set(breath * 0.006, h.yaw * 0.2 + sway * 0.012, -0.012 + go * swing * 0.008 + sway * 0.008);
    h.head.rotation.set(-0.02 + breath * 0.006 + go * 0.03, h.yaw * 0.25 + Math.sin(t * 0.7) * 0.03, 0.05 + go * 0.03 + Math.sin(t * 0.9) * 0.012);
    h.upper.rotation.set(0, 0, go * swing * 0.035 - 0.03 * (1 - go) + breath * 0.004);
    h.fore.rotation.set(0.02 * breath, 0, go * swing * 0.27 + (1 - go) * 0.04);
    h.hand.rotation.set(-0.04 * go, 0, go * late * 0.24);
  });

  return <primitive object={h.root} />;
}
