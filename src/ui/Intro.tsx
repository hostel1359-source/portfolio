'use client';

import { useEffect, useState } from 'react';
import { setUI, useUI } from '@/world/store';

/** The sun comes up as the world loads, then the curtain opens from it. */
export default function Intro() {
  const loaded = useUI((s) => s.loaded);
  const ready = useUI((s) => s.ready);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const a = setTimeout(() => setUI({ started: true }), 350);
    const b = setTimeout(() => setGone(true), 1500);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [ready]);

  if (gone) return null;
  return (
    <div className="intro" data-open={ready || undefined} style={{ '--l': loaded } as React.CSSProperties} role="status" aria-label="Loading">
      <div className="intro__sun" />
      <div className="intro__sea" />
      <p>Manvesh</p>
    </div>
  );
}
