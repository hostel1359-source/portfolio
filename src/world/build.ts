import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Outline of a wall W x H standing on y=0, optionally with an arched doorway cut up from the ground. */
export function wallShape(w: number, h: number, door?: { x: number; w: number; h: number; round?: boolean }) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  if (door) {
    const l = door.x - door.w / 2;
    const r = door.x + door.w / 2;
    const rad = door.w / 2;
    s.lineTo(l, 0);
    if (door.round === false) {
      s.lineTo(l, door.h);
      s.lineTo(r, door.h);
    } else {
      s.lineTo(l, door.h - rad);
      s.absarc(door.x, door.h - rad, rad, Math.PI, 0, true);
    }
    s.lineTo(r, 0);
  }
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  s.closePath();
  return s;
}

export function circleHole(x: number, y: number, r: number) {
  const p = new THREE.Path();
  p.absarc(x, y, r, 0, Math.PI * 2, true);
  return p;
}
export function rectHole(x: number, y: number, w: number, h: number) {
  const p = new THREE.Path();
  p.moveTo(x - w / 2, y - h / 2);
  p.lineTo(x - w / 2, y + h / 2);
  p.lineTo(x + w / 2, y + h / 2);
  p.lineTo(x + w / 2, y - h / 2);
  p.closePath();
  return p;
}

/** Extrude a shape, centred on its thickness, with smooth curves and crisp corners. */
export function slab(shape: THREE.Shape, depth: number, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: 28,
  });
  g.translate(0, 0, -depth / 2 + bevel);
  const smoothG = toCreasedNormals(g, 0.3);
  g.dispose();
  return smoothG;
}

/** Collects static pieces and bakes them into a single vertex-coloured mesh (one draw call). */
export class Builder {
  private parts: THREE.BufferGeometry[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];

  within(x: number, y: number, z: number, rotY: number, fn: () => void) {
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn();
    this.stack.pop();
  }

  add(geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, rotY = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.morphAttributes = {};
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
    g.applyMatrix4(this.stack[this.stack.length - 1].clone().multiply(m));
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.parts.push(g);
    geo.dispose();
    return this;
  }

  /** Box whose base sits at y. */
  box(color: string, x: number, y: number, z: number, w: number, h: number, d: number, rotY = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, x, y, z, rotY);
  }
  cyl(color: string, x: number, y: number, z: number, r: number, h: number, seg = 40) {
    return this.add(new THREE.CylinderGeometry(r, r, h, seg).translate(0, h / 2, 0), color, x, y, z);
  }
  ball(color: string, x: number, y: number, z: number, r: number, sy = 1) {
    return this.add(new THREE.SphereGeometry(r, 28, 20).scale(1, sy, 1), color, x, y, z);
  }

  build() {
    const g = mergeGeometries(this.parts, false)!;
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    g.computeBoundingSphere();
    return g;
  }
}
