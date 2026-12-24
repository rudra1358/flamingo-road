/*
  city_landmarks.js: what people remember of the old city: the gate, the white temple, the clock tower, the pigeon tower
  and the well. Each of them puts its pieces into a Model (see city_tools.js).

  y = 0 is the ground, and z points towards the road. Only the gate stands across the road: there x runs from one side
  of the road to the other, and z towards the rider who comes along.
*/
import { TAU, hash } from '../sums.js';
import { points } from './city_tools.js';

const WHITE = { cell: 'lime', tint: 0xffffff },
  GOLD = { tint: 0xe2a93a, rough: 0.3, metal: 0.9 },
  RED = { cell: 'stone', tint: 0xe8a283 },
  PALE = { cell: 'lime', tint: 0xf6e0b8 };

// ------------------------------------------------------------------ domes
// a dome with a golden tip. y: where it begins, r: its radius
function dome(m, x, z, y, r, look, sides = m.fine ? 16 : 8) {
  if (m.far) {
    const tip = [0.1, 0, 0.1, 0.8, 0, 1.6];
    m.turned(
      x,
      z,
      [1, 0, 0.98, 0.7, 0.55, 1.18, 0, 1.4].map((v, i) => v * r + (i % 2 ? y : 0)),
      7,
      look,
    );
    return m.turned(
      x,
      z,
      tip.map((v, i) => v * r + (i % 2 ? y + 1.3 * r : 0)),
      3,
      GOLD,
    );
  }
  const line = m.fine
      ? [1.12, 0, 1.12, 0.1, 1, 0.14, 1.03, 0.4, 0.96, 0.7, 0.78, 0.98, 0.5, 1.2, 0.2, 1.34, 0, 1.4]
      : [1.12, 0, 1.02, 0.12, 0.94, 0.72, 0.5, 1.2, 0, 1.4],
    tip = [0.05, 1.36, 0.16, 1.5, 0.05, 1.62, 0.1, 1.72, 0.02, 1.98, 0, 2];
  const build = () => {
    m.turned(0, 0, line, sides, look, [0.7, 0.85, 1]);
    m.turned(0, 0, tip, m.fine ? 8 : 4, GOLD);
  };
  m.at(x, y, z, 0, build, { size: r });
}
// a kiosk: a dome on slender columns, as they stand on gates and roofs
export function kiosk(m, x, z, y, r, high, look) {
  const columns = m.fine ? 8 : 4,
    floor = y + 0.18,
    top = y + high;
  if (!m.far)
    m.turned(
      x,
      z,
      [r * 1.15, y, r * 1.15, floor, r, floor, 0, floor],
      columns,
      look,
      [0.8, 1, 0.8],
      TAU / 16,
    );
  for (let i = 0; i < columns; i++) {
    const a = (i / columns) * TAU + TAU / 16;
    m.pillar(x + Math.cos(a) * r * 0.86, z + Math.sin(a) * r * 0.86, r * 0.085, floor, top, look);
  }
  const edge = [r * 0.8, top - 0.05, r * 1.35, top - 0.12, r * 1.35, top, r, top + 0.1];
  if (m.far) m.turned(x, z, [r * 1.35, top - 0.12, r * 1.35, top], 6, look);
  else m.turned(x, z, edge, m.fine ? 16 : 8, look, [0.45, 0.9, 1]);
  dome(m, x, z, top, r * 0.92, look);
}

// ------------------------------------------------------------------ the temple
// the ground plan of its tower: a square with its corners cut back in steps, half a side is 1
function steps(fine) {
  const eighth = points(
      2,
      fine ? [1, 0, 1, 0.36, 0.9, 0.36, 0.9, 0.6, 0.78, 0.6, 0.78, 0.78] : [1, 0, 1, 0.4, 0.8, 0.8],
    ),
    mirrored = eighth.slice(1, -1).reverse(),
    quarter = [...eighth, ...mirrored.map(([a, b]) => [b, a])],
    turn = ([a, b]) => [-b, a],
    all = [quarter];
  for (let i = 1; i < 4; i++) all.push(all[i - 1].map(turn));
  return all.flat();
}
// a tower of white stone that bends inwards the higher it gets. half: half its width at the foot
function spire(m, x, z, y, half, high, floors = m.fine ? 26 : 9) {
  const plan = steps(m.fine && floors > 9),
    width = i => half * (0.24 + 0.76 * (1 - (i / floors) ** 2.1)) * (m.fine && i % 2 ? 0.965 : 1),
    at = ([a, b], i) => [x + a * width(i), y + (high * i) / floors, z + b * width(i)];
  for (let i = 0; i < floors; i++)
    plan.forEach((p, j) => {
      const q = plan[(j + 1) % plan.length],
        corner = Math.min(...[p, q].map(([a, b]) => Math.abs(a) + Math.abs(b))) > 1.4,
        shade = (i % 2 && m.fine ? 0.82 : 1) * (corner ? 0.8 : 1);
      m.quad(at(q, i), at(p, i), at(p, i + 1), at(q, i + 1), { ...WHITE, shade }, [0.1, 0.35, 0.5, 0.45]);
    });
  // a round stone lies on top, and a golden jar stands on it
  const stone = [0.5, -0.1, 0.5, 0.3, 1, 0.5, 1.12, 0.8, 1, 1.1, 0.4, 1.3, 0, 1.3],
    jar = [0.1, 1.3, 0.42, 1.6, 0.4, 1.9, 0.14, 2.1, 0.24, 2.25, 0.03, 2.9],
    size = half * 0.42;
  const build = () => {
    m.turned(0, 0, stone, m.fine ? 20 : 8, WHITE, [0.6, 0.5, 0.8, 1, 1]);
    m.turned(0, 0, jar, m.fine ? 12 : 6, GOLD);
  };
  m.at(x, y + high, z, 0, build, { size });
  return y + high + size * 2.9;
}
// the hall in front of the tower: columns on three sides, a ledge and a low dome
function hall(m) {
  const wide = 3.1,
    column = [0.2, 1.5, 0.17, 2.2, 0.22, 2.3, 0.16, 2.4, 0.16, 3.3, 0.32, 3.6];
  for (const [x, z] of points(2, [-wide, 3.4, -wide, 0.6, -1.15, 3.4, 1.15, 3.4, wide, 3.4, wide, 0.6])) {
    if (m.far) {
      m.pillar(x, z, 0.2, 1.1, 3.7, WHITE);
      continue;
    }
    m.pillar(x, z, 0.3, 1.1, 1.5, WHITE, 'fklrt');
    m.turned(x, z, column, m.fine ? 10 : 5, WHITE, [0.85, 0.9, 1, 0.95, 0.8]);
  }
  m.pane(-2.9, 2.9, 1.1, 3.6, -0.4, { ...WHITE, shade: 0.55 });
  m.pane(-0.8, 0.8, 1.1, 3.1, -0.35, { cell: 'door', tint: 0xc98a3a });
  const ledge = [4.15, 0, 4.15, 3.7, 4.0, 4.15, 3.86, 4.15, 3.6, 3.7, 3.6, 0];
  m.moulding(-wide - 0.5, wide + 0.5, ledge, WHITE, [1, 1, 0.85, 0.5, 0.35]);
  for (const x of [-2.6, 0, 2.6])
    m.turned(x, 3.2, [0.3, 4.15, 0.34, 4.4, 0.16, 4.7, 0.05, 5], m.fine ? 8 : 4, WHITE);
  dome(m, 0, 1.4, 4.15, 2.1, WHITE);
}
export function temple(m) {
  const stone = { cell: 'stone', tint: 0xf0dcc0 };
  // a platform with steps
  m.block(-4.2, 4.2, 0, 1.1, -7.2, 4.4, { ...stone, shade: [0.7, 1] }, 'flrt', [0, 0.1, 1, 0.5]);
  for (let i = 0; i < (m.far ? 1 : 4); i++) {
    const z = 4.4 + i * 0.34;
    m.block(-1.6, 1.6, 0, 0.88 - i * 0.22, z, z + 0.34, stone, 'flrt', [0, 0.5, 1, 0.6]);
  }
  hall(m);
  // the great tower stands behind the hall, on a house of its own, with four small ones at its corners
  m.block(-2.75, 2.75, 1.1, 4.4, -6.6, -0.5, WHITE, 'fklrt', [0, 0.2, 1, 0.6]);
  m.block(-2.9, 2.9, 4.1, 4.5, -6.75, -0.4, { cell: 'frieze', tint: 0xfdf6e6 }, 'fklrt', [0, 0, 3, 1]);
  const top = spire(m, 0, -3.6, 4.4, 2.55, 11.5);
  if (m.fine) for (const x of [-2.5, 2.5]) for (const z of [-1.2, -6]) spire(m, x, z, 3.4, 0.75, 4.2, 8);
  // the flag: a long red pennant that is renewed by the faithful every few weeks
  const flag = { tint: 0xd8402a, loose: 0.8 },
    [a, b, c, d] = points(3, [
      0.95,
      top - 0.2,
      -3.6,
      3.5,
      top - 0.1,
      -3.4,
      3.3,
      top + 0.15,
      -3.4,
      0.95,
      top + 1.1,
      -3.6,
    ]);
  m.pipe([0.9, top - 3.4, -3.6, 0.9, top + 1.2, -3.6], 0.04, 4, { tint: 0x9a8a70 });
  m.quad(a, b, c, d, flag);
  m.quad(b, a, d, c, flag);
}

// ------------------------------------------------------------------ the clock tower
export function clockTower(m) {
  const wall = { cell: 'lime', tint: 0xe39a72 },
    half = 1.9;
  m.block(
    -2.6,
    2.6,
    0,
    0.9,
    -2.6,
    2.6,
    { cell: 'stone', tint: 0xe8cfa8, shade: [0.7, 1] },
    'fklrt',
    [0, 0.1, 1, 0.45],
  );
  // three floors: from, to, how wide. Each has white corners and a ledge on top
  for (const [y0, y1, wide] of points(3, [0.9, 5.2, 1, 5.6, 9.4, 0.94, 9.8, 13.4, 0.88])) {
    const w = half * wide,
      ledge = [w * 1.414, y1, w * 1.62, y1 + 0.18, w * 1.62, y1 + 0.32, w * 1.36, y1 + 0.42];
    m.block(-w, w, y0, y1, -w, w, wall, 'fklr');
    if (!m.far) for (const x of [-w, w]) for (const z of [-w, w]) m.pillar(x, z, 0.24, y0, y1, PALE);
    m.turned(0, 0, ledge, 4, PALE, [0.5, 0.9, 1], TAU / 8);
  }
  // all four sides are the same: a gate, two windows, the clock
  const top = half * 0.88;
  for (let i = 0; i < 4; i++)
    m.at(0, 0, 0, (i * TAU) / 4, () => {
      pointed(m, 0, 1.0, 1.15, 2.6, half + 0.02);
      for (const x of [-0.75, 0.75]) pointed(m, x, 6.1, 0.42, 1.9, half * 0.94 + 0.02);
      m.block(-1.35, 1.35, 10.2, 12.9, top, top + 0.1, PALE, 'flrtb');
      m.pane(-1.2, 1.2, 10.35, 12.75, top + 0.13, { cell: 'clock', rough: 0.4 });
    });
  kiosk(m, 0, 0, 13.8, 1.5, 2.6, PALE);
}
// a dark niche with a pointed arch and a pale rim, on a wall in the plane z
function pointed(m, x, y, half, high, z) {
  const n = m.fine ? 6 : m.far ? 2 : 3,
    spring = high - half * 1.25, // where the arch begins
    line = Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * (Math.PI / 2);
      return [half * Math.cos(a) ** 0.8, spring + half * 1.25 * Math.sin(a)];
    });
  // paints the shape of the niche: first the rim, a little larger, then the dark on top of it
  const fill = (look, wider, higher, out) => {
    const at = (a, b) => [x + a * wider, y + b * higher, z + out];
    m.quad(at(-half, 0), at(half, 0), at(half, spring), at(-half, spring), look);
    for (let i = 0; i < n; i++) {
      const [[a, b], [c, d]] = [line[i], line[i + 1]];
      m.quad(at(-a, b), at(a, b), at(c, d), at(-c, d), look);
    }
  };
  fill(PALE, 1.22, 1.07, 0.02);
  fill({ tint: 0x1a1410 }, 1, 1, 0.04);
}

// ------------------------------------------------------------------ the gate
/*
  The arch is wide enough for the road and higher than any rider flies: nothing of it hangs lower than 17 m between
  5.7 m to the left and to the right of the middle.
*/
const HALF = 5.7,
  SPRING = 17,
  TOP = 23; // the arch: half its width, where it begins to close, its highest point
const DEEP = 2.6,
  WIDE = 9.4,
  HIGH = 27.5; // the wall: half how thick it is, half how wide, how high
// the outline of the arch, from the ground on the left over the top to the right
function archLine(n) {
  const line = [[-HALF, 0]];
  for (let i = -n; i <= n; i++) {
    const t = Math.abs(i / n),
      x = Math.sign(i) * HALF * (1 - (1 - t) ** 1.75);
    line.push([x, SPRING + (TOP - SPRING) * (1 - t) ** 0.72 * (1 - 0.1 * t)]);
  }
  return [...line, [HALF, 0]];
}
export function gate(m) {
  const arch = archLine(m.fine ? 10 : m.far ? 4 : 5);
  // it looks the same from both sides. From far away the other one is only there for the shadow
  m.at(0, 0, 0, 0, () => gateFront(m, arch));
  m.at(0, 0, 0, Math.PI, () => (m.far ? gateBack(m, arch) : gateFront(m, arch)));
  // the inside of the arch
  arch.slice(1).forEach(([c, d], i) => {
    const [a, b] = arch[i];
    m.quad([a, b, DEEP], [a, b, -DEEP], [c, d, -DEEP], [c, d, DEEP], { ...RED, shade: i ? 0.5 : 0.7 });
  });
  m.block(-WIDE, WIDE, HIGH + 0.4, HIGH + 0.5, -DEEP, DEEP, PALE, 't');
  for (const side of [-1, 1]) gateSide(m, side);
  for (const i of [-1, 0, 1]) kiosk(m, i * 5.4, 0, HIGH + 0.5, i ? 1.15 : 1.5, 2.2, PALE);
}
function gateFront(m, arch) {
  const z = DEEP;
  for (const s of [-1, 1]) {
    const [x0, x1] = s > 0 ? [HALF, WIDE] : [-WIDE, -HALF];
    for (let k = 0; k < 6; k++) {
      // the piers, in blocks so that the stones keep their size
      const shade = k ? 1 : [0.7, 1];
      m.pane(
        x0,
        x1,
        (HIGH * k) / 6,
        (HIGH * (k + 1)) / 6,
        z,
        { ...RED, shade },
        k % 2 ? [1, 0, 0, 1] : [0, 0, 1, 1],
      );
    }
    m.block(s * (HALF + 0.22) - 0.22, s * (HALF + 0.22) + 0.22, 0, SPRING, z, z + 0.14, PALE, 'flr');
    for (const y of [3.2, 9.2]) niche(m, s * 7.75, y, z);
    m.pane(s * 3.9 - 0.8, s * 3.9 + 0.8, 23.4, 25, z + 0.05, { cell: 'carved', tint: 0xf6e2bb });
  }
  // the wall above the arch, and a pale rim along it
  const u = x => (x + HALF) / (2 * HALF),
    out = ([x, y]) => [x * 1.07, y + 0.45];
  for (let i = 1; i < arch.length - 2; i++) {
    const [p, q] = [arch[i], arch[i + 1]],
      [a, b] = [out(p), out(q)],
      face = z + 0.14;
    m.quad([...p, z], [...q, z], [q[0], HIGH, z], [p[0], HIGH, z], { ...RED, shade: 0.96 }, [
      u(p[0]),
      0.2,
      u(q[0]),
      0.8,
    ]);
    m.quad([...p, face], [...q, face], [...b, face], [...a, face], PALE);
    m.quad([...a, face], [...b, face], [...b, z], [...a, z], PALE);
  }
  // two ledges, a row of windows between them, and teeth on top
  m.block(-WIDE, WIDE, HIGH - 0.2, HIGH + 0.5, z, z + 0.45, PALE, 'flrtb');
  m.block(-WIDE, WIDE, 24.95, 25.3, z, z + 0.2, PALE, 'flrtb');
  for (let i = -4; i <= 4; i++) pointed(m, i * 2, 25.45, 0.5, 1.6, z);
  for (let i = 0; i < 12; i++) tooth(m, (i / 11 - 0.5) * (2 * WIDE - 1.6), HIGH + 0.5, z - 0.1);
}
function gateBack(m, arch) {
  for (const s of [-1, 1])
    m.pane(Math.min(s * HALF, s * WIDE), Math.max(s * HALF, s * WIDE), 0, HIGH, DEEP, RED);
  for (let i = 1; i < arch.length - 2; i++) {
    const [p, q] = [arch[i], arch[i + 1]];
    m.quad([...p, DEEP], [...q, DEEP], [q[0], HIGH, DEEP], [p[0], HIGH, DEEP], RED);
  }
}
// one end of the gate: an eight-sided tower with a kiosk on top, and the wall of the city
function gateSide(m, side) {
  const x = side * WIDE,
    z = side * DEEP,
    tower = side * 11.2,
    wall = side * 17;
  m.quad([x, 0, z], [x, 0, -z], [x, HIGH, -z], [x, HIGH, z], RED);
  if (m.far) m.turned(tower, 0, [2.5, 0, 2.5, 30, 0, 30], 6, { ...RED, around: 2 });
  for (let y = 0; y < (m.far ? 0 : 30); y += 6) {
    const floor = [2.5, y, 2.42, y + 5.6, 2.75, y + 5.7, 2.75, y + 6];
    m.turned(tower, 0, floor, 8, { ...RED, around: 4 }, [1, 0.7, 1], TAU / 16);
  }
  kiosk(m, tower, 0, 30, 2.1, 3.2, PALE);
  m.block(wall - 4, wall + 4, 0, 10.5, -1.2, 1.2, RED, 'fkt');
  for (let i = 0; i < 6; i++)
    for (const deep of m.far ? [1.1] : [1.1, -1.1]) tooth(m, wall - 3.4 + i * 1.36, 10.5, deep);
}
// one of the teeth along the top of a wall: its front, and its back
function tooth(m, x, y, z) {
  const tip = [x, y + 1.35, z];
  for (const half of m.far ? [0.5] : [0.5, -0.5]) {
    const look = { ...PALE, shade: half > 0 ? 1 : 0.8 };
    m.pane(x - half, x + half, y, y + 0.8, z, look);
    m.quad([x - half, y + 0.8, z], [x + half, y + 0.8, z], tip, tip, look);
  }
}
// a covered balcony on the piers of the gate
function niche(m, x, y, z) {
  pointed(m, x, y + 0.9, 0.85, 3.2, z);
  m.block(x - 1.25, x + 1.25, y + 0.6, y + 0.85, z, z + 1.1, PALE, m.far ? 'flr' : 'flrtb');
  m.block(
    x - 1.15,
    x + 1.15,
    y + 0.85,
    y + 1.7,
    z + 0.95,
    z + 1.02,
    { cell: 'lattice', tint: 0xf3dfb8 },
    m.far ? 'f' : 'fkt',
  );
  for (const px of [x - 1.1, x + 1.1])
    m.block(px - 0.08, px + 0.08, y + 0.85, y + 3.6, z + 0.86, z + 1.02, PALE, m.far ? 'f' : 'fklr');
  const roof = [y + 4.3, z, y + 3.72, z + 1.35, y + 3.6, z + 1.35, y + 3.6, z];
  m.moulding(x - 1.45, x + 1.45, roof, PALE, [1, 0.9, 0.45]);
  if (m.fine)
    for (const px of [x - 0.9, x + 0.9]) m.block(px - 0.1, px + 0.1, y, y + 0.6, z, z + 0.7, PALE, 'flrb');
}

// ------------------------------------------------------------------ the horizon
/*
  What rises out of the haze on both sides, 60 to 200 m from the road: big houses, domes, minarets, towers of temples. From
  the road hardly anything of it can be seen, but a rider in the air would look at an empty plain behind the last roofs.
  It repeats after long metres. Its feet are never seen, so nothing here has a door or a window
*/
export function otherQuarters(m, long) {
  const many = 90;
  for (let i = 0; i < many; i++) {
    const r = n => hash(i * 4.7 + n * 17.3),
      [x, z] = [((i + 0.6 * r(1)) * long) / many, (i % 2 ? 1 : -1) * (64 + 150 * r(2))],
      half = 4 + 7 * r(3),
      high = 13 + 11 * r(4) ** 2,
      wall = { cell: 'lime', tint: [0xe8c79a, 0xdcae8c, 0xe6d8bc, 0xcfa07c][i % 4] };
    if (i % 9 === 4) {
      m.pillar(x, z, 1.5, 0, 30, wall, 'flkr');
      kiosk(m, x, z, 30, 2.4, 3.4, PALE);
    } else if (i % 7 === 2) {
      m.pillar(x, z, 6, 0, 15, PALE, 'flk');
      dome(m, x, z, 15, 6, PALE);
    } else if (i % 11 === 6) spire(m, x, z, 0, 5, 27, 3);
    else m.block(x - half, x + half, 0, high, z - half, z + half, wall, 'flkt');
  }
}

// ------------------------------------------------------------------ small ones
// a house for pigeons on a column of carved wood, as people here put up to earn a blessing
export function pigeonTower(m) {
  if (m.far) {
    m.pillar(0, 0, 0.3, 0, 3.8, { cell: 'shaft', tint: 0xb57d4e });
    m.turned(0, 0, [1.3, 3.8, 1.3, 5.5, 1.1, 5.95, 0, 7.2], 7, { cell: 'wood', tint: 0x9aa98a });
    return;
  }
  const wood = { cell: 'wood', tint: 0xb57d4e },
    rail = { cell: 'balusters', tint: 0x7fae9a },
    sides = 8,
    foot = [1.5, 0, 1.5, 0.45, 1.15, 0.45, 1.15, 0.8, 0, 0.8],
    column = [
      0.42, 0.8, 0.26, 1.2, 0.3, 1.9, 0.2, 2, 0.2, 2.9, 0.32, 3.1, 1.35, 3.7, 1.45, 3.75, 1.45, 3.9, 0, 3.9,
    ];
  m.turned(0, 0, foot, sides, { cell: 'stone', tint: 0xe6cba4, around: 4 }, [0.8, 1, 0.8, 1]);
  m.turned(
    0,
    0,
    column,
    sides,
    { ...wood, cell: 'shaft', around: 2 },
    [0.9, 1, 0.9, 0.9, 0.75, 0.5, 0.55, 1, 0.9],
  );
  // the room of the pigeons: posts, and a railing between them that one can see from both sides
  const at = q => [Math.cos((q / sides) * TAU) * 1.3, Math.sin((q / sides) * TAU) * 1.3];
  for (let i = 0; i < sides; i++) {
    const [[a, c], [b, d]] = [at(i), at(i + 1)];
    m.pillar(a, c, 0.05, 3.9, 5.6, wood);
    m.quad([b, 3.9, d], [a, 3.9, c], [a, 4.45, c], [b, 4.45, d], rail, [0, 0, 0.5, 1]);
    m.quad([a, 3.9, c], [b, 3.9, d], [b, 4.45, d], [a, 4.45, c], { ...rail, shade: 0.6 }, [0, 0, 0.5, 1]);
  }
  m.turned(
    0,
    0,
    [1.2, 5.55, 1.75, 5.4, 1.75, 5.5, 1.1, 6],
    sides,
    { ...wood, cell: 'frieze', around: 4 },
    [0.45, 0.9, 1],
  );
  dome(m, 0, 0, 5.95, 0.95, { cell: 'wood', tint: 0x7fae9a });
}
export function well(m) {
  if (m.far) {
    m.turned(0, 0, [1.6, 0, 1.6, 1.25, 0, 1.25], 7, { cell: 'stone', tint: 0xe2c69c });
    return m.block(
      -1.6,
      1.6,
      1.25,
      3.6,
      -0.16,
      0.16,
      { cell: 'stone', tint: 0xc9a77c },
      'fk',
      [0, 0, 1, 0.1],
    );
  }
  const stone = { cell: 'stone', tint: 0xe2c69c },
    sides = m.fine ? 24 : 10,
    wall = [2.5, 0, 2.5, 0.25, 1.6, 0.25, 1.5, 1.05, 1.62, 1.12, 1.62, 1.25, 1.2, 1.25, 1.2, 0.3];
  m.turned(0, 0, wall, sides, { ...stone, around: 5 }, [0.8, 1, 0.7, 0.9, 1, 1, 0.4]);
  m.turned(0, 0, [1.2, 0.35, 0, 0.35], sides, { tint: 0x0c1412, rough: 0.05 }); // the water
  for (const x of [-1.4, 1.4])
    m.block(x - 0.18, x + 0.18, 1.2, 3.3, -0.18, 0.18, stone, 'fklr', [0, 0, 0.3, 1]);
  m.block(-1.8, 1.8, 3.3, 3.6, -0.16, 0.16, { cell: 'wood', tint: 0x8d6240 }, 'fklrtb');
  // the rope and the bucket
  m.turned(0, 0, [0.03, 2.5, 0.03, 3.3], 4, { tint: 0x8a7a5c });
  m.turned(0, 0, [0.13, 2.1, 0.18, 2.45, 0.02, 2.5], m.fine ? 10 : 5, {
    tint: 0xc9ccd0,
    rough: 0.35,
    metal: 0.8,
  });
}
