/*
  snow_land.js: the shape of the land at the high pass, and what stands where along it.

  The land repeats after LONG metres. Only at high speed a ride through the pass is longer than that (see STAY in
  run.js). On the left it climbs towards the mountains, on the right it falls into a valley with a frozen lake. Where the
  road is cut into deep snow, the land steps up beside it; the cut face itself is built in snow_walls.js and hides that
  step.

  height() and HEIGHT say the same, once for us and once for the shader of the ground.
*/
import { AIR } from '../air.js';
import { TAU, lerp, smooth } from '../sums.js';

export const LONG = 960;
// where the road is cut into deep snow: [from, to, how high]
export const WALLS = {
  left: [
    [16, 152, 4.6],
    [228, 330, 5.6],
    [404, 496, 4.4],
    [650, 744, 3.8],
  ],
  right: [[238, 328, 3.4]],
};
// level ground beside the road, for something to stand on: [from, to, how wide]
export const LEVEL = {
  left: [
    [166, 214, 10],
    [340, 394, 20],
  ],
  right: [
    [336, 400, 18],
    [430, 474, 9],
    [584, 624, 13],
  ],
};
const TAPER = 24, // so many metres after it begins a wall has its full height
  EVEN = 14, // and level ground its full width
  DEEP = 56, // the floor of the valley is this far below the road
  FOOT = -4.2, // the mountain above the next tunnel (ridge.js) stands at this height: the land must not be lower there
  W = TAU / LONG;

export const wrap = x => ((x % LONG) + LONG) % LONG;
const along = (list, soft, q) =>
  list.reduce(
    (sum, [from, to, much]) => sum + much * smooth(from, from + soft, q) * smooth(to, to - soft, q),
    0,
  );
const alongGLSL = (list, soft) =>
  list
    .map(
      ([from, to, much]) =>
        `${much.toFixed(2)} * smoothstep(${from.toFixed(1)}, ${(from + soft).toFixed(1)}, q) * smoothstep(${to.toFixed(1)}, ${(to - soft).toFixed(1)}, q)`,
    )
    .join(' + ');

// how high the wall of snow is here. side: 'left' or 'right'
export function wallHeight(side, q) {
  const s = q * W;
  return along(WALLS[side], TAPER, q) * (1 + 0.1 * Math.sin(s * 21) + 0.07 * Math.sin(s * 47 + 1));
}

export function height(x, z) {
  const q = wrap(x),
    a = Math.abs(z),
    side = z < 0 ? 'left' : 'right',
    s = q * W,
    d = Math.max(0, a - 5.4 - along(LEVEL[side], EVEN, q)), // how far beyond the level ground
    drifts = (0.24 * Math.sin(s * 40 + z * 0.21) + 0.2 * Math.sin(s * 27 - z * 0.33 + 2)) * smooth(7, 13, a);
  let y = wallHeight(side, q) * smooth(6.4, 7.6, a) + drifts;
  if (z < 0)
    return (
      y +
      34 * (1 - Math.exp(-d / 130)) +
      (2.4 * Math.sin(s * 9 + z * 0.035) + 1.5 * Math.sin(s * 17 - z * 0.05 + 1)) * smooth(8, 60, d)
    );
  y +=
    -DEEP * (1 - Math.exp(-Math.pow(d / 80, 1.25))) +
    (3.4 * Math.sin(s * 11 + z * 0.012) + 1.8 * Math.sin(s * 23 - z * 0.02 + 2)) *
      smooth(6, 40, d) *
      smooth(150, 90, d);
  // the land comes up to meet the tunnels: where this place begins and ends, and wherever the next one is
  const t = x - AIR.uCave.value.x - AIR.uOrigin.value,
    spur = Math.max(smooth(594, 724, q), smooth(150, 20, q), smooth(-166, -36, t) * smooth(270, 140, t));
  return lerp(y, Math.max(y, FOOT), spur);
}
export const HEIGHT = /* glsl */ `
  float q = mod(x, ${LONG}.), a = abs(z), s = q * ${W.toFixed(9)}; bool left = z < 0.;
  float deep = (left ? ${alongGLSL(WALLS.left, TAPER)} : ${alongGLSL(WALLS.right, TAPER)}) * (1. + .10 * sin(s * 21.) + .07 * sin(s * 47. + 1.));
  float d = max(0., a - 5.4 - (left ? ${alongGLSL(LEVEL.left, EVEN)} : ${alongGLSL(LEVEL.right, EVEN)}));
  float drifts = (.24 * sin(s * 40. + z * .21) + .20 * sin(s * 27. - z * .33 + 2.)) * smoothstep(7., 13., a);
  float y = deep * smoothstep(6.4, 7.6, a) + drifts;
  if (left) return y + 34. * (1. - exp(-d / 130.)) + (2.4 * sin(s * 9. + z * .035) + 1.5 * sin(s * 17. - z * .05 + 1.)) * smoothstep(8., 60., d);
  y += -${DEEP}. * (1. - exp(-pow(d / 80., 1.25))) + (3.4 * sin(s * 11. + z * .012) + 1.8 * sin(s * 23. - z * .02 + 2.)) * smoothstep(6., 40., d) * smoothstep(150., 90., d);
  float t = x - uCave.x - uOrigin, spur = max(max(smoothstep(594., 724., q), smoothstep(150., 20., q)), smoothstep(-166., -36., t) * smoothstep(270., 140., t));
  return mix(y, max(y, ${FOOT}), spur);`;

// ------------------------------------------------------------------ single things in chosen spots
const PATCH = 120; // LONG has to be a whole number of these
/*
  Like kit.scatter, but instead of dice there is a list: spots: [{ x, z, turn, size, y, ... }, ...]. x counts from
  where the pass begins, and comes back after LONG metres.
*/
export function place(kit, spots, { parts, ...more }) {
  const table = Array.from({ length: LONG / PATCH }, () => []);
  for (const { x, ...spot } of spots) table[Math.floor(x / PATCH)].push({ ...spot, x: x % PATCH });
  return kit.scatter({
    every: PATCH,
    per: Math.max(...table.map(list => list.length)),
    near: -30,
    far: 330,
    parts,
    where: (k, dice, i) => table[((k % table.length) + table.length) % table.length][i] || null,
    ...more,
  });
}
