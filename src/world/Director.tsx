'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import { day, setHour } from './daylight';
import { HOST, OPENING, PAV, PAVILIONS, samplePath, sectionAt } from './layout';
import { clamp01, damp, smooth } from './materials';
import { governor, quality, useQuality } from './quality';
import { getUI, leaveRoom, rt, setUI, subscribe } from './store';

const FOV = { wide: 44, narrow: 60, room: 56 };
const ORBIT_R = 3.55;
const EYE = 2.35;
const INK = new THREE.Color('#0c0f14');

/**
 * The only per-frame controller: scroll, camera, light and captions all advance here,
 * in one order, in one requestAnimationFrame. Nothing lags a frame behind anything else.
 */
export default function Director() {
  const { camera, scene, gl, size } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const sun = useRef<THREE.DirectionalLight>(null);

  const v = useMemo(
    () => ({
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
      rPos: new THREE.Vector3(),
      rLook: new THREE.Vector3(),
      anchor: new THREE.Vector3(),
      curve: null as THREE.CatmullRomCurve3 | null,
      travel: { t: 0 },
      lastP: -1,
      mx: 0,
      my: 0,
      frame: 0,
      settle: 0,
      shade: new THREE.Color(),
      shadeCss: '',
      led: false,
    }),
    []
  );

  const watch = useMemo(governor, []);
  const { shadow } = useQuality();
  useEffect(() => {
    const l = sun.current;
    if (!l || l.shadow.mapSize.x === shadow) return;
    l.shadow.mapSize.set(shadow, shadow);
    l.shadow.map?.dispose();
    l.shadow.map = null;
    gl.shadowMap.needsUpdate = true;
  }, [shadow, gl]);

  useEffect(() => {
    cam.layers.enable(1); // paving, hidden from the mirror pass
  }, [cam]);

  // ---------- walking in and out of rooms ----------
  useEffect(() => {
    let was = getUI().phase;
    let tween: gsap.core.Tween | null = null;
    const off = subscribe(() => {
      const { phase, room } = getUI();
      if (phase === was) return;
      was = phase;
      const spec = PAVILIONS.find((p) => p.id === room);
      if (!spec) return;
      const s = spec.side;

      if (phase === 'entering') {
        rt.lenis?.stop();
        rt.roomId = spec.id;
        rt.orbitTarget = rt.orbit = Math.atan2(-s * 4.3, -PAV.doorShift);
        rt.orbitPitch = 0.08;
        const inside = new THREE.Vector3(spec.x + Math.sin(rt.orbit) * ORBIT_R, EYE + 0.28, spec.z + Math.cos(rt.orbit) * ORBIT_R);
        v.curve = new THREE.CatmullRomCurve3(
          [
            cam.position.clone(),
            new THREE.Vector3(s * 2.2, 2.05, spec.doorZ + 0.9),
            new THREE.Vector3(s * (PAV.front + 0.1), 2.1, spec.doorZ),
            inside,
          ],
          false,
          'centripetal'
        );
        tween = gsap.fromTo(v.travel, { t: 0 }, {
          t: 1,
          duration: rt.reduced ? 0.01 : 2.1,
          ease: 'power2.inOut',
          onComplete: () => setUI({ phase: 'inside' }),
        });
      } else if (phase === 'leaving') {
        // turn back toward the door, then walk out the way we came
        tween = gsap.fromTo(v.travel, { t: 1 }, {
          t: 0,
          duration: rt.reduced ? 0.01 : 1.7,
          ease: 'power2.inOut',
          onComplete: () => {
            rt.roomId = null;
            v.curve = null;
            setUI({ phase: 'path', room: null });
            rt.lenis?.start();
          },
        });
        const home = Math.atan2(-s * 4.3, -PAV.doorShift);
        const turns = Math.round((rt.orbit - home) / (Math.PI * 2));
        gsap.to(rt, { orbit: home + turns * Math.PI * 2, orbitTarget: home + turns * Math.PI * 2, orbitPitch: 0.08, duration: 0.7, ease: 'power2.out' });
      }
    });
    return () => {
      off();
      tween?.kill();
    };
  }, [cam, v]);

  // ---------- look around while inside ----------
  useEffect(() => {
    const el = gl.domElement;
    let drag = false;
    let x = 0;
    let y = 0;
    const inside = () => getUI().phase === 'inside';
    const down = (e: PointerEvent) => {
      if (!inside()) return;
      drag = true;
      x = e.clientX;
      y = e.clientY;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        rt.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
        rt.mouseY = (e.clientY / window.innerHeight) * 2 - 1;
      }
      if (!drag) return;
      rt.orbitTarget -= (e.clientX - x) * 0.0062;
      rt.orbitPitch = THREE.MathUtils.clamp(rt.orbitPitch + (e.clientY - y) * 0.003, -0.25, 0.75);
      x = e.clientX;
      y = e.clientY;
    };
    const up = () => {
      drag = false;
    };
    const key = (e: KeyboardEvent) => {
      if (!inside() || getUI().archive) return;
      if (e.key === 'Escape') leaveRoom();
      if (e.key === 'ArrowLeft') rt.orbitTarget -= 0.4;
      if (e.key === 'ArrowRight') rt.orbitTarget += 0.4;
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('keydown', key);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', key);
    };
  }, [gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!rt.reduced) rt.time += dt;
    const ui = getUI();

    // 1. scroll
    rt.lenis?.raf(performance.now());
    if (ui.started) rt.open += Math.min(delta, 0.25); // real seconds, also when frames are slow
    // the name is cracking: walk the visitor in, once, unless they are already moving
    if (!v.led && ui.started && rt.open > OPENING) {
      v.led = true;
      if (rt.lenis && !rt.reduced && rt.target < 0.002 && ui.phase === 'path' && !ui.archive && !document.querySelector('[aria-expanded="true"]')) {
        rt.lenis.scrollTo(HOST.rest * rt.max, { duration: 6.4, easing: (t: number) => 0.5 - Math.cos(Math.PI * t) / 2 });
      }
    }
    const y = rt.lenis ? rt.lenis.animatedScroll : window.scrollY;
    rt.target = clamp01(y / rt.max);
    rt.p = Math.abs(rt.target - rt.p) < 1e-6 ? rt.target : damp(rt.p, rt.target, rt.reduced ? 60 : 13, dt);
    const p = rt.p;

    // 2. time of day
    if (p !== v.lastP) {
      v.lastP = p;
      setHour(p);
      rt.night = day.night;
      scene.environmentIntensity = day.envI;
      if (sun.current) {
        sun.current.color.copy(day.sun);
        sun.current.intensity = day.sunI;
      }
      // React only hears about it when something discrete changes
      setUI({ section: sectionAt(p) });
      for (const c of rt.captions) {
        const o = Math.min(smooth(c.from - 0.013, c.from, p), 1 - smooth(c.to, c.to + 0.011, p));
        c.shown = o;
      }
      // the header has no bar of its own, just a deeper shade of whatever sky is overhead
      if (rt.barEl) {
        const shade = `#${v.shade.copy(day.zenith).lerp(INK, 0.7).getHexString()}`;
        if (shade !== v.shadeCss) rt.barEl.style.setProperty('--shade', (v.shadeCss = shade));
      }
    }
    const onPath = ui.phase === 'path' && ui.started ? 1 : 0;
    for (const c of rt.captions) {
      const o = c.shown * onPath;
      const was = Number(c.el.dataset.o ?? -1);
      if (was === o || (Math.abs(was - o) < 0.002 && o !== 0 && o !== 1)) continue;
      // ease the on/off flips that come from entering a room; follow scroll otherwise
      let next = Math.abs(was - o) < 0.12 || was < 0 ? o : damp(was, o, 14, Math.min(delta, 0.25));
      if (next > 0.995) next = 1;
      c.el.dataset.o = String(next);
      c.el.style.setProperty('--o', next.toFixed(3));
      c.el.toggleAttribute('data-on', next > 0.5);
      c.el.toggleAttribute('data-still', next === 1);
    }

    // 3. camera
    const aspect = size.width / size.height;
    const narrow = clamp01((1.7 - aspect) / 1.24);
    rt.narrow = narrow;
    samplePath(p, narrow, v.pos, v.look);
    // on a phone the details cover the lower half: tip down so the moonlit water shows above them
    v.look.y -= 2.3 * smooth(0.45, 0.9, narrow) * smooth(0.95, 1, p);
    // the opening shot starts wide and settles in front of the name
    const wide = rt.reduced ? 0 : (1 - smooth(0.2, OPENING + 0.6, rt.open)) * (1 - smooth(0, 0.03, p));
    if (wide > 0) {
      v.pos.x += 2.6 * wide;
      v.pos.y += 1.5 * wide;
      v.pos.z += (narrow > 0.5 ? 5 : 8.5) * wide;
      v.look.y += 1.5 * wide;
    }
    // less of it in a narrow window, where the subject would lean out of the picture
    v.mx = damp(v.mx, rt.reduced ? 0 : rt.mouseX * (1 - narrow * 0.85), 3.2, dt);
    v.my = damp(v.my, rt.reduced ? 0 : rt.mouseY, 3.2, dt);
    const walk = 1 - rt.roomBlend;
    // a small sideways lean gives parallax without swinging the subject off screen
    v.pos.x += v.mx * 0.34 * walk;
    v.pos.y -= v.my * 0.14 * walk;
    v.look.x += v.mx * 0.55 * walk;
    v.look.y -= v.my * 0.22 * walk;

    const spec = v.curve ? PAVILIONS.find((q) => q.id === rt.roomId) : null;
    let blend = 0;
    if (v.curve && spec) {
      const t = v.travel.t;
      blend = smooth(0, 1, t);
      if (ui.phase === 'inside' || ui.phase === 'leaving') {
        if (ui.phase === 'inside') {
          rt.orbit = damp(rt.orbit, rt.orbitTarget, 8, dt);
        }
        const r = ORBIT_R * Math.cos(rt.orbitPitch * 0.7);
        v.rPos.set(spec.x + Math.sin(rt.orbit) * r, EYE + Math.sin(rt.orbitPitch) * 3.4, spec.z + Math.cos(rt.orbit) * r);
      }
      if (ui.phase === 'inside') {
        v.pos.copy(v.rPos);
      } else {
        v.curve.getPointAt(clamp01(t), v.anchor);
        // leaving: start from wherever the visitor had orbited to
        if (ui.phase === 'leaving') v.anchor.lerp(v.rPos, smooth(0.55, 1, t));
        v.pos.copy(v.anchor);
      }
      v.rLook.set(spec.x, EYE - 0.1, spec.z);
      v.look.lerp(v.rLook, smooth(0.02, 0.55, t));
    }
    rt.roomBlend = blend;
    cam.position.copy(v.pos);
    cam.lookAt(v.look);

    const fov = THREE.MathUtils.lerp(THREE.MathUtils.lerp(FOV.wide, FOV.narrow, narrow), FOV.room + narrow * 10, blend);
    if (blend > 0) {
      // slide the picture aside so the sculpture is centred in the space the panel leaves free
      const side = narrow > 0.45 ? 0 : 0.2;
      const lift = narrow > 0.45 ? 0.24 : 0;
      cam.fov = fov;
      cam.setViewOffset(size.width, size.height, size.width * side * blend, size.height * lift * blend, size.width, size.height);
      v.settle = 1;
    } else if (v.settle || Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.clearViewOffset();
      cam.updateProjectionMatrix();
      v.settle = 0;
    }

    // 4. the shadow camera follows, snapped to whole texels so edges do not crawl
    if (sun.current) {
      const l = sun.current;
      v.anchor.set(v.pos.x * 0.4, 0, v.pos.z - (spec ? 0 : 11));
      if (spec) v.anchor.x = spec.x;
      if (p < 0.08) v.anchor.z = Math.max(-6, Math.min(v.anchor.z, 0));
      const step = 0.5;
      v.anchor.x = Math.round(v.anchor.x / step) * step;
      v.anchor.z = Math.round(v.anchor.z / step) * step;
      l.target.position.copy(v.anchor);
      l.position.copy(day.light).multiplyScalar(70).add(v.anchor);
      l.target.updateMatrixWorld();
    }

    // 5. shadows are redrawn every other frame at most: at walking pace nobody can tell
    const q = quality();
    gl.shadowMap.autoUpdate = false;
    if (v.frame++ % q.shadowEvery === 0) gl.shadowMap.needsUpdate = true;
    watch(delta, ui.started && !document.hidden && !rt.soft);
  }, -1);

  return (
    <>
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize-width={4096}
        shadow-mapSize-height={4096}
        shadow-bias={-0.0003}
        shadow-normalBias={0.035}
        shadow-radius={2.2}
        shadow-camera-left={-27}
        shadow-camera-right={27}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-camera-near={1}
        shadow-camera-far={170}
      />
    </>
  );
}
