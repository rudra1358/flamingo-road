/*
  hills_rock.js: everything hard on the left side of the road. The bank that was cut into the red earth when the road was
  built, and the two cliffs that the waterfalls come down.
*/
import * as THREE from '../three.module.min.js';
import { V } from '../shapes.js';
import { onPhone, photo, surface } from '../kit.js';
import { cards } from '../plants.js';
import { bumps } from '../parts.js';
import { clamp, hash, lerp, smooth } from '../sums.js';
import { landmark, whole } from './hills_far.js';
import { PLAN, climb } from './hills_land.js';
import { BANK as WALL, CARPET, CROP } from './hills_leaves.js';
import { HERBS, LEAVES, bunch, coloured } from './hills_trees.js';

// a sheet of triangles. at: (across, -1 to 1; up, 0 to 1) => [x, y, z]
export function sheetOf(at, nx, ny) {
  const pos = [],
    uv = [],
    idx = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      pos.push(...at((i / nx) * 2 - 1, j / ny));
      uv.push(i / nx, j / ny);
    }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i,
        b = a + nx + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/*
  Broken rock: blocks in uneven rows, wide x high metres. Every block sticks out by another amount and is tilted a
  little, its top always backwards, so that it catches the light. Gives back how far the rock sticks out there, about 0 to 1.
*/
function crag(x, y, wide, high, seed) {
  const v = y / high + 0.35 * Math.sin((x / wide) * 1.3 + seed),
    row = Math.floor(v),
    u = x / wide + hash(row * 3.1 + seed) + 0.2 * Math.sin((y / high) * 2.1 + seed),
    block = Math.floor(u),
    dice = n => hash(row * 17.3 + block * 5.71 + n * 1.9 + seed);
  return dice(1) + (u - block - 0.5) * (dice(2) - 0.5) - (v - row - 0.5) * 0.5 * dice(3);
}

// ------------------------------------------------------------------ the bank
export const BANK = { long: 6.4, high: 3.3 }; // of one piece. scatter() stretches it to the height the bank has there
const EDGE = 0.82; // of the height of the sheet: below it is earth, above it the green rim that lies on the slope
// how far the bank leans back, without its roughness. up: 0 at its foot, 1 at its edge
export const lean = up => 0.34 * smooth(0.3, 0.05, up) - 0.12 - 1.05 * up ** 0.85;
/*
  One piece of the bank: red earth and stones that the rain has eaten into, black where water runs down, moss, and what
  hangs over it from above. Its back is open; z = 0 is its foot, and it leans back 1.2 m.
*/
export function bank(seed) {
  const phone = onPhone(),
    dice = n => hash(seed * 63.7 + n * 3.7),
    { long, high } = BANK,
    streak = x => smooth(0.56, 0.72, bumps(x * 1.1 + seed * 9, 3, 4)), // where water runs down
    wall = (s, t) => {
      const x = (s * (long + 0.3)) / 2,
        up = Math.min(t / EDGE, 1),
        over = Math.max(0, (t - EDGE) / (1 - EDGE)),
        y = lerp(-0.7, high, up) + 0.5 * over,
        meet = 1 - smooth(0.8, 1, Math.abs(s)), // the ends are flat, so that the next piece fits
        rough =
          (crag(x, y, 1.3, 0.9, seed) - 0.5) * 0.3 +
          (bumps(x * 1.9, y * 1.6, seed + 4) - 0.5) * 0.3 -
          0.14 * streak(x),
        lip = 0.42 * smooth(0.74, 0.96, up) * bumps(x * 0.9, 1, seed + 3); // roots hold the uppermost earth
      return [
        x,
        y,
        Math.min(0.3, lean(up) + (rough * smooth(0, 0.2, up) + lip) * meet * (1 - over)) - 1.7 * over,
      ];
    },
    shape = sheetOf((s, t) => wall(s, t * EDGE), phone ? 12 : 28, phone ? 7 : 15),
    { uv, position: p } = shape.attributes;
  for (let i = 0; i < p.count; i++)
    uv.setXY(i, p.getX(i) / long + seed * 0.37, clamp((p.getY(i) + 0.25) / (high + 0.3), 0.01, 0.99));
  coloured(shape, (q, out) => {
    const fine = bumps(q.x * 2.7, q.y * 2.7, seed + 1),
      shade =
        lerp(0.5, 1.15, smooth(-0.3, 0.9, q.y)) *
        lerp(0.5, 1.2, smooth(-0.35, 0.7, out.z + out.y * 0.5)) *
        (0.75 + 0.5 * fine) *
        lerp(1, 0.55, streak(q.x) * smooth(0.1, 0.5, q.y / high));
    return [1.2 * shade, 1.4 * shade, 1.5 * shade]; // the painted earth is a little too red
  });
  const earth = new THREE.MeshStandardMaterial({ map: WALL, vertexColors: true, roughness: 0.62 });
  if (!phone) {
    earth.normalMap = photo('laterite_normal.webp', { data: true, repeat: [long / 2, high / 2] });
    earth.normalScale = new THREE.Vector2(1.6, 1.6);
  }
  return [
    [shape, earth],
    [rim(wall), new THREE.MeshStandardMaterial({ map: CARPET, vertexColors: true, roughness: 0.7 })],
    [hanging(dice, wall), HERBS],
  ];
}
// low green that grows from the slope over the upper edge of the bank
function rim(wall) {
  const shape = sheetOf(
      (s, t) => {
        const [x, y, z] = wall(s, lerp(EDGE - 0.05, 1, t)),
          meet = 1 - smooth(0.8, 1, Math.abs(s));
        return [x, y + (0.1 + 0.3 * bumps(x * 1.7, t * 2.3, 5) * meet) * smooth(0, 0.3, t), z + 0.1 * meet];
      },
      onPhone() ? 8 : 20,
      onPhone() ? 3 : 6,
    ),
    { uv, position: p } = shape.attributes,
    TILE = BANK.long / 4; // the leaves of neighbouring pieces fit together
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / TILE, (p.getY(i) - p.getZ(i)) / TILE);
  return coloured(shape, (q, out) => {
    const k = lerp(0.3, 0.8, smooth(0.2, 0.9, out.y)) * lerp(0.6, 1.2, bumps(q.x * 1.7, q.z * 1.9, 8));
    return [0.8 * k, k, 0.6 * k];
  });
}
// ferns that lean out over the edge, creepers that hang down, and more ferns and grass at the foot
function hanging(dice, wall) {
  const { long, high } = BANK,
    list = [],
    on = (x, t, out) => {
      const [, y, z] = wall((x / long) * 2, t);
      return V(x, y, z + out);
    },
    add = (c, size, o) =>
      bunch(list, c, size, { round: c.clone().add(V(0.3, -size, -size)), loose: 0.1, ...o });
  for (let i = 0; i < 8; i++) {
    // no two at the same height, or they would look like a gutter
    const x = ((i + dice(i)) / 8 - 0.5) * long,
      s = 0.55 + 1.15 * dice(i + 10) ** 1.5,
      t = 0.62 + 0.36 * dice(i + 15);
    add(on(x, t, 0.1 + 0.12 * s).add(V(0, 0.22 * s, 0)), s * 1.15, {
      turn: (dice(i + 20) - 0.75) * 1.5,
      tilt: 0.1 + 0.55 * dice(i + 30),
      roll: (dice(i + 40) - 0.5) * 1.5,
      crop: i % 3 === 2 ? CROP.grass : CROP.ferns,
      tall: 0.85,
      flip: i % 2 > 0,
    });
  }
  for (let i = 0; i < 4; i++) {
    const x = ((i + 0.3 + 0.5 * dice(i + 50)) / 4 - 0.5) * long,
      s = 0.8 + 0.7 * dice(i + 60);
    add(on(x, 0.8, 0.12).add(V(0, -s * 0.72, 0)), s, {
      turn: -0.75 + 0.5 * dice(i + 70),
      tilt: -0.25,
      crop: CROP.creeper,
      tall: 1.75,
      flip: i % 2 > 0,
    });
  }
  for (let i = 0; i < 6; i++) {
    const x = ((i + dice(i + 80)) / 6 - 0.5) * long,
      s = 0.45 + 0.5 * dice(i + 90),
      t = i % 3 ? 0.17 : 0.3 + 0.35 * dice(i + 100);
    add(on(x, t, 0.05 + 0.15 * s).add(V(0, 0.25 * s, 0)), s * 1.2, {
      turn: (dice(i + 110) - 0.6) * 0.9,
      tilt: 0.35,
      crop: i % 3 === 2 ? CROP.grass : CROP.ferns,
      tall: 0.85,
    });
  }
  return coloured(cards(list), p => {
    const k =
      lerp(0.55, 1.05, smooth(0.3, high + 0.3, p.y)) * lerp(0.6, 1.05, smooth(-1.6, 0.1, p.z + p.y * 0.3));
    return [k, k, k * 0.92];
  });
}

// ------------------------------------------------------------------ the cliffs of the waterfalls
/*
  Every cliff is a function: across (s, -1 to 1) and up (t, 0 to 1) => where that point of the rock is, [x, y, z]. x counts
  from the middle of the waterfall along the road, z from the middle of the road (the rock is on the left, so z < 0).
*/
const steps = (y, high) => {
  const q = y / high,
    n = Math.floor(q);
  return (n + smooth(0.62, 1, q - n)) * high; // straight up, then a ledge
};
export const CLIFFS = [
  // high: a hollow in the mountain, the lip of the fall 24 m above the road. Towards its sides the cliff gets lower, until
  // it is no higher than the slope: nobody may see its back
  (s, t) => {
    const side = Math.abs(s),
      away = 12.6 - 5.4 * side ** 2.2,
      y = lerp(-1.6, lerp(25.5, 4.2 + climb(away), smooth(0.4, 0.9, side)), t),
      x = 14.5 * s,
      rough = 2.6 * (crag(x, y, 4.6, 3.4, 2) - 0.5) + 0.9 * (crag(x, y, 1.7, 1.15, 7) - 0.5);
    return [
      x,
      y,
      -(away + 0.1 * steps(y, 4.2) + 1.4 * smooth(0.9, 1, t) - rough * (1 - 0.55 * smooth(0.25, 0, side))),
    ];
  },
  // broad: three big steps
  (s, t) => {
    const side = Math.abs(s),
      y = lerp(-1.4, 17 - 8 * side ** 2, t),
      x = 17.5 * s,
      rough = 1.5 * (crag(x, y, 3.8, 2.4, 5) - 0.5) + 0.7 * (crag(x, y, 1.5, 0.9, 9) - 0.5);
    return [x, y, -(10.4 - 2.8 * side ** 3 + 0.62 * steps(y + 0.7 * Math.sin(x * 0.45), 4.6) - rough)];
  },
];
// what has fallen down: [metres along the road, metres from the middle of the road, size]
const BOULDERS = [
  [
    [9.8, 8.4, 1.9],
    [12.4, 7.4, 1.3],
    [-9.6, 7.8, 1.5],
    [7.4, 7.3, 0.8],
    [3.6, 9.6, 0.9],
  ],
  [
    [14.6, 7.7, 1.7],
    [17.4, 7.2, 1.2],
    [-14.4, 7.6, 1.5],
    [8.6, 6.9, 0.8],
    [-5.5, 7.1, 0.9],
  ],
];
function boulder([x, away, size], phone) {
  const g = new THREE.SphereGeometry(1, phone ? 9 : 22, phone ? 6 : 15),
    p = g.attributes.position,
    at = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i);
    const k =
      size *
      (0.72 +
        0.34 * bumps(at.x * 1.4 + x, at.y * 1.4 + at.z * 1.1, 3) +
        0.22 * bumps(at.x * 3.1, at.z * 3.1 + at.y * 2.7, x));
    p.setXYZ(i, x + at.x * k * 1.3, -0.5 + at.y * k * 0.95, -away + at.z * k);
  }
  g.computeVertexNormals();
  return g;
}
export function cliff(kit, n) {
  const wall = sheetOf(CLIFFS[n], kit.phone ? 30 : 64, kit.phone ? 26 : 60),
    shape = THREE.mergeGeometries([wall, ...BOULDERS[n].map(b => boulder(b, kit.phone))]),
    { uv, position: p } = shape.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 9, (p.getY(i) - p.getZ(i) * 0.6) / 9);
  coloured(shape, (q, out) => {
    // black where the water runs, green with moss on every ledge
    const wide = n ? 8 : 3,
      wet = smooth(wide * 2.2, wide, Math.abs(q.x)),
      spots = bumps(q.x * 0.6, q.y * 0.6, 7),
      moss =
        clamp(
          smooth(0.05, 0.6, out.y) * 0.9 +
            smooth(wide, wide * 3, Math.abs(q.x)) * 0.5 +
            (spots - 0.5) * 1.7 -
            0.2,
          0,
          1,
        ) *
        (1 - wet * 0.55),
      dark =
        lerp(0.3, 0.115, wet) *
        lerp(0.55, 1.3, bumps(q.x * 0.3, q.y * 0.22, 1)) *
        lerp(0.45, 1.1, smooth(-0.5, 0.5, out.y + out.z * 0.4)),
      lit = lerp(0.6, 1.15, smooth(-0.3, 0.6, out.y));
    return [
      lerp(dark * 0.94, 0.17 * lit, moss),
      lerp(dark, 0.35 * lit, moss),
      lerp(dark * 1.1, 0.055 * lit, moss),
    ];
  });
  const look = surface('rock_grey', { has: 'normal', relief: 1.8, roughness: 0.38 });
  look.vertexColors = true;
  look.userData.shine = 0.42; // phones: wet enough to mirror the sky
  const parts = [
    [shape, look],
    [onLedges(CLIFFS[n], kit.phone ? 14 : 34), HERBS],
    [onRim(CLIFFS[n], n ? 0.62 : 0.3), LEAVES],
  ];
  landmark(kit, whole(kit, parts), PLAN.falls[n]);
}
// ferns and bushes that have found a hold on both sides of the water
function onLedges(wall, many) {
  const list = [];
  for (let i = 0; i < many; i++) {
    const r = n => hash(i * 9.7 + n * 3.1),
      s = (i % 2 ? 1 : -1) * lerp(0.36, 0.97, r(1)),
      low = i % 3 === 2, // every third one stands at the foot
      [x, y, z] = low ? [wall(s, 0)[0] * 1.02, 0.1, -6.7 - 1.5 * r(2)] : wall(s, lerp(0.06, 0.97, r(2))),
      size = 1.1 + 1.5 * r(3);
    bunch(list, V(x, y + size * 0.3, z + 0.3), size, {
      turn: (r(4) - 0.6) * 1.4,
      tilt: 0.3,
      roll: (r(5) - 0.5) * 0.8,
      crop: r(6) < 0.6 ? CROP.ferns : CROP.creeper,
      round: V(x, y - size, z - size),
      flip: r(7) < 0.5,
      loose: 0.1,
    });
  }
  return coloured(cards(list), (p, n) =>
    [0.85, 0.9, 0.8].map(c => c * lerp(0.6, 1.1, smooth(-0.2, 0.7, n.y))),
  );
}
// bushes along the upper edge of a cliff, on both sides of the water (which reaches from -gap to gap): nobody should see
// that the rock is only a sheet
function onRim(wall, gap) {
  const list = [],
    MANY = 9; // on each side
  for (let i = 0; i < MANY * 2; i++) {
    const r = n => hash(i * 7.9 + n * 4.3 + gap),
      s = (i % 2 ? 1 : -1) * lerp(gap, 1, (Math.floor(i / 2) + r(1)) / MANY),
      [x, y, z] = wall(s, 0.92),
      size = 2.6 + 2.2 * r(2);
    bunch(list, V(x - 0.7, y + size * 0.2, Math.min(z + 1, -5.3 - size / 2)), size, {
      turn: (r(3) - 0.6) * 0.9,
      tilt: 0.1,
      roll: (r(4) - 0.5) * 0.8,
      crop: r(5) < 0.6 ? CROP.broad : CROP.loose,
      round: V(x, y - size * 0.6, z),
      flip: r(6) < 0.5,
      loose: 0.1,
    });
  }
  return coloured(cards(list), (p, n) =>
    [0.85, 0.95, 0.75].map(c => c * lerp(0.4, 1.05, smooth(-0.3, 0.8, n.y))),
  );
}
