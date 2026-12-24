/*
  hills_land.js: the lie of the land in the green mountains, and what the ground there looks like.

  The road runs along the side of a mountain. On the left (z < 0) there is a ditch, a bank that was cut into the
  red earth, and above it the slope. On the right (z > 0) lies a shelf a little below the road, mostly planted with tea, and
  behind it the land falls away into the valley. The whole landscape repeats after 800 m; PLAN says where things are.
*/
import { AIR } from '../air.js';
import { TAU, lerp, smooth } from '../sums.js';
import { CARPET } from './hills_leaves.js';

export const LONG = 800; // after so many metres the landscape repeats
export const FLOOR = -26; // the bottom of the valley
const BASIN = -1.1; // the bottom of the basins below the waterfalls
// what is where: metres from the beginning of the place
export const PLAN = {
  falls: [165, 645], // the two waterfalls, on the left
  tea: [300, 415], // from here to there tea grows on the left, too, and there is no steep bank
  woods: [
    [200, 284],
    [500, 622],
  ], // forest on both sides of the road
  hamlet: [232, 292], // a few houses on a terrace below the road
  bridge: 455, // the railway bridge across the road and the valley. The first tunnel is at 520
};
export const once = x => x - LONG * Math.floor(x / LONG); // where in the landscape we are, 0 to 800
export const between = (u, from, to, edge) => smooth(from - edge, from, u) * (1 - smooth(to, to + edge, u));

// ------------------------------------------------------------------ how high the land is
const FOOT = -4.2; // here the mountain at the end of the road begins (ridge.js), and it reaches 140 m towards us
// how far it is to the next tunnel. In front of it the valley comes to an end, so that the mountain stands on
// something. A tunnel behind us does not count
const toTunnel = x => {
  const far = AIR.uCave.value.x + AIR.uOrigin.value - x;
  return far < -119 ? 1e4 : far;
};
// how high the bank beside the road is (only LOW metres where tea grows above it), and how the slope behind it climbs, a
// metres from the middle of the road
const LOW = 1.7,
  teaPart = x => between(once(x), PLAN.tea[0], PLAN.tea[1], 24);
export const bankHigh = x =>
  lerp(
    3.3 + 0.8 * Math.sin((x * TAU * 7) / LONG) + 0.35 * Math.sin((x * TAU * 17) / LONG + 1),
    LOW,
    teaPart(x),
  );
export const climb = a => 34 * (1 - Math.exp(-Math.max(a - 7.5, 0) / 30));
export function height(x, z) {
  const a = Math.abs(z),
    w = (x * TAU) / LONG,
    u = once(x);
  if (z < 0) {
    const tea = teaPart(x),
      bank = bankHigh(x) * smooth(6, 7.5, a),
      slope = lerp(34, 13, tea) * (1 - Math.exp(-Math.max(a - 7.5, 0) / lerp(30, 40, tea))),
      humps =
        (2.4 * Math.sin(w * 6 - a * 0.05) * Math.cos(w * 4 + a * 0.07) +
          1.1 * Math.sin(w * 13 - a * 0.11 + 2)) *
        smooth(9, 30, a),
      ditch = -0.3 * smooth(4.9, 5.15, a) * (1 - smooth(5.35, 5.7, a)),
      // the two basins, and the mountain behind the first of them, which is steeper there
      [d0, d1] = PLAN.falls.map(at => Math.abs(u - at)),
      hill = ditch + bank + slope + humps + 8 * smooth(13, 20, a) * (1 - smooth(9, 26, d0));
    const first = lerp(hill, lerp(BASIN, hill + 3, smooth(13.5, 18, a)), 1 - smooth(9, 14, d0));
    return lerp(first, lerp(BASIN, first, smooth(15.5, 24, a)), 1 - smooth(13, 19, d1));
  }
  const brow = -3.1 - 1.3 * Math.sin(w * 5 + 0.6) - 0.7 * Math.sin(w * 11 + 2),
    end = 23 + 6 * Math.sin(w * 3 + 1), // of the shelf
    terrace = between(u, PLAN.hamlet[0], PLAN.hamlet[1], 26) * smooth(17, 23, a) * (1 - smooth(46, 60, a));
  let h = lerp(-0.1, brow, smooth(5.9, 10, a)) + (FLOOR - brow) * smooth(end, end + 38, a);
  h = lerp(h, -9, terrace);
  return lerp(h, Math.max(h, FOOT), 1 - smooth(140, 250, toTunnel(x)));
}
export const heightGLSL = /* glsl */ `
  float a = abs(z), w = x * ${(TAU / LONG).toFixed(9)}, u = x - ${LONG}. * floor(x / ${LONG}.);
  if (z < 0.) {
    float tea = smoothstep(${PLAN.tea[0] - 24}., ${PLAN.tea[0]}., u) * (1. - smoothstep(${PLAN.tea[1]}., ${PLAN.tea[1] + 24}., u));
    float bank = mix(3.3 + .8 * sin(w * 7.) + .35 * sin(w * 17. + 1.), ${LOW}, tea) * smoothstep(6., 7.5, a);
    float slope = mix(34., 13., tea) * (1. - exp(-max(a - 7.5, 0.) / mix(30., 40., tea)));
    float humps = (2.4 * sin(w * 6. - a * .05) * cos(w * 4. + a * .07) + 1.1 * sin(w * 13. - a * .11 + 2.)) * smoothstep(9., 30., a);
    float ditch = -.3 * smoothstep(4.9, 5.15, a) * (1. - smoothstep(5.35, 5.7, a)), d0 = abs(u - ${PLAN.falls[0]}.), d1 = abs(u - ${PLAN.falls[1]}.);
    float hill = ditch + bank + slope + humps + 8. * smoothstep(13., 20., a) * (1. - smoothstep(9., 26., d0));
    hill = mix(hill, mix(${BASIN}, hill + 3., smoothstep(13.5, 18., a)), 1. - smoothstep(9., 14., d0));
    return mix(hill, mix(${BASIN}, hill, smoothstep(15.5, 24., a)), 1. - smoothstep(13., 19., d1));
  }
  float brow = -3.1 - 1.3 * sin(w * 5. + .6) - .7 * sin(w * 11. + 2.), end = 23. + 6. * sin(w * 3. + 1.);
  float terrace = smoothstep(${PLAN.hamlet[0] - 26}., ${PLAN.hamlet[0]}., u) * (1. - smoothstep(${PLAN.hamlet[1]}., ${PLAN.hamlet[1] + 26}., u)) * smoothstep(17., 23., a) * (1. - smoothstep(46., 60., a));
  float h = mix(-.1, brow, smoothstep(5.9, 10., a)) + (${FLOOR}. - brow) * smoothstep(end, end + 38., a);
  h = mix(h, -9., terrace);
  float far = uCave.x + uOrigin - x; if (far < -119.) far = 1e4;
  return mix(h, max(h, ${FOOT}), 1. - smoothstep(140., 250., far));`;

// ------------------------------------------------------------------ rows of tea
// Tea bushes stand in rows along the slope. Row n is this far from the middle of the road, at the spot x
export const ROW = 1.6; // metres from one row to the next
export const rowAt = (x, n) =>
  n * ROW + 0.9 * Math.sin((x * TAU * 9) / LONG + 1) + 0.35 * Math.sin((x * TAU * 23) / LONG);
// is there tea at this distance (a) from the middle of the road, on that side?
export function teaHere(u, a, side) {
  if (side < 0) return u > PLAN.tea[0] - 6 && u < PLAN.tea[1] + 6 && a > 8.4;
  const wood = PLAN.woods.some(([from, to]) => u > from - 8 && u < to + 8);
  return (
    !wood &&
    a > 8.6 &&
    a < 27 &&
    Math.abs(u - PLAN.bridge) > 9 &&
    !(u > PLAN.hamlet[0] - 16 && u < PLAN.hamlet[1] + 16 && a > 17)
  );
}

// ------------------------------------------------------------------ what the ground looks like
/*
  The same text serves laptops and phones. Photographs have the same names in both, GRASS, EARTH, ROCK, CARPET and
  CANOPY: on a laptop they stand for textures, on a phone for layers of the pile (see phoneroad.js).
  Only laptops know how rough a point is; ROUGH() is empty on phones.
*/
const PAINT = /* glsl */ `
  // rows of tea from above: bright rounded tops, dark gaps between the bushes
  float teaRows(vec2 p, float away) {
    float w = p.x * ${(TAU / LONG).toFixed(9)}, c = (abs(p.y) - .9 * sin(w * 9. + 1.) - .35 * sin(w * 23.)) / ${ROW}, n = floor(c + .5), f = abs(c - n), k = abs(fract(p.x / 1.45 + n * .37) - .5);
    float bush = (1. - smoothstep(.24, .47, f)) * (1. - .55 * smoothstep(.30, .5, k));
    return mix(bush, .62, smoothstep(.25, .8, fwidth(c) * 1.6));
  }
  void paintLand(inout Ground g, vec2 p, float away, vec3 up) {
    float az = abs(p.y), u = p.x - ${LONG}. * floor(p.x / ${LONG}.); vec4 big = blots(p, 18.), med = blots(p + 40., 3.);
    vec2 wall = vec2(p.x, vAt.y), slope = vec2(p.x + vAt.y * .35, az + vAt.y); // along the ground, however steep it is
    float steep = smoothstep(.84, .56, up.y + (med.r - .5) * .25);
    vec3 grass = spread(GRASS, p, 1.7).rgb * mix(vec3(.30, .46, .36), vec3(.86, .80, .54), big.r * .4 + med.g * .35 + blots(p, .8).b * .25);
    grass = mix(grass, spread(EARTH, p, 2.).rgb * vec3(.75, .85, .95), smoothstep(.54, .66, med.b * .6 + blots(p, .9).r * .4) * smoothstep(6.2, 5.2, az) * .9);
    vec3 thicket = spread(CARPET, slope, 2.4).rgb * mix(vec3(.16, .27, .22), vec3(.62, .64, .36), big.g * .55 + med.b * .45);
    ROUGH(.8)
    if (p.y < 0.) {
      // the bank: red earth, black where the water runs down, with moss and green growing over it
      vec3 earth = spread(EARTH, wall, 2.6).rgb * vec3(.95, 1.1, 1.15) * (.45 + .8 * med.b), rock = spread(ROCK, wall, 5.).rgb * vec3(.34, .34, .31);
      float black = smoothstep(.50, .66, blots(vec2(p.x, vAt.y * .16) + 7., 1.6).r * .6 + big.b * .5), moss = smoothstep(.46, .62, med.a * .35 + med.g * .45 + big.a * .1 + (up.y - .45) * .5);
      vec3 bare = mix(mix(earth, rock, smoothstep(.55, .7, big.r)), vec3(.020, .021, .020), black * .75);
      bare = mix(bare, vec3(.075, .115, .022) * (.5 + med.r), moss * .85);
      vec3 land = mix(thicket, bare, smoothstep(.35, .62, steep - smoothstep(2.4, 4.2, vAt.y + med.r * 1.6) * .5));
      float low = smoothstep(6.4, 5.4, az + (med.r - .5) * 1.2);
      float tea = smoothstep(${PLAN.tea[0] - 14}., ${PLAN.tea[0]}., u) * smoothstep(${PLAN.tea[1] + 14}., ${PLAN.tea[1]}., u) * smoothstep(8., 9., az) * smoothstep(60., 50., az);
      land = mix(land, spread(CARPET, slope, 1.5).rgb * mix(vec3(.12, .16, .10), vec3(1.0, 1., .56) * (.75 + .4 * big.g), teaRows(p, away)), tea);
      land = mix(land, grass, low * (1. - steep) * .9);
      float water = smoothstep(5.05, 5.2, az) * smoothstep(5.62, 5.45, az);
      g.colour = mix(land, vec3(.035, .028, .02), water); g.wet = water * .9 + black * steep * .35; ROUGH(mix(.8, .25, max(water, black * steep)))
      g.slope = (blots(vec2(p.x * 1.6 - uTime * .9, p.y * 3.), .7).rg - .5) * .16 * water;
      // the basins of the two waterfalls: dark water, white where it falls in
      float across = min(abs(u - ${PLAN.falls[0]}.) * 1.25, abs(u - ${PLAN.falls[1]}.) * .8), pool = smoothstep(11., 9.6, across + (med.g - .5) * 3.) * smoothstep(6.1, 6.5, az + (med.b - .5) * .6) * smoothstep(.6, -.2, vAt.y);
      if (pool > 0.) {
        float foam = smoothstep(.52, .70, blots(p * vec2(1., 1.6) - vec2(uTime * .1, uTime * .5), 1.3).r * .7 + .62 * smoothstep(6.8, 10.5, az) * smoothstep(10., 3., across));
        g.colour = mix(g.colour, mix(vec3(.030, .045, .036), vec3(.62, .66, .66), foam), pool); g.wet = mix(g.wet, 1. - foam * .9, pool); ROUGH(mix(.8, mix(.05, .6, foam), pool))
        g.slope = mix(g.slope, (blots(p * 1.7 - vec2(uTime * .3, uTime * .8), .6).rg - .5) * .30, pool);
      }
      return;
    }
    // the shelf with tea, the slope behind it, and the floor of the valley
    float wood = max(${PLAN.woods.map(([from, to]) => `smoothstep(${from - 8}., ${from + 2}., u) * smoothstep(${to + 10}., ${to - 2}., u)`)}), house = smoothstep(${PLAN.hamlet[0] - 16}., ${PLAN.hamlet[0]}., u) * smoothstep(${PLAN.hamlet[1] + 16}., ${PLAN.hamlet[1]}., u) * smoothstep(17., 19., az);
    float tea = smoothstep(8.0, 8.8, az) * smoothstep(40., 34., az) * (1. - max(wood, house)) * smoothstep(7., 9., abs(u - ${PLAN.bridge}.));
    vec3 leaves = spread(CARPET, p, 1.5).rgb, land = mix(thicket, grass, smoothstep(.45, .6, big.b * .6 + med.r * .4) * (1. - wood * .7) * .8);
    float bush = teaRows(p, away); land = mix(land, leaves * mix(vec3(.12, .16, .10), vec3(1.15, 1.12, .62) * (.8 + .4 * big.g), bush), tea);
    // rice fields and the river
    float deep = smoothstep(-21., -24.5, vAt.y); vec2 f = floor((p + (big.rg - .5) * 9.) / vec2(17., 9.)); float n = hash(f);
    vec3 field = mix(vec3(.15, .26, .035), vec3(.26, .30, .06), n) * (.75 + .5 * med.r); float flooded = step(.72, hash(f + 5.)) * deep;
    float river = smoothstep(5.5, 4.6, abs(az - 98. - 12. * sin(p.x * ${(TAU / LONG).toFixed(9)} * 3. + 1.) - (big.r - .5) * 6.));
    land = mix(land, field, deep); land = mix(land, vec3(.05, .06, .045), max(river, flooded * .8));
    float edge = smoothstep(6.1, 5.0, az + (med.r - .5) * .8); land = mix(land, grass, edge * .8);
    g.colour = land; g.wet = max(river, flooded * .8); ROUGH(mix(.8, .06, g.wet))
  }`;
const photos = {
  GRASS: 'grass_color.webp',
  EARTH: 'laterite_color.webp',
  ROCK: 'rock_grey_color.webp',
  CARPET: CARPET.image,
};
export const LAND = {
  glsl: `
  uniform sampler2D ${Object.keys(photos).join(', ')};
  #define ROUGH(v) g.rough = v;
  ${PAINT}`,
  phone: { photos, glsl: `\n#define ROUGH(v)\n${PAINT}` },
};
export const PHOTOS = photos;
