'use client';

import React, { useState, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Outlines } from '@react-three/drei';
import * as THREE from 'three';
import { PERSONAL } from '@/data/personal';

interface ContactWallProps {
  position: [number, number, number];
}

export default function ContactWall({ position }: ContactWallProps) {
  const [showEmail, setShowEmail] = useState(false);
  const [inRange, setInRange] = useState(false);
  const inRangeRef = useRef(false);
  const boardMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#efe7d6', emissive: '#efe7d6', emissiveIntensity: 0.42, roughness: 0.85 }),
    []
  );
  const htmlContainerRef = useRef<HTMLDivElement>(null);

  useFrame((state) => {
    const dist = Math.abs(state.camera.position.z - position[2]);
    const near = inRangeRef.current ? dist < 38 : dist < 34;
    if (near !== inRangeRef.current) {
      inRangeRef.current = near;
      setInRange(near);
    }

    if (!htmlContainerRef.current) return;
    const opacity = dist > 30 ? 0 : Math.min(1, Math.max(0, (30 - dist) / 10));
    htmlContainerRef.current.style.opacity = String(opacity);
    htmlContainerRef.current.style.pointerEvents = opacity > 0.2 ? 'auto' : 'none';
  });

  return (
    <group position={position}>
      {/* Large board */}
      <mesh position={[0, 2, -3]} material={boardMat}>
        <boxGeometry args={[6, 4, 0.08]} />
        <Outlines thickness={0.02} color="#2a251f" />
      </mesh>

      {/* Content — mounted only when approaching contact section */}
      {inRange && (
        <Html
        position={[0, 2, -2.85]}
        transform
        center
        distanceFactor={4}
        zIndexRange={[110, 60]}
        style={{ pointerEvents: 'auto' }}
      >
        <div
          ref={htmlContainerRef}
          style={{
            width: '480px',
            textAlign: 'center',
            fontFamily: 'var(--font-space-grotesk), sans-serif',
            position: 'relative',
            background: '#f6f0e3',
            border: '2.5px solid #2a251f',
            borderRadius: '12px',
            boxShadow: '6px 6px 0 #2a251f',
            padding: '28px 34px',
            opacity: 0,
          }}
        >
          <h2 style={{
            fontFamily: 'var(--font-instrument-serif), Georgia, serif',
            fontSize: '46px',
            color: '#2a251f',
            marginBottom: '6px',
          }}>
            Got an idea?
          </h2>

          <p style={{
            fontFamily: 'var(--font-instrument-serif), Georgia, serif',
            fontStyle: 'italic',
            fontSize: '26px',
            color: '#2a251f',
            marginBottom: '30px',
          }}>
            Let&apos;s make it happen.
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '20px' }}>
            {/* GitHub button (Vamsi Cobalt) */}
            <a
              href={PERSONAL.github}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => { e.stopPropagation(); window.open(PERSONAL.github, '_blank'); }}
              style={{
                fontFamily: 'var(--font-jetbrains-mono), monospace',
                fontSize: '13px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase' as const,
                color: '#ffffff',
                textDecoration: 'none',
                padding: '12px 30px',
                border: '2px solid #2a251f',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'inline-block',
                transition: 'all 0.2s',
                background: '#2a251f',
                boxShadow: '4px 4px 0 #2a251f',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#2a251f'; e.currentTarget.style.color = '#e3cf9e'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#2a251f'; e.currentTarget.style.color = '#ffffff'; }}
            >
              GitHub ↗
            </a>

            {/* Email button (Vamsi Tomato) */}
            <button
              onClick={(e) => { e.stopPropagation(); setShowEmail(true); }}
              style={{
                fontFamily: 'var(--font-jetbrains-mono), monospace',
                fontSize: '13px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase' as const,
                color: '#ffffff',
                background: '#b4472c',
                padding: '12px 30px',
                border: '2px solid #2a251f',
                borderRadius: '8px',
                boxShadow: '4px 4px 0 #2a251f',
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#e3cf9e'; e.currentTarget.style.color = '#2a251f'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#b4472c'; e.currentTarget.style.color = '#ffffff'; }}
            >
              Email
            </button>
          </div>

          {/* Email popup overlay */}
          {showEmail && (
            <div style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9999,
            }}>
              {/* Backdrop */}
              <div
                onClick={() => setShowEmail(false)}
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(0,0,0,0.3)',
                }}
              />
              {/* Modal */}
              <div style={{
                position: 'relative',
                background: '#f6f0e3',
                border: '2.5px solid #2a251f',
                borderRadius: '12px',
                padding: '32px 40px',
                boxShadow: '6px 6px 0 #2a251f',
                minWidth: '320px',
                textAlign: 'center',
              }}>
                {/* X close button */}
                <button
                  onClick={(e) => { e.stopPropagation(); setShowEmail(false); }}
                  style={{
                    position: 'absolute',
                    top: '12px',
                    right: '16px',
                    background: 'none',
                    border: 'none',
                    fontSize: '20px',
                    fontWeight: 700,
                    color: '#6b6152',
                    cursor: 'pointer',
                    lineHeight: 1,
                    padding: '4px 8px',
                    borderRadius: '4px',
                    transition: 'all 0.15s',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = '#2a251f'; e.currentTarget.style.background = '#ddd2bb'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = '#6b6152'; e.currentTarget.style.background = 'none'; }}
                >
                  ✕
                </button>

                <p style={{ fontFamily: 'var(--font-jetbrains-mono), monospace', fontSize: '11px', fontWeight: 700, color: '#2a251f', letterSpacing: '0.15em', textTransform: 'uppercase' as const, marginBottom: '10px' }}>
                  My Email
                </p>
                <p style={{
                  fontFamily: 'var(--font-instrument-serif), serif',
                  fontSize: '24px',
                  fontWeight: 400,
                  color: '#2a251f',
                  marginBottom: '16px',
                }}>
                  {PERSONAL.email}
                </p>
                <a
                  href={`mailto:${PERSONAL.email}`}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    fontFamily: 'var(--font-jetbrains-mono), monospace',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#efe7d6',
                    background: '#2a251f',
                    border: '2px solid #2a251f',
                    boxShadow: '3px 3px 0 #2a251f',
                    textDecoration: 'none',
                    padding: '10px 24px',
                    borderRadius: '6px',
                    display: 'inline-block',
                    letterSpacing: '0.08em',
                  }}
                >
                  Send Email ↗
                </a>
              </div>
            </div>
          )}
        </div>
        </Html>
      )}
    </group>
  );
}
