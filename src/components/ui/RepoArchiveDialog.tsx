'use client';

import React, { useEffect, useRef, useState } from 'react';
import { PROJECTS, type Project, type ProjectCategory } from '@/data/projects';

interface RepoArchiveDialogProps {
  open: boolean;
  initialProjectId?: string | null;
  onClose: () => void;
}

const CATEGORIES: { id: 'all' | ProjectCategory; label: string }[] = [
  { id: 'all', label: `All (${PROJECTS.length})` },
  { id: 'ai', label: 'AI & Agents' },
  { id: 'systems', label: 'Systems & Go' },
  { id: 'windows', label: 'Windows' },
  { id: 'web3', label: 'Web3' },
];

export default function RepoArchiveDialog({
  open,
  initialProjectId = null,
  onClose,
}: RepoArchiveDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [category, setCategory] = useState<'all' | ProjectCategory>('all');
  const [selectedId, setSelectedId] = useState<string | null>(initialProjectId);
  const [copiedCmd, setCopiedCmd] = useState(false);

  useEffect(() => {
    setSelectedId(initialProjectId);
  }, [initialProjectId]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) dialog.close();
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, [open]);

  if (!open) return null;

  const filtered =
    category === 'all' ? PROJECTS : PROJECTS.filter((p) => p.category === category);
  const activeProject: Project | null =
    (selectedId ? PROJECTS.find((p) => p.id === selectedId) : null) ?? null;

  const copyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1600);
    } catch {
      setCopiedCmd(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="vamsi-grid"
      aria-labelledby="repo-archive-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={onClose}
      style={{
        margin: 'auto',
        width: 'min(94vw, 980px)',
        maxHeight: '88vh',
        overflowY: 'auto',
        padding: '28px 30px 34px',
        backgroundColor: '#efe7d6',
        color: '#2a251f',
        border: '2.5px solid #2a251f',
        borderRadius: '14px',
        boxShadow: '8px 8px 0 #2a251f',
        fontFamily: 'var(--font-space-grotesk), sans-serif',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '16px',
          borderBottom: '2px solid #2a251f',
          paddingBottom: '16px',
          marginBottom: '20px',
        }}
      >
        <div>
          <p
            style={{
              fontFamily: 'var(--font-silkscreen), var(--font-jetbrains-mono), monospace',
              fontSize: '0.7rem',
              color: '#2a251f',
              marginBottom: '4px',
            }}
          >
            FIELD LAB ARCHIVE · @mnvvshu
          </p>
          <h1
            id="repo-archive-title"
            style={{
              fontFamily: 'var(--font-instrument-serif), serif',
              fontStyle: 'italic',
              fontSize: 'clamp(1.85rem, 3.6vw, 2.55rem)',
              lineHeight: 1.05,
              margin: 0,
            }}
          >
            {activeProject ? activeProject.title : `All ${PROJECTS.length} Repositories`}
          </h1>
        </div>

        <button
          type="button"
          autoFocus
          onClick={() => dialogRef.current?.close()}
          style={{
            padding: '7px 14px',
            borderRadius: '99px',
            border: '2px solid #2a251f',
            background: '#f6f0e3',
            color: '#2a251f',
            boxShadow: '2px 2px 0 #2a251f',
            fontFamily: 'var(--font-jetbrains-mono), monospace',
            fontSize: '0.75rem',
            fontWeight: 700,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          Close [Esc]
        </button>
      </div>

      {activeProject ? (
        /* -------- Single Repo Engineering Deep-Dive -------- */
        <div>
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            style={{
              marginBottom: '18px',
              padding: '5px 12px',
              borderRadius: '6px',
              border: '1.5px solid #2a251f',
              background: '#f6f0e3',
              boxShadow: '2px 2px 0 #2a251f',
              fontFamily: 'var(--font-jetbrains-mono), monospace',
              fontSize: '0.72rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            &larr; Back to all {PROJECTS.length} repos
          </button>

          <div
            style={{
              display: 'grid',
              gap: '18px',
              background: '#f6f0e3',
              border: '2px solid #2a251f',
              boxShadow: '6px 6px 0 #2a251f',
              borderRadius: '10px',
              padding: '22px',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '12px', alignItems: 'center' }}>
              <p style={{ fontSize: '1.05rem', fontWeight: 600, color: '#2a251f' }}>
                {activeProject.description}
              </p>
              {activeProject.proof && (
                <div
                  style={{
                    background: '#e3cf9e',
                    border: '2px solid #2a251f',
                    borderRadius: '8px',
                    padding: '6px 12px',
                    fontFamily: 'var(--font-jetbrains-mono), monospace',
                    fontSize: '0.72rem',
                  }}
                >
                  <strong>{activeProject.proof.value}</strong> · {activeProject.proof.label}
                </div>
              )}
            </div>

            {activeProject.problem && (
              <div style={{ borderLeft: '3px solid #b4472c', paddingLeft: '14px' }}>
                <h2 style={{ fontFamily: 'var(--font-jetbrains-mono), monospace', fontSize: '0.7rem', textTransform: 'uppercase', color: '#8f3520', marginBottom: '4px' }}>
                  Why it exists
                </h2>
                <p style={{ fontSize: '0.92rem', lineHeight: 1.55, color: '#2a251f' }}>
                  {activeProject.problem}
                </p>
              </div>
            )}

            {activeProject.how && activeProject.how.length > 0 && (
              <div>
                <h2 style={{ fontFamily: 'var(--font-jetbrains-mono), monospace', fontSize: '0.7rem', textTransform: 'uppercase', color: '#2a251f', marginBottom: '8px' }}>
                  Architecture &amp; Mechanisms
                </h2>
                <ul style={{ display: 'grid', gap: '6px', paddingLeft: '18px', listStyle: 'disc' }}>
                  {activeProject.how.map((step) => (
                    <li key={step} style={{ fontSize: '0.9rem', lineHeight: 1.55, color: '#2a251f' }}>
                      {step}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activeProject.command && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  background: '#221e19',
                  color: '#efe7d6',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  fontFamily: 'var(--font-jetbrains-mono), monospace',
                  fontSize: '0.75rem',
                }}
              >
                <code style={{ overflowX: 'auto' }}>$ {activeProject.command}</code>
                <button
                  type="button"
                  onClick={() => copyCommand(activeProject.command!)}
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
                  {copiedCmd ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {activeProject.technologies.map((tech) => (
                  <span
                    key={tech}
                    style={{
                      padding: '3px 10px',
                      fontSize: '0.72rem',
                      fontFamily: 'var(--font-jetbrains-mono), monospace',
                      border: '1.5px solid #2a251f',
                      borderRadius: '4px',
                      background: '#efe7d6',
                    }}
                  >
                    {tech}
                  </span>
                ))}
              </div>
              <a
                href={activeProject.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '9px 18px',
                  borderRadius: '8px',
                  background: '#2a251f',
                  color: '#efe7d6',
                  border: '2px solid #2a251f',
                  boxShadow: '3px 3px 0 #2a251f',
                  textDecoration: 'none',
                  fontFamily: 'var(--font-jetbrains-mono), monospace',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                }}
              >
                View on GitHub ↗
              </a>
            </div>
          </div>
        </div>
      ) : (
        /* -------- 9-Repo Filterable Gallery -------- */
        <div>
          <div
            role="tablist"
            aria-label="Filter repositories by category"
            style={{
              display: 'flex',
              gap: '8px',
              overflowX: 'auto',
              paddingBottom: '6px',
              marginBottom: '18px',
            }}
          >
            {CATEGORIES.map((cat) => {
              const selected = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setCategory(cat.id)}
                  style={{
                    flex: 'none',
                    padding: '6px 14px',
                    borderRadius: '8px',
                    border: '2px solid #2a251f',
                    background: selected ? '#2a251f' : '#f6f0e3',
                    color: selected ? '#efe7d6' : '#2a251f',
                    boxShadow: selected ? '3px 3px 0 #2a251f' : 'none',
                    fontFamily: 'var(--font-jetbrains-mono), monospace',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    position: 'relative',
                  }}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))',
              gap: '14px',
            }}
          >
            {filtered.map((repo) => (
              <div
                key={repo.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  background: '#f6f0e3',
                  border: '2px solid #2a251f',
                  borderRadius: '10px',
                  boxShadow: '4px 4px 0 #2a251f',
                  padding: '16px',
                  gap: '10px',
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '8px',
                      fontFamily: 'var(--font-jetbrains-mono), monospace',
                      fontSize: '0.68rem',
                      color: '#6b6152',
                    }}
                  >
                    <span style={{ color: '#2a251f', fontWeight: 700 }}>{repo.language || 'Code'}</span>
                    <span>
                      {repo.featured ? 'HALL DOOR · ' : ''}
                      {repo.updatedAt}
                    </span>
                  </div>

                  <h2 style={{ fontFamily: 'var(--font-instrument-serif), serif', fontSize: '1.4rem', fontWeight: 400, margin: '0 0 6px', lineHeight: 1.1 }}>
                    {repo.title}
                  </h2>

                  <p style={{ fontSize: '0.84rem', lineHeight: 1.45, color: '#6b6152', marginBottom: '10px' }}>
                    {repo.description}
                  </p>

                  {repo.proof && (
                    <div
                      style={{
                        display: 'inline-block',
                        background: '#e3cf9e',
                        border: '1.5px solid #2a251f',
                        borderRadius: '5px',
                        padding: '3px 8px',
                        fontFamily: 'var(--font-jetbrains-mono), monospace',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                      }}
                    >
                      {repo.proof.value} · {repo.proof.label.split(' ').slice(0, 5).join(' ')}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px dashed rgba(42, 37, 31,0.22)' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(repo.id)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: '1.5px solid #2a251f',
                      background: '#2a251f',
                      color: '#efe7d6',
                      fontFamily: 'var(--font-jetbrains-mono), monospace',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Case Study &rarr;
                  </button>
                  <a
                    href={repo.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      fontFamily: 'var(--font-jetbrains-mono), monospace',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      color: '#2a251f',
                      textDecoration: 'underline',
                    }}
                  >
                    GitHub ↗
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </dialog>
  );
}
