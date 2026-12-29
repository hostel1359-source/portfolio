'use client';

import { useEffect, useRef, useState } from 'react';
import { setUI, useUI } from '@/world/store';

const NAME = [
  ['M', '#f0573f'],
  ['A', '#fbb02d'],
  ['N', '#2b4ae0'],
  ['V', '#e8437a'],
  ['E', '#f79a84'],
  ['S', '#0f9490'],
  ['H', '#54206b'],
];

/** The name stands up letter by letter while the world loads, and the plane that leads the walk flies over it.
 * Runs on CSS transforms alone, so it stays smooth while the main thread is busy building. */
export default function Intro() {
  const ready = useUI((s) => s.ready);
  const [gone, setGone] = useState(false);
  const [open, setOpen] = useState(false);
  const born = useRef(0);

  useEffect(() => {
    born.current = performance.now();
  }, []);

  useEffect(() => {
    if (!ready) return;
    // on a fast connection, still let the name finish standing up
    const wait = Math.max(0, 1500 - (performance.now() - born.current));
    const o = setTimeout(() => setOpen(true), wait);
    const a = setTimeout(() => setUI({ started: true }), wait + 600);
    const b = setTimeout(() => setGone(true), wait + 1400);
    return () => {
      clearTimeout(o);
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [ready]);

  if (gone) return null;
  return (
    <div className="intro" data-open={open || undefined} role="status" aria-label="Loading">
      <div className="intro__in" aria-hidden="true">
        <div className="intro__air">
          <div className="intro__line" />
          <div className="intro__plane">
            <svg viewBox="0 0 120 54" width="120" height="54">
              <path d="M8 6h13l12 19H15z" fill="#fbb02d" />
              <path d="M12 23l74-5c16 0 27 6 27 12s-11 11-27 11H48C30 41 17 33 12 23z" fill="#1b1233" />
              <path d="M76 18c2-7 8-10 14-10 5 0 9 5 11 13z" fill="#2b4ae0" />
              <path d="M52 30h30L58 50H40z" fill="#f0573f" />
              <rect x="113" y="15" width="4" height="30" rx="2" fill="#f0573f" />
            </svg>
          </div>
        </div>
        <p>
          {NAME.map(([c, color], i) => (
            <span key={c}>
              <b style={{ '--i': i, color } as React.CSSProperties}>{c}</b>
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
