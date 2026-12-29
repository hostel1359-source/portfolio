'use client';

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { SKY_GLSL, day, skyUniforms } from '../daylight';
import { mirror } from '../materials';
import { quality, useQuality } from '../quality';
import { waveMap } from '../surface';
import { rt } from '../store';

/** Lit cloud deck. `STEPS` slices through a slab of vapour, each asking how much sun gets that far. */
const CLOUDS = /* glsl */ `
  uniform float uSteps;
  float vapour(vec2 p, float h, float lod){
    // weather: broad clear lanes between banks of cloud
    float front = textureLod(tNoise, p * 0.019 + uTime * vec2(0.00016, 0.00007) + 0.13, 1.0).r;
    vec4 a = textureLod(tNoise, p * 0.071 + uTime * vec2(0.00042, 0.0002), lod - 3.0);
    vec4 b = textureLod(tNoise, p.yx * 0.27 + a.rg * 0.07, lod - 1.0);
    float body = a.r * 0.62 + a.g * 0.22 + b.g * 0.2 + b.r * 0.1;
    float edge = 0.83 - uCloud * 0.34 - (front - 0.5) * 0.85;
    float k = smoothstep(edge, edge + 0.24, body - h * h * 0.1);
    float fine = textureLod(tNoise, p * 0.93 + b.rb * 0.03, lod).g;
    return clamp(k - (1.0 - k) * (0.75 - fine * 0.75) * (0.5 + h * 0.8), 0.0, 1.0);
  }
  #ifdef SOFT
  vec4 clouds(vec3 d, float jitter){
    if (d.y < 0.012) return vec4(0.0, 0.0, 0.0, 1.0);
    vec2 p = d.xz / (d.y + 0.055) * 1.6 + vec2(3.7, 1.9);
    float k = texture2D(tNoise, p * 0.071 + uTime * vec2(0.00042, 0.0002)).r * 0.65 + textureLod(tNoise, p.yx * 0.27, 1.0).g * 0.35;
    float a = smoothstep(0.8 - uCloud * 0.36, 1.06 - uCloud * 0.36, k) * smoothstep(0.012, 0.14, d.y) * 0.8;
    float toward = max(dot(d, uOrb), 0.0);
    vec3 lit = uSunC * uSunI * 0.045 * mix(1.0, 0.4, uNight) * (0.6 + toward * toward) * smoothstep(-0.14, 0.05, uOrb.y) + mix(uMid, uHorizon, 0.45) * uSkyI * 0.72;
    return vec4(lit * a, 1.0 - a);
  }
  #else
  vec4 clouds(vec3 d, float jitter){
    if (d.y < 0.012) return vec4(0.0, 0.0, 0.0, 1.0);
    float inv = 1.0 / (d.y + 0.055);
    float lod = clamp(log2(inv * inv * 0.55), 0.0, 6.0);
    vec2 sunStep = normalize(uOrb.xz + 1e-4) * 0.085 / max(uOrb.y + 0.35, 0.3);
    float cosA = dot(d, uOrb);
    float phase = 0.55 + 0.9 * pow(max(cosA, 0.0), 6.0) + 2.2 * pow(max(cosA, 0.0), 60.0);
    float through = 1.0; vec3 lit = vec3(0.0);
    vec3 sunL = uSunC * uSunI * 0.105 * mix(1.0, 0.5, uNight) * smoothstep(-0.14, 0.05, uOrb.y);
    vec3 amb = mix(uMid, uHorizon, 0.45) * uSkyI * 0.72;
    for (int i = 0; i < STEPS; i++) {
      if (float(i) >= uSteps) break;
      float h = (float(i) + jitter) / uSteps;
      vec2 p = d.xz * inv * (1.0 + h * 0.11) * 1.55 + vec2(3.7, 1.9);
      float k = vapour(p, h, lod);
      if (k > 0.01) {
        float shade = vapour(p + sunStep, h, lod + 0.7) + vapour(p + sunStep * 2.4, h, lod + 1.4) * 0.7;
        float a = 1.0 - exp(-k * 5.2 / uSteps * 1.6);
        lit += through * a * (sunL * phase * exp(-shade * 1.9) + amb * (0.62 + 0.5 * h));
        through *= 1.0 - a;
      }
    }
    // thin ice high above
    vec2 q = d.xz / (d.y + 0.13);
    float ice = textureLod(tNoise, q * vec2(0.05, 0.19) + textureLod(tNoise, q * 0.05, 2.0).a * 0.16 + 0.37, max(lod - 2.5, 0.0)).r;
    ice = smoothstep(0.54, 0.86, ice) * 0.36;
    lit += through * ice * (sunL * phase * 0.9 + amb);
    through *= 1.0 - ice;
    float fade = smoothstep(0.012, 0.11, d.y);
    return vec4(lit * fade, 1.0 - (1.0 - through) * fade);
  }
  #endif`;

function skyMaterial(probe: boolean, steps: number) {
  return new THREE.ShaderMaterial({
    uniforms: { ...skyUniforms, uSteps: { value: steps } },
    defines: { STEPS: steps, ...(probe ? { PROBE: '' } : {}), ...(rt.soft ? { SOFT: '' } : {}) },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = position;
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      ${SKY_GLSL}
      ${CLOUDS}
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){
        vec3 d = normalize(vDir);
        vec3 c = skyColor(d);
        float ang = acos(clamp(dot(d, uOrb), -1.0, 1.0));
        #ifndef PROBE
          if (uNight > 0.02 && d.y > 0.0) {
            // stars: a few bright, many faint
            for (int i = 0; i < 2; i++) {
              vec2 g = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0))) * (i == 0 ? 70.0 : 150.0);
              vec2 id = floor(g) + float(i) * 57.0; float r = h21(id);
              vec2 o = vec2(h21(id + 3.1), h21(id + 7.7)) * 0.7 + 0.15;
              float s = smoothstep(i == 0 ? 0.075 : 0.11, 0.0, length(fract(g) - o)) * step(0.86, r);
              s *= 0.7 + 0.3 * sin(uTime * (1.0 + r * 3.0) + r * 40.0);
              c += mix(vec3(1.0, 0.86, 0.7), vec3(0.75, 0.87, 1.0), h21(id + 1.7)) * s * (0.25 + 5.0 * max(r - 0.86, 0.0)) * smoothstep(0.03, 0.4, d.y) * smoothstep(0.45, 1.0, uNight) * 0.8;
            }
          }
          float disc = 1.0 - smoothstep(uSize * 0.965, uSize, ang);
          if (disc > 0.0) {
            vec3 up = vec3(0.0, 1.0, 0.0), sx = normalize(cross(up, uOrb)), sy = cross(uOrb, sx);
            vec2 m = vec2(dot(d, sx), dot(d, sy)) / uSize; float rr = clamp(dot(m, m), 0.0, 1.0);
            // moon: dark seas, bright rayed craters, falling light at the limb
            vec2 mu = m * (1.0 + rr * 0.16);
            float seas = texture2D(tNoise, mu * 0.075 + vec2(0.21, 0.63)).r * 0.75 + texture2D(tNoise, mu * 0.21 + 0.4).r * 0.25;
            float rough = texture2D(tNoise, mu * 0.6).b * 0.6 + texture2D(tNoise, mu * 0.34 + 0.1).g * 0.4;
            float face = mix(1.0, 0.46, smoothstep(0.43, 0.6, seas)) * (0.72 + rough * 0.5);
            vec2 cr = mu - vec2(0.18, -0.62); float ray = exp(-dot(cr, cr) * 16.0) * 0.45; face += ray;
            vec3 moon = vec3(1.0, 0.965, 0.9) * face * pow(max(1.0 - rr, 0.02), 0.22) * 1.25;
            vec3 sun = uSunC * 34.0 * sqrt(1.0 - rr * 0.6);
            float lunar = smoothstep(0.75, 0.95, uNight);
            c = mix(c, mix(sun, moon, lunar), disc * smoothstep(-0.012, 0.004, d.y));
          }
        #endif
        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        vec4 k = clouds(d, jit);
        c = c * k.a + k.rgb;
        // clouds sink into the haze toward the horizon
        #ifdef PROBE
          if (d.y < 0.0) {
            // what comes back up from sea and warm stone
            vec3 below = mix(uWater * 1.6 * uSkyI, uHorizon * uSkyI * 0.34, 0.5) + uSunC * uSunI * 0.022 * max(uOrb.y, 0.0);
            c = mix(c, below, smoothstep(0.0, -0.12, d.y));
          }
          c = min(c, vec3(9.0));
        #endif
        gl_FragColor = vec4(min(max(c, vec3(0.0)), vec3(60.0)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
export const probeSky = () => skyMaterial(true, 5);

const WATER_Y = -0.42;

function waterMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...skyUniforms, ...mirror, tWave: waveMap },
    defines: rt.soft ? { SOFT: '' } : {},
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vW;
      ${SKY_GLSL}
      uniform sampler2D tMirror, tWave; uniform mat4 uMirrorM; uniform float uMirror;
      vec2 W(vec2 p){ return texture2D(tWave, p).xy * 2.0 - 1.0; }
      void main(){
        vec3 V = vW - cameraPosition; float dist = length(V); V /= dist;
        vec2 w = vW.xz; float t = uTime;
        float gust = texture2D(tNoise, w * 0.0021 + t * 0.0007).r;
        // four scales of the same sea, each drifting its own way
        #ifdef SOFT
          vec2 s = W(w.yx * 0.047 + t * vec2(-0.0062, 0.0051)) * 1.1 + W(w * 0.163 + t * vec2(0.013, 0.017)) * 0.8;
        #else
        vec2 s = W(w * 0.0135 + t * vec2(0.0021, 0.0034)) * 0.8
               + W(w.yx * 0.047 + t * vec2(-0.0062, 0.0051)) * 0.75
               + W(w * 0.163 + t * vec2(0.013, 0.017)) * 0.6
               + W(w.yx * 0.53 + t * vec2(-0.027, 0.034)) * 0.4 / (1.0 + dist * 0.03);
        #endif
        s *= mix(0.55, 1.35, smoothstep(0.3, 0.7, gust)) * 0.2;
        vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
        float ndv = max(dot(-V, N), 0.0);
        float fr = 0.02 + 0.98 * pow(1.0 - max(ndv, 0.03), 5.0);
        fr = min(fr, 0.93);

        vec3 R = reflect(V, N); R.y = abs(R.y) + 0.004; R = normalize(R);
        vec3 refl = skyColor(R);
        #ifndef SOFT
        if (uMirror > 0.5) {
          vec4 q = uMirrorM * vec4(vW.x, 0.0, vW.z, 1.0); vec2 uv = q.xy / q.w;
          vec2 off = N.xz * vec2(0.16, 0.42) * (0.35 + 0.65 / (1.0 + dist * 0.03));
          vec3 m = textureLod(tMirror, uv + off, 0.6).rgb * 0.4;
          m += textureLod(tMirror, uv + off * vec2(1.0, 1.6), 1.6).rgb * 0.35;
          m += textureLod(tMirror, uv + off * vec2(0.9, 0.35), 1.6).rgb * 0.25;
          refl = mix(refl, min(m, vec3(5.0)), smoothstep(620.0, 260.0, dist));
        }
        #endif
        // light that went in and came back: deep water, greener where a wave is thin and lit from behind
        vec3 deep = uWater * (0.32 + 0.9 * uSkyI);
        float crest = clamp((s.x * uOrb.x + s.y * uOrb.z) * 2.6 + 0.25, 0.0, 1.0);
        deep += uWater * vec3(0.8, 1.5, 1.35) * uSunC * uSunI * 0.055 * crest * max(uOrb.y + 0.12, 0.0) * (1.0 + 2.0 * pow(max(dot(V, uOrb), 0.0), 4.0));
        vec3 c = mix(deep, refl, fr);

        // sun or moon broken up into a glitter path
        vec3 Hh = normalize(uOrb - V); float nh = max(dot(normalize(vec3(N.x * 1.15, N.y, N.z * 1.15)), Hh), 0.0);
        float gl = pow(nh, 900.0) * 2.4 + pow(nh, 140.0) * 0.09;
        c += uSunC * uSunI * gl * smoothstep(-0.06, 0.03, uOrb.y) * mix(1.0, 0.8, uNight) * (0.35 + fr);
        c = aerial(c, vW);
        // Moon path. Far waves are too small to draw, so their tilt averages out and the moonlight with it:
        // put it back as the share of ripples that face the moon, broken into dashes that shrink with distance.
        float lunar = smoothstep(0.78, 1.0, uNight) * smoothstep(0.02, 0.14, uOrb.y);
        if (lunar > 0.0) {
          vec2 ax = normalize(uOrb.xz), side = vec2(-ax.y, ax.x), rel = w - cameraPosition.xz;
          vec2 miss = N.xz / N.y * 0.45 - Hh.xz / Hh.y;
          float across = dot(miss, side), along = dot(miss, ax);
          float path = exp(-across * across * 42.0 - along * along * 26.0);
          float core = exp(-across * across * 150.0 - along * along * 26.0);
          vec2 g = vec2(dot(rel, side) / pow(dist, 0.72) * 0.34, log2(dist) * 0.85);
          float rip = textureLod(tWave, g + t * vec2(0.006, -0.011), 1.0).y + textureLod(tWave, g * vec2(1.9, 2.3) - t * vec2(0.009, 0.014), 1.0).y - 1.0;
          float dash = smoothstep(-0.08, 0.3, rip);
          c += vec3(0.86, 0.92, 1.0) * lunar * (path * (0.03 + 0.7 * dash) + core * (0.1 + 1.35 * dash * dash));
        }
        gl_FragColor = vec4(min(max(c, vec3(0.0)), vec3(60.0)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export default function SkyWater({ small }: { small: boolean }) {
  const q = useQuality();
  const { gl, scene, camera } = useThree();

  const v = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(512, 288, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    mirror.tMirror.value = target.texture;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), skyMaterial(false, 10));
    sky.frustumCulled = false;
    sky.renderOrder = 5; // drawn after the buildings, so covered sky costs nothing
    const plane = new THREE.PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2);
    const sea = new THREE.Mesh(plane, waterMaterial());
    sea.position.set(0, WATER_Y, -100);
    sea.frustumCulled = false;
    sea.renderOrder = 4;
    const cam = new THREE.PerspectiveCamera();
    return { target, sky, sea, cam, flip: new THREE.Matrix4().makeScale(1, -1, 1), clip: new THREE.Vector4(), q: new THREE.Vector4(), plane: new THREE.Plane(), e: new THREE.Euler(), n: 0 };
  }, []);
  useEffect(() => {
    const w = small ? Math.min(q.mirror, 512) : q.mirror;
    mirror.uMirror.value = w ? 1 : 0;
    if (w) v.target.setSize(w, Math.round(w * 0.5625));
    v.sky.material.uniforms.uSteps.value = small ? Math.min(q.clouds, 5) : q.clouds;
    v.n = 0;
  }, [q, small, v]);
  useEffect(
    () => () => {
      v.target.dispose();
      v.sky.material.dispose();
      v.sea.material.dispose();
    },
    [v]
  );

  // before the main picture: the same view, seen upside down through the surface at y = 0
  useFrame(() => {
    skyUniforms.uTime.value = rt.time;
    // the matrix is stored with the picture, so a frame-old reflection still lines up
    if (!mirror.uMirror.value || v.n++ % quality().mirrorEvery) return;
    const cam = camera as THREE.PerspectiveCamera;
    cam.updateMatrixWorld();
    const c = v.cam;
    c.matrixAutoUpdate = false;
    const e = v.e.setFromQuaternion(cam.quaternion, 'YXZ');
    c.position.set(cam.position.x, -cam.position.y, cam.position.z);
    e.x *= -1;
    e.z *= -1;
    c.quaternion.setFromEuler(e);
    c.updateMatrix();
    c.updateMatrixWorld(true);
    c.projectionMatrix.copy(cam.projectionMatrix);
    // the picture is mirrored top to bottom: flip v when reading it back
    mirror.uMirrorM.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(c.projectionMatrix)
      .multiply(c.matrixWorldInverse);
    // cut away everything under the surface
    v.plane.set(new THREE.Vector3(0, 1, 0), 0.0).applyMatrix4(c.matrixWorldInverse);
    v.clip.set(v.plane.normal.x, v.plane.normal.y, v.plane.normal.z, v.plane.constant);
    const m = c.projectionMatrix.elements;
    v.q.set((Math.sign(v.clip.x) + m[8]) / m[0], (Math.sign(v.clip.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
    v.clip.multiplyScalar(2 / v.clip.dot(v.q));
    m[2] = v.clip.x;
    m[6] = v.clip.y;
    m[10] = v.clip.z + 1 - 0.003;
    m[14] = v.clip.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();

    const due = gl.shadowMap.needsUpdate;
    gl.shadowMap.needsUpdate = false;
    v.sea.visible = false;
    c.layers.set(0); // paving lives on layer 1: it is the mirror, so it must not be in the picture
    gl.setRenderTarget(v.target);
    gl.clear(); // the composer turns automatic clearing off, and old frames would pile up in here
    gl.render(scene, c);
    gl.setRenderTarget(null);
    v.sea.visible = true;
    gl.shadowMap.needsUpdate = due;
  }, 0.5);

  void day;
  return (
    <>
      <primitive object={v.sky} />
      <primitive object={v.sea} />
    </>
  );
}
