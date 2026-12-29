'use client';

import { memo, useCallback, useEffect, useState } from 'react';
import { Canvas, useThree, type RootState } from '@react-three/fiber';
import * as THREE from 'three';
import Director from './Director';
import Film from './Film';
import { LOWEST, SOFT, ratioFor, setQuality, useQuality } from './quality';
import { bakeSkylight } from './daylight';
import { bakeSurfaces } from './surface';
import SkyWater, { probeSky } from './parts/SkyWater';
import Terrain from './parts/Terrain';
import Greens from './parts/Greens';
import Architecture from './parts/Architecture';
import Letters from './parts/Letters';
import Host from './parts/Host';
import Book from './parts/Book';
import Rooms from './parts/Rooms';
import Skills from './parts/Skills';
import { Lanterns, TowerWindows } from './parts/Evening';
import Life from './parts/Life';
import Plane from './parts/Plane';
import { prepareTextures, type Textures } from './textures';
import { rt, setUI, useUI } from './store';

const frame = () => new Promise((r) => requestAnimationFrame(r));

/** Time whole frames, GPU included, and settle on the richest picture this machine draws with room to spare. */
async function pickQuality(get: () => RootState, alive: () => boolean) {
  const { gl, advance } = get();
  const ctx = gl.getContext();
  const px = new Uint8Array(4);
  const time = (n: number) => {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const a = performance.now();
      advance(a / 1000);
      ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px); // waits for the GPU to finish
      sum += performance.now() - a;
    }
    return sum / n;
  };
  const settle = async (n: number) => {
    setQuality(n);
    await frame();
    await frame();
  };
  // start light, so that a slow machine never has to sit through a heavy frame
  await settle(PROBE);
  time(1); // first frame pays for uploads
  let ms = time(1);
  if (ms > 45) return settle(LOWEST);
  // an idle graphics chip runs at a crawl: get it up to speed before judging it
  for (const end = performance.now() + 200; performance.now() < end; ) ms = time(2);
  let pick = PROBE;
  while (pick > 0 && (ms * COST[pick - 1]) / COST[PROBE] < BUDGET * 1.25) pick--;
  while (pick < LOWEST && (ms * COST[pick]) / COST[PROBE] > BUDGET * 1.25) pick++;
  // then check the guess with the real thing
  while (alive()) {
    await settle(pick);
    time(2);
    ms = time(6);
    if (ms <= BUDGET || pick === LOWEST) return;
    pick++;
  }
}
/** A 60 Hz frame is 16.7 ms; leave a third of it free for the busiest views and the rest of the browser. */
const BUDGET = 11;
const PROBE = 4;
/** Rough cost of each level against the first. */
const COST = [1, 0.66, 0.5, 0.4, 0.28, 0.19, 0.15];

/** Compile every shader and upload every texture and mesh while the intro is up, so nothing hitches later. */
function WarmUp({ tex }: { tex: Textures }) {
  const { gl, scene, camera, get } = useThree();
  useEffect(() => {
    let alive = true;
    (async () => {
      const all = Object.values(tex).flat() as THREE.Texture[];
      for (const t of all) if (t.image) gl.initTexture(t);
      const hidden: THREE.Object3D[] = [];
      const culled: THREE.Object3D[] = [];
      const reveal = () =>
        scene.traverse((o) => {
          if (!o.visible) {
            hidden.push(o);
            o.visible = true;
          }
          if (o.frustumCulled) {
            culled.push(o);
            o.frustumCulled = false;
          }
        });
      const restore = () => {
        hidden.forEach((o) => (o.visible = false));
        culled.forEach((o) => (o.frustumCulled = true));
      };

      reveal();
      // compile against the same kind of target the film pipeline draws into
      const dry = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType });
      gl.setRenderTarget(dry);
      await gl.compileAsync(scene, camera).catch(() => null);
      if (!alive) return restore();

      gl.setRenderTarget(dry);
      gl.render(scene, camera);
      gl.setRenderTarget(null);
      dry.dispose();
      restore();
      if (rt.soft) {
        // nothing to choose from; just wait until the first real frame is truly drawn
        get().advance(performance.now() / 1000);
        const ctx = gl.getContext();
        ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, new Uint8Array(4));
      } else await pickQuality(get, () => alive);

      if (alive) setUI({ ready: true });
    })();
    return () => {
      alive = false;
    };
  }, [gl, scene, camera, tex, get]);
  return null;
}

/** Draw every surface and photograph the sky for each hour before anything is built with them. */
function Bake({ small, onDone }: { small: boolean; onDone: () => void }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    bakeSurfaces(gl, rt.soft ? 8 : small ? 2 : 1);
    const sky = probeSky();
    scene.environment = bakeSkylight(gl, sky);
    sky.dispose();
    onDone();
  }, [gl, scene, small, onDone]);
  return null;
}

function World() {
  const [tex, setTex] = useState<Textures | null>(null);
  const [baked, setBaked] = useState(false);
  const done = useCallback(() => setBaked(true), []);
  const [cfg] = useState(() => {
    const small = Math.min(window.innerWidth, window.innerHeight) < 600 || rt.soft || (navigator.hardwareConcurrency ?? 8) <= 4;
    if (rt.soft) setQuality(SOFT);
    return { small };
  });
  const q = useQuality();
  const seen = useUI((s) => s.seen);
  const [view, setView] = useState(() => [window.innerWidth, window.innerHeight]);
  useEffect(() => {
    const on = () => setView([window.innerWidth, window.innerHeight]);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  useEffect(() => {
    let alive = true;
    rt.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rt.reduced) rt.time = 2;
    prepareTextures().then((t) => alive && setTex(t));
    return () => {
      alive = false;
    };
  }, []);

  if (!tex) return null;

  return (
    <Canvas
      flat
      // nothing is drawn while loading: unseen frames would only queue up on slow machines
      frameloop={seen ? 'always' : 'never'}
      shadows={{ type: rt.soft ? THREE.BasicShadowMap : cfg.small ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap }}
      dpr={ratioFor(q, view[0], view[1])}
      camera={{ fov: 44, near: 0.12, far: 2600, position: [-5.2, 1.75, 18] }}
      gl={{ antialias: false, stencil: false, powerPreference: 'high-performance' }}
    >
      <Bake small={cfg.small} onDone={done} />
      {baked && (
        <>
          <Director />
          <SkyWater small={cfg.small} />
          <Terrain />
          <Architecture tex={tex} />
          <Greens />
          <Letters />
          <Host />
          <Book tex={tex} />
          <Rooms />
          <Skills tex={tex} />
          <TowerWindows tex={tex} />
          <Lanterns tex={tex} />
          <Life />
          <Plane />
          <Film small={cfg.small} />
          <WarmUp tex={tex} />
        </>
      )}
    </Canvas>
  );
}

export default memo(World);
