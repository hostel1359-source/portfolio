'use client';

import { PERSONAL } from '@/data/personal';
import { PROJECTS } from '@/data/projects';
import React, { useRef, useEffect, useState, useCallback } from 'react';
import gsap from 'gsap';

const LETTERS = [
  { char: 'M', rot: -2.5, accent: true },
  { char: 'A', rot: 1.8, accent: false },
  { char: 'N', rot: -1.2, accent: false },
  { char: 'V', rot: 2.1, accent: false },
  { char: 'E', rot: -1.6, accent: false },
  { char: 'S', rot: 1.4, accent: false },
  { char: 'H', rot: -2.2, accent: false },
];

interface HeroSectionProps {
  isLoaded?: boolean;
  onOpenArchive?: () => void;
}

function DraggableTile({
  char,
  rot,
  accent,
}: {
  char: string;
  rot: number;
  accent: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const dragState = useRef({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 });

  const springBack = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    gsap.to(el, {
      x: 0,
      y: 0,
      rotation: rot,
      scale: 1,
      duration: 0.75,
      ease: 'elastic.out(1, 0.4)',
    });
  }, [rot]);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const el = ref.current;
    if (!el) return;
    gsap.killTweensOf(el);
    dragState.current = { active: true, startX: e.clientX, startY: e.clientY, dx: 0, dy: 0 };
    el.setPointerCapture(e.pointerId);
    gsap.to(el, { scale: 1.08, rotation: 0, duration: 0.15 });
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragState.current.active) return;
    const el = ref.current;
    if (!el || !el.hasPointerCapture(e.pointerId)) return;
    const dx = Math.max(-140, Math.min(140, e.clientX - dragState.current.startX));
    const dy = Math.max(-120, Math.min(120, e.clientY - dragState.current.startY));
    dragState.current.dx = dx;
    dragState.current.dy = dy;
    gsap.set(el, { x: dx, y: dy });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragState.current.active) return;
    dragState.current.active = false;
    if (ref.current?.hasPointerCapture(e.pointerId)) {
      ref.current.releasePointerCapture(e.pointerId);
    }
    springBack();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const el = ref.current;
    if (!el) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      gsap.fromTo(
        el,
        { y: -16, rotation: 0, scale: 1.08 },
        { y: 0, rotation: rot, scale: 1, duration: 0.65, ease: 'elastic.out(1, 0.45)' }
      );
    }
  };

  return (
    <button
      ref={ref}
      type="button"
      data-cur="drag"
      aria-label={`Letter ${char}. Drag to pull and release to bounce.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onLostPointerCapture={() => {
        dragState.current.active = false;
        springBack();
      }}
      onKeyDown={onKeyDown}
      className="hero-letter"
      style={{
        width: 'clamp(2.4rem, 7.2vw, 5.2rem)',
        height: 'clamp(2.9rem, 8.6vw, 6.2rem)',
        display: 'grid',
        placeItems: 'center',
        fontFamily: 'var(--font-gloria), "Gloria Hallelujah", cursive',
        fontSize: 'clamp(1.6rem, 4.6vw, 3.2rem)',
        fontWeight: 700,
        color: accent ? '#efe7d6' : '#2a251f',
        background: accent ? '#b4472c' : '#f6f0e3',
        border: '2.5px solid #2a251f',
        borderRadius: '10px',
        boxShadow: '4px 4px 0 #2a251f',
        transform: `rotate(${rot}deg)`,
        cursor: 'grab',
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        opacity: 0,
      }}
    >
      {char}
    </button>
  );
}

function DraggableDeskCard({
  children,
  initialClass,
  label,
}: {
  children: React.ReactNode;
  initialClass: string;
  label: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, baseX: 0, baseY: 0, curX: 0, curY: 0 });

  const onHandlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const handle = e.currentTarget;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      baseX: dragRef.current.curX,
      baseY: dragRef.current.curY,
      curX: dragRef.current.curX,
      curY: dragRef.current.curY,
    };
    handle.setPointerCapture(e.pointerId);
  };

  const onHandlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current.active || !wrapRef.current) return;
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const nx = Math.max(-180, Math.min(180, dragRef.current.baseX + (e.clientX - dragRef.current.startX)));
    const ny = Math.max(-140, Math.min(140, dragRef.current.baseY + (e.clientY - dragRef.current.startY)));
    dragRef.current.curX = nx;
    dragRef.current.curY = ny;
    wrapRef.current.style.transform = `translate3d(${nx}px, ${ny}px, 0)`;
  };

  const onHandlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const onHandleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!wrapRef.current) return;
    const step = 15;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;
    e.preventDefault();
    dragRef.current.curX = Math.max(-180, Math.min(180, dragRef.current.curX + dx));
    dragRef.current.curY = Math.max(-140, Math.min(140, dragRef.current.curY + dy));
    wrapRef.current.style.transform = `translate3d(${dragRef.current.curX}px, ${dragRef.current.curY}px, 0)`;
  };

  return (
    <div ref={wrapRef} className={initialClass} style={{ willChange: 'transform' }}>
      <button
        type="button"
        data-cur="drag"
        aria-label={`${label} drag handle. Use arrow keys or drag to move.`}
        onPointerDown={onHandlePointerDown}
        onPointerMove={onHandlePointerMove}
        onPointerUp={onHandlePointerUp}
        onPointerCancel={onHandlePointerUp}
        onKeyDown={onHandleKeyDown}
        style={{
          position: 'absolute',
          top: '-10px',
          left: '50%',
          transform: 'translateX(-50%) rotate(-2deg)',
          width: '74px',
          height: '20px',
          background: 'rgba(227, 207, 158, 0.72)',
          border: '1px solid rgba(42, 37, 31, 0.28)',
          cursor: 'grab',
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          zIndex: 2,
        }}
      />
      {children}
    </div>
  );
}

export default function HeroSection({ isLoaded = true, onOpenArchive }: HeroSectionProps) {
  const tilesRef = useRef<HTMLDivElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const mottoRef = useRef<HTMLParagraphElement>(null);
  const scrollHintRef = useRef<HTMLDivElement>(null);
  const [playingAudio, setPlayingAudio] = useState(false);
  const audioCtxRef = useRef<{ ctx: AudioContext; gain: GainNode } | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    const tl = gsap.timeline();

    if (tilesRef.current) {
      const letters = tilesRef.current.querySelectorAll('.hero-letter');
      tl.fromTo(
        letters,
        { opacity: 0, y: 28, scale: 0.72 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.55,
          stagger: 0.045,
          ease: 'back.out(1.7)',
        },
        0
      );
    }

    if (subtitleRef.current) {
      tl.fromTo(
        subtitleRef.current,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' },
        0.25
      );
    }

    if (mottoRef.current) {
      tl.fromTo(
        mottoRef.current,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' },
        0.38
      );
    }

    if (scrollHintRef.current) {
      tl.fromTo(
        scrollHintRef.current,
        { opacity: 0, y: -6 },
        { opacity: 0.85, y: 0, duration: 0.35, ease: 'power2.out' },
        0.52
      );
    }

    return () => {
      tl.kill();
    };
  }, [isLoaded]);

  useEffect(() => {
    return () => {
      audioCtxRef.current?.ctx.close().catch(() => {});
    };
  }, []);

  const toggleStudioTone = () => {
    if (playingAudio && audioCtxRef.current) {
      audioCtxRef.current.gain.gain.setTargetAtTime(0, audioCtxRef.current.ctx.currentTime, 0.15);
      setPlayingAudio(false);
      return;
    }
    try {
      if (!audioCtxRef.current) {
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtor();
        const gain = ctx.createGain();
        gain.gain.value = 0;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        gain.connect(filter);
        filter.connect(ctx.destination);
        // Warm Fmaj9 lo-fi pad drone
        [174.61, 220.0, 261.63, 329.63].forEach((freq) => {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.value = freq;
          osc.connect(gain);
          osc.start();
        });
        audioCtxRef.current = { ctx, gain };
      }
      const { ctx, gain } = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume();
      gain.gain.setTargetAtTime(0.028, ctx.currentTime, 0.25);
      setPlayingAudio(true);
    } catch {
      setPlayingAudio(false);
    }
  };

  return (
    <section
      id="hero"
      className="min-h-screen flex items-center justify-center relative w-full pointer-events-none px-6 pt-12 pb-20"
    >
      {/* Top-Left Sticky Note (vamsikoneru06 + hilol field-lab pinboard) */}
      <DraggableDeskCard
        label="Field lab sticky note"
        initialClass="hidden lg:block absolute top-24 left-8 z-20 pointer-events-auto"
      >
        <div
          style={{
            width: '215px',
            background: '#e3cf9e',
            color: '#2a251f',
            border: '2px solid #2a251f',
            boxShadow: '4px 4px 0 #2a251f',
            padding: '18px 16px 14px',
            transform: 'rotate(-2.5deg)',
            borderRadius: '4px',
          }}
        >
          <p
            style={{
              fontFamily: 'var(--font-caveat), "Caveat", cursive',
              fontSize: '1.25rem',
              fontWeight: 700,
              lineHeight: 1.2,
              marginBottom: '8px',
            }}
          >
            4 doors in the hall.
            <br />
            {PROJECTS.length} live GitHub repos.
          </p>
          <p style={{ fontFamily: 'var(--font-jetbrains-mono), monospace', fontSize: '0.68rem', color: '#2a251f' }}>
            pull any letter tile &rarr;
          </p>
        </div>
      </DraggableDeskCard>

      {/* Top-Right Mini Lab Terminal Card */}
      <DraggableDeskCard
        label="Hydra terminal card"
        initialClass="hidden lg:block absolute top-24 right-14 z-20 pointer-events-auto"
      >
        <div
          style={{
            width: '268px',
            background: '#221e19',
            color: '#efe7d6',
            border: '2px solid #2a251f',
            boxShadow: '4px 4px 0 #2a251f',
            borderRadius: '10px',
            overflow: 'hidden',
            transform: 'rotate(2deg)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              background: '#2a251f',
              fontFamily: 'var(--font-jetbrains-mono), monospace',
              fontSize: '0.65rem',
            }}
          >
            <span style={{ display: 'flex', gap: '5px' }}>
              <i style={{ width: 8, height: 8, borderRadius: '50%', background: '#b4472c', display: 'inline-block' }} />
              <i style={{ width: 8, height: 8, borderRadius: '50%', background: '#e3cf9e', display: 'inline-block' }} />
              <i style={{ width: 8, height: 8, borderRadius: '50%', background: '#d9c9a3', display: 'inline-block' }} />
            </span>
            <span style={{ color: '#ddd2bb' }}>@mnvvshu</span>
          </div>
          <div style={{ padding: '12px 14px', fontFamily: 'var(--font-jetbrains-mono), monospace', fontSize: '0.7rem', lineHeight: 1.55 }}>
            <div style={{ color: '#d9c9a3' }}>$ hydra brain --verify</div>
            <div style={{ color: '#d9c9a3' }}>PASS 64/64 tests · Go + Rust + TS</div>
            <button
              type="button"
              data-cur="open"
              onClick={onOpenArchive}
              style={{
                marginTop: '10px',
                width: '100%',
                padding: '6px 10px',
                borderRadius: '6px',
                background: '#2a251f',
                color: '#efe7d6',
                border: '1.5px solid #efe7d6',
                fontWeight: 700,
                fontSize: '0.68rem',
                cursor: 'pointer',
              }}
            >
              Open {PROJECTS.length}-Repo Archive &rarr;
            </button>
          </div>
        </div>
      </DraggableDeskCard>

      {/* Bottom-Right Studio Ambient Tape Pass (vamsikoneru06 stereo inspiration) */}
      <DraggableDeskCard
        label="Studio sound card"
        initialClass="hidden lg:block absolute bottom-24 right-14 z-20 pointer-events-auto"
      >
        <button
          type="button"
          data-cur={playingAudio ? 'pause' : 'play'}
          onClick={toggleStudioTone}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '10px 14px',
            background: '#221e19',
            color: '#efe7d6',
            border: '2px solid #2a251f',
            boxShadow: '4px 4px 0 #2a251f',
            borderRadius: '14px',
            transform: 'rotate(-1.5deg)',
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, #e3cf9e 0 6px, #2a251f 6px 8px, #2a251f 8px 18px, #221e19 18px)',
              border: '2px solid #efe7d6',
              animation: playingAudio ? 'sharinganSpin 2.5s linear infinite' : 'none',
              flexShrink: 0,
            }}
          />
          <span>
            <span
              style={{
                display: 'block',
                fontFamily: 'var(--font-jetbrains-mono), monospace',
                fontSize: '0.62rem',
                color: playingAudio ? '#d9c9a3' : '#e3cf9e',
                letterSpacing: '0.08em',
              }}
            >
              {playingAudio ? 'AMBIENT PAD · ON' : 'STUDIO TAPE · OFF'}
            </span>
            <span style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700 }}>
              {playingAudio ? 'Pause Corridor Hum' : 'Play Corridor Hum'}
            </span>
          </span>
        </button>
      </DraggableDeskCard>

      {/* Center Interactive Title & Corridor Window */}
      <div className="flex flex-col items-center text-center z-10 pointer-events-auto max-w-3xl">
        <div
          ref={tilesRef}
          role="group"
          aria-label="Manvesh interactive letter tiles"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 'clamp(6px, 1vw, 12px)',
            flexWrap: 'nowrap',
            marginBottom: '18px',
          }}
        >
          {LETTERS.map((item) => (
            <DraggableTile key={item.char} char={item.char} rot={item.rot} accent={item.accent} />
          ))}
        </div>

        <h1 className="sr-only">Manvesh — Developer Portfolio</h1>

        <p
          ref={subtitleRef}
          style={{
            fontFamily: 'var(--font-space-grotesk), sans-serif',
            fontSize: 'clamp(0.95rem, 1.8vw, 1.15rem)',
            fontWeight: 500,
            color: '#efe7d6',
            background: 'rgba(23, 21, 17, 0.9)',
            backdropFilter: 'blur(6px)',
            padding: '8px 18px',
            borderRadius: '8px',
            border: '2px solid #2a251f',
            boxShadow: '3px 3px 0 #b4472c',
            letterSpacing: '0.01em',
            opacity: 0,
          }}
        >
          Verification systems for AI coding agents, sandboxed queues &amp; low-level tools.
        </p>

        <p
          ref={mottoRef}
          style={{
            fontFamily: 'var(--font-caveat), "Caveat", cursive',
            fontSize: 'clamp(1.1rem, 2vw, 1.35rem)',
            color: '#2a251f',
            background: '#efe7d6',
            padding: '4px 14px',
            borderRadius: '6px',
            border: '1.5px solid #2a251f',
            marginTop: '12px',
            opacity: 0,
          }}
        >
          {PERSONAL.motto}
        </p>
      </div>

      <div
        ref={scrollHintRef}
        className="absolute bottom-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none"
        style={{ opacity: 0 }}
      >
        <span
          style={{
            fontFamily: 'var(--font-jetbrains-mono), monospace',
            fontSize: '0.68rem',
            fontWeight: 700,
            letterSpacing: '0.14em',
            textTransform: 'uppercase' as const,
            color: '#2a251f',
            background: '#efe7d6',
            padding: '5px 12px',
            borderRadius: '99px',
            border: '1.5px solid #2a251f',
            boxShadow: '2px 2px 0 #2a251f',
          }}
        >
          scroll to walk the corridor &darr;
        </span>
      </div>
    </section>
  );
}
