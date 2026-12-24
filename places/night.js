/*
  night.js: a big city by a river on the night of the festival of lights. It has just rained.

  A wide street between houses with lit windows, then the river on the right side with a big wheel, then the street again,
  and a bridge that crosses it high above. After 720 metres it all starts over.

  Where the light comes from. There is one real light, the moon, and the street lamps, which air.js and
  phone.js work out for all materials (LAMPS in night_street.js). Everything else only shines: windows, shops and signs are
  materials with a glow, bulbs and neon tubes are pictures that add their light to what is behind them. The light they
  would throw on the road and into the water is painted there, by the shaders below.

  How it is drawn. Five long meshes for the whole street, of which only the piece ahead of you is drawn (strip.js):

    near      houses up to 96 m ahead, with everything on the pavement        far       the houses beyond that, plainer
    lights    all lights up to 160 m ahead     beyond    the larger ones farther off     overhead  what hangs across the road

    night_houses.js       houses, and the plan of who stands where
    night_street.js       lamps, stalls, people, scooters, the promenade by the river
    night_landmarks.js    temple and clock tower
    night_far.js          skyline, moon, fireworks, big wheel, bridge
    night_paint.js        painted pictures: walls, rooms, shops, signs
    night_pictures.js     neon signs, figures made of bulbs
    night_lights.js       everything that only shines
    night_tools.js        the tools to build with
*/
import * as THREE from '../three.module.min.js';
import { palm } from '../plants.js';
import { dice } from '../parts.js';
import { smooth } from '../sums.js';
import { LONG, PATCH, Strip } from './strip.js';
import { EXPOSE, FINE, GLEAM, Model, SIMPLE, Sheet } from './night_tools.js';
import { Lights, lightMaterial } from './night_lights.js';
import { Sheet as Tubes, paintTubes } from './night_pictures.js';
import { paintAll } from './night_paint.js';
import { CLOCK, LEFT, RIGHT, RIVER, TEMPLE, house, plan } from './night_houses.js';
import {
  LAMPS,
  WALL,
  balustrade,
  floating,
  kerb,
  lampPost,
  lanterns,
  person,
  scooter,
  stall,
  steam,
  wound,
  zigzag,
} from './night_street.js';
import { clockTower, temple } from './night_landmarks.js';
import { WHEEL, bridge, fireworks, moon, skyline, wheelLights, wheelStand } from './night_far.js';

// ------------------------------------------------------------------ the ground
const WATER = -3.2; // the height of the river
const [BANK, END] = RIVER;
// how much of the land at (x, z) is river: 0 none, 1 all
const river = (x, z) => {
  const at = ((x % LONG) + LONG) % LONG;
  return smooth(BANK, BANK + 3, at) * (1 - smooth(END - 3, END, at)) * smooth(WALL + 0.3, WALL + 1.6, z);
};
const HEIGHT = `float at = mod(x, ${LONG}.), wet = smoothstep(${BANK}., ${BANK + 3}., at) * (1. - smoothstep(${END - 3}., ${END}., at)) * smoothstep(${WALL + 0.3}, ${WALL + 1.6}, z);
  return mix(-.05 + .17 * smoothstep(5.24, 5.44, abs(z)), ${WATER.toFixed(1)}, wet);`;

/*
  What wet ground mirrors, worked out from the way a line of sight bounces off it. ray: its direction after that; p: where
  on the road. A lamp stands at a known place, so we only have to see how closely the ray passes by it. Towards
  us the image is drawn out into a long stripe, because a wet road is never quite flat. The houses are a wall of coloured
  spots, bright below where the shops are, and weak above. In the tunnel there is nothing of all this.
*/
const MIRRORED = /* glsl */ `
  vec3 lampImage(vec3 ray, vec2 p) {
    vec3 sum = vec3(0.); float up = max(ray.y, .015); vec2 way = normalize(ray.xz), at = p + ray.xz * (${LAMPS.height.toFixed(1)} / up); float k = floor(at.x / ${LAMPS.every.toFixed(1)} + .5);
    for (int i = -1; i < 2; i++) { float n = k + float(i); vec2 to = vec2(n * ${LAMPS.every.toFixed(1)}, mod(n, 2.) < .5 ? ${(-LAMPS.side).toFixed(1)} : ${LAMPS.side.toFixed(1)}) - at;
      float across = dot(to, vec2(-way.y, way.x)), along = dot(to, way); sum += vec3(1., .62, .30) * (exp(-across * across * 9.) + .35 * exp(-across * across * 1.5)) * exp(-along * along * .010); }
    return sum;
  }
  vec3 streetImage(vec3 ray, vec2 p) {
    float side = ray.z > 0. ? 1. : -1., far = (side * 9.6 - p.y) / (abs(ray.z) < .001 ? .001 * side : ray.z), h = ray.y * far, x = (p.x + ray.x * far) / 5.5, c = floor(x), at = mod(p.x + ray.x * far, ${LONG}.);
    if (h > 22. || (side > 0. ? at > ${BANK}. && at < ${END}. : min(abs(at - ${CLOCK}.) - 9., abs(at - ${TEMPLE}.) - 12.) < 0.)) return vec3(0.);     // no houses there
    float hue = hash(vec2(c, side * 7.)), door = smoothstep(.0, .3, fract(x)) * smoothstep(1., .7, fract(x));
    vec3 shop = hue < .5 ? vec3(1., .58, .25) : hue < .66 ? vec3(1., .22, .25) : hue < .80 ? vec3(.45, .75, 1.) : hue < .9 ? vec3(1., .25, .6) : vec3(.3, .9, .5);
    shop = mix(vec3(1., .6, .3), shop, .7) * (.3 + .9 * hash(vec2(c, side * 13.)));
    return shop * (.3 + .7 * door) * (smoothstep(6., 1.5, h) * .9 + .16 * exp(-h * .16));
  }
  // the lights of the skyline on the river: long trembling stripes
  vec3 riverImage(vec3 ray, vec2 p, float away) {
    float az = atan(ray.z, ray.x) * 46. + (noise(vec2(p.x * .5, p.y * 1.6) + uTime * vec2(.3, .5)) - .5) * (1.5 + 14. / (1. + away * .05)), c = floor(az), hue = hash(vec2(c, 3.));
    vec3 light = hue < .55 ? vec3(1., .62, .28) : hue < .7 ? vec3(1., .2, .35) : hue < .85 ? vec3(.25, .65, 1.) : vec3(.7, .3, 1.);
    return light * step(.35, hash(vec2(c, 9.))) * smoothstep(.5, .1, abs(fract(az) - .5)) * exp(-max(ray.y, 0.) * 7.) * (.6 + .6 * noise(p * vec2(2.2, 5.) + uTime));
  }`;
// Ground cannot shine by itself. But colour times light is what we see, so a light on it is painted as a colour that has been
// divided by the light of the night sky
const SHINE = kind => `vec3 shine(vec3 c) { return c * ${GLEAM.toFixed(3)} / ${kind}; }`;

const PAVEMENT = photo => /* glsl */ `
  void paintLand(inout Ground g, vec2 p, float away, vec3 up) {
    float az = abs(p.y); vec4 big = blots(p, 7.), small = blots(p + 5., 1.1); vec3 look = normalize(vAt - vec3(cameraPosition.x + uOrigin, cameraPosition.yz));
    if (vAt.y < -1.) {                                       // the river
      vec2 wave = (blots(p * vec2(1., 1.7) + uTime * vec2(.16, .1), .9).rg - .5) * .16 / (1. + away * .03); vec3 ray = reflect(look, normalize(vec3(wave.x, 1., wave.y))); ray.y = abs(ray.y);
      g.colour = vec3(.02, .03, .05) + shine(riverImage(ray, p, away) * .30 * smoothstep(${(WATER + 1).toFixed(1)}, ${WATER.toFixed(1)}, vAt.y)); g.wet = .8; g.slope = wave; g.open = 1.; ${photo ? 'g.rough = .1;' : ''} return;
    }
    // the pavement: slabs of 80 cm, no two of the same tone, dark and wet in the joints
    highp vec2 q = vec2(p.x, az - 5.46) / .82, cell = floor(q); vec2 at = abs(fract(q) - .5); float tone = hash(cell + 3.), joint = smoothstep(.45, .485, max(at.x, at.y)) * smoothstep(45., 10., away);
    vec3 c = mix(vec3(.20, .18, .165), vec3(.34, .31, .28), tone * .6 + big.r * .4) * (.75 + .5 * small.a) * mix(.7, 1.1, big.b); c *= 1. - .6 * joint;
    float puddle = smoothstep(.56, .64, big.g + (small.r - .5) * .2), gutter = smoothstep(5.35, 5.1, az); c = mix(c, vec3(.05), gutter * .7);
    vec3 ray = reflect(look, normalize(up + vec3((small.r - .5) * .05, 0., (small.g - .5) * .03))); float graze = pow(1. - max(-dot(look, up), 0.), 4.);
    g.colour = c * (1. - .4 * puddle) + shine((streetImage(ray, p) * .16 + lampImage(ray, p) * .3) * graze * (.35 + .65 * puddle)) * (1. - joint * .7) * smoothstep(9.8, 8.6, az); // farther out the houses do not stand where streetImage() thinks
    g.wet = mix(.22, .8, max(puddle, gutter)); g.slope = (small.rg - .5) * .03; g.open = 1.; ${photo ? 'g.rough = .72;' : ''}
    float kerb = smoothstep(5.16, 5.24, az) * smoothstep(5.52, 5.44, az) * smoothstep(70., 90., away); g.colour = mix(g.colour, mod(floor(p.x), 2.) < .5 ? vec3(.62, .42, .05) : vec3(.05), kerb);
  }`;
/*
  The road: wet everywhere, with a film of water that is thicker in some places. The images of lamps and shops lie at its sides
  and stay weak in the middle, where one has to see what stands in the way
*/
const WET_ROAD = strong => /* glsl */ `
  { vec4 low = blots(p * vec2(.4, 1.), 3.); vec3 eye = normalize(vAt - vec3(cameraPosition.x + uOrigin, cameraPosition.yz)), ray = reflect(eye, normalize(vec3((low.r - .5) * .05, 1., (low.g - .5) * .035))); ray.y = abs(ray.y);
    float graze = pow(1. - max(-eye.y, 0.), 3.), film_ = .45 + .55 * smoothstep(.35, .65, low.b);
    t.colour = t.colour * .78 + shine((lampImage(ray, p) * .15 * (.4 + 1.2 * low.a) + streetImage(ray, p) * .19) * graze * film_ * ${strong.toFixed(2)} * airOpen(vec3(vAt.x - uOrigin, vAt.yz)).y); }`;

// ------------------------------------------------------------------ the street
// writes into two books at once: solid pieces into the first, lights into the second. Both know the same place
const both = (m, l, x, y, z, turn, work) => m.at(x, y, z, turn, () => l.at(x, y, z, turn, work));

class Street {
  constructor(kit, sheet, tubes, material) {
    const phone = kit.phone,
      solid = detail => () => new Model(sheet, detail),
      light = fine => () => new Lights(tubes.where, material, fine);
    Object.assign(this, { kit, sheet, tubes, material });
    this.near = new Strip(kit, solid(phone ? SIMPLE : FINE), {
      near: -16,
      far: 96,
      shadow: phone ? null : [-16, 56],
    });
    this.far = new Strip(kit, solid(SIMPLE), { near: 104, far: phone ? 280 : 360 });
    this.marks = new Strip(kit, solid(phone ? SIMPLE : FINE), { near: -40, far: 600 });
    this.lights = new Strip(kit, light(!phone), { near: -16, far: phone ? 112 : 160, material });
    this.beyond = new Strip(kit, light(false), { near: phone ? 120 : 168, far: phone ? 280 : 360, material });
    this.overhead = new Strip(kit, light(!phone), { near: -16, far: phone ? 160 : 220, material });
    this.tall = new Strip(kit, light(!phone), { near: -40, far: 600, material });
  }
  async houses() {
    for (const spec of plan()) {
      const { x, z, turn } = spec;
      for (const [solid, lights] of [
        [this.near, this.lights],
        [this.far, this.beyond],
      ]) {
        const [m, l] = [solid.patch(x), lights.patch(x)];
        both(m, l, x, 0.1, z, turn, () => house(m, l, spec));
        await this.kit.rest();
      }
    }
  }
  async lamps() {
    for (let n = 0; n < LONG / LAMPS.every; n++) {
      const x = n * LAMPS.every;
      lampPost(this.near.patch(x), this.lights.patch(x), n);
      lampPost(this.far.patch(x), this.beyond.patch(x), n);
      zigzag(this.overhead.patch(x), n);
      if (n % 3 === 1 && (x < BANK - 10 || x > END)) lanterns(this.overhead.patch(x + 7), x + 7, n);
      if (n % 8 === 7) await this.kit.rest();
    }
    for (let x = 4; x < LONG; x += PATCH) for (const side of [LEFT, RIGHT]) kerb(this.near.patch(x), x, side);
    await this.kit.rest();
  }
  // stalls, people and scooters. Gives back where steam rises
  async pavement() {
    const r = dice(77),
      steams = [],
      open = (x, side) =>
        side === RIGHT ? x > BANK - 6 && x < END + 4 : Math.abs(x - CLOCK) < 10 || Math.abs(x - TEMPLE) < 13;
    const bike = new Model(this.sheet, this.kit.phone ? SIMPLE : FINE);
    scooter(bike);
    for (const side of [LEFT, RIGHT])
      for (let x = 6 + side * 4; x < LONG - 4; x += r(4, 9)) {
        const what = r(),
          m = this.near.patch(x),
          clear = Math.abs(((x + 7.5) % 15) - 7.5) > 2.4; // not where a lamp stands
        if (what < 0.24 && !open(x, side) && clear) {
          stall(m, this.lights.patch(x), x, side, Math.floor(x));
          steams.push({ x: x - side * 0.75, y: 1.3, z: side * 7.7 }); // over the pan
          x += 5;
        } else if (what < 0.5 && !open(x, side)) {
          for (let i = 0; i < 3; i++) {
            const at = AT.makeRotationY(side * (r(-0.2, 0.2) - Math.PI / 2)).setPosition(
              x + i * 0.85,
              0.12,
              side * 6.5,
            );
            m.paste(bike, at, PAINTS[Math.floor(r() * PAINTS.length)]);
          }
          x += 2;
        } else
          for (let i = 0; i < (open(x, side) ? r(-1, 2) : r(0, 3.5)); i++)
            person(m, x + r(-1.4, 1.4), side * r(6.3, 8.6), x * 3 + i);
        await this.kit.rest();
      }
    return steams;
  }
  async bank() {
    for (let x = BANK; x < END; x += PATCH) {
      const l = this.lights.patch(x);
      balustrade(this.near.patch(x), l, x);
      floating(l, x, WATER);
      if (x % 24 === 8) for (let i = 0; i < 2; i++) person(this.near.patch(x), x + i * 0.7, 10.2, x + i);
      await this.kit.rest();
    }
    for (const x of palms()) wound(this.lights.patch(x), x, 9.7, 4.6);
    // the end walls of the river, where the houses begin
    this.near
      .patch(BANK)
      .block(BANK - 1, BANK + 0.5, -4, 1, WALL, 24, { cell: 'wall1', tint: 0x8a7a68, glow: 0.05 }, 'rt');
    this.marks
      .patch(END)
      .block(END - 2, END + 1, -4, 1, WALL, 90, { cell: 'wall1', tint: 0x8a7a68, glow: 0.06 }, 'lt');
  }
  async landmarks() {
    const at = (x, z, turn, work) => {
      const [m, l] = [this.marks.patch(x), this.tall.patch(x)];
      both(m, l, x, 0.1, z, turn, () => work(m, l));
    };
    at(CLOCK, -13.2, 0, clockTower);
    await this.kit.rest();
    at(TEMPLE, -15.4, 0, temple);
    await this.kit.rest();
    at(0, 0, 0, () => bridge(this.marks.patch(610), this.tall.patch(610)));
    await this.kit.rest();
    wheelStand(this.marks.patch(WHEEL.x), this.tall.patch(WHEEL.x));
  }
  async build() {
    for (const strip of [
      this.near,
      this.far,
      this.marks,
      this.lights,
      this.beyond,
      this.overhead,
      this.tall,
    ]) {
      await strip.build();
      await this.kit.rest();
    }
  }
}
const AT = new THREE.Matrix4(),
  PAINTS = [
    [0.45, 0.02, 0.012],
    [0.02, 0.045, 0.09],
    [0.8, 0.76, 0.66],
    [0.03, 0.13, 0.09],
    [0.55, 0.32, 0.04],
  ];

// ------------------------------------------------------------------ palms by the river
const palms = () =>
  Array.from({ length: (END - BANK) / LAMPS.every - 1 }, (_, i) => BANK + 7.5 + 2.5 + i * LAMPS.every);
function plantPalms(kit) {
  const parts = palm({
    leaf: 'palm_frond_feather',
    high: 6.4,
    fronds: kit.phone ? 11 : 20,
    long: 2.6,
    wide: 1.5,
    lean: 0.5,
    seed: 4,
    tint: 0x9fb08a,
  });
  const at = palms();
  kit.scatter({
    every: LONG / 48,
    far: kit.phone ? 110 : 170,
    parts,
    shadow: false,
    where: k => {
      const x = (((k * LAMPS.every) % LONG) + LONG) % LONG,
        spot = at.find(p => p >= x && p < x + LAMPS.every);
      return spot ? { x: spot - x, z: 9.7, y: 0, turn: k * 2.4 } : null;
    },
  });
}

// ------------------------------------------------------------------ what moves
// there is only one big wheel and one cloud of steam: each of them is always at the next of its spots ahead of you
class Next {
  constructor(object, spots, behind) {
    Object.assign(this, { object, behind, spots: [...spots].sort((a, b) => a.x - b.x) });
  }
  update(x, from, to) {
    const start = x - this.behind,
      round = Math.floor(start / LONG) * LONG;
    let i = 0;
    while (i < this.spots.length && this.spots[i].x + round < start) i++;
    const spot = this.spots[i % this.spots.length],
      at = spot.x + round + (i < this.spots.length ? 0 : LONG);
    this.object.position.set(at, spot.y, spot.z);
    this.object.visible = at > from && at < to && at - x < 420;
  }
}
function moving(kit, tubes, material, steams) {
  const wheel = wheelLights(tubes.where, material, !kit.phone),
    cloud = steam();
  kit.group.add(wheel, cloud);
  kit.sets.push(new Next(wheel, [WHEEL], 30), new Next(cloud, steams, 6));
  kit.each((x, time) => {
    wheel.rotation.x = time * 0.11;
  });
}

export const night = {
  id: 'night',
  name: 'Festival night',
  sky: {
    // the light of the moon and of the bright sky comes from behind, so that one sees what stands in the way. (The moon
    // that one can see hangs ahead: see moon() in night_far.js)
    sun: [-0.62, 0.74, -0.26],
    moon: [0.62, 0.76, 1],
    night: 1,
    cover: 0.3,
    wisps: 0.5,
    town: [0.07, 0.042, 0.045],
    haze: [0.075, 0.07, 0.115],
    glow: [0.075, 0.07, 0.115],
    ground: [0.09, 0.06, 0.045],
    road: [0.05, 0.04, 0.035],
    stars: 0.6,
    expose: EXPOSE,
    power: 0.1,
    fill: 2.2,
  },
  tint: [1, 1, 1],
  fog: [0.0012, 4e-6, 0, 1],
  dust: [0.2, 0.17, 0.15, 0.05],
  air: { kind: 'embers', many: 0.4, colour: [1, 0.5, 0.15] },
  lamps: LAMPS,
  land: {
    rain: 0.55,
    shoulder: [4.5, 5],
    ragged: 0.2,
    height: (x, z) => -0.05 + 0.17 * smooth(5.24, 5.44, Math.abs(z)) + (WATER - 0.12) * river(x, z),
    heightGLSL: HEIGHT,
    glsl: SHINE('.34') + MIRRORED + PAVEMENT(true),
    // Rough enough that no lamp lies on the road as a white spot. (The mirror of lens.js only looks at how wet it is)
    road: WET_ROAD(0.5) + 't.rough = max(t.rough, .72);',
    phone: {
      glsl: SHINE('max(skylight(vec3(0., 1., 0.)), vec3(.03))') + MIRRORED + PAVEMENT(false),
      road: WET_ROAD(1),
    },
  },
  async build(kit) {
    const sheet = new Sheet(2048, 3072, kit.phone),
      tubes = new Tubes(kit.phone ? 1024 : 2048, '#000');
    for (const step of paintTubes(tubes)) {
      step();
      await kit.rest();
    }
    await paintAll(sheet, () => kit.rest());
    await skyline(kit);
    moon(kit);
    fireworks(kit);
    await kit.rest();
    const material = lightMaterial(tubes.texture),
      street = new Street(kit, sheet, tubes, material);
    await street.houses();
    await street.lamps();
    const steams = await street.pavement();
    await street.bank();
    await street.landmarks();
    await street.build();
    plantPalms(kit);
    await kit.rest();
    moving(kit, tubes, material, steams);
  },
};
