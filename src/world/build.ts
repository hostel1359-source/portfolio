import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Mat } from './materials';

/** Outline of a wall W x H standing on y=0, optionally with a doorway cut up from the ground. */
export function wallShape(w: number, h: number, door?: { x: number; w: number; h: number; round?: boolean }) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  if (door) {
    const l = door.x - door.w / 2;
    const r = door.x + door.w / 2;
    const rad = door.w / 2;
    s.lineTo(l, 0);
    if (!door.round) {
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

/** Extrude a shape, centred on its thickness. A hair of bevel lets real edges catch the light. */
export function slab(shape: THREE.Shape, depth: number, bevel = 0.018, curve = 40) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments: curve,
  });
  g.translate(0, 0, -depth / 2 + bevel);
  const smoothG = toCreasedNormals(g, 0.35);
  g.dispose();
  return smoothG;
}

/** A box standing on y=0 with slightly eased edges. */
export function block(w: number, h: number, d: number, bevel = 0.016) {
  const b = Math.min(bevel, w * 0.2, h * 0.2, d * 0.2);
  return slab(wallShape(w, h), d, b, 1);
}

/** UVs in metres, laid flat on whichever side each triangle faces. */
export function metreUV(g: THREE.BufferGeometry, round = false) {
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    let turn0 = 0;
    [a, b, c].forEach((v, k) => {
      let u: number;
      let w: number;
      if (round && ay < 0.7) {
        const r = Math.hypot(v.x, v.z);
        let t = Math.atan2(v.x, v.z);
        if (k === 0) turn0 = t;
        else if (t - turn0 > Math.PI) t -= Math.PI * 2;
        else if (turn0 - t > Math.PI) t += Math.PI * 2;
        u = t * r;
        w = v.y;
      } else if (ay > ax && ay > az) {
        u = v.x;
        w = v.z;
      } else if (ax > az) {
        u = v.z;
        w = v.y;
      } else {
        u = v.x;
        w = v.y;
      }
      uv[(i + k) * 2] = u;
      uv[(i + k) * 2 + 1] = w;
    });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

export interface Chunk {
  mat: Mat;
  geo: THREE.BufferGeometry;
}

/** Collects static pieces and bakes them into one mesh per material. Colours are 'concrete' or 'concrete#rrggbb'. */
export class Builder {
  private parts = new Map<Mat, THREE.BufferGeometry[]>();
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];

  within(x: number, y: number, z: number, rotY: number, fn: () => void) {
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn();
    this.stack.pop();
  }

  add(geo: THREE.BufferGeometry, finish: string, x = 0, y = 0, z = 0, rotY = 0, round = false) {
    const [mat, tint] = finish.split('#') as [Mat, string | undefined];
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.morphAttributes = {};
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
    const world = this.stack[this.stack.length - 1].clone().multiply(m);
    if (mat === 'floor') metreUV(g.applyMatrix4(world)); // paving lines up across the whole walk
    else metreUV(g, round).applyMatrix4(world);
    const c = new THREE.Color(tint ? `#${tint}` : '#ffffff');
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat)!.push(g);
    geo.dispose();
    return this;
  }

  /** Box whose base sits at y. */
  box(finish: string, x: number, y: number, z: number, w: number, h: number, d: number, rotY = 0) {
    return this.add(block(w, h, d), finish, x, y, z, rotY);
  }
  cyl(finish: string, x: number, y: number, z: number, r: number, h: number, seg = 48, top = r) {
    const e = Math.min(0.014, r * 0.15);
    const g = new THREE.LatheGeometry(
      [new THREE.Vector2(0, 0), new THREE.Vector2(r, 0), new THREE.Vector2(top, h - e), new THREE.Vector2(top - e, h), new THREE.Vector2(0, h)],
      seg
    );
    return this.add(toCreasedNormals(g, 0.5), finish, x, y, z, 0, true);
  }

  build(): Chunk[] {
    const out: Chunk[] = [];
    this.parts.forEach((list, mat) => {
      const geo = mergeGeometries(list, false)!;
      list.forEach((p) => p.dispose());
      geo.computeBoundingSphere();
      out.push({ mat, geo });
    });
    this.parts.clear();
    return out;
  }
}
