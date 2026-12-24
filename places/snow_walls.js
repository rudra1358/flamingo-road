/*
  snow_walls.js: the walls of snow beside the road.

  A snow plough cuts straight down through everything that has fallen since autumn. What stays is a steep face in
  which every storm shows as a layer, with a bank of crumbs at its foot, and a lip at the top that the wind has built
  out over the road. Icicles hang from the lip where the sun has been at it.

  One wall is one long mesh: a row of cross sections, a step apart. Its picture is 12 m long and 7 m high (made with
  noise, like the photographs of salt); the top tenth of it is plain new snow, for everything that lies flat.
*/
import * as THREE from '../three.module.min.js';
import { photo } from '../kit.js';
import { clamp, hash, lerp, smooth } from '../sums.js';
import { WALLS, height, place, wallHeight } from './snow_land.js';

const PICTURE = { long: 12, face: 6.9 }; // the face may be this high before its layers run out
const FLAT = 0.95; // v of the plain snow in the picture

// a bumpy line: noise along the road, blobs so many metres long, from 0 to 1
const bumps = (x, long, seed) => {
  const k = Math.floor(x / long),
    t = x / long - k;
  return lerp(hash(k * 7.1 + seed * 91), hash((k + 1) * 7.1 + seed * 91), t * t * (3 - 2 * t));
};
// how far the lip reaches out over the road here
const lipAt = (q, seed) =>
  0.62 * smooth(0.45, 0.85, bumps(q, 6.5, seed)) * (0.7 + 0.3 * bumps(q, 1.7, seed + 1));

// One cross section, from the road up over the edge: [distance from the middle of the road, height, v, shade, glow].
// glow: below the lip the snow is thin, and the sun shines through it, blue
function section(q, side, seed, rows) {
  const deep = wallHeight(side, q),
    full = smooth(0.3, 2.2, deep), // where the wall runs out it has neither bank nor lip
    lip = lipAt(q, seed) * full,
    foot = 5.95 + 0.22 * (bumps(q, 9, seed + 2) - 0.5),
    bank = (0.16 + 0.42 * bumps(q, 1.3, seed + 3) * bumps(q, 5, seed + 4)) * full,
    z = side === 'left' ? -1 : 1,
    list = [
      [5.24, -0.14, 0.02, 0.96],
      [5.24 + 0.2 + 0.12 * bumps(q, 0.9, seed + 5), bank * 0.75 - 0.05, 0.03, 0.98],
      [5.78, bank - 0.03, 0.05, 0.8],
    ];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      y = lerp(bank, Math.max(bank, deep - 0.42), t),
      layer =
        0.1 * (bumps(y * 1.4 + q * 0.02, 0.42, seed + 6) - 0.5) + 0.16 * (bumps(q, 2.1, seed + 7 + i) - 0.5);
    list.push([
      foot + 0.34 * t + layer * full,
      y,
      Math.min(0.88, (0.88 * y) / PICTURE.face),
      lerp(0.86, 1, smooth(0, 0.3, t)) * lerp(1, 0.9, smooth(0.75, 1, t) * smooth(0, 0.3, lip)),
      0.35 * smooth(0.7, 1, t) * smooth(0, 0.3, lip),
    ]);
  }
  const top = foot + 0.34;
  list.push(
    [top - lip * 0.55, deep - 0.3, 0.92, 1, smooth(0, 0.3, lip)],
    [Math.max(5.42, top - lip - 0.1), deep - 0.06, FLAT, 1],
  );
  list.push([top - lip * 0.55 + 0.1, deep + 0.13, FLAT, 1], [7.3, deep + 0.16 * full, 0.92, 1]);
  list.push([9.6, height(q, z * 9.6) - 0.2, 0.98, 1]);
  return list;
}

// one wall as a shape that starts at x = 0
function wall(side, from, to, step, rows, seed) {
  const n = Math.round((to - from) / step),
    pos = [],
    uv = [],
    colour = [],
    index = [],
    z = side === 'left' ? -1 : 1;
  let wide = 0;
  for (let i = 0; i <= n; i++) {
    const x = (i * (to - from)) / n,
      ring = section(from + x, side, seed, rows);
    wide = ring.length;
    for (const [out, y, v, shade, glow = 0] of ring) {
      pos.push(x, y, z * out);
      uv.push((from + x) / PICTURE.long, v);
      colour.push(
        shade ** 1.7 * (1 + 0.5 * glow),
        shade ** 1.15 * (1 + 0.9 * glow),
        shade ** 0.55 * (1 + 1.3 * glow),
      ); // the darker, the bluer: light that has come through snow
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < wide - 1; j++) {
      const a = i * wide + j,
        b = a + wide;
      if (z > 0) index.push(a, a + 1, b, b, a + 1, b + 1);
      else index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// icicles in small groups, only below a wide lip
function icicles(kit, side, from, to, seed) {
  const list = [],
    z = side === 'left' ? -1 : 1,
    step = kit.phone ? 0.5 : 0.22;
  for (let x = 4; x < to - from - 4; x += step) {
    const q = from + x,
      lip = lipAt(q, seed),
      deep = wallHeight(side, q);
    if (lip < 0.22 || deep < 2.4 || bumps(q, 2.4, seed + 30) < 0.5) continue;
    const long = (0.15 + 0.95 * hash(q * 3.7) ** 2.2) * (kit.phone ? 1.25 : 1),
      thick = 0.018 + long * 0.045,
      out = Math.max(5.5, 6.29 - lip * (0.75 + 0.2 * hash(q * 9.1)));
    list.push(
      new THREE.ConeGeometry(thick, long, kit.phone ? 3 : 6, 1, true)
        .rotateX(Math.PI)
        .translate(x + 0.1 * hash(q * 5.3), deep - 0.16 - long / 2, z * out),
    );
  }
  return list.length ? THREE.mergeGeometries(list) : null;
}

export async function walls(kit) {
  const snow = new THREE.MeshStandardMaterial({
      map: photo('snow_wall.webp'),
      vertexColors: true,
      roughness: 0.88,
      color: new THREE.Color(1.02, 1.0, 0.98),
    }),
    ice = new THREE.MeshStandardMaterial({ color: 0xb9d8ea, roughness: 0.12 });
  if (!kit.phone) {
    snow.normalMap = photo('snow_wall_normal.webp', { data: true });
    snow.normalScale.set(0.65, 0.65);
  }
  let seed = 1;
  for (const side of ['left', 'right'])
    for (const [from, to] of WALLS[side]) {
      seed++;
      const parts = [[wall(side, from, to, kit.phone ? 1.7 : 0.4, kit.phone ? 4 : 12, seed), snow]],
        ices = icicles(kit, side, from, to, seed);
      if (ices) parts.push([ices, ice]);
      // The sun stands on the right: only the walls there throw their shadow onto the road
      place(kit, [{ x: from, z: 0, fixed: true }], {
        parts,
        near: -clamp(to - from, 100, 200),
        far: kit.phone ? 260 : 400,
        shadow: side === 'right' || !kit.phone,
      });
      await kit.rest();
    }
}
