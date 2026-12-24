/*
  shapes.js: tools for building solid things out of triangles.

    loft      skin stretched over a row of rings (a body, a beak, a saddle)
    tube      a pipe along a smooth curve
    rod       a straight pipe from one point to another
    box       a box with soft edges. Real things never have perfectly sharp ones
    outline   a flat outline, cut out of something thick
    panel     a flat upright rectangle, for something painted
    stretch   puts a one metre long part exactly between two points
    Merge     collects many small parts of the same material into one, which draws much faster
    canvas    a picture painted by code
    patch     adds our own lines to one of three.js's shaders
*/
import * as THREE from './three.module.min.js';
import { breathe } from './air.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// rings: [[x, y, z, halfHeight, halfWidth, r, g, b], ...]. Each ring stands square to the line through the centres
export function loft(rings, sides = 20, { cap = true } = {}) {
  const n = rings.length,
    pos = [],
    uv = [],
    col = [],
    idx = [];
  const centre = rings.map(r => V(r[0], r[1], r[2])),
    Z = V(0, 0, 1);
  let along = 0;
  for (let i = 0; i < n; i++) {
    const ahead = centre[Math.min(n - 1, i + 1)]
      .clone()
      .sub(centre[Math.max(0, i - 1)])
      .normalize();
    const side = Z.clone().addScaledVector(ahead, -Z.dot(ahead)).normalize(),
      up = side.clone().cross(ahead).normalize();
    if (i) along += centre[i].distanceTo(centre[i - 1]);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const p = centre[i]
        .clone()
        .addScaledVector(up, Math.sin(a) * rings[i][3])
        .addScaledVector(side, Math.cos(a) * rings[i][4]);
      pos.push(p.x, p.y, p.z);
      uv.push(j / sides, along);
      col.push(rings[i][5] ?? 1, rings[i][6] ?? 1, rings[i][7] ?? 1);
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j,
        b = a + sides + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  if (cap)
    for (const [i, flip] of [
      [0, true],
      [n - 1, false],
    ]) {
      // close both ends
      const k = pos.length / 3,
        r = rings[i];
      pos.push(r[0], r[1], r[2]);
      uv.push(0, 0);
      col.push(r[5] ?? 1, r[6] ?? 1, r[7] ?? 1);
      for (let j = 0; j < sides; j++) {
        const a = i * (sides + 1) + j;
        idx.push(...(flip ? [k, a, a + 1] : [k, a + 1, a]));
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal; // the seam: first and last point of a ring share one normal
  for (let i = 0; i < n; i++) {
    const a = i * (sides + 1),
      b = a + sides;
    const v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, v.x, v.y, v.z);
    N.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

// points: [[x, y, z], ...], r: how thick
export function tube(points, r, steps = 24, sides = 10, closed = false) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(p => V(...p)),
    closed,
    'centripetal',
  );
  return new THREE.TubeGeometry(curve, steps, r, sides, closed);
}
export function rod(from, to, r, r2 = r, sides = 12) {
  const A = V(...from),
    B = V(...to),
    g = new THREE.CylinderGeometry(r2, r, A.distanceTo(B), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()));
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}
// How finely round things are built. It is lower while something is built for a phone: there a rope can do with five
// sides instead of eight, and nobody sees the difference
export const fine = { by: 1 };
export const fewer = (n, least = 3) => Math.max(least, Math.round(n * fine.by));

// points: [[distance from the middle, height], ...], spun round the y axis
export const lathe = (points, sides = 32) =>
  new THREE.LatheGeometry(
    points.map(p => new THREE.Vector2(p[0], p[1])),
    fewer(sides, 6),
  );

// from x0 to x1, from y0 to y1, and w wide, half of it on either side of z = 0
export function box(x0, x1, y0, y1, w, r = 0.03) {
  const s = new THREE.Shape(),
    k = Math.min(r, (x1 - x0) / 3, (y1 - y0) / 3, w / 3);
  s.moveTo(x0 + k, y0 + k);
  s.lineTo(x1 - k, y0 + k);
  s.lineTo(x1 - k, y1 - k);
  s.lineTo(x0 + k, y1 - k);
  return new THREE.ExtrudeGeometry(s, {
    depth: w - 2 * k,
    bevelEnabled: true,
    bevelSize: k,
    bevelThickness: k,
    bevelSegments: fewer(2, 1),
  }).translate(0, 0, -w / 2 + k);
}
// points: [[x, y], ...]
export function outline(points, w, r = 0.04) {
  const s = new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
  return new THREE.ExtrudeGeometry(s, {
    depth: w - 2 * r,
    bevelEnabled: true,
    bevelSize: r,
    bevelThickness: r,
    bevelSegments: 3,
  }).translate(0, 0, -w / 2 + r);
}
// turn 0 faces +z, Math.PI / 2 faces +x, -Math.PI / 2 faces the player behind it
export const panel = (w, h, x, y, z, turn = 0) =>
  new THREE.PlaneGeometry(w, h).rotateY(turn).translate(x, y, z);

const UP = V(0, 1, 0),
  d = V(0, 0, 0);
export function stretch(mesh, a, b) {
  d.subVectors(b, a);
  const l = d.length();
  mesh.position.copy(a);
  mesh.scale.set(1, l, 1);
  mesh.quaternion.setFromUnitVectors(UP, d.divideScalar(l || 1));
}

export class Merge {
  constructor() {
    this.bags = new Map();
  }
  add(material, ...shapes) {
    if (!this.bags.has(material)) this.bags.set(material, []);
    for (let g of shapes) {
      g = g.index ? g.toNonIndexed() : g;
      for (const k of Object.keys(g.attributes))
        if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv)
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals();
      this.bags.get(material).push(g);
    }
    return this;
  }
  // one mesh for each material
  into(group = new THREE.Group()) {
    for (const [shape, material] of this.parts()) {
      const m = new THREE.Mesh(shape, material);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
    return group;
  }
  // [[one big shape, material], ...]
  parts() {
    return [...this.bags].map(([material, list]) => [THREE.mergeGeometries(list), material]);
  }
}

// draw(g, w, h): g is what you draw with. data: true for a picture that is not a colour (roughness, height)
export function canvas(w, h, draw, { repeat, data } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

// add lines to one of three.js's own shaders: [[after this line, add this], ...]
export function patch(material, uniforms, vertex = [], fragment = []) {
  material.onBeforeCompile = s => {
    breathe(s);
    Object.assign(s.uniforms, uniforms);
    for (const [find, put] of vertex) {
      if (!s.vertexShader.includes(find)) console.warn('patch: no', find);
      s.vertexShader = s.vertexShader.replace(find, find + '\n' + put);
    }
    for (const [find, put] of fragment) {
      if (!s.fragmentShader.includes(find)) console.warn('patch: no', find);
      s.fragmentShader = s.fragmentShader.replace(find, find + '\n' + put);
    }
  };
  material.customProgramCacheKey = () => JSON.stringify([vertex, fragment]);
  return material;
}
