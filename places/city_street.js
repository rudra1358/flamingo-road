/*
  city_street.js: everything in the old city that is neither a house nor a landmark.

    the edge of the road     kerb, poles with cables, bunting across the street
    on the houses            signs, awnings, air conditioners, drain pipes, water tanks, washing
    on the pavement          scooters, bicycles, handcarts with fruit, a resting cow, rope beds, boxes, drums, boards
    in the air               kites, pigeons, steam over the tea stalls
    behind the rows          the roofs of the rest of the city

  All of them are functions that put their pieces into a Model (see city_tools.js).
*/
import * as THREE from '../three.module.min.js';
import { loft } from '../shapes.js';
import { soft } from '../soft.js';
import { TAU, hash, lerp } from '../sums.js';
import { dice } from '../parts.js';
import { points } from './city_tools.js';
import { SIGNS } from './city_paint.js';

const STEEL = { tint: 0x8d8f90, rough: 0.45, metal: 0.6 },
  BLACK = { tint: 0x1c1b1a, rough: 0.85 },
  STICK = { cell: 'wood', tint: 0x8a6a48 };
const PAPER = [0xc9563a, 0xdba43a, 0xb8506c, 0x5f9468, 0x4f82a8, 0xeadfc4]; // the colours of paper flags and kites

// ------------------------------------------------------------------ the edge of the road
// the kerb: stones one metre long, painted yellow and black by turns. z = 0 is the edge towards the pavement
export function kerb(m) {
  for (let i = 0; i < 8; i++) {
    const y = 0.15 - 0.03 * hash(i * 3.1),
      paint = { cell: 'lime', tint: i % 2 ? 0xe3ab2c : 0x37322c };
    m.moulding(i - 4, i - 3.02, [y, 0, y, 0.19, y - 0.04, 0.24, -0.25, 0.25], paint, [1, 0.95, 0.7], false);
  }
}
// a rope or a cable from a to b that hangs down by sag in the middle, in n pieces: [x, y, z, x, y, z, ...]
export function hanging(a, b, sag, n) {
  const line = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    line.push(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - 4 * sag * t * (1 - t), lerp(a[2], b[2], t));
  }
  return line;
}
export function cable(m, a, b, sag, thick = 0.012) {
  const look = { tint: 0x141312, rough: 0.8 };
  if (m.far) return m.pipe(hanging(a, b, sag, 3), thick * 2, 3, look);
  m.pipe(hanging(a, b, sag, m.fine ? 10 : 5), m.fine ? thick : thick * 1.5, 3, look);
}
// a string of paper flags
export function bunting(m, a, b, sag, seed) {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]),
    n = Math.round(long / (m.fine ? 0.4 : 0.55)),
    at = points(3, hanging(a, b, sag, n)),
    deep = m.fine ? 0.36 : 0.44;
  m.pipe(hanging(a, b, sag, Math.ceil(n / 3)), 0.008, 3, { tint: 0xd8cfb8 });
  for (let i = 0; i < n; i++) {
    const [p, q] = [at[i], at[i + 1]],
      tip = [(p[0] + q[0]) / 2 + 0.05, (p[1] + q[1]) / 2 - deep, (p[2] + q[2]) / 2],
      tint = PAPER[Math.floor(hash(seed + i * 1.37) * PAPER.length)];
    m.quad(tip, tip, q, p, { tint, loose: [0.9, 0.1] });
    m.quad(tip, tip, p, q, { tint, loose: [0.9, 0.1] });
  }
}
// a pole of concrete with a street lamp, and a box where too many cables end
export function pole(m, x, z) {
  if (m.far) return m.pillar(x, z, 0.11, 0.1, 8.7, { cell: 'concrete', tint: 0xcfc6b4 });
  m.at(x, 0.1, z, 0, () => {
    m.turned(0, 0, [0.15, 0, 0.09, 8.6], m.fine ? 8 : 4, { cell: 'concrete', tint: 0xcfc6b4 }, [0.8, 1]);
    m.block(-0.75, 0.75, 7.9, 8.0, -0.05, 0.05, { cell: 'wood', tint: 0x6b5a48 }, 'fklrtb');
    m.block(-0.2, 0.2, 4.6, 5.3, 0.1, 0.32, { cell: 'cooler', tint: 0x9aa39a }, 'flrtb', [0.7, 0, 1, 1]);
    m.pipe([0, 6.8, 0, 0, 7.2, 0.5, 0, 7.25, 1], 0.03, m.fine ? 5 : 3, STEEL);
    m.block(-0.1, 0.1, 7.16, 7.28, 0.9, 1.4, STEEL, 'fklrtb');
  });
}

// ------------------------------------------------------------------ on the houses
// a sign over a shop, leaning forwards a little. i: its number in SIGNS
function sign(m, i, wide, y, z) {
  const look = { cell: 'sign' + i, rough: 0.5 },
    [x, high] = [wide / 2, wide / 4.2];
  m.at(0, y, z, 0, () => m.block(-x, x, 0, high, 0, 0.09, look, m.far ? 'f' : 'flrtb'), { tip: 0.13 });
}
// a small sign that stands out from the wall. It can be read from both sides
function flag(m, i, x, y, z) {
  const look = { cell: 'flag' + i, rough: 0.5 },
    [near, far, high] = [0.15, 0.9, 1.05];
  m.at(x, y, z, 0, () => {
    if (!m.far) m.block(-0.04, 0.04, 0, high, near, far, { tint: 0x2c2a28, shade: 0.7 }, 'ftb');
    m.quad([-0.045, 0, near], [-0.045, 0, far], [-0.045, high, far], [-0.045, high, near], look);
    m.quad([0.045, 0, far], [0.045, 0, near], [0.045, high, near], [0.045, high, far], look);
    if (m.far) return;
    for (const y of [0.2, 0.85]) m.block(-0.015, 0.015, y, y + 0.03, -0.1, near, BLACK, 'lrt');
  });
}
// striped cloth on two poles over a shop. It sags between its seams. cell: which cloth
function awning(m, cell, wide, y, z, deep) {
  const n = m.fine ? 6 : 1,
    low = y - deep * 0.42,
    out = z + deep;
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map(q => ({ x: wide * (q / n - 0.5), sink: q % n && q % 2 ? 0.05 : 0 })),
      crop = [i / n, 0, (i + 1) / n, 1],
      p = [a.x, low - a.sink, out],
      q = [b.x, low - b.sink, out],
      top = [b, a].map(({ x, sink }) => [x, y - sink, z]);
    m.quad(p, q, ...top, { cell, loose: [0.25, 0] }, crop);
    m.quad(q, p, top[1], top[0], { cell, shade: 0.5, loose: [0.25, 0] }, crop);
    m.quad(
      [a.x, low - 0.26, out + 0.02],
      [b.x, low - 0.26, out + 0.02],
      q,
      p,
      { cell, loose: [0.5, 0.25] },
      crop,
    );
  }
  if (m.far) return;
  for (const x of [0.05 - wide / 2, wide / 2 - 0.05])
    m.pipe([x, 0, out - 0.06, x, low, out - 0.03], 0.022, m.fine ? 5 : 3, { tint: 0x6d675e });
}
// the outer half of an air conditioner, with the pipe that drips onto the pavement
function cooler(m, x, y, z) {
  m.block(x - 0.42, x + 0.42, y, y + 0.56, z + 0.08, z + 0.42, { cell: 'cooler', rough: 0.6 }, 'flrtb');
  for (const px of [x - 0.3, x + 0.3])
    m.block(px - 0.015, px + 0.015, y - 0.05, y, z, z + 0.42, STEEL, 'flrb');
  const hose = [x + 0.3, y + 0.1, z + 0.12, x + 0.36, y - 0.3, z + 0.03, x + 0.36, y - 2.2, z + 0.03];
  if (m.fine) m.pipe(hose, 0.012, 4, { tint: 0xd8d4c8 });
}
function drain(m, x, y0, y1, z, tint) {
  m.pipe([x, y1, z + 0.07, x, y0, z + 0.07], 0.05, m.fine ? 6 : 3, { tint, rough: 0.8 });
  if (!m.fine) return;
  for (let y = y0 + 1; y < y1; y += 1.6)
    m.turned(x, z + 0.07, [0.065, y, 0.065, y + 0.08], 6, { tint, shade: 0.8 });
}
// a round tank for water on four feet
function tank(m, x, y, z, tint) {
  if (m.far)
    return m.block(x - 0.5, x + 0.5, y + 0.4, y + 1.8, z - 0.5, z + 0.5, { tint, rough: 0.55 }, 'flrt');
  const feet = { cell: 'concrete', tint: 0xb08a70 },
    line = m.fine
      ? [
          0.58, 0, 0.6, 0.3, 0.56, 0.34, 0.6, 0.38, 0.6, 0.68, 0.56, 0.72, 0.6, 0.76, 0.58, 1.05, 0.3, 1.24,
          0.3, 1.32, 0, 1.34,
        ]
      : [0.6, 0, 0.6, 1.05, 0.3, 1.3, 0, 1.32];
  for (const px of [x - 0.4, x + 0.4])
    for (const pz of [z - 0.4, z + 0.4]) m.pillar(px, pz, 0.12, y, y + 0.55, feet, 'flr');
  m.at(x, y + 0.55, z, 0, () => m.turned(0, 0, line, m.fine ? 14 : 6, { tint, rough: 0.55 }));
}
// washing on a rope from a to b: shirts, towels, saris. sticks: whether two sticks hold it up
export function washing(m, a, b, seed, sticks = true) {
  const sag = 0.18,
    n = Math.floor(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.62),
    at = t => a.map((v, i) => lerp(v, b[i], t) - (i === 1 ? 4 * sag * t * (1 - t) : 0));
  if (!m.far) m.pipe(hanging(a, b, sag, 6), 0.01, 3, { tint: 0xcfc5ae });
  if (sticks && !m.far)
    for (const [x, y, z] of [a, b]) m.pillar(x, z, 0.025, y - 1.9, y + 0.05, STICK, 'flr');
  for (let i = 0; i < n; i++) {
    const [p, q] = [at((i + 0.3) / n), at((i + 1.05) / n)],
      long = 0.5 + 0.6 * hash(seed + i * 1.7),
      down = ([x, y, z]) => [x, y - long, z],
      pick = Math.floor(hash(seed + i * 3.3) * 8),
      cloth = pick < 5 ? { cell: 'sari' + pick } : { tint: [0xf3efe4, 0xbfd3e0, 0xe7c9b0][pick - 5] },
      look = { ...cloth, loose: [1, 0] };
    m.quad(down(p), down(q), q, p, look, [0, 0, 1, long]);
    m.quad(down(q), down(p), p, q, { ...look, shade: 0.8 }, [0, 0, 1, long]);
  }
}

// which signs suit the shop on a ground floor (numbers in the list SIGNS of city_paint.js)
const SHOPS = {
  saris: [1, 6, 13, 22],
  vessels: [2, 11, 21],
  tea: [0, 3, 16, 5],
  grain: [4, 10, 18],
  twin: [7, 14, 19, 17],
  tyres: [9, 15],
  kites: [8, 20],
};
const PIPES = [0x8b7a68, 0x5d6a6c, 0x9c4f36, 0xcfc6b4],
  CLOTHS = ['stripes0', 'stripes1', 'stripes2', 'tarp'],
  TANKS = [0x24262a, 0x24262a, 0xd9d5c8];
/*
  Everything that hangs on the front of a house or stands on its roof. It differs from house to house.
    kind       which ground floor        n      the number of the house
    x          half its width            base   the height of its first floor
    top        the height of its roof    out    how far its first floor hangs over the street
  From far away one sees neither air conditioners nor drain pipes
*/
export function dress(m, { kind, n, x, base, top, out }) {
  const r = dice(n + 900),
    names = SHOPS[kind];
  if (names) {
    const i = names[n % names.length];
    sign(m, i, Math.min(x * 1.5, 3.3), base - 0.74, out + 0.04); // under a balcony it would hang in the dark
    if (r() < 0.6) flag(m, i, (r() < 0.5 ? -0.9 : 0.9) * x, base + r(0.1, 1.2), 0.1);
    if (r() < 0.5) awning(m, CLOTHS[Math.floor(r() * 4)], x * 1.6, base - 0.76, 0.12, out + r(0.6, 1));
  }
  for (let k = Math.floor(r(0, 3.2)); k > 0; k--) {
    const [at, y] = [r(-0.75, 0.75) * x, base + 0.18 + 3 * Math.floor(r(0, 1.99))];
    if (!m.far) cooler(m, at, y, 0.25);
  }
  if (!m.far) drain(m, 0.14 - x, 0.1, top, 0.18, PIPES[n % PIPES.length]);
  if (r() < 0.45) tank(m, r(-0.5, 0.5) * x, top, r(-3.4, -1.8), TANKS[Math.floor(r() * 3)]);
  if (r() < 0.4) washing(m, [-x * 0.85, top + 2, -0.7], [x * 0.85, top + 1.9, -1.1], n);
}

// ------------------------------------------------------------------ parked on the pavement
// a wheel in the upright plane of x: a tyre, and spokes or a disc
function wheel(m, x, y, r, thick, spokes) {
  if (m.far && !spokes)
    return m.block(x - r * 0.9, x + r * 0.9, 0.04, y + r * 0.9, -thick, thick, BLACK, 'fklr');
  const sides = m.fine ? 14 : m.far ? 6 : 8,
    tyre = new THREE.TorusGeometry(r - thick, thick, m.fine ? 5 : 3, sides);
  m.shape(tyre.translate(x, y, 0), BLACK);
  if (m.far) return;
  if (!spokes) {
    const disc = new THREE.CylinderGeometry(r * 0.62, r * 0.62, thick * 1.2, m.fine ? 12 : 6);
    m.shape(disc.rotateX(Math.PI / 2).translate(x, y, 0), STEEL);
    return;
  }
  const n = m.fine ? 9 : 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI,
      [c, s] = [Math.cos(a) * (r - thick), Math.sin(a) * (r - thick)];
    m.pipe([x - c, y - s, 0, x + c, y + s, 0], 0.004, 3, STEEL);
  }
}
const ball = (m, r, fine, simple) => new THREE.SphereGeometry(r, ...(m.fine ? fine : simple));
// a body with a skin over rings, five numbers each: [x, y, z, half its height, half its width, ...]. See loft() in shapes.js
const skin = (m, rings, sides, look) => m.shape(loft(points(5, rings), m.fine ? sides : 5), look);
// the same rings on the other side of the body, if side is -1
const mirrored = (rings, side) => rings.map((v, i) => (i % 5 === 2 ? v * side : v));

// the parts of a scooter that have a skin
const SCOOTER = {
  cheek: [
    -0.99, 0.5, 0.07, 0.05, 0.03, -0.86, 0.49, 0.12, 0.19, 0.1, -0.6, 0.47, 0.14, 0.22, 0.12, -0.34, 0.45,
    0.12, 0.2, 0.1, -0.16, 0.44, 0.08, 0.13, 0.05,
  ],
  body: [
    -0.98, 0.62, 0, 0.04, 0.08, -0.8, 0.66, 0, 0.07, 0.14, -0.3, 0.65, 0, 0.08, 0.13, -0.12, 0.52, 0, 0.1,
    0.09, -0.08, 0.32, 0, 0.05, 0.1,
  ],
  seat: [
    -0.92, 0.74, 0, 0.02, 0.09, -0.72, 0.76, 0, 0.05, 0.14, -0.4, 0.75, 0, 0.05, 0.14, -0.14, 0.72, 0, 0.03,
    0.08,
  ],
  shield: [
    0.38, 0.26, 0, 0.04, 0.18, 0.46, 0.45, 0, 0.04, 0.24, 0.53, 0.7, 0, 0.045, 0.22, 0.57, 0.9, 0, 0.06, 0.12,
    0.58, 1, 0, 0.05, 0.05,
  ],
  mudguard: [
    0.38, 0.3, 0, 0.02, 0.06, 0.54, 0.47, 0, 0.04, 0.1, 0.74, 0.46, 0, 0.04, 0.1, 0.88, 0.32, 0, 0.02, 0.06,
  ],
  head: [0.48, 1, 0, 0.05, 0.08, 0.6, 1.02, 0, 0.08, 0.12, 0.7, 1, 0, 0.07, 0.09],
};
// a scooter on its stand, its front towards +x. The body gets its colour from the tint of each copy
export function scooter(m) {
  const paint = { tint: 0xffffff, rough: 0.3 },
    dark = { tint: 0x141312, rough: 0.6 },
    glass = { tint: 0xf4f1e6, rough: 0.1 },
    red = { tint: 0xc0201a, rough: 0.2 };
  for (const x of [-0.62, 0.64]) wheel(m, x, 0.22, 0.22, 0.05);
  if (m.far) {
    m.block(-1, -0.12, 0.28, 0.7, -0.17, 0.17, paint, 'fklrt');
    m.block(-0.9, -0.16, 0.7, 0.8, -0.12, 0.12, dark, 'fklrt');
    m.block(0.42, 0.62, 0.24, 1.08, -0.18, 0.18, paint, 'fklrt');
    return;
  }
  for (const side of [-1, 1]) skin(m, mirrored(SCOOTER.cheek, side), 12, paint); // they hide the engine
  skin(m, SCOOTER.body, 10, paint);
  skin(m, SCOOTER.seat, 10, dark);
  skin(m, SCOOTER.shield, 12, paint);
  skin(m, SCOOTER.mudguard, 8, paint);
  skin(m, SCOOTER.head, 10, paint);
  m.block(-0.14, 0.42, 0.24, 0.3, -0.18, 0.18, paint, 'fklrt'); // for the feet
  m.shape(ball(m, 0.075, [10, 6], [5, 3]).scale(0.5, 1, 1).translate(0.7, 1, 0), glass);
  m.shape(ball(m, 0.045, [6, 4], [6, 4]).scale(0.5, 0.8, 1.6).translate(-1, 0.6, 0), red);
  m.quad([-1, 0.3, -0.09], [-1, 0.3, 0.09], [-1, 0.42, 0.09], [-1, 0.42, -0.09], { tint: 0xf2f0e4 }); // its number
  m.pipe([0.5, 1.05, -0.32, 0.56, 1.06, 0, 0.5, 1.05, 0.32], 0.018, m.fine ? 5 : 3, dark);
  if (!m.fine) return;
  // two mirrors
  for (const s of [-1, 1]) {
    m.pipe([0.55, 1.05, s * 0.2, 0.5, 1.22, s * 0.3], 0.007, 3, dark);
    m.shape(new THREE.SphereGeometry(0.055, 8, 5).scale(0.35, 0.8, 1).translate(0.49, 1.25, s * 0.31), dark);
  }
}
// an old black bicycle, leaning to one side
export function bicycle(m) {
  const pipe = (line, r = 0.016) => m.pipe(line, r, m.fine ? 5 : 3, BLACK),
    seat = [-0.38, 0.98, 0, 0.02, 0.08, -0.26, 1, 0, 0.03, 0.09, -0.1, 0.99, 0, 0.015, 0.025];
  const build = () => {
    for (const x of [-0.55, 0.55]) wheel(m, x, 0.35, 0.35, 0.02, true);
    pipe([-0.55, 0.35, 0, -0.1, 0.3, 0, 0.38, 0.82, 0, -0.22, 0.86, 0, -0.1, 0.3, 0]);
    if (m.far) return;
    pipe([-0.55, 0.35, 0, -0.22, 0.86, 0, -0.24, 0.95, 0]);
    pipe([0.55, 0.35, 0, 0.38, 0.82, 0, 0.35, 1.02, 0]);
    pipe([0.12, 0.98, -0.27, 0.35, 1.04, -0.2, 0.35, 1.04, 0.2, 0.12, 0.98, 0.27], 0.012);
    skin(m, seat, 8, { tint: 0x5a3a24, rough: 0.6 });
    m.block(-0.85, -0.35, 0.74, 0.76, -0.06, 0.06, BLACK, 'fkt');
  };
  m.at(0, 0, 0, 0, build, { tip: 0.16 });
}
// a flat cart on four bicycle wheels, with heaps of fruit under a cloth
export function cart(m) {
  const wood = { cell: 'wood', tint: 0x7fb0c4 };
  m.block(-1, 1, 0.74, 0.8, -0.52, 0.52, wood, 'fklrtb');
  for (const z of [0.5, -0.5]) m.block(-1, 1, 0.8, 0.9, z - 0.02, z + 0.02, wood, 'fkt');
  if (m.far) m.block(-0.98, 0.98, 0.8, 1, -0.3, 0.3, { cell: 'fruit', tint: 0xf0a030 }, 'fklrt');
  for (const x of m.far ? [] : [-0.7, 0.7]) {
    for (const z of [-0.45, 0.45]) m.at(0, 0, z, 0, () => wheel(m, x, 0.3, 0.3, 0.022, true));
    m.block(x - 0.03, x + 0.03, 0.3, 0.74, -0.45, 0.45, { ...wood, shade: 0.6 }, 'fklr');
  }
  // oranges, mangoes, green guavas, pomegranates
  if (!m.far)
    [0xf08a1c, 0xf5c030, 0x9fb84a, 0xb8322c].forEach((tint, i) => heapOfFruit(m, -0.74 + i * 0.49, tint));
  // four sticks and the cloth, which can be seen from above and from below
  for (const x of [-0.95, 0.95])
    for (const z of m.far ? [0.47] : [-0.47, 0.47]) m.pillar(x, z, 0.02, 0.8, z < 0 ? 2.25 : 2.05, STICK);
  const cloth = { cell: 'stripes1', loose: [0.4, 0.2] },
    [a, b, c, d] = points(3, [-1.15, 1.98, 0.66, 1.15, 1.98, 0.66, 1.15, 2.3, -0.62, -1.15, 2.3, -0.62]);
  m.quad(a, b, c, d, cloth);
  m.quad(b, a, d, c, { ...cloth, shade: 0.5 });
}
// on laptops a few single ones lie on top of the heap
function heapOfFruit(m, x, tint) {
  const line = [0.25, 0.8, 0.22, 0.95, 0.12, 1.08, 0, 1.12],
    one = [0, -0.045, 0.04, -0.02, 0.04, 0.02, 0, 0.045];
  m.turned(x, 0, line, m.fine ? 10 : 6, { cell: 'fruit', tint, rough: 0.5, around: 2 }, [0.6, 0.85, 1]);
  if (!m.fine) return;
  for (let k = 0; k < 6; k++) {
    const r = 0.22 * Math.sqrt(1 - k / 7),
      a = k * 2.4;
    m.at(x + Math.cos(a) * r, 0.93 + k * 0.03, Math.sin(a) * r, 0, () =>
      m.turned(0, 0, one, 6, { tint, rough: 0.45 }),
    );
  }
}

// ------------------------------------------------------------------ at rest on the pavement
// the parts of a cow that lies on its belly
const COW = {
  body: [
    -0.95, 0.42, 0, 0.1, 0.12, -0.82, 0.44, 0, 0.32, 0.36, -0.4, 0.44, 0, 0.42, 0.45, 0.1, 0.46, 0, 0.42,
    0.42, 0.42, 0.52, 0, 0.36, 0.32, 0.66, 0.66, 0, 0.25, 0.19, 0.86, 0.86, 0, 0.17, 0.13, 0.98, 0.98, 0,
    0.13, 0.11,
  ],
  hump: [0.12, 0.8, 0, 0.05, 0.07, 0.28, 0.9, 0, 0.13, 0.1, 0.42, 0.84, 0, 0.09, 0.09],
  head: [
    0.9, 1.05, 0, 0.1, 0.1, 1.05, 1.04, 0, 0.13, 0.12, 1.22, 0.97, 0, 0.1, 0.085, 1.4, 0.88, 0, 0.075, 0.07,
    1.46, 0.86, 0, 0.05, 0.05,
  ],
  ear: [0.94, 1.07, 0.1, 0.02, 0.03, 0.93, 1.04, 0.22, 0.05, 0.04, 0.92, 0.98, 0.32, 0.01, 0.02],
  front: [
    0.25, 0.12, 0.3, 0.09, 0.09, 0.62, 0.1, 0.3, 0.08, 0.07, 0.72, 0.07, 0.2, 0.05, 0.05, 0.4, 0.06, 0.16,
    0.045, 0.045,
  ],
  back: [
    -0.75, 0.2, 0.36, 0.18, 0.13, -0.4, 0.16, 0.46, 0.14, 0.11, -0.2, 0.08, 0.5, 0.06, 0.06, -0.5, 0.05, 0.55,
    0.045, 0.045,
  ],
};
// a cow that has lain down beside the road, its head towards +x. It has the hump of all cows here
export function cow(m) {
  const coat = { cell: 'hide', rough: 0.85 },
    horn = { tint: 0x4a4038, rough: 0.5 };
  skin(m, COW.body, 14, coat);
  skin(m, COW.head, 10, { ...coat, tint: 0xe9ddca });
  if (m.far) return;
  skin(m, COW.hump, 8, coat);
  m.shape(ball(m, 0.062, [8, 4], [5, 4]).translate(1.46, 0.86, 0), { tint: 0x3a2a26, rough: 0.5 }); // its nose
  for (const s of [-1, 1]) {
    for (const part of [COW.ear, COW.front, COW.back]) skin(m, mirrored(part, s), 7, coat);
    m.pipe([1, 1.14, s * 0.07, 0.98, 1.27, s * 0.15, 1.05, 1.42, s * 0.14], 0.022, m.fine ? 6 : 3, horn);
    m.shape(ball(m, 0.016, [6, 4], [6, 4]).translate(1.13, 1.05, s * 0.108), { tint: 0x0c0908, rough: 0.1 }); // eyes
  }
  m.pipe([-0.93, 0.5, 0, -1.02, 0.25, 0.1, -0.95, 0.06, 0.3], 0.022, 4, { tint: 0xcbbba4 });
}
// a bed of ropes on a wooden frame. People sit on it in the evening and sleep on it in hot nights
export function bed(m) {
  const wood = { cell: 'wood', tint: 0x9a6a3e };
  if (m.far) return m.block(-0.92, 0.92, 0.3, 0.43, -0.42, 0.42, wood, 'fklrt');
  for (const x of [-0.92, 0.92]) for (const z of [-0.42, 0.42]) m.pillar(x, z, 0.035, 0, 0.5, wood);
  for (const z of [-0.42, 0.42]) m.block(-0.92, 0.92, 0.37, 0.43, z - 0.03, z + 0.03, wood, 'fkt');
  for (const x of [-0.92, 0.92]) m.block(x - 0.03, x + 0.03, 0.37, 0.43, -0.42, 0.42, wood, 'lrt');
  m.quad(
    [-0.9, 0.41, 0.4],
    [0.9, 0.41, 0.4],
    [0.9, 0.41, -0.4],
    [-0.9, 0.41, -0.4],
    { cell: 'ropes' },
    [0, 0, 1, 0.45],
  );
}
// boxes for vegetables and bottles, piled up. i: the number of the pile, no two are alike
export function boxes(m, i) {
  const spots = points(3, [-0.34, 0, 0, 0.3, 0, 0.04, -0.28, 0.32, 0.02, -0.3, 0.64, 0, 0.34, 0.32, 0]),
    colours = [0x3f7fae, 0xb5443a, 0xc79a58, 0xd9a83a, 0x4f8d62];
  spots.slice(0, i % 2 ? 4 : 5).forEach(([x, y, z], k) => {
    const look = { cell: 'louvres', tint: colours[(i * 3 + k * 2) % 5] },
      turn = 0.3 * (hash(i * 7 + k) - 0.5);
    m.at(x, y, z, turn, () => m.block(-0.29, 0.29, 0, 0.31, -0.2, 0.2, look, 'fklrt', [0, 0.5, 1, 1]));
  });
}
// a blue drum for water
export function drum(m) {
  if (m.far) return m.turned(0, 0, [0.29, 0, 0.29, 0.86, 0, 0.86], 6, { tint: 0x2f66a6, rough: 0.5 });
  const line = [0.27, 0, 0.29, 0.06, 0.29, 0.42, 0.3, 0.45, 0.29, 0.48, 0.29, 0.82, 0.25, 0.88, 0, 0.86];
  m.turned(0, 0, line, m.fine ? 14 : 7, { tint: 0x2f66a6, rough: 0.5 }, [0.7, 0.9, 1, 1, 1, 1, 0.6]);
}
// a board that stands on the pavement like a tent, with the same picture on both sides
export function board(m, i) {
  const look = { cell: 'flag' + ((i * 5) % SIGNS.length), rough: 0.5 },
    [x, high, deep] = [0.32, 0.92, 0.26];
  for (const turn of [0, Math.PI])
    m.at(0, 0, 0, turn, () => m.quad([-x, 0, deep], [x, 0, deep], [x, high, 0], [-x, high, 0], look));
}

// ------------------------------------------------------------------ in the air
// a paper kite of two colours with a long tail. It leans back into the wind, and can be seen from both sides
export function kite(m, i) {
  const low = [0, -0.62, 0],
    high = [0, 0.55, 0.08];
  for (const x of [0.55, -0.55]) {
    const look = { tint: PAPER[(i + (x > 0 ? 0 : 2)) % PAPER.length], loose: 0.5 },
      tip = [x, 0, 0],
      w = x / 11;
    m.quad(low, tip, high, high, look);
    m.quad(tip, low, high, high, look);
    m.quad([-w, -1.9, 0.3], [w, -1.9, 0.3], [w, -0.6, 0], [-w, -0.6, 0], { ...look, loose: [1, 0.5] });
  }
}
// pigeons in flight. up: whether their wings are up or down in this picture
export function pigeons(m, up) {
  for (let i = 0; i < 16; i++) {
    const a = hash(i * 3.7) * TAU,
      far = 3 + 5 * hash(i),
      wing = (hash(i + 9) < 0.5 ? up : !up) ? 0.2 : -0.13,
      look = { tint: [0x8b909c, 0x6d727d, 0xc9c4bd][i % 3] };
    const bird = () => {
      m.quad([-0.17, 0, 0.03], [0.17, 0.02, 0], [0, 0.05, -0.05], [-0.1, 0.05, -0.04], look);
      m.quad([-0.17, 0, -0.03], [0, -0.05, 0.04], [0.17, 0.02, 0], [-0.1, 0.05, 0.04], look);
      for (const s of [-0.33, 0.33]) {
        const [p, q, tip, end] = points(3, [-0.06, 0.02, 0, 0.09, 0.02, 0, 0.02, wing, s, -0.05, wing, s]);
        m.quad(p, q, tip, end, look);
        m.quad(end, tip, q, p, look);
      }
    };
    m.at(
      Math.cos(a) * far,
      2.4 * hash(i + 40),
      Math.sin(a) * far,
      Math.atan2(-Math.cos(a), -Math.sin(a)),
      bird,
    );
  }
}
// steam over the kettle of a tea stall: a sheet of mist that always turns to you
export function steam() {
  const shape = new THREE.PlaneGeometry(1, 1);
  const mesh = new THREE.Mesh(
    shape,
    soft({
      place: `vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        at = modelMatrix[3].xyz + right * (uv.x - .5 + .22 * uv.y * sin(uTime * 1.3 + uv.y * 3.)) * 1.1 + vec3(0., uv.y * 2.1, 0.);`,
      look: `vec2 p = vec2(vUv.x * 2. - 1., vUv.y);
        float wide = .22 + .7 * p.y, curl = sin(p.x * 7. + sin(p.y * 9. - uTime * 3.1) * 1.6) * sin(p.y * 11. - uTime * 4.3 + p.x * 2.);
        float much = smoothstep(wide, wide * .2, abs(p.x)) * smoothstep(0., .08, p.y) * smoothstep(1., .25, p.y) * (.62 + .38 * curl);
        return vec4(sunlight() * .35 + skylight(vec3(0., .5, 0.)) * 1.3, much * .8);`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

// ------------------------------------------------------------------ behind the rows
const WALLS = [0xf0d7a8, 0xe8b9a0, 0xdfe0d2, 0xa9cbbf, 0xe9d9b8, 0xb9c6d8];
// what the rest of the city looks like from above: roofs behind roofs. m: one patch of the street, x: where it begins,
// side: left or right of the road, from: how far from its middle
export function roofs(m, x, side, from) {
  for (let i = 0; i < (m.fine ? 4 : 3); i++) {
    const r = n => hash(x * 0.37 + side * 11 + i * 5.3 + n * 3.7),
      [w, d, high] = [3.4 + 2.4 * r(2), 4 + 2 * r(3), 5 + 6.5 * r(4)],
      [at, z] = [x + 4 + 3 * (r(5) - 0.5), side * (from + 5 + i * 11 + 3 * r(1))],
      [a, b, front, back, roof] = [at - w, at + w, z + d, z - d, high - 0.6],
      wall = { cell: 'side', tint: WALLS[Math.floor(r(6) * 6)] },
      faces = side < 0 ? 'fl' : 'kl'; // only what looks at the road, or back at the rider
    m.block(a, b, 0, high, back, front, wall, faces);
    m.quad([a, roof, front], [b, roof, front], [b, roof, back], [a, roof, back], {
      cell: 'concrete',
      tint: 0xcdbfa8,
    });
    if (r(7) < 0.4) m.block(at - 1, at + 1.4, roof, high + 1.8, z - 1, z + 1.2, wall, faces + 't'); // the head of the stairs
  }
}
