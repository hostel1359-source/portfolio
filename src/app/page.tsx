'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import Lenis from 'lenis';
import { PAGE_VH } from '@/world/layout';
import { rt, useUI } from '@/world/store';
import Archive from '@/ui/Archive';
import Captions from '@/ui/Captions';
import Fallback from '@/ui/Fallback';
import Header from '@/ui/Header';
import Intro from '@/ui/Intro';
import RoomPanel from '@/ui/RoomPanel';

const load = () => import('@/world/World');
if (typeof window !== 'undefined') load(); // do not wait for the page to come alive first
const World = dynamic(load, { ssr: false });

function canDraw3D() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const chip = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    rt.soft = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(chip);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export default function HomePage() {
  const [webgl, setWebgl] = useState(true);
  const started = useUI((s) => s.started);

  useEffect(() => {
    if (!canDraw3D()) {
      setWebgl(false);
      return;
    }
    // without a graphics card every redraw of the globe is time taken from building the scene
    if (rt.soft) (window as unknown as { __calm?: () => void }).__calm?.();
    window.history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);

    const measure = () => {
      rt.max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    };
    measure();
    window.addEventListener('resize', measure);

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // advanced by the director inside the render loop, not by its own timer
      rt.lenis = new Lenis({ autoRaf: false, lerp: 0.1, wheelMultiplier: 0.95 });
      rt.lenis.stop();
    }
    return () => {
      window.removeEventListener('resize', measure);
      rt.lenis?.destroy();
      rt.lenis = null;
    };
  }, []);

  useEffect(() => {
    if (started) rt.lenis?.start();
  }, [started]);

  if (!webgl) return <Fallback />;

  return (
    <>
      <div className="stage" aria-hidden="true">
        <World />
      </div>
      <div style={{ height: `${PAGE_VH}vh` }} aria-hidden="true" />
      <Header />
      <Captions />
      <RoomPanel />
      <Archive />
      <Intro />
    </>
  );
}
