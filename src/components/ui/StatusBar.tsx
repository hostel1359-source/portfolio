'use client';

import React, { useEffect, useRef, useState } from 'react';
import { PROJECTS } from '@/data/projects';
import { DOOR_LAYOUT, getActiveSectionIndex } from '@/lib/corridor-layout';
import type { ScrollSubscriber } from '@/hooks/useScrollProgress';

interface StatusBarProps {
  subscribe: (cb: ScrollSubscriber) => () => void;
  onOpenArchive: () => void;
}

function resolveStatusLine(progress: number): string {
  const activeDoor = DOOR_LAYOUT.find(
    (d) => progress >= d.panelStart && progress <= d.panelEnd
  );
  if (activeDoor) {
    return `${String(activeDoor.index + 1).padStart(2, '0')} · ${activeDoor.project.title} — ${activeDoor.project.description}`;
  }

  const idx = getActiveSectionIndex(progress);
  switch (idx) {
    case 0:
      return 'Four flagship doors in the hall. Nine repos in the lab.';
    case 1:
      return 'About me — sketch notebook & engineering focus.';
    case 2:
      return 'Project corridor — hover or click any door to step inside.';
    case 3:
      return 'Stack cloud — TypeScript, Python, Go, Rust, MCP & Docker.';
    case 4:
      return `GitHub terminal — ${PROJECTS.length} active repositories on @mnvvshu.`;
    default:
      return "Got an idea? Knock on the contact wall.";
  }
}

export default function StatusBar({ subscribe, onOpenArchive }: StatusBarProps) {
  const [statusText, setStatusText] = useState('Four flagship doors in the hall. Nine repos in the lab.');
  const lastTextRef = useRef(statusText);
  const ticksRef = useRef<(HTMLSpanElement | null)[]>([]);
  const countRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return subscribe((progress) => {
      const nextText = resolveStatusLine(progress);
      if (nextText !== lastTextRef.current) {
        lastTextRef.current = nextText;
        setStatusText(nextText);
      }

      const filled = Math.round(progress * 20);
      ticksRef.current.forEach((el, i) => {
        if (!el) return;
        el.style.backgroundColor = i < filled ? '#2a251f' : 'rgba(42, 37, 31,0.16)';
      });
      if (countRef.current) {
        countRef.current.textContent = String(filled);
      }
      if (barRef.current) {
        barRef.current.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
      }
    });
  }, [subscribe]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header
      className="flex justify-between sm:grid sm:grid-cols-[auto_minmax(0,1fr)_auto]"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: '40px',
        zIndex: 70,
        background: 'rgba(239, 231, 214, 0.94)',
        borderBottom: '2px solid #2a251f',
        color: '#2a251f',
      }}
    >
      <button
        type="button"
        onClick={scrollToTop}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '0 14px',
          background: '#2a251f',
          color: '#efe7d6',
          border: 'none',
          fontFamily: 'var(--font-jetbrains-mono), monospace',
          fontSize: '0.78rem',
          fontWeight: 700,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: '#b4472c',
            boxShadow: '0 0 0 3px rgba(180, 71, 44, 0.32)',
          }}
        />
        <span>manvesh</span>
        <em style={{ fontStyle: 'normal', color: '#e3cf9e' }}>@mnvvshu</em>
      </button>

      <div
        className="hidden sm:flex items-center justify-center px-3.5 overflow-hidden whitespace-nowrap"
        style={{
          borderInline: '2px solid #2a251f',
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-space-grotesk), sans-serif',
            fontSize: '0.8rem',
            fontWeight: 600,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {statusText}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '0 12px' }}>
        <div
          ref={barRef}
          role="progressbar"
          aria-label="Corridor scroll progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          className="hidden md:flex items-center gap-2"
          style={{
            fontFamily: 'var(--font-jetbrains-mono), monospace',
            fontSize: '0.7rem',
            fontWeight: 600,
          }}
        >
          <span>
            <span ref={countRef}>0</span>/20
          </span>
          <span
            aria-hidden="true"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(20, 4px)',
              gap: '2px',
            }}
          >
            {Array.from({ length: 20 }).map((_, i) => (
              <span
                key={i}
                ref={(el) => {
                  ticksRef.current[i] = el;
                }}
                style={{
                  height: '12px',
                  borderRadius: '1px',
                  backgroundColor: 'rgba(42, 37, 31,0.16)',
                  transition: 'background-color 0.15s',
                }}
              />
            ))}
          </span>
        </div>

        <button
          type="button"
          data-cur="open"
          onClick={onOpenArchive}
          style={{
            padding: '4px 10px',
            borderRadius: '99px',
            border: '1.5px solid #2a251f',
            background: '#e3cf9e',
            color: '#2a251f',
            fontFamily: 'var(--font-silkscreen), var(--font-jetbrains-mono), monospace',
            fontSize: '0.68rem',
            fontWeight: 700,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            boxShadow: '2px 2px 0 #2a251f',
          }}
        >
          {PROJECTS.length} Repos
        </button>
      </div>
    </header>
  );
}
