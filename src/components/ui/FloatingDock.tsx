'use client';

import React from 'react';
import { SECTION_IDS, type SectionId } from '@/lib/constants';
import { PROJECTS } from '@/data/projects';

interface FloatingDockProps {
  activeSectionIndex: number;
  onOpenArchive: () => void;
}

const DOCK_ITEMS: { id: SectionId | 'archive'; label: string; sectionIndex?: number }[] = [
  { id: 'hero', label: 'Hall', sectionIndex: 0 },
  { id: 'about', label: 'About', sectionIndex: 1 },
  { id: 'projects', label: '4 Doors', sectionIndex: 2 },
  { id: 'archive', label: `${PROJECTS.length} Repos` },
  { id: 'skills', label: 'Skills', sectionIndex: 3 },
  { id: 'github', label: 'GitHub', sectionIndex: 4 },
  { id: 'contact', label: 'Knock', sectionIndex: 5 },
];

export default function FloatingDock({ activeSectionIndex, onOpenArchive }: FloatingDockProps) {
  const scrollToSection = (sectionIndex: number) => {
    const id = SECTION_IDS[sectionIndex];
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <nav
      aria-label="Corridor dock navigation"
      style={{
        position: 'fixed',
        left: '50%',
        bottom: '14px',
        transform: 'translateX(-50%)',
        zIndex: 70,
        display: 'flex',
        alignItems: 'center',
        gap: '3px',
        padding: '5px',
        maxWidth: 'calc(100vw - 24px)',
        overflowX: 'auto',
        background: 'rgba(239, 231, 214, 0.94)',
        backdropFilter: 'blur(8px)',
        border: '2px solid #2a251f',
        borderRadius: '99px',
        boxShadow: '4px 4px 0 #2a251f',
      }}
    >
      {DOCK_ITEMS.map((item) => {
        const isArchive = item.id === 'archive';
        const isActive = !isArchive && item.sectionIndex === activeSectionIndex;
        return (
          <button
            key={item.id}
            type="button"
            data-cur="open"
            aria-current={isActive ? 'location' : undefined}
            onClick={() => {
              if (isArchive) {
                onOpenArchive();
              } else if (typeof item.sectionIndex === 'number') {
                scrollToSection(item.sectionIndex);
              }
            }}
            style={{
              flex: 'none',
              padding: '6px 12px',
              borderRadius: '99px',
              border: isArchive ? '1.5px solid #2a251f' : 'none',
              background: isActive ? '#2a251f' : isArchive ? '#e3cf9e' : 'transparent',
              color: isActive ? '#efe7d6' : '#2a251f',
              fontFamily: 'var(--font-jetbrains-mono), monospace',
              fontSize: '0.72rem',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'background-color 0.15s ease, transform 0.15s ease',
            }}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
