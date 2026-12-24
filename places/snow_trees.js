/*
  snow_trees.js: what the winter has left standing. Snowy conifers in groups on the slopes, single bare trees,
  boulders with caps of snow, and the orange poles that show the ploughs where the road is.

  A conifer near the road is made of many branches. The ones further away are pictures of these.
*/
import * as THREE from '../three.module.min.js';
import { onPhone, photo, shared } from '../kit.js';
import { cards, conifer, leafy, tuft } from '../plants.js';
import { V, canvas, rod } from '../shapes.js';
import { TAU, hash, lerp } from '../sums.js';
import { LEVEL, WALLS, wrap } from './snow_land.js';
import { freshSnow } from './snow_rock.js';

const NEAR = kit => (kit.phone ? 62 : 90); // up to here conifers have branches

// is this spot inside one of the stretches of a list, or within a few metres of it?
const within = (list, q, rim = 0) => list.some(([from, to]) => q > from - rim && q < to + rim);

/*
  Where the conifers stand. They grow in groups with gaps between them, on the right only below the edge of the road, on
  the left a little up the slope. Both the near and the far ones ask here, so that they stand in the same spots
*/
const EVERY = 22;
function grove(k, dice, i) {
  const right = hash(k * 3.7 + 11) < 0.62,
    x = dice(0) * EVERY,
    q = wrap(k * EVERY + x),
    far = dice(2) ** 1.4;
  if (hash(k * 5.1 + 3) > 0.74 || (i > 2 && dice(1) > 0.6)) return null;
  const z = right
    ? lerp(within(LEVEL.right, q, 6) ? 34 : 15, 120, far)
    : -lerp(within(LEVEL.left, q, 6) ? 30 : 15, 95, far);
  if (!right && q > 330 && q < 500) return null; // here stands the monastery
  if (right && Math.hypot((q - 380) / 1.6, z - 285) < 175) return null; // and here lies the lake
  return { x, z, y: -0.25, turn: dice(5) * TAU, size: 0.62 + 0.75 * dice(4) };
}

export const KINDS = [
  { high: 9.5, wide: 3.1, rings: 17, droop: 0.46, seed: 1 },
  { high: 7, wide: 2.9, rings: 14, droop: 0.52, seed: 2 },
  { high: 11, wide: 2.9, rings: 19, droop: 0.5, seed: 3 },
];
// Where the picture of this kind is in snow_conifers.webp. All around it is an empty rim, so that from far away nothing
// of its neighbour or of its own foot shows at the top
const cropOf = n => [n / 3 + 0.01, 0.06, (n + 1) / 3 - 0.01, 0.95];

/*
  A snowy conifer: branches out of photographs, and behind them a dark core of ragged skirts, so that one never looks
  right through the crown. The core is lighter towards its rims, where the snow lies
*/
const gloom = () =>
  shared('gloom', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
export function snowyConifer({ high, wide, rings, seed, ...look }, sides) {
  const tiers = Math.round(rings / 1.7),
    pos = [],
    colour = [];
  const point = (tier, i, rim) => {
    const t = tier / tiers,
      a = ((i % sides) / sides) * TAU + tier * 0.7,
      r = rim ? wide * lerp(0.4, 0.1, t) * (0.75 + 0.5 * hash(seed * 7 + tier * 31 + (i % sides))) : 0.02,
      y = high * (rim ? lerp(0.05, 0.86, t) : lerp(0.32, 0.98, t)),
      tone = rim ? 0.09 + 0.12 * hash(i + tier * 9) : 0.02;
    pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    colour.push(tone * 0.86, tone * 0.98, tone * 1.12);
  };
  for (let tier = 0; tier < tiers; tier++)
    for (let i = 0; i < sides; i++) {
      point(tier, i, false);
      point(tier, i + 1, true);
      point(tier, i, true);
    }
  const core = new THREE.BufferGeometry();
  core.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  core.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  core.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  core.computeVertexNormals();
  const grow = more =>
      conifer({ leaf: 'fir_branch_snow', bare: 0.05, high, wide, rings, seed, ...look, ...more }),
    [wood, [branches, needles]] = grow({}),
    done = [wood, [branches, needles], [core, gloom()]];
  if (onPhone()) return done;
  const [, [inner]] = grow({ wide: wide * 0.78, rings: rings - 3, bare: 0.09, seed: seed + 9 }); // fills the gaps
  done[1][0] = THREE.mergeGeometries([branches, inner]);
  return done;
}

async function conifers(kit) {
  const shown = kit.phone ? KINDS.slice(0, 2) : KINDS;
  for (const [n, kind] of shown.entries()) {
    const where = (k, dice, i) => (Math.floor(dice(9) * shown.length) === n ? grove(k, dice, i) : null),
      same = { every: EVERY, per: 6, seed: 30, where };
    kit.scatter({
      ...same,
      near: -14,
      far: NEAR(kit),
      parts: snowyConifer(
        { wind: 0.03, tint: 0xdfe6ee, ...kind, rings: kind.rings - (kit.phone ? 7 : 0) },
        kit.phone ? 7 : 14,
      ),
    });
    await kit.rest();
    // The same trees from afar: a picture of each, twice, crosswise
    const flat = [0, 1].map(j => ({
      at: V(0, 0, 0),
      dir: V(0, 1, 0),
      face: V(Math.cos(j * 1.57 + 0.6), 0, Math.sin(j * 1.57 + 0.6)),
      length: kind.high * 1.03,
      width: kind.wide * 2.35,
      crop: cropOf(n),
      round: V(0, kind.high * 0.2, 0),
      steps: 1,
      loose: 0,
    }));
    kit.scatter({
      ...same,
      near: NEAR(kit) + 0.1,
      far: kit.phone ? 300 : 420,
      shadow: false,
      parts: [[cards(flat), leafy('snow_conifers', { wind: 0, through: 0.1, tint: 0xe4ecf6 })]],
    });
    await kit.rest();
  }
}

// woods on the floor of the valley and at the foot of the mountains: a dozen pictures of trees at a time
function woods(kit) {
  const list = [];
  for (let i = 0; i < 14; i++) {
    const n = i % 3,
      high = 9 + 7 * hash(i + 5),
      at = V((hash(i) - 0.5) * 64, -0.5, (hash(i + 90) - 0.5) * 46);
    list.push({
      at,
      dir: V(0, 1, 0),
      face: V(-0.8, 0, -0.6),
      length: high,
      width: high * 0.68,
      crop: cropOf(n),
      round: at.clone().setY(2),
      steps: 1,
      loose: 0,
    });
  }
  kit.scatter({
    every: 46,
    per: 3,
    near: 20,
    far: kit.phone ? 420 : 640,
    seed: 36,
    shadow: false,
    parts: [[cards(list), leafy('snow_conifers', { wind: 0, through: 0.1, tint: 0xd5e2f2 })]],
    where: (k, dice) => {
      const x = dice(0) * 46,
        z = 150 + 330 * dice(1);
      if (dice(2) > 0.62 || Math.hypot((wrap(k * 46 + x) - 380) / 1.9, z - 285) < 150) return null;
      return { x, z, size: 0.8 + 0.5 * dice(3), turn: (dice(4) - 0.5) * 0.7 };
    },
  });
}

function bareTrees(kit) {
  kit.scatter({
    every: 74,
    far: 260,
    seed: 33,
    parts: tuft({
      leaf: 'tree_bare',
      many: 2,
      long: 6.4,
      wide: 6.2,
      crossed: true,
      wind: 0.01,
      tint: 0xd8d2cc,
    }),
    where: (k, dice) => {
      const x = dice(0) * 74,
        left = dice(1) < 0.5,
        q = wrap(k * 74 + x);
      return within(LEVEL[left ? 'left' : 'right'], q, 5)
        ? null
        : { x, z: left ? -11 - 8 * dice(2) : 9 + 8 * dice(2), turn: dice(3) * 6, size: 0.7 + 0.4 * dice(4) };
    },
  });
}

// a lump: a ball pushed in and out by a few waves
function lump(detail, seed, flat) {
  const g = new THREE.SphereGeometry(1, detail, Math.ceil(detail * 0.6)),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      k =
        0.8 +
        0.16 * Math.sin(x * 3.1 + y * 2.3 + seed) +
        0.13 * Math.sin(z * 4.3 - x * 2.9 + seed * 2) +
        0.05 * Math.sin(y * 9 + z * 8);
    p.setXYZ(i, x * k, y * k * flat, z * k);
  }
  g.computeVertexNormals();
  return g;
}

function boulders(kit) {
  const rock = new THREE.MeshStandardMaterial({
      map: photo('rock_grey_color.webp', { repeat: [2, 1.4] }),
      color: 0xb9b2ae,
      roughness: 0.95,
    }),
    cap = freshSnow();
  if (!kit.phone) rock.normalMap = photo('rock_grey_normal.webp', { data: true, repeat: [2, 1.4] });
  const detail = kit.phone ? 7 : 26;
  kit.scatter({
    every: 17,
    per: 2,
    far: kit.phone ? 130 : 200,
    seed: 34,
    parts: [
      [lump(detail, 1, 0.7), rock],
      [lump(detail, 1, 0.42).scale(0.98, 1, 0.98).translate(0.02, 0.33, 0), cap],
    ],
    where: (k, dice) => {
      const left = dice(1) < 0.5,
        x = dice(0) * 17,
        q = wrap(k * 17 + x),
        s = 0.35 + 1.3 * dice(3) ** 2.5,
        z = (left ? -1 : 1) * (6.4 + s + 16 * dice(2) ** 2);
      if (dice(6) > 0.7 || within(WALLS[left ? 'left' : 'right'], q, 4)) return null;
      return { x, z, y: s * 0.12, turn: dice(4) * 6, size: [s * 1.2, s * (0.8 + 0.4 * dice(5)), s] };
    },
  });
}

// orange and black, thin and high enough to look out of any snow
function markers(kit) {
  const stripes = canvas(8, 128, (g, w, h) => {
    g.fillStyle = '#e8590c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#17181a';
    for (let i = 0; i < 3; i++) g.fillRect(0, h * (0.14 + i * 0.3), w, h * 0.12);
  });
  const post = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6 });
  post.userData.thin = true;
  kit.scatter({
    every: 24,
    per: 2,
    far: kit.phone ? 150 : 260,
    seed: 35,
    shadow: !kit.phone,
    parts: [
      [rod([0, -0.4, 0], [0, 2.7, 0], 0.035, 0.03, kit.phone ? 4 : 8), post],
      [
        new THREE.SphereGeometry(0.07, kit.sides(10), kit.sides(6)).scale(1, 0.8, 1).translate(0, 2.72, 0),
        new THREE.MeshStandardMaterial({ color: 0xeef3fa, roughness: 0.9 }),
      ],
    ],
    where: (k, dice, i) => ({
      z: i ? 5.35 : -5.35,
      turn: dice(1) * 6,
      lean: (dice(2) - 0.5) * 0.09,
      tip: (dice(3) - 0.5) * 0.09,
    }),
  });
}

export async function trees(kit) {
  for (const part of [conifers, woods, bareTrees, boulders, markers]) {
    await part(kit);
    await kit.rest();
  }
}
