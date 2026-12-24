/*
  far.js: mountains. One long strip of land that rises beside the road. Its two ends fit together, so kit.loop()
  can put copies of it one behind the other for ever.

    const shape = mountains({ side: 1, near: 60, deep: 500, high: 180 });
    kit.loop(new THREE.Mesh(shape, material), 2400);

  Every corner of the mesh also knows what it is part of, for the material to use (attribute aLand):
  x: how high, 0 at the foot and 1 at the highest top; y: how steep, 0 flat and 1 upright; z: a cloudy pattern, 0 to 1
*/
import * as THREE from './three.module.min.js';
import { V } from './shapes.js';
import { clamp, ease, hash, lerp, smooth } from './sums.js';

// hills and valleys that repeat after n steps along x
const wave = (x, z, n, seed) => {
  const a = Math.floor(x),
    b = Math.floor(z),
    u = ease(x - a),
    v = ease(z - b),
    at = (i, j) => hash((((i % n) + n) % n) * 57.31 + j * 131.7 + seed * 977.1);
  return lerp(lerp(at(a, b), at(a + 1, b), u), lerp(at(a, b + 1), at(a + 1, b + 1), u), v);
};

/*
  side    1 right of the road, -1 left          long    after how many metres it repeats
  near    where the foot begins, from the middle of the road     deep    how far it goes back from there
  high    height of the tops, in metres         base    height of the foot (below the land, so no gap shows)
  sharp   0 round hills ... 1 jagged peaks      size    how wide one mountain is
  step    metres between two points             rise    how soon it gets high: 0.5 at once, 2 only far back
*/
export function mountains({
  side = 1,
  near = 60,
  deep = 500,
  high = 160,
  base = -4,
  sharp = 0.6,
  size = 240,
  long = 2400,
  step = 14,
  rise = 1,
  seed = 1,
  rows = 26,
}) {
  const nx = Math.round(long / step),
    pos = [],
    uv = [],
    idx = [],
    heights = [],
    n0 = Math.max(1, Math.round(long / size));
  const height = (x, d) => {
    let sum = 0,
      most = 0;
    const t = d / deep;
    for (let o = 0, k = 1, f = 1; o < 6; o++, k *= 0.5, f *= 2) {
      const q = wave((x / long) * n0 * f, (d / size) * f + o * 7.7, n0 * f, seed + o),
        ridge = 1 - Math.abs(q * 2 - 1);
      sum += lerp(q, ridge * ridge, sharp) * k;
      most += k;
    }
    return (
      base +
      (high - base) *
        Math.pow(clamp(t, 0, 1), rise) *
        1.35 *
        Math.pow(sum / most, lerp(1, 1.35, sharp)) *
        smooth(0, 0.1, t)
    );
  };
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= nx; i++) {
      const d = deep * Math.pow(j / rows, 1.35),
        x = (i * long) / nx,
        h = height(x, d);
      heights.push(h);
      pos.push(x, h, side * (near + d));
      uv.push(x, d + h);
    }
  const w = nx + 1;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * w + i,
        b = a + w;
      if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b);
      else idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal,
    land = [],
    top = Math.max(...heights);
  for (let j = 0; j <= rows; j++) {
    const a = j * w,
      b = a + nx,
      v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, v.x, v.y, v.z);
    N.setXYZ(b, v.x, v.y, v.z);
  } // where the ends meet
  for (let i = 0; i < heights.length; i++)
    land.push(
      (heights[i] - base) / (top - base),
      1 - Math.abs(N.getY(i)),
      wave((pos[i * 3] / long) * n0 * 4, (pos[i * 3 + 2] / size) * 4, n0 * 4, seed + 50),
    );
  g.setAttribute('aLand', new THREE.Float32BufferAttribute(land, 3));
  return g; // uv is in metres: give the material's photographs a repeat of 1 / their size
}
