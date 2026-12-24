/*
  hills_trees.js: the plants of the green mountains. Trees, bamboo, tree ferns, bananas, palms, and the thicket on the
  slope. The leaves come from the pictures that hills_leaves.js makes.

  The rider always looks along the road the same way. So the cards with leaves need not look into all directions: they
  are turned towards the rider who comes along, and half as many are enough. That is why nothing here may be turned
  round freely in scatter(): up to about 0.6 radians look right. A plant on the right side of the road is turned by RIGHT.

  Every function gives back parts, [[shape, material], ...], for kit.scatter().
*/
import * as THREE from '../three.module.min.js';
import { V } from '../shapes.js';
import { onPhone, photo, shared, sway } from '../kit.js';
import { cards, stem } from '../plants.js';
import { TAU, clamp, hash, lerp, smooth } from '../sums.js';
import { CROP, CROWNS, FRONDS, VERGE } from './hills_leaves.js';
import { climb } from './hills_land.js';

const FRONT = 2.7; // from a tree on the left of the road to the rider: this angle, counted from the x axis
export const RIGHT = -0.87; // turns the front of a plant to the rider if it stands on the right

// ------------------------------------------------------------------ materials
/*
  Leaves out of one of the painted pictures. They are lit as in plants.js: the light depends on which way that part of
  the crown faces, not the card, and with the sun behind them they glow.
*/
function foliage(map, wind, through = 0.5) {
  const m = new THREE.MeshStandardMaterial({
    map,
    vertexColors: true,
    alphaTest: 0.42,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
    roughness: 0.62,
  });
  m.userData.shine = 0.15; // phones: a crown that mirrors the sky looks grey
  return sway(m, wind, true, [
    [],
    [
      ['#include <normal_fragment_begin>', 'normal = normalize(vNormal); nonPerturbedNormal = normal;'],
      [
        '#include <lights_fragment_end>',
        `{ float back = max(dot(-normal, directLight.direction) * .6 + .4, 0.) * ${through.toFixed(3)}; reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(1.15, 1.2, .55) * back * RECIPROCAL_PI; }`,
      ],
    ],
  ]);
}
export const LEAVES = foliage(CROWNS, 0.05),
  HERBS = foliage(VERGE, 0.07);
const BLADES = foliage(FRONDS, 0.1, 0.8);

// bark. Moss and shade are painted into the colours of the corners (see mossy)
export const mossBark = (name = 'bark_oak_rough') =>
  shared('moss ' + name, () => {
    const repeat = [1, 0.45],
      m = new THREE.MeshStandardMaterial({
        map: photo(name + '.webp', { repeat }),
        vertexColors: true,
        roughness: 0.8,
      });
    if (name !== 'bark_green_smooth') m.normalMap = photo(name + '_normal.webp', { data: true, repeat });
    m.alphaTest = onPhone() ? 0.01 : 0; // phones then draw the trunk together with the leaves, in one go
    return m;
  });
// gives every corner of a shape a colour. colour: (place, way it faces, number) => [red, green, blue]
export function coloured(shape, colour) {
  const p = shape.attributes.position,
    n = shape.attributes.normal,
    c = new Float32Array(p.count * 3),
    at = V(0, 0, 0),
    out = V(0, 0, 0);
  for (let i = 0; i < p.count; i++)
    c.set(colour(at.fromBufferAttribute(p, i), out.fromBufferAttribute(n, i), i), i * 3);
  shape.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return shape;
}
// wet bark: dark at the foot and on the side away from the sun, green with moss in patches, most of all low down and
// on top of the boughs. light: how bright the bark is where it is bare
const mossy = (shape, light) =>
  coloured(shape, (p, n) => {
    const patch = hash(Math.round(p.x * 5) * 3.1 + Math.round(p.y * 1.3) * 7.7 + Math.round(p.z * 5) * 1.3),
      moss = clamp(0.2 + 0.5 * smooth(8, 0.5, p.y) + n.y * 0.7 + (patch - 0.5) * 1.1, 0, 0.92),
      dark =
        lerp(0.35, 1, smooth(-0.2, 2.6, p.y)) *
        lerp(0.6, 1, smooth(-0.9, 0.4, n.z - n.x * 0.5)) *
        (0.75 + 0.5 * hash(Math.round(p.y * 0.9) + 5));
    return [0.27, 0.42, 0.1].map(green => lerp(light, green, moss) * dark);
  });
// real trunks are not turned on a lathe: push the skin in and out. fins: a forest giant stands on so many of them
function gnarl(shape, thick, fins) {
  const { position: p, normal: n } = shape.attributes;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      a = Math.atan2(n.getZ(i), n.getX(i)),
      foot = Math.pow(1 - clamp((y + 0.6) / 4, 0, 1), 2),
      out =
        thick *
        (0.13 * Math.sin(a * 3 + y * 0.8) +
          0.09 * Math.sin(a * 2 - y * 2.1) +
          foot * (0.4 + (fins ? 2.4 : 0.5) * Math.pow(Math.abs(Math.cos((a * (fins || 5)) / 2)), 3)));
    p.setXYZ(i, p.getX(i) + n.getX(i) * out, y, p.getZ(i) + n.getZ(i) * out);
  }
  shape.computeVertexNormals();
  return shape;
}

// ------------------------------------------------------------------ bunches of leaves
/*
  Puts one card with a bunch into the list. c: its middle; size: how wide and high; turn, tilt: how far it looks away
  from the rider, to the side and up; round: the middle of the crown it belongs to, for the light
*/
export function bunch(
  list,
  c,
  size,
  {
    turn = 0,
    tilt = 0.15,
    roll = 0,
    crop = CROP.broad,
    round,
    flip = false,
    tall = 1,
    loose = 0.4,
    steps = 2,
  },
) {
  const a = FRONT + turn,
    face = V(Math.cos(a) * Math.cos(tilt), Math.sin(tilt), Math.sin(a) * Math.cos(tilt)),
    up = V(-Math.cos(a) * Math.sin(tilt), Math.cos(tilt), -Math.sin(a) * Math.sin(tilt)).applyAxisAngle(
      face,
      roll,
    ),
    [u0, v0, u1, v1] = crop;
  list.push({
    at: c.clone().addScaledVector(up, (-size * tall) / 2),
    dir: up,
    face,
    length: size * tall,
    width: size,
    crop: flip ? [u1, v0, u0, v1] : crop,
    round,
    loose,
    steps,
  });
}
// the cards that make one lump: [turn, tilt]. Phones do with the first two
const LUMP = [
  [-0.25, 0.15],
  [0.5, 0.25],
  [-1.0, 0.1],
  [0.1, 1.0],
];

// ------------------------------------------------------------------ trees
/*
  A forest tree. All lengths in metres:
    high     to the top                    bare    where the crown begins
    wide     how far the crown reaches     thick   radius of the trunk
    lean     how far the crown is moved towards the road (+z)
    lumps    how many heaps of leaves      crop    which bunch they are made of        colour  of the leaves
    light    how bright the bare bark is   fins    of a forest giant                   climbers  up the trunk
*/
export function forestTree({
  high,
  bare,
  wide,
  thick,
  lean = 0,
  lumps = 12,
  size = 0.92,
  crop = CROP.broad,
  seed = 1,
  bark = mossBark(),
  light = 0.6,
  colour = [1, 1, 1],
  fins = 0,
  climbers = 0,
}) {
  const dice = n => hash(seed * 77.3 + n * 4.31),
    phone = onPhone(),
    mid = V((dice(1) - 0.5) * wide * 0.3, lerp(bare, high, 0.55), lean),
    fork = V(mid.x * 0.6, bare * 0.92, lean * 0.62),
    way = [
      [0, -1.4, 0, thick * 1.2],
      [mid.x * 0.1 + (dice(2) - 0.5) * 0.5, bare * 0.35, lean * 0.16, thick],
      [fork.x, fork.y, fork.z, thick * 0.74],
      [mid.x, mid.y, mid.z, thick * 0.4],
      [mid.x * 1.1, lerp(mid.y, high, 0.7), lean * 1.05, thick * 0.12],
    ],
    trunk = [gnarl(stem(way, 9), thick, fins)],
    list = [];
  for (let i = 0; i < lumps; i++) {
    const t = (i + 0.5) / lumps,
      a = i * 2.39996 + dice(i + 10),
      y = lerp(bare, high, 0.12 + 0.8 * t),
      belly = Math.sqrt(Math.max(0.05, 1 - Math.pow(Math.abs(t - 0.36) / 0.72, 2))), // widest a third of the way up
      out = i === lumps - 1 ? 0.1 * wide : wide * belly * (0.46 + 0.34 * dice(i + 30)),
      c = V(mid.x + Math.cos(a) * out, y, mid.z + Math.sin(a) * out),
      across = wide * size * (0.8 + 0.4 * dice(i + 50)),
      round = c
        .clone()
        .lerp(mid, 0.45)
        .add(V(0, -across * 0.35, 0));
    LUMP.slice(0, phone ? 2 : 4).forEach(([turn, tilt], k) => {
      const n = i * 9 + k + 100;
      bunch(
        list,
        c
          .clone()
          .add(
            V(
              (dice(n) - 0.5) * across * 0.3,
              (dice(n + 1) - 0.5) * across * 0.2,
              (dice(n + 2) - 0.5) * across * 0.3,
            ),
          ),
        across,
        {
          turn: turn + (dice(n + 3) - 0.5) * 0.5,
          tilt,
          roll: (dice(n + 4) - 0.5) * 0.7,
          crop,
          round,
          flip: dice(n + 5) < 0.5,
        },
      );
    });
    if (i < (phone ? 2 : 5))
      trunk.push(
        stem(
          [
            [fork.x, lerp(fork.y, y, 0.25), fork.z, thick * 0.42],
            [lerp(mid.x, c.x, 0.5), lerp(fork.y, y, 0.75), lerp(mid.z, c.z, 0.5), thick * 0.24],
            [c.x, c.y, c.z, thick * 0.08],
          ],
          5,
        ),
      );
  }
  // dark inside and below, light at the top
  const crown = coloured(cards(list), p => {
    const up = clamp((p.y - bare) / (high - bare), 0, 1),
      side = clamp(Math.hypot(p.x - mid.x, p.z - mid.z) / wide, 0, 1),
      k = 0.34 + 0.62 * up + 0.2 * side;
    return [colour[0] * k * lerp(0.86, 1.08, up), colour[1] * k, colour[2] * k * lerp(1.25, 0.85, up)];
  });
  const parts = [
    [mossy(THREE.mergeGeometries(trunk), light), bark],
    [crown, LEAVES],
  ];
  if (climbers) parts[1][0] = THREE.mergeGeometries([crown, climbing(way, bare, thick, climbers, dice)]);
  return parts;
}
// climbing plants that wrap the trunk, and beards of green that hang from the lowest boughs
function climbing(way, bare, thick, many, dice) {
  const list = [];
  for (let i = 0; i < many; i++) {
    const t = (i + 0.4) / many,
      y = bare * lerp(0.02, 0.9, t),
      k = y < way[1][1] ? 0 : 1,
      q = (y - way[k][1]) / (way[k + 1][1] - way[k][1]),
      x = lerp(way[k][0], way[k + 1][0], q),
      z = lerp(way[k][2], way[k + 1][2], q),
      across = thick * lerp(4.6, 2.8, t) * (0.8 + 0.5 * dice(i + 600)),
      turn = (dice(i + 620) - 0.5) * 1.5,
      a = FRONT + turn;
    bunch(list, V(x + Math.cos(a) * thick * 1.25, y, z + Math.sin(a) * thick * 1.25), across, {
      turn,
      tilt: 0.05,
      crop: CROP.climber,
      tall: 1.7,
      round: V(x, y - 1, z),
      loose: 0.05,
      flip: i % 2 > 0,
    });
  }
  return coloured(cards(list), p => {
    const k = lerp(0.55, 0.95, smooth(0, bare, p.y));
    return [k, k, k];
  });
}

// a clump of bamboo: canes that shoot up and bend over, with leaves all along the upper part
export function bamboo({ canes = 13, high = 9, seed = 1, reach = 3.4 }) {
  const dice = n => hash(seed * 41.9 + n * 6.17),
    phone = onPhone(),
    wood = [],
    list = [];
  if (phone) canes = Math.round(canes * 0.6);
  for (let i = 0; i < canes; i++) {
    const a = i * 2.39996 + dice(i),
      foot = 0.2 + 0.75 * dice(i + 20),
      long = high * (0.68 + 0.36 * dice(i + 40)),
      out = reach * (0.35 + 0.75 * dice(i + 60)),
      at = t =>
        V(
          Math.cos(a) * (foot + out * t ** 2.3),
          long * (t - 0.13 * t ** 4),
          Math.sin(a) * (foot + out * t ** 2.3),
        ),
      way = [0, 0.35, 0.7, 1].map((t, n) => {
        const p = at(t);
        return [p.x, n ? p.y : -0.5, p.z, lerp(0.055, 0.012, t)];
      });
    wood.push(stem(way, 5));
    const tufts = phone ? 4 : 7;
    for (let k = 0; k < tufts; k++) {
      const n = i * 9 + k,
        t = lerp(0.42, 1, (k + 0.5 * dice(n)) / (tufts - 0.5)),
        c = at(t);
      bunch(list, c, (phone ? 1.7 : 1.5) * (0.75 + 0.5 * dice(n + 300)), {
        turn: (dice(n + 100) - 0.5) * 1.6,
        tilt: 0.3 + 0.5 * dice(n + 200),
        roll: (dice(n + 500) - 0.5) * 2,
        crop: CROP.bamboo,
        round: V(0, high * 0.35, 0),
        loose: 0.5,
        flip: k % 2 > 0,
      });
    }
  }
  const stalks = coloured(THREE.mergeGeometries(wood), p => {
      const k =
        lerp(0.35, 1, smooth(0, 2.5, p.y)) *
        (0.8 + 0.4 * hash(Math.round(p.x * 9) + Math.round(p.z * 9) * 7));
      return [1.1 * k, 1.15 * k, 0.42 * k];
    }),
    leaves = coloured(cards(list), p => {
      const k = lerp(0.55, 1.35, smooth(high * 0.25, high * 0.95, p.y));
      return [k * 1.05, k * 1.08, k * 0.8];
    });
  return [
    [stalks, mossBark('bark_green_smooth')],
    [leaves, LEAVES],
  ];
}

/*
  A stem with a crown of big leaves that all grow out of its top: banana plants, tree ferns and palms.
    high, thick   the stem           lean   how far its top is moved to the side
    crop          which leaf         many   how many. The first ones stand up, the last ones hang down
    long, wide    of one leaf        rise   how steep the first and the last leaf stand, in radians
    droop, fold   see card() in plants.js   stalk  colour of the stem
*/
export function rosette({
  high,
  thick,
  lean = 0.3,
  crop,
  many,
  long,
  wide,
  rise,
  droop = 0.35,
  fold = 0.2,
  bark,
  stalk = [0.4, 0.34, 0.26],
  colour = [1, 1, 1],
  seed = 1,
}) {
  const dice = n => hash(seed * 57.3 + n * 7.7),
    a0 = dice(1) * TAU,
    tip = V(Math.cos(a0) * lean, high, Math.sin(a0) * lean),
    list = [];
  const trunk = stem(
    [
      [0, -0.6, 0, thick * 1.5],
      [tip.x * 0.15, high * 0.2, tip.z * 0.15, thick * 1.1],
      [tip.x * 0.5, high * 0.6, tip.z * 0.5, thick],
      [tip.x, high, tip.z, thick * 0.7],
    ],
    9,
  );
  if (onPhone()) many = Math.ceil(many * 0.7);
  for (let i = 0; i < many; i++) {
    const t = i / (many - 1),
      a = i * 2.39996 + dice(i + 5) * 0.5,
      up = lerp(rise[0], rise[1], Math.pow(t, 0.8)) + (dice(i + 30) - 0.5) * 0.25,
      dir = V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up));
    list.push({
      at: tip.clone(),
      dir,
      length: long * (0.8 + 0.35 * dice(i + 60)),
      width: wide,
      droop: droop * lerp(0.7, 1.3, t),
      fold,
      crop,
      round: tip.clone().add(V(0, -long * 0.5, 0)),
      steps: 5,
    });
  }
  const leaves = coloured(cards(list), p => {
    const far = clamp(p.distanceTo(tip) / long, 0, 1),
      k = lerp(0.45, 1, far) * lerp(0.7, 1.1, smooth(high - long * 0.6, high + long * 0.6, p.y));
    return colour.map(c => c * k);
  });
  return [
    [
      coloured(trunk, p =>
        stalk.map(c => c * lerp(0.4, 1, smooth(-0.1, 1.2, p.y)) * (0.75 + 0.5 * hash(Math.round(p.y * 4)))),
      ),
      bark,
    ],
    [leaves, BLADES],
  ];
}

// ------------------------------------------------------------------ the small green
// flat pictures of a whole plant, put one behind the other. foot: how dark it is at the ground
export function clump(
  crop,
  { many = 3, long = 1, wide = 1, foot = 0.35, colour = [1, 1, 1], seed = 1, look = HERBS },
) {
  const dice = n => hash(seed * 71.9 + n * 2.3),
    list = [];
  for (let i = 0; i < many; i++) {
    const high = long * (0.8 + 0.4 * dice(i + 40)),
      c = V((dice(i + 5) - 0.5) * wide * 0.5, high / 2 - 0.05, (dice(i + 9) - 0.5) * wide * 0.5);
    bunch(list, c, wide, {
      turn: lerp(-0.7, 0.7, many > 1 ? i / (many - 1) : 0.5),
      tilt: 0.1 + 0.25 * dice(i + 20),
      roll: (dice(i + 30) - 0.5) * 0.2,
      crop,
      tall: high / wide,
      round: V(0, -long * 0.7, 0),
      flip: i % 2 > 0,
      loose: 0,
    });
  }
  const shape = coloured(cards(list), p => {
    const k = lerp(foot, 1, smooth(0, long * 0.6, p.y));
    return colour.map(c => c * k);
  });
  return [[shape, look]];
}

/*
  The thicket on the slope above the bank, 8 m along the road and 11 m uphill: four rows of bushes, the bigger ones
  further up, with ferns between them. Its ground rises like the slope itself (climb in hills_land.js).
*/
export const THICKET = { from: 8.2, long: 8 };
export function thicket(seed) {
  const dice = n => hash(seed * 47.1 + n * 3.3),
    phone = onPhone(),
    ground = z => climb(THICKET.from - z) - climb(THICKET.from),
    bushes = [],
    ferns = [],
    tones = [];
  [
    [0.4, 5, 1.7],
    [-2.6, 4, 2.6],
    [-5.6, 3, 3.6],
    [-9.4, 3, 4.6],
  ].forEach(([z0, many, size], row) => {
    for (let i = 0; i < many; i++) {
      const n = row * 40 + i,
        s = size * (0.75 + 0.5 * dice(n)),
        x = ((i + 0.5 + 0.7 * (dice(n + 7) - 0.5)) / many - 0.5) * THICKET.long,
        z = z0 - 2.2 * dice(n + 14),
        c = V(x, ground(z) + s * 0.28, z),
        round = c.clone().add(V(0, -s * 0.6, -s * 0.35)),
        crop = dice(n + 21) < 0.6 ? CROP.broad : CROP.loose,
        young = dice(n + 28); // yellow-green shoots or old blue-green leaves
      LUMP.slice(0, phone ? 1 : 3).forEach(([turn, tilt], k) =>
        bunch(
          bushes,
          c.clone().add(V((k - 1) * 0.22 * s, 0.1 * s * k, (k % 2) * 0.2 * s)),
          s * (k ? 0.95 : 1.2),
          { turn, tilt: tilt + 0.15, crop, round, flip: dice(n + 35 + k) < 0.5, loose: 0.1 },
        ),
      );
      while (tones.length < bushes.length)
        tones.push([lerp(0.55, 0.95, young ** 2), lerp(0.74, 0.98, young), lerp(0.9, 0.7, young)]);
      if (row < 2 && i % 2 === row) {
        const f = 1 + 0.7 * dice(n + 42),
          at = V(x + 0.9, ground(z + 0.9) + f * 0.38, z + 0.9);
        bunch(ferns, at, f * 1.25, {
          turn: 0.2,
          tilt: 0.35,
          crop: CROP.ferns,
          tall: 0.85,
          round: at.clone().add(V(0, -f, 0)),
          loose: 0,
        });
      }
    }
  });
  const points = phone ? 4 : 9, // corners of one card with two steps, see card() in plants.js
    low = (p, high) => lerp(0.32, 1, smooth(-0.1, high, p.y - ground(p.z)));
  return [
    [coloured(cards(bushes), (p, n, i) => tones[Math.floor(i / points)].map(c => c * low(p, 1.7))), LEAVES],
    [coloured(cards(ferns), p => [0.95, 1, 0.9].map(c => c * low(p, 0.9))), HERBS],
  ];
}

/*
  One row of the forest further up, where nobody can see a trunk any more: crowns side by side, 38 m up the slope, each a
  single card, dark below and bright on top. Rows behind one another close into a forest.
*/
export const ROW = { from: 15, long: 38 }; // metres from the middle of the road to the first crown, and up the slope from there
export function forestRow(seed) {
  const dice = n => hash(seed * 33.9 + n * 5.9),
    many = onPhone() ? 9 : 18,
    list = [],
    tones = [];
  for (let i = 0; i < many; i++) {
    const z = (-ROW.long * (i + 0.8 * dice(i))) / many,
      size = lerp(5, 8.5, dice(i + 20)),
      foot = climb(ROW.from - z) - climb(ROW.from) - 0.1 * size,
      c = V((dice(i + 40) - 0.5) * 7, foot + size / 2, z),
      young = dice(i + 60); // yellow-green or old blue-green
    bunch(list, c, size, {
      turn: (dice(i + 80) - 0.5) * 0.7,
      tilt: 0.15,
      roll: (dice(i + 100) - 0.5) * 0.6,
      crop: dice(i + 120) < 0.6 ? CROP.broad : CROP.loose,
      round: c.clone().add(V(0, -size * 0.5, 0)),
      flip: dice(i + 140) < 0.5,
      loose: 0.3,
      steps: 2,
    });
    tones.push({
      foot,
      size,
      hue: [lerp(0.6, 1.05, young), lerp(0.78, 0.98, young), lerp(0.85, 0.6, young)],
    });
  }
  const shape = cards(list),
    points = shape.attributes.position.count / many;
  return [
    [
      coloured(shape, (p, n, i) => {
        const { foot, size, hue } = tones[Math.floor(i / points)],
          k = lerp(0.3, 1.05, smooth(0, 0.85, (p.y - foot) / size));
        return hue.map(c => c * k);
      }),
      LEAVES,
    ],
  ];
}
