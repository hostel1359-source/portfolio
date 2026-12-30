import * as THREE from 'three';
import { noiseMap } from './surface';

interface Hour {
  p: number;
  zenith: string;
  mid: string;
  horizon: string;
  glow: string;
  /** overall sky brightness, and how strongly the air lights up around the sun */
  skyI: number;
  glowI: number;
  sun: string;
  sunI: number;
  /** how much of the light bouncing off sky and sea reaches surfaces */
  envI: number;
  water: string;
  /** where the light and the visible disc both are: azimuth (deg, 0 = ahead, -90 = left), elevation (deg) */
  orb: [number, number];
  size: number;
  haze: number;
  cloud: number;
  exposure: number;
  night: number;
}

const HOURS: Hour[] = [
  { // first light, low over the sea to the left, raking across the name
    p: 0, zenith: '#33557f', mid: '#8b9db4', horizon: '#eac3a0', glow: '#ff9a4c', skyI: 0.72, glowI: 1.25, sun: '#ffb677', sunI: 7.2, envI: 1.15,
    water: '#12303c', orb: [-126, 15], size: 0.012, haze: 0.0012, cloud: 0.56, exposure: 1.36, night: 0,
  },
  { // clear morning
    p: 0.16, zenith: '#27568f', mid: '#6f9ac6', horizon: '#d5dedf', glow: '#ffe2b0', skyI: 0.82, glowI: 0.7, sun: '#ffe3bd', sunI: 8.6, envI: 0.95,
    water: '#0f3b49', orb: [-122, 30], size: 0.011, haze: 0.0009, cloud: 0.54, exposure: 1.12, night: 0,
  },
  { // high sun
    p: 0.41, zenith: '#1f4f8c', mid: '#5f90c4', horizon: '#c9d9e2', glow: '#fff1d6', skyI: 0.86, glowI: 0.55, sun: '#fff0d9', sunI: 9, envI: 0.92,
    water: '#0d3f50', orb: [-112, 45], size: 0.01, haze: 0.0009, cloud: 0.56, exposure: 0.95, night: 0,
  },
  { // just past noon: the light has crossed over
    p: 0.47, zenith: '#25548d', mid: '#6d96c2', horizon: '#d8d9d2', glow: '#ffe9c4', skyI: 0.84, glowI: 0.65, sun: '#ffe9c9', sunI: 8.8, envI: 0.92,
    water: '#0f3d4c', orb: [112, 40], size: 0.01, haze: 0.0011, cloud: 0.56, exposure: 0.98, night: 0,
  },
  { // golden hour
    p: 0.6, zenith: '#345a88', mid: '#93a4b4', horizon: '#eec793', glow: '#ffa64d', skyI: 0.78, glowI: 1.15, sun: '#ffc27e', sunI: 8.4, envI: 0.95,
    water: '#17343c', orb: [100, 22], size: 0.012, haze: 0.0017, cloud: 0.58, exposure: 1.1, night: 0,
  },
  { // sunset, straight ahead over the languages
    p: 0.76, zenith: '#2a3a63', mid: '#7f6f8c', horizon: '#ee9152', glow: '#ff6a1f', skyI: 0.62, glowI: 1.5, sun: '#ff8d47', sunI: 6.4, envI: 1.15,
    water: '#141f30', orb: [19, 7.5], size: 0.021, haze: 0.0021, cloud: 0.6, exposure: 1.2, night: 0.14,
  },
  { // blue hour
    p: 0.885, zenith: '#0f1d3d', mid: '#2f4470', horizon: '#a8705c', glow: '#c8603a', skyI: 0.34, glowI: 0.6, sun: '#8fa6d8', sunI: 0.9, envI: 1.15,
    water: '#0a1526', orb: [16, -5], size: 0.02, haze: 0.0019, cloud: 0.5, exposure: 1.4, night: 0.74,
  },
  { // night, moon over the end of the pier
    p: 1, zenith: '#060b18', mid: '#101d38', horizon: '#25385a', glow: '#8aa9d8', skyI: 0.3, glowI: 0.42, sun: '#b9ccf2', sunI: 1.9, envI: 1.15,
    water: '#060d18', orb: [0, 15.5], size: 0.052, haze: 0.0014, cloud: 0.47, exposure: 1.5, night: 1,
  },
];
export const HOUR_COUNT = HOURS.length;

const dir = ([az, el]: [number, number]) => {
  const a = THREE.MathUtils.degToRad(az);
  const e = THREE.MathUtils.degToRad(el);
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
};

const COLORS = ['zenith', 'mid', 'horizon', 'glow', 'water', 'sun'] as const;
const NUMS = ['skyI', 'glowI', 'sunI', 'envI', 'size', 'haze', 'cloud', 'exposure', 'night'] as const;
type ColorKey = (typeof COLORS)[number];

const baked = HOURS.map((h) => ({
  ...h,
  colors: Object.fromEntries(COLORS.map((k) => [k, new THREE.Color(h[k])])) as Record<ColorKey, THREE.Color>,
}));

const c = () => new THREE.Color();

/** Live values. The colour objects double as shared shader uniforms. */
export const day = {
  zenith: c(), mid: c(), horizon: c(), glow: c(), water: c(), sun: c(),
  light: new THREE.Vector3(0, 1, 0),
  orb: new THREE.Vector3(0, 1, 0),
  skyI: 1, glowI: 1, sunI: 1, envI: 1, size: 0.01, haze: 0.001, cloud: 0.5, exposure: 1, night: 0,
};

const none = new THREE.Texture();
export const skyUniforms = {
  uZenith: { value: day.zenith },
  uMid: { value: day.mid },
  uHorizon: { value: day.horizon },
  uGlow: { value: day.glow },
  uSunC: { value: day.sun },
  uWater: { value: day.water },
  uOrb: { value: day.orb },
  uSkyI: { value: 1 },
  uGlowI: { value: 1 },
  uSunI: { value: 1 },
  uSize: { value: 0.01 },
  uHaze: { value: 0.001 },
  uCloud: { value: 0.5 },
  uNight: { value: 0 },
  uTime: { value: 0 },
  tNoise: noiseMap,
};

/** Skylight baked for each hour. Surfaces blend between the two nearest. */
export const envUniforms = { tEnvA: { value: none }, tEnvB: { value: none }, uEnvMix: { value: 0 } };
const envs: THREE.Texture[] = [];

export const SKY_GLSL = /* glsl */ `
  uniform vec3 uZenith, uMid, uHorizon, uGlow, uSunC, uWater, uOrb;
  uniform float uSkyI, uGlowI, uSunI, uSize, uHaze, uCloud, uNight, uTime;
  uniform sampler2D tNoise;
  // clear air: horizon band, deepening upward, lit up around the sun
  vec3 skyColor(vec3 d){
    float h = max(d.y, 0.0);
    vec3 c = mix(uHorizon, uMid, 1.0 - exp(-h * 8.5));
    c = mix(c, uZenith, smoothstep(0.04, 0.72, h));
    float a = max(dot(d, uOrb), 0.0), low = exp(-h * 4.5);
    c += uGlow * uGlowI * (pow(a, 5.0) * 0.22 * (0.2 + low) + pow(a, 40.0) * 0.4 + pow(a, 420.0) * 0.9);
    return c * uSkyI;
  }
  // distance fades into the colour of the air behind it
  vec3 aerial(vec3 c, vec3 wp){
    vec3 v = wp - cameraPosition; float d = length(v); v /= d;
    float f = 1.0 - exp(-d * uHaze * exp(-max(wp.y, 0.0) * 0.009));
    return mix(c, skyColor(normalize(vec3(v.x, max(v.y, 0.0) * 0.35 + 0.012, v.z))), f);
  }`;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function setHour(p: number) {
  let i = 0;
  while (i < baked.length - 2 && p > baked[i + 1].p) i++;
  const a = baked[i];
  const b = baked[i + 1];
  const t = THREE.MathUtils.smoothstep(p, a.p, b.p);
  for (const k of COLORS) day[k].lerpColors(a.colors[k], b.colors[k], t);
  for (const k of NUMS) day[k] = mix(a[k], b[k], t);
  // the sun crosses overhead between noon and golden hour, so blend directions there, angles elsewhere
  if (Math.abs(a.orb[0] - b.orb[0]) > 90) day.orb.copy(dir(a.orb)).lerp(dir(b.orb), t).normalize();
  else day.orb.copy(dir([mix(a.orb[0], b.orb[0], t), mix(a.orb[1], b.orb[1], t)]));
  day.light.copy(day.orb);
  // once the sun is under, a soft skylight takes over from high on the right, then hands over to the moon
  const under = 1 - THREE.MathUtils.smoothstep(day.orb.y, -0.02, 0.1);
  if (under > 0) day.light.lerp(dir([48, 42]), under);
  if (day.light.y < 0.12) day.light.y = 0.12;
  day.light.normalize();

  skyUniforms.uSkyI.value = day.skyI;
  skyUniforms.uGlowI.value = day.glowI;
  skyUniforms.uSunI.value = day.sunI;
  skyUniforms.uSize.value = day.size;
  skyUniforms.uHaze.value = day.haze;
  skyUniforms.uCloud.value = day.cloud;
  skyUniforms.uNight.value = day.night;
  if (envs.length) {
    envUniforms.tEnvA.value = envs[i];
    envUniforms.tEnvB.value = envs[i + 1];
    envUniforms.uEnvMix.value = t;
  }
}

/** Photograph the sky at every hour into a light probe. */
export function bakeSkylight(gl: THREE.WebGLRenderer, skyMaterial: THREE.Material) {
  const pm = new THREE.PMREMGenerator(gl);
  const scene = new THREE.Scene();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), skyMaterial);
  ball.frustumCulled = false;
  scene.add(ball);
  const out = baked.map((h) => {
    setHour(h.p);
    return pm.fromScene(scene, 0, 0.1, 100).texture;
  });
  envs.length = 0;
  envs.push(...out);
  pm.dispose();
  ball.geometry.dispose();
  setHour(0);
  return envs[0];
}
setHour(0);
