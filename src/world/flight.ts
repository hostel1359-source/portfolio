import * as THREE from 'three';
import { PAVILIONS, pullAt, samplePath } from './layout';

/**
 * The plane's route: the visitor's own path, lifted a little, so it clears every gate the
 * camera clears. It swings toward each room on the way past and, at the end, carries on out
 * through the last arch and up in front of the moon.
 */
const STEP = 0.25;
const BEFORE = 34;

/** Nudges that keep the plane in open sky, off the words, wherever you stop to read: z, width, x, y. */
const STAGING = [
  [-29.2, 4, -0.9, 1.35], // above the book
  [-140.6, 4, -3.4, -2.7], // left of the languages
  [-169, 5, 0, -0.7], // under the lit windows
];

const bump = (x: number, w: number) => Math.exp(-((x / w) * (x / w)));

function build() {
  const N = 2400;
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const pts: THREE.Vector3[] = [];
  const arc: number[] = [];

  samplePath(0, 0, pos, look);
  const back = pos.clone().sub(look).setY(0).normalize();
  const start = pos.clone();
  for (let d = BEFORE; d > 0; d -= 1) pts.push(start.clone().addScaledVector(back, d));

  const from = pts.length;
  for (let i = 0; i <= N; i++) {
    samplePath(i / N, 0, pos, look);
    pts.push(pos.clone());
  }
  const last = pts[pts.length - 1];
  const out = new THREE.CatmullRomCurve3(
    [last.clone(), new THREE.Vector3(0, 2.4, -201), new THREE.Vector3(0, 3.7, -207), new THREE.Vector3(0.6, 6, -214.5), new THREE.Vector3(0, 8.3, -222), new THREE.Vector3(0, 11, -236)],
    false,
    'centripetal'
  );
  pts.push(...out.getPoints(90).slice(1));

  // distance along the camera's own path, indexed by scroll progress
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
  for (let i = 0; i <= N; i++) arc.push(len[from + i]);

  // even spacing, then lift and swing
  const even: THREE.Vector3[] = [];
  let j = 0;
  for (let s = 0; s < len[len.length - 1]; s += STEP) {
    while (len[j + 1] < s) j++;
    const p = pts[j].clone().lerp(pts[j + 1], (s - len[j]) / (len[j + 1] - len[j] || 1));
    const z = p.z;
    const outside = THREE.MathUtils.smoothstep(z, -200, -192);
    p.y += (0.8 + THREE.MathUtils.smoothstep(z, 2, 16) * 0.4) * outside;
    p.y = Math.max(p.y, THREE.MathUtils.lerp(p.y, 6.7, bump(z - 0.3, 5.5))); // over the name, not through it
    for (const v of PAVILIONS) {
      const k = bump(z - (v.z + 1.4), 4);
      p.x += v.side * 2.5 * k;
      p.y += 1.15 * k;
    }
    for (const [cz, w, x, y] of STAGING) {
      const k = bump(z - cz, w);
      p.x += x * k;
      p.y += y * k;
    }
    even.push(p);
  }
  return { even, arc, N, moon: len[from + N] + 27.5 };
}

const route = build();

export const flight = {
  /** how far ahead the plane ends up, once you reach the last arch */
  endLead: route.moon - route.arc[route.N],
  /** where the visitor is along the route */
  camera(p: number, narrow: number) {
    const f = Math.min(Math.max(p, 0), 1) * route.N;
    const i = Math.min(Math.floor(f), route.N - 1);
    return route.arc[i] + (route.arc[i + 1] - route.arc[i]) * (f - i) - pullAt(p) * narrow;
  },
  at(s: number, target: THREE.Vector3) {
    const f = Math.min(Math.max(s / STEP, 0), route.even.length - 1.001);
    const i = Math.floor(f);
    return target.copy(route.even[i]).lerp(route.even[i + 1], f - i);
  },
};
