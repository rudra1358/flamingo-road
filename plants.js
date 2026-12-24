/*
  plants.js: trees, palms, bushes and grass, grown out of photographs of real leaves.

  A leafy branch is only a flat card with a photograph on it. Many cards around a trunk look like a tree, if two
  things are right. The light: every card is lit as if it were part of one big round crown, not as a flat card.
  And leaves are thin: when the sun is behind them, they glow.

  Every function gives back parts, [[shape, material], ...], ready for kit.scatter({ parts, ... }).
*/
import * as THREE from './three.module.min.js';
import { V, loft } from './shapes.js';
import { onPhone, photo, shared, sway } from './kit.js';
import { TAU, clamp, hash, lerp } from './sums.js';

// a material for photographs of leaves. through: how much sun shines through them; wind: metres that the tips move
export function leafy(
  name,
  { tint = 0xffffff, cut = 0.42, through = 0.55, wind = 0.06, rough = 0.75, normal = false } = {},
) {
  const all = ['leaves', name, tint, cut, through, wind, rough, normal];
  return shared(all.join(), () => leaves(name, { tint, cut, through, wind, rough, normal }));
}
function leaves(name, { tint, cut, through, wind, rough, normal }) {
  const m = new THREE.MeshStandardMaterial({
    map: photo(name + '.webp'),
    color: tint,
    alphaTest: cut,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
    roughness: rough,
  });
  if (normal) m.normalMap = photo(name + '_normal.webp', { data: true });
  return sway(m, wind, true, [
    [],
    [
      // both sides of a card are lit alike: what counts is which way that part of the crown faces
      ['#include <normal_fragment_begin>', 'normal = normalize(vNormal); nonPerturbedNormal = normal;'],
      [
        '#include <lights_fragment_end>',
        `{ float back = max(dot(-normal, directLight.direction) * .6 + .4, 0.) * ${through.toFixed(3)}; reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(1.15, 1.2, .55) * back * RECIPROCAL_PI; }`,
      ],
    ],
  ]);
}

// one card. The photograph's lower edge is at the root, its upper edge at the tip
//   at: where it grows; dir: which way; face: which way its front looks; droop: how far the tip hangs down (in lengths)
//   fold: how much its two halves are folded up, like a palm frond; crop: which part of the photograph [u0, v0, u1, v1]
//   round: the middle of the crown it belongs to. Without it, the card is lit as the flat thing it is
export function card({
  at,
  dir,
  face = V(0, 1, 0),
  length,
  width,
  droop = 0,
  fold = 0,
  crop = [0, 0, 1, 1],
  round,
  steps = 4,
  loose = 0,
}) {
  const phone = onPhone(),
    d = dir.clone().normalize(),
    side = d.clone().cross(face).normalize(),
    up = side.clone().cross(d).normalize(),
    across = phone && !fold ? [-1, 1] : [-1, 0, 1], // a flat card needs no points in the middle
    n = across.length,
    pos = [],
    uv = [],
    free = [],
    idx = [],
    nor = [];
  if (phone) steps = Math.ceil(steps / 2);
  for (let i = 0; i <= steps; i++)
    for (const j of across) {
      const t = i / steps,
        p = at
          .clone()
          .addScaledVector(d, t * length)
          .addScaledVector(side, (j * width) / 2)
          .addScaledVector(up, (Math.abs(j) * fold * width) / 2);
      p.y -= droop * length * t * t;
      pos.push(p.x, p.y, p.z);
      uv.push(lerp(crop[0], crop[2], (j + 1) / 2), lerp(crop[1], crop[3], t));
      free.push(loose + (1 - loose) * t);
      if (round) {
        const out = p.clone().sub(round).normalize();
        nor.push(out.x, out.y, out.z);
      }
    }
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j,
        b = a + n;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aLoose', new THREE.Float32BufferAttribute(free, 1));
  g.setIndex(idx);
  if (round) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  else g.computeVertexNormals();
  return g;
}
export const cards = list => THREE.mergeGeometries(list.map(card));

// a trunk or a branch: points [x, y, z, how thick]
export function stem(points, sides = 9) {
  const phone = onPhone();
  const curve = new THREE.CatmullRomCurve3(
      points.map(p => V(p[0], p[1], p[2])),
      false,
      'centripetal',
    ),
    n = Math.ceil(points.length * (phone ? 1.5 : 3)),
    rings = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      q = curve.getPoint(t),
      k = t * (points.length - 1),
      a = Math.min(points.length - 2, Math.floor(k)),
      r = lerp(points[a][3], points[a + 1][3], k - a);
    rings.push([q.x, q.y, q.z, r, r]);
  }
  const g = loft(rings, phone ? Math.max(4, Math.round(sides * 0.55)) : sides, { cap: false }),
    uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(points[0][3] * 12)), uv.getY(i));
  g.deleteAttribute('color');
  return g;
}
// bark_oak_rough, bark_pine_red, bark_plane_pale, bark_palm_ringed or bark_green_smooth
export function barkOf(name = 'bark_oak_rough', { repeat = [1, 0.6], relief = 1.4, color = 0xffffff } = {}) {
  return shared(['bark', name, repeat, relief, color].join(), () => {
    const m = new THREE.MeshStandardMaterial({
      map: photo(name + '.webp', { repeat }),
      color,
      roughness: 0.92,
    });
    if (name !== 'bark_green_smooth') {
      m.normalMap = photo(name + '_normal.webp', { data: true, repeat });
      m.normalScale.set(relief, relief);
    }
    return m;
  });
}

// ------------------------------------------------------------------ whole plants
// a tree with a round or a flat crown
//   leaf: which photograph, high: how tall, wide: radius of the crown, flat: 1 round ... 0.3 like an umbrella, many: how many cards
export function tree({
  leaf,
  high = 6,
  wide = 2.4,
  flat = 0.8,
  many = 70,
  size = 1.5,
  crops,
  thick = 0.16,
  seed = 1,
  bark,
  lean = 0.3,
  droop = 0.12,
  ...look
}) {
  const r = n => hash(seed * 91.7 + n * 3.31),
    wood = [],
    list = [],
    mid = V(lean * (r(1) - 0.5) * 2, high - wide * flat, lean * (r(2) - 0.5) * 2),
    fork = mid.y - wide * flat * 0.75;
  wood.push(
    stem([
      [0, -0.4, 0, thick * 1.35],
      [mid.x * 0.2 + (r(3) - 0.5) * 0.25, fork * 0.5, mid.z * 0.2, thick],
      [mid.x * 0.6, fork, mid.z * 0.6, thick * 0.85],
      [mid.x, mid.y, mid.z, thick * 0.35],
    ]),
  );
  const arms = 6;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * TAU + r(i + 10),
      l = wide * (0.55 + 0.3 * r(i + 20)),
      y = mid.y + wide * flat * (r(i + 30) * 0.7 - 0.25);
    wood.push(
      stem(
        [
          [mid.x * 0.6, fork * (0.9 + 0.2 * r(i + 40)), mid.z * 0.6, thick * 0.5],
          [mid.x + Math.cos(a) * l * 0.5, lerp(fork, y, 0.6), mid.z + Math.sin(a) * l * 0.5, thick * 0.32],
          [mid.x + Math.cos(a) * l, y, mid.z + Math.sin(a) * l, thick * 0.12],
        ],
        6,
      ),
    );
  }
  const low = mid.clone();
  low.y -= wide * flat * 0.5;
  for (let i = 0; i < many; i++) {
    // cards all over the outside of the crown, and a few inside it
    const y = 1 - (1.72 * (i + 0.5)) / many,
      a = i * 2.39996 + r(i + 100),
      q = Math.sqrt(Math.max(0, 1 - y * y)),
      k = i % 5 ? 0.62 + 0.2 * r(i + 200) : 0.3,
      s = size * (0.75 + 0.5 * r(i + 300));
    const out = V(Math.cos(a) * q, y * flat, Math.sin(a) * q),
      at = mid.clone().add(out.clone().multiplyScalar(wide * k)),
      dir = out
        .clone()
        .add(V((r(i + 400) - 0.5) * 1.1, 0.25 + (r(i + 500) - 0.5) * 0.8, (r(i + 600) - 0.5) * 1.1));
    const crop = crops ? crops[Math.floor(r(i + 700) * crops.length)] : undefined;
    list.push({
      at: at.addScaledVector(dir.clone().normalize(), -s * 0.35),
      dir,
      face: V(r(i + 800) - 0.5, 0.6, r(i + 900) - 0.5),
      length: s,
      width: crop ? (s * (crop[2] - crop[0])) / (crop[3] - crop[1]) : s,
      droop,
      crop,
      round: low,
      loose: 0.35,
      steps: 2,
    });
  }
  return [
    [THREE.mergeGeometries(wood), bark || barkOf()],
    [cards(list), leafy(leaf, look)],
  ];
}

// a palm: a bent trunk with rings, and a crown of fronds
export function palm({
  leaf = 'palm_frond_feather',
  high = 8,
  fronds = 22,
  long = 3.3,
  wide = 1.7,
  lean = 1.4,
  seed = 1,
  thick = 0.17,
  bark,
  ...look
}) {
  const r = n => hash(seed * 57.3 + n * 7.7),
    a0 = r(1) * TAU,
    tip = V(Math.cos(a0) * lean, high, Math.sin(a0) * lean),
    list = [];
  const wood = stem(
    [
      [0, -0.4, 0, thick * 1.7],
      [tip.x * 0.12, high * 0.12, tip.z * 0.12, thick * 1.15],
      [tip.x * 0.42, high * 0.55, tip.z * 0.42, thick],
      [tip.x, high, tip.z, thick * 0.8],
    ],
    12,
  );
  for (let i = 0; i < fronds; i++) {
    const t = i / fronds,
      a = i * 2.39996 + r(i + 5) * 0.4,
      rise = lerp(1.25, -0.55, Math.pow(t, 0.8)) + (r(i + 30) - 0.5) * 0.2,
      d = V(Math.cos(a) * Math.cos(rise), Math.sin(rise), Math.sin(a) * Math.cos(rise));
    list.push({
      at: tip.clone().add(V(0, 0.05, 0)),
      dir: d,
      length: long * (0.85 + 0.3 * r(i + 60)),
      width: wide,
      droop: lerp(0.28, 0.42, t),
      fold: 0.28,
      round: tip.clone().add(V(0, -1.6, 0)),
      steps: 6,
    });
  }
  return [
    [wood, bark || barkOf('bark_palm_ringed', { repeat: [1, 0.8] })],
    [cards(list), leafy(leaf, { wind: 0.16, ...look })],
  ];
}

// a fir or a pine: rings of branches, shorter and shorter towards the top. snow: how much the branches hang under it
export function conifer({
  leaf,
  high = 9,
  wide = 2.1,
  rings = 11,
  seed = 1,
  thick = 0.15,
  droop = 0.18,
  bare = 0.12,
  bark,
  ...look
}) {
  const r = n => hash(seed * 33.1 + n * 5.3),
    list = [],
    wood = stem([
      [0, -0.4, 0, thick * 1.3],
      [0, high * 0.5, 0, thick * 0.7],
      [0, high * 0.98, 0, thick * 0.12],
    ]);
  for (let k = 0; k < rings; k++) {
    const t = k / (rings - 1),
      y = lerp(high * bare, high * 0.9, Math.pow(t, 0.9)),
      l = lerp(wide, wide * 0.24, Math.pow(t, 0.85)),
      n = Math.round(lerp(8, 4, t));
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 * (k % 2) + 0.35 * r(k * 20 + i)) / n) * TAU,
        rise = lerp(-0.12, 0.75, t) + (r(k * 31 + i) - 0.5) * 0.25;
      list.push({
        at: V(0, y + (r(k * 9 + i) - 0.5) * 0.3, 0),
        dir: V(Math.cos(a) * Math.cos(rise), Math.sin(rise), Math.sin(a) * Math.cos(rise)),
        length: l * (0.85 + 0.3 * r(k * 7 + i)),
        width: l * 0.95,
        droop,
        fold: -0.12,
        round: V(0, y - l * 0.7, 0),
        steps: 3,
      });
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    list.push({
      at: V(0, high * 0.86, 0),
      dir: V(0, 1, 0),
      face: V(Math.cos(a), 0, Math.sin(a)),
      length: high * 0.17,
      width: wide * 0.42,
      round: V(0, high * 0.7, 0),
      steps: 1,
    });
  }
  return [
    [wood, bark || barkOf('bark_pine_red')],
    [cards(list), leafy(leaf, { through: 0.25, wind: 0.05, ...look })],
  ];
}

// leaves or blades that all grow out of one spot: a banana plant, a fern, an agave, a clump of grass standing upright
//   up: 1 upright ... 0 lying flat; crossed: flat pictures of a whole clump, put across each other
export function tuft({
  leaf,
  many = 9,
  long = 1.2,
  wide = 0.5,
  up = 0.6,
  droop = 0.35,
  fold = 0.15,
  seed = 1,
  crossed = false,
  ...look
}) {
  const r = n => hash(seed * 71.9 + n * 2.3),
    list = [];
  if (crossed)
    for (let i = 0; i < many; i++) {
      const a = (i / many) * Math.PI + r(i) * 0.4,
        off = V((r(i + 5) - 0.5) * wide * 0.5, 0, (r(i + 9) - 0.5) * wide * 0.5);
      list.push({
        at: off.setY(-0.03),
        dir: V((r(i + 20) - 0.5) * 0.25, 1, (r(i + 30) - 0.5) * 0.25),
        face: V(Math.cos(a), 0, Math.sin(a)),
        length: long * (0.8 + 0.4 * r(i + 40)),
        width: wide,
        round: V(0, -long * 0.6, 0),
        steps: 2,
      });
    }
  else
    for (let i = 0; i < many; i++) {
      const a = i * 2.39996,
        rise = (clamp(up + (r(i) - 0.5) * 0.5, 0.05, 0.98) * Math.PI) / 2;
      list.push({
        at: V(0, 0, 0),
        dir: V(Math.cos(a) * Math.cos(rise), Math.sin(rise), Math.sin(a) * Math.cos(rise)),
        length: long * (0.75 + 0.5 * r(i + 10)),
        width: wide,
        droop: droop * (0.7 + 0.6 * r(i + 20)),
        fold,
        round: V(0, -long * 0.5, 0),
        steps: 4,
      });
    }
  return [[cards(list), leafy(leaf, look)]];
}
