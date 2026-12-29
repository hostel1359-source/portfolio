'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { metreUV } from '../build';
import { damp, pbr, smooth } from '../materials';
import { BOOK, PALETTE } from '../layout';
import { rt } from '../store';
import type { Textures } from '../textures';

const W = 3.15;
const H = 4.2;
const LEAVES = 5;

/** A standing book on a plinth. It is shut when you first see it and turns open as you walk up. */
export default function Book({ tex }: { tex: Textures }) {
  const root = useRef<THREE.Group>(null);
  const turning = useRef<(THREE.Group | null)[]>([]);
  const right = useRef<THREE.Group>(null);
  const open = useRef(0);

  const g = useMemo(() => {
    const leaf = new THREE.PlaneGeometry(W - 0.14, H - 0.2, 14, 1).translate((W - 0.14) / 2, 0, 0);
    // a slight belly, so the pages read as paper instead of card
    const pos = leaf.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / W) * Math.PI) * 0.07);
    leaf.computeVertexNormals();
    return {
      leaf,
      board: metreUV(new THREE.BoxGeometry(W, H, 0.09).translate(W / 2, 0, 0).toNonIndexed()),
      face: new THREE.PlaneGeometry(W, H),
      block: new THREE.BoxGeometry(W - 0.14, H - 0.2, 0.2).translate((W - 0.14) / 2, 0, 0.14),
    };
  }, []);

  const m = useMemo(() => {
    const pageL = tex.pageL;
    pageL.wrapS = THREE.RepeatWrapping;
    pageL.repeat.x = -1; // seen from behind the leaf
    return {
      board: pbr('linen', { color: '#4a4f57' }),
      paper: pbr(null, { color: PALETTE.paper, rough: 0.9, extra: { side: THREE.DoubleSide } }),
      cover: pbr(null, { rough: 0.6, extra: { map: tex.cover, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 } }),
      left: pbr(null, { rough: 0.88, extra: { map: pageL, side: THREE.BackSide } }),
      right: pbr(null, { rough: 0.88, extra: { map: tex.pageR } }),
    };
  }, [tex]);

  useFrame((_, dt) => {
    if (!root.current) return;
    const near = rt.p > 0.03 && rt.p < 0.25;
    root.current.visible = near;
    if (!near) return;
    open.current = damp(open.current, smooth(0.098, 0.142, rt.p), 9, dt);
    const o = open.current;
    turning.current.forEach((t, k) => {
      if (!t) return;
      const start = 0.03 * (LEAVES - k);
      const end = Math.PI - 0.05 - k * 0.045;
      t.rotation.y = -THREE.MathUtils.lerp(start, end, smooth(k * 0.1, 0.6 + k * 0.1, o));
    });
    if (right.current) right.current.rotation.y = -0.16 * o;
    root.current.position.x = BOOK.x - (W / 2) * (1 - o);
  });

  return (
    <group ref={root} position={[BOOK.x, 0.5 + H / 2, BOOK.z]} rotation={[0, -0.1, 0]}>
      <group ref={right}>
        <mesh geometry={g.board} material={m.board} castShadow />
        <mesh geometry={g.block} material={m.paper} castShadow />
        <mesh geometry={g.leaf} material={m.right} position={[0, 0, 0.245]} receiveShadow />
      </group>
      {Array.from({ length: LEAVES }, (_, k) => (
        <group
          key={k}
          ref={(r) => {
            turning.current[k] = r;
          }}
          position={[0, 0, 0.26]}
        >
          {k === 0 ? (
            <>
              <mesh geometry={g.board} material={m.board} castShadow />
              <mesh geometry={g.face} material={m.cover} position={[W / 2, 0, 0.047]} />
            </>
          ) : (
            <>
              <mesh geometry={g.leaf} material={m.paper} castShadow />
              {k === LEAVES - 1 && <mesh geometry={g.leaf} material={m.left} position={[0, 0, -0.012]} receiveShadow />}
            </>
          )}
        </group>
      ))}
    </group>
  );
}
