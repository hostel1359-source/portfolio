'use client';

import * as THREE from 'three';

/**
 * Tiny helpers for drawing crisp text into CanvasTextures, so labels live inside
 * the WebGL canvas (one draw call, depth-tested, zero DOM layout per frame)
 * instead of CSS3D <Html> overlays that the browser re-composites every frame.
 */

export function cssFont(varName: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v ? `${v}, ${fallback}` : fallback;
}

export function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(' ');
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        out.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    out.push(line);
  }
  return out;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Create a CanvasTexture, draw into it now and again once web fonts finish
 * loading (so the real typefaces appear instead of the fallback).
 */
export function makeTextTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const paint = () => {
    ctx.clearRect(0, 0, width, height);
    draw(ctx, width, height);
  };
  paint();
  const tex = new THREE.CanvasTexture(canvas);
  const fontsPending = Boolean(document.fonts) && document.fonts.status !== 'loaded';
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  // Only repaint if the web fonts were still loading (avoids doubling the work at start-up)
  if (fontsPending) {
    document.fonts.ready.then(() => {
      paint();
      tex.needsUpdate = true;
    });
  }
  return tex;
}
