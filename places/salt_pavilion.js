/*
  salt_pavilion.js: the landmark of the salt desert. On a small island in the shallow water stands an old pavilion of
  golden sandstone, built in memory of a king: a big dome on eight pillars, four small ones at the corners of its
  terrace, and steps down to the water. Such pavilions are called chhatri, umbrella.
*/
import * as THREE from '../three.module.min.js';
import { lathe, rod } from '../shapes.js';
import { bumps, solid, join } from '../parts.js';
import { sway, surface } from '../kit.js';
import { TAU, smooth } from '../sums.js';
import { dress, glue, slab, spots } from './coast_tools.js';

const PLACE = { x: 325, z: -40, turn: 0.35 },
  STONE = 0xe8c4a6,
  PALE = 0xfff0e0;

/*
  One umbrella. around: how many pillars, wide: from the middle to a pillar, high: of the pillars,
  floor: where they stand. The dome is as high as it is wide
*/
function umbrella(add, { x = 0, z = 0, floor, around, wide, high, n }) {
  const place = g => g.translate(x, floor, z),
    thick = wide * 0.075 + 0.05,
    top = floor + high;
  for (let i = 0; i < around; i++) {
    const a = ((i + 0.5) / around) * TAU,
      [px, pz] = [Math.cos(a) * wide, Math.sin(a) * wide];
    add(
      place(
        lathe(
          [
            [thick * 1.6, 0],
            [thick * 1.6, 0.25],
            [thick, 0.4],
            [thick * 0.85, high - 0.5],
            [thick * 1.7, high - 0.1],
            [thick * 1.7, high],
          ],
          Math.max(4, n / 4),
        ).translate(px, 0, pz),
      ),
      STONE,
    );
    // a pointed arch from this pillar to the next one, made of two slabs that lean against each other
    const b = a + TAU / around,
      [qx, qz] = [Math.cos(b) * wide, Math.sin(b) * wide],
      [mx, mz] = [(px + qx) / 2, (pz + qz) / 2],
      low = high - wide * 0.42;
    for (const [ex, ez] of [
      [px, pz],
      [qx, qz],
    ]) {
      const wall = slab([ex, low, ez], [mx, high - 0.12, mz], [mx, high + 0.02, mz], [ex, high + 0.02, ez]);
      add(place(wall), PALE);
      add(
        place(slab([mx, high - 0.12, mz], [ex, low, ez], [ex, high + 0.02, ez], [mx, high + 0.02, mz])),
        PALE,
      );
    }
  }
  const shade = p =>
    0.72 + 0.28 * smooth(top - 0.1, top + 0.4, p.y) + 0.12 * bumps(p.x * 1.3, p.z * 1.3 + p.y);
  // the roof: broad eaves that throw a shadow on the pillars, a drum, and the dome with its lotus and its spike
  add(
    place(
      lathe(
        [
          [0, high],
          [wide * 1.38, high - 0.12],
          [wide * 1.4, high],
          [wide * 1.02, high + 0.3],
          [wide * 1.0, high + 0.62],
        ],
        n,
      ),
    ),
    STONE,
    shade,
  );
  const h = high + 0.62;
  add(
    place(
      lathe(
        [
          [wide * 1.05, h - 0.02],
          [wide * 1.05, h + 0.12],
          [wide * 0.96, h + 0.14],
          [wide * 1.0, h + wide * 0.32],
          [wide * 0.86, h + wide * 0.66],
          [wide * 0.54, h + wide * 0.92],
          [wide * 0.2, h + wide * 1.04],
          [wide * 0.24, h + wide * 1.1],
          [0, h + wide * 1.16],
        ],
        n,
      ),
    ),
    PALE,
    shade,
  );
  return top + 0.62 + wide * 1.14;
}

export async function pavilion(kit) {
  const stones = [],
    gold = [],
    n = kit.phone ? 12 : 40,
    // dirt and salt at the foot, and streaks that the rain has washed down
    old = p => 0.62 + 0.38 * smooth(-0.6, 1.2, p.y) + 0.22 * (bumps(p.x * 0.9 + p.z, p.y * 0.8) - 0.5);
  const add = (shape, colour, shade = old) => stones.push(dress(shape, colour, { size: 2.6, shade }));
  const block = (x0, x1, y0, y1, z0, z1, colour = STONE) =>
    add(
      new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, 1, kit.phone ? 1 : 4).translate(
        (x0 + x1) / 2,
        (y0 + y1) / 2,
        (z0 + z1) / 2,
      ),
      colour,
    );

  block(-7.4, 7.4, -0.8, 0.7, -7.4, 7.4); // the terrace, in two steps
  block(-6.6, 6.6, 0.7, 1.9, -6.6, 6.6);
  block(-6.8, 6.8, 1.9, 2.05, -6.8, 6.8, PALE);
  for (let i = 0; i < 7; i++) block(-2.2, 2.2, -0.8, 2.0 - i * 0.36, 6.6 + i * 0.42, 7.02 + i * 0.42, PALE); // towards the road
  add(
    lathe(
      [
        [4.1, 2.0],
        [4.1, 2.7],
        [3.8, 2.8],
        [0, 2.8],
      ],
      kit.phone ? 8 : 16,
    ),
    STONE,
  );
  const spikes = [[0, 0, umbrella(add, { floor: 2.8, around: 8, wide: 3.1, high: 4.2, n }), 1.5]];
  for (const x of [-5.5, 5.5]) {
    await kit.rest();
    for (const z of [-5.5, 5.5])
      spikes.push([
        x,
        z,
        umbrella(add, { x, z, floor: 2.05, around: 4, wide: 0.95, high: 2.2, n: n / 2 }),
        0.7,
      ]);
  }
  await kit.rest();
  for (const [x, z, y, long] of spikes)
    gold.push([
      lathe(
        [
          [0.1, 0],
          [0.2, 0.2],
          [0.08, 0.36],
          [0.13, 0.5],
          [0.03, 0.62],
          [0, 1],
        ],
        kit.phone ? 5 : 12,
      )
        .scale(long, long, long)
        .translate(x, y - 0.1, z),
      { colour: 0xffc04a, rough: 0.25, metal: 0.9 },
    ]);
  gold.push([rod([-6.9, 1.9, 6.9], [-6.9, 8.4, 6.9], 0.06, 0.04, 5), { colour: 0x6b4a30, rough: 0.8 }]);

  const stone = surface('sandstone_blocks', { relief: 1.2 });
  stone.vertexColors = true;
  if (!kit.phone) stone.side = THREE.DoubleSide; // one sees into the domes from below. Phones would draw everything twice
  kit.scatter({
    ...spots([PLACE]),
    far: 420,
    near: -30,
    shadow: !kit.phone, // it would fall into the water, where nobody on a phone can see it
    parts: [
      [glue(stones), stone],
      [join(gold), solid],
      [
        flag(kit),
        sway(
          new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
          0.35,
          true,
        ),
      ],
    ],
  });
}

// a long red pennant on a pole at the corner of the terrace
function flag(kit) {
  const long = 3.4,
    g = new THREE.PlaneGeometry(long, 1.1, kit.phone ? 5 : 16, 2).translate(-long / 2, 7.7, 0),
    { position } = g.attributes,
    colours = [],
    loose = [];
  for (let i = 0; i < position.count; i++) {
    const t = -position.getX(i) / long;
    position.setY(i, 7.7 + (position.getY(i) - 7.7) * (1 - 0.85 * t) - 0.5 * t * t);
    position.setZ(i, 0.22 * Math.sin(t * 7) * t);
    colours.push(
      ...(Math.abs(position.getY(i) - 7.7 + 0.5 * t * t) < 0.05 ? [1, 0.62, 0.08] : [0.8, 0.05, 0.06]),
    );
    loose.push(t);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  g.setAttribute('aLoose', new THREE.Float32BufferAttribute(loose, 1));
  g.computeVertexNormals();
  return g.translate(-6.9, 0.1, 6.9);
}
