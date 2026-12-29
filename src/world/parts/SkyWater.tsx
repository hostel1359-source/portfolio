'use client';

import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { day, skyUniforms } from '../daylight';
import { rt } from '../store';

const SKY_FN = /* glsl */ `
  uniform vec3 uZenith, uMid, uHorizon, uGlow, uDisc, uWater, uOrb;
  uniform float uSize, uNight, uTime;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  vec3 skyColor(vec3 d){
    float h = max(d.y, 0.0);
    vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
    c = mix(c, uZenith, smoothstep(0.1, 0.72, h));
    float a = max(dot(d, uOrb), 0.0);
    c = mix(c, uGlow, clamp(pow(a, 10.0) * 0.38 + pow(a, 90.0) * 0.45, 0.0, 1.0) * mix(1.0, 0.42, uNight));
    return c;
  }`;

function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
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
          ${SKY_FN}
          void main(){
            vec3 d = normalize(vDir);
            vec3 c = skyColor(d);
            float up = max(d.y, 0.0);
            // long, thin cloud bands
            vec2 q = vec2(atan(d.x, -d.z) * 2.2, d.y * 15.0);
            float cl = n2(q * vec2(1.0, 1.0) + uTime * 0.008) * 0.6 + n2(q * vec2(2.7, 2.1) - uTime * 0.012) * 0.4;
            cl = smoothstep(0.56, 0.8, cl) * smoothstep(0.015, 0.09, up) * (1.0 - smoothstep(0.26, 0.5, up));
            cl *= 1.0 - smoothstep(2.6, 3.05, abs(atan(d.x, -d.z))); // the bands meet behind you, so thin them out there
            c = mix(c, mix(uDisc, uGlow, 0.35), cl * mix(0.5, 0.06, uNight));
            // stars
            if (uNight > 0.02) {
              vec2 g = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0))) * 62.0;
              vec2 id = floor(g); float r = h21(id);
              vec2 o = vec2(h21(id + 3.1), h21(id + 7.7)) * 0.6 + 0.2;
              float s = smoothstep(0.13 * r + 0.02, 0.0, length(fract(g) - o)) * step(0.8, r);
              s *= 0.65 + 0.35 * sin(uTime * (1.0 + r * 3.0) + r * 40.0);
              c += s * smoothstep(0.05, 0.35, up) * smoothstep(0.35, 1.0, uNight);
            }
            // sun / moon
            float ang = acos(clamp(dot(d, uOrb), -1.0, 1.0));
            float disc = 1.0 - smoothstep(uSize - 0.0022, uSize, ang);
            vec3 face = uDisc;
            vec2 m = (d - uOrb).xy / uSize;
            float seas = n2(m * 1.7 + 11.3) * 0.6 + n2(m * 4.1 + 2.7) * 0.28 + n2(m * 9.0) * 0.12;
            face *= 1.0 - uNight * (0.2 * smoothstep(0.42, 0.72, seas) + 0.08 * dot(m, m));
            c = mix(c, face, disc * step(-0.02, d.y));
            c += (h21(gl_FragCoord.xy) - 0.5) / 255.0;
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    []
  );
  const geo = useMemo(() => new THREE.SphereGeometry(10, 32, 20), []);
  // drawn after the buildings, so covered sky pixels cost nothing
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />;
}

const WATER = {
  name: 'StillWater',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUvP;
    varying vec3 vW;
    void main(){
      vUvP = textureMatrix * vec4(position, 1.0);
      vW = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uMirror;
    varying vec4 vUvP;
    varying vec3 vW;
    ${SKY_FN}
    void main(){
      vec3 V = vW - cameraPosition;
      float dist = length(V);
      V /= dist;
      float calm = 1.0 / (1.0 + dist * 0.045);
      vec2 w = vW.xz;
      float t = uTime;
      vec2 n = vec2(
        n2(w * vec2(0.55, 1.5) + vec2(t * 0.22, t * 0.31)) + n2(w * vec2(1.7, 3.6) - vec2(t * 0.35, t * 0.2)) * 0.5 - 0.75,
        n2(w * vec2(0.6, 1.7) + vec2(9.0 - t * 0.18, t * 0.27)) + n2(w * vec2(1.9, 3.9) + vec2(t * 0.3, 5.0)) * 0.5 - 0.75
      );
      vec3 mirrorSky = skyColor(normalize(vec3(V.x + n.x * 0.05, abs(V.y) + 0.01, V.z)));
      vec4 uv = vUvP;
      uv.xy += n * vec2(0.03, 0.055) * uv.w * (0.35 + calm * 0.65);
      vec3 refl = mix(mirrorSky, texture2DProj(tDiffuse, uv).rgb, uMirror);
      float fres = mix(0.34, 0.96, pow(1.0 - abs(V.y), 2.4));
      vec3 c = mix(uWater, refl, fres);
      // glitter path under the sun or moon
      vec3 R = reflect(V, normalize(vec3(n.x * 0.16, 1.0, n.y * 0.16)));
      float g = pow(max(dot(R, normalize(uOrb + vec3(0.0, 0.02, 0.0))), 0.0), 260.0);
      c += uDisc * g * 0.7;
      c = mix(c, uHorizon, smoothstep(70.0, 330.0, dist));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
};

/** Set by the quality governor: 1 = real reflections, 0 = sky-only (no second render). */
export const water = { mirror: 1 };

function Water({ detail }: { detail: number }) {
  const mesh = useMemo(() => {
    const m = new Reflector(new THREE.PlaneGeometry(1400, 1400), {
      textureWidth: detail,
      textureHeight: Math.round(detail * 0.5625),
      multisample: 0,
      shader: WATER,
    });
    const mat = m.material as THREE.ShaderMaterial;
    Object.assign(mat.uniforms, skyUniforms, { uMirror: { value: 1 } });
    const renderMirror = m.onBeforeRender;
    m.onBeforeRender = (...args) => {
      mat.uniforms.uMirror.value = water.mirror;
      if (water.mirror) renderMirror.apply(m, args);
    };
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, -0.55, -100);
    return m;
  }, [detail]);
  useEffect(() => () => mesh.dispose(), [mesh]);
  return <primitive object={mesh} />;
}

export default function SkyWater({ detail }: { detail: number }) {
  useFrame(() => {
    skyUniforms.uTime.value = rt.time;
    skyUniforms.uNight.value = day.night;
  });
  return (
    <>
      <Sky />
      <Water detail={detail} />
    </>
  );
}
