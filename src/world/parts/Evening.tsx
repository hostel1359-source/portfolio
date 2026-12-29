'use client';

import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { PROJECTS } from '@/data/projects';
import { damp, glowMaterial, smooth } from '../materials';
import { TOWER_Z } from '../layout';
import { getUI, rt, setUI } from '../store';
import type { Textures } from '../textures';
import { WINDOW } from './Architecture';

/** Nine repositories, nine lit windows. Click one to open it. */
export function TowerWindows({ tex }: { tex: Textures }) {
  const hovered = useRef(-1);
  const panes = useMemo(
    () =>
      PROJECTS.slice(0, 9).map((p, i) => {
        const geo = new THREE.PlaneGeometry(WINDOW.w, WINDOW.h).translate(0, WINDOW.h / 2, 0);
        const pos = geo.attributes.position;
        const uv = geo.attributes.uv;
        const col = i % 3;
        const row = Math.floor(i / 3);
        for (let k = 0; k < pos.count; k++) {
          const u = (pos.getX(k) + WINDOW.w / 2) / WINDOW.w;
          const v = pos.getY(k) / WINDOW.h;
          uv.setXY(k, (col + 0.02 + u * 0.96) / 3, 1 - (row + 1 - (0.02 + v * 0.96)) / 3);
        }
        const mat = new THREE.MeshBasicMaterial({ map: tex.windows, color: '#000' });
        return { id: p.id, geo, mat, lit: 0, pos: [WINDOW.xs[col], WINDOW.ys[row], TOWER_Z + 1.34] as const, at: 0.822 + ((i * 5) % 9) * 0.0042 };
      }),
    [tex]
  );

  useFrame((_, dt) => {
    panes.forEach((w, i) => {
      const on = rt.p > w.at ? 1 : 0;
      w.lit = damp(w.lit, on * (hovered.current === i ? 1.25 : 0.98), 7, dt);
      w.mat.color.setRGB(0.03 + w.lit * 1.5, 0.035 + w.lit * 1.42, 0.05 + w.lit * 1.3);
    });
  });

  const usable = () => getUI().phase === 'path' && rt.p > 0.83 && rt.p < 0.925;

  return (
    <group>
      {panes.map((w, i) => (
        <mesh
          key={w.id}
          geometry={w.geo}
          material={w.mat}
          position={w.pos}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            if (e.delta > 8 || !usable()) return;
            e.stopPropagation();
            setUI({ archive: w.id });
          }}
          onPointerOver={() => {
            if (!usable()) return;
            hovered.current = i;
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            hovered.current = -1;
            document.body.style.cursor = '';
          }}
        />
      ))}
    </group>
  );
}

const LANTERNS = 26;

/** Candle lanterns drifting around the pier after dark. */
export function Lanterns({ tex }: { tex: Textures }) {
  const spots = useMemo(
    () =>
      Array.from({ length: LANTERNS }, (_, i) => {
        const side = i % 2 ? 1 : -1;
        const a = Math.abs(Math.sin(i * 127.1) * 43758.5) % 1;
        const b = Math.abs(Math.sin(i * 311.7) * 24634.6) % 1;
        // the near right is kept dark for the contact details
        const far = side > 0;
        return { x: side * (3.6 + a * a * 22), z: far ? -218 - b * 40 : -166 - b * 66, ph: a * 6.28, s: 0.75 + b * 0.5 };
      }),
    []
  );
  const { body, glow, glowMat, bodyMat } = useMemo(() => {
    const bodyMat = new THREE.MeshBasicMaterial({ color: '#ffb45e' });
    const body = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.115, 0.13, 0.26, 20), bodyMat, LANTERNS);
    body.frustumCulled = false;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LANTERNS * 3), 3));
    const glowMat = new THREE.PointsMaterial({
      map: tex.halo, color: '#ff9a48', size: 2.1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false,
    });
    const glow = new THREE.Points(g, glowMat);
    glow.frustumCulled = false;
    glow.layers.set(1); // glare belongs to the lens: only the candle itself is mirrored in the water
    return { body, glow, glowMat, bodyMat };
  }, [tex]);
  const o = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    const on = smooth(0.8, 0.93, rt.p);
    // strip lights and bollards burn faintly by day, fully at night
    glowMaterial.color.setRGB(1, 0.62, 0.32).multiplyScalar(0.7 + smooth(0.62, 0.86, rt.p) * 5.5 + (1 - smooth(0, 0.1, rt.p)) * 2.6);
    body.visible = glow.visible = on > 0.01;
    if (!body.visible) return;
    const arr = glow.geometry.attributes.position as THREE.BufferAttribute;
    spots.forEach((q, i) => {
      const y = -0.02 + Math.sin(rt.time * 0.9 + q.ph) * 0.05;
      const x = q.x + Math.sin(rt.time * 0.13 + q.ph) * 0.7;
      o.position.set(x, y, q.z);
      o.rotation.set(Math.sin(rt.time * 0.7 + q.ph) * 0.06, q.ph, 0);
      o.scale.setScalar(q.s);
      o.updateMatrix();
      body.setMatrixAt(i, o.matrix);
      arr.setXYZ(i, x, y + 0.1, q.z);
    });
    body.instanceMatrix.needsUpdate = true;
    arr.needsUpdate = true;
    glowMat.opacity = on * 0.4;
    bodyMat.color.setRGB(1, 0.44, 0.13).multiplyScalar(0.2 + on * 4.2 * (0.9 + Math.sin(rt.time * 7) * 0.04));
  });

  return (
    <>
      <primitive object={body} />
      <primitive object={glow} />
    </>
  );
}
