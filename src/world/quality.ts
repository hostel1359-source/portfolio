import { useSyncExternalStore } from 'react';

/**
 * One dial for how much work a frame is. The scene, the light and the motion are the same at every
 * step; only sharpness and the finest effects change. Picked by timing real frames behind the loading
 * screen, then watched for the rest of the visit.
 */
export interface Level {
  /** most pixels to draw, in millions, and the most per screen pixel */
  mega: number;
  ratio: number;
  samples: 0 | 2 | 4;
  ao: boolean;
  /** width of the reflection picture; 0 = reflect sky only */
  mirror: number;
  /** redraw reflections / shadows every n-th frame */
  mirrorEvery: number;
  shadow: number;
  shadowEvery: number;
  clouds: number;
  /** share of leaves and grass blades drawn */
  greens: number;
}

export const LEVELS: Level[] = [
  { mega: 5.2, ratio: 1.75, samples: 4, ao: true, mirror: 1536, mirrorEvery: 1, shadow: 4096, shadowEvery: 2, clouds: 10, greens: 1 },
  { mega: 3.2, ratio: 1.5, samples: 4, ao: true, mirror: 1152, mirrorEvery: 2, shadow: 4096, shadowEvery: 2, clouds: 9, greens: 1 },
  { mega: 2.6, ratio: 1.35, samples: 4, ao: false, mirror: 960, mirrorEvery: 2, shadow: 4096, shadowEvery: 2, clouds: 8, greens: 1 },
  { mega: 1.9, ratio: 1.1, samples: 4, ao: false, mirror: 768, mirrorEvery: 2, shadow: 2048, shadowEvery: 2, clouds: 7, greens: 0.85 },
  { mega: 1.35, ratio: 1, samples: 2, ao: false, mirror: 512, mirrorEvery: 2, shadow: 2048, shadowEvery: 3, clouds: 5, greens: 0.7 },
  { mega: 0.9, ratio: 1, samples: 2, ao: false, mirror: 384, mirrorEvery: 3, shadow: 1024, shadowEvery: 3, clouds: 4, greens: 0.55 },
  { mega: 0.6, ratio: 0.85, samples: 0, ao: false, mirror: 256, mirrorEvery: 4, shadow: 1024, shadowEvery: 4, clouds: 3, greens: 0.4 },
  { mega: 0.38, ratio: 0.7, samples: 0, ao: false, mirror: 0, mirrorEvery: 4, shadow: 1024, shadowEvery: 6, clouds: 2, greens: 0.3 },
  // no graphics card at all: see rt.soft
  { mega: 0.24, ratio: 0.55, samples: 0, ao: false, mirror: 0, mirrorEvery: 9, shadow: 512, shadowEvery: 40, clouds: 1, greens: 0.15 },
];
export const SOFT = LEVELS.length - 1;
export const LOWEST = SOFT - 1;

let level = 0;
const listeners = new Set<() => void>();
export const quality = () => LEVELS[level];
export const qualityLevel = () => level;
export function setQuality(n: number) {
  const to = Math.max(0, Math.min(SOFT, n));
  if (to === level) return;
  level = to;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const useQuality = () => useSyncExternalStore(subscribe, quality, quality);

/** Canvas pixels per screen pixel for a window of this size. */
export function ratioFor(q: Level, width: number, height: number) {
  const screen = window.devicePixelRatio || 1;
  // ordinary monitors are drawn a little oversize and scaled down: lettering in the scene is crisper for it
  return Math.min(Math.max(screen, q.ratio > 1 ? q.ratio : 1), q.ratio > 1 ? 2 : q.ratio, Math.sqrt((q.mega * 1e6) / (width * height)));
}

/**
 * Watches real frame times. Steps down when frames run late; if stepping down does not help, the
 * browser is holding the frame rate (battery saver does), so it puts the picture back and rests.
 */
export function governor() {
  let late = 0;
  let sum = 0;
  let n = 0;
  let before = 0;
  let from = 0;
  let tries = 0;
  let rest = 1.5;
  return (delta: number, active: boolean) => {
    if (!active || delta > 0.25) {
      late = 0;
      sum = n = 0;
      return;
    }
    rest -= delta;
    if (rest > 0) return;
    sum += delta;
    n++;
    late = delta > 1 / 50 ? late + delta : Math.max(0, late - delta * 0.6);
    if (tries && sum > 1) {
      const now = sum / n;
      if (now < before * 0.88) tries = 0;
      else if (tries >= 3 || level === LOWEST) {
        setQuality(from);
        tries = 0;
        rest = 30;
        late = sum = n = 0;
        return;
      }
    }
    if (late > 0.45 && level < LOWEST) {
      if (!tries) {
        from = level;
        before = sum / n;
      }
      tries++;
      late = sum = n = 0;
      rest = 0.35; // let the new buffers settle before judging them
      setQuality(level + 1);
    } else if (sum > 3) sum = n = 0;
  };
}
