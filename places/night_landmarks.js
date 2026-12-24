/*
  night_landmarks.js: the temple and the clock tower of the old city (city_landmarks.js) on the night of the festival:
  washed with warm light from below, and every edge traced with bulbs. Solid pieces go into the Model m, lights into l.

  y = 0 is the ground, and z points towards the road.
*/
import { TAU } from '../sums.js';
import { GOLD as SHINE, RED, WARM, swag } from './night_lights.js';
import { points } from './night_tools.js';

const WHITE = { cell: 'wall0', tint: 0xffd9a0, glow: 0.2 },
  GOLD = { tint: 0xffb63a, rough: 0.3, metal: 0.6, glow: 0.5 },
  PALE = { cell: 'wall0', tint: 0xffe2b0, glow: 0.28 };
// a chain of bulbs along the edge of a building
const edge = (l, line, light = SHINE, every = l.fine ? 0.34 : 0.7) =>
  l.string(line, every, l.fine ? 0.11 : 0.16, [light], { wire: false });

// ------------------------------------------------------------------ domes
// a dome with a golden tip. y: where it begins, r: its radius
function dome(m, x, z, y, r, look, sides = m.fine ? 16 : 8) {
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
  m.turned(x, z, [r * 1.15, y, r * 1.15, floor, r, floor, 0, floor], columns, look, [0.8, 1, 0.8], TAU / 16);
  for (let i = 0; i < columns; i++) {
    const a = (i / columns) * TAU + TAU / 16;
    m.pillar(x + Math.cos(a) * r * 0.86, z + Math.sin(a) * r * 0.86, r * 0.085, floor, top, look);
  }
  const edge = [r * 0.8, top - 0.05, r * 1.35, top - 0.12, r * 1.35, top, r, top + 0.1];
  m.turned(x, z, edge, m.fine ? 16 : 8, look, [0.45, 0.9, 1]);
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
function spire(m, l, x, z, y, half, high, floors = m.fine ? 26 : 9) {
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
  // bulbs follow the bend of its eight front edges
  for (const p of plan.filter(([a, b]) => b > 0.5 && Math.abs(a) > 0.3))
    edge(
      l,
      Array.from({ length: floors + 1 }, (_, i) => at([p[0] * 1.03, p[1] * 1.04], i)),
      WARM,
      l.fine ? 0.45 : 1,
    );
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
function hall(m, l) {
  const wide = 3.1,
    column = [0.2, 1.5, 0.17, 2.2, 0.22, 2.3, 0.16, 2.4, 0.16, 3.3, 0.32, 3.6];
  for (const [x, z] of points(2, [-wide, 3.4, -wide, 0.6, -1.15, 3.4, 1.15, 3.4, wide, 3.4, wide, 0.6])) {
    m.pillar(x, z, 0.3, 1.1, 1.5, WHITE, 'fklrt');
    m.turned(x, z, column, m.fine ? 10 : 5, WHITE, [0.85, 0.9, 1, 0.95, 0.8]);
  }
  m.pane(-2.9, 2.9, 1.1, 3.6, -0.4, { ...WHITE, shade: 0.55 });
  m.pane(-0.8, 0.8, 1.1, 3.1, -0.35, { tint: 0xffa040, glow: 0.9 });
  const ledge = [4.15, 0, 4.15, 3.7, 4.0, 4.15, 3.86, 4.15, 3.6, 3.7, 3.6, 0];
  m.moulding(-wide - 0.5, wide + 0.5, ledge, WHITE, [1, 1, 0.85, 0.5, 0.35]);
  for (const y of [3.72, 4.2])
    edge(
      l,
      [
        [-wide - 0.6, y, 0],
        [-wide - 0.6, y, 4.2],
        [wide + 0.6, y, 4.2],
        [wide + 0.6, y, 0],
      ],
      y > 4 ? RED : SHINE,
    );
  for (const x of [-2.6, 0, 2.6])
    m.turned(x, 3.2, [0.3, 4.15, 0.34, 4.4, 0.16, 4.7, 0.05, 5], m.fine ? 8 : 4, WHITE);
  dome(m, 0, 1.4, 4.15, 2.1, WHITE);
}
export function temple(m, l) {
  const stone = { cell: 'wall1', tint: 0xf0c490, glow: 0.12 };
  // a platform with steps
  m.block(-4.2, 4.2, 0, 1.1, -7.2, 4.4, { ...stone, shade: [0.7, 1] }, 'flrt', [0, 0.1, 1, 0.5]);
  for (let i = 0; i < 4; i++) {
    const z = 4.4 + i * 0.34;
    m.block(-1.6, 1.6, 0, 0.88 - i * 0.22, z, z + 0.34, stone, 'flrt', [0, 0.5, 1, 0.6]);
  }
  for (const y of [0.2, 1.12])
    edge(l, [
      [-4.25, y, -5],
      [-4.25, y, 4.45],
      [4.25, y, 4.45],
      [4.25, y, -5],
    ]);
  hall(m, l);
  // the great tower stands behind the hall, on a house of its own, with four small ones at its corners
  m.block(-2.75, 2.75, 1.1, 4.4, -6.6, -0.5, WHITE, 'fklrt', [0, 0.2, 1, 0.6]);
  m.block(-2.9, 2.9, 4.1, 4.5, -6.75, -0.4, PALE, 'fklrt', [0, 0, 3, 1]);
  const top = spire(m, l, 0, -3.6, 4.4, 2.55, 11.5);
  if (m.fine) for (const x of [-2.5, 2.5]) for (const z of [-1.2, -6]) spire(m, l, x, z, 3.4, 0.75, 4.2, 8);
  // the flag: a long red pennant that is renewed by the faithful every few weeks
  const flag = { tint: 0xd8402a, loose: 0.8, glow: 0.2 },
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
export function clockTower(m, l) {
  const wall = { cell: 'wall1', tint: 0xf09a60, glow: 0.2 },
    half = 1.9;
  m.block(-2.6, 2.6, 0, 0.9, -2.6, 2.6, { ...PALE, shade: [0.7, 1] }, 'fklrt');
  // three floors: from, to, how wide. Each has white corners and a ledge on top
  for (const [y0, y1, wide] of points(3, [0.9, 5.2, 1, 5.6, 9.4, 0.94, 9.8, 13.4, 0.88])) {
    const w = half * wide,
      ledge = [w * 1.414, y1, w * 1.62, y1 + 0.18, w * 1.62, y1 + 0.32, w * 1.36, y1 + 0.42];
    m.block(-w, w, y0, y1, -w, w, { ...wall, shade: [1.4, 0.7] }, 'fklr');
    for (const x of [-w, w]) for (const z of [-w, w]) m.pillar(x, z, 0.24, y0, y1, PALE);
    m.turned(0, 0, ledge, 4, PALE, [0.5, 0.9, 1], TAU / 8);
    const e = w + 0.3;
    for (const s of [-1, 1])
      edge(
        l,
        [
          [s * e, y0, e],
          [s * e, y1, e],
        ],
        WARM,
      );
    edge(
      l,
      [
        [-e, y0, -e],
        [-e, y1, -e],
      ],
      WARM,
    );
    edge(
      l,
      [
        [-e, y1 + 0.35, -e],
        [-e, y1 + 0.35, e],
        [e, y1 + 0.35, e],
        [e, y1 + 0.35, -e],
      ],
      RED,
    );
  }
  // all four sides are the same: a gate, two windows, the clock
  const top = half * 0.88;
  for (let i = 0; i < 4; i++)
    m.at(0, 0, 0, (i * TAU) / 4, () => {
      m.pane(-1.0, 1.0, 1.0, 3.6, half + 0.03, { tint: 0xffa850, glow: 0.8, shade: [1, 0.5] });
      for (const x of [-0.75, 0.75])
        m.pane(x - 0.4, x + 0.4, 6.1, 7.9, half * 0.94 + 0.03, {
          tint: 0xffa850,
          glow: 0.8,
          shade: [1, 0.5],
        });
      m.block(-1.35, 1.35, 10.2, 12.9, top, top + 0.1, PALE, 'flrtb');
      m.pane(-1.2, 1.2, 10.35, 12.75, top + 0.13, { cell: 'clock', glow: 0.8 });
    });
  kiosk(m, 0, 0, 13.8, 1.5, 2.6, PALE);
  // long chains from the top of the tower to the ground, like a tent
  for (let i = 0; i < 6; i++) {
    const a = (i / 5) * Math.PI;
    l.string(
      swag([0, 16, 0], [Math.cos(a) * 8, 3, Math.sin(a) * 4.5 - 1], 1, 6),
      l.fine ? 0.4 : 0.8,
      l.fine ? 0.11 : 0.15,
      i % 2 ? [RED] : [SHINE],
    );
  }
}
