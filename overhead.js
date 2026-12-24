/*
  overhead.js: what you slide under. Something hangs between two poles, and below 1.45 m there is nothing but air, so
  that everybody sees from far away where to go: washed cloth, a warning sign, a bar of bamboo, a fishing net, flags.

  Whatever hangs moves in the wind: at the rope it is fixed, at its lower edge it is loose (the attribute aLoose).
*/
import * as THREE from './three.module.min.js';
import { V, box, canvas, fewer, lathe } from './shapes.js';
import { shared, sway } from './kit.js';
import { cards, leafy } from './plants.js';
import {
  IRON,
  ROPE,
  STEEL,
  bumps,
  crop,
  dice,
  grime,
  group,
  join,
  mesh,
  painted,
  pipe,
  scratches,
  shapeOf,
  solid,
  spot,
} from './parts.js';
import { TAU, hash, lerp, smooth } from './sums.js';

const TOP = 2.34, // the rope
  BOTTOM = 1.47, // nothing hangs lower than this
  SIDE = 1.12; // the poles stand this far from the middle of the lane
const X = 0.15; // half-way through the 0.3 m that such an obstacle is deep

// ------------------------------------------------------------------ poles, ropes and hanging things
const STRAW = [0xc2a05c, 0xb08d4c, 0xcdb272, 0x9d8a4a];

// a bamboo cane: a ring at every joint, where it is a little thicker
function cane(from, to, thick, colour = STRAW[0]) {
  const a = V(...from),
    b = V(...to),
    long = a.distanceTo(b),
    joints = Math.max(2, Math.round(long / 0.31)),
    points = [],
    radii = [];
  for (let i = 0; i <= joints; i++)
    for (const [step, fat] of [
      [-0.02, 1],
      [0, 1.13],
      [0.02, 0.98],
    ]) {
      const t = i / joints + step / long;
      if (t < 0 || t > 1) continue;
      points.push(a.clone().lerp(b, t).toArray());
      radii.push(thick * fat * lerp(1, 0.88, t));
    }
  return [pipe(points, radii, 9), { colour, rough: 0.5 }];
}
// a tin filled with concrete, which keeps a pole upright
const foot = z => [
  [
    lathe(
      [
        [0.15, 0],
        [0.158, 0.012],
        [0.15, 0.03],
        [0.15, 0.225],
        [0.157, 0.24],
        [0.146, 0.245],
        [0.14, 0.2],
        [0, 0.215],
      ],
      16,
    ).translate(X, 0, z),
    { colour: 0x7f8a86, rough: 0.55, metal: 0.4, shade: p => 0.6 + 0.4 * smooth(0, 0.2, p.y) },
  ],
];
// two canes in their tins
const poles = (thick = 0.027) =>
  [-1, 1].flatMap(s => [
    cane([X, 0.05, s * SIDE], [X + 0.015 * s, 2.5, s * (SIDE - 0.02)], thick, STRAW[s > 0 ? 0 : 1]),
    ...foot(s * SIDE),
  ]);
// a few turns of rope round something. at: where; along: the way the turns follow one another
function lashing(at, along, thick, turns = 4) {
  const way = V(...along).normalize(),
    across = (Math.abs(way.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).cross(way).normalize(),
    up = way.clone().cross(across);
  const points = Array.from({ length: turns * 8 + 1 }, (_, i) => {
    const a = (i / 8) * TAU;
    return V(...at)
      .addScaledVector(way, (i / (turns * 8) - 0.5) * turns * 0.017)
      .addScaledVector(across, Math.cos(a) * thick)
      .addScaledVector(up, Math.sin(a) * thick)
      .toArray();
  });
  return [pipe(points, 0.0085, 4, false), ROPE];
}
// how far a rope hangs down between the poles. t: from 0 to 1, from one pole to the other
const sag = (t, deep) => TOP - deep * 4 * t * (1 - t);
const rope = (deep, thick = 0.008) =>
  pipe(
    Array.from({ length: 9 }, (_, i) => [X, sag(i / 8, deep), lerp(-SIDE, SIDE, i / 8)]),
    thick,
    5,
  );

// a sheet of cells x rows small squares. at(u, v): where its point is, u from left to right, v from bottom to top.
// loose(v): how freely it swings there. shade(u, v): how much light reaches it
function sheet(cells, rows, at, { loose = v => (1 - v) ** 1.5, shade = () => 1 } = {}) {
  cells = fewer(cells, 2);
  rows = fewer(rows, 2);
  const pos = [],
    uv = [],
    idx = [],
    colour = [],
    free = [];
  for (let k = 0; k <= rows; k++)
    for (let i = 0; i <= cells; i++) {
      const u = i / cells,
        v = k / rows,
        s = shade(u, v);
      pos.push(...at(u, v));
      uv.push(u, v);
      colour.push(s, s, s);
      free.push(loose(v));
    }
  for (let k = 0; k < rows; k++)
    for (let i = 0; i < cells; i++) {
      const a = k * (cells + 1) + i,
        b = a + cells + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = shapeOf(pos, uv, idx);
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.setAttribute('aLoose', new THREE.Float32BufferAttribute(free, 1));
  return g.toNonIndexed();
}
// cloth, paper and nets: both sides can be seen
function hanging(picture, wind, more = {}) {
  const material = new THREE.MeshStandardMaterial({
    map: picture,
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.85,
    ...more,
  });
  return sway(material, wind, true);
}

// ------------------------------------------------------------------ washed cloth on a line
// three saris side by side: small flowers all over, and a broad border along the lower edge
const SARIS = [
  { cloth: '#8e1230', gold: '#e2a83a', flower: '#f0c86a', band: '#4f0a22' },
  { cloth: '#0f7a80', gold: '#f2d9a0', flower: '#e9f1e6', band: '#c2412d' },
  { cloth: '#e39a12', gold: '#8c1d4f', flower: '#a3261f', band: '#8c1d4f' },
];
function flower(g, x, y, r, petals = 6) {
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42, r * 0.24, a, 0, TAU);
    g.fill();
  }
  g.beginPath();
  g.arc(x, y, r * 0.22, 0, TAU);
  g.fill();
}
function sariPicture() {
  return canvas(1536, 512, (g, w, h) => {
    const r = dice(11),
      wide = w / 3;
    SARIS.forEach(({ cloth, gold, flower: petal, band }, k) => {
      g.save();
      g.beginPath();
      g.rect(k * wide, 0, wide, h);
      g.clip();
      g.translate(k * wide, 0);
      g.fillStyle = cloth;
      g.fillRect(0, 0, wide, h);
      g.fillStyle = petal;
      for (let row = 0; row < 7; row++)
        for (let i = 0; i < 9; i++) flower(g, 30 + i * 64 + (row % 2) * 32, 26 + row * 52, 11);
      // the border: a dark band, gold lines, a row of big flowers and a row of leaves
      g.fillStyle = band;
      g.fillRect(0, 372, wide, 140);
      g.fillStyle = gold;
      for (const [y, thick] of [
        [366, 8],
        [380, 3],
        [470, 3],
        [480, 10],
        [500, 4],
      ])
        g.fillRect(0, y, wide, thick);
      for (let i = 0; i < 9; i++) {
        flower(g, 32 + i * 64, 426, 25, 8);
        g.beginPath();
        g.ellipse(64 + i * 64, 426, 6, 24, 0, 0, TAU);
        g.fill();
      }
      // the threads of the weave, and where the sun has bleached it
      for (let i = 0; i < 500; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r(0.01, 0.05)})`;
        if (r() < 0.5) g.fillRect(0, r(0, h), wide, r(1, 3));
        else g.fillRect(r(0, wide), 0, r(1, 3), h);
      }
      g.restore();
    });
  });
}
const saris = () => shared('saris', () => hanging(sariPicture(), 0.075));
function cloth(look) {
  const deep = 0.07,
    parts = [];
  // [which sari, from, to (along the rope, 0 to 1)]
  const line = look
    ? [
        [1, 0.03, 0.36],
        [2, 0.37, 0.66],
        [0, 0.67, 0.97],
      ]
    : [
        [0, 0.03, 0.4],
        [2, 0.41, 0.68],
        [1, 0.69, 0.97],
      ];
  line.forEach(([kind, from, to], n) => {
    const folds = 4 + n,
      fold = u => Math.sin(u * folds * TAU + n * 2 + look);
    for (const back of [0, 1]) {
      // it is thrown over the rope: one half in front of it, a shorter one behind
      const low = back ? BOTTOM + 0.13 + 0.05 * n : BOTTOM + 0.02 * Math.sin(n * 3 + look);
      const at = (u, v) => {
        const t = lerp(from, to, u),
          top = sag(t, deep) + 0.012,
          open = smooth(1, 0.55, v);
        const x = X + (back ? 1 : -1) * (0.006 + 0.03 * smooth(1, 0.8, v)) + 0.035 * open * fold(u);
        return [x, lerp(low + 0.012 * fold(u), top, v), lerp(-SIDE, SIDE, t + 0.006 * open * fold(u + 0.2))];
      };
      const g = sheet(24, 6, at, {
        shade: (u, v) => 0.8 + 0.2 * (back ? 1 : -1) * -fold(u) * smooth(1, 0.7, v),
      });
      parts.push(crop(g, kind / 3 + 0.002, 0, (kind + 1) / 3 - 0.002, 1));
    }
  });
  const bits = [...poles(), [rope(deep), ROPE]];
  for (const s of [-1, 1]) bits.push(lashing([X, TOP, s * SIDE], [0, 1, 0], 0.036, 3));
  // wooden pegs
  for (const [, from, to] of line)
    for (const t of [from + 0.02, to - 0.02]) {
      const z = lerp(-SIDE, SIDE, t);
      bits.push([
        box(X - 0.024, X + 0.02, sag(t, deep) - 0.045, sag(t, deep) + 0.03, 0.016, 0.004).translate(0, 0, z),
        { colour: 0xd8b98a, rough: 0.8 },
      ]);
    }
  return group(mesh(THREE.mergeGeometries(parts), saris()), mesh(join(bits), solid));
}

// ------------------------------------------------------------------ a warning sign on two steel posts
function signPicture() {
  return canvas(1024, 400, (g, w, h) => {
    const r = dice(12),
      yellow = '#eab018',
      black = '#191613';
    g.fillStyle = yellow;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = black;
    g.lineWidth = 14;
    g.strokeRect(20, 20, w - 40, h - 40);
    // an arrow pointing down on either side
    g.fillStyle = black;
    for (const x of [150, w - 150]) {
      g.beginPath();
      for (const [dx, y] of [
        [-32, 70],
        [32, 70],
        [32, 195],
        [84, 195],
        [0, 330],
        [-84, 195],
        [-32, 195],
      ])
        g.lineTo(x + dx, y);
      g.fill();
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 150px Hind, "Trebuchet MS", sans-serif';
    g.fillText('LOW', w / 2, 140, 440);
    g.font = '700 84px Hind, "Trebuchet MS", sans-serif';
    g.fillText('GO UNDER', w / 2, 278, 440);
    scratches(g, w, h, r, 70, '240,232,205', 60);
    scratches(g, w, h, r, 50, '40,30,22', 60);
    grime(g, w, h, r, 220);
  });
}
function sign() {
  const plain = g => spot(g, 0.5, 0.99),
    low = BOTTOM,
    high = 2.3,
    bits = [];
  const board = new THREE.BoxGeometry(0.03, high - low, 2.06).translate(X - 0.03, (high + low) / 2, 0),
    uv = board.attributes.uv;
  // only the side towards the rider has the picture (it is the second of the six sides of a box)
  for (let i = 0; i < uv.count; i++) if (i < 4 || i > 7) uv.setXY(i, 0.5, 0.99);
  const steel = [board];
  for (const s of [-1, 1]) {
    const z = s * SIDE;
    steel.push(
      plain(
        pipe(
          [
            [X, 0.03, z],
            [X, 2.42, z],
          ],
          0.03,
          10,
        ),
      ),
    );
    steel.push(
      plain(
        pipe(
          [
            [X - 0.33, 0.03, z],
            [X + 0.33, 0.03, z],
          ],
          0.024,
          8,
        ),
      ),
    );
    steel.push(
      plain(
        pipe(
          [
            [X - 0.26, 0.04, z],
            [X, 0.42, z],
            [X + 0.26, 0.04, z],
          ],
          0.014,
          6,
        ),
      ),
    );
    for (const y of [low + 0.12, high - 0.12]) {
      bits.push([
        pipe(
          [
            [X - 0.05, y, z - s * 0.07],
            [X - 0.045, y, z + s * 0.045],
          ],
          0.012,
          6,
        ),
        IRON,
      ]);
      bits.push([new THREE.SphereGeometry(0.014, 7, 5).translate(X - 0.05, y, z - s * 0.17), STEEL]);
    }
    // a sandbag over the foot
    const bag = new THREE.SphereGeometry(1, 12, 8).scale(0.17, 0.075, 0.12);
    bits.push([
      bag.translate(X + 0.12, 0.07, z),
      { colour: 0x9a865c, rough: 1, shade: p => 0.65 + 2.5 * p.y },
    ]);
  }
  return group(
    mesh(join(steel.map(g => [g, {}])), painted(shared('sign', signPicture))),
    mesh(join(bits), solid),
  );
}

// ------------------------------------------------------------------ a barrier of lashed bamboo, with leaves still on it
function bamboo(look) {
  const r = dice(13 + look),
    parts = [...poles(0.036)],
    twigs = [];
  const bars = [
    [1.55, 0.05, 0.03],
    [1.9, 0.03, -0.03],
    [2.27, 0.032, 0.02],
  ];
  bars.forEach(([y, thick, tilt], i) => {
    const x = X - 0.055,
      end = SIDE + r(0.05, 0.14);
    // the lowest one is painted red and white, like the barrier of a check post
    const pieces = i ? 1 : 7,
      along = k => [x, y + tilt * ((2 * k) / pieces - 1), end * ((2 * k) / pieces - 1)];
    for (let k = 0; k < pieces; k++)
      parts.push(
        cane(along(k), along(k + 1), thick, i ? STRAW[(i + 1 + look) % 4] : k % 2 ? 0xe9e3d6 : 0xc22a1c),
      );
    for (const s of [-1, 1]) parts.push(lashing([X - 0.028, y + tilt * s, s * SIDE], [0.2, 1, 0.5], 0.06, 4));
  });
  // two thin ones across, tied where they meet the bar in the middle
  for (const s of [-1, 1])
    parts.push(cane([X - 0.1, 1.5, s * 0.98], [X - 0.095, 2.3, s * 0.12], 0.019, STRAW[s > 0 ? 3 : 2]));
  for (const z of [-0.55, 0.55]) parts.push(lashing([X - 0.08, 1.9, z], [0, 0.4, 1], 0.045, 3));
  // leaves that nobody has cut off
  for (let i = 0; i < 9; i++) {
    const z = r(-1.05, 1.05),
      high = i % 3;
    twigs.push({
      at: V(X - 0.07, bars[high][0], z),
      dir: V(r(-0.7, 0.2), high ? r(0.1, 0.6) : r(0.15, 0.4), r(-0.8, 0.8)),
      face: V(-1, 0.5, r(-0.3, 0.3)),
      length: r(0.3, 0.44),
      width: 0.34,
      droop: 0.15,
      steps: 2,
      crop: i % 2 ? [1, 0, 0, 1] : [0, 0, 1, 1],
    });
  }
  return group(
    mesh(join(parts), solid),
    mesh(cards(twigs), leafy('bamboo_branch', { wind: 0.03, tint: 0xd8dc9a })),
  );
}

// ------------------------------------------------------------------ a fishing net, hung up to dry
function netPicture() {
  return canvas(
    512,
    512,
    (g, w) => {
      const n = 8,
        step = w / n;
      g.clearRect(0, 0, w, w);
      g.lineCap = 'round';
      for (const [colour, thick, shift] of [
        ['#0d4a4c', 13, 2],
        ['#3fa79f', 9, 0],
      ]) {
        g.strokeStyle = colour;
        g.lineWidth = thick;
        for (let i = -n; i <= 2 * n; i++)
          for (const s of [1, -1]) {
            g.beginPath();
            g.moveTo(i * step + shift, shift);
            g.lineTo(i * step + s * w + shift, w + shift);
            g.stroke();
          }
      }
      // the knots
      g.fillStyle = '#7ccac0';
      for (let i = 0; i <= n; i++)
        for (let k = 0; k <= 2 * n; k++) {
          g.beginPath();
          g.arc(i * step + (k % 2) * step * 0.5, k * step * 0.5, 8, 0, TAU);
          g.fill();
        }
    },
    { repeat: [1, 1] },
  );
}
const netting = () =>
  shared('netting', () => hanging(netPicture(), 0.06, { alphaTest: 0.35, alphaToCoverage: true }));
function net(look) {
  const deep = 0.1,
    layers = [],
    bits = [...poles(0.032), [rope(deep, 0.014), { ...ROPE, colour: 0xd9742a }]];
  const lower = t => BOTTOM + 0.05 + 0.05 * Math.sin(t * 7 + look * 2) ** 2;
  for (const back of [0, 1]) {
    const fold = u => Math.sin(u * 21 + back * 2 + look) * 0.6 + Math.sin(u * 47 + back) * 0.4;
    const at = (u, v) => {
      const t = lerp(0.02, 0.98, u);
      return [
        X + (back ? 0.03 : -0.02) + 0.035 * fold(u) * smooth(1, 0.6, v),
        lerp(lower(t) + back * 0.06, sag(t, deep), v),
        lerp(-SIDE, SIDE, t),
      ];
    };
    // gathered in folds: more net than there is width
    layers.push(crop(sheet(26, 5, at, { shade: u => 0.85 + 0.2 * fold(u) }), 0, 0, 5.2, 1.7));
  }
  // floats along the lower edge, and one coil of rope over a pole
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9,
      float = lathe(
        [
          [0, -0.05],
          [0.03, -0.045],
          [0.042, 0],
          [0.03, 0.045],
          [0, 0.05],
        ],
        10,
      ).rotateX(Math.PI / 2 + 0.2 * Math.sin(i * 5));
    bits.push([
      float.translate(X - 0.03, lower(t) - 0.01, lerp(-SIDE, SIDE, t)),
      { colour: i % 3 ? 0xe2601c : 0xefe6d2, rough: 0.45 },
    ]);
  }
  const edge = Array.from({ length: 13 }, (_, i) => [X - 0.03, lower(i / 12), lerp(-SIDE, SIDE, i / 12)]);
  bits.push([pipe(edge, 0.009, 5), { ...ROPE, colour: 0x2d6f8c }]);
  for (let i = 0; i < 4; i++) {
    const coil = new THREE.TorusGeometry(0.11 + 0.008 * i, 0.011, 5, 18)
      .scale(1, 1.5, 1)
      .rotateY(Math.PI / 2);
    bits.push([
      coil.translate(X - 0.05 - 0.008 * i, 1.98 - 0.012 * i, SIDE),
      { ...ROPE, colour: i % 2 ? 0xb7a274 : 0xa58d5c },
    ]);
  }
  return group(mesh(THREE.mergeGeometries(layers), netting()), mesh(join(bits), solid));
}

// ------------------------------------------------------------------ rows of small flags in the five colours of the mountains
const FLAGS = ['#1f55b5', '#ece6d8', '#c4241c', '#1d8040', '#efb315'];
function flagPicture() {
  return canvas(1280, 256, (g, w, h) => {
    const r = dice(14),
      size = w / FLAGS.length;
    FLAGS.forEach((colour, k) => {
      g.save();
      g.beginPath();
      g.rect(k * size, 0, size, h);
      g.clip();
      g.translate(k * size, 0);
      g.fillStyle = colour;
      g.fillRect(0, 0, size, h);
      // printed from a wooden block: a frame, a wheel in the middle, a cloud in every corner
      g.strokeStyle = g.fillStyle = 'rgba(20,16,24,.62)';
      g.lineWidth = 5;
      g.strokeRect(20, 20, size - 40, h - 40);
      g.lineWidth = 3;
      g.strokeRect(30, 30, size - 60, h - 60);
      g.lineWidth = 6;
      for (const q of [52, 20]) {
        g.beginPath();
        g.arc(size / 2, h / 2, q, 0, TAU);
        g.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        g.beginPath();
        g.moveTo(size / 2 + Math.cos(a) * 20, h / 2 + Math.sin(a) * 20);
        g.lineTo(size / 2 + Math.cos(a) * 64, h / 2 + Math.sin(a) * 64);
        g.stroke();
      }
      for (const [x, y] of [
        [54, 54],
        [size - 54, 54],
        [54, h - 54],
        [size - 54, h - 54],
      ])
        flower(g, x, y, 17, 5);
      // bleached and frayed
      for (let i = 0; i < 90; i++) {
        g.fillStyle = `rgba(255,250,235,${r(0.01, 0.09)})`;
        g.fillRect(r(0, size), 0, r(1, 5), h);
      }
      g.restore();
    });
  });
}
const bunting = () => shared('bunting', () => hanging(flagPicture(), 0.11));
function flags(look) {
  const cloths = [],
    bits = [...poles(0.03)],
    rows = [
      [2.36, 0.05],
      [2.08, 0.06],
      [1.8, 0.04],
    ],
    each = 9;
  rows.forEach(([y, deep], k) => {
    const height = t => y - deep * 4 * t * (1 - t),
      x = X + (k - 1) * 0.05;
    const string = Array.from({ length: 9 }, (_, i) => [x, height(i / 8), lerp(-SIDE, SIDE, i / 8)]);
    bits.push([pipe(string, 0.006, 4), { colour: 0xcfc6b4, rough: 1 }]);
    for (let i = 0; i < each; i++) {
      const n = i + k * 3 + look * 2,
        from = (i + 0.06) / each,
        to = (i + 0.94) / each,
        turned = 0.05 * (hash(n * 3.3 + k) - 0.5),
        tall = 0.27;
      const at = (u, v) => {
        const t = lerp(from, to, u),
          curl = (1 - v) * (0.05 * Math.sin(u * 5 + n) + turned);
        return [x + curl - 0.004, height(t) - (1 - v) * tall, lerp(-SIDE, SIDE, t)];
      };
      const g = sheet(4, 3, at, { shade: (u, v) => 0.85 + 0.25 * bumps(u * 3 + n, v * 2, k) });
      cloths.push(crop(g, (n % 5) / 5 + 0.002, 0, ((n % 5) + 1) / 5 - 0.002, 1));
    }
  });
  for (const s of [-1, 1]) for (const [y] of rows) bits.push(lashing([X, y, s * SIDE], [0, 1, 0], 0.036, 2));
  return group(mesh(THREE.mergeGeometries(cloths), bunting()), mesh(join(bits), solid));
}

export const OVERHEAD = {
  cloth: { looks: 2, build: cloth },
  sign: { looks: 1, build: sign },
  bamboo: { looks: 2, build: bamboo },
  net: { looks: 2, build: net },
  flags: { looks: 2, build: flags },
};
