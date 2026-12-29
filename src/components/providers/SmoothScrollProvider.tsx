'use client';

import { useEffect, useRef, useState } from 'react';
import { ReactLenis, type LenisRef } from 'lenis/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface SmoothScrollProviderProps {
  children: React.ReactNode;
}

export function SmoothScrollProvider({ children }: SmoothScrollProviderProps) {
  const lenisRef = useRef<LenisRef>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;

    function update(time: number) {
      const lenis = lenisRef.current?.lenis;
      if (lenis) {
        lenis.raf(time * 1000);
      }
    }

    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);

    // Freeze page scroll while you are inside a project room (wheel = look around)
    const freeze = () => lenisRef.current?.lenis?.stop();
    const thaw = () => lenisRef.current?.lenis?.start();
    window.addEventListener('doorEnter', freeze);
    window.addEventListener('roomExited', thaw);

    const onScroll = () => {
      ScrollTrigger.update();
    };

    const timer = setTimeout(() => {
      const lenis = lenisRef.current?.lenis;
      if (lenis) {
        lenis.on('scroll', onScroll);
        ScrollTrigger.refresh();
      }
    }, 100);

    return () => {
      gsap.ticker.remove(update);
      clearTimeout(timer);
      window.removeEventListener('doorEnter', freeze);
      window.removeEventListener('roomExited', thaw);
    };
  }, [reducedMotion]);

  if (reducedMotion) {
    return <>{children}</>;
  }

  return (
    <ReactLenis
      root
      ref={lenisRef}
      options={{
        autoRaf: false,
        // Frame-based lerp instead of a long 1.45s tween: still buttery, but the
        // page follows your wheel immediately (the old setting felt like lag).
        lerp: 0.11,
        smoothWheel: true,
        wheelMultiplier: 1,
        touchMultiplier: 1.4,
      }}
    >
      {children}
    </ReactLenis>
  );
}
