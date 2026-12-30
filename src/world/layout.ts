import { CORRIDOR_PROJECTS } from '@/data/projects';

/**
 * The whole site is one walk along -z, from dawn to night.
 * `p` is scroll progress, 0..1. Everything (camera, sky, captions, nav) is keyed to it.
 */
export const PAGE_VH = 1500;

export const SECTIONS = [
  { id: 'hero', label: 'Start', start: 0, rest: 0 },
  { id: 'about', label: 'About', start: 0.082, rest: 0.158 },
  { id: 'projects', label: 'Projects', start: 0.215, rest: 0.27 },
  { id: 'skills', label: 'Skills', start: 0.715, rest: 0.768 },
  { id: 'repos', label: 'Repos', start: 0.835, rest: 0.885 },
  { id: 'contact', label: 'Contact', start: 0.945, rest: 1 },
] as const;

export function sectionAt(p: number): number {
  let i = 0;
  while (i < SECTIONS.length - 1 && p >= SECTIONS[i + 1].start) i++;
  return i;
}

export const PALETTE = {
  paper: '#ece7de',
  ink: '#121315',
  bronze: '#c9a37a',
} as const;

// ---------- pavilions (one per featured project) ----------
export const PAV = { w: 10, d: 8.6, h: 5.7, front: 5.2, doorW: 2.6, doorH: 3.9, doorShift: 2.5 };

export interface PavilionSpec {
  id: string;
  index: number;
  side: 1 | -1; // 1 = right of the path
  z: number;
  x: number;
  doorZ: number;
  rest: number;
  /** finishes: facade, back wall, door */
  wall: string;
  back: string;
  door: string;
  /** lettering on the facade */
  text: string;
}

const LOOKS = [
  { wall: 'concrete', back: 'corten', door: 'wood', text: '#1b1b1c' },
  { wall: 'travertine', back: 'wood', door: 'bronze', text: '#241c15' },
  { wall: 'corten', back: 'concrete', door: 'steel#2a2b2d', text: '#f3e7d6' },
  { wall: 'concrete#8f8b86', back: 'travertine', door: 'wood', text: '#f1ece3' },
];

export const PAVILIONS: PavilionSpec[] = CORRIDOR_PROJECTS.map((project, index) => {
  // the sun crosses overhead at noon, halfway along: rooms 1-2 face the morning, 3-4 the afternoon
  const side: 1 | -1 = index < 2 ? 1 : -1;
  const z = -52 - index * 18;
  return {
    id: project.id,
    index,
    side,
    z,
    x: side * (PAV.front + PAV.d / 2),
    doorZ: z - PAV.doorShift,
    rest: 0.27 + index * 0.11,
    ...LOOKS[index % LOOKS.length],
  };
});

/** The man who waves you in, just behind the name. */
export const HOST = { x: 0.85, z: -13.8, rest: 0.1 };
/** Length of the opening, seconds: the camera settles on the name, it cracks, the walk begins. */
export const OPENING = 3.4;
export const BOOK = { x: 3.3, z: -30.5 };
export const GALLERY_Z = -124;
export const SKILLS_Z = -146;
export const TOWER_Z = -186;
export const PIER_END_Z = -206;

// ---------- camera ----------
interface Key {
  p: number;
  pos: [number, number, number];
  look: [number, number, number];
  /** extra distance to back off on tall, narrow screens */
  pull?: number;
  /** slides the subject sideways on wide screens, to leave room for the text */
  shift?: number;
  /** same, but on portrait screens */
  turn?: number;
}

const KEYS: Key[] = [
  { p: 0, pos: [-5.4, 1.9, 21.6], look: [-0.5, 1.75, 0], pull: 23 },
  { p: 0.042, pos: [-1.6, 2.2, 10.5], look: [0.2, 1.9, -8], pull: 6 },
  { p: 0.07, pos: [-0.1, 1.95, 1], look: [0.8, 1.6, -13.8] },
  { p: 0.094, pos: [-0.75, 1.72, -9.2], look: [0.3, 1.34, -13.8] },
  { p: 0.106, pos: [-0.85, 1.72, -9.9], look: [0.3, 1.36, -13.9] },
  { p: 0.126, pos: [-1.3, 2.0, -14.8], look: [1.3, 2.2, -29] },
  { p: 0.15, pos: [-0.2, 2.25, -20.6], look: [0.9, 2.3, -30.5], pull: 2.5 },
  { p: 0.172, pos: [-0.8, 2.2, -22.4], look: [0.7, 2.3, -31.5], pull: 2 },
  { p: 0.215, pos: [-0.9, 2, -36], look: [1.5, 2.2, -50] },
];

PAVILIONS.forEach((v, i) => {
  const s = v.side;
  KEYS.push(
    { p: v.rest - 0.012, pos: [-1.9 * s, 2.05, v.z + 10.4], look: [4.6 * s, 2.75, v.z - 1.2], pull: 1.8, turn: 1.5 * s },
    { p: v.rest + 0.018, pos: [-2.1 * s, 2.05, v.z + 8.6], look: [5.2 * s, 2.7, v.z - 1.6], pull: 1.8, turn: 1.5 * s }
  );
  if (i < PAVILIONS.length - 1) {
    KEYS.push({ p: v.rest + 0.064, pos: [-0.3 * s, 2, v.z - 3.8], look: [-1.6 * s, 2.5, v.z - 16] });
  }
});

KEYS.push(
  { p: 0.66, pos: [0, 2, -112.5], look: [0, 2.3, -128] },
  { p: 0.705, pos: [0, 2.2, -122], look: [0, 2.9, -140] },
  { p: 0.755, pos: [0, 3.3, -131.5], look: [0, 3.2, -148], pull: 10 },
  { p: 0.782, pos: [0, 4.1, -133.5], look: [0, 3.5, -149], pull: 10 },
  { p: 0.822, pos: [0, 9, -149], look: [0, 6.6, -174] },
  { p: 0.872, pos: [0, 6.2, -160], look: [0, 7, -186], pull: 6, shift: -3.4 },
  { p: 0.9, pos: [0, 5.6, -162.5], look: [0, 6.8, -186], pull: 5, shift: -3.4 },
  { p: 0.94, pos: [0, 2.6, -181], look: [0, 2.8, -205] },
  { p: 1, pos: [0, 2.1, -196], look: [0, 4.4, -216], pull: 2, shift: 5.6 }
);

/**
 * Monotone cubic (Fritsch-Carlson). Velocity is continuous through every key,
 * so the walk never brakes to a halt between stops, and it never overshoots.
 */
function monotone(xs: number[], ys: number[]) {
  const n = xs.length;
  const d: number[] = [];
  const m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] > 0) {
      const h0 = xs[i] - xs[i - 1];
      const h1 = xs[i + 1] - xs[i];
      const w1 = 2 * h1 + h0;
      const w2 = h1 + 2 * h0;
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  m[n - 1] = d[n - 2] * 0.35; // settle gently at the very end
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h * m[i + 1]
    );
  };
}

const px = KEYS.map((k) => k.p);
const curves = [
  ...[0, 1, 2].map((a) => monotone(px, KEYS.map((k) => k.pos[a]))),
  ...[0, 1, 2].map((a) => monotone(px, KEYS.map((k) => k.look[a]))),
  monotone(px, KEYS.map((k) => k.pull ?? 0)),
  monotone(px, KEYS.map((k) => k.shift ?? 0)),
  monotone(px, KEYS.map((k) => k.turn ?? 0)),
];

type Vec = { x: number; y: number; z: number };

/** How far the camera backs off on a phone at p. */
export const pullAt = (p: number) => curves[6](p);

/** Writes camera position and look-at target for progress p. `narrow` is 0 (wide) .. 1 (phone). */
export function samplePath(p: number, narrow: number, pos: Vec, look: Vec) {
  pos.x = curves[0](p);
  pos.y = curves[1](p);
  pos.z = curves[2](p);
  look.x = curves[3](p) + curves[7](p) * (1 - narrow) + curves[8](p) * narrow;
  look.y = curves[4](p);
  look.z = curves[5](p);
  const pull = curves[6](p) * narrow;
  if (pull > 0.001) {
    const dx = pos.x - look.x;
    const dy = pos.y - look.y;
    const dz = pos.z - look.z;
    const l = Math.hypot(dx, dy, dz) || 1;
    // centre the subject as we back off, so it fills a phone screen
    pos.x = (pos.x + (dx / l) * pull) * (1 - narrow * 0.35);
    pos.y += Math.max(0, (dy / l) * pull) + pull * 0.05;
    pos.z += (dz / l) * pull;
  }
}

/** The man's model. Browsers keep it for good, so change the number when the file changes. */
export const HOST_FILE = '/host.dat?v=1';
