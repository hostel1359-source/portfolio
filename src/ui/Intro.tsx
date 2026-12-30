'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { setUI, useUI } from '@/world/store';
import { EARLY } from './globe';

/** Never redrawn: the globe belongs to its own thread from the first moment on. */
const Globe = memo(function Globe() {
  return (
    <>
      <span className="intro__globe" aria-hidden="true">
        <canvas id="globe" width={400} height={400} suppressHydrationWarning />
      </span>
      <script dangerouslySetInnerHTML={{ __html: EARLY }} />
    </>
  );
});

/** The name under a turning globe while the world is built. It clears as soon as the scene is ready. */
export default function Intro() {
  const ready = useUI((s) => s.ready);
  const [gone, setGone] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready) return;
    root.current?.setAttribute('data-open', '');
    setUI({ seen: true, started: true });
    const t = setTimeout(() => {
      (window as unknown as { __globe?: Worker }).__globe?.terminate();
      setGone(true);
    }, 1000);
    return () => clearTimeout(t);
  }, [ready]);

  if (gone) return null;
  return (
    <div ref={root} className="intro" role="status" aria-label="Manvesh. Loading.">
      <Globe />
      <p className="intro__name" aria-hidden="true">
        Manvesh
      </p>
      <i aria-hidden="true">
        <b id="load" suppressHydrationWarning />
      </i>
    </div>
  );
}
