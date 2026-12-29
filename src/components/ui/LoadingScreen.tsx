'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import gsap from 'gsap';
import { CORRIDOR_PROJECTS } from '@/data/projects';

interface FloatingCard {
  id: string;
  title: string;
  color: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  delay: number;
}

export default function LoadingScreen({ onComplete }: { onComplete: () => void }) {
  const [ready, setReady] = useState(false);
  const [hide, setHide] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const barFillRef = useRef<HTMLDivElement>(null);
  const loaderPlaneRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const cardsRef = useRef<(HTMLDivElement | null)[]>([]);

  const floatingCards: FloatingCard[] = useMemo(() => {
    const slots = [
      { x: 15, y: 20, rotation: -12, scale: 0.9, delay: 0.05 },
      { x: 70, y: 15, rotation: 8, scale: 0.85, delay: 0.1 },
      { x: 20, y: 65, rotation: 6, scale: 0.8, delay: 0.15 },
      { x: 72, y: 60, rotation: -10, scale: 0.85, delay: 0.2 },
    ];
    return CORRIDOR_PROJECTS.slice(0, slots.length).map((project, i) => ({
      id: project.id,
      title: project.title,
      color: project.accentColor,
      ...slots[i],
    }));
  }, []);

  useEffect(() => {
    const start = performance.now();
    const duration = 1000;
    let rafId = 0;

    const step = (now: number) => {
      const pct = Math.min(1, (now - start) / duration);
      if (barFillRef.current) {
        barFillRef.current.style.transform = `scaleX(${pct})`;
      }
      if (loaderPlaneRef.current) {
        // roll down the runway, rotate at 60%, then climb out
        const lift = pct > 0.6 ? Math.pow((pct - 0.6) / 0.4, 1.6) : 0;
        const x = pct * 190;
        loaderPlaneRef.current.style.transform = `translate3d(${x}px, ${-lift * 30}px, 0) rotate(${-lift * 14}deg)`;
      }
      if (pct < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setReady(true);
        if (statusRef.current) statusRef.current.textContent = 'wheels up — welcome aboard!';
        setTimeout(() => setHide(true), 120);
        setTimeout(() => onComplete?.(), 700);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [onComplete]);

  useEffect(() => {
    cardsRef.current.forEach((card, i) => {
      if (!card) return;
      gsap.fromTo(
        card,
        { opacity: 0, y: 30, rotation: floatingCards[i].rotation + 12, scale: 0.6 },
        {
          opacity: 1,
          y: 0,
          rotation: floatingCards[i].rotation,
          scale: 1,
          duration: 0.45,
          delay: floatingCards[i].delay,
          ease: 'back.out(1.4)',
        }
      );
    });
  }, [floatingCards]);

  useEffect(() => {
    if (hide && containerRef.current) {
      const tl = gsap.timeline();

      cardsRef.current.forEach((card, i) => {
        if (!card) return;
        const angle = (i / Math.max(1, floatingCards.length)) * Math.PI * 2;
        tl.to(
          card,
          {
            x: Math.cos(angle) * 220,
            y: Math.sin(angle) * 220,
            opacity: 0,
            scale: 0.4,
            duration: 0.4,
            ease: 'power2.in',
          },
          0
        );
      });

      tl.to(
        containerRef.current,
        {
          opacity: 0,
          duration: 0.45,
          ease: 'power2.inOut',
        },
        0.1
      );
    }
  }, [hide, floatingCards]);

  return (
    <div
      ref={containerRef}
      className="vamsi-grid"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#efe7d6',
        pointerEvents: hide ? 'none' : 'auto',
        overflow: 'hidden',
      }}
    >
      {/* Floating project cards */}
      {floatingCards.map((card, i) => (
        <div
          key={card.id}
          ref={(el) => { cardsRef.current[i] = el; }}
          style={{
            position: 'absolute',
            left: `${card.x}%`,
            top: `${card.y}%`,
            transform: `rotate(${card.rotation}deg) scale(${card.scale})`,
            opacity: 0,
            width: '188px',
            cursor: 'default',
          }}
        >
          <div style={{
            background: '#f6f0e3',
            border: '2.5px solid #2a251f',
            borderRadius: '10px',
            padding: '16px',
            boxShadow: `6px 6px 0 ${card.color}`,
            position: 'relative',
            overflow: 'hidden',
          }}>
            <div style={{
              height: '5px',
              background: card.color,
              borderRadius: '2px',
              marginBottom: '12px',
            }} />
            <div style={{
              fontFamily: 'var(--font-silkscreen), monospace',
              fontSize: '18px',
              fontWeight: 700,
              color: card.color === '#e3cf9e' ? '#2a251f' : card.color,
              opacity: 0.75,
              position: 'absolute',
              top: '10px',
              right: '12px',
            }}>
              {(i + 1).toString().padStart(2, '0')}
            </div>
            <div style={{
              fontFamily: 'var(--font-instrument-serif), serif',
              fontSize: '21px',
              lineHeight: 1.1,
              color: '#2a251f',
              marginBottom: '8px',
            }}>
              {card.title}
            </div>
            <svg width="100%" height="18" style={{ opacity: 0.25 }}>
              <line x1="0" y1="5" x2="100%" y2="5" stroke="#2a251f" strokeWidth="1" strokeDasharray="4 3" />
              <line x1="0" y1="12" x2="70%" y2="12" stroke="#2a251f" strokeWidth="1" strokeDasharray="4 3" />
            </svg>
          </div>
        </div>
      ))}

      {/* Center content */}
      <div style={{ position: 'relative', zIndex: 10, textAlign: 'center' }}>
        <h1
          style={{
            fontFamily: 'var(--font-instrument-serif), Georgia, serif',
            fontStyle: 'italic',
            fontSize: 'clamp(3rem, 7vw, 5.2rem)',
            color: '#2a251f',
            margin: '0 0 8px',
            letterSpacing: '0.02em',
            textShadow: '3px 3px 0 #e3cf9e',
          }}
        >
          Manvesh
        </h1>

        <p style={{
          fontFamily: 'var(--font-silkscreen), monospace',
          fontSize: '0.72rem',
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: '#2a251f',
          marginBottom: '26px',
        }}>
          &lt; Creative Developer /&gt;
        </p>

        {/* Runway + departing plane (GPU transforms, zero React re-renders) */}
        <div style={{ position: 'relative', width: 230, height: 46, margin: '0 auto' }}>
          <div
            ref={loaderPlaneRef}
            aria-hidden="true"
            style={{ position: 'absolute', left: 0, bottom: 8, width: 40, height: 17, willChange: 'transform' }}
          >
            <svg viewBox="0 0 48 20" width="40" height="17">
              <line x1="31" y1="12.5" x2="31.5" y2="17.2" stroke="#2a251f" strokeWidth="1" />
              <circle cx="31.5" cy="18.1" r="1.7" fill="#2a251f" />
              <circle cx="7.4" cy="16" r="0.9" fill="#2a251f" />
              <path d="M5.5 7.2 L2.2 1.4 L7.6 1.4 L12.5 7.2 Z" fill="#b4472c" />
              <path d="M4 10 Q4 7 9.5 7 L34 7 Q42.5 7 46 10 Q42.5 13 34 13 L9.5 13 Q4 13 4 10 Z" fill="#2a251f" />
              <rect x="8" y="10.5" width="33" height="0.9" fill="#b4472c" />
              {[14, 17.5, 21, 24.5, 28].map((cx) => (
                <circle key={cx} cx={cx} cy="9.2" r="0.85" fill="#efe7d6" />
              ))}
              <ellipse cx="25" cy="12.4" rx="8.5" ry="1.4" fill="#4a4238" />
              <ellipse className="flight-prop" cx="46.9" cy="10" rx="0.6" ry="5.2" fill="#2a251f" fillOpacity="0.55" />
            </svg>
          </div>
          <div style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 6,
            border: '2px solid #2a251f',
            borderRadius: 2,
            background: 'repeating-linear-gradient(90deg, #ddd2bb 0 8px, #efe7d6 8px 12px)',
            overflow: 'hidden',
          }}>
            <div
              ref={barFillRef}
              style={{
                height: '100%',
                width: '100%',
                transform: 'scaleX(0)',
                transformOrigin: 'left center',
                background: '#2a251f',
              }}
            />
          </div>
        </div>

        <p
          ref={statusRef}
          style={{
            fontFamily: 'var(--font-caveat), "Caveat", cursive',
            fontSize: '1.35rem',
            color: '#6b6152',
            marginTop: 12,
          }}
        >
          {ready ? 'wheels up — welcome aboard!' : 'cleared for takeoff...'}
        </p>
      </div>
    </div>
  );
}
