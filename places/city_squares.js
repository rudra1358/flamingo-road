/*
  city_squares.js: what stands where the rows of houses open (see OPENINGS in city_plan.js).

  Each function puts its pieces into the Model m. x = 0 is the middle of the opening, z = 0 the line of the house
  fronts, and z points towards the road. Only the gate stands in the middle of the road.
*/
import { TAU, hash } from '../sums.js';
import { clockTower, gate, kiosk, pigeonTower, temple, well } from './city_landmarks.js';
import { cable, cart, hanging, washing } from './city_street.js';

const WHITE = { cell: 'lime', tint: 0xfff6e6 },
  RED = { cell: 'lime', tint: 0xb8492f },
  ORANGE = { tint: 0xff8a14, rough: 0.7 };

// ------------------------------------------------------------------ small things
// a clay pot. r: its radius
function pot(m, x, y, z, r) {
  const line = [0.5, 0, 1, 0.75, 0.9, 1.3, 0.5, 1.6, 0.62, 1.8],
    clay = { cell: 'concrete', tint: 0xc4683c };
  m.at(x, y, z, 0, () => m.turned(0, 0, line, m.fine ? 10 : 6, clay, [0.7, 0.95, 1, 0.8]), { size: r });
}
// a big sunshade of cloth on a pole, with stripes of two colours
function umbrella(m, x, z, tint) {
  const sides = 8,
    high = 2.35,
    top = [x, high, z],
    at = (i, r, y) => [x + Math.cos((i / sides) * TAU) * r, y, z - Math.sin((i / sides) * TAU) * r];
  if (!m.far) m.pipe([x, 0, z, x, high + 0.1, z], 0.025, 4, { cell: 'wood', tint: 0x9a7a52 });
  for (let i = 0; i < sides; i++) {
    const [a, b] = [at(i, 1.35, high - 0.42), at(i + 1, 1.35, high - 0.42)],
      look = { tint: i % 2 ? tint : 0xf3e7cc, loose: [0.25, 0] };
    m.quad(a, b, top, top, look);
    m.quad(b, a, top, top, { ...look, shade: 0.5 });
    if (!m.far)
      m.quad(at(i, 1.36, high - 0.62), at(i + 1, 1.36, high - 0.62), b, a, { ...look, loose: [0.5, 0.25] });
  }
}
const SHADES = [0xd8432c, 0x2f7fb4, 0xe0a326, 0x3b8d58, 0xd06a92]; // the colours of sunshades
// a heap of fruit or flowers. r: its radius
function heap(m, x, z, r, tint) {
  if (m.far)
    return m.block(
      x - r * 0.8,
      x + r * 0.8,
      0,
      r * 0.8,
      z - r * 0.8,
      z + r * 0.8,
      { cell: 'fruit', tint },
      'flrt',
    );
  const line = [r, 0.03, r * 0.8, r * 0.55, r * 0.4, r * 0.95, 0, r * 1.05];
  m.turned(x, z, line, m.fine ? 10 : 6, { cell: 'fruit', tint, rough: 0.5, around: 2 }, [0.55, 0.85, 1]);
}
const FRUIT = [0xf08a1c, 0xb8322c, 0x8fae44, 0xf5c030, 0x7a3a6a, 0xe9e0c4];
// a string of marigolds from a to b
function garland(m, a, b, sag) {
  if (!m.far) m.pipe(hanging(a, b, sag, m.fine ? 9 : 4), 0.05, m.fine ? 5 : 3, ORANGE);
}

// ------------------------------------------------------------------ old trees
export const TREE = -1.2; // where the trunk stands. The tree itself comes from trees() in city.js
// a bench of masonry around the tree, where people sit, water in clay pots, and a small shrine
function tree(m) {
  if (m.far) return m.turned(0, TREE, [1.6, 0, 1.6, 0.56, 0, 0.56], 6, WHITE);
  const sides = m.fine ? 18 : 8,
    bench = [1.55, 0, 1.55, 0.42, 1.68, 0.44, 1.68, 0.56, 0, 0.56];
  m.turned(0, TREE, bench, sides, { ...WHITE, around: 4 }, [0.7, 0.95, 1, 1, 0.9]);
  m.turned(0, TREE, [1.57, 0.12, 1.57, 0.3], sides, RED);
  m.turned(0, TREE, [0.38, 0.5, 0.33, 1.7], m.fine ? 10 : 6, { ...RED, shade: [0.8, 1] }); // the trunk is painted
  m.at(-0.75, 0.56, TREE + 0.75, 0.2, () => shrine(m));
  for (let i = 0; i < 4; i++) pot(m, 0.45 + (i % 2) * 0.42, 0.56, TREE + 1.05 - 0.36 * (i >> 1), 0.17);
}
// a niche with something orange in it, a little tower and a red flag
function shrine(m) {
  const tower = [0.36, 0.72, 0.3, 0.95, 0.2, 1.2, 0.07, 1.4, 0.09, 1.46, 0, 1.6];
  m.block(-0.3, 0.3, 0, 0.72, -0.28, 0.28, WHITE, 'fklrt');
  m.pane(-0.19, 0.19, 0.08, 0.58, 0.285, { tint: 0x2a1408 });
  m.quad([-0.09, 0.1, 0.29], [0.09, 0.1, 0.29], [0.07, 0.4, 0.29], [-0.07, 0.4, 0.29], ORANGE);
  m.turned(0, 0, tower, m.fine ? 8 : 4, WHITE, [0.9, 1, 1, 1], TAU / 16);
  m.pipe([0, 1.5, 0, 0, 2.5, 0], 0.012, 3, { tint: 0x8a6a48 });
  const flag = { tint: 0xd8402a, loose: 0.5 };
  for (const x of [0, 0.38]) m.quad([x, 2.12, 0], [0.38 - x, 2.12, 0], [0, 2.48, 0], [0, 2.48, 0], flag); // from both sides
}

// ------------------------------------------------------------------ lanes and markets
// washing hangs across the lane from house to house, on two floors
function lane(m, wide) {
  const x = wide / 2 - 0.3;
  washing(m, [-x, 6.4, -1.6], [x, 6.8, -2.2], 3, false);
  washing(m, [-x, 8.6, -6], [x, 8.2, -5], 8, false);
  if (!m.far)
    for (let i = 0; i < 3; i++) cable(m, [-x, 5.4 + i * 0.5, -0.4 - i], [x, 5.9 + i * 0.3, -0.8 - i], 0.4);
  m.at(-0.5, 0, -7.5, 0.7, () => cart(m));
}
// two rows of carts, and of heaps that lie on cloths under sunshades
function market(m, wide) {
  const n = Math.floor(wide / 3.2);
  for (let i = 0; i < 2 * n; i++) {
    const x = -wide / 2 + 1.8 + (i % n) * 3.2 + (i >= n ? 1 : 0),
      z = i < n ? -1.6 : -5.6;
    if (i % 3 === 1) m.at(x, 0, z, hash(i) * 0.6 - 0.3, () => cart(m));
    else {
      umbrella(m, x, z, SHADES[i % SHADES.length]);
      const [a, b, front, back] = [x - 1.1, x + 1.1, z + 0.9, z - 0.7];
      m.quad([a, 0.03, front], [b, 0.03, front], [b, 0.03, back], [a, 0.03, back], {
        cell: 'tarp',
        tint: 0xdfe6ee,
      });
      for (let k = 0; k < 5; k++) {
        const behind = k > 2;
        heap(
          m,
          x - 0.8 + (k % 3) * 0.75 + (behind ? 0.35 : 0),
          z + (behind ? -0.1 : 0.5),
          0.26 + 0.08 * hash(k + i),
          FRUIT[(i * 2 + k) % 6],
        );
      }
    }
  }
}

// ------------------------------------------------------------------ the landmarks, and what stands around them
function templeSquare(m, wide) {
  // it looks back at the riders who come along, and its tower stands out from the row, so that one can see it from far away
  m.at(3.6, 0, -0.2, -TAU / 4, () => temple(m), { size: 0.68 });
  // strings of flowers over its steps
  for (let i = 0; i < 3; i++) garland(m, [0.62, 2.42, 1.9 - i * 1.42], [0.62, 2.42, 0.5 - i * 1.42], 0.3);
  flowerStall(m, -7.4, -1.6, SHADES[0]);
  flowerStall(m, -3.6, -2.6, SHADES[2]);
  // a big bell under a roof of its own
  const [x, z] = [-wide / 2 + 5, -7];
  kiosk(m, x, z, 0, 1.2, 3, WHITE);
  m.turned(x, z, [0.26, 2, 0.2, 2.15, 0.15, 2.4, 0, 2.5], m.fine ? 12 : 6, {
    tint: 0xc9963a,
    rough: 0.3,
    metal: 0.9,
  });
}
// flowers for the temple: heaps on a table, and garlands that hang down from the sunshade
function flowerStall(m, x, z, tint) {
  umbrella(m, x, z, tint);
  m.block(x - 0.8, x + 0.8, 0, 0.7, z - 0.4, z + 0.3, { cell: 'wood', tint: 0x8d6a48 }, 'flrt');
  for (let i = 0; i < 4; i++)
    m.at(0, 0.7, 0, 0, () => heap(m, x - 0.6 + i * 0.4, z, 0.18, i % 2 ? 0xff8a14 : 0xf5c21a));
  for (let i = 0; i < 5; i++) {
    const at = x - 0.8 + i * 0.4;
    garland(m, [at, 1.9, z + 0.6], [at + 0.05, 1.9, z + 0.62], 0.7);
  }
}
function clockSquare(m) {
  // the tower stands in front of the row, so that one can see it from far away
  m.at(0, 0, -0.4, 0, () => clockTower(m), { size: 0.68 });
  umbrella(m, -5.6, -1.9, SHADES[1]);
  umbrella(m, 5.4, -1.9, SHADES[2]);
  m.at(-5.4, 0, -4.4, 0.15, () => cart(m));
}
function wellSquare(m) {
  m.at(2.4, 0, -4.2, 0, () => well(m));
  m.at(-5.6, 0, -4.6, 0, () => pigeonTower(m));
  for (let i = 0; i < (m.far ? 0 : 5); i++) pot(m, 4.8 + (i % 3) * 0.45, 0, -2.4 - (i >> 1) * 0.4, 0.22);
  m.at(-1.4, 0, -8.2, 0.4, () => cart(m));
}

// ------------------------------------------------------------------ which is which
const SQUARES = { tree, lane, market, temple: templeSquare, clock: clockSquare, well: wellSquare };
export const LANDMARKS = ['gate', 'temple', 'clock']; // these can be seen from far away, the others are low
/*
  Puts what belongs into an opening. strip: see strip.js. The gate stands across the road, so the two
  openings to the left and to the right of it count as one
*/
export function fillOpening(strip, { side, from, to, what }) {
  const x = (from + to) / 2,
    m = strip.patch(x);
  if (what !== 'gate') m.at(x, 0.12, side * 8.8, side < 0 ? 0 : Math.PI, () => SQUARES[what](m, to - from));
  else if (side < 0) m.at(x, 0, 0, -Math.PI / 2, () => gate(m));
}
