'use client';

import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { plasterInstanced } from '../materials';
import { PALETTE } from '../layout';
import { rt } from '../store';

const o = new THREE.Object3D();

/** Folded paper boats and a flock of birds: small movement so the place never looks frozen. */
export default function Life() {
  const boats = useMemo(() => {
    const v = [
      // hull sides
      [-1, 0.42, 0], [-0.55, 0, 0.16], [0.55, 0, 0.16], [-1, 0.42, 0], [0.55, 0, 0.16], [1, 0.42, 0], [-1, 0.42, 0], [1, 0.42, 0], [0, 0.3, 0.42],
      [1, 0.42, 0], [0.55, 0, -0.16], [-0.55, 0, -0.16], [1, 0.42, 0], [-0.55, 0, -0.16], [-1, 0.42, 0], [1, 0.42, 0], [-1, 0.42, 0], [0, 0.3, -0.42],
      // sail
      [-0.42, 0.3, 0.05], [0.42, 0.3, 0.05], [0, 1.05, 0], [0.42, 0.3, -0.05], [-0.42, 0.3, -0.05], [0, 1.05, 0],
    ].flat();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    g.computeVertexNormals();
    const spots = [
      [-9, 9, 1.1], [8, 11, 0.8], [-10, -19, 1.2], [14, -20, 0.9], [-9, -48, 1.1], [10, -66, 0.9], [-12, -84, 1], [9.5, -101, 1.1], [-13, -136, 1.2], [14, -138, 0.9], [-7, -170, 1], [9, -198, 0.9],
    ];
    const m = new THREE.InstancedMesh(g, plasterInstanced, spots.length);
    const c = new THREE.Color();
    spots.forEach((_, i) => m.setColorAt(i, c.set([PALETTE.bone, PALETTE.coral, PALETTE.bone, PALETTE.marigold][i % 4])));
    m.frustumCulled = false;
    return { m, spots };
  }, []);

  const birds = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([0, 0, -0.22, 0, 0, 0.2, -1, 0, 0.12, 0, 0, -0.22, 1, 0, 0.12, 0, 0, 0.2]), 3)
    );
    const n = 15;
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const r = (k: number) => Math.abs(Math.sin((i + 1) * k) * 43758.5) % 1;
      seed.set([r(12.9) * 16 - 8, r(78.2) * 5, r(37.7) * 12, r(91.3) * 6.28], i * 4);
    }
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
    g.instanceCount = n;
    const uniforms = { uTime: { value: 0 }, uOrigin: { value: new THREE.Vector3() }, uInk: { value: new THREE.Color(PALETTE.ink) } };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      vertexShader: `
        attribute vec4 aSeed; uniform float uTime; uniform vec3 uOrigin;
        void main(){
          vec3 p = position * 0.42;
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
    boats.spots.forEach(([x, z, k], i) => {
      const t = rt.time;
      o.position.set(x + Math.sin(t * 0.11 + i) * 1.4, -0.56 + Math.sin(t * 0.9 + i) * 0.035, z + Math.cos(t * 0.09 + i * 2) * 1);
      o.rotation.set(Math.sin(t * 0.8 + i) * 0.05, i * 1.3 + Math.sin(t * 0.1 + i) * 0.4, Math.sin(t * 0.65 + i * 2) * 0.06);
      o.scale.setScalar(k);
      o.updateMatrix();
      boats.m.setMatrixAt(i, o.matrix);
    });
    boats.m.instanceMatrix.needsUpdate = true;

    birds.m.visible = rt.p < 0.8;
    if (birds.m.visible) {
      const loop = ((rt.time * 1.5) % 90) - 45;
      birds.uniforms.uTime.value = rt.time;
      birds.uniforms.uOrigin.value.set(loop, 11 - Math.abs(loop) * 0.04, s.camera.position.z - 42 - loop * 0.35);
    }
  });

  return (
    <>
      <primitive object={boats.m} />
      <primitive object={birds.m} />
    </>
  );
}
