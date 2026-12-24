/*
  city_plan.js: what stands where in the old city.

  The street is 720 m long and then starts all over again. At high speed a ride through one place is longer than that
  (see STAY in run.js), so you come past the first corners a second time.
  Openings in the two rows of houses are set by hand. Between them the rows are filled with houses by dice that always
  fall the same way, so the city looks the same every time.
*/
import { LONG } from './strip.js';
import { GROUND, UPPER } from './city_houses.js';
import { dice } from '../parts.js';

export const LEFT = -1,
  RIGHT = 1; // the left row stands in the sun, the right one in the shade
// a front that looks at the road, and one that looks back at the rider who comes along
const facing = side => (side === LEFT ? 0 : Math.PI);
const BACKWARDS = -Math.PI / 2;

// where a row opens: side, from, to, what is there, and how far from the middle of the road the houses behind it stand
export const OPENINGS = [
  { side: LEFT, from: 36, to: 43, what: 'tree', behind: 16 },
  { side: RIGHT, from: 52, to: 65, what: 'lane', behind: 25 },
  { side: RIGHT, from: 96, to: 103, what: 'tree', behind: 16 },
  { side: LEFT, from: 106, to: 126, what: 'temple', behind: 24 },
  { side: RIGHT, from: 152, to: 170, what: 'market', behind: 22 },
  { side: LEFT, from: 184, to: 195, what: 'lane', behind: 25 },
  { side: LEFT, from: 236, to: 246, what: 'gate' },
  { side: RIGHT, from: 236, to: 246, what: 'gate' },
  { side: RIGHT, from: 300, to: 316, what: 'clock', behind: 24 },
  { side: LEFT, from: 318, to: 325, what: 'tree', behind: 16 },
  { side: LEFT, from: 362, to: 384, what: 'well', behind: 25 },
  { side: RIGHT, from: 384, to: 391, what: 'tree', behind: 16 },
  { side: RIGHT, from: 428, to: 441, what: 'lane', behind: 25 },
  { side: LEFT, from: 470, to: 477, what: 'tree', behind: 16 },
  { side: RIGHT, from: 470, to: 488, what: 'market', behind: 22 },
  { side: LEFT, from: 516, to: 526, what: 'gate' },
  { side: RIGHT, from: 516, to: 526, what: 'gate' },
  { side: LEFT, from: 546, to: 566, what: 'temple', behind: 24 },
  { side: RIGHT, from: 574, to: 592, what: 'clock', behind: 24 },
  { side: LEFT, from: 642, to: 653, what: 'lane', behind: 25 },
  { side: RIGHT, from: 662, to: 669, what: 'tree', behind: 16 },
  { side: LEFT, from: 696, to: 703, what: 'tree', behind: 16 },
];

// ------------------------------------------------------------------ houses
// how a coat of paint fades: the colours of a whole house are multiplied by one of these
const FADED = [
  [1, 1, 1],
  [1.08, 0.97, 0.88],
  [0.88, 0.96, 1.04],
  [0.96, 1.05, 0.92],
  [1.1, 1.04, 0.96],
  [0.9, 0.87, 0.84],
];
// the shady row is lower, or its shadow would cover the whole road
const NOT = { [LEFT]: ['low'], [RIGHT]: ['tall', 'flats'] };
// which of these is as wide as the plot, and has not been used lately? Chance has a say in it, too
function choose(kinds, wide, used, r, not = []) {
  let best = null,
    most = -Infinity;
  for (const name in kinds) {
    if (kinds[name][0] !== wide || not.includes(name)) continue;
    const last = used.lastIndexOf(name),
      age = (last < 0 ? 99 : used.length - last) + r(0, 2);
    if (age > most) [best, most] = [name, age];
  }
  used.push(best);
  return best;
}
/*
  A closed row of houses, side by side from one point to another. spot(at, r) says where the one with its middle at "at"
  stands: { x, z, turn }. What comes out is a list of
    { x, z, turn, wide, ground, upper, base, stretch, tint }
  wide: how much its width is stretched, base: the height of its first floor, stretch: how much its storeys are stretched
*/
function row(side, from, to, seed, used, spot) {
  const r = dice(seed),
    widths = [...new Set(Object.values(UPPER).map(kind => kind[0]))],
    houses = [];
  let sum = 0;
  while (to - from - sum > Math.min(...widths) * 0.7) {
    const wide = widths[Math.floor(r() * widths.length)];
    houses.push(wide);
    sum += wide;
  }
  const fit = (to - from) / sum; // the row has to close exactly
  let at = from;
  return houses.map(wide => {
    const ground = choose(GROUND, wide, used.ground, r);
    at += wide * fit;
    return {
      ...spot(at - (wide * fit) / 2, r),
      wide: fit,
      ground,
      upper: choose(UPPER, wide, used.upper, r, NOT[side]),
      base: GROUND[ground][1] * r(0.94, 1.12),
      stretch: r(0.93, 1.1),
      tint: FADED[Math.floor(r() * FADED.length)],
    };
  });
}
// the houses along the road
function along(side, from, to, used) {
  const houses = row(side, from, to, from + side + 1000, used, (x, r) => ({
    x,
    z: side * r(7.7, 8.9),
    turn: facing(side),
  }));
  // here and there a house in the shady row has one storey only, and lets the sun through
  if (side === RIGHT)
    houses.forEach((house, i) => {
      if (i % 5 !== 2 || house.upper === 'low') return;
      house.wide *= UPPER[house.upper][0]; // its width in metres
      house.wideUpper = house.wide / UPPER.low[0];
      house.wide /= GROUND[house.ground][0];
      house.upper = 'low';
    });
  return houses;
}
const INSIDE = 10.9; // from the middle of the road to the back wall of the shops
// the houses around an opening: some at its far end, which look back at you, and some behind it
function around({ side, from, to, behind }, used) {
  if (!behind) return [];
  // it begins where the shop of the house at the corner ends, or its side wall would stand in the middle of that shop
  const atEnd = row(side, 8.8, behind, to + side, used, z => ({ x: to - 0.35, z, turn: BACKWARDS })),
    squeeze = (behind - INSIDE) / (behind - 8.8);
  for (const house of atEnd) {
    house.z = side * (INSIDE + (house.z - 8.8) * squeeze);
    house.wide *= squeeze;
  }
  return [
    ...atEnd,
    ...row(side, from - 5, to + 1, to + side + 50, used, x => ({ x, z: side * behind, turn: facing(side) })),
  ];
}
// all houses of the city, in the order in which you pass them
export function plan() {
  const all = [],
    used = { upper: [], ground: [] };
  for (const side of [LEFT, RIGHT]) {
    const gaps = OPENINGS.filter(o => o.side === side);
    let from = gaps[gaps.length - 1].to - LONG; // the row goes on from the end of the street to its beginning
    for (const gap of gaps) {
      all.push(...along(side, from, gap.from, used), ...around(gap, used));
      from = gap.to;
    }
  }
  for (const house of all) house.x = (house.x + LONG) % LONG;
  return all.sort((a, b) => a.x - b.x);
}

// ------------------------------------------------------------------ the pavement
const SCOOTERS = [0xb3261e, 0x23394f, 0xe9e4d8, 0x2f6b57, 0x1d1d1f, 0xc8a23a, 0x7d8b95].map(hex =>
  [16, 8, 0].map(k => (((hex >> k) & 255) / 255) ** 2.2),
);
const KINDS = ['scooter', 'bicycle', 'cart', 'cow', 'neem', 'bed', 'boxes', 'drum', 'board'];
// what is parked, sold or asleep on the pavement: a list of spots for each kind of thing
export function pavement() {
  const things = Object.fromEntries(KINDS.map(kind => [kind, []]));
  furnish(things, LEFT);
  furnish(things, RIGHT);
  return things;
}
const near = (list, x, far) => list.filter(spot => Math.abs(spot.x - x) < far).length;
// one side of the road. Things are put one after the other along it, so that nothing stands in anything else
function furnish(things, side) {
  const r = dice(40 + side),
    along = facing(side),
    free = OPENINGS.filter(o => (o.what === 'gate' || o.what === 'temple') && o.side === side); // they need the pavement
  let x = 2;
  const put = (what, z, turn, more) => things[what].push({ x, z: side * z, turn, ...more });
  while (x < LONG - 4) {
    const what = r();
    if (free.some(o => x > o.from - 6 && x < o.to + 1)) x += 4;
    else if (what < 0.17 && near(things.scooter, x, 30) < 7) {
      // some scooters side by side, with their front wheels to the wall
      for (let n = 2 + Math.floor(r(0, 3)); n > 0; n--) {
        const [z, turn] = [r(6.35, 6.55), side * (r(-0.2, 0.2) - Math.PI / 2)];
        put('scooter', z, turn, { tint: SCOOTERS[Math.floor(r() * SCOOTERS.length)] });
        x += r(0.72, 0.9);
      }
      x += r(0.5, 3);
    } else if (what < 0.3) {
      put('bicycle', r(6.5, 6.8), along + r(-0.1, 0.1));
      x += r(2, 5);
    } else if (what < 0.39) {
      x += 1.2;
      put('cart', 6.5, along + r(-0.15, 0.15));
      x += r(2, 5);
    } else if (what < 0.46 && !near(things.cow, x, 55)) {
      // cows are rare, so that each of them is something to see
      x += 1.2;
      put('cow', 6.35, (r() < 0.5 ? 0 : Math.PI) + r(-0.3, 0.3), { size: r(0.86, 0.96) });
      x += r(3, 12);
    } else if (what < 0.54) {
      // a young tree that has broken through the slabs. It has to stay narrow: its crown must not hang over the road
      put('neem', 7.05, r(0, 6), { size: [0.47, r(0.66, 0.8), 0.47] });
      x += r(4, 9);
    } else if (what < 0.61) {
      x += 0.9;
      put('bed', r(6.7, 7), along + r(-0.2, 0.2));
      x += r(1.5, 4);
    } else if (what < 0.73) {
      put('boxes', 7, along + r(-0.3, 0.3));
      if (r() < 0.5) put('drum', r(6.5, 7), 0, { x: x + 1 });
      x += r(1.8, 4);
    } else if (what < 0.83) {
      put('board', r(6.2, 6.6), side * 1.3 + r(-0.3, 0.3));
      x += r(1, 3);
    } else x += r(1.5, 5);
  }
}
