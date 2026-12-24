/*
  hills.js: the green mountains, an hour after the rain. The road runs along the side of a mountain: on the left the
  cut bank and the slope with its forest, on the right a valley full of tea, and behind it one ridge after the other.

    hills_land.js     how high the land is, where things are (PLAN), and what the ground looks like
    hills_leaves.js   pictures of leaves, made at the start out of photographs
    hills_trees.js    trees, bamboo, bananas, ferns and thickets
    hills_rock.js     the red bank beside the road, and the cliffs
    hills_water.js    the waterfalls and small streams
    hills_far.js      the ridges, the mist, the railway bridge with its train, the hamlet
*/
import * as THREE from '../three.module.min.js';
import { AIR } from '../air.js';
import { box, canvas } from '../shapes.js';
import { photo } from '../kit.js';
import { hash, lerp, smooth } from '../sums.js';
import { LAND, PHOTOS, PLAN, bankHigh, height, heightGLSL, once, rowAt, teaHere } from './hills_land.js';
import { CARPET, CROP, paintLeaves } from './hills_leaves.js';
import { bridge, hamlet, ridges, train, valleyMist } from './hills_far.js';
import { waterfalls } from './hills_water.js';
import { BANK, bank } from './hills_rock.js';
import {
  RIGHT,
  ROW,
  THICKET,
  bamboo,
  clump,
  coloured,
  forestRow,
  forestTree,
  mossBark,
  rosette,
  thicket,
} from './hills_trees.js';

const inWoods = u => PLAN.woods.some(([from, to]) => u > from && u < to);
const inTea = (u, edge = 0) => u > PLAN.tea[0] - 12 - edge && u < PLAN.tea[1] + 12 + edge; // no steep slope there
// metres to the edge of the nearest basin below a waterfall; less than 0 inside. The first one is narrower
const toWater = u => Math.min(Math.abs(u - PLAN.falls[0]) - 9, Math.abs(u - PLAN.falls[1]) - 13);
// in front of a waterfall the trees stand further up the slope, so that one can see it from afar
const clearing = u => PLAN.falls.some(at => u > at - 52 && u < at);
const toBridge = u => Math.abs(u - PLAN.bridge);

// ------------------------------------------------------------------ beside the road
// white and black painted stones along the drop
function wallStones(kit) {
  const paint = canvas(128, 64, (pen, w, h) => {
    pen.fillStyle = '#dcd8cb';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#18181a';
    pen.fillRect(w * 0.36, 0, w * 0.28, h);
    for (let i = 0; i < 260; i++) {
      // moss and red mud, more of it low down
      const y = hash(i + 300) ** 0.6 * h;
      pen.fillStyle = hash(i + 900) < 0.6 ? 'rgba(58,74,30,.20)' : 'rgba(120,70,40,.16)';
      pen.fillRect(hash(i) * w, y, 2 + 7 * hash(i + 600), 2 + 4 * hash(i + 700));
    }
  });
  const stone = box(-0.95, 0.95, -0.7, 0.62, 0.42, 0.05),
    { uv, position: p } = stone.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 0.95) / 1.9, (p.getY(i) + 0.7) / 1.32);
  kit.scatter({
    every: 3.1,
    far: 200,
    seed: 2,
    parts: [[stone, new THREE.MeshStandardMaterial({ map: paint, roughness: 0.75 })]],
    where: (k, dice) => ({
      x: dice(1) * 0.15,
      z: 5.62,
      y: 0.02,
      fixed: true,
      turn: (dice(2) - 0.5) * 0.06,
      lean: (dice(3) - 0.5) * 0.06,
    }),
  });
}
// the cut bank, piece after piece
function banks(kit) {
  [1, 2].forEach((seed, n) =>
    kit.scatter({
      every: BANK.long * 2,
      far: 200,
      seed: 60 + n,
      shadow: !kit.phone,
      parts: bank(seed),
      where: k => {
        const x = BANK.long * (n + 0.5),
          at = k * BANK.long * 2 + x,
          u = once(at);
        if (toWater(u) < 3.3) return null;
        return {
          x,
          z: -5.5,
          y: 0,
          fixed: true,
          size: [1, bankHigh(at) / BANK.high, 1],
          tip: Math.atan2(bankHigh(at + 3) - bankHigh(at - 3), 6),
        };
      },
    }),
  );
}
// grass right up to the tarmac, wild flowers, and ferns on the side of the valley
function verge(kit) {
  const { phone } = kit;
  kit.scatter({
    every: phone ? 1.5 : 1.1,
    per: 4,
    far: phone ? 70 : 100,
    seed: 63,
    shadow: false,
    parts: clump(CROP.grass, {
      many: phone ? 1 : 2,
      long: 0.62,
      wide: 0.95,
      colour: [1.75, 1.7, 1],
      foot: 0.7,
    }),
    where: (k, dice, i) => {
      const patch = hash(Math.floor(k / 4) * 5.3 + i); // thick in some places, thin in others
      if (dice(4) > 0.25 + 0.7 * patch) return null;
      const z = i % 2 ? 4.85 + 0.45 * dice(1) + (i > 1 ? 1 + dice(5) : 0) : -4.75 - 0.5 * dice(1);
      return {
        x: dice(0) * 1.1,
        z,
        y: -0.02,
        turn: (i % 2 ? RIGHT : 0) + (dice(2) - 0.5) * 0.9,
        size: 0.35 + 0.9 * dice(3) ** 2,
        tint: [lerp(0.8, 1.15, dice(6)), 1, lerp(0.8, 1.1, dice(7))],
      };
    },
    tinted: true,
  });
  // flowers in one stretch, ferns in the next. On phones the two stand side by side in one shape
  const plant = (crop, n) => clump(crop, { many: phone ? 2 : 3, long: 1.0, wide: 1.15, seed: n + 3 }),
    [flowers, ferns] = [plant(CROP.flowers, 0), plant(CROP.ferns, 1)],
    kinds = phone
      ? [[...flowers, ...ferns.map(([shape, look]) => [shape.translate(1.3, 0, -0.3), look])]]
      : [flowers, ferns];
  kinds.forEach((parts, n) =>
    kit.scatter({
      every: 3,
      per: 2,
      far: phone ? 80 : 110,
      seed: 66 + n,
      shadow: false,
      parts,
      where: (k, dice) => {
        const patch = hash(Math.floor(k / 5) * 7.3 + n * 31); // some stretches have many, others none
        return patch > 0.4
          ? {
              x: dice(0) * 3,
              z: 6.1 + dice(1) * 2.4,
              y: -0.05,
              turn: RIGHT + (dice(2) - 0.5) * 0.9,
              size: 0.6 + 0.7 * dice(3),
            }
          : null;
      },
    }),
  );
}

// ------------------------------------------------------------------ the forest
const wild = dice => [lerp(0.75, 1.25, dice(31)), lerp(0.85, 1.1, dice(32)), lerp(0.75, 1.1, dice(33))]; // no two greens alike

// the thicket that covers the slope
function undergrowth(kit) {
  const kinds = kit.phone ? 2 : 3;
  for (let n = 0; n < kinds; n++)
    kit.scatter({
      every: THICKET.long * kinds,
      far: 190,
      seed: 50 + n,
      tinted: true,
      shadow: false,
      parts: thicket(n + 1),
      where: (k, dice) => {
        const x = THICKET.long * (n + 0.5),
          u = once(k * THICKET.long * kinds + x);
        return toWater(u) < 6 || inTea(u, 3)
          ? null
          : { x, z: -THICKET.from, y: 0, tint: wild(dice).map(c => lerp(1, c, 0.7)) };
      },
    });
}
function trees(kit) {
  const { phone } = kit,
    pale = mossBark('bark_plane_pale');
  // the giants, which lean over the road. Their boughs begin 17 m above it
  const giants = phone ? [1] : [1, 2],
    apart = 17 * giants.length;
  giants.forEach((seed, n) =>
    kit.scatter({
      every: apart,
      far: 310,
      seed: 20 + n,
      tinted: true,
      shadow: !phone, // on phones only what is less than 8 m from the middle of the road is in the shadow picture
      parts: forestTree({
        high: 25,
        bare: 14.5,
        wide: 5.4,
        thick: 0.46,
        lean: 4.4,
        lumps: 15,
        size: 0.74,
        seed,
        bark: pale,
        light: 0.36,
        colour: [0.92, 1, 0.8],
        fins: 5,
        climbers: 6,
      }),
      where: (k, dice) => {
        const x = dice(0) * 12 + n * 17,
          u = once(k * apart + x);
        return toWater(u) < 9 || toBridge(u) < 13 || inTea(u) || clearing(u)
          ? null
          : {
              x,
              z: -10.8 - 1.2 * dice(1),
              y: -0.4,
              turn: (dice(2) - 0.5) * 0.7,
              size: 0.94 + 0.18 * dice(3),
              tint: wild(dice),
            };
      },
    }),
  );
  // the common trees: on the slope everywhere, on the side of the valley only in the woods. Phones have two kinds of
  // them, which stand closer together
  const common = [
      { high: 13, bare: 4.6, wide: 3.5, thick: 0.23, seed: 3, climbers: 3 },
      {
        high: 10.5,
        bare: 3.2,
        wide: 3.1,
        thick: 0.18,
        lumps: 10,
        seed: 4,
        crop: CROP.loose,
        colour: [1.05, 1, 0.7],
      },
      {
        high: 15,
        bare: 6.5,
        wide: 3.3,
        thick: 0.22,
        seed: 5,
        crop: CROP.loose,
        colour: [0.8, 0.95, 0.95],
        climbers: 4,
      },
    ].slice(phone ? 1 : 0),
    gap = phone ? 11.5 : 17;
  common.forEach((kind, n) =>
    kit.scatter({
      every: gap,
      per: 2,
      far: 310,
      seed: 30 + n,
      tinted: true,
      parts: forestTree(kind),
      where: (k, dice, i) => {
        const x = dice(0) * gap,
          u = once(k * gap + x),
          size = 0.75 + 0.4 * dice(3),
          turn = (dice(2) - 0.5) * 1.1;
        if (toBridge(u) < 7) return null;
        if (i)
          return inWoods(u)
            ? { x, z: 10.8 + 6 * dice(1), y: -0.3, turn: RIGHT + turn, size, tint: wild(dice) }
            : null;
        return toWater(u) < 7 || inTea(u)
          ? null
          : { x, z: -11 - 7 * dice(1) - (clearing(u) ? 6 : 0), y: -0.3, turn, size, tint: wild(dice) };
      },
    }),
  );
  // slim trees that give the tea some shade
  kit.scatter({
    every: 21,
    per: 2,
    far: 300,
    seed: 38,
    tinted: true,
    shadow: !phone,
    parts: forestTree({
      high: 10,
      bare: 3,
      wide: 1.6,
      thick: 0.1,
      lumps: 14,
      size: 1.2,
      seed: 6,
      colour: [0.95, 1.05, 1],
      light: 0.5,
    }),
    where: (k, dice, i) => {
      const x = dice(0) * 21,
        u = once(k * 21 + x),
        z = i ? 12 + 13 * dice(1) : -11 - 14 * dice(1);
      return teaHere(u, Math.abs(z), Math.sign(z))
        ? {
            x,
            z,
            y: -0.2,
            turn: (i ? RIGHT : 0) + dice(2) - 0.5,
            size: 0.75 + 0.4 * dice(3),
            tint: wild(dice),
          }
        : null;
    },
  });
  kit.scatter({
    every: 23,
    per: 2,
    far: 180,
    seed: 40,
    shadow: !phone,
    parts: bamboo({ seed: 1 }),
    where: (k, dice, i) => {
      const x = dice(0) * 20,
        u = once(k * 23 + x),
        place = {
          x,
          z: i ? 11 + 2 * dice(1) : -11 - 2 * dice(1),
          y: -0.2,
          turn: (i ? RIGHT : 0) + (dice(2) - 0.5) * 1.1,
          size: 0.8 + 0.3 * dice(3),
        };
      return (i ? inWoods(u) : toWater(u) > 7 && toBridge(u) > 7 && !inTea(u) && !clearing(u)) &&
        dice(5) < 0.6
        ? place
        : null;
    },
  });
}
// tree ferns and bananas beside the road, and palms around the hamlet
function bigLeaves(kit) {
  const dark = mossBark();
  const kinds = [
    // tree ferns stand above the bank
    {
      every: 13,
      where: (u, dice) => toWater(u) > 1 && !inTea(u) && dice(5) < 0.75 && [-8.3 - 1.6 * dice(1)],
      parts: rosette({
        high: 2.7,
        thick: 0.13,
        crop: CROP.frond,
        many: 15,
        long: 2.5,
        wide: 1.15,
        rise: [1.2, -0.1],
        droop: 0.42,
        bark: dark,
        seed: 2,
        stalk: [0.3, 0.22, 0.15],
      }),
    },
    // bananas like it wet: near the water and in the woods
    {
      every: 11,
      where: (u, dice) =>
        (toWater(u) > 4 && toWater(u) < 24 && [-8.4 - dice(1)]) ||
        (inWoods(u) && dice(5) < 0.6 && [8.6 + 2 * dice(1)]),
      parts: rosette({
        high: 2.1,
        thick: 0.14,
        crop: CROP.banana,
        many: 9,
        long: 2.3,
        wide: 0.72,
        rise: [1.35, 0.35],
        droop: 0.4,
        fold: 0.25,
        bark: dark,
        stalk: [0.5, 0.62, 0.22],
        colour: [1.25, 1.2, 0.6],
        seed: 4,
      }),
    },
    {
      every: 14,
      where: (u, dice) =>
        u > PLAN.hamlet[0] - 20 && u < PLAN.hamlet[1] + 40
          ? [20 + 22 * dice(1)]
          : u > 20 && u < 130 && dice(5) < 0.6 && [11 + 12 * dice(1)],
      parts: rosette({
        high: 9.5,
        thick: 0.13,
        lean: 0.9,
        crop: CROP.palm,
        many: 19,
        long: 3.3,
        wide: 2.1,
        rise: [1.25, -0.5],
        bark: dark,
        stalk: [0.62, 0.58, 0.48],
        colour: [1.6, 1.6, 1.1],
        seed: 6,
      }),
    },
  ];
  kinds.forEach(({ every, where, parts }, n) =>
    kit.scatter({
      every,
      far: 280,
      seed: 43 + n,
      shadow: !kit.phone,
      parts,
      where: (k, dice) => {
        const x = dice(0) * every,
          spot = where(once(k * every + x), dice);
        return spot ? { x, z: spot[0], y: -0.1, turn: dice(2) * 6, size: 0.75 + 0.45 * dice(3) } : null;
      },
    }),
  );
}

// a whole forest that climbs up the slope: rows of crowns, one behind the other
function forestRows(kit) {
  const kinds = kit.phone ? 1 : 2,
    apart = 12 * kinds;
  for (let n = 0; n < kinds; n++)
    kit.scatter({
      every: apart,
      far: 330,
      seed: 53 + n,
      shadow: false,
      tinted: true,
      parts: forestRow(n + 1),
      where: (k, dice) => {
        const x = n * 12 + dice(0) * 5,
          u = once(k * apart + x);
        return toWater(u) < 12 || toBridge(u) < 9 || inTea(u)
          ? null
          : {
              x,
              z: -ROW.from - 3 * dice(1),
              y: 0,
              turn: (dice(2) - 0.4) * 0.5,
              size: [1, 0.9 + 0.2 * dice(3), 1],
              tint: wild(dice),
            };
      },
    });
}

// ------------------------------------------------------------------ tea
// a piece of hedge: four round bushes that have grown together
const HEDGE = { long: 5.8, bush: 1.45 };
function hedge(across, along) {
  const pos = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= along; i++)
    for (let j = 0; j <= across; j++) {
      const x = (i / along - 0.5) * HEDGE.long,
        b = (j / across) * Math.PI,
        k = 0.72 + 0.28 * Math.sqrt(Math.abs(Math.sin((x / HEDGE.bush) * Math.PI))); // thin between two bushes
      pos.push(x, 0.85 * k * Math.sin(b) ** 0.75 - 0.15, -Math.cos(b) * 0.68 * k);
      uv.push(x / 1.5, (j / across) * 1.3);
    }
  for (let i = 0; i < along; i++)
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j,
        b = a + across + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return coloured(g, p => {
    const k = lerp(0.12, 1.15, smooth(-0.05, 0.68, p.y));
    return [k * 1.05, k, k * 0.6];
  });
}
// rows that follow the slope, on both sides of the road
function tea(kit) {
  const { phone } = kit,
    ROWS = 9;
  kit.scatter({
    every: HEDGE.long,
    per: ROWS * 2,
    far: phone ? 120 : 150,
    seed: 70,
    tinted: true,
    shadow: !phone,
    parts: [
      [
        hedge(phone ? 4 : 7, phone ? 8 : 16),
        new THREE.MeshStandardMaterial({ map: CARPET, vertexColors: true, roughness: 0.6 }),
      ],
    ],
    where: (k, dice, i) => {
      const x = HEDGE.long / 2,
        side = i < ROWS ? 1 : -1,
        at = k * HEDGE.long + x,
        a = rowAt(at, 6 + (i % ROWS)),
        z = side * a;
      if (!teaHere(once(at), a, side) || dice(1) < 0.04) return null;
      const e = 1.5,
        tip = Math.atan2(kit.height(at + e, z) - kit.height(at - e, z), 2 * e),
        turn = -side * Math.atan2(rowAt(at + e, 0) - rowAt(at - e, 0), 2 * e),
        hue = dice(2);
      return {
        x,
        z,
        y: 0,
        tip,
        turn,
        size: [1.02, 0.85 + 0.3 * dice(3), 1],
        tint: [lerp(0.85, 1.2, hue), lerp(0.95, 1.08, hue), 0.9],
      };
    },
  });
}

// The land in front of a tunnel is higher than elsewhere (toTunnel in hills_land.js), but plants and houses are given their
// places before the next tunnel is known. So once it comes into sight, everything is put in its place again
function followTunnel(kit) {
  let known = null;
  kit.each(x => {
    const at = Math.round(AIR.uCave.value.x + AIR.uOrigin.value);
    if (at === known || at - x > 450) return;
    known = at;
    for (const set of kit.sets) set.key = null;
  });
}

export const hills = {
  id: 'hills',
  name: 'The green mountains',
  sky: {
    sun: [-0.42, 0.62, 0.66],
    cover: 0.6,
    grey: 0.18,
    wisps: 0.3,
    ground: [0.1, 0.14, 0.05],
    road: [0.05, 0.05, 0.05],
    expose: 0.42,
    power: 0.95,
    fill: 1,
  },
  fog: [0.00034, 0, 0.0009, 45],
  dust: [0.1, 0.14, 0.04, 0.6],
  air: { kind: 'rain', many: 0.25 },
  land: {
    rain: 0.7,
    blown: [0.15, 0.062, 0.032, 0.8],
    shoulder: [4.7, 5.6],
    ragged: 0.45,
    ...LAND,
    height,
    heightGLSL,
    uniforms: Object.fromEntries(Object.keys(PHOTOS).map(name => [name, { value: null }])),
  },
  async build(kit) {
    const rest = () => kit.rest();
    await paintLeaves(kit.phone ? 256 : 512, rest);
    if (!kit.phone) {
      const u = this.land.uniforms;
      for (const [name, file] of Object.entries(PHOTOS))
        u[name].value = typeof file === 'string' ? photo(file) : CARPET;
    }
    for (const part of [
      ridges,
      waterfalls,
      bridge,
      train,
      hamlet,
      wallStones,
      banks,
      undergrowth,
      trees,
      bigLeaves,
      forestRows,
      verge,
      tea,
      valleyMist,
      followTunnel,
    ]) {
      await part(kit);
      await rest();
    }
  },
};
