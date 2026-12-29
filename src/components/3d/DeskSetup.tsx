'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Html, Outlines } from '@react-three/drei';
import { PROJECTS } from '@/data/projects';
import { PERSONAL } from '@/data/personal';
import { GITHUB_DESK_Z } from '@/lib/corridor-layout';

interface TerminalSummary {
  username: string;
  publicRepos: number;
  totalStars: number;
  languages: string[];
  recentRepos: { name: string; language: string; updatedAt: string; url: string }[];
  live: boolean;
}

const FALLBACK_SUMMARY: TerminalSummary = {
  username: PERSONAL.username,
  publicRepos: PROJECTS.length,
  totalStars: PROJECTS.reduce((acc, p) => acc + (p.stars ?? 0), 0),
  languages: Array.from(new Set(PROJECTS.map((p) => p.language).filter(Boolean) as string[])),
  recentRepos: PROJECTS.slice(0, 5).map((p) => ({
    name: p.title,
    language: p.language ?? 'Code',
    updatedAt: p.updatedAt ?? '',
    url: p.githubUrl,
  })),
  live: false,
};

export default function DeskSetup({ position }: { position: [number, number, number] }) {
  const deskTopMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#efe7d6', roughness: 0.7 }), []);
  const legMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2a251f', roughness: 0.6 }), []);
  const screenMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#221e19', emissive: '#2a251f', emissiveIntensity: 0.25 }),
    []
  );
  const whiteMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#efe7d6' }), []);
  const chairMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2a251f', roughness: 0.6 }), []);
  const mugMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b4472c', roughness: 0.4 }), []);
  const [summary, setSummary] = useState<TerminalSummary>(FALLBACK_SUMMARY);
  const [showScreen, setShowScreen] = useState(false);
  const showScreenRef = useRef(false);

  useFrame((state) => {
    const dist = Math.abs(state.camera.position.z - GITHUB_DESK_Z);
    const near = showScreenRef.current ? dist < 44 : dist < 40;
    if (near !== showScreenRef.current) {
      showScreenRef.current = near;
      setShowScreen(near);
    }
  });

  useEffect(() => {
    let active = true;
    fetch('/api/github')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.user || !Array.isArray(data?.repos)) return;
        setSummary({
          username: data.user.login || PERSONAL.username,
          publicRepos: data.user.public_repos ?? data.repos.length,
          totalStars: data.totalStars ?? 0,
          languages: (data.languages || []).slice(0, 4),
          recentRepos: data.repos.slice(0, 5).map((repo: { name: string; language: string | null; pushed_at: string; html_url: string }) => ({
            name: repo.name,
            language: repo.language || 'Code',
            updatedAt: (repo.pushed_at || '').slice(0, 10),
            url: repo.html_url,
          })),
          live: true,
        });
      })
      .catch(() => {
        // Keep static snapshot fallback when offline
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <group position={position}>
      {/* Desk Surface */}
      <mesh position={[0, 0.8, 0]} material={deskTopMaterial}>
        <boxGeometry args={[2, 0.05, 1]} />
        <Outlines thickness={0.02} color="#2a251f" />
      </mesh>
      {/* Desk Legs */}
      {[-0.9, 0.9].map((x) =>
        [-0.4, 0.4].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.4, z]} material={legMaterial}>
            <boxGeometry args={[0.05, 0.8, 0.05]} />
            <Outlines thickness={0.02} color="#2a251f" />
          </mesh>
        ))
      )}
      {/* Monitor — enlarged crisp studio display */}
      <group position={[0, 1.31, -0.2]}>
        <mesh material={whiteMaterial}>
          <boxGeometry args={[1.56, 0.98, 0.05]} />
          <Outlines thickness={0.02} color="#2a251f" />
        </mesh>
        <mesh position={[0, 0, 0.03]} material={screenMaterial}>
          <planeGeometry args={[1.44, 0.88]} />
        </mesh>
        {showScreen && (
          <Html position={[0, 0, 0.036]} transform center distanceFactor={1.28} zIndexRange={[180, 120]}>
          <div
            style={{
              width: '410px',
              height: '254px',
              padding: '14px 16px',
              background: 'linear-gradient(180deg, #221e19 0%, #2a251f 100%)',
              color: '#efe7d6',
              fontFamily: 'var(--font-jetbrains-mono), monospace',
              fontSize: '10px',
              lineHeight: 1.45,
              borderRadius: '4px',
              border: '1px solid rgba(42, 37, 31, 0.45)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              userSelect: 'none',
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid rgba(255,255,255,0.1)',
                  paddingBottom: '6px',
                  marginBottom: '8px',
                }}
              >
                <span style={{ color: '#d9c9a3', fontWeight: 700 }}>
                  github.com/{summary.username}
                </span>
                <span style={{ color: summary.live ? '#d9c9a3' : '#e3cf9e', fontSize: '9px' }}>
                  {summary.live ? '● LIVE' : '● SYNCED'} • {summary.publicRepos} REPOS
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {summary.recentRepos.map((repo) => (
                  <a
                    key={repo.name}
                    href={repo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      color: '#efe7d6',
                      textDecoration: 'none',
                      padding: '3px 6px',
                      borderRadius: '3px',
                      background: 'rgba(255,255,255,0.03)',
                    }}
                  >
                    <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '185px' }}>
                      &gt; {repo.name}
                    </span>
                    <span style={{ color: '#d9c9a3', fontSize: '9px', whiteSpace: 'nowrap' }}>
                      {repo.language} • {repo.updatedAt}
                    </span>
                  </a>
                ))}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderTop: '1px solid rgba(255,255,255,0.1)',
                paddingTop: '6px',
                fontSize: '9px',
                color: '#ddd2bb',
              }}
            >
              <span>{summary.languages.slice(0, 4).join(' / ')} · ★ {summary.totalStars}</span>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('openRepoArchive'))}
                style={{
                  background: '#e3cf9e',
                  color: '#2a251f',
                  border: 'none',
                  borderRadius: '3px',
                  padding: '2px 7px',
                  fontSize: '8.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Open All {summary.publicRepos} &rarr;
              </button>
            </div>
          </div>
          </Html>
        )}
        <mesh position={[0, -0.45, -0.05]} material={whiteMaterial}>
          <boxGeometry args={[0.1, 0.1, 0.1]} />
          <Outlines thickness={0.02} color="#2a251f" />
        </mesh>
        <mesh position={[0, -0.5, -0.05]} material={whiteMaterial}>
          <boxGeometry args={[0.4, 0.02, 0.3]} />
          <Outlines thickness={0.02} color="#2a251f" />
        </mesh>
      </group>
      {/* Chair (Vamsi Cobalt) */}
      <group position={[0, 0.5, 0.6]}>
        <mesh material={chairMaterial}>
          <boxGeometry args={[0.6, 0.05, 0.5]} />
          <Outlines thickness={0.02} color="#2a251f" />
        </mesh>
        <mesh position={[0, 0.4, 0.22]} material={chairMaterial}>
          <boxGeometry args={[0.6, 0.8, 0.05]} />
          <Outlines thickness={0.02} color="#2a251f" />
        </mesh>
        <mesh position={[0, -0.25, 0]} material={legMaterial}>
          <cylinderGeometry args={[0.05, 0.05, 0.5]} />
          <Outlines thickness={0.02} color="#2a251f" />
        </mesh>
      </group>
      {/* Coffee Mug (Tomato accent) */}
      <mesh position={[0.7, 0.85, 0]} material={mugMaterial}>
        <cylinderGeometry args={[0.05, 0.05, 0.1]} />
        <Outlines thickness={0.02} color="#2a251f" />
      </mesh>
    </group>
  );
}
