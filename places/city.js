/*
  city.js: the old city, late in the afternoon.

  A street between two closed rows of houses. The low sun stands behind you, to the right: it shines on the left row,
  while the right row lies in the shade and throws its long shadow over the road.

  How it is drawn: a house is made of two halves (city_houses.js), and each kind of half is a scatter of its own. That goes
  up to 80 m ahead. Beyond that all houses are one long mesh of simple boxes (strip.js). Everything that
  stands there only once is in such long meshes too: signs, awnings, cables, towers.
  Phones draw everything twice in this way, in full up to 80 m and simply beyond. The simple things also throw the shadows
  of the ones that are near, so the near ones can do without all the sides that nobody sees.

    city_plan.js        what stands where
    city_houses.js      the houses
    city_street.js      what hangs on them, and what is parked, sold or asleep in front of them
    city_squares.js     what stands where the rows open
    city_landmarks.js   temple, clock tower, gate, pigeon tower, well
    city_paint.js       all that is painted: walls, shutters, signs, goods
    city_tools.js       the tools to build with
*/
import * as THREE from '../three.module.min.js';
import { photo } from '../kit.js';
import { tree } from '../plants.js';
import { dice } from '../parts.js';
import { melted } from '../phone.js';
import { hash, smooth } from '../sums.js';
import { LONG, PATCH, ROUND, Strip } from './strip.js';
import { FAR, FINE, Model, SIMPLE, Sheet } from './city_tools.js';
import { GROUND, UPPER, half } from './city_houses.js';
import { paintAll, photographs } from './city_paint.js';
import { LEFT, OPENINGS, RIGHT, pavement, plan } from './city_plan.js';
import {
  bed,
  bicycle,
  board,
  boxes,
  bunting,
  cable,
  cart,
  cow,
  dress,
  drum,
  kerb,
  kite,
  pigeons,
  pole,
  roofs,
  scooter,
  steam,
} from './city_street.js';
import { otherQuarters } from './city_landmarks.js';
import { LANDMARKS, TREE, fillOpening } from './city_squares.js';

// ------------------------------------------------------------------ the ground
const KERB = 5.46; // from the middle of the road to the inner edge of the kerb
const LAND = /* glsl */ `
  uniform sampler2D uSlab, uCobble, uEarth;
  void paintLand(inout Ground g, vec2 p, float away, vec3 up) {
    float az = abs(p.y); vec4 big = blots(p, 7.), small = blots(p + 5., 1.1);
    // the pavement: slabs of 60 cm, no two of the same tone, with dirt in the joints
    vec2 q = vec2(p.x, az - 5.46) / .62, cell = floor(q), at = abs(fract(q) - .5); float tone = hash(cell + 3.), joint = smoothstep(.455, .485, max(at.x, at.y)) * smoothstep(60., 12., away);
    vec3 slab = texture2D(uSlab, p * .5 + tone * 3.).rgb * mix(vec3(.80, .72, .62), vec3(1.25, 1.15, 1.0), tone * .6 + big.r * .4), stone = spread(uCobble, p, 2.4).rgb * vec3(1.05, .93, .78), earth = mix(spread(uEarth, p, 2.).rgb, vec3(.30, .235, .165), .6);
    float broken = smoothstep(.62, .70, big.g + (small.r - .5) * .25), square = smoothstep(9.3, 9.6, az + (small.g - .5) * .5);
    vec3 c = mix(slab, vec3(.13, .10, .075), joint * .8); c = mix(c, earth, broken * .85); c = mix(c, stone, square);
    c *= mix(.72, 1.1, big.b) * (1. - .35 * smoothstep(.62, .72, small.b));
    // between the tarmac and the kerb: dust, sand and dry leaves
    float gutter = smoothstep(5.35, 5.1, az); vec3 dust = mix(vec3(.30, .235, .165), vec3(.17, .135, .10), small.r) * (.8 + .5 * small.a);
    g.colour = mix(c, dust, gutter); g.rough = .92; g.slope = (small.rg - .5) * .12; g.open = 1.;
    // farther off the kerb is only painted
    float kerb = smoothstep(5.16, 5.24, az) * smoothstep(5.52, 5.44, az) * smoothstep(70., 90., away); g.colour = mix(g.colour, mod(floor(p.x), 2.) < .5 ? vec3(.62, .42, .05) : vec3(.05), kerb);
  }`;
const PHONE_LAND = /* glsl */ `
  void paintLand(inout Ground g, vec2 p, float away, vec3 up) {
    float az = abs(p.y); vec4 big = blots(p, 7.), small = blots(p + 5., 1.1);
    highp vec2 q = vec2(p.x, az - 5.46) / .62, cell = floor(q); vec2 at = abs(fract(q) - .5); float tone = hash(cell + 3.), joint = smoothstep(.45, .485, max(at.x, at.y)) * smoothstep(40., 10., away);
    vec3 slab = mix(vec3(.24, .205, .165), vec3(.40, .36, .30), tone * .6 + big.r * .4) * (.8 + .4 * small.a), stone = spread(COBBLE, p, 2.4).rgb * vec3(1.05, .93, .78);
    float square = smoothstep(9.3, 9.6, az + (small.g - .5) * .5);
    vec3 c = mix(slab, vec3(.13, .10, .075), joint * .8); c = mix(c, vec3(.34, .25, .17), smoothstep(.62, .70, big.g + (small.r - .5) * .25) * .7); c = mix(c, stone, square);
    c *= mix(.72, 1.1, big.b) * (1. - .35 * smoothstep(.62, .72, small.b));
    float gutter = smoothstep(5.35, 5.1, az); vec3 dust = mix(vec3(.30, .235, .165), vec3(.17, .135, .10), small.r) * (.8 + .5 * small.a);
    g.colour = mix(c, dust, gutter); float kerb = smoothstep(5.16, 5.24, az) * smoothstep(5.52, 5.44, az) * smoothstep(70., 90., away); g.colour = mix(g.colour, mod(floor(p.x), 2.) < .5 ? vec3(.62, .42, .05) : vec3(.05), kerb);
  }`;
// The tarmac is dry and dusty, most of all at its edges. Shadows are drawn only up to about 50 m ahead: beyond that the
// shade of the right row is painted onto the road
const SHADE = /* glsl */ `
  { float az = abs(p.y), edge = 2.4 - 4.2 * blots(vec2(p.x, 7.), 9.).r, dusty = .34 + .66 * smoothstep(.66, 1., smoothstep(1.4, 4.4, az) * .8 + blots(p * vec2(.35, 1.), 1.).r * .6);
    t.colour = mix(t.colour * 1.5, vec3(.38, .30, .21), dusty * .7) * mix(vec3(1.), vec3(.34, .36, .42), smoothstep(edge - .3, edge + .3, p.y) * smoothstep(44., 62., away)); }`;
// laptops: road.js paints smooth hollows where puddles would stand after rain. Here nothing shines, it has not rained for months
const DRY = /* glsl */ `
  t.colour /= 1. - .36 * smoothstep(.66, .72, blots(p * vec2(.30, 1.), 2.6).r); t.rough = max(t.rough, .8); t.wet = 0.;`;

// ------------------------------------------------------------------ one thing at many spots
const CLOSE = 72; // up to 80 m ahead houses are drawn in full,
const SEEN = 340, // and up to here as boxes
  SEEN_BY_PHONES = 208;
// Houses behind you count as well: from 24 m their long shadows still reach you. On phones the boxes throw the shadows, and
// a house needs to be there only as long as one can see it
const BEHIND = -24,
  behind = kit => (kit.phone ? -8 : BEHIND);

// puts a copy of the parts at every spot of the list: [{ x, y, z, turn, size, tint }, ...], x from 0 to 720
function stand(kit, parts, spots, more) {
  const table = Array.from({ length: ROUND }, () => []);
  for (const spot of spots)
    table[Math.floor(spot.x / PATCH)].push({ fixed: true, ...spot, x: spot.x % PATCH });
  kit.scatter({
    every: PATCH,
    per: Math.max(...table.map(list => list.length)),
    near: behind(kit),
    far: CLOSE,
    parts,
    where: (k, _, i) => table[((k % ROUND) + ROUND) % ROUND][i],
    ...more,
  });
}

// ------------------------------------------------------------------ the houses
const FLOOR = 0.06; // the houses stand a little deeper than the pavement
// where the two halves of a house stand
const lower = house => ({ ...house, y: FLOOR, size: [house.wide, house.base / GROUND[house.ground][1], 1] });
const higher = house => ({
  ...house,
  y: FLOOR + house.base,
  size: [house.wideUpper || house.wide, house.stretch, 1],
});
const HALVES = [
  [GROUND, 'ground', lower],
  [UPPER, 'upper', higher],
];

async function rows(kit, sheet, photos, houses) {
  const detail = kit.phone ? SIMPLE : FINE;
  for (const [kinds, name, spot] of HALVES)
    for (const kind in kinds) {
      const spots = houses.filter(house => house[name] === kind).map(spot);
      if (!spots.length) continue;
      const model = half(kinds, kind, sheet, detail, photos);
      await kit.rest();
      stand(kit, model.parts(), spots, { tinted: true, shadow: !kit.phone });
      await kit.rest();
    }
}
// a matrix for Model.paste, from a spot
const AT = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0);
const matrixOf = ({ x, y = 0, z, turn = 0, size = 1 }) =>
  AT.compose(
    new THREE.Vector3(x, y, z),
    Q.setFromAxisAngle(UP, turn),
    new THREE.Vector3(...(size.length ? size : [size, size, size])),
  );

// a strip (see strip.js) that is laid out with models
const street = (kit, sheet, detail, look) =>
  Object.assign(new Strip(kit, () => new Model(sheet, detail), look), { sheet, detail });

// The simple houses of the distance, on phones with all that belongs to them
async function distance(kit, sheet, photos, houses, things) {
  const strip = street(kit, sheet, FAR, {
    near: CLOSE + PATCH,
    far: kit.phone ? SEEN_BY_PHONES : SEEN,
    shadow: kit.phone ? [BEHIND, 48] : null,
  });
  for (const [kinds, name, spot] of HALVES)
    for (const kind in kinds) {
      const model = half(kinds, kind, sheet, FAR, photos); // this paints its walls as well
      await kit.rest();
      for (const house of houses)
        if (house[name] === kind) strip.patch(house.x).paste(model, matrixOf(spot(house)), house.tint);
      await kit.rest();
    }
  if (kit.phone) {
    await smallThings(kit, strip, houses, things);
    await parkedIn(kit, strip, things);
  }
  await strip.build();
}

// ------------------------------------------------------------------ everything else
// all that is small and stands there once, as far as it is near. On phones this is everything that is near, but the houses
async function nearby(kit, sheet, houses, things) {
  const strip = street(kit, sheet, kit.phone ? SIMPLE : FINE, {
    near: behind(kit),
    far: kit.phone ? CLOSE + PATCH : 150,
    shadow: kit.phone ? null : [BEHIND, 60],
  });
  await smallThings(kit, strip, houses, things);
  if (kit.phone) {
    await parkedIn(kit, strip, things);
    await skyline(kit, strip);
  }
  await strip.build();
}
// what hangs on the houses, and what stands between them and in front of them
async function smallThings(kit, strip, houses, things) {
  const { sheet, detail } = strip;
  for (const [n, house] of houses.entries()) {
    const m = new Model(sheet, detail),
      x = (GROUND[house.ground][0] * house.wide) / 2;
    dress(m, {
      kind: house.ground,
      n,
      x,
      base: house.base,
      top: house.base + UPPER[house.upper][1] * house.stretch,
      out: UPPER[house.upper][3],
    });
    strip.patch(house.x).paste(m, matrixOf({ ...house, y: FLOOR, size: 1 }));
    if (n % 4 === 3) await kit.rest();
  }
  for (const [what, build] of Object.entries({ bed, boxes, drum, board }))
    for (const [i, { x, z, turn }] of things[what].entries()) {
      const m = strip.patch(x);
      m.at(x, 0.12, z, turn, () => build(m, i));
    }
  await kit.rest();
  for (const opening of OPENINGS.filter(o => !LANDMARKS.includes(o.what))) {
    fillOpening(strip, opening);
    await kit.rest();
  }
  poles(strip);
  await kit.rest();
}
const STEP = 24; // metres from one pole to the next
const LINE = -6.7; // where they stand
// poles with cables from one to the next
function poles(strip) {
  const r = dice(5);
  for (let x = 14; x < LONG; x += STEP) {
    const m = strip.patch(x),
      next = x + STEP;
    pole(m, x, LINE);
    for (const side of [-0.62, -0.2, 0.25, 0.62])
      cable(m, [x + side, 8.05, LINE], [next + side, 8.05, LINE], r(0.3, 0.7), 0.014);
    cable(m, [x, 6.1, LINE + 0.12], [next, 6.1, LINE + 0.12], 0.55, 0.035);
  }
}
/*
  What crosses the road: cables from the poles to the houses on the other side, and strings of paper flags. Over the lanes
  they hang between 7 and 10 m: higher than the camera on a roof, and lower than the wheels of a rider on the rocket
*/
async function strings(kit, sheet) {
  const strip = street(kit, sheet, kit.phone ? SIMPLE : FINE, {
      near: -8, // until they have left the picture at its upper edge
      far: kit.phone ? 136 : 200,
      shadow: kit.phone ? [-16, 40] : [BEHIND, 60],
    }),
    r = dice(6);
  for (let x = 14; x < LONG; x += STEP) {
    for (let i = 0; i < (kit.phone ? 1 : 5); i++) {
      const to = x + r(-11, 11);
      cable(strip.patch((x + to) / 2), [x, 8, LINE], [to, r(8.2, 9.2), 8.2], r(0.2, 0.6));
    }
    if (Math.floor(x / 48) % 3 === 0)
      for (const at of [x + 4, x + 12, x + 20]) {
        const [a, b] = [at - 3, at + r(0, 5)];
        bunting(strip.patch((a + b) / 2), [a, r(9.2, 10.4), -8], [b, r(9.2, 10.4), 8], 1.1, Math.floor(at));
      }
    await kit.rest();
  }
  await strip.build();
}
// what can be seen from far away: the landmarks, and behind the rows the roofs of the rest of the city
async function skyline(kit, strip) {
  for (const opening of OPENINGS.filter(o => LANDMARKS.includes(o.what))) {
    fillOpening(strip, opening);
    await kit.rest();
  }
  for (let x = 0; x < LONG; x += PATCH) {
    for (const side of [LEFT, RIGHT]) {
      const square = OPENINGS.find(o => o.side === side && x + PATCH > o.from - 6 && x < o.to + 8);
      roofs(strip.patch(x), x, side, square ? (square.behind || 14) + 8 : 17);
    }
    if (x % (20 * PATCH) === 0) await kit.rest();
  }
}
async function horizon(kit, sheet) {
  const strip = street(kit, sheet, kit.phone ? FAR : FINE, {
    near: kit.phone ? CLOSE + PATCH : -40,
    far: 568,
    shadow: kit.phone ? [BEHIND, 48] : [-40, 64],
  });
  await skyline(kit, strip);
  await strip.build();
}
// old trees in the gaps between the houses, and young ones on the pavement
async function trees(kit, young) {
  const old = OPENINGS.filter(o => o.what === 'tree').map((o, i) => ({
    x: (o.from + o.to) / 2,
    y: 0.12,
    z: o.side * (8.8 - TREE),
    turn: i * 2.4,
  }));
  const spots = [...old, ...young.map(spot => ({ y: 0.12, ...spot }))],
    // many: how many twigs, size: how long they are
    grow = (many, size) =>
      tree({
        leaf: 'branch_willow_green',
        high: 8.2,
        wide: 3.7,
        flat: 0.8,
        many,
        size,
        thick: 0.3,
        seed: 3,
        lean: 0.4,
        droop: 0.25,
        tint: 0xb9c48a,
        wind: 0.09,
      });
  if (!kit.phone) return stand(kit, grow(230, 2.4), spots, { far: 160 });
  stand(kit, grow(80, 2.7), spots, { far: 48 });
  await kit.rest();
  stand(kit, grow(30, 4.2), spots, { near: 48 + PATCH, far: 160, shadow: false });
}
const PARKED = { scooter, bicycle, cart, cow };
async function parked(kit, sheet, things) {
  for (const [what, build] of Object.entries(PARKED)) {
    const m = new Model(sheet, FINE);
    build(m);
    stand(
      kit,
      m.parts(),
      things[what].map(spot => ({ y: 0.12, ...spot })),
      { near: -8, far: 112, tinted: what === 'scooter' },
    );
    await kit.rest();
  }
}
// on phones they are part of the long meshes
async function parkedIn(kit, strip, things) {
  for (const [what, build] of Object.entries(PARKED)) {
    const m = new Model(strip.sheet, strip.detail);
    build(m);
    for (const [i, spot] of things[what].entries()) {
      strip.patch(spot.x).paste(m, matrixOf({ y: 0.12, ...spot }), spot.tint);
      if (i % 30 === 29) await kit.rest();
    }
    await kit.rest();
  }
}
function kerbs(kit, sheet) {
  const m = new Model(sheet, kit.phone ? SIMPLE : FINE);
  kerb(m);
  const spots = [];
  for (let x = 4; x < LONG; x += PATCH)
    for (const side of [LEFT, RIGHT]) spots.push({ x, z: side * KERB, turn: side === LEFT ? 0 : Math.PI });
  stand(kit, m.parts(), spots, { near: behind(kit), far: 88, shadow: false });
}

// ------------------------------------------------------------------ what moves
// there is only one flock of pigeons and one cloud of steam: each of them is always at the next of its spots ahead of you
class Next {
  constructor(object, spots) {
    Object.assign(this, { object, spots: [...spots].sort((a, b) => a.x - b.x) });
  }
  update(x, from, to) {
    const round = Math.floor((x - 6) / LONG) * LONG;
    let i = 0;
    while (i < this.spots.length && this.spots[i].x + round < x - 6) i++;
    const spot = this.spots[i % this.spots.length],
      at = spot.x + round + (i < this.spots.length ? 0 : LONG);
    this.object.position.set(at, spot.y, spot.z);
    this.object.visible = at > from && at < to;
  }
}
const together = m => {
  const group = new THREE.Group();
  for (const [shape, material] of m.parts()) group.add(new THREE.Mesh(shape, material));
  return group;
};
function alive(kit, sheet, houses) {
  const detail = kit.phone ? SIMPLE : FINE;
  // paper kites over the roofs on both sides. (Over the road they would have to fly higher than anybody rides)
  const sky = new Model(sheet, detail);
  for (let i = 0; i < 8; i++) {
    const z = (i % 2 ? LEFT : RIGHT) * (8.5 + 5 * hash(i + 20));
    sky.at(15 + i * 30, 17 + 8 * hash(i + 3), z, -Math.PI / 2, () => kite(sky, i), {
      size: 1.5,
      tip: 0.5,
      lean: hash(i) - 0.5,
    });
  }
  const rest = new Model(sheet, FAR);
  otherQuarters(rest, LONG);
  kit.loop(together(rest.trim()), LONG);
  const kites = kit.loop(together(sky), 240);
  // a flock of pigeons that circles over the squares. Two pictures of it take turns: wings up, wings down
  const flock = new THREE.Group(),
    wings = [true, false].map(up => {
      const m = new Model(sheet, detail);
      pigeons(m, up);
      return kit.phone ? melted(together(m), kit.stack, false) : together(m);
    });
  flock.add(...wings);
  const cloud = steam();
  kit.group.add(flock, cloud);
  const over = OPENINGS.filter(o => o.what !== 'tree' && o.what !== 'lane').map(o => ({
    x: o.to,
    y: 17.5,
    z: o.side * 5,
  }));
  kit.sets.push(new Next(flock, over));
  kit.sets.push(
    new Next(cloud, houses.filter(house => house.ground === 'tea' && Math.abs(house.z) < 9).map(stall)),
  );
  kit.each((x, time) => {
    flock.rotation.y = -time * 0.55;
    wings[0].visible = Math.floor(time * 9) % 2 === 0;
    wings[1].visible = !wings[0].visible;
    for (const loop of kites) {
      loop.position.y = 1.2 * Math.sin(time * 0.6);
      loop.position.z = 1.8 * Math.sin(time * 0.37);
    }
  });
}
// where the kettle of a tea stall boils (see "tea" in city_houses.js)
const stall = house => {
  const side = Math.cos(house.turn); // 1 on the left side of the road, -1 on the right side
  return { x: house.x - 1.65 * house.wide * side, y: 1.45, z: house.z + 0.52 * side };
};

export const city = {
  id: 'city',
  name: 'The old city',
  sky: {
    sun: [-0.74, 0.44, 0.51],
    dusty: 4,
    cover: 0.15,
    wisps: 0.5,
    ground: [0.86, 0.7, 0.52],
    road: [0.16, 0.13, 0.1],
    haze: [2.6, 2.05, 1.45],
    glow: [4.2, 3.2, 2],
    expose: 0.58,
    power: 1.6,
    fill: 0.82,
  },
  tint: [1.04, 1, 0.95],
  fog: [0.002, 8e-6, 0, 1],
  dust: [0.66, 0.5, 0.33, 0.18],
  air: { kind: 'petals', many: 0.3, colour: [1, 0.55, 0.05] },
  land: {
    shoulder: [4.5, 5],
    ragged: 0.4,
    glsl: LAND,
    road: SHADE + DRY,
    phone: { photos: { COBBLE: 'cobblestone_color.webp' }, glsl: PHONE_LAND, road: SHADE },
    uniforms: { uSlab: { value: null }, uCobble: { value: null }, uEarth: { value: null } }, // filled in by build()
    height: (x, z) => -0.05 + 0.17 * smooth(5.24, 5.44, Math.abs(z)),
    heightGLSL: 'return -.05 + .17 * smoothstep(5.24, 5.44, abs(z));',
  },
  async build(kit) {
    if (!kit.phone) {
      const u = this.land.uniforms;
      u.uSlab.value = photo('concrete_color.webp');
      u.uCobble.value = photo('cobblestone_color.webp');
      u.uEarth.value = photo('laterite_color.webp');
    }
    const photos = await photographs(kit.phone),
      sheet = new Sheet(2048, 4096, kit.phone);
    await kit.rest();
    const houses = plan();
    await kit.rest();
    await paintAll(sheet, photos, () => kit.rest());
    const things = pavement();
    await distance(kit, sheet, photos, houses, things);
    await rows(kit, sheet, photos, houses);
    await nearby(kit, sheet, houses, things);
    await strings(kit, sheet);
    await horizon(kit, sheet);
    await trees(kit, things.neem);
    if (!kit.phone) await parked(kit, sheet, things);
    kerbs(kit, sheet);
    alive(kit, sheet, houses);
  },
};
