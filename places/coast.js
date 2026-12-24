/*
  coast.js: the palm coast at sunset. On the left a stone wall, the beach and the open sea; on the right a village.
  It is the only place where the sun stands ahead of us. So the side of things that we see lies in the shade, and it is
  the bright sky at our back that lights it.

  What stands where is written down below, in metres from the beginning of the place. After 760 m it begins again.

    coast_sea.js       the beach and the waves
    coast_beach.js     the wall, boats, nets, the pier, the lighthouse, gulls, the capes far away
    coast_palms.js     palms
    coast_garden.js    bushes, fences, laundry, wells
    coast_village.js   houses, gardens, the chapel, the tea stall
*/
import { onPhone, photo } from '../kit.js';
import { hash } from '../sums.js';
import { boats, capes, catchOfTheDay, fishermen, gulls, lighthouse, pier, seaWall } from './coast_beach.js';
import { cricket, fences, undergrowth, wells, yards } from './coast_garden.js';
import { palm } from './coast_palms.js';
import { PHONE_HEIGHT, PHONE_SEA, ROCK, sandAt, sea } from './coast_sea.js';
import { LONG, spots } from './coast_tools.js';
import { bananas, chapel, flowers, gardenWalls, hammocks, houses, teaStall } from './coast_village.js';

// ------------------------------------------------------------------ the map
// houses on the right: [where, which look, how far from the middle of the road]
const HOUSES = [
  [34, 0, 9.2],
  [53, 1, 9.8],
  [72, 2, 9.0],
  [112, 3, 9.6],
  [131, 0, 9.2],
  [206, 1, 9.6],
  [226, 2, 9.0],
  [246, 3, 9.4],
  [300, 0, 9.0],
  [320, 1, 9.8],
  [392, 2, 9.2],
  [411, 3, 9.6],
  [430, 0, 9.0],
  [450, 1, 9.6],
  [536, 3, 9.2],
  [555, 2, 9.0],
  [596, 1, 9.8],
  [616, 0, 9.2],
  [690, 2, 9.4],
  [709, 3, 9.0],
  [729, 1, 9.6],
].map(([x, look, z], i) => ({ x, look, z, turn: (hash(i * 3.7) - 0.5) * 0.24, y: 0.05 }));
const STALLS = [
  { x: 92, z: 6.7, turn: 0.1 },
  { x: 576, z: 6.6, turn: -0.08 },
];
const CHAPEL = 274,
  PIER = 205;

// boats on the sand: [where, how far to the left, look, which way the bow points]
const BOATS = [
  [78, 11.5, 0, 1.15],
  [88, 9.6, 1, 0.8],
  [99, 12.2, 2, 1.35],
  [110, 10.0, 0, 1.9],
  [121, 11.8, 1, 1.0],
  [252, 9.2, 2, 0.6],
  [368, 9.8, 1, 1.2],
  [380, 11.0, 0, 0.9],
  [488, 11.6, 2, 1.1],
  [500, 10.2, 0, 1.6],
  [512, 12.6, 1, 1.2],
  [523, 9.8, 2, 0.75],
  [640, 9.4, 0, 1.0],
  [742, 10.4, 1, 1.3],
].map(([x, z, look, turn], i) => ({
  x,
  z: -z,
  look,
  turn,
  lean: (hash(i + 0.5) < 0.5 ? -1 : 1) * (0.1 + 0.16 * hash(i * 1.7)),
  y: 0.02,
}));
const NETS = [
  [84, 8.0],
  [105, 7.6],
  [127, 9.0],
  [260, 7.8],
  [374, 7.7],
  [494, 8.0],
  [517, 7.8],
  [646, 7.9],
].map(([x, z], i) => ({ x, z: -z, turn: i * 2.1 }));
const MATS = [
  [134, 8.6],
  [386, 8.4],
  [530, 8.8],
].map(([x, z], i) => ({ x, z: -z, turn: 0.2 * i }));
const AFLOAT = [
  [60, 74, 0.6],
  [170, 120, 2.4],
  [300, 88, 0.2],
  [365, 150, 2.9],
  [520, 96, 0.9],
  [610, 70, 2.6],
  [700, 130, 0.4],
].map(([x, z, turn]) => ({ x, z: -z, turn }));

// palms stand in groups: [where, side, how many]
const GROUPS = [
  [4, -1, 3],
  [46, -1, 3],
  [160, -1, 3],
  [216, -1, 2],
  [310, -1, 3],
  [326, 1, 3],
  [372, 1, 3],
  [416, -1, 3],
  [456, 1, 3],
  [560, -1, 3],
  [642, 1, 2],
  [682, -1, 3],
  [740, -1, 3],
  [14, 1, 3],
  [26, -1, 3],
  [62, 1, 2],
  [68, -1, 2],
  [101, 1, 2],
  [142, -1, 4],
  [150, 1, 4],
  [172, 1, 4],
  [186, -1, 3],
  [191, 1, 2],
  [236, -1, 3],
  [258, 1, 2],
  [288, 1, 2],
  [290, -1, 4],
  [338, 1, 4],
  [345, -1, 3],
  [362, 1, 4],
  [380, 1, 2],
  [402, -1, 3],
  [421, 1, 2],
  [440, -1, 2],
  [466, 1, 2],
  [482, -1, 2],
  [488, 1, 3],
  [512, 1, 2],
  [546, -1, 3],
  [566, 1, 2],
  [582, -1, 3],
  [606, 1, 2],
  [630, 1, 3],
  [622, -1, 3],
  [652, 1, 3],
  [664, -1, 4],
  [674, 1, 3],
  [700, 1, 2],
  [704, -1, 3],
  [724, -1, 2],
  [745, 1, 3],
];
const PALMS = GROUPS.flatMap(([x, side, many], g) =>
  Array.from({ length: many }, (_, i) => {
    const r = n => hash(g * 17.3 + i * 5.1 + n);
    return {
      x: x + (i - (many - 1) / 2) * 3.6 + (r(1) - 0.5) * 2.4,
      z: side * (side > 0 ? 11.4 + 5.5 * r(2) * r(2) + (i % 2) * 1.2 : 9.4 + 2.6 * r(2)),
      look: side > 0 ? (r(3) < 0.6 ? 0 : 1) : r(3) < 0.55 ? 2 : 1,
      turn: (r(4) - 0.5) * 1.1,
      size: 0.82 + 0.3 * r(5),
      y: -0.05,
    };
  }),
);
// four pairs of very old ones, so tall that their crowns meet high above the road
const GIANTS = [44, 214, 398, 636].flatMap((x, i) =>
  [-1, 1].map(side => ({
    x: x + side * 2.5,
    z: side * 12.2,
    turn: (side < 0 ? Math.PI : 0) + (hash(i + side) - 0.5) * 0.3,
    size: 1,
    y: -0.05,
  })),
);
// the coconut grove behind the village
const GROVE = Array.from({ length: 150 }, (_, i) => ({
  x: ((i + 0.8 * hash(i * 1.3)) * LONG) / 150,
  z: 24 + 34 * hash(i * 2.9 + 3) ** 1.3,
  turn: hash(i * 4.1) * 6.28,
  size: 0.8 + 0.5 * hash(i * 5.7),
}));

const WALLS = HOUSES.flatMap(({ x }, i) =>
  [-1, 0, 1]
    .filter(k => k || i % 3 === 0)
    .map(k => ({
      x: x + k * 5.1 - 0.6,
      z: 5.95,
      y: 0,
      tint: [
        [0.95, 0.78, 0.62],
        [0.98, 0.95, 0.88],
        [0.72, 0.86, 0.92],
        [0.93, 0.68, 0.62],
      ][(i + 2) % 4],
    })),
);
const FLOWERS = WALLS.filter((_, i) => hash(i * 9.1) < 0.42).map((w, i) => ({
  x: w.x + (hash(i) - 0.5) * 2,
  z: 5.95,
  size: 0.85 + 0.4 * hash(i * 2.2),
  tint: [
    [1, 1, 1],
    [1.2, 1.5, 0.9],
    [1.5, 1.4, 1.5],
  ][i % 3],
}));
const BANANAS = HOUSES.filter((_, i) => i % 2 === 0).map(({ x }, i) => ({
  x: x + 9.4,
  z: 8.4 + 2 * hash(i),
  turn: i * 1.7,
  size: 0.9 + 0.3 * hash(i * 3.3),
}));
const HAMMOCKS = [
  { x: 161, z: 9.8, turn: 0.2 },
  { x: 350, z: 9.6, turn: -0.2 },
  { x: 663, z: 9.7, turn: 0.1 },
];

// the green between the houses. Free of garden walls and stalls: these stretches of the road, from and to
const OPEN = [
  [4, 24],
  [146, 196],
  [278, 292],
  [332, 384],
  [462, 528],
  [628, 682],
  [739, 758],
];
const isOpen = x => OPEN.some(([a, b]) => x > a && x < b);
const scattered = (many, seed, make) =>
  Array.from({ length: many }, (_, i) =>
    make((((i + hash(i * 1.7 + seed)) * LONG) / many) % LONG, n => hash(i * 5.3 + n + seed), i),
  ).filter(Boolean);
const BUSHES = scattered(130, 3, (x, r) => {
  const front = isOpen(x) && r(1) < 0.55;
  return {
    x,
    z: front ? 7.2 + 1.4 * r(2) : 17 + 9 * r(2),
    turn: r(3) * 6,
    size: (front ? 0.7 : 0.95) + 0.65 * r(4),
    tint: r(5) < 0.7 ? [1, 1, 0.8] : r(5) < 0.85 ? [1.6, 0.8, 0.5] : [0.75, 0.9, 0.7],
  };
});
const CLUMPS = scattered(300, 11, (x, r) => ({
  x,
  z: 5.5 + (isOpen(x) ? 3.6 : 0.35) * r(2) ** 2 + (isOpen(x) ? 0 : 0.1),
  turn: r(3) * 6,
  size: 0.55 + 0.7 * r(4),
  tint: r(5) < 0.5 ? [1, 1, 1] : [1.5, 1.2, 0.8],
}));
const FENCES = OPEN.flatMap(([a, b], n) =>
  Array.from({ length: Math.floor((b - a) / 4) }, (_, i) => ({
    x: a + 2 + i * 4,
    z: 6.35 + 0.12 * Math.sin(i * 1.3 + n),
    turn: (hash(i + n) - 0.5) * 0.06,
    y: 0.06,
    tint: hash(i * 3.1 + n) < 0.7 ? [1, 1, 1] : [0.8, 0.74, 0.7],
    gap: (i + n) % 6 === 3,
  })),
).filter(f => !f.gap);
const YARDS = [
  [24, 10.4],
  [98, 12.5],
  [163, 8.6],
  [262, 11.6],
  [343, 8.8],
  [472, 8.7],
  [521, 8.8],
  [585, 12.5],
  [636, 8.6],
  [746, 9],
].map(([x, z], i) => ({ x, z, turn: (hash(i * 2.3) - 0.5) * 0.5 }));
const WELLS = [
  [182, 8.9],
  [288, 9],
  [372, 9],
  [508, 9.2],
  [676, 9],
].map(([x, z], i) => ({ x, z, turn: i * 0.9 }));
const CRICKET = [
  [146, -9.4],
  [560, -9.2],
].map(([x, z]) => ({ x, z, turn: 0.2 }));

// ------------------------------------------------------------------ the ground of the village, and the edge of the road
// The same lines for laptops and phones. EARTH, SAND and GRASS are photographs
const GROUND = /* glsl */ `
  // sand that lies on the edge of the road: thick outside, thinner and thinner towards the middle, in grains and streaks
  float dusted(vec2 p) { return smoothstep(3.0, 4.75, abs(p.y) + (blots(p * vec2(.35, 1.), 2.4).r - .5) * 2.1 + (blots(p, .30).a - .5) * 1.3); }
  vec3 roadside(vec2 p) {
    vec4 small = blots(p + 5., 1.4); vec3 sand = spread(SAND, p, 2.7).rgb * vec3(.92, .86, .78), earth = spread(EARTH, p, 2.3).rgb * vec3(.90, 1.22, 1.42);
    return mix(earth, sand, smoothstep(.85, .35, small.b * .6 + small.r * .4)) * (.78 + .4 * small.g);
  }
  vec3 landColour(vec2 p, float away) {
    vec3 sand = roadside(p); if (p.y < 0.) return sand;
    vec4 big = blots(p, 9.), small = blots(p + 5., 1.4), wide = blots(p + 60., 34.);
    // grass, burnt by the sun in some places, and behind the houses a floor of old leaves
    vec3 grass = spread(GRASS, p, 1.7).rgb * mix(vec3(1.35, 1.35, .70), vec3(2.0, 1.65, .80), small.g * .6 + wide.r * .4);
    float green = smoothstep(.34, .56, big.r * .62 + small.g * .30 + smoothstep(7., 17., p.y) * .20) * smoothstep(5.4, 7.2, p.y + (small.r - .5) * 1.6);
    // a trodden path winds through the village, with others from it to the road
    float middle = 15.2 + 1.7 * sin(p.x * .057) + .8 * sin(p.x * .131 + 2.), lane = abs(mod(p.x + 2.2 * sin(p.y * .35) + 9., 38.) - 19.) + step(middle, p.y) * 9.;
    float path = smoothstep(1.35, .55, min(abs(p.y - middle), lane) + (small.b - .5) * .9);
    vec3 c = mix(sand, grass, green * (1. - path * .9));
    // spots of light on the floor of the grove, and fields behind it
    float grove = smoothstep(18., 26., p.y) * smoothstep(72., 58., p.y), field = smoothstep(60., 74., p.y);
    c *= mix(1., .55 + .75 * smoothstep(.45, .62, small.a * .4 + big.g * .6), grove);
    float rows = smoothstep(.1, .0, abs(fract(p.y / 17. + .1 * sin(p.x * .02)) - .5) - .42 + .02) ; c = mix(c, vec3(.17, .24, .055) * (.6 + .8 * wide.g) * mix(.6, 1., rows), field);
    return c * (.84 + .3 * big.b);
  }`;
const LAND = /* glsl */ `
  uniform sampler2D uEarth, uEarthRelief, uGrass, uSand;
  ${GROUND.replaceAll('EARTH', 'uEarth').replaceAll('SAND', 'uSand').replaceAll('GRASS', 'uGrass')}
  void paintLand(inout Ground g, vec2 p, float away, vec3 up) {
    g.colour = landColour(p, away); g.rough = .95;
    g.slope = relief(uEarthRelief, p, 2.3) * .7 * smoothstep(50., 6., away) + (blots(p + 5., 1.4).rg - .5) * .5;
    if (p.y < -5.5) g.colour = vec3(.03, .05, .05); // below the sheet of the sea
  }`;
const PHONE_LAND = /* glsl */ `
  ${PHONE_SEA} ${GROUND}
  void paintLand(inout Ground g, vec2 p, float away, vec3 up) {
    if (p.y < -5.55) paintSea(g, p, away); else g.colour = landColour(p, away);
  }`;
// It has not rained here for weeks: the hollows, which road.js fills with water, are dry (t.wet says where they are)
const DRY =
    't.colour *= vec3(1.30, 1.40, 1.50) / (1. - .36 * t.wet); t.wet = 0.; t.colour = mix(t.colour, roadside(p), dusted(p) * .9);',
  // tarmac shines when one looks along it towards a low sun
  SHEEN = 't.rough = .74; t.slope = relief(uTarRelief, p, 3.1) * .7 * smoothstep(60., 6., away);',
  PHONE_SHEEN = `{ vec3 to = normalize(vHere - cameraPosition); float low = 1. + to.y, facing = max(dot(normalize(to.xz), normalize(uSunW.xz)), 0.); t.colour *= 1.12 + vec3(1.6, 1.15, .7) * pow(low, 4.) * pow(facing, 14.); }`;

const degrees = Math.PI / 180,
  SUN = { left: 13 * degrees, up: 5 * degrees }; // so far to the left that it just fits into the picture of an upright phone

export const coast = {
  id: 'coast',
  name: 'The palm coast',
  sky: {
    sun: [Math.cos(SUN.left) * Math.cos(SUN.up), Math.sin(SUN.up), -Math.sin(SUN.left) * Math.cos(SUN.up)],
    ground: [0.3, 0.25, 0.19],
    expose: 0.36,
    power: 1.5,
    fill: 2.1,
    haze: [1.3, 0.93, 0.84],
    dusty: 0.65,
    cover: 0.28,
    wisps: 3,
  },
  tint: [1.19, 0.92, 1.05],
  warmth: 1.2,
  fog: [0.0004, 1.0e-7, 0, 1],
  dust: [0.6, 0.5, 0.38, 0.3],
  air: { kind: 'spray', many: 0.3 },
  land: {
    wet: true,
    shoulder: [4.9, 6.2],
    blown: [0.52, 0.46, 0.38, 0.011], // hardly any of the sand of road.js: DRY has its own
    glsl: LAND,
    road: DRY + SHEEN,
    phone: {
      photos: {
        EARTH: 'laterite_color.webp',
        SAND: 'sand_rippled_color.webp',
        GRASS: 'grass_color.webp',
        NET: 'ice_color.webp',
      },
      glsl: PHONE_LAND,
      road: DRY + PHONE_SHEEN,
    },
    uniforms: {
      uEarth: { value: null },
      uEarthRelief: { value: null },
      uGrass: { value: null },
      uSand: { value: null },
    }, // filled in by build()
    height: (x, z) => (z < 0 ? sandAt(x, z) : -0.16),
    // on a laptop the sea is a sheet of its own (see coast_sea.js), and here the ground lies deeper, out of its way
    get heightGLSL() {
      return `if (z > 0.) return -.16; ${onPhone() ? PHONE_HEIGHT : 'return -4.5;'}`;
    },
  },
  async build(kit) {
    const rest = () => kit.rest();
    if (!kit.phone) {
      const u = this.land.uniforms;
      u.uEarth.value = photo('laterite_color.webp');
      u.uEarthRelief.value = photo('laterite_normal.webp', { data: true });
      u.uGrass.value = photo('grass_color.webp');
      u.uSand.value = photo('sand_rippled_color.webp');
    }
    if (!kit.phone) await sea(kit);
    const KINDS = [
      { high: 11, lean: [-0.8, -2.4], seed: 1 },
      { high: 13.2, lean: [0.9, 0.6], seed: 5 },
      { high: 9.4, lean: [1.4, 1.5], seed: 8 },
    ].slice(0, kit.phone ? 1 : 3);
    for (const [i, kind] of KINDS.entries()) {
      const looks = PALMS.filter(p => Math.min(p.look, KINDS.length - 1) === i),
        stand = { ...spots(looks), clear: 18, seed: i + 1 };
      if (kit.phone) kit.scatter({ ...stand, far: 300, near: -30, parts: palm(kind) });
      else {
        // the first seven patches of 20 m get the fine palms, and just behind them begin the simple ones
        kit.scatter({ ...stand, far: 90, near: -30, parts: palm(kind) });
        await rest();
        kit.scatter({
          ...stand,
          far: 300,
          near: 110,
          shadow: false,
          parts: palm({ ...kind, distant: true }),
        });
      }
      await rest();
    }
    kit.scatter({
      ...spots(GIANTS),
      far: 300,
      near: -30,
      clear: 18,
      seed: 9,
      shadow: !kit.phone,
      parts: palm({ high: 22.5, lean: [0.5, -5.2], seed: 21, long: 4.6, thick: 0.2 }),
    });
    await rest();
    kit.scatter({
      ...spots(GROVE.filter((_, i) => !kit.phone || i % 5 < 3)),
      far: kit.phone ? 260 : 330,
      near: 0,
      clear: 12,
      seed: 7,
      shadow: false,
      parts: palm({ high: 12, lean: [1, -1], seed: 12, long: 4.6, grove: true }),
    });
    await rest();
    seaWall(kit, [PIER, 92, 508]);
    await rest();
    const paint = await boats(kit, BOATS);
    await rest();
    catchOfTheDay(kit, paint, NETS, MATS);
    await rest();
    fishermen(kit, paint, AFLOAT);
    await rest();
    const village = await houses(kit, HOUSES);
    await rest();
    gardenWalls(kit, village.plaster, WALLS);
    flowers(kit, FLOWERS);
    await rest();
    bananas(kit, BANANAS);
    hammocks(kit, HAMMOCKS);
    await rest();
    undergrowth(kit, BUSHES, CLUMPS); // no clumps on phones: they are gone before the camera sees them
    await rest();
    fences(kit, FENCES);
    await rest();
    wells(kit, WELLS);
    yards(kit, YARDS);
    if (!kit.phone) cricket(kit, CRICKET);
    await rest();
    chapel(kit, village, CHAPEL, 11);
    await rest();
    teaStall(kit, village, STALLS);
    await rest();
    pier(kit, PIER, 9, 74);
    await rest();
    await lighthouse(kit, ROCK.x, ROCK.z);
    await rest();
    capes(kit);
    gulls(kit, kit.phone ? 7 : 12);
  },
};
