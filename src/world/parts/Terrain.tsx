'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { SKY_GLSL, envUniforms, skyUniforms } from '../daylight';

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x: number, y: number) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const f = x - i;
  const g = y - j;
  const u = f * f * (3 - 2 * f);
  const v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
};
const ridged = (x: number, y: number) => {
  let a = 0.5;
  let s = 0;
  let w = 1;
  for (let o = 0; o < 6; o++) {
    const n = 1 - Math.abs(noise(x, y) * 2 - 1);
    s += a * n * n * w;
    w = Math.min(1, n * 1.6);
    x = x * 2.03 + 17.3;
    y = y * 2.03 + 9.1;
    a *= 0.5;
  }
  return s;
};

/** One stretch of coast: rises from the sea along its near edge. */
function range(x0: number, z0: number, x1: number, z1: number, depth: number, peak: number, seed: number) {
  const L = Math.hypot(x1 - x0, z1 - z0);
  const nx = Math.round(L / 7);
  const nd = Math.round(depth / 7);
  const g = new THREE.PlaneGeometry(1, 1, nx, nd);
  const p = g.attributes.position;
  const dx = (x1 - x0) / L;
  const dz = (z1 - z0) / L;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5;
    const v = p.getY(i) + 0.5;
    const cove = (noise(u * L * 0.012 + seed, 3.1) - 0.5) * 90;
    const x = x0 + dx * u * L + dz * (v * depth + cove);
    const z = z0 + dz * u * L - dx * (v * depth + cove);
    const ends = THREE.MathUtils.smoothstep(u, 0, 0.16) * THREE.MathUtils.smoothstep(1 - u, 0, 0.16);
    const rise = THREE.MathUtils.smoothstep(v, 0, 0.62) * (1 - THREE.MathUtils.smoothstep(v, 0.72, 1) * 0.85);
    const big = 0.35 + noise(u * L * 0.004 + seed * 3, 7) * 0.95;
    const h = ridged(x * 0.0062 + seed, z * 0.0062) * peak * rise * ends * big;
    p.setXYZ(i, x, -3 + h * 1.35, z);
  }
  g.computeVertexNormals();
  return g;
}

/** Headlands on both sides and islands ahead, so the sea has a scale. */
export default function Terrain() {
  const { geos, mat } = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...skyUniforms, ...envUniforms },
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec3 vW, vN;
        void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec3 vW, vN;
        ${SKY_GLSL}
        void main(){
          vec3 n = normalize(vN); if (n.y < 0.0) n = -n;
          vec4 a = texture2D(tNoise, vW.xz * 0.012), b = texture2D(tNoise, vec2(vW.x + vW.z, vW.y * 1.7) * 0.021);
          n = normalize(n + vec3(a.r - 0.5, 0.0, a.g - 0.5) * 0.9 + vec3(b.r - 0.5, 0.0, b.b - 0.5) * 0.8);
          float scrub = smoothstep(0.62, 0.86, n.y + (a.b - 0.5) * 0.5) * smoothstep(120.0, 40.0, vW.y);
          vec3 rock = mix(vec3(0.17, 0.15, 0.13), vec3(0.32, 0.275, 0.23), b.g * 0.7 + a.r * 0.3) * (0.7 + 0.6 * b.r);
          vec3 alb = mix(rock, vec3(0.052, 0.062, 0.032) * (0.6 + a.b), scrub * 0.85);
          alb *= mix(0.45, 1.0, smoothstep(-1.0, 3.5, vW.y));
          float sun = max(dot(n, uOrb), 0.0) * smoothstep(-0.05, 0.06, uOrb.y);
          vec3 c = alb * (uSunC * uSunI * sun * 0.318 + mix(uHorizon * 0.5, uMid, n.y * 0.5 + 0.5) * uSkyI * 0.95);
          gl_FragColor = vec4(max(aerial(c, vW), vec3(0.0)), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    return {
      mat,
      geos: [
        range(-150, 120, -330, -420, 300, 118, 1.7),
        range(210, -520, 170, 60, 300, 96, 5.3),
        range(-620, -640, -150, -900, 260, 150, 9.1),
        range(190, -960, 760, -700, 260, 170, 12.4),
        range(-150, -1300, 420, -1320, 260, 92, 21.9),
      ],
    };
  }, []);
  return (
    <>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} material={mat} renderOrder={3} />
      ))}
    </>
  );
}
