'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Builder } from '../build';
import { flight } from '../flight';
import { PALETTE, pullAt } from '../layout';
import { clamp01, damp, smooth } from '../materials';
import { getUI, rt } from '../store';

const { bone, coral, marigold, cobalt, ink } = PALETTE;
const DASHES = 16;
const GAP = 0.62;

function buildPlane() {
  const b = new Builder();
  const along = (r0: number, r1: number, len: number) => new THREE.CylinderGeometry(r0, r1, len, 20).rotateX(-Math.PI / 2);
  // nose points down -z, the way the walk goes
  b.add(along(0.15, 0.17, 0.62), bone, 0, 0, -0.2);
  b.add(along(0.17, 0.05, 0.86).rotateX(Math.PI).scale(1, 1, -1), bone, 0, 0, 0.54);
  b.add(new THREE.SphereGeometry(0.15, 20, 14).scale(1, 1, 0.8), coral, 0, 0, -0.51);
  b.add(new THREE.SphereGeometry(0.115, 18, 12).scale(0.9, 0.95, 1.7), cobalt, 0, 0.13, -0.12);
  const wing = new THREE.Shape();
  wing.moveTo(-0.95, 0.04);
  wing.absarc(-0.9, -0.08, 0.13, Math.PI * 0.7, Math.PI * 1.5, false);
  wing.lineTo(0, -0.24);
  wing.lineTo(0.9, -0.21);
  wing.absarc(0.9, -0.08, 0.13, Math.PI * 1.5, Math.PI * 2.3, false);
  wing.lineTo(0, 0.17);
  wing.closePath();
  const flat = (s: THREE.Shape, d: number) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2);
  b.add(flat(wing, 0.05), coral, 0, -0.05, -0.14);
  b.add(flat(wing, 0.04).scale(0.4, 1, 0.55), coral, 0, 0.02, 0.86);
  const fin = new THREE.Shape();
  fin.moveTo(-0.14, 0);
  fin.lineTo(0.16, 0);
  fin.lineTo(0.17, 0.32);
  fin.lineTo(0.05, 0.32);
  fin.closePath();
  b.add(new THREE.ExtrudeGeometry(fin, { depth: 0.045, bevelEnabled: false }).translate(0, 0, -0.022).rotateY(-Math.PI / 2), marigold, 0, 0.03, 0.8);
  return b.build();
}

/** A little plane flies the whole walk just ahead of you, easing after your scroll and leaving dashes behind. */
export default function Plane() {
  const root = useRef<THREE.Group>(null);
  const prop = useRef<THREE.Mesh>(null);

  const { body, skin, blade, bladeMat, dashes, dashMat } = useMemo(() => {
    const dashMat = new THREE.MeshBasicMaterial({ color: '#fffaf0' });
    const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.02, 0.3), dashMat, DASHES);
    dashes.frustumCulled = false;
    return {
      body: buildPlane(),
      skin: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      blade: new THREE.BoxGeometry(0.62, 0.055, 0.02),
      bladeMat: new THREE.MeshLambertMaterial({ color: ink }),
      dashes,
      dashMat,
    };
  }, []);

  const st = useRef({ s: 0, v: 0, dir: 1, roll: 0, trail: 0, enter: 0, begun: false });
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), o: new THREE.Object3D() }), []);

  useFrame((_, delta) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const q = st.current;
    const on = getUI().started;
    g.visible = dashes.visible = on;
    if (!on) return;

    const end = smooth(0.95, 1, rt.p);
    const cam = flight.camera(rt.p, rt.narrow);
    const lead = THREE.MathUtils.lerp(8.2, flight.endLead, end);
    if (!q.begun) {
      q.begun = true;
      q.s = rt.reduced ? cam + lead : cam - 7; // comes in over your shoulder
    }
    const was = q.s;
    q.enter = rt.reduced ? 1 : Math.min(1, q.enter + dt / 1.8);
    // follow slowly, but never let the camera run into it or lose sight of it
    q.s = damp(q.s, cam + lead, rt.reduced ? 60 : 1.9, dt);
    if (q.enter >= 1) q.s = THREE.MathUtils.clamp(q.s, cam + 4.6, cam + lead + 6);
    const speed = dt > 0 ? (q.s - was) / dt : 0;
    q.v = damp(q.v, speed, 6, dt);
    q.dir = damp(q.dir, q.v < -0.7 ? -1 : q.v > -0.15 ? 1 : Math.sign(q.dir) || 1, 4, dt);

    flight.at(q.s, tmp.a);
    flight.at(q.s + 0.9, tmp.b);
    const dx = tmp.b.x - tmp.a.x;
    const dy = tmp.b.y - tmp.a.y;
    const dz = tmp.b.z - tmp.a.z;
    const yaw = Math.atan2(-dx, -dz);
    flight.at(q.s + 2.6, tmp.o.position);
    const next = Math.atan2(-(tmp.o.position.x - tmp.b.x), -(tmp.o.position.z - tmp.b.z));

    const t = rt.time;
    const sway = Math.sin(t * 0.5);
    g.position.copy(tmp.a);
    // on a phone the camera hangs further back, so fly higher and nearer the middle
    g.position.x *= 1 - rt.narrow * 0.35;
    // (but under the lit windows, not across them)
    const lift = THREE.MathUtils.lerp(Math.min(2.4, pullAt(rt.p) * 0.3), -0.7, smooth(0.82, 0.86, rt.p));
    g.position.y += lift * rt.narrow * (1 - end);
    g.position.x += sway * (0.12 + end * 1.5);
    g.position.y += Math.sin(t * 1.3) * 0.07 + (1 - q.enter) * (1 - q.enter) * 1.7;
    const turning = THREE.MathUtils.clamp((next - yaw) * (0.5 + Math.min(Math.abs(q.v), 12) * 0.16), -0.75, 0.75);
    q.roll = damp(q.roll, turning + Math.cos(t * 0.5) * -(0.07 + end * 0.22), 5, dt);
    const back = (1 - q.dir) / 2;
    g.rotation.set(
      Math.atan2(dy, Math.hypot(dx, dz)) * q.dir * 0.8 + Math.cos(t * 1.3) * 0.03,
      yaw + back * Math.PI,
      q.roll + Math.sin(back * Math.PI) * 0.8,
      'YXZ'
    );
    g.scale.setScalar(1 + rt.narrow * 0.25 + end * 0.7);
    if (prop.current) prop.current.rotation.z = t * 26;

    // dashes hang where they were dropped, longest when you scroll fastest
    const forward = clamp01(q.dir);
    q.trail = damp(q.trail, rt.reduced ? 0 : clamp01(Math.abs(q.v) / 5), q.trail < Math.abs(q.v) / 5 ? 5 : 1.1, dt);
    const first = Math.floor((q.s - 1.1) / GAP) * GAP;
    for (let i = 0; i < DASHES; i++) {
      const s = first - i * GAP;
      const near = smooth(cam + 1.6, cam + 4, s);
      const k = q.trail * forward * near * clamp01(1 - (q.s - 1.1 - s) / (DASHES * GAP)) * smooth(1, 1.7, q.s - s);
      flight.at(s, tmp.o.position);
      flight.at(s + 0.4, tmp.b);
      tmp.o.lookAt(tmp.b);
      tmp.o.scale.setScalar(Math.max(k, 0.0001));
      tmp.o.updateMatrix();
      dashes.setMatrixAt(i, tmp.o.matrix);
    }
    dashes.instanceMatrix.needsUpdate = true;
    dashMat.color.setRGB(1, 0.96, 0.88).multiplyScalar(1 - rt.night * 0.25);
  });

  return (
    <>
      <group ref={root} visible={false}>
        <mesh geometry={body} material={skin} castShadow />
        <mesh ref={prop} geometry={blade} material={bladeMat} position={[0, 0, -0.66]} />
      </group>
      <primitive object={dashes} />
    </>
  );
}
