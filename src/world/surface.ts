import * as THREE from 'three';

/**
 * Every real-world surface in the scene, drawn once on the graphics card while the intro is up.
 * Nothing is downloaded. Each surface is two tiling images: colour + roughness, and relief + cavity.
 */
const LIB = /* glsl */ `
  uint pcg(uvec2 v){ v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u;
    v ^= v >> 16u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; return v.x; }
  float H(ivec2 p, int s){ return float(pcg(uvec2(p + ivec2(s * 7919, s * 104)))) / 4294967295.0; }
  ivec2 W(ivec2 p, ivec2 n){ return ivec2(((p.x % n.x) + n.x) % n.x, ((p.y % n.y) + n.y) % n.y); }
  // tiling gradient noise, about -0.7 .. 0.7
  float N(vec2 u, ivec2 n, int s){
    vec2 x = u * vec2(n); ivec2 i = ivec2(floor(x)); vec2 f = fract(x);
    vec2 k = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float r[4];
    for (int j = 0; j < 4; j++) {
      ivec2 o = ivec2(j & 1, j >> 1);
      float a = H(W(i + o, n), s) * 6.2831853;
      r[j] = dot(vec2(cos(a), sin(a)), f - vec2(o));
    }
    return mix(mix(r[0], r[1], k.x), mix(r[2], r[3], k.x), k.y);
  }
  float F(vec2 u, ivec2 n, int oct, int s){
    float a = 0.5, v = 0.0;
    for (int i = 0; i < oct; i++) { v += a * N(u, n, s + i); n *= 2; a *= 0.5; }
    return v * 1.5;
  }
  // tiling cell noise: distance to nearest point, and that cell's random value
  vec2 C(vec2 u, ivec2 n, int s){
    vec2 x = u * vec2(n); ivec2 i = ivec2(floor(x)); vec2 f = fract(x); vec2 best = vec2(9.0, 0.0);
    for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
      ivec2 c = W(i + ivec2(a, b), n);
      vec2 q = vec2(a, b) + vec2(H(c, s), H(c, s + 31)) - f;
      float d = dot(q, q); if (d < best.x) best = vec2(d, H(c, s + 57));
    }
    return vec2(sqrt(best.x), best.y);
  }
  float sat(float x){ return clamp(x, 0.0, 1.0); }
  // distance in metres to the nearest joint of a slab grid
  float joint(vec2 m, vec2 cell){ vec2 q = abs(fract(m / cell + 0.5) - 0.5) * cell; return min(q.x, q.y); }`;

/** Each surface sets: height (m), albedo (linear), roughness, cavity shade. `u` 0..1 tiles, `m` is in metres. */
const KINDS = {
  concrete: {
    size: [3.6, 1.8], px: [2048, 1024],
    body: `
      vec2 pn = floor(m / vec2(1.8, 0.9)); float id = H(ivec2(pn), 3);
      float broad = F(u, ivec2(3, 2), 5, 11), mid = F(u, ivec2(16, 9), 5, 23), fine = F(u, ivec2(150, 75), 3, 41);
      float run = F(u, ivec2(60, 3), 4, 51);
      vec2 q = fract(m / vec2(1.8, 0.9)) * vec2(1.8, 0.9);
      float tie = 9.0;
      for (int a = 0; a < 3; a++) for (int b = 0; b < 2; b++) tie = min(tie, length(q - vec2(0.3 + float(a) * 0.6, 0.225 + float(b) * 0.45)));
      float hole = smoothstep(0.021, 0.016, tie), ring = smoothstep(0.034, 0.024, tie) - hole;
      vec2 po = C(u, ivec2(70, 35), 61);
      float pore = smoothstep(0.17, 0.05, po.x) * step(0.72, po.y);
      float j = smoothstep(0.0075, 0.0035, joint(m, vec2(1.8, 0.9)));
      h = mid * 0.0016 + fine * 0.0007 - hole * 0.012 - pore * 0.003 - j * 0.007;
      alb = vec3(0.435, 0.415, 0.385) * (1.0 + broad * 0.34 + mid * 0.2 + fine * 0.14 + run * 0.16 + (id - 0.5) * 0.13);
      alb = mix(alb, alb * vec3(1.06, 1.0, 0.92), sat(broad + 0.4));
      alb *= 1.0 - 0.72 * hole - 0.5 * pore - 0.62 * j + ring * 0.08;
      r = 0.76 + mid * 0.14 - broad * 0.1; ao = 1.0 - 0.8 * hole - 0.5 * pore - 0.6 * j;`,
  },
  travertine: {
    size: [2.4, 2.4], px: [2048, 2048],
    body: `
      vec2 cell = vec2(1.2, 0.6); ivec2 id = ivec2(floor(m / cell)); float t = H(id, 5);
      vec2 v = u + vec2(float(int(t * 8.0)) / 8.0, float(int(t * 16.0)) / 16.0);
      float warp = F(v, ivec2(3, 5), 4, 7) * 0.035;
      float band = F(v + vec2(0.0, warp), ivec2(2, 26), 5, 13), thin = F(v + vec2(0.0, warp), ivec2(5, 120), 3, 19);
      float grain = F(v, ivec2(180, 180), 3, 29), cloud = F(v, ivec2(4, 4), 4, 33);
      vec2 p1 = C(v + vec2(0.0, warp), ivec2(26, 110), 71), p2 = C(v + vec2(0.0, warp), ivec2(80, 240), 77);
      float zone = smoothstep(0.02, 0.4, band);
      float pit = max(smoothstep(0.42, 0.2, p1.x) * step(0.66, p1.y) * zone, smoothstep(0.4, 0.15, p2.x) * step(0.72, p2.y) * (0.35 + zone * 0.65));
      float j = smoothstep(0.0045, 0.002, joint(m, cell));
      h = grain * 0.0004 + band * 0.0008 - pit * 0.005 - j * 0.004;
      alb = mix(vec3(0.60, 0.50, 0.385), vec3(0.40, 0.295, 0.2), sat(0.42 + band * 1.1 + thin * 0.55));
      alb *= 1.0 + cloud * 0.22 + grain * 0.12 + (t - 0.5) * 0.16;
      alb *= 1.0 - 0.66 * pit - 0.6 * j;
      r = 0.5 + band * 0.12 + pit * 0.35; ao = 1.0 - 0.8 * pit - 0.6 * j;`,
  },
  floor: {
    size: [4.8, 4.8], px: [2048, 2048],
    body: `
      vec2 cell = vec2(1.6, 0.8); vec2 mm = m; float row = floor(m.y / 0.8); mm.x += mod(row, 2.0) * 0.8;
      ivec2 id = W(ivec2(floor(mm / cell)), ivec2(3, 6)); float t = H(id, 9);
      vec2 v = u + vec2(t, fract(t * 7.0));
      float cloud = F(v, ivec2(5, 5), 5, 3), mid = F(v, ivec2(28, 28), 4, 15), grain = F(v, ivec2(300, 300), 3, 25);
      float vein = 1.0 - smoothstep(0.0, 0.05, abs(F(v, ivec2(3, 4), 5, 45) + 0.05));
      float j = smoothstep(0.0062, 0.003, joint(mm, cell));
      h = mid * 0.0007 + grain * 0.00035 - j * 0.004 + (t - 0.5) * 0.0004;
      alb = vec3(0.205, 0.19, 0.175) * (1.0 + cloud * 0.4 + mid * 0.24 + grain * 0.3 + (t - 0.5) * 0.3 + vein * 0.12) * (1.0 - 0.7 * j);
      r = 0.36 + mid * 0.2 + cloud * 0.22 + j * 0.4; ao = 1.0 - 0.6 * j;`,
  },
  wood: {
    size: [1.6, 3.2], px: [1024, 2048],
    body: `
      float n = 10.0; float id = floor(u.x * n); float t = H(ivec2(int(id), 0), 21); vec2 q = vec2(fract(u.x * n), fract(u.y + t));
      vec2 v = vec2(u.x + t * 3.0, u.y + t);
      float warp = F(v, ivec2(9, 3), 4, 5) * 0.05;
      float ring = sin((q.x * 2.4 + warp * 26.0 + t * 9.0) * 6.283) * 0.5 + 0.5;
      float fib = F(vec2(v.x + warp * 0.2, v.y), ivec2(260, 5), 4, 17), low = F(v, ivec2(10, 3), 3, 37);
      float gap = smoothstep(0.045, 0.02, min(q.x, 1.0 - q.x));
      h = fib * 0.0009 - gap * 0.008 - ring * 0.0003;
      alb = mix(vec3(0.225, 0.118, 0.06), vec3(0.105, 0.052, 0.028), sat(ring * 0.55 + fib * 0.9 + 0.12));
      alb *= 1.0 + low * 0.35 + (t - 0.5) * 0.5; alb *= 1.0 - gap * 0.9;
      r = 0.5 + fib * 0.25; ao = 1.0 - gap * 0.85;`,
  },
  corten: {
    size: [2.4, 2.4], px: [1024, 1024],
    body: `
      float broad = F(u, ivec2(3, 3), 6, 3), mid = F(u, ivec2(18, 18), 5, 13), fine = F(u, ivec2(110, 110), 3, 29);
      float run = F(u, ivec2(46, 2), 5, 43); vec2 sp = C(u, ivec2(90, 90), 51);
      float speck = smoothstep(0.4, 0.1, sp.x) * step(0.6, sp.y);
      float j = smoothstep(0.0075, 0.0035, joint(m, vec2(1.2, 2.4)));
      float k = sat(0.5 + broad * 0.9 + mid * 0.5 + run * 0.55);
      h = mid * 0.0009 + fine * 0.0008 + speck * 0.0006 - j * 0.008;
      alb = mix(vec3(0.105, 0.043, 0.024), vec3(0.33, 0.128, 0.046), k);
      alb = mix(alb, vec3(0.42, 0.19, 0.075), speck * 0.4 * k); alb *= (1.0 + fine * 0.4) * (1.0 - 0.8 * j);
      r = 0.8 - k * 0.12 + fine * 0.2; ao = 1.0 - 0.7 * j;`,
  },
  bronze: {
    size: [1.6, 1.6], px: [1024, 1024],
    body: `
      float broad = F(u, ivec2(3, 3), 5, 3), mid = F(u, ivec2(14, 14), 5, 9), brush = F(u, ivec2(3, 420), 3, 27);
      float pat = smoothstep(0.05, 0.6, broad + mid * 0.45);
      h = brush * 0.00012 + mid * 0.00012;
      alb = mix(vec3(0.74, 0.52, 0.31), vec3(0.34, 0.225, 0.14), pat * 0.55) * (1.0 + brush * 0.08);
      r = 0.19 + pat * 0.17 + brush * 0.08 + mid * 0.05; ao = 1.0;`,
  },
  linen: {
    size: [0.5, 0.5], px: [1024, 1024],
    body: `
      vec2 w = m * 520.0; float a = sin(w.x) * 0.5 + 0.5, b = sin(w.y) * 0.5 + 0.5;
      float wv = mix(a, b, step(0.0, sin(w.x * 0.5) * sin(w.y * 0.5))); float slub = F(u, ivec2(6, 90), 4, 5) + F(u, ivec2(90, 6), 4, 8);
      h = wv * 0.0006 + slub * 0.0002; alb = vec3(0.5) * (0.72 + wv * 0.4 + slub * 0.35); r = 0.88; ao = 0.7 + wv * 0.3;`,
  },
} as const;

export type Kind = keyof typeof KINDS;
export interface Surface {
  a: THREE.Texture;
  n: THREE.Texture;
  size: THREE.Vector2;
}

const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};

/** Filled in by bakeSurfaces(). Materials hold on to these uniform objects, so order does not matter. */
export const surfaces = Object.fromEntries(
  (Object.keys(KINDS) as Kind[]).map((k) => [
    k,
    { a: { value: blank() as THREE.Texture }, n: { value: blank() as THREE.Texture }, size: { value: new THREE.Vector2(...KINDS[k].size) } },
  ])
) as Record<Kind, { a: { value: THREE.Texture }; n: { value: THREE.Texture }; size: { value: THREE.Vector2 } }>;

/** R: soft billows, G: cauliflower cells, B: fine grain, A: broad drift. Used by clouds, haze, stains and hills. */
export const noiseMap = { value: blank() as THREE.Texture };
/** Slopes of a patch of open water. */
export const waveMap = { value: blank() as THREE.Texture };

/**
 * Compiles every bake shader side by side (one after the other used to freeze the page for seconds), then draws.
 * `air` resolves first, with the noise the sky needs; `done` when every surface is in place.
 */
export function bakeSurfaces(gl: THREE.WebGLRenderer, div: number, sky: THREE.Material) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const plane = new THREE.PlaneGeometry(2, 2);
  const quad = new THREE.Mesh(plane);
  quad.frustumCulled = false;
  const stage = new THREE.Scene();
  stage.add(quad);

  const shader = (fragmentShader: string, uniforms: Record<string, THREE.IUniform> = {}) =>
    new THREE.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `precision highp float; precision highp int; varying vec2 vU; ${fragmentShader}`,
    });
  const picture = (w: number, h: number, aniso = 16) =>
    new THREE.WebGLRenderTarget(w, h, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      anisotropy: aniso,
    });
  const draw = (mat: THREE.Material, t: THREE.WebGLRenderTarget) => {
    const before = gl.getRenderTarget();
    quad.material = mat;
    gl.setRenderTarget(t);
    gl.render(stage, cam);
    gl.setRenderTarget(before);
    return t.texture;
  };
  const compile = (mats: THREE.Material[]) => {
    const all = new THREE.Scene();
    for (const m of mats) all.add(new THREE.Mesh(plane, m));
    const before = gl.getRenderTarget();
    const any = new THREE.WebGLRenderTarget(4, 4);
    gl.setRenderTarget(any); // shaders differ between screen and picture
    const ready = gl.compileAsync(all, cam).catch(() => null);
    gl.setRenderTarget(before);
    any.dispose();
    return ready;
  };

  const noise = shader(`${LIB}
    void main(){
      float b = F(vU, ivec2(4), 8, 3) * 0.95 + 0.5;
      float w = 0.0, a = 0.55; ivec2 n = ivec2(7);
      for (int i = 0; i < 4; i++) { w += a * (1.0 - C(vU, n, 40 + i).x); n *= 2; a *= 0.5; }
      gl_FragColor = vec4(sat(b), sat(w * 1.25 - 0.15), sat(F(vU, ivec2(48), 4, 80) + 0.5), sat(F(vU, ivec2(2), 5, 120) + 0.5));
    }`);
  const wave = shader(`${LIB}
    void main(){
      vec2 g = vec2(0.0);
      for (int i = 0; i < 56; i++) {
        float f = float(i) / 56.0; float k = 2.0 + 30.0 * f * f + 3.0 * H(ivec2(i, 1), 3);
        float a = 0.55 + (H(ivec2(i, 2), 5) - 0.5) * 2.5;
        vec2 d = floor(vec2(cos(a), sin(a)) * k + 0.5); if (dot(d, d) < 0.5) d = vec2(1.0, 1.0);
        float ph = dot(d, vU) * 6.2831853 + H(ivec2(i, 3), 7) * 6.2831853;
        // sharpened crests
        float s = exp(sin(ph) - 1.0);
        g += normalize(d) * cos(ph) * s / (0.55 + length(d) * 0.045);
      }
      gl_FragColor = vec4(clamp(g * 0.052 + 0.5, 0.0, 1.0), 0.0, 1.0);
    }`);
  // relief is drawn as heights first; one small shader turns any of them into slopes
  const slope = shader(
    `uniform sampler2D tH; uniform vec2 uS;
    void main(){
      ivec2 n = textureSize(tH, 0), p = ivec2(gl_FragCoord.xy);
      vec2 c = texelFetch(tH, p, 0).xy;
      float hx = texelFetch(tH, ivec2((p.x + 1) % n.x, p.y), 0).x, hy = texelFetch(tH, ivec2(p.x, (p.y + 1) % n.y), 0).x;
      vec3 s = normalize(vec3((c.x - hx) / 200.0 * float(n.x) / uS.x, (c.x - hy) / 200.0 * float(n.y) / uS.y, 1.0));
      gl_FragColor = vec4(s.xy * 0.5 + 0.5, clamp(c.y, 0.0, 1.0), 1.0);
    }`,
    { tH: { value: null }, uS: { value: new THREE.Vector2() } }
  );
  const kinds = (Object.keys(KINDS) as Kind[]).map((key) => {
    const { size, body } = KINDS[key];
    const mat = shader(
      `${LIB}
      uniform float uRelief;
      const vec2 S = vec2(${size[0].toFixed(3)}, ${size[1].toFixed(3)});
      void main(){
        vec2 u = vU, m = vU * S; float h = 0.0, r = 1.0, ao = 1.0; vec3 alb = vec3(0.0); ${body}
        gl_FragColor = uRelief > 0.5 ? vec4(h * 200.0, ao, 0.0, 1.0) : vec4(sqrt(clamp(alb, 0.0, 1.0)), clamp(r, 0.04, 1.0));
      }`,
      { uRelief: { value: 0 } }
    );
    return { key, mat };
  });

  const first = compile([noise, wave, slope, sky]);
  const rest = compile(kinds.map((k) => k.mat));

  const air = first.then(() => {
    noiseMap.value = draw(noise, picture(1024 / div, 1024 / div, 4));
    waveMap.value = draw(wave, picture(512, 512));
  });
  const done = Promise.all([air, rest]).then(() => {
    for (const { key, mat } of kinds) {
      const { px, size } = KINDS[key];
      const w = px[0] / div;
      const h = px[1] / div;
      mat.uniforms.uRelief.value = 0;
      surfaces[key].a.value = draw(mat, picture(w, h));
      const relief = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      mat.uniforms.uRelief.value = 1;
      slope.uniforms.tH.value = draw(mat, relief);
      slope.uniforms.uS.value.set(size[0], size[1]);
      surfaces[key].n.value = draw(slope, picture(w, h));
      relief.dispose();
      mat.dispose();
    }
    [noise, wave, slope].forEach((m) => m.dispose());
    plane.dispose();
  });
  return { air, done };
}
