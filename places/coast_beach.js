/*
  coast_beach.js: what stands and lies on the sea side of the palm coast (see coast.js): the stone wall, the fishing
  boats and everything that belongs to them, the pier, the lighthouse, the gulls, and the capes far away.
*/
import * as THREE from '../three.module.min.js';
import { V, canvas, lathe, loft, rod } from '../shapes.js';
import { bend, bumps, dice, join, pipe, solid, spot, crop } from '../parts.js';
import { surface } from '../kit.js';
import { melt } from '../phone.js';
import { soft } from '../soft.js';
import { TAU, hash, lerp, smooth } from '../sums.js';
import { crowd } from './crowd.js';
import { dress, glue, grimy, slab, spots } from './coast_tools.js';
import { SEA } from './coast_sea.js';

// a photograph as material, with a colour for every corner on top
export function coloured(name, o) {
  const m = surface(name, o);
  m.vertexColors = true;
  return m;
}

// ------------------------------------------------------------------ the wall between the road and the beach
export function seaWall(kit, gaps) {
  const long = 8,
    fine = !kit.phone,
    stone = coloured('sandstone_blocks', { relief: 1.4 });
  const uneven = (p, much) => (bumps(p.x * 1.7 + 9, p.z * 3 + p.y, 2) - 0.5) * much;
  const body = bend(new THREE.BoxGeometry(long, 0.95, 0.4, fine ? 24 : 6, 2).translate(0, 0.0, 0), p => {
    p.z += uneven(p, 0.05);
    p.y += p.y > 0 ? uneven(p, 0.04) : 0;
  });
  const cap = bend(
    new THREE.BoxGeometry(long + 0.01, 0.09, 0.52, fine ? 24 : 4, 1).translate(0, 0.52, 0),
    p => {
      p.y += uneven(p, 0.05);
      p.z += uneven(p, 0.03);
    },
  );
  const post = new THREE.BoxGeometry(0.55, 1.25, 0.56, 1, 3).translate(-long / 2 + 0.3, 0.12, 0),
    top = new THREE.BoxGeometry(0.66, 0.1, 0.66).translate(-long / 2 + 0.3, 0.79, 0);
  const worn = p =>
    (0.72 + 0.5 * bumps(p.x * 1.3 + 4, p.z * 2, 7)) *
    (1 - 0.4 * smooth(0.45, 0.2, p.y) * (p.y < 0.6 ? 1 : 0));
  const shape = glue([
    dress(body, 0xb0a08c, { size: 2.6, shade: grimy(-0.2, 0.55) }),
    dress(cap, 0xf4ead8, { size: 2.6, shade: worn }),
    dress(post, 0xb8a894, { size: 2.6, shade: grimy(-0.2, 0.55) }),
    dress(top, 0xf4ead8, { size: 2.6, shade: worn }),
  ]);
  kit.scatter({
    every: long,
    far: 330,
    near: -24,
    parts: [[shape, stone]],
    where: (k, d) =>
      gaps.some(x => Math.abs(k * long + 4 - x) < 4)
        ? null
        : {
            x: 4,
            z: -5.55,
            y: 0,
            fixed: true,
            turn: d(1) < 0.5 ? 0 : Math.PI,
            size: [1, 0.96 + 0.08 * d(2), 1],
          },
  });
}

// ------------------------------------------------------------------ boats, nets, mats with fish: one picture for all of them
const HULLS = [
  { low: '#5a1f16', main: '#1c62a8', line: '#f4ead2', top: '#e8751a', eye: true },
  { low: '#2a211b', main: '#d9661c', line: '#fdf3d6', top: '#1b7f86' },
  { low: '#1d2a33', main: '#2f8a4e', line: '#ffe9a0', top: '#c9302c', eye: true },
];
const SIZE = 1024,
  HULL = 176; // the picture, and how high one hull is in it, in dots
const rows = { wood: 3 * HULL, rest: 3 * HULL + 120 };
function beachPicture() {
  return canvas(SIZE, SIZE, (g, w) => {
    const r = dice(11);
    HULLS.forEach((c, i) => {
      const y = i * HULL,
        band = (from, to, colour) => {
          g.fillStyle = colour;
          g.fillRect(0, y + HULL * (1 - to), w, HULL * (to - from));
        };
      band(0, 0.34, c.low);
      band(0.34, 0.82, c.main);
      band(0.78, 0.83, c.line);
      band(0.83, 1, c.top);
      if (c.eye) {
        g.fillStyle = '#fffaf0';
        g.beginPath();
        g.ellipse(w * 0.885, y + HULL * 0.38, 34, 20, -0.12, 0, TAU);
        g.fill();
        g.fillStyle = '#101418';
        g.beginPath();
        g.arc(w * 0.889, y + HULL * 0.385, 13, 0, TAU);
        g.fill();
      } else {
        for (let k = 0; k < 8; k++) {
          g.fillStyle = k % 2 ? '#fff2cf' : '#f6c63c';
          g.beginPath();
          g.ellipse(
            w * 0.885 + Math.cos((k / 8) * TAU) * 19,
            y + HULL * 0.4 + Math.sin((k / 8) * TAU) * 19,
            11,
            8,
            (k / 8) * TAU,
            0,
            TAU,
          );
          g.fill();
        }
        g.fillStyle = '#b32a22';
        g.beginPath();
        g.arc(w * 0.885, y + HULL * 0.4, 10, 0, TAU);
        g.fill();
      }
      planks(g, r, w, y, HULL, 7);
    });
    // bare weathered wood, for the inside
    g.fillStyle = '#8d7a62';
    g.fillRect(0, rows.wood, w, 120);
    planks(g, r, w, rows.wood, 120, 4);
    nets(g, r, 0, rows.rest, 512, SIZE - rows.rest);
    fish(g, r, 512, rows.rest, 512, SIZE - rows.rest);
  });
}
// lines between the planks, and paint that sun and salt have eaten away
function planks(g, r, w, y, h, many) {
  for (let i = 1; i < many; i++) {
    const at = y + (h * i) / many;
    g.fillStyle = 'rgba(0,0,0,.42)';
    g.fillRect(0, at, w, 2);
    g.fillStyle = 'rgba(255,255,255,.13)';
    g.fillRect(0, at + 2, w, 1.5);
  }
  for (let i = 0; i < 420; i++) {
    const long = r(4, 70);
    g.fillStyle = i % 3 ? `rgba(196,172,140,${r(0.05, 0.4)})` : `rgba(30,22,16,${r(0.05, 0.3)})`;
    g.fillRect(r(-20, w), y + r(0, h - 2), long, r(0.8, 3.2));
  }
  const dirt = g.createLinearGradient(0, y + h, 0, y + h * 0.4);
  dirt.addColorStop(0, 'rgba(70,52,34,.75)');
  dirt.addColorStop(1, 'rgba(70,52,34,0)');
  g.fillStyle = dirt;
  g.fillRect(0, y, w, h);
}
function nets(g, r, x, y, w, h) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = '#12463f';
  g.fillRect(x, y, w, h);
  for (let i = 0; i < 1500; i++) {
    g.strokeStyle = [
      'rgba(70,190,170,.5)',
      'rgba(28,120,110,.7)',
      'rgba(150,225,205,.4)',
      'rgba(4,28,26,.6)',
    ][i % 4];
    g.lineWidth = r(0.7, 2);
    const a = x + r(0, w),
      b = y + r(0, h),
      way = (i % 2 ? 0.8 : -0.7) + r(-0.5, 0.5);
    g.beginPath();
    g.moveTo(a, b);
    g.quadraticCurveTo(a + 22, b + 22 * way + r(-9, 9), a + 48, b + 48 * way);
    g.stroke();
  }
  g.restore();
}
function fish(g, r, x, y, w, h) {
  g.fillStyle = '#2d5c94';
  g.fillRect(x, y, w, h);
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 19; i++) {
      const a = x + 18 + i * 26 + r(-3, 3),
        b = y + 24 + (j * (h - 40)) / 8.4 + r(-3, 3);
      g.save();
      g.translate(a, b);
      g.rotate(r(-0.16, 0.16));
      g.fillStyle = r() < 0.5 ? '#c9ccd0' : '#e3dccb';
      g.beginPath();
      g.ellipse(0, 0, 6, 17, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.moveTo(0, 13);
      g.lineTo(7, 24);
      g.lineTo(-7, 24);
      g.fill();
      g.fillStyle = 'rgba(40,52,66,.7)';
      g.beginPath();
      g.ellipse(2.6, -1, 2, 14, 0, 0, TAU);
      g.fill();
      g.restore();
    }
}

// uv: a point of the picture above, counted in dots from its upper left corner
const at = (x, y) => [x / SIZE, 1 - y / SIZE];
const white = (g, k = 1) => dress(g, new THREE.Color(k, k, k), { keep: true });

/*
  A hull is skin over ribs. t runs from the stern (0) to the bow (1), v from the keel (0) up to the edge (1).
  long, wide, deep: metres; bow, stern: how much higher the two ends are than the middle
*/
function hull({ long, wide, deep, bow, stern }, row, fine) {
  const N = fine ? 18 : 9,
    M = fine ? 5 : 3;
  const point = (t, v, inside) => {
    const c = 2 * t - 1,
      end = c > 0 ? bow : stern,
      half = (wide / 2) * Math.pow(1 - Math.pow(Math.abs(c), 2.7), 0.8) + 0.02,
      keel = end * 0.5 * Math.pow(Math.abs(c), 3.4),
      edge = deep + end * Math.pow(Math.abs(c), 2.5),
      y = lerp(keel, edge, Math.pow(v, 1.35)),
      z = half * Math.pow(v, 0.55);
    return [
      c * long * 0.5 + Math.sign(c) * Math.pow(Math.abs(c), 6) * 0.45 * v,
      inside ? Math.max(y, keel + 0.16 + 0.05 * v) : y,
      inside ? Math.max(0, z - 0.055) : z,
    ];
  };
  const pos = [],
    uv = [],
    idx = [],
    grid = (inside, side) => {
      const first = pos.length / 3;
      for (let i = 0; i <= N; i++)
        for (let j = 0; j <= M; j++) {
          const [x, y, z] = point(i / N, j / M, inside);
          pos.push(x, y, z * side);
          uv.push(
            ...at(
              (i / N) * SIZE,
              inside ? rows.wood + 118 - (j / M) * 114 : row * HULL + (1 - j / M) * (HULL - 2) + 1,
            ),
          );
        }
      for (let i = 0; i < N; i++)
        for (let j = 0; j < M; j++) {
          const a = first + i * (M + 1) + j,
            b = a + M + 1;
          if (side > 0 !== inside) idx.push(a, b, a + 1, a + 1, b, b + 1);
          else idx.push(a, a + 1, b, a + 1, b + 1, b);
        }
    };
  for (const side of [1, -1]) {
    grid(false, side);
    grid(true, side);
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skin.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  skin.setIndex(idx);
  skin.computeVertexNormals();
  const list = [
    dress(skin, 0xffffff, {
      keep: true,
      shade: (p, n) => (n.y > 0.3 ? 0.55 : 1) * lerp(0.75, 1, smooth(0, 0.5, p.y)),
    }),
  ];
  // the edge all round, benches across, and the high stem at the bow
  const wood = (g, x = 300, k = 1) => list.push(white(spot(g, ...at(x, rows.wood + 40)), k));
  for (const side of [1, -1]) {
    const line = [];
    for (let i = 0; i <= N; i += fine ? 1 : 2) {
      const [x, y, z] = point(i / N, 1, false);
      line.push([x, y + 0.01, (z - 0.03) * side]);
    }
    wood(pipe(line, 0.045, fine ? 6 : 4), 700, 1.25);
  }
  for (const t of [0.24, 0.42, 0.6, 0.76]) {
    const [x, , z] = point(t, 0.8, true);
    wood(new THREE.BoxGeometry(0.24, 0.05, z * 2).translate(x, deep * 0.78, 0), 500, 1.1);
  }
  const [bx, by] = point(1, 1, false);
  wood(
    pipe(
      [
        [bx - 0.32, by - 0.75, 0],
        [bx - 0.03, by - 0.2, 0],
        [bx + 0.08, by + 0.18, 0],
        [bx + 0.06, by + 0.42, 0],
      ],
      [0.07, 0.075, 0.065, 0.03],
      fine ? 7 : 4,
    ),
    200,
    1.3,
  );
  return list;
}

// a heap of nets: a soft mound with folds, and floats on it
function netHeap(long, wide, high, seed, fine) {
  const heap = bend(new THREE.SphereGeometry(1, fine ? 26 : 10, fine ? 12 : 5, 0, TAU, 0, Math.PI / 2), p => {
    const k =
      0.78 + 0.44 * bumps(p.x * 2.2 + seed, p.z * 2.2 + p.y * 2, 3) + 0.12 * Math.sin(p.x * 9 + p.z * 7);
    p.set(p.x * long * 0.5 * k, Math.pow(p.y, 0.8) * high * k - 0.06, p.z * wide * 0.5 * k);
  });
  const uv = heap.attributes.uv,
    p = heap.attributes.position;
  for (let i = 0; i < p.count; i++)
    uv.setXY(i, ...at(250 + p.getX(i) * 130, 830 + p.getZ(i) * 130 + p.getY(i) * 90));
  return dress(heap, 0xffffff, { keep: true, shade: q => lerp(0.45, 1.25, smooth(0, high, q.y)) });
}
export async function boats(kit, places) {
  const fine = !kit.phone,
    paint = new THREE.MeshStandardMaterial({ map: beachPicture(), vertexColors: true, roughness: 0.55 }),
    kinds = [
      { long: 8.6, wide: 1.75, deep: 0.82, bow: 1.15, stern: 0.75 },
      { long: 7.2, wide: 1.55, deep: 0.75, bow: 0.95, stern: 0.6 },
      { long: 9.6, wide: 1.9, deep: 0.9, bow: 1.45, stern: 0.95 },
    ];
  await kit.rest();
  for (const [i, size] of kinds.entries()) {
    const list = hull(size, i, fine);
    if (i !== 1) list.push(netHeap(2.1, 1.1, 0.55, i, fine).translate(-1.2, size.deep * 0.62, 0));
    // the logs it was rolled up the beach on
    for (const x of [-1.9, 1.7])
      list.push(
        white(
          spot(
            rod([x, -0.02, -1.1], [x + 0.2, -0.02, 1.1], 0.09, 0.08, kit.sides(8)),
            ...at(120, rows.wood + 60),
          ),
          0.8,
        ),
      );
    kit.scatter({
      ...spots(places.filter(p => p.look === i)),
      far: 240,
      clear: 20, // from there on the rock beside the tunnel comes down to the beach
      seed: 31 + i,
      parts: [[glue(list), paint]],
    });
    await kit.rest();
  }
  return paint;
}
// nets with baskets and floats beside them, and fish drying on a blue mat
export function catchOfTheDay(kit, paint, heaps, mats) {
  const fine = !kit.phone,
    r = dice(5),
    list = [netHeap(3.0, 2.0, 0.85, 4, fine), netHeap(1.6, 1.3, 0.5, 9, fine).translate(2.0, 0, 0.7)];
  const wood = (g, k = 1) => white(spot(g, ...at(400, rows.wood + 70)), k);
  for (const [x, z, s] of [
    [1.7, -1.0, 1],
    [2.4, -0.6, 0.85],
    [-1.9, 0.9, 1.1],
  ])
    list.push(
      wood(
        lathe(
          [
            [0, 0.03],
            [0.24, 0],
            [0.3, 0.12],
            [0.36, 0.3],
            [0.33, 0.31],
            [0.27, 0.12],
            [0, 0.1],
          ],
          fine ? 18 : 7,
        )
          .scale(s, s, s)
          .translate(x, 0, z),
        1.15,
      ),
    );
  for (let i = 0; i < (fine ? 14 : 6); i++) {
    const a = r(0, TAU),
      q = r(0.3, 1.2);
    list.push(
      dress(
        spot(
          new THREE.IcosahedronGeometry(0.075, fine ? 2 : 0).translate(
            Math.cos(a) * q,
            0.84 - q * 0.42,
            Math.sin(a) * q * 0.7,
          ),
          ...at(500, 160),
        ),
        i % 3 ? 0xffb060 : 0xffffff,
        { keep: true },
      ),
    );
  }
  kit.scatter({ ...spots(heaps), far: 130, seed: 41, parts: [[glue(list), paint]] });
  const mat = [];
  for (const [x, z] of [
    [0, 0],
    [3.3, 0.25],
    [0.2, 2.1],
  ])
    mat.push(
      white(
        crop(
          new THREE.PlaneGeometry(3, 1.75, 1, 1).rotateX(-Math.PI / 2),
          ...at(514, SIZE - 2),
          ...at(SIZE - 2, rows.rest + 2),
        ).translate(x, 0.06, z),
      ),
    );
  kit.scatter({ ...spots(mats), far: 110, seed: 42, shadow: false, parts: [[glue(mat), paint]] });
}

// ------------------------------------------------------------------ the pier
export function pier(kit, x, from, to) {
  const long = to - from,
    fine = !kit.phone,
    r = dice(17),
    list = [],
    dark = {
      size: 1,
      shade: p =>
        lerp(0.35, 1, smooth(SEA - 0.2, SEA + 1.6, p.y)) * (0.8 + 0.4 * bumps(p.x * 3, p.z * 2 + p.y)),
    };
  const beam = (a, b, thick, colour = 0x9a8468) =>
    list.push(dress(rod(a, b, thick, thick * 0.86, fine ? 7 : 4), colour, dark));
  const deck = z => -0.75 + 0.05 * Math.sin(z * 0.21) + 0.04 * Math.sin(z * 0.53);
  for (let z = 0; z <= long; z += 4.6) {
    const y = deck(z);
    for (const side of [-1.35, 1.35]) {
      const lean = r(-0.22, 0.22),
        top = r() < 0.4 ? r(0.7, 1.2) : 0.12;
      beam([side + lean, SEA - 2, -z + r(-0.2, 0.2)], [side, y + top, -z], 0.15);
    }
    beam([-1.75, y - 0.16, -z], [1.75, y - 0.16, -z], 0.1);
    if (z > 6) beam([-1.3, SEA + 0.2, -z], [1.3, y - 0.3, -z], 0.055);
  }
  // planks. Some are missing, some are loose
  const step = fine ? 0.34 : 1.15;
  for (let z = -0.6; z < long + 0.8; z += step) {
    if (r() < 0.045) continue;
    const wide = 3.1 + r(-0.18, 0.18);
    list.push(
      dress(
        new THREE.BoxGeometry(wide, 0.06, step - 0.05)
          .rotateY(r(-0.035, 0.035))
          .translate(r(-0.07, 0.07), deck(z) + r(-0.012, 0.012), -z),
        0xb9a184,
        { size: 1, shade: () => 0 + hash(z * 7.7) * 0.4 + 0.75 },
      ),
    );
  }
  // a rope between the posts, and a hut of planks at its end
  const y = deck(long);
  for (const [a, b] of [
    [-1.3, -1.3],
    [1.3, -1.3],
    [-1.3, 1.3],
    [1.3, 1.3],
  ])
    beam([a, y, -long + 2.2 + b], [a, y + 2.25, -long + 2.2 + b], 0.06);
  list.push(
    dress(
      slab(
        [-1.35, y, -long + 0.9],
        [-1.35, y, -long + 3.5],
        [-1.35, y + 2.2, -long + 3.5],
        [-1.35, y + 2.2, -long + 0.9],
      ),
      0x7f8f92,
      { size: 1 },
    ),
  );
  list.push(
    dress(
      slab(
        [1.35, y, -long + 3.5],
        [-1.35, y, -long + 3.5],
        [-1.35, y + 2.2, -long + 3.5],
        [1.35, y + 2.2, -long + 3.5],
      ),
      0x7f8f92,
      { size: 1 },
    ),
  );
  for (const s of [1, -1])
    list.push(
      dress(
        new THREE.BoxGeometry(1.95, 0.07, 3.5).rotateZ(-s * 0.42).translate(s * 0.82, y + 2.55, -long + 2.2),
        0x8a5a3c,
        { size: 1 },
      ),
    );
  kit.scatter({
    ...spots([{ x, z: -from, fixed: true }]),
    far: 330,
    near: -30,
    parts: [[glue(list), coloured('wood_planks', { relief: 1.2 })]],
  });
}

// ------------------------------------------------------------------ the lighthouse on its rock
export async function lighthouse(kit, x, z) {
  const fine = !kit.phone,
    high = 21,
    r = dice(23),
    list = [];
  const wide = y => lerp(2.35, 1.5, Math.pow(y / high, 0.8));
  // the tower in five rings, white and red in turn
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * high,
      b = ((i + 1) / 5) * high;
    const ring = lathe(
      [
        [wide(a), a],
        [wide(lerp(a, b, 0.5)), lerp(a, b, 0.5)],
        [wide(b), b],
      ],
      fine ? 36 : 12,
    );
    list.push([
      ring,
      {
        colour: i % 2 ? 0xc4392c : 0xf3ece0,
        rough: 0.75,
        shade: p => 0.8 + 0.3 * bumps(Math.atan2(p.z, p.x) * 3, p.y * 0.35) - 0.25 * smooth(2, 0, p.y),
      },
    ]);
  }
  const metal = { colour: 0x2c2f33, rough: 0.5 },
    red = { colour: 0xb02a20, rough: 0.4 };
  list.push([
    lathe(
      [
        [1.4, high - 0.4],
        [2.35, high],
        [2.4, high + 0.16],
        [0, high + 0.16],
      ],
      fine ? 36 : 12,
    ),
    { colour: 0xe9e0d0, rough: 0.8 },
  ]);
  const turns = fine ? 24 : 8,
    rail = Array.from({ length: turns + 1 }, (_, i) => [
      Math.cos((i / turns) * TAU) * 2.3,
      high + 1.15,
      Math.sin((i / turns) * TAU) * 2.3,
    ]);
  list.push([pipe(rail, 0.04, 5), metal]);
  for (let i = 0; i < (fine ? 16 : 8); i++) {
    const a = (i / (fine ? 16 : 8)) * TAU;
    list.push([
      rod(
        [Math.cos(a) * 2.3, high + 0.1, Math.sin(a) * 2.3],
        [Math.cos(a) * 2.3, high + 1.15, Math.sin(a) * 2.3],
        0.03,
        0.03,
        4,
      ),
      metal,
    ]);
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    list.push([
      rod(
        [Math.cos(a) * 1.05, high + 0.1, Math.sin(a) * 1.05],
        [Math.cos(a) * 1.05, high + 2.3, Math.sin(a) * 1.05],
        0.05,
        0.05,
        4,
      ),
      red,
    ]);
  }
  list.push([
    lathe(
      [
        [0, high + 0.4],
        [0.5, high + 0.7],
        [0.62, high + 1.2],
        [0.5, high + 1.7],
        [0, high + 2.0],
      ],
      fine ? 18 : 8,
    ),
    { colour: 0xfff0c0, rough: 0.1 },
  ]);
  list.push([
    lathe(
      [
        [1.35, high + 2.25],
        [1.2, high + 2.6],
        [0.75, high + 3.1],
        [0.16, high + 3.4],
        [0.1, high + 3.9],
        [0, high + 4.2],
      ],
      fine ? 28 : 10,
    ),
    red,
  ]);
  // door, windows, and the keeper's house beside it
  for (const [y, a] of [
    [1.1, 3.6],
    [6.4, 3.3],
    [11.5, 3.5],
    [16.2, 3.35],
  ])
    list.push([
      new THREE.BoxGeometry(0.16, y < 2 ? 2.1 : 1.0, y < 2 ? 1.05 : 0.6)
        .rotateY(-a)
        .translate(Math.cos(a) * (wide(y) + 0.02), y, Math.sin(a) * (wide(y) + 0.02)),
      { colour: 0x27313a, rough: 0.4 },
    ]);
  list.push([
    new THREE.BoxGeometry(5, 2.7, 3.6).translate(-0.6, 1.2, 4.6),
    { colour: 0xefe6d6, rough: 0.85, shade: grimy(0, 0.4) },
  ]);
  for (const s of [1, -1])
    list.push([
      new THREE.BoxGeometry(5.6, 0.12, 2.35).rotateX(s * 0.55).translate(-0.6, 3.1, 4.6 + s * 0.95),
      { colour: 0xa8472c, rough: 0.9 },
    ]);
  const tower = join(list).translate(0, 2.6, 0);
  await kit.rest();

  // rocks: a big flat one with smaller ones around it, black where the sea wets them
  const rocks = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      q = i ? 6.5 + 4.5 * r() : 0,
      s = i ? 1.4 + 2.2 * r() : 7.2;
    const rock = bend(new THREE.IcosahedronGeometry(1, fine ? 4 : 2), p => {
      const k =
        0.72 +
        0.34 * bumps(p.x * 1.6 + i * 9, p.z * 1.6 + p.y * 1.3, i) +
        0.16 * bumps(p.x * 4.3 + i, p.z * 4.3 - p.y * 3, i + 5);
      p.set(p.x * k * s, Math.min(p.y * k * s * (i ? 0.75 : 0.62), i ? 9 : 3.4 + 0.25 * k), p.z * k * s);
    });
    rocks.push(
      dress(rock.translate(Math.cos(a) * q, i ? -0.3 : -0.8, Math.sin(a) * q), 0xa8937c, {
        size: 7,
        shade: p => lerp(0.2, 0.95, smooth(0.3, 1.9, p.y + 0.5 * bumps(p.x, p.z))),
      }),
    );
    if (i % 3 === 0) await kit.rest();
  }
  kit.scatter({
    ...spots([{ x, z, y: SEA, fixed: true }]),
    far: 440,
    near: -40,
    parts: [
      [tower, solid],
      [glue(rocks), coloured('rock_grey', { relief: 1.5 })],
    ],
  });
  lamp(kit, x, z, high + SEA + 2.6 + 1.2);
}
// its lamp turns: a glow that swells when it points at us, and two faint beams in the haze
function lamp(kit, x, z, y) {
  const uTurn = { value: 0 };
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    soft({
      adds: true,
      side: THREE.DoubleSide,
      uniforms: { uTurn },
      names: 'uniform float uTurn; varying float vFlash;',
      // the sheet always faces the camera, and it is 44 m wide: room for the beams
      place: `vec3 lamp = (modelMatrix * vec4(0., 0., 0., 1.)).xyz, eye = normalize(cameraPosition - lamp), right = normalize(cross(vec3(0., 1., 0.), eye));
        vec2 way = vec2(cos(uTurn), sin(uTurn)); vFlash = pow(abs(dot(way, normalize(eye.xz))), 60.) * step(0., dot(way, eye.xz) + 2.);
        at = lamp + right * position.x * 44. + vec3(0., position.y * 44., 0.);`,
      look: `vec2 q = (vUv - .5) * 44.; float r = length(q), glow = exp(-r * 1.6) * (3. + 40. * vFlash) + exp(-r * .42) * 3.2 * vFlash;
        return vec4(vec3(1., .86, .55) * glow, 1.);`,
    }),
  );
  glow.position.set(x, y, z);
  glow.frustumCulled = false;
  glow.renderOrder = 20;
  kit.group.add(glow);
  kit.each((at, time) => {
    uTurn.value = time * 0.9;
    const k = Math.round((at + 150 - x) / 760); // the same lighthouse again, a whole coast further on
    glow.position.x = x + k * 760;
    glow.visible = glow.position.x - at < 440 && glow.position.x - at > -30;
  });
}

// ------------------------------------------------------------------ boats out on the water, and gulls
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(0, 0, 0, 'YXZ'),
  AT = V(0, 0, 0),
  ONE = V(1, 1, 1);

export function fishermen(kit, paint, places) {
  const list = hull({ long: 7.4, wide: 1.5, deep: 0.8, bow: 1.1, stern: 0.7 }, 0, false),
    dark = (g, k = 0.4) => list.push(white(spot(g, ...at(400, rows.wood + 70)), k));
  dark(rod([-1.4, 0.4, 0], [-1.4, 3.1, 0], 0.05, 0.04, 4));
  // two men: one stands and pulls the net, one sits
  dark(rod([0.6, 0.5, 0.1], [0.75, 1.55, 0.1], 0.17, 0.2, 5), 0.32);
  dark(new THREE.IcosahedronGeometry(0.16, 1).translate(0.8, 1.86, 0.1), 0.22);
  dark(rod([-2.4, 0.55, -0.1], [-2.3, 1.25, -0.1], 0.2, 0.2, 5), 0.5);
  dark(new THREE.IcosahedronGeometry(0.16, 1).translate(-2.28, 1.52, -0.1), 0.25);
  const put = crowd(kit, [[glue(list), paint]], places.length);
  const flame = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(5, 5).rotateY(-Math.PI / 2),
    soft({
      adds: true,
      side: THREE.DoubleSide,
      look: 'float r = length(vUv - .5) * 5.; return vec4(vec3(1., .62, .22) * (exp(-r * r * 26.) * 40. + exp(-r * 3.4) * 2.4), 1.);',
    }),
    places.length,
  );
  flame.frustumCulled = false;
  kit.group.add(flame);
  kit.each((x, time) => {
    places.forEach((p, i) => {
      const at = p.x + Math.round((x + 200 - p.x) / 760) * 760;
      AT.set(at, SEA - 0.12 + 0.16 * Math.sin(time * 0.9 + i * 2), p.z);
      Q.setFromEuler(E.set(0.06 * Math.sin(time * 1.1 + i * 3), p.turn, 0.05 * Math.sin(time * 0.8 + i)));
      put(i, M.compose(AT, Q, ONE));
      AT.set(-1.4, 3.15, 0)
        .applyQuaternion(Q)
        .add(TMP.set(at, SEA - 0.12 + 0.16 * Math.sin(time * 0.9 + i * 2), p.z));
      flame.setMatrixAt(i, M.makeTranslation(AT.x, AT.y, AT.z));
    });
    flame.instanceMatrix.needsUpdate = true;
  });
}
const TMP = V(0, 0, 0);

export function gulls(kit, many) {
  const fine = !kit.phone,
    white_ = { colour: 0xf4f1ec, rough: 0.8 },
    grey = { colour: 0x9aa0a8, rough: 0.8 },
    body = join([
      [
        loft(
          [
            [-0.3, 0.02, 0, 0.012, 0.05],
            [-0.2, 0.01, 0, 0.03, 0.05],
            [-0.03, 0, 0, 0.07, 0.075],
            [0.12, 0.01, 0, 0.055, 0.055],
            [0.2, 0.03, 0, 0.04, 0.038],
            [0.26, 0.025, 0, 0.012, 0.012],
          ],
          fine ? 10 : 5,
        ),
        white_,
      ],
      [rod([0.25, 0.025, 0], [0.34, 0.01, 0], 0.012, 0.004, 4), { colour: 0xe08a20, rough: 0.5 }],
    ]);
  // one wing: an inner part, and a pointed outer one with a black tip. Seen from both sides
  const wing = join([
    [slab([0.1, 0, 0.03], [-0.09, 0, 0.03], [-0.08, 0.07, 0.36], [0.12, 0.07, 0.36]), grey],
    [slab([0.12, 0.07, 0.36], [-0.08, 0.07, 0.36], [-0.17, 0.03, 0.72], [-0.02, 0.03, 0.7]), grey],
    [
      slab([-0.02, 0.03, 0.7], [-0.17, 0.03, 0.72], [-0.24, 0.0, 0.86], [-0.2, 0.0, 0.86]),
      { colour: 0x1a1a1c, rough: 0.8 },
    ],
  ]);
  const feathers = solid.clone();
  feathers.onBeforeCompile = solid.onBeforeCompile;
  feathers.customProgramCacheKey = solid.customProgramCacheKey;
  feathers.side = THREE.DoubleSide;
  const putBody = crowd(kit, [[body, solid]], many),
    putWing = crowd(kit, [[wing, feathers]], many * 2),
    BIG = V(1.6, 1.6, 1.6);
  const turn = new THREE.Quaternion(),
    flap = new THREE.Quaternion(),
    X = V(1, 0, 0),
    Y = V(0, 1, 0);
  kit.each((x, time) => {
    for (let i = 0; i < many; i++) {
      const r = n => hash(i * 7.7 + n),
        wide = 5 + 9 * r(1),
        speed = (0.34 + 0.2 * r(2)) * (r(3) < 0.5 ? 1 : -1),
        a = time * speed + r(4) * TAU,
        far = 32 + 60 * r(5);
      AT.set(
        x + far + Math.cos(a) * wide,
        7.5 + 6 * r(6) + 1.2 * Math.sin(time * 0.5 + i),
        -9.5 - wide * 0.9 - 9 * r(7) + Math.sin(a) * wide * 0.9,
      );
      turn.setFromEuler(E.set(Math.sign(speed) * 0.35, -a - (Math.sign(speed) * Math.PI) / 2, 0.05));
      putBody(i, M.compose(AT, turn, BIG));
      const beat = smooth(0.1, 0.6, Math.sin(time * 0.55 + i * 1.7)), // they flap for a while, then they glide
        up = 0.12 + beat * 0.62 * Math.sin(time * 9 + i * 2);
      Q.copy(turn).multiply(flap.setFromAxisAngle(X, -up));
      putWing(i * 2, M.compose(AT, Q, BIG));
      Q.copy(turn).multiply(flap.setFromAxisAngle(Y, Math.PI)).multiply(flap.setFromAxisAngle(X, -up));
      putWing(i * 2 + 1, M.compose(AT, Q, MIRRORED));
    }
  });
}
const MIRRORED = V(-1.6, 1.6, 1.6);

// ------------------------------------------------------------------ the capes in the haze
// Each is a long flat shape that stands upright, far ahead. They go along with the rider and never come nearer
export function capes(kit) {
  const pos = [],
    col = [],
    idx = [],
    c = new THREE.Color();
  // from, to: in degrees to the right of the road; away: metres; high: of its top
  const LAND = [
    { from: -9, to: 26, away: 3900, high: 120, colour: 0x4a5a58 },
    { from: -3.5, to: 40, away: 2500, high: 120, colour: 0x3e5042 },
    { from: 2.5, to: 60, away: 1500, high: 95, colour: 0x33452c },
    { from: 9, to: 75, away: 800, high: 62, colour: 0x2f4222 },
  ];
  LAND.forEach(({ from, to, away, high, colour }, n) => {
    const steps = kit.phone ? 40 : 110,
      first = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        a = (lerp(from, to, t) * Math.PI) / 180,
        x = Math.cos(a) * away,
        z = Math.sin(a) * away,
        u = (t * (to - from) * away) / 57 / high;
      const top =
        high *
          smooth(-0.02, 0.22, t) *
          (0.35 +
            0.5 * bumps(u * 0.5, n * 7) +
            0.24 * bumps(u * 1.4, n * 7 + 3) +
            0.09 * bumps(u * 5, n * 3)) +
        1;
      pos.push(x, SEA - 4, z, x, SEA + top * 0.35, z, x, SEA + top, z);
      for (const k of [1.25, 0.95, 0.75]) {
        c.set(colour).multiplyScalar(k * (0.85 + 0.3 * bumps(u * 3, n)));
        col.push(c.r, c.g, c.b);
      }
      if (i)
        for (const j of [0, 1]) {
          const q = first + i * 3 + j;
          idx.push(q - 3, q, q - 2, q, q + 1, q - 2);
        }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, () => [-0.6, 0.8, 0]).flat(), 3),
  );
  g.setIndex(idx);
  const land = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }),
    parts = kit.stack ? [[melt([[g, land]], kit.stack).solid, kit.stack.solid]] : [[g, land]];
  for (const [shape, material] of parts) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.frustumCulled = false;
    kit.group.add(mesh);
    kit.each(x => {
      mesh.position.x = x;
    });
  }
}
