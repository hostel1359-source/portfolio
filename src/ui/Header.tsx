'use client';

import { useEffect, useRef, useState } from 'react';
import { SECTIONS } from '@/world/layout';
import { goTo, rt, setUI, useUI } from '@/world/store';
import { toggleSound } from './sound';

export default function Header() {
  const section = useUI((s) => s.section);
  const dark = useUI((s) => s.dark);
  const started = useUI((s) => s.started);
  const busy = useUI((s) => s.phase !== 'path');
  const [sound, setSound] = useState(false);
  const [menu, setMenu] = useState(false);
  const sun = useRef<HTMLDivElement>(null);

  useEffect(() => {
    rt.sunEl = sun.current;
    return () => {
      rt.sunEl = null;
    };
  }, []);

  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [menu]);

  return (
    <header className="bar" data-dark={dark || undefined} data-show={(started && !busy) || undefined} {...((busy ? { inert: '' } : {}) as object)}>
      <button type="button" className="bar__name" onClick={() => goTo(0)}>
        Manvesh
      </button>

      <nav aria-label="Sections" className="day" data-open={menu || undefined}>
        <ul>
          {SECTIONS.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                aria-current={section === i ? 'location' : undefined}
                onClick={() => {
                  setMenu(false);
                  goTo(s.rest);
                }}
              >
                {s.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="bar__tools">
        <button type="button" className="bar__menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
          {menu ? 'Close' : 'Menu'}
        </button>
        <button type="button" className="bar__sound" aria-pressed={sound} onClick={() => setSound(toggleSound())}>
          Sound {sound ? 'on' : 'off'}
        </button>
        <button type="button" className="bar__all" onClick={() => setUI({ archive: 'all' })}>
          All projects
        </button>
      </div>

      {/* the sun crosses the page as you walk */}
      <div className="track" aria-hidden="true">
        <div ref={sun} className="track__run">
          <i />
        </div>
      </div>
    </header>
  );
}
