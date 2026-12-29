'use client';

import React, { useEffect, useRef, useState } from 'react';
import { PROJECTS } from '@/data/projects';
import { DOOR_LAYOUT } from '@/lib/corridor-layout';

/**
 * Bottom HUD shown while you are standing inside a project room:
 * how to look around, a View Repository link, the full project card,
 * and the way back out (which glows when you turn to face the door).
 */
export default function RoomHud() {
  const [projectId, setProjectId] = useState<string | null>(null);
  const [facingDoor, setFacingDoor] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // Move keyboard focus into the room controls when you arrive (this also
  // releases focus from the hidden corridor room links).
  useEffect(() => {
    if (projectId) panelRef.current?.focus({ preventScroll: true });
  }, [projectId]);

  useEffect(() => {
    const onEntered = (e: Event) => setProjectId((e as CustomEvent).detail?.projectId ?? null);
    const onExit = () => {
      setProjectId(null);
      setFacingDoor(false);
    };
    const onFacing = (e: Event) => setFacingDoor(Boolean((e as CustomEvent).detail?.facing));
    window.addEventListener('doorEntered', onEntered);
    window.addEventListener('doorExit', onExit);
    window.addEventListener('roomFacingDoor', onFacing);
    return () => {
      window.removeEventListener('doorEntered', onEntered);
      window.removeEventListener('doorExit', onExit);
      window.removeEventListener('roomFacingDoor', onFacing);
    };
  }, []);

  if (!projectId) return null;
  const project = PROJECTS.find((p) => p.id === projectId);
  const door = DOOR_LAYOUT.find((d) => d.project.id === projectId);
  if (!project) return null;

  const leave = () => window.dispatchEvent(new CustomEvent('doorExit'));

  return (
    <>
      {facingDoor && (
        <button type="button" data-room-ui data-cur="back" className="room-exit-prompt" onClick={leave}>
          &#8617; Step back into the corridor
        </button>
      )}

      <div
        ref={panelRef}
        tabIndex={-1}
        className="room-hud"
        data-room-ui
        role="region"
        aria-label={`${project.title} room controls`}
      >
        <div className="room-hud__title">
          <span className="room-hud__num">ROOM {String((door?.index ?? 0) + 1).padStart(2, '0')}</span>
          <strong>{project.title}</strong>
        </div>
        <p className="room-hud__hint">Drag, scroll or use &larr; &rarr; to look around. Turn to the door to leave.</p>
        <div className="room-hud__actions">
          <a className="room-hud__btn room-hud__btn--primary" href={project.githubUrl} target="_blank" rel="noopener noreferrer">
            View repository &#8599;
          </a>
          <button
            type="button"
            className="room-hud__btn"
            onClick={() => window.dispatchEvent(new CustomEvent('openProjectDetails', { detail: { projectId } }))}
          >
            Project details
          </button>
          <button type="button" className={`room-hud__btn${facingDoor ? ' is-glowing' : ''}`} onClick={leave}>
            &#8617; Back to corridor
          </button>
        </div>
      </div>
    </>
  );
}
