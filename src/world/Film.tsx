'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO } from '@react-three/postprocessing';
import { BlendFunction, Effect, type EffectComposer as Composer } from 'postprocessing';
import * as THREE from 'three';
import { day } from './daylight';
import { useQuality } from './quality';
import { rt } from './store';

/** The last step from light to picture: exposure, film response, a warm/cool split, vignette and grain. */
class Grade extends Effect {
  constructor() {
    super(
      'Grade',
      /* glsl */ `
      uniform float uExposure, uGrain, uClock, uFade;
      const mat3 IN_ = mat3(0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859);
      const mat3 OUT_ = mat3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405);
      const mat3 TO20 = mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956);
      const mat3 FROM20 = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187);
      float grainOf(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
      float tone(vec3 c){ float l = dot(c, vec3(0.2126, 0.7152, 0.0722)) * uExposure; return l / (1.0 + l); }
      #ifdef SOFT
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
        vec3 c = max(inputColor.rgb, 0.0) * uExposure * 0.72;
        c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
        outputColor = vec4(clamp(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.12), 0.0, 1.0) * uFade, 1.0);
      }
      #else
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
        vec3 c = max(inputColor.rgb, 0.0) * uExposure;
        // bring out fine detail: compare each pixel with its neighbours, gently, and never enough to ring
        vec2 px = texelSize;
        float mid = tone(texture2D(inputBuffer, uv).rgb);
        float near = (tone(texture2D(inputBuffer, uv + vec2(px.x, 0.0)).rgb) + tone(texture2D(inputBuffer, uv - vec2(px.x, 0.0)).rgb)
                    + tone(texture2D(inputBuffer, uv + vec2(0.0, px.y)).rgb) + tone(texture2D(inputBuffer, uv - vec2(0.0, px.y)).rgb)) * 0.25;
        c *= clamp(1.0 + 0.9 * (mid - near) / max(mid, 0.06), 0.84, 1.2);
        vec2 q = uv - 0.5;
        c *= mix(1.0, smoothstep(1.05, 0.22, length(q * vec2(1.0, 0.86))), 0.42);
        // film response: highlights roll off and lose colour instead of clipping
        c = IN_ * (TO20 * c);
        c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
        vec3 x2 = c * c, x4 = x2 * x2;
        c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = pow(max(c, 0.0), vec3(1.28)); // print contrast
        l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = l + (c - l) * 1.24;
        // shadows lean to steel blue, highlights to tungsten
        c *= mix(vec3(0.955, 0.995, 1.06), vec3(1.022, 1.0, 0.965), smoothstep(0.08, 0.62, l));
        c = pow(max(OUT_ * c, 0.0), vec3(2.2));
        c = clamp(FROM20 * c, 0.0, 1.0);
        float g = grainOf(uv * 1.37 + uClock) - 0.5;
        c += c * g * uGrain * (1.0 - l * 0.6) + g / 420.0;
        outputColor = vec4(max(c, 0.0) * uFade, 1.0);
      }
      #endif`,
      {
        blendFunction: BlendFunction.SRC,
        defines: new Map(rt.soft ? [['SOFT', '1']] : []),
        uniforms: new Map<string, THREE.Uniform>([
          ['uExposure', new THREE.Uniform(1)],
          ['uGrain', new THREE.Uniform(0.13)],
          ['uClock', new THREE.Uniform(0)],
          ['uFade', new THREE.Uniform(1)],
        ]),
      }
    );
  }
}

export default function Film({ small }: { small: boolean }) {
  const grade = useMemo(() => new Grade(), []);
  const ao = useRef<any>(null);
  const composer = useRef<Composer>(null);
  const q = useQuality();
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);

  useEffect(() => {
    const c = ao.current?.configuration;
    if (!c) return;
    // nothing here is see-through enough to need the extra passes
    c.autoDetectTransparency = false;
    c.transparencyAware = false;
  }, []);

  // the pipeline keeps its own buffers, and does not notice by itself when the canvas changes resolution
  useEffect(() => {
    const c = composer.current;
    if (!c) return;
    const samples = small ? 0 : q.samples;
    if (c.multisampling !== samples) c.multisampling = samples;
    if (ao.current) ao.current.enabled = q.ao;
    c.setSize(size.width, size.height);
  }, [q, size, dpr, small]);

  useFrame(() => {
    const u = grade.uniforms;
    u.get('uExposure')!.value = day.exposure * (1 + rt.roomBlend * 0.35);
    u.get('uClock')!.value = rt.reduced ? 0 : (Math.floor(rt.time * 24) % 61) * 0.0173;
  });

  return (
    <EffectComposer ref={composer} multisampling={small ? 0 : 4} frameBufferType={THREE.HalfFloatType} enableNormalPass={false}>
      {small ? <></> : <N8AO ref={ao} halfRes aoSamples={8} denoiseSamples={4} denoiseRadius={10} aoRadius={1.7} distanceFalloff={0.7} intensity={2.6} color="#0a0806" />}
      {rt.soft ? <></> : <Bloom mipmapBlur intensity={0.62} luminanceThreshold={1.15} luminanceSmoothing={0.5} radius={0.78} levels={7} />}
      <primitive object={grade} />
    </EffectComposer>
  );
}
