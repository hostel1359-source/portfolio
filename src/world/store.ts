import { useSyncExternalStore } from 'react';
import type Lenis from 'lenis';

/** Values read every frame. Mutated directly: nothing here ever triggers a React render. */
export const rt = {
  p: 0,
  target: 0,
  time: 0,
  /** scrollable height in px, refreshed on resize only */
  max: 1,
  mouseX: 0,
  mouseY: 0,
  night: 0,
  reduced: false,
  /** no graphics card behind the browser: everything is drawn by the processor */
  soft: false,
  /** seconds since the curtain rose: drives the opening shot */
  open: 0,
  lenis: null as Lenis | null,
  /** 0 = on the path, 1 = standing in a room */
  roomBlend: 0,
  roomId: null as string | null,
  orbit: 0,
  orbitTarget: 0,
  orbitPitch: 0.1,
  captions: [] as { el: HTMLElement; from: number; to: number; shown: number }[],
  /** 0 = wide screen, 1 = phone */
  narrow: 0,
  barEl: null as HTMLElement | null,
};

export type Phase = 'path' | 'entering' | 'inside' | 'leaving';

export interface UI {
  ready: boolean;
  /** the loading cover has begun to clear: the scene can be seen */
  seen: boolean;
  started: boolean;
  section: number;
  phase: Phase;
  room: string | null;
  archive: string | null; // null = closed, 'all' or a project id
}

let ui: UI = {
  ready: false,
  seen: false,
  started: false,
  section: 0,
  phase: 'path',
  room: null,
  archive: null,
};

const listeners = new Set<() => void>();
export const getUI = () => ui;

export function setUI(patch: Partial<UI>) {
  let changed = false;
  for (const k of Object.keys(patch) as (keyof UI)[]) if (ui[k] !== patch[k]) changed = true;
  if (!changed) return;
  ui = { ...ui, ...patch };
  listeners.forEach((l) => l());
}

export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useUI<T>(pick: (s: UI) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => pick(ui),
    () => pick(ui)
  );
}

/** How far loading has come, 0..1, shown by the line on the loading screen. */
export function progress(x: number) {
  document.getElementById('load')?.style.setProperty('transform', `scaleX(${x})`);
}

export function goTo(p: number) {
  if (getUI().phase !== 'path') return;
  const max = rt.max;
  if (rt.lenis) {
    const dist = Math.abs(p - rt.p);
    rt.lenis.scrollTo(p * max, {
      duration: 1.1 + dist * 2.6,
      easing: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    });
  } else {
    window.scrollTo(0, p * max);
  }
}

export const enterRoom = (id: string) => {
  if (getUI().phase === 'path') setUI({ phase: 'entering', room: id });
};
export const leaveRoom = () => {
  if (getUI().phase === 'inside') setUI({ phase: 'leaving' });
};
