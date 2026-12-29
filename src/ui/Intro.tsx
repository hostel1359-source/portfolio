'use client';

import { useEffect, useRef, useState } from 'react';
import { setUI, useUI } from '@/world/store';

/** A plain dawn sky while the world is built. It clears as soon as the scene is ready: no title, no wait. */
export default function Intro() {
  const ready = useUI((s) => s.ready);
  const [gone, setGone] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready) return;
    root.current?.setAttribute('data-open', '');
    setUI({ seen: true, started: true });
    const t = setTimeout(() => setGone(true), 1000);
    return () => clearTimeout(t);
  }, [ready]);

  if (gone) return null;
  return (
    <div ref={root} className="intro" role="status" aria-label="Loading">
      <i aria-hidden="true" />
    </div>
  );
}
