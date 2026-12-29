'use client';

import { useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { SKILLS, SKILL_ROWS } from '@/data/skills';
import { block, metreUV } from '../build';
import { pbr, spring } from '../materials';
import type { Kind } from '../surface';
import { SKILLS_Z } from '../layout';
import { SKILL_CELLS, type Textures } from '../textures';
import { rt } from '../store';

const BW = 4.15;
const RISE = 1.85;
const TREAD = 2.4;
const o = new THREE.Object3D();

/** Monoliths that rise out of the water, one language each, every one cut from a different material. */
export default function Skills({ tex }: { tex: Textures }) {
  const hovered = useRef(-1);

  const blocks = useMemo(
    () =>
      SKILL_ROWS.flatMap((items, row) =>
        items.map((s, i) => ({
          cell: SKILLS.indexOf(s),
          skill: s,
          x: (i - (items.length - 1) / 2) * (BW + 0.06),
          z: SKILLS_Z - 0.9 - row * TREAD,
          top: (row + 1) * RISE,
          at: 0.692 + row * 0.014 + i * 0.0045,
          y: -9,
          v: 0,
        }))
      ),
    []
  );

  const { boxes, labels } = useMemo(() => {
    const geo = metreUV(block(BW, 8, TREAD, 0.03));
    const boxes = new THREE.Group();
    blocks.forEach((b, i) => {
      const [kind, color] = b.skill.finish.split('#');
      const plain = kind === 'steel';
      const m = new THREE.Mesh(geo, pbr(plain ? null : (kind as Kind), { color: color ? `#${color}` : '#ffffff', wash: true, ...(plain ? { metal: 0.85, rough: 0.38 } : {}) }));
      m.castShadow = m.receiveShadow = true;
      m.userData.i = i;
      boxes.add(m);
    });

    const g = new THREE.PlaneGeometry(BW - 0.16, ((BW - 0.16) * SKILL_CELLS.h) / SKILL_CELLS.w);
    const cells = new Float32Array(blocks.length * 2);
    blocks.forEach((b, i) => {
      cells[i * 2] = (b.cell % SKILL_CELLS.cols) / SKILL_CELLS.cols;
      cells[i * 2 + 1] = 1 - (Math.floor(b.cell / SKILL_CELLS.cols) + 1) / SKILL_CELLS.rows;
    });
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
    const mat = new THREE.MeshBasicMaterial({ map: tex.skills, transparent: true, depthWrite: false });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aCell;')
        .replace(
          '#include <uv_vertex>',
          `vMapUv = aCell + uv / vec2(${SKILL_CELLS.cols}.0, ${SKILL_CELLS.rows}.0);`
        );
    };
    const labels = new THREE.InstancedMesh(g, mat, blocks.length);
    labels.frustumCulled = false;
    return { boxes, labels };
  }, [blocks, tex]);

  // slimmer blocks in portrait, so the widest step still fits the screen
  const aspect = useThree((s) => s.size.width / s.size.height);
  const slim = THREE.MathUtils.clamp(0.47 + aspect * 0.55, 0.72, 1);
  const lastSlim = useRef(slim);

  const settled = useRef(false);
  useFrame((_, dt) => {
    const near = rt.p > 0.64 && rt.p < 0.92;
    boxes.visible = labels.visible = near;
    if (!near) return;
    let moving = lastSlim.current !== slim;
    lastSlim.current = slim;
    blocks.forEach((b, i) => {
      const to = rt.p > b.at ? b.top + (hovered.current === i ? 0.14 : 0) : -4.6;
      [b.y, b.v] = spring(b.y, b.v, to, 9, 6, dt);
      if (Math.abs(b.v) > 0.001 || Math.abs(b.y - to) > 0.001) moving = true;
      boxes.children[i].position.set(b.x * slim, b.y - 8, b.z);
      boxes.children[i].scale.set(slim, 1, 1);
      o.scale.setScalar(slim);
      o.position.set(b.x * slim, b.y - RISE / 2, b.z + TREAD / 2 + 0.012);
      o.updateMatrix();
      labels.setMatrixAt(i, o.matrix);
    });
    if (moving || !settled.current) {
      labels.instanceMatrix.needsUpdate = true;
    }
    settled.current = !moving;
  });

  return (
    <group>
      <primitive
        object={boxes}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          hovered.current = e.object.userData.i ?? -1;
        }}
        onPointerOut={() => {
          hovered.current = -1;
        }}
      />
      <primitive object={labels} />
    </group>
  );
}
