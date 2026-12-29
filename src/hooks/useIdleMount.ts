'use client';

import { useEffect, useState } from 'react';

/**
 * Returns true once the browser has been idle for a moment after `delayMs`.
 * Used to build heavy-but-not-urgent scene parts (rooms, quote textures)
 * after the first paint, so they neither slow the start nor hitch mid-scroll.
 */
export function useIdleMount(delayMs: number): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let idleId: number | undefined;
    const timer = window.setTimeout(() => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
        .requestIdleCallback;
      if (ric) idleId = ric(() => setReady(true), { timeout: 1500 });
      else setReady(true);
    }, delayMs);
    return () => {
      window.clearTimeout(timer);
      const cic = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (idleId !== undefined && cic) cic(idleId);
    };
  }, [delayMs]);

  return ready;
}
