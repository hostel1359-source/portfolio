import * as THREE from 'three';
import { SKY_GLSL, envUniforms, skyUniforms } from './daylight';
import { surfaces, type Kind } from './surface';
import { rt } from './store';

/** What the still water and polished floors see. Written once per frame by SkyWater. */
export const mirror = {
  tMirror: { value: new THREE.Texture() as THREE.Texture },
  uMirrorM: { value: new THREE.Matrix4() },
  /** 1 = real reflections, 0 = sky only (set by the quality governor) */
  uMirror: { value: 1 },
};

const ENV_PARS = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(/textureCubeUV\( envMap, /g, 'skylight( ');
const ONE_SIDED = THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0');

/**
 * The same materials with a tenth of the arithmetic, for browsers that draw without a graphics card:
 * baked colour, one sun with its shadow, sky light from above and below, lamps, haze.
 */
const SOFT_FRAGMENT = /* glsl */ `
  uniform vec3 diffuse; uniform float opacity, roughness, metalness;
  varying vec3 vWp; varying vec3 vNw; varying vec2 vS; varying vec3 vNormal; varying vec3 vViewPosition;
  #include <common>
  #include <packing>
  #include <color_pars_fragment>
  #include <uv_pars_fragment>
  #include <map_pars_fragment>
  #include <alphatest_pars_fragment>
  #include <emissivemap_pars_fragment>
  uniform vec3 emissive;
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  ${SKY_GLSL}
  #ifdef SURF
    uniform sampler2D tA; uniform vec2 uS;
  #endif
  void main(){
    vec4 diffuseColor = vec4(diffuse, opacity);
    #include <map_fragment>
    #include <color_fragment>
    #include <alphatest_fragment>
    vec3 totalEmissiveRadiance = emissive;
    #include <emissivemap_fragment>
    vec3 n = normalize(vNw), V = normalize(vWp - cameraPosition);
    #ifndef LEAF
      if (dot(n, V) > 0.0) n = -n;
    #endif
    float rough = roughness;
    #ifdef SURF
      vec4 sA = texture2D(tA, vS / uS); diffuseColor.rgb *= sA.rgb * sA.rgb; rough *= sA.a;
    #endif
    float sun = 0.0; vec3 lit = vec3(0.0);
    #if NUM_DIR_LIGHTS > 0
      vec3 L = inverseTransformDirection(directionalLights[0].direction, viewMatrix);
      sun = max(dot(n, L), 0.0);
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        if (sun > 0.0 && receiveShadow) {
          DirectionalLightShadow q = directionalLightShadows[0];
          sun *= getShadow(directionalShadowMap[0], q.shadowMapSize, q.shadowIntensity, q.shadowBias, q.shadowRadius, vDirectionalShadowCoord[0]);
        }
      #endif
      lit = directionalLights[0].color * sun * 0.318;
    #endif
    vec3 above = mix(uMid, uHorizon, 0.4) * uSkyI, below = uHorizon * uSkyI * 0.3 + uSunC * uSunI * 0.02;
    lit += mix(below, above, n.y * 0.5 + 0.5) * 0.9;
    vec3 c = diffuseColor.rgb * lit * (1.0 - metalness * 0.75) + totalEmissiveRadiance;
    vec3 R = reflect(V, n);
    float f = pow(1.0 - max(dot(-V, n), 0.0), 5.0);
    c += skyColor(vec3(R.x, abs(R.y), R.z)) * mix(vec3(0.03 + 0.4 * f) * (1.0 - rough), diffuseColor.rgb * 0.8, metalness);
    #ifdef LEAF
      c += diffuseColor.rgb * uSunC * uSunI * 0.07 * vec3(0.9, 1.0, 0.45);
    #endif
    #ifdef WASH
      if (uNight > 0.01) {
        float wy = max(vWp.y, 0.0), wx = (fract((abs(vNw.x) > 0.5 ? vWp.z : vWp.x) / 2.4) - 0.5) * 2.4;
        c += diffuseColor.rgb * vec3(1.0, 0.6, 0.31) * exp(-wx * wx / (0.05 + wy * 0.32) - wy * 0.34) * smoothstep(0.0, 0.25, wy) * uNight * 2.7 * (1.0 - abs(n.y));
      }
    #endif
    gl_FragColor = vec4(clamp(aerial(c, vWp), vec3(0.0), vec3(60.0)), diffuseColor.a);
  }`;

interface Opts {
  color?: THREE.ColorRepresentation;
  metal?: number;
  rough?: number;
  bump?: number;
  vertexColors?: boolean;
  /** polished: picks up mirror reflections */
  floor?: boolean;
  /** foliage: sways, and lets light through */
  leaf?: boolean;
  /** washed by uplights after dark */
  wash?: boolean;
  extra?: Partial<THREE.MeshStandardMaterialParameters>;
}

/**
 * One physically based material for everything solid. `kind` picks a baked surface (UVs are in metres);
 * null means a plain finish such as paint. All of them share the same skylight, haze and weathering.
 */
export function pbr(kind: Kind | null, o: Opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: o.color ?? '#ffffff',
    metalness: o.metal ?? (kind === 'bronze' ? 1 : 0),
    roughness: o.rough ?? 1,
    vertexColors: o.vertexColors ?? false,
    ...o.extra,
  });
  const s = kind && surfaces[kind];
  m.defines = { ...m.defines };
  if (s) m.defines.SURF = '';
  if (o.floor) m.defines.FLOOR = '';
  if (o.leaf) m.defines.LEAF = '';
  if (o.wash) m.defines.WASH = '';

  m.onBeforeCompile = (p) => {
    Object.assign(p.uniforms, skyUniforms, envUniforms, mirror);
    if (s) Object.assign(p.uniforms, { tA: s.a, tN: s.n, uS: s.size, uBump: { value: o.bump ?? 1 } });
    p.vertexShader = p.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vNw; varying vec2 vS; uniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef LEAF
          vec4 lw = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            lw = instanceMatrix * lw;
          #endif
          float sw = clamp(position.y * 0.12, 0.0, 1.0);
          transformed.xz += sw * sw * 0.16 * vec2(sin(uTime * 0.9 + lw.x * 0.4 + lw.z * 0.3), cos(uTime * 0.7 + lw.z * 0.5));
          transformed += 0.012 * sin(uTime * 3.1 + position.x * 9.0 + position.y * 7.0 + position.z * 8.0);
        #endif`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 wq = vec4(transformed, 1.0); vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn;
        #endif
        vWp = (modelMatrix * wq).xyz; vNw = mat3(modelMatrix) * wn; vS = uv;`
      );
    if (rt.soft) {
      p.fragmentShader = SOFT_FRAGMENT;
      return;
    }
    p.fragmentShader = p.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWp; varying vec3 vNw; varying vec2 vS;
        ${SKY_GLSL}
        uniform sampler2D tEnvA, tEnvB; uniform float uEnvMix;
        #ifdef SURF
          uniform sampler2D tA, tN; uniform vec2 uS; uniform float uBump;
          mat3 frameOf(vec3 e, vec3 n, vec2 st){
            vec3 q0 = dFdx(e), q1 = dFdy(e); vec2 s0 = dFdx(st), s1 = dFdy(st);
            vec3 q1p = cross(q1, n), q0p = cross(n, q0);
            vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y;
            float det = max(dot(T, T), dot(B, B)); float k = det == 0.0 ? 0.0 : inversesqrt(det);
            return mat3(T * k, B * k, n);
          }
        #endif
        #ifdef FLOOR
          uniform sampler2D tMirror; uniform mat4 uMirrorM; uniform float uMirror;
        #endif`
      )
      .replace(
        '#include <envmap_physical_pars_fragment>',
        `#ifdef USE_ENVMAP
          vec4 skylight(vec3 d, float r){ return mix(textureCubeUV(tEnvA, d, r), textureCubeUV(tEnvB, d, r), uEnvMix); }
        #endif
        ${ENV_PARS}`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float cav = 1.0, damp_ = 0.0, wet_ = 0.0;
        #ifdef SURF
          vec4 sA = texture2D(tA, vS / uS); vec4 sN = texture2D(tN, vS / uS);
          float wallness = 1.0 - smoothstep(0.3, 0.7, abs(normalize(vNw).y));
          vec2 mq = mix(vWp.xz, vec2(vWp.x + vWp.z, vWp.y), wallness);
          float macro = texture2D(tNoise, mq * 0.043).a * 0.6 + texture2D(tNoise, mq * 0.013 + 0.3).r * 0.4;
          float runs = texture2D(tNoise, vec2(mq.x * 0.21, mq.y * 0.017)).r;
          diffuseColor.rgb *= sA.rgb * sA.rgb * mix(0.72, 1.24, macro) * mix(1.0, mix(0.8, 1.08, runs), wallness);
          // tide line: stone stays dark and slick where the sea reaches it
          damp_ = smoothstep(0.32, -0.12, vWp.y + (macro - 0.5) * 0.4) * wallness;
          diffuseColor.rgb *= 1.0 - damp_ * 0.55;
          cav = sN.b;
          #ifdef FLOOR
            // last night's rain: shallow pools between the drier slabs
            wet_ = smoothstep(0.44, 0.53, texture2D(tNoise, vWp.xz * 0.043 + 0.17).r + (sN.b - 1.0) * 0.12) * smoothstep(0.6, 0.95, normalize(vNw).y);
            diffuseColor.rgb *= 1.0 - wet_ * 0.42;
          #endif
        #endif`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        #ifdef SURF
          roughnessFactor = clamp(roughnessFactor * sA.a * (1.0 - damp_ * 0.6) * (1.0 - wet_ * 0.82), 0.05, 1.0);
        #endif`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        #ifdef SURF
          vec3 nm; nm.xy = (sN.xy * 2.0 - 1.0) * uBump * (1.0 - wet_ * 0.88); nm.z = sqrt(max(0.05, 1.0 - dot(nm.xy, nm.xy)));
          normal = normalize(frameOf(-vViewPosition, normal, vS) * nm);
          // relief too fine for the pixel becomes roughness, not sparkle
          vec3 dn = fwidth(normal); roughnessFactor = sqrt(min(1.0, roughnessFactor * roughnessFactor + min(dot(dn, dn) * 0.35, 0.45)));
        #endif`
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= cav; reflectedLight.indirectSpecular *= cav;`
      )
      .replace(
        '#include <opaque_fragment>',
        `
        vec3 toCam = normalize(cameraPosition - vWp);
        #ifdef LEAF
          // sunlight glowing through leaves seen from their shaded side
          float thru = pow(max(dot(-toCam, uOrb), 0.0), 3.0);
          outgoingLight += diffuseColor.rgb * uSunC * uSunI * (0.05 + 0.2 * thru) * vec3(0.9, 1.0, 0.45);
        #endif
        #ifdef FLOOR
          vec3 fn = inverseTransformDirection(normal, viewMatrix);
          float up = smoothstep(0.6, 0.95, vNw.y);
          float ndv = max(dot(toCam, vec3(0.0, 1.0, 0.0)), 0.0);
          vec4 mv = uMirrorM * vec4(vWp, 1.0); vec2 mc = mv.xy / mv.w + fn.xz * vec2(0.05, 0.09);
          float blur = mix(1.2, 0.3, wet_) + roughnessFactor * mix(5.5, 3.0, wet_);
          vec3 seen = vec3(0.0);
          if (uMirror > 0.5) for (int i = 0; i < 5; i++) { float k = float(i) - 2.0; seen += textureLod(tMirror, mc + vec2(0.0, k * 0.0035 * blur), blur).rgb; }
          seen = min(seen * 0.2, vec3(6.0));
          float fr = mix(0.09, 0.3, wet_) + (1.0 - roughnessFactor * 0.55 - 0.06) * pow(1.0 - ndv, mix(4.4, 3.4, wet_));
          outgoingLight = mix(outgoingLight, totalDiffuse + reflectedLight.directSpecular * 0.6 + seen * fr * cav, up * uMirror);
        #endif
        #ifdef WASH
          // recessed uplights along the foot of the walls, one every 2.4 m
          if (uNight > 0.01) {
            float wy = max(vWp.y, 0.0);
            float wx = (fract((abs(vNw.x) > 0.5 ? vWp.z : vWp.x) / 2.4) - 0.5) * 2.4;
            float cone = exp(-wx * wx / (0.05 + wy * 0.32)) * exp(-wy * 0.34) * smoothstep(0.0, 0.25, wy);
            outgoingLight += diffuseColor.rgb * vec3(1.0, 0.6, 0.31) * cone * uNight * 2.7 * (1.0 - abs(normalize(vNw).y));
          }
        #endif
        outgoingLight = min(max(aerial(outgoingLight, vWp), vec3(0.0)), vec3(60.0));
        #include <opaque_fragment>`
      );
    if (o.leaf) p.fragmentShader = p.fragmentShader.replace('#include <normal_fragment_begin>', ONE_SIDED);
  };
  m.customProgramCacheKey = () => `pbr${s ? 1 : 0}${o.floor ? 1 : 0}${o.leaf ? 1 : 0}${o.wash ? 1 : 0}`;
  return m;
}

/** Light sources you can see: strips, bollards, lamps. They come up as the sky goes down. */
export const glowUniform = { value: new THREE.Color() };
export const glowMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff' });

/** The materials the buildings are made of. Tints come from vertex colours. */
export const buildMaterials = {
  concrete: pbr('concrete', { vertexColors: true, wash: true, bump: 1.1 }),
  travertine: pbr('travertine', { vertexColors: true, wash: true, bump: 1.1 }),
  floor: pbr('floor', { vertexColors: true, floor: true }),
  wood: pbr('wood', { vertexColors: true, wash: true, bump: 1.2 }),
  corten: pbr('corten', { vertexColors: true, wash: true, bump: 1.2 }),
  bronze: pbr('bronze', { vertexColors: true }),
  steel: pbr(null, { vertexColors: true, metal: 0.85, rough: 0.42 }),
  glow: glowMaterial,
};
export type Mat = keyof typeof buildMaterials;

/** Polished metal with a colour per instance, for the moving pieces inside the rooms. */
export const kinetic = pbr(null, { metal: 1, rough: 0.2 });
/** The same, but brushed and patinated. Instance colours multiply the bronze underneath. */
export const brushed = pbr('bronze', { bump: 1.4 });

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
