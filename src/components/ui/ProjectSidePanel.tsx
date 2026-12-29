'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { CORRIDOR_PROJECTS, PROJECTS } from '@/data/projects';
import { DOOR_LAYOUT } from '@/lib/corridor-layout';
import type { ScrollSubscriber } from '@/hooks/useScrollProgress';

// Ink accents vanish on the walnut panel, so lift them to manila.
const toneOnDark = (c: string) => (c === '#2a251f' ? '#e3cf9e' : c);

interface ProjectSidePanelProps {
  /** kept for API compatibility; the corridor approach card has been removed */
  subscribe?: (cb: ScrollSubscriber) => () => void;
  onOpenArchive: (projectId?: string | null) => void;
}

/** Project room details dialog, shown once the camera has walked into a door. */
export default function ProjectSidePanel({ onOpenArchive }: ProjectSidePanelProps) {
  const [insideProject, setInsideProject] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Listen for camera-entered-door event (after fly-through completes)
  useEffect(() => {
    const closeOnExit = () => setInsideProject(null);
    const handleEntered = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const idx = CORRIDOR_PROJECTS.findIndex((p) => p.id === detail.projectId);
      if (idx >= 0) setInsideProject(idx);
    };
    window.addEventListener('openProjectDetails', handleEntered);
    window.addEventListener('doorExit', closeOnExit);
    return () => {
      window.removeEventListener('openProjectDetails', handleEntered);
      window.removeEventListener('doorExit', closeOnExit);
    };
  }, []);

  const handleExit = useCallback(() => {
    setInsideProject(null);
    setCopied(false);
    // Closing the details card keeps you in the room so you can keep looking around
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (insideProject !== null) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [insideProject]);

  // Fallback light-dismiss for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) dialog.close();
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [insideProject]);

  // ---- INSIDE A PROJECT DOOR ROOM (native modal <dialog>) ----
  if (insideProject !== null) {
    const project = CORRIDOR_PROJECTS[insideProject];
    if (!project) return null;

    const copyCmd = async (cmd: string) => {
      try {
        await navigator.clipboard.writeText(cmd);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } catch {
        setCopied(false);
      }
    };

    return (
      <dialog
        ref={dialogRef}
        aria-labelledby="project-room-title"
        {...({ closedby: 'any' } as Record<string, string>)}
        onClose={handleExit}
        style={{
          margin: 'auto',
          maxWidth: '760px',
          width: '92vw',
          maxHeight: '86vh',
          overflowY: 'auto',
          padding: '44px 48px',
          background: '#221e19',
          border: `2px solid ${toneOnDark(project.accentColor)}`,
          borderRadius: '14px',
          boxShadow: '10px 10px 0 #2a251f, 0 28px 72px rgba(0,0,0,0.65)',
          fontFamily: 'var(--font-space-grotesk), sans-serif',
          color: '#efe7d6',
          animation: 'roomFadeIn 0.2s ease-out forwards',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '20px',
            right: '28px',
            fontFamily: 'var(--font-silkscreen), var(--font-jetbrains-mono), monospace',
            fontSize: '0.72rem',
            letterSpacing: '0.1em',
            color: '#d9c9a3',
          }}
        >
          DOOR {(insideProject + 1).toString().padStart(2, '0')} / {CORRIDOR_PROJECTS.length.toString().padStart(2, '0')}
        </div>

        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '16px',
            left: '48px',
            fontSize: '72px',
            fontWeight: 800,
            color: toneOnDark(project.accentColor),
            opacity: 0.14,
            fontFamily: 'var(--font-silkscreen), monospace',
            lineHeight: 1,
            pointerEvents: 'none',
          }}
        >
          {(insideProject + 1).toString().padStart(2, '0')}
        </div>

        <div
          style={{
            width: '52px',
            height: '4px',
            background: toneOnDark(project.accentColor),
            marginBottom: '18px',
            borderRadius: '2px',
          }}
        />

        <h1
          id="project-room-title"
          style={{
            fontFamily: 'var(--font-instrument-serif), serif',
            fontSize: '2.65rem',
            fontWeight: 400,
            color: '#efe7d6',
            margin: '0 0 6px',
            lineHeight: 1.05,
            letterSpacing: '-0.01em',
          }}
        >
          {project.title}
        </h1>

        <p
          style={{
            fontFamily: 'var(--font-instrument-serif), serif',
            fontStyle: 'italic',
            fontSize: '1.2rem',
            fontWeight: 400,
            color: '#d9c9a3',
            marginBottom: '16px',
            letterSpacing: '0.02em',
          }}
        >
          {project.description}
        </p>

        {project.proof && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              background: '#e3cf9e',
              color: '#2a251f',
              border: '1.5px solid #2a251f',
              padding: '6px 14px',
              borderRadius: '6px',
              fontFamily: 'var(--font-jetbrains-mono), monospace',
              fontSize: '0.75rem',
              fontWeight: 700,
              marginBottom: '18px',
            }}
          >
            <span style={{ fontSize: '0.95rem' }}>{project.proof.value}</span>
            <span style={{ fontWeight: 500 }}>{project.proof.label}</span>
          </div>
        )}

        <div style={{ height: '1px', background: 'rgba(239, 231, 214,0.12)', marginBottom: '20px' }} />

        {project.problem && (
          <div style={{ borderLeft: `3px solid ${toneOnDark(project.accentColor)}`, paddingLeft: '14px', marginBottom: '18px' }}>
            <h2 style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#d9c9a3', marginBottom: '4px' }}>
              The Problem
            </h2>
            <p style={{ fontSize: '0.92rem', color: '#ddd2bb', lineHeight: 1.65 }}>
              {project.problem}
            </p>
          </div>
        )}

        {project.how && project.how.length > 0 ? (
          <div style={{ marginBottom: '22px' }}>
            <h2 style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#d9c9a3', marginBottom: '8px' }}>
              How It Works
            </h2>
            <ul style={{ display: 'grid', gap: '7px', paddingLeft: '18px', listStyle: 'disc' }}>
              {project.how.map((step) => (
                <li key={step} style={{ fontSize: '0.9rem', color: '#ddd2bb', lineHeight: 1.6 }}>
                  {step}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p style={{ fontSize: '0.95rem', fontWeight: 300, color: '#ddd2bb', lineHeight: 1.8, marginBottom: '24px' }}>
            {project.longDescription}
          </p>
        )}

        {project.command && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              background: '#2a251f',
              border: '1px solid rgba(217, 201, 163, 0.25)',
              padding: '10px 14px',
              borderRadius: '8px',
              marginBottom: '22px',
              fontFamily: 'var(--font-jetbrains-mono), monospace',
              fontSize: '0.74rem',
            }}
          >
            <code style={{ overflowX: 'auto', color: '#efe7d6' }}>$ {project.command}</code>
            <button
              type="button"
              onClick={() => copyCmd(project.command!)}
              style={{
                flexShrink: 0,
                padding: '4px 10px',
                borderRadius: '4px',
                border: '1px solid rgba(227, 207, 158,0.45)',
                background: 'transparent',
                color: '#e3cf9e',
                cursor: 'pointer',
                fontSize: '0.68rem',
              }}
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        )}

        <div style={{ marginBottom: '26px' }}>
          <h2
            style={{
              fontSize: '0.65rem',
              fontWeight: 700,
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: '#b4472c',
              marginBottom: '10px',
            }}
          >
            Built With
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {project.technologies.map((tech) => (
              <span
                key={tech}
                style={{
                  padding: '5px 14px',
                  fontSize: '0.78rem',
                  fontWeight: 500,
                  color: '#efe7d6',
                  border: '1px solid rgba(239, 231, 214,0.18)',
                  borderRadius: '4px',
                  background: 'rgba(239, 231, 214,0.05)',
                }}
              >
                {tech}
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <a
            href={project.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '11px 24px',
              fontSize: '0.76rem',
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: '#efe7d6',
              background: '#2a251f',
              border: '1.5px solid #efe7d6',
              textDecoration: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
            }}
          >
            View Source ↗
          </a>
          <button
            type="button"
            onClick={() => {
              dialogRef.current?.close();
              onOpenArchive(null);
            }}
            style={{
              padding: '11px 20px',
              fontSize: '0.76rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#e3cf9e',
              background: 'rgba(227, 207, 158, 0.1)',
              border: '1.5px solid rgba(227, 207, 158, 0.45)',
              borderRadius: '6px',
              cursor: 'pointer',
            }}
          >
            All {PROJECTS.length} Repos &rarr;
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            style={{
              padding: '11px 24px',
              fontSize: '0.76rem',
              fontWeight: 600,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: '#efe7d6',
              background: 'transparent',
              border: '1.5px solid rgba(239, 231, 214,0.28)',
              borderRadius: '6px',
              cursor: 'pointer',
            }}
          >
            Close
          </button>
        </div>
      </dialog>
    );
  }

  // Door signs are painted inside the WebGL scene now, so keyboard & screen-reader
  // users get an equivalent (visually hidden) list of room entrances here.
  return (
    <nav aria-label="Project rooms" className="room-skip">
      {DOOR_LAYOUT.map((door) => (
        <button
          key={door.project.id}
          type="button"
          aria-label={`Enter the ${door.project.title} room`}
          onClick={() =>
            window.dispatchEvent(
              new CustomEvent('doorEnter', {
                detail: { projectId: door.project.id, doorX: door.x, doorZ: door.z, isLeft: door.side === 'left' },
              })
            )
          }
        >
          Enter the {door.project.title} room
        </button>
      ))}
    </nav>
  );
}
