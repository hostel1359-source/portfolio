'use client';

import { useState, useEffect, useRef } from 'react';
import { getActiveSectionIndex } from '@/lib/corridor-layout';

export type ScrollSubscriber = (progress: number) => void;

export function useScrollProgress(): number {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollHeight <= 0) {
        setProgress(0);
        return;
      }
      setProgress(Math.max(0, Math.min(1, window.scrollY / scrollHeight)));
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return progress;
}

export function useScrollProgressController() {
  const progressRef = useRef(0);
  const subscribersRef = useRef<Set<ScrollSubscriber>>(new Set());
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);
  const lastSectionRef = useRef(0);

  useEffect(() => {
    let rafId = 0;

    const readProgress = () => {
      const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
      const next = scrollHeight <= 0 ? 0 : Math.max(0, Math.min(1, window.scrollY / scrollHeight));
      progressRef.current = next;

      const nextSection = getActiveSectionIndex(next);
      if (nextSection !== lastSectionRef.current) {
        lastSectionRef.current = nextSection;
        setActiveSectionIndex(nextSection);
      }

      subscribersRef.current.forEach((cb) => cb(next));
    };

    const handleScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        readProgress();
      });
    };

    readProgress();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const subscribe = useRef((cb: ScrollSubscriber) => {
    subscribersRef.current.add(cb);
    cb(progressRef.current);
    return () => {
      subscribersRef.current.delete(cb);
    };
  }).current;

  return { progressRef, activeSectionIndex, subscribe };
}
