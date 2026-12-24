/*
  coast_garden.js: the green between the houses of the palm coast (see coast.js), and what people have left there.

    undergrowth   bushes, and clumps of grass along the edge of the road
    fences        bamboo sticks tied to two poles
    wells         a ring of stone with a roller and a bucket
    yards         a line with saris that move in the wind; under it a string bed, coconuts and clay pots
    cricket       three stumps, a bat and a ball on the beach
*/
import * as THREE from '../three.module.min.js';
import { V, lathe, rod } from '../shapes.js';
import { bumps, dice, join, pipe, solid } from '../parts.js';
import { cards, leafy, tuft } from '../plants.js';
import { sway } from '../kit.js';
import { hash, lerp, smooth } from '../sums.js';
import { coloured } from './coast_beach.js';
import { dress, glue, spots } from './coast_tools.js';

// a round bush: leaves that point outwards from its middle, dark below and inside
function bush(kit) {
  const r = dice(23),
    many = kit.phone ? 11 : 26;
  return cards(
    Array.from({ length: many }, (_, i) => {
      const a = i * 2.39996,
        up = lerp(1.3, 0.05, i / many),
        dir = V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up));
      return {
        at: V(dir.x * 0.25, 0.12 + dir.y * 0.25, dir.z * 0.25),
        dir,
        length: r(0.7, 1.05),
        width: r(0.75, 1.05),
        droop: 0.3,
        round: V(0, -0.1, 0),
        loose: 0.15,
        steps: kit.phone ? 1 : 2,
      };
    }),
  );
}
export function undergrowth(kit, bushes, clumps) {
  const leaves = leafy('leaves_heart_green', { wind: 0.05, through: 0.9, tint: 0xf0ffb0 });
  kit.scatter({
    ...spots(bushes),
    far: 180,
    seed: 101,
    shadow: !kit.phone,
    tinted: true,
    parts: [[bush(kit), leaves]],
  });
  if (kit.phone) return;
  const grass = tuft({
    leaf: 'grass_clump_green',
    crossed: true,
    many: 4,
    long: 0.62,
    wide: 0.95,
    seed: 4,
    wind: 0.05,
    through: 1.1,
    tint: 0xfff2b0,
  });
  kit.scatter({ ...spots(clumps), far: 120, seed: 102, tinted: true, parts: grass });
}

// ------------------------------------------------------------------ fences
const FENCE = 4; // metres, one piece
export function fences(kit, places) {
  const r = dice(31),
    list = [],
    sides = kit.phone ? 3 : 7,
    many = kit.phone ? 11 : 17;
  const bamboo = (a, b, thick, k = 1) =>
    list.push(
      dress(rod(a, b, thick, thick * 0.85, sides), 0xd8b884, {
        size: 1,
        shade: p => 1.5 * k * (0.8 + 0.3 * smooth(0, 0.5, p.y)) * (0.75 + 0.45 * bumps(p.x * 3, p.y * 2)),
      }),
    );
  for (let i = 0; i < many; i++) {
    const x = ((i + 0.5) / many - 0.5) * FENCE,
      post = i % 5 === 2;
    bamboo(
      [x, -0.25, 0],
      [x + r(-0.05, 0.05), r(0.88, 1.12) + (post ? 0.12 : 0), r(-0.03, 0.03)],
      post ? 0.05 : 0.027,
      r(0.75, 1.15),
    );
  }
  for (const y of [0.3, 0.8]) bamboo([-FENCE / 2, y, -0.045], [FENCE / 2, y + 0.03, -0.045], 0.03);
  kit.scatter({
    ...spots(places),
    far: 170,
    near: -12,
    seed: 103,
    shadow: !kit.phone,
    tinted: true,
    parts: [[glue(list), coloured('wood_planks', { relief: 0.6 })]],
  });
}

// ------------------------------------------------------------------ laundry
// a sari over the line: it hangs down in folds, and its lower hem is free to move
function cloth(x, wide, long, colour, border, [across, down]) {
  const g = new THREE.PlaneGeometry(wide, long, across, down).translate(x, 1.95 - long / 2, 0),
    { position } = g.attributes,
    colours = [],
    loose = [],
    c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const px = position.getX(i),
      t = (1.95 - position.getY(i)) / long, // 0 at the line, 1 at the hem
      fold = Math.sin(px * 7.5 + x * 3) * (0.3 + 0.7 * t);
    position.setZ(i, 0.075 * fold);
    position.setY(i, position.getY(i) - 0.05 * Math.cos((px / 2.6) * 1.4) + 0.05);
    c.set(t > 0.86 ? border : colour).multiplyScalar(0.92 + 0.3 * fold);
    colours.push(c.r, c.g, c.b);
    loose.push(t * t * 1.6);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  g.setAttribute('aLoose', new THREE.Float32BufferAttribute(loose, 1));
  g.computeVertexNormals();
  return g;
}
function laundry(kit) {
  const fine = kit.phone ? [6, 4] : [22, 8],
    list = [
      cloth(-1.75, 1.5, 1.45, 0xe0307a, 0xf4c23c, fine),
      cloth(-0.25, 1.1, 1.0, 0xf7efe0, 0xf7efe0, fine),
      cloth(1.0, 1.15, 1.5, 0xf08a1e, 0xb02a50, fine),
      cloth(2.15, 0.8, 0.8, 0x1f9a9c, 0xf2e6cf, fine),
    ];
  for (const x of [-2.75, 2.75]) {
    const stick = dress(rod([x, -0.3, 0], [x * 1.03, 2.15, 0], 0.045, 0.035, kit.phone ? 4 : 8), 0xa88a5c, {
      keep: true,
    });
    stick.setAttribute(
      'aLoose',
      new THREE.Float32BufferAttribute(new Float32Array(stick.attributes.position.count), 1),
    );
    list.push(stick);
  }
  const material = sway(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    0.12,
    true,
  );
  return [glue(list.map(g => (g.index ? g.toNonIndexed() : g))), material];
}

// ------------------------------------------------------------------ the yards
const CLAY = { colour: 0xb5623c, rough: 0.85 },
  WOOD = { colour: 0x8a6442, rough: 0.8 },
  ROPE = { colour: 0xe2cfa4, rough: 0.9 };
const pot = (x, z, size, sides) =>
  lathe(
    [
      [0, 0],
      [0.17, 0.02],
      [0.29, 0.2],
      [0.26, 0.38],
      [0.13, 0.48],
      [0.18, 0.56],
      [0.12, 0.55],
      [0, 0.44],
    ],
    sides,
  )
    .scale(size, size, size)
    .translate(x, 0, z);

// a ring of whitewashed stone, with a roller and a bucket on a rope above it
function well(kit) {
  const n = kit.sides(20),
    white = { colour: 0xe6dfd0, rough: 0.9 },
    list = [
      [
        lathe(
          [
            [1.05, -0.3],
            [1.0, 0.78],
            [0.78, 0.78],
            [0.76, 0.1],
            [0, 0.1],
          ],
          n,
        ),
        white,
      ],
      [
        lathe(
          [
            [1.5, -0.2],
            [1.45, 0.08],
            [1.0, 0.1],
          ],
          n,
        ),
        { colour: 0xa89a84, rough: 0.9 },
      ],
      [rod([-0.95, 1.85, 0], [0.95, 1.85, 0], 0.07, 0.07, 6), WOOD],
      [
        lathe(
          [
            [0.13, 0],
            [0.18, 0.3],
            [0.17, 0.3],
            [0.1, 0.03],
          ],
          n,
        ).translate(0.05, 0.95, 0),
        { colour: 0x7d8a90, rough: 0.4, metal: 0.7 },
      ],
      [rod([0.05, 1.22, 0], [0.05, 1.85, 0.05], 0.015, 0.015, 3), ROPE],
      [pot(1.5, -0.7, 0.95, n), CLAY],
      [pot(1.95, -0.25, 0.75, n), { colour: 0xc98a3a, rough: 0.35, metal: 0.8 }],
    ];
  for (const x of [-0.92, 0.92]) list.push([rod([x, 0.5, 0], [x, 2.0, 0], 0.075, 0.06, 6), WOOD]);
  return join(list);
}
// a bed of ropes, coconuts in a heap, and pots
function bed(kit) {
  const list = [],
    n = kit.sides(16);
  for (const x of [-0.95, 0.95])
    for (const z of [-0.42, 0.42]) list.push([rod([x, -0.1, z], [x, 0.5, z], 0.05, 0.04, 5), WOOD]);
  for (const z of [-0.42, 0.42]) list.push([rod([-1.0, 0.42, z], [1.0, 0.42, z], 0.035, 0.035, 5), WOOD]);
  list.push([new THREE.BoxGeometry(1.9, 0.03, 0.84).translate(0, 0.43, 0), ROPE]);
  list.push([
    new THREE.BoxGeometry(0.75, 0.05, 0.86).translate(0.3, 0.455, 0),
    { colour: 0xc23a4a, rough: 0.9 },
  ]);
  list.push([
    new THREE.BoxGeometry(0.2, 0.052, 0.87).translate(0.3, 0.457, 0),
    { colour: 0xf0b93a, rough: 0.9 },
  ]);
  const many = kit.phone ? 9 : 26;
  for (let i = 0; i < many; i++) {
    const a = i * 2.39996,
      far = 0.62 * Math.sqrt(1 - i / many),
      nut = new THREE.IcosahedronGeometry(kit.phone ? 0.21 : 0.15, kit.phone ? 0 : 1).scale(1, 1.2, 1);
    list.push([
      nut.translate(2.2 + Math.cos(a) * far, 0.1 + 0.5 * (i / many), 0.3 + Math.sin(a) * far),
      { colour: hash(i) < 0.6 ? 0x8f9a3c : 0xa86f34, rough: 0.7 },
    ]);
  }
  list.push([pot(-1.6, 0.3, 1.05, n), CLAY], [pot(-1.75, -0.4, 0.7, n), CLAY]);
  return join(list);
}
export const wells = (kit, places) =>
  kit.scatter({ ...spots(places), far: 180, seed: 105, parts: [[well(kit), solid]] });
export const yards = (kit, places) =>
  kit.scatter({
    ...spots(places),
    far: 170,
    seed: 104,
    parts: [laundry(kit), [bed(kit).translate(0.4, 0, -1.5), solid]],
  });

// ------------------------------------------------------------------ cricket on the beach
export function cricket(kit, places) {
  const wood = { colour: 0xe8c88c, rough: 0.7 },
    list = [-0.12, 0, 0.12].map(z => [rod([0, -0.1, z], [0.02, 0.78, z], 0.022, 0.02, 5), wood]);
  list.push([new THREE.BoxGeometry(0.03, 0.03, 0.28).translate(0.02, 0.79, 0), wood]);
  // the bat leans against them, and the ball lies where it was dropped
  list.push([
    new THREE.BoxGeometry(0.05, 0.56, 0.11).rotateZ(0.32).translate(-0.22, 0.27, 0.08),
    { colour: 0xf2dcae, rough: 0.6 },
  ]);
  list.push([pipe([V(-0.13, 0.54, 0.08), V(-0.02, 0.85, 0.08)], 0.018, 5), { colour: 0x2456a0, rough: 0.8 }]);
  list.push([
    new THREE.IcosahedronGeometry(0.05, 1).translate(-1.4, 0.05, 0.5),
    { colour: 0xd82c1c, rough: 0.6 },
  ]);
  kit.scatter({ ...spots(places), far: 90, seed: 107, parts: [[join(list).scale(1.25, 1.25, 1.25), solid]] });
}
