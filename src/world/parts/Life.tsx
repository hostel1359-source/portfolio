'use client';

import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pbr } from '../materials';
import { rt } from '../store';

const o = new THREE.Object3D();

/** Yachts at anchor in the distance and gulls overhead: small movement so the place never looks frozen. */
export default function Life() {
  const boats = useMemo(() => {
    const spots = [
      [-74, -44, 1.1, 0.5], [92, -96, 1.2, 2.2], [-108, -150, 1.25, 4.1], [70, -262, 1.2, 1.2], [-58, -300, 1.3, 5.4], [30, -400, 1.3, 0.3],
    ];
    // hull: pointed bow, flat stern
    const hull = new THREE.Shape();
    hull.moveTo(0, 6);
    hull.quadraticCurveTo(1.7, 2.5, 1.55, -5);
    hull.lineTo(-1.55, -5);
    hull.quadraticCurveTo(-1.7, 2.5, 0, 6);
    const parts: [THREE.BufferGeometry, string][] = [
      [new THREE.ExtrudeGeometry(hull, { depth: 1.25, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 2, curveSegments: 14 }).rotateX(Math.PI / 2).translate(0, 1.0, 0), '#e8e6e0'],
      [new THREE.BoxGeometry(1.7, 0.55, 3.6).translate(0, 1.35, 0.8), '#cfcac0'],
      [new THREE.CylinderGeometry(0.05, 0.08, 15, 8).translate(0, 8.4, -0.9), '#9a9a98'],
      [new THREE.CylinderGeometry(0.05, 0.05, 5.4, 8).rotateX(Math.PI / 2).translate(0, 2.4, 1.8), '#9a9a98'],
    ];
    const sail = new THREE.PlaneGeometry(1, 1, 8, 12);
    const p = sail.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = p.getY(i) + 0.5;
      const u = (p.getX(i) + 0.5) * (1 - v * 0.96);
      p.setXYZ(i, Math.sin(u * 3.1) * 0.55 * (1 - v), 2.7 + v * 12.6, -0.8 + u * 5.1);
    }
    sail.computeVertexNormals();
    parts.push([sail, '#f1ede2']);
    const geo = mergeGeometries(
      parts.map(([g, c]) => {
        const f = g.index ? g.toNonIndexed() : g;
        const col = new THREE.Color(c);
        const n = f.attributes.position.count;
        f.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [col.r, col.g, col.b][i % 3]), 3));
        return f;
      })
    )!;
    const m = new THREE.InstancedMesh(geo, pbr(null, { vertexColors: true, rough: 0.55, extra: { side: THREE.DoubleSide } }), spots.length);
    m.frustumCulled = false;
    return { m, spots };
  }, []);

  const birds = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([0, 0, -0.22, 0, 0, 0.2, -1, 0, 0.12, 0, 0, -0.22, 1, 0, 0.12, 0, 0, 0.2]), 3)
    );
    const n = 11;
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const r = (k: number) => Math.abs(Math.sin((i + 1) * k) * 43758.5) % 1;
      seed.set([r(12.9) * 16 - 8, r(78.2) * 5, r(37.7) * 12, r(91.3) * 6.28], i * 4);
    }
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
    g.instanceCount = n;
    const uniforms = { uTime: { value: 0 }, uOrigin: { value: new THREE.Vector3() }, uInk: { value: new THREE.Color('#23262b') } };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      vertexShader: `
        attribute vec4 aSeed; uniform float uTime; uniform vec3 uOrigin;
        void main(){
          vec3 p = position * 0.34;
          p.y += abs(position.x) * sin(uTime * (6.5 + sin(aSeed.w)) + aSeed.w * 3.0) * 0.24;
          float c = cos(-0.9), s = sin(-0.9);
          p.xz = mat2(c, -s, s, c) * p.xz;
          p += aSeed.xyz + uOrigin + vec3(0.0, sin(uTime * 0.7 + aSeed.w) * 0.5, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform vec3 uInk; void main(){ gl_FragColor = vec4(uInk, 1.0);
        #include <colorspace_fragment>
      }`,
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    return { m, uniforms };
  }, []);

  useFrame((s) => {
    const t = rt.time;
    boats.spots.forEach(([x, z, k, r], i) => {
      o.position.set(x + Math.sin(t * 0.02 + i) * 5, -0.5 + Math.sin(t * 0.6 + i) * 0.08, z);
      o.rotation.set(Math.sin(t * 0.5 + i) * 0.015, r + Math.sin(t * 0.03 + i) * 0.1, Math.sin(t * 0.43 + i * 2) * 0.035);
      o.scale.setScalar(k);
      o.updateMatrix();
      boats.m.setMatrixAt(i, o.matrix);
    });
    boats.m.instanceMatrix.needsUpdate = true;

    birds.m.visible = rt.p < 0.8;
    if (birds.m.visible) {
      const loop = ((rt.time * 1.5) % 90) - 45;
      birds.uniforms.uTime.value = rt.time;
      birds.uniforms.uOrigin.value.set(loop, 15 - Math.abs(loop) * 0.05, s.camera.position.z - 58 - loop * 0.35);
    }
  });

  return (
    <>
      <primitive object={boats.m} />
      <primitive object={birds.m} />
    </>
  );
}
