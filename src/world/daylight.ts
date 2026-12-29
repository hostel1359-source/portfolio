import * as THREE from 'three';

interface Hour {
  p: number;
  zenith: string;
  mid: string;
  horizon: string;
  glow: string;
  disc: string;
  water: string;
  sun: string;
  sunI: number;
  sky: string;
  ground: string;
  hemiI: number;
  /** where the light comes from: azimuth (deg, 0 = ahead of you, -90 = left), elevation (deg) */
  light: [number, number];
  /** where the visible disc sits */
  orb: [number, number];
  size: number;
  night: number;
}

const HOURS: Hour[] = [
  { // dawn, behind your left shoulder
    p: 0, zenith: '#5d8fe0', mid: '#f3b6bd', horizon: '#ffd9b0', glow: '#ffcf9a', disc: '#fff6df', water: '#3f7fb0',
    sun: '#ffd9ae', sunI: 2.5, sky: '#b9ccff', ground: '#ffb59c', hemiI: 1.25, light: [-128, 24], orb: [-38, 9], size: 0.045, night: 0,
  },
  { // morning
    p: 0.16, zenith: '#2f86ea', mid: '#8fd0f4', horizon: '#e2f4ee', glow: '#fff1cf', disc: '#ffffff', water: '#1f86b8',
    sun: '#fff0d4', sunI: 2.7, sky: '#bfe0ff', ground: '#ffc9ae', hemiI: 1.25, light: [-112, 40], orb: [-60, 40], size: 0.035, night: 0,
  },
  { // noon
    p: 0.41, zenith: '#1668de', mid: '#5db8f2', horizon: '#d3f0f3', glow: '#ffffff', disc: '#ffffff', water: '#0f7fb4',
    sun: '#fff6e6', sunI: 2.8, sky: '#b5dcff', ground: '#ffd0b0', hemiI: 1.2, light: [-104, 50], orb: [-90, 58], size: 0.03, night: 0,
  },
  { // just past noon: the light has crossed over
    p: 0.47, zenith: '#2a72dc', mid: '#8cc4ee', horizon: '#f3ead0', glow: '#fff0cf', disc: '#ffffff', water: '#1a7eb0',
    sun: '#ffeccb', sunI: 2.8, sky: '#bcdaff', ground: '#ffc9a4', hemiI: 1.25, light: [106, 46], orb: [90, 50], size: 0.03, night: 0,
  },
  { // golden hour
    p: 0.6, zenith: '#3f7fd6', mid: '#f7cf9c', horizon: '#ffc76e', glow: '#ffb14f', disc: '#fff0c4', water: '#2f7ca3',
    sun: '#ffc27a', sunI: 2.9, sky: '#c6d2ff', ground: '#ffab7d', hemiI: 1.15, light: [112, 27], orb: [40, 14], size: 0.05, night: 0,
  },
  { // sunset, straight ahead over the skills
    p: 0.76, zenith: '#4b3fae', mid: '#f0567f', horizon: '#ff9a4a', glow: '#ff7a3c', disc: '#ffe7a6', water: '#5a3f94',
    sun: '#ff9a62', sunI: 2.1, sky: '#d99bff', ground: '#ff8f7a', hemiI: 1.45, light: [118, 20], orb: [17, 8], size: 0.085, night: 0.12,
  },
  { // dusk
    p: 0.885, zenith: '#161653', mid: '#5a2f8f', horizon: '#f0705a', glow: '#ff7050', disc: '#ffb27a', water: '#241c5e',
    sun: '#b48cff', sunI: 0.8, sky: '#7f78e8', ground: '#c2558a', hemiI: 1.1, light: [120, 30], orb: [14, -4], size: 0.085, night: 0.7,
  },
  { // night, moon over the end of the pier
    p: 1, zenith: '#050824', mid: '#10195c', horizon: '#2c3f96', glow: '#7f9cff', disc: '#f4f1ff', water: '#0a1140',
    sun: '#a9bcff', sunI: 1.15, sky: '#5566d8', ground: '#33307f', hemiI: 0.95, light: [150, 38], orb: [0, 15], size: 0.1, night: 1,
  },
];

const dir = ([az, el]: [number, number]) => {
  const a = THREE.MathUtils.degToRad(az);
  const e = THREE.MathUtils.degToRad(el);
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
};

const COLORS = ['zenith', 'mid', 'horizon', 'glow', 'disc', 'water', 'sun', 'sky', 'ground'] as const;
type ColorKey = (typeof COLORS)[number];

const baked = HOURS.map((h) => ({
  p: h.p,
  colors: Object.fromEntries(COLORS.map((k) => [k, new THREE.Color(h[k])])) as Record<ColorKey, THREE.Color>,
  light: h.light,
  orb: h.orb,
  nums: [h.sunI, h.hemiI, h.size, h.night],
}));

const c = () => new THREE.Color();

/** Live values. The colour objects double as shared shader uniforms. */
export const day = {
  zenith: c(), mid: c(), horizon: c(), glow: c(), disc: c(), water: c(), sun: c(), sky: c(), ground: c(),
  light: new THREE.Vector3(0, 1, 0),
  orb: new THREE.Vector3(0, 1, 0),
  sunI: 1, hemiI: 1, size: 0.05, night: 0,
};

export const skyUniforms = {
  uZenith: { value: day.zenith },
  uMid: { value: day.mid },
  uHorizon: { value: day.horizon },
  uGlow: { value: day.glow },
  uDisc: { value: day.disc },
  uWater: { value: day.water },
  uOrb: { value: day.orb },
  uSize: { value: 0.05 },
  uNight: { value: 0 },
  uTime: { value: 0 },
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function setHour(p: number) {
  let i = 0;
  while (i < baked.length - 2 && p > baked[i + 1].p) i++;
  const a = baked[i];
  const b = baked[i + 1];
  const t = THREE.MathUtils.smoothstep(p, a.p, b.p);
  for (const k of COLORS) day[k].lerpColors(a.colors[k], b.colors[k], t);
  // the sun crosses overhead between noon and golden hour, so blend directions, not angles
  day.light.copy(dir(a.light)).lerp(dir(b.light), t);
  if (day.light.y < 0.3) day.light.y = 0.3;
  day.light.normalize();
  day.orb.copy(dir([mix(a.orb[0], b.orb[0], t), mix(a.orb[1], b.orb[1], t)]));
  day.sunI = mix(a.nums[0], b.nums[0], t);
  day.hemiI = mix(a.nums[1], b.nums[1], t);
  day.size = mix(a.nums[2], b.nums[2], t);
  day.night = mix(a.nums[3], b.nums[3], t);
  skyUniforms.uSize.value = day.size;
  skyUniforms.uNight.value = day.night;
}
setHour(0);
