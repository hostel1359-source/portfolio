'use client';

import { useEffect, useRef, useState } from 'react';
import { PROJECTS, type ProjectCategory } from '@/data/projects';
import { rt, setUI, useUI } from '@/world/store';
import CaseStudy from './CaseStudy';

const FILTERS: { id: 'all' | ProjectCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'ai', label: 'AI and agents' },
  { id: 'systems', label: 'Systems' },
  { id: 'windows', label: 'Windows' },
  { id: 'web3', label: 'Web3' },
];

export default function Archive() {
  const open = useUI((s) => s.archive);
  const inRoom = useUI((s) => s.phase !== 'path');
  const ref = useRef<HTMLDialogElement>(null);
  const [filter, setFilter] = useState<'all' | ProjectCategory>('all');

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      rt.lenis?.stop();
    } else if (!open && d.open) d.close();
    d.scrollTop = 0;
  }, [open]);

  const project = open && open !== 'all' ? PROJECTS.find((p) => p.id === open) : null;
  const list = filter === 'all' ? PROJECTS : PROJECTS.filter((p) => p.category === filter);

  return (
    <dialog
      ref={ref}
      className="archive"
      aria-labelledby="archive-title"
      data-lenis-prevent
      onClose={() => {
        setUI({ archive: null });
        if (!inRoom) rt.lenis?.start();
      }}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      <div className="archive__in">
        <div className="archive__top">
          <h2 id="archive-title">{project ? project.title : 'All projects'}</h2>
          <button type="button" className="btn btn--ghost" onClick={() => ref.current?.close()}>
            Close
          </button>
        </div>
        {project ? (
          <>
            <button type="button" className="link" onClick={() => setUI({ archive: 'all' })}>
              Back to all projects
            </button>
            <CaseStudy project={project} />
          </>
        ) : (
          <>
            <div className="filters" role="group" aria-label="Filter projects">
              {FILTERS.map((f) => (
                <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                  {f.label}
                </button>
              ))}
            </div>
            <ul className="repos">
              {list.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => setUI({ archive: p.id })}>
                    <i style={{ background: p.accentColor }} />
                    <strong>{p.title}</strong>
                    <span>{p.description}</span>
                    <em>{p.language}</em>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </dialog>
  );
}
