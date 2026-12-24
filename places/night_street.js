/*
  night_street.js: what stands on the pavement and hangs over the road: lamp posts, chains of bulbs, paper lanterns,
  food stalls, scooters, people, and the promenade by the river with its clay lamps.

  Solid pieces go into the Model m, lights into the Lights l. Here positions are those of the street: x ahead, z to
  the right (only scooter() and the like are built around their own middle).
*/
import * as THREE from '../three.module.min.js';
import { loft } from '../shapes.js';
import { soft } from '../soft.js';
import { TAU, hash } from '../sums.js';
import { dice } from '../parts.js';
import { AQUA, GOLD, KIND, MANY, PINK, RED, WARM, swag } from './night_lights.js';
import { clayLamp } from './night_houses.js';
import { points } from './night_tools.js';

const STEEL = { tint: 0x8d8f90, rough: 0.45, metal: 0.6 },
  BLACK = { tint: 0x1c1b1a, rough: 0.85 },
  IRON = { tint: 0x2c3036, rough: 0.5, glow: 0.06 };

// ------------------------------------------------------------------ street lamps
/*
  The light of the lamps is worked out for all materials at once, in air.js and phone.js. It comes from exactly these
  points: number n stands at x = n * every, on the left if n is even, and shines at this height, so far from the middle
*/
export const LAMPS = { colour: [230, 150, 80], every: 15, first: 0, height: 8, side: 5.5 };
export function lampPost(m, l, n) {
  const side = n % 2 ? 1 : -1,
    x = n * LAMPS.every,
    { height: y } = LAMPS;
  const z = v => side * v;
  m.turned(x, z(6.6), [0.2, 0, 0.2, 0.5, 0.11, 0.7, 0.07, y], m.fine ? 8 : 5, IRON, [0.8, 1, 1, 1.6]);
  m.pipe(
    [x, y - 0.1, z(6.6), x, y + 0.42, z(6.35), x, y + 0.5, z(5.95), x, y + 0.3, z(5.6)],
    0.045,
    m.fine ? 5 : 3,
    IRON,
  );
  m.block(x - 0.17, x + 0.17, y + 0.12, y + 0.3, side * 5.5 - 0.3, side * 5.5 + 0.3, IRON, 'fklrt');
  m.quad(
    [x - 0.15, y + 0.1, z(5.5) - 0.26],
    [x + 0.15, y + 0.1, z(5.5) - 0.26],
    [x + 0.15, y + 0.1, z(5.5) + 0.26],
    [x - 0.15, y + 0.1, z(5.5) + 0.26],
    { tint: 0xffe0b0, glow: 1, shade: 2 },
  );
  l.bulb([x, y + 0.08, z(5.5)], 0.95, [1.1, 0.72, 0.38]);
  // for the festival every post wears a figure made of bulbs
  const name = ['lamp', 'lotus', 'star', 'mango'][Math.floor(n / 2) % 4];
  l.picture(name, [x - 0.1, 5.7, z(7.45)], 1.7, { way: 'side', strong: 1.1 });
  m.pipe([x, 5.7, z(6.6), x, 5.7, z(8.2)], 0.02, 3, IRON);
}

// the kerb: stones one metre long, painted yellow and black by turns
export function kerb(m, x, side) {
  for (let i = 0; i < 8; i++) {
    const y = 0.15 - 0.03 * hash(i * 3.1),
      paint = { cell: 'wall0', tint: i % 2 ? 0xe3ab2c : 0x37322c, rough: 0.5, glow: 0.02 },
      line = [y, 0, y, 0.19, y - 0.04, 0.24, -0.25, 0.25];
    m.at(x, 0, side * 5.46, side < 0 ? 0 : Math.PI, () =>
      m.moulding(i - 4, i - 3.02, line, paint, [1, 0.95, 0.7], false),
    );
  }
}

// ------------------------------------------------------------------ over the road
const HIGH = LAMPS.height + 0.5;
// chains from lamp post to lamp post, zigzag across the road. Nothing hangs lower than 7 m
export function zigzag(l, n) {
  const side = n % 2 ? 1 : -1,
    x = n * LAMPS.every;
  for (const s of [-1, 1])
    l.string(
      swag(
        [x + 0.1, HIGH, side * 6],
        [x + LAMPS.every - 0.1, HIGH, -side * 6 + s * 0.02],
        1,
        l.fine ? 12 : 6,
      ).map(([a, b, c]) => [a, b + s * 0.28, c]),
      l.fine ? 0.5 : 0.95,
      l.fine ? 0.11 : 0.16,
      s > 0 ? [WARM] : [[GOLD], MANY, [PINK, GOLD]][Math.floor(n / 6) % 3],
      { strong: 0.9 },
    );
}
// a string of paper stars from house to house
export function lanterns(l, x, seed, from = -9, to = 9) {
  const line = swag([x, 11.4, from], [x + 2 * hash(seed), 11.4, to], 1.5, 12);
  l.string(line, l.fine ? 0.36 : 0.75, l.fine ? 0.08 : 0.12, [GOLD]);
  for (let i = 1; i < 12; i += 2) {
    const [a, y, z] = line[i];
    l.line([a, y, z], [a, y - 0.35, z], 0.01, [0.05, 0.04, 0.03]);
    l.picture('lantern' + ((i + seed) % 4), [a - 0.02, y - 0.95, z], 1.35, { way: 'side', strong: 0.75 });
  }
}

// ------------------------------------------------------------------ people
const CLOTHES = [0xb8322c, 0xe0a030, 0x2f6f9c, 0xd85a80, 0x3f8a5a, 0xe9e0d0, 0x7a3a8a, 0x2a3350, 0xd87a28];
// somebody who stands there: a long shirt or a sari, shoulders, a head. From a bicycle nobody sees more
export function person(m, x, z, seed) {
  const r = dice(seed),
    size = r(0.86, 1.06),
    look = { tint: CLOTHES[Math.floor(r() * CLOTHES.length)], glow: 0.05 },
    skin = { tint: 0x7a4a30, glow: 0.04 },
    hair = { tint: 0x120d0b },
    skirt = r() < 0.5; // or trousers
  m.at(
    x,
    0.12,
    z,
    r(0, TAU),
    () => {
      const n = m.fine ? 9 : 5,
        cloth = { tint: CLOTHES[Math.floor(r() * CLOTHES.length)], glow: 0.05 },
        body = (line, how, shades) => m.shape(loft(points(5, line), n), { ...how, shade: shades });
      // from the feet up, five numbers for each ring: x, y, z, half as deep, half as wide (see loft() in shapes.js)
      if (skirt)
        body([0, 0.03, 0, 0.17, 0.2, 0, 0.45, 0.01, 0.13, 0.17, 0, 0.95, 0, 0.11, 0.16], cloth, [0.5, 1]);
      else
        for (const s of [-1, 1])
          m.pipe([s * 0.1, 0, s * 0.06, s * 0.085, 0.48, 0.03, s * 0.07, 0.95, 0], 0.065, m.fine ? 6 : 4, {
            tint: 0x2a2624,
            glow: 0.03,
          });
      body(
        [
          0, 0.78, 0, 0.11, 0.17, 0, 1.05, 0, 0.1, 0.14, 0, 1.3, 0, 0.11, 0.19, 0, 1.42, -0.01, 0.06, 0.13, 0,
          1.47, 0, 0.045, 0.05,
        ],
        look,
        [0.8, 1.2],
      );
      m.pipe([0, 1.44, 0, 0, 1.56, 0.01], 0.045, m.fine ? 6 : 4, skin);
      m.shape(
        new THREE.SphereGeometry(0.1, m.fine ? 9 : 6, m.fine ? 7 : 4)
          .scale(0.82, 1.15, 0.95)
          .translate(0, 1.63, 0.015),
        skin,
      );
      m.shape(
        new THREE.SphereGeometry(0.108, m.fine ? 9 : 6, m.fine ? 6 : 4)
          .scale(0.9, 1.05, 0.9)
          .translate(0, 1.665, -0.025),
        hair,
      );
      if (skirt) {
        m.shape(new THREE.SphereGeometry(0.055, 6, 4).translate(0, 1.62, -0.13), hair);
        // the loose end of the sari, over one shoulder
        m.quad([0.02, 0.6, -0.15], [0.2, 0.55, -0.13], [0.16, 1.4, -0.09], [0.05, 1.43, -0.08], {
          ...cloth,
          shade: 1.3,
        });
      }
      // the arms: one hangs down, the other holds something or points at it
      const bent = r() < 0.5 ? 0.24 : 0.05;
      for (const s of [-1, 1]) {
        const out = s > 0 ? bent : 0.02;
        m.pipe([s * 0.18, 1.36, 0, s * 0.24, 1.08, 0.03], 0.045, m.fine ? 5 : 3, look);
        m.pipe(
          [s * 0.24, 1.08, 0.03, s * (0.23 - out * 0.4), 0.86 + out * 1.3, 0.05 + out],
          0.032,
          m.fine ? 5 : 3,
          skin,
        );
      }
    },
    { size },
  );
}

// ------------------------------------------------------------------ food stalls
export function stall(m, l, x, side, seed) {
  const r = dice(seed),
    cell = 'stripes' + (seed % 2),
    name = 'sign' + [0, 9, 5, 2][seed % 4];
  const build = () => {
    m.block(-1.3, 1.3, 0.1, 1.0, -0.45, 0.45, { cell: name, glow: 0.3 }, 'f', [0.02, 0, 0.98, 1]);
    m.block(-1.3, 1.3, 0.1, 1.0, -0.45, 0.45, { cell, glow: 0.2, tint: 0xd8a070 }, 'klr');
    m.block(-1.4, 1.4, 1.0, 1.06, -0.5, 0.52, { tint: 0xffe0b0, glow: 0.45, rough: 0.3 }, 'flrt');
    // heaps of food and a pan
    for (let i = 0; i < 4; i++)
      m.turned(
        -1.05 + i * 0.36,
        0.05,
        [0.17, 1.06, 0.13, 1.18, 0, 1.3],
        m.fine ? 8 : 5,
        { tint: [0xf0a030, 0xd8602a, 0xf6dc90, 0x9fb84a][(i + seed) % 4], glow: 0.55 },
        [0.6, 0.9, 1.2],
      );
    m.turned(
      0.75,
      0,
      [0.2, 1.06, 0.4, 1.24, 0.42, 1.24, 0.3, 1.14, 0, 1.12],
      m.fine ? 14 : 7,
      { tint: 0x3a3634, glow: 0.12, metal: 0.4, rough: 0.4 },
      [0.5, 1.2, 1.4, 0.8, 2.4],
    );
    // four sticks and a roof of cloth, lit from below
    for (const a of [-1.35, 1.35])
      for (const b of [-0.55, 0.75])
        m.pillar(a, b, 0.025, 0.1, b < 0 ? 2.6 : 2.35, { tint: 0x5a4030, glow: 0.08 });
    const [a, b, c, d] = points(3, [-1.6, 2.3, 1.1, 1.6, 2.3, 1.1, 1.6, 2.7, -0.75, -1.6, 2.7, -0.75]);
    m.quad(a, b, c, d, { cell, glow: 0.1, loose: 0.15 });
    m.quad(b, a, d, c, { cell, glow: 0.7, tint: 0xffd9a0, loose: 0.15 });
    m.quad([-1.6, 2.05, 1.1], [1.6, 2.05, 1.1], b, a, { cell, glow: 0.3, loose: [0.3, 0.15] });
    for (const q of [-0.8, 0, 0.8]) l.bulb([q, 2.1, 0.35], 0.36, [1, 0.72, 0.4]);
    l.string(
      [
        [-1.6, 2.32, 1.12],
        [1.6, 2.32, 1.12],
      ],
      l.fine ? 0.2 : 0.4,
      0.08,
      MANY,
      { wire: false },
    );
    l.pool(0, 0.06, 1.2, 2.6, 2, [0.12, 0.07, 0.03]);
  };
  m.at(x, 0.1, side * 7.7, side < 0 ? 0 : Math.PI, () =>
    l.at(x, 0.1, side * 7.7, side < 0 ? 0 : Math.PI, build),
  );
  person(m, x + 0.3, side * 8.45, seed); // the cook, and people who wait
  for (let i = 0; i < 3; i++) if (r() < 0.75) person(m, x + r(-1.2, 1.2), side * r(6.3, 6.8), seed * 7 + i);
}
// steam over the pan of a stall: a sheet of mist that always turns to you, lit by the bulbs above it
export function steam() {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    soft({
      place: `vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        at = modelMatrix[3].xyz + right * (uv.x - .5 + .22 * uv.y * sin(uTime * 1.3 + uv.y * 3.)) * 1.1 + vec3(0., uv.y * 1.9, 0.);`,
      look: `vec2 p = vec2(vUv.x * 2. - 1., vUv.y);
        float wide = .22 + .7 * p.y, curl = sin(p.x * 7. + sin(p.y * 9. - uTime * 3.1) * 1.6) * sin(p.y * 11. - uTime * 4.3 + p.x * 2.);
        float much = smoothstep(wide, wide * .2, abs(p.x)) * smoothstep(0., .08, p.y) * smoothstep(1., .25, p.y) * (.62 + .38 * curl);
        return vec4(mix(vec3(1.5, 1.05, .62), vec3(.35, .30, .32), p.y), much * .5);`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

// ------------------------------------------------------------------ the promenade
export const WALL = 10.9; // how far from the middle of the road the balustrade stands
// eight metres of it: stone posts with a rail, and a clay lamp every few hand's breadths
export function balustrade(m, l, x0) {
  const stone = { cell: 'wall1', tint: 0xd8b890, glow: 0.07 };
  m.block(x0, x0 + 8, 0, 0.35, WALL - 0.18, WALL + 0.18, stone, 'kt', [0, 0, 1, 0.1]);
  m.block(x0, x0 + 8, 0.9, 1.06, WALL - 0.2, WALL + 0.2, { ...stone, glow: 0.14 }, 'kt', [0, 0.2, 1, 0.25]);
  const step = m.fine ? 0.5 : 1;
  for (let x = x0 + step / 2; x < x0 + 8; x += step)
    m.turned(
      x,
      WALL,
      m.fine ? [0.07, 0.35, 0.1, 0.5, 0.05, 0.75, 0.08, 0.9] : [0.09, 0.35, 0.06, 0.9],
      m.fine ? 6 : 4,
      stone,
      [0.7, 1, 1, 0.8],
    );
  m.pillar(x0 + 4, WALL, 0.24, 0, 1.25, { ...stone, glow: 0.12 }, 'klrt');
  for (let x = x0 + 0.3; x < x0 + 8; x += 0.62)
    if (Math.abs(x - x0 - 4) > 0.3) clayLamp(m, l, x, 1.07, WALL - 0.03);
  clayLamp(m, l, x0 + 4, 1.26, WALL);
}
// little lamps on leaves, which people have set on the water. low: the height of the water
export function floating(l, x0, low) {
  for (let i = 0; i < 9; i++) {
    const z = 13.5 + 60 * hash(x0 + i * 3.7) ** 2,
      x = x0 + 8 * hash(x0 * 1.3 + i * 5.1);
    l.flame([x, low + 0.1, z], 0.2, 1.2);
    // its image in the water: a long soft stripe
    const at = [x, low - 0.32, z];
    l.quad([at, at, at, at], [0, 0, 1, 1], [0.35, 0.16, 0.04], KIND.HALO, 0, [0.13, 0.42]);
  }
}
// bulbs wound round the trunk of a palm
export function wound(l, x, z, high) {
  const line = Array.from({ length: l.fine ? 60 : 30 }, (_, i, n = l.fine ? 60 : 30) => {
    const a = (i / n) * TAU * 9;
    return [x + Math.cos(a) * 0.24, 0.3 + (i / n) * high, z + Math.sin(a) * 0.24];
  });
  l.string(
    line,
    l.fine ? 0.24 : 0.5,
    l.fine ? 0.07 : 0.1,
    [[WARM], [AQUA], [GOLD, RED]][Math.floor(x / 15) % 3],
    { wire: false },
  );
}

// ------------------------------------------------------------------ parked on the pavement
// a wheel in the upright plane of x: a tyre, and spokes or a disc
function wheel(m, x, y, r, thick, spokes) {
  const sides = m.fine ? 14 : 8,
    tyre = new THREE.TorusGeometry(r - thick, thick, m.fine ? 5 : 3, sides);
  m.shape(tyre.translate(x, y, 0), BLACK);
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
