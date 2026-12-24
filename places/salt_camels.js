/*
  salt_camels.js: a caravan in the salt desert. Seven camels in one long line, with cloths in strong colours on their
  humps and a man in a red turban in front of them, walk along the edge of the water in the same direction as the rider.

  A camel is drawn in four pieces: body with neck and head, saddle cloth, upper legs, lower legs. All bodies are one
  draw call, all cloths another one, and so on, so the whole line costs hardly anything.

  Camels amble: the two legs on one side go forward together, then the two on the other side. That is why they rock.
*/
import * as THREE from '../three.module.min.js';
import { V, lathe, loft, rod } from '../shapes.js';
import { join, pipe, solid } from '../parts.js';
import { TAU, hash, lerp, smooth } from '../sums.js';
import { crowd } from './crowd.js';

const MOST = 7, // camels; a phone shows five of them
  START = 205, // metres ahead of the rider when he comes into the desert
  SIDE = -30, // and so far to the left: behind the houses, at the edge of the water
  APART = 5.4, // from one camel to the next
  SPEED = 1.25, // metres per second
  STRIDE = 2.3, // metres that one leg covers in one round
  HIP = 1.5, // how high the legs are fixed,
  KNEE = 0.72; // and how long the upper half is
const COAT = { colour: 0xb98a58, rough: 0.9, shade: p => lerp(0.72, 1.1, smooth(1.1, 2.3, p.y)) },
  DARK = { colour: 0x5e4129, rough: 0.9 };
const CLOTHS = [
  [0.95, 0.1, 0.16],
  [1.0, 0.5, 0.04],
  [0.05, 0.36, 0.62],
  [0.85, 0.07, 0.42],
  [0.98, 0.72, 0.06],
  [0.03, 0.46, 0.34],
  [0.7, 0.09, 0.1],
];

function body(sides, tail) {
  // rings along the back: [x, y, z, half as high, half as wide]
  const trunk = loft(
    [
      [-0.92, 1.72, 0, 0.1, 0.09],
      [-0.72, 1.72, 0, 0.32, 0.24],
      [-0.35, 1.72, 0, 0.47, 0.35],
      [0.1, 1.7, 0, 0.52, 0.37],
      [0.55, 1.73, 0, 0.4, 0.3],
      [0.85, 1.7, 0, 0.24, 0.18],
    ],
    sides(9),
  );
  const hump = lathe(
    [
      [0.5, -0.1],
      [0.42, 0.24],
      [0.2, 0.56],
      [0, 0.66],
    ],
    sides(9),
  ).translate(-0.08, 2.05, 0);
  const neck = pipe(
    [
      [0.7, 1.72, 0],
      [1.05, 1.5, 0],
      [1.32, 1.72, 0],
      [1.42, 2.15, 0],
      [1.5, 2.5, 0],
    ],
    [0.27, 0.21, 0.16, 0.13, 0.11],
    sides(9),
  );
  const head = loft(
    [
      [1.36, 2.56, 0, 0.08, 0.07],
      [1.52, 2.6, 0, 0.12, 0.1],
      [1.74, 2.54, 0, 0.085, 0.075],
      [1.92, 2.48, 0, 0.06, 0.055],
    ],
    sides(9),
  );
  return join([
    [trunk, COAT],
    [hump, COAT],
    [neck, COAT],
    [head, COAT],
    ...(tail ? [[rod([-0.92, 1.75, 0], [-1.04, 1.1, 0], 0.03, 0.045, 3), DARK]] : []),
  ]);
}

// the cloth lies over the hump and hangs down on both sides. White, so that each camel can give it a colour of its own
function cloth(fine) {
  const g = new THREE.PlaneGeometry(1.0, 2.3, fine ? 8 : 1, fine ? 14 : 6),
    { position } = g.attributes,
    white = {
      colour: 0xffffff,
      rough: 0.8,
      shade: p => (p.y < 1.78 ? 0.45 : 1) * (0.85 + 0.15 * Math.cos(p.x * 14)),
    };
  for (let i = 0; i < position.count; i++) {
    const along = position.getX(i),
      across = position.getY(i), // 0 on the top of the hump, 1.15 at the hem
      over = Math.min(1, Math.abs(across) / 0.5),
      hump = 1 - (along / 0.75) ** 2 * 0.45;
    position.setXYZ(
      i,
      along - 0.08,
      Math.abs(across) < 0.5
        ? 2.24 + 0.4 * hump * Math.sqrt(1 - over * over * 0.96)
        : 2.29 - (Math.abs(across) - 0.5) * 1.05,
      Math.sign(across) * (0.42 * Math.sqrt(over) + 0.03),
    );
  }
  g.computeVertexNormals();
  return join([[g, white]]);
}

function man(sides, detail) {
  const cotton = { colour: 0xf2ece0, rough: 0.9 };
  const legs = [0.09, -0.09].map(z => [rod([0, -0.1, z], [0, 0.5, z], 0.05, 0.06, 4), DARK]);
  return join([
    ...(detail ? legs : []), // his long shirt hides them on a phone
    [
      lathe(
        [
          [0.3, 0.32],
          [0.24, 0.8],
          [0.2, 1.25],
          [0.17, 1.42],
          [0, 1.48],
        ],
        sides(9),
      ),
      cotton,
    ],
    [new THREE.IcosahedronGeometry(0.12, detail).translate(0.02, 1.6, 0), DARK],
    [
      new THREE.IcosahedronGeometry(0.17, detail).scale(1.1, 0.7, 1.1).translate(0, 1.74, 0),
      { colour: 0xc4201e, rough: 0.8 },
    ],
    [rod([0.32, 0, 0.24], [0.36, 1.75, 0.24], 0.02, 0.018, 3), DARK],
  ]);
}

// how the pieces of one camel hang together: worked out anew for every picture, with the same few matrices
const WHOLE = new THREE.Matrix4(),
  LEG = new THREE.Matrix4(),
  PART = new THREE.Matrix4(),
  TURN = new THREE.Matrix4(),
  SIZE = V(1, 1, 1);

export function camels(kit) {
  const { sides } = kit,
    many = kit.phone ? 5 : MOST,
    two = solid.clone(); // a cloth is seen from both sides
  two.onBeforeCompile = solid.onBeforeCompile;
  two.customProgramCacheKey = solid.customProgramCacheKey;
  two.side = THREE.DoubleSide;
  const bodies = crowd(kit, [[body(sides, !kit.phone), solid]], many),
    cloths = crowd(kit, [[cloth(!kit.phone), two]], many, { tints: CLOTHS.slice(0, many) }),
    thighs = crowd(
      kit,
      [[join([[rod([0, 0.1, 0], [0, -KNEE, 0], 0.16, 0.075, kit.phone ? 3 : 7), COAT]]), solid]],
      many * 4,
    ),
    shins = crowd(
      kit,
      [[join([[rod([0, 0, 0], [0, KNEE - HIP - 0.12, 0], 0.07, 0.06, kit.phone ? 3 : 7), DARK]]), solid]],
      many * 4,
    ),
    leader = crowd(kit, [[man(sides, kit.phone ? 0 : 1), solid]], 1),
    line = [bodies, cloths, thighs, shins, leader];

  function legs(i, step) {
    for (let k = 0; k < 4; k++) {
      const front = k < 2 ? 1 : -1,
        side = k % 2 ? 1 : -1,
        phase = step + (side > 0 ? 0 : 0.5) + (front > 0 ? 0.06 : 0),
        swing = 0.36 * Math.cos(phase * TAU), // forward and back
        knee = -0.75 * Math.max(0, Math.sin(phase * TAU)) ** 2; // bends only while the foot is in the air
      LEG.copy(WHOLE)
        .multiply(PART.makeTranslation(front * 0.62, HIP, side * 0.2))
        .multiply(TURN.makeRotationZ(swing));
      thighs(i * 4 + k, LEG);
      LEG.multiply(PART.makeTranslation(0, -KNEE, 0)).multiply(TURN.makeRotationZ(knee));
      shins(i * 4 + k, LEG);
    }
  }

  let began = 0,
    before = Infinity;
  kit.each((x, time) => {
    if (x < before - 100) began = time; // the rider has just come into this place (again)
    before = x;
    const first = START + (time - began) * SPEED,
      near = x < first + 30;
    for (const put of line) put.show(near);
    if (!near) return;
    leader(0, WHOLE.makeTranslation(first + 3.4, kit.height(first + 3.4, SIDE), SIDE));
    for (let i = 0; i < many; i++) {
      const at = first - i * APART,
        z = SIDE + 0.7 * Math.sin(i * 1.9),
        step = (time * SPEED) / STRIDE + hash(i * 3.3),
        rock = Math.sin(step * TAU);
      WHOLE.makeTranslation(at, kit.height(at, z) + 0.03 * Math.cos(step * TAU * 2), z)
        .multiply(TURN.makeRotationX(0.035 * rock))
        .scale(SIZE.setScalar(0.95 + 0.14 * hash(i * 7.1)));
      bodies(i, WHOLE);
      cloths(i, WHOLE);
      legs(i, step);
    }
  });
}
