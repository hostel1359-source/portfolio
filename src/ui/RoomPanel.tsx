'use client';

import { useEffect, useRef } from 'react';
import { PROJECTS } from '@/data/projects';
import { PAVILIONS } from '@/world/layout';
import { leaveRoom, useUI } from '@/world/store';
import CaseStudy from './CaseStudy';

/** What each centrepiece is acting out. */
const SCENES: Record<string, string> = {
  autoforge: 'A block goes bad, gets pulled, and a tested one takes its place.',
  hydraharness: 'Seven checks. The ball has to clear every ring, every lap.',
  devos: 'Eleven packages and three apps, built to click together.',
  forgequeue: 'One worker crashes. The queue moves its job along and keeps going.',
};

export default function RoomPanel() {
  const phase = useUI((s) => s.phase);
  const room = useUI((s) => s.room);
  const back = useRef<HTMLButtonElement>(null);
  const project = PROJECTS.find((p) => p.id === room);
  const spec = PAVILIONS.find((p) => p.id === room);

  useEffect(() => {
    if (phase === 'inside') back.current?.focus({ preventScroll: true });
  }, [phase]);

  if (!project || !spec) return null;

  return (
    <>
      <p className="scene-note" data-show={phase === 'inside' || undefined}>
        {SCENES[project.id]} <span>Drag to look around.</span>
      </p>
      <aside
        className="panel"
        data-show={phase === 'inside' || undefined}
        aria-label={project.title}
        data-lenis-prevent
        style={{ '--c': spec.wall, '--t': spec.index === 2 ? '#1b1233' : '#ffffff' } as React.CSSProperties}
      >
        <div className="panel__top">
          <h2>{project.title}</h2>
          <button ref={back} type="button" className="btn btn--ghost" onClick={leaveRoom}>
            Back outside
          </button>
        </div>
        <CaseStudy project={project} />
      </aside>
    </>
  );
}
