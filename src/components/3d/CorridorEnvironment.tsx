'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Outlines } from '@react-three/drei';
import { CORRIDOR_CENTER_Z, CORRIDOR_END_Z, CORRIDOR_LENGTH, CORRIDOR_START_Z, DOOR_LAYOUT } from '@/lib/corridor-layout';

/** Doorway cut-outs in the side walls so each project room is visible from the corridor. */
export const DOORWAY_HALF_W = 0.75;
export const DOORWAY_H = 2.86;
const WALL_TILE_U = 3.5; // world units per texture repeat along the wall
const WALL_TILE_V = 2.5;

type Rect = { z0: number; z1: number; y0: number; y1: number }; // z0 > z1 (corridor runs toward -z)

/** Split a wall strip [yBottom, yTop] into rectangles around the doorway openings. */
function wallRects(openings: number[], yBottom: number, yTop: number, cutTop: number): Rect[] {
  const rects: Rect[] = [];
  const sorted = [...openings].sort((a, b) => b - a);
  let cursor = CORRIDOR_START_Z;
  for (const z of sorted) {
    const a = z + DOORWAY_HALF_W;
    const b = z - DOORWAY_HALF_W;
    if (cursor > a) rects.push({ z0: cursor, z1: a, y0: yBottom, y1: yTop });
    if (cutTop < yTop) rects.push({ z0: a, z1: b, y0: Math.max(yBottom, cutTop), y1: yTop });
    cursor = b;
  }
  if (cursor > CORRIDOR_END_Z) rects.push({ z0: cursor, z1: CORRIDOR_END_Z, y0: yBottom, y1: yTop });
  return rects;
}

/**
 * Build one merged wall geometry (1 draw call) in the wall's local frame.
 * Left wall is rotated +90deg (local x = -world z); right wall -90deg (local x = +world z).
 * UVs are world-space so the graph paper tiles seamlessly across the cut pieces.
 */
function buildWall(rects: Rect[], side: 'left' | 'right', worldUV: boolean): THREE.BufferGeometry {
  const sign = side === 'left' ? -1 : 1;
  const parts = rects.map((r) => {
    const w = r.z0 - r.z1;
    const h = r.y1 - r.y0;
    const g = new THREE.PlaneGeometry(w, h);
    const cz = (r.z0 + r.z1) / 2;
    g.translate(sign * cz, (r.y0 + r.y1) / 2, 0);
    if (worldUV) {
      const pos = g.attributes.position;
      const uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, pos.getX(i) / WALL_TILE_U, pos.getY(i) / WALL_TILE_V);
      }
      uv.needsUpdate = true;
    }
    return g;
  });
  const merged = mergeGeometries(parts, false) ?? new THREE.PlaneGeometry(1, 1);
  parts.forEach((p) => p.dispose());
  return merged;
}

function createGraphTexture(bg: string, line: string, repeatX: number, repeatY: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;

  const step = size / 4;
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const p = i * step;
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function CorridorEnvironment() {
  const corridorLength = CORRIDOR_LENGTH;
  const corridorWidth = 8;
  const wallHeight = 5;

  const { floorMat, wallMat, ceilMat, trimMat, cobaltTrimMat } = useMemo(() => {
    const wallTex = createGraphTexture('#efe7d6', '#e0ddd4', 1, 1);
    const floorTex = createGraphTexture('#ebe9e0', '#d6d3c7', 3, Math.round(corridorLength / 3.5));
    const ceilTex = createGraphTexture('#fcfbf7', '#ebe8df', 3, Math.round(corridorLength / 3.5));

    return {
      floorMat: new THREE.MeshStandardMaterial({
        color: '#ebe9e0',
        map: floorTex ?? undefined,
        roughness: 0.92,
      }),
      wallMat: new THREE.MeshStandardMaterial({
        color: '#efe7d6',
        map: wallTex ?? undefined,
        roughness: 0.85,
      }),
      ceilMat: new THREE.MeshStandardMaterial({
        color: '#fcfbf7',
        map: ceilTex ?? undefined,
        roughness: 0.95,
      }),
      trimMat: new THREE.MeshBasicMaterial({ color: '#2a251f' }),
      cobaltTrimMat: new THREE.MeshBasicMaterial({ color: '#2a251f' }),
    };
  }, [corridorLength]);

  const walls = useMemo(() => {
    const leftZ = DOOR_LAYOUT.filter((d) => d.side === 'left').map((d) => d.z);
    const rightZ = DOOR_LAYOUT.filter((d) => d.side === 'right').map((d) => d.z);
    return {
      left: buildWall(wallRects(leftZ, 0, wallHeight, DOORWAY_H), 'left', true),
      right: buildWall(wallRects(rightZ, 0, wallHeight, DOORWAY_H), 'right', true),
      leftBase: buildWall(wallRects(leftZ, 0, 0.16, 0.16), 'left', false),
      rightBase: buildWall(wallRects(rightZ, 0, 0.16, 0.16), 'right', false),
      leftRunner: buildWall(wallRects(leftZ, 0.1725, 0.2075, 0.2075), 'left', false),
      rightRunner: buildWall(wallRects(rightZ, 0.1725, 0.2075, 0.2075), 'right', false),
    };
  }, []);

  return (
    <group>
      {/* Vamsi paper-studio lighting + 3 localized warm bulbs */}
      <ambientLight intensity={0.78} color="#fffdf8" />
      <hemisphereLight args={['#fcfbf7', '#dcd9ce', 0.55]} />
      <directionalLight position={[0, 4, 2]} intensity={0.4} color="#ffffff" />
      <pointLight position={[0, 3.2, -5]} intensity={0.5} distance={28} color="#fff9ee" />
      <pointLight position={[0, 3.2, -55]} intensity={0.55} distance={34} color="#fff9ee" />
      <pointLight position={[0, 3.2, -135]} intensity={0.5} distance={32} color="#fff9ee" />

      {/* Vintage paper fog */}
      <fog attach="fog" args={['#efe7d6', 12, 54]} />

      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, CORRIDOR_CENTER_Z]} material={floorMat}>
        <planeGeometry args={[corridorWidth, corridorLength]} />
        <Outlines thickness={0.02} color="#2a251f" />
      </mesh>

      {/* Side walls with real doorway cut-outs (one merged draw call each) */}
      <mesh geometry={walls.left} rotation={[0, Math.PI / 2, 0]} position={[-corridorWidth / 2, 0, 0]} material={wallMat} />
      <mesh geometry={walls.right} rotation={[0, -Math.PI / 2, 0]} position={[corridorWidth / 2, 0, 0]} material={wallMat} />

      {/* Ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, wallHeight, CORRIDOR_CENTER_Z]} material={ceilMat}>
        <planeGeometry args={[corridorWidth, corridorLength]} />
        <Outlines thickness={0.02} color="#2a251f" />
      </mesh>

      {/* Ink baseboard + runner line, interrupted at each doorway threshold */}
      <mesh geometry={walls.leftBase} rotation={[0, Math.PI / 2, 0]} position={[-corridorWidth / 2 + 0.015, 0, 0]} material={trimMat} />
      <mesh geometry={walls.rightBase} rotation={[0, -Math.PI / 2, 0]} position={[corridorWidth / 2 - 0.015, 0, 0]} material={trimMat} />
      <mesh geometry={walls.leftRunner} rotation={[0, Math.PI / 2, 0]} position={[-corridorWidth / 2 + 0.016, 0, 0]} material={cobaltTrimMat} />
      <mesh geometry={walls.rightRunner} rotation={[0, -Math.PI / 2, 0]} position={[corridorWidth / 2 - 0.016, 0, 0]} material={cobaltTrimMat} />
    </group>
  );
}
