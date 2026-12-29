'use client';

import { memo, useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import Director from './Director';
import SkyWater from './parts/SkyWater';
import Architecture from './parts/Architecture';
import Letters from './parts/Letters';
import Book from './parts/Book';
import Rooms from './parts/Rooms';
import Skills from './parts/Skills';
import { Lanterns, TowerWindows } from './parts/Evening';
import Life from './parts/Life';
import Plane from './parts/Plane';
import { prepareTextures, type Textures } from './textures';
import { rt, setUI } from './store';

/** Compile every shader and upload every texture and mesh while the intro is up, so nothing hitches later. */
function WarmUp({ tex }: { tex: Textures }) {
  const { gl, scene, camera } = useThree();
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
      await gl.compileAsync(scene, camera).catch(() => null);
      if (!alive) return restore();
      gl.render(scene, camera);
      restore();
      // let two ordinary frames land before the curtain opens
      requestAnimationFrame(() => requestAnimationFrame(() => alive && setUI({ ready: true })));
    })();
    return () => {
      alive = false;
    };
  }, [gl, scene, camera, tex]);
  return null;
}

/** Cap total pixels rather than trusting devicePixelRatio, so 4K screens stay smooth too. */
function pickRatio(small: boolean) {
  const area = window.innerWidth * window.innerHeight;
  const screen = window.devicePixelRatio || 1;
  if (small) return Math.min(screen, 2, Math.sqrt(1_500_000 / area));
  // ordinary monitors get drawn at 1.5x and scaled down: lettering in the scene is much crisper for it
  return Math.min(Math.max(screen, 1.5), 2, Math.max(1, Math.sqrt(4_200_000 / area)));
}

function World() {
  const [tex, setTex] = useState<Textures | null>(null);
  const [cfg] = useState(() => {
    const small = Math.min(window.innerWidth, window.innerHeight) < 600 || (navigator.hardwareConcurrency ?? 8) <= 4;
    return { small, dpr: pickRatio(small), mirror: small ? 512 : 1024 };
  });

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
      shadows={{ type: cfg.small ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap }}
      dpr={cfg.dpr}
      camera={{ fov: 44, near: 0.1, far: 900, position: [-5.2, 1.75, 18] }}
      gl={{ antialias: true, stencil: false, powerPreference: 'high-performance' }}
    >
      <Director />
      <SkyWater detail={cfg.mirror} />
      <Architecture tex={tex} />
      <Letters />
      <Book tex={tex} />
      <Rooms />
      <Skills tex={tex} />
      <TowerWindows tex={tex} />
      <Lanterns tex={tex} />
      <Life />
      <Plane />
      <WarmUp tex={tex} />
    </Canvas>
  );
}

export default memo(World);
