import * as THREE from 'three';
import { rt } from './store';

/** Shared, so every plaster surface reacts to nightfall together. */
export const plasterUniforms = { uNight: { value: 0 } };

function plasterise(mat: THREE.MeshLambertMaterial) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uNight = plasterUniforms.uNight;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 plWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          plWp = instanceMatrix * plWp;
        #endif
        vWp = (modelMatrix * plWp).xyz;`
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWp;
        uniform float uNight;
        float plHash(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float plNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(plHash(i),plHash(i+vec3(1,0,0)),f.x),mix(plHash(i+vec3(0,1,0)),plHash(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(plHash(i+vec3(0,0,1)),plHash(i+vec3(1,0,1)),f.x),mix(plHash(i+vec3(0,1,1)),plHash(i+vec3(1,1,1)),f.x),f.y),f.z); }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // hand-trowelled plaster: broad tonal drift, plus a soft contact shade where walls meet the ground
        float plTone = plNoise(vWp * 0.9) * 0.6 + plNoise(vWp * 3.7) * 0.4;
        diffuseColor.rgb *= 0.94 + plTone * 0.12;
        diffuseColor.rgb *= mix(0.86, 1.0, smoothstep(-0.4, 1.5, vWp.y));`
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 plN = inverseTransformDirection(normalize(vNormal), viewMatrix);
        float plWall = 1.0 - abs(plN.y);
        // warm uplighting that washes the walls after dark
        outgoingLight += diffuseColor.rgb * vec3(1.0, 0.56, 0.3) * uNight * plWall * 1.15 * exp(-max(vWp.y, 0.0) * 0.55);
        // hue-preserving shoulder: strong sun stays rich instead of clipping to neon
        float plM = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        if (plM > 0.7) outgoingLight *= (0.7 + 0.3 * (1.0 - exp(-(plM - 0.7) / 0.42))) / plM;
        #include <opaque_fragment>`
      );
  };
  mat.customProgramCacheKey = () => 'plaster';
  return mat;
}

/** One material for all merged architecture (colour comes from vertices). */
export const architecture = plasterise(new THREE.MeshLambertMaterial({ vertexColors: true }));

const cache = new Map<string, THREE.MeshLambertMaterial>();
export function plaster(color: string) {
  let m = cache.get(color);
  if (!m) {
    m = plasterise(new THREE.MeshLambertMaterial({ color }));
    cache.set(color, m);
  }
  return m;
}
/** For InstancedMesh with per-instance colours. */
export const plasterInstanced = plasterise(new THREE.MeshLambertMaterial({ color: '#ffffff' }));

/** Frame-rate independent smoothing. */
export const damp = (a: number, b: number, lambda: number, dt: number) => a + (b - a) * (1 - Math.exp(-lambda * dt));

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Damped spring step. Returns the new [value, velocity]. */
export function spring(v: number, vel: number, to: number, k: number, c: number, dt: number): [number, number] {
  if (rt.reduced) return [to, 0];
  const h = Math.min(dt, 1 / 30) / 2;
  for (let i = 0; i < 2; i++) {
    vel += (-(v - to) * k - vel * c) * h;
    v += vel * h;
  }
  return [v, vel];
}
