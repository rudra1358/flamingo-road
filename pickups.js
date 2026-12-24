/*
  pickups.js: what lies on the road and can be picked up: the tools, the lunch box, the golden feather and the letters
  of the daily word. The shrimp are in shrimp.js.

  All of them float, turn and bob, about 0.8 m big, and each one has a soft glow behind it. The glows of all things on
  the road are drawn in one go: move() asks for one, and the shrimp, who come last, hand them all in.
*/
import * as THREE from './three.module.min.js';
import { Glows } from './glows.js';
import { shared } from './kit.js';
import { board } from './letters.js';
import { mesh, pipe, rounded } from './parts.js';
import { V, lathe, rod } from './shapes.js';
import { Shrimp as Curls } from './shrimp.js';
import {
  BRASS,
  ENAMEL,
  GOLD,
  STEEL,
  balloon,
  coil,
  cord,
  glue,
  hook,
  magnet,
  more,
  plate,
  put,
  rocket,
  shaded,
  sheet,
  toolMaterial,
} from './toolshapes.js';
import { COIN_WRITING } from './toolpicture.js';
import { lerp, smooth } from './sums.js';

let glows = null; // made together with the shrimp, before anything can lie on the road

const precious = () => shared('to pick up', () => toolMaterial(0.06)); // the material, for all of them
// one thing to draw out of a list of parts
function model(parts) {
  const group = new THREE.Group();
  group.add(mesh(glue(parts), precious()));
  return group;
}
const placed = (parts, size, x = 0, y = 0, z = 0) =>
  put(parts, new THREE.Matrix4().makeScale(size, size, size).setPosition(x, y, z));

// ------------------------------------------------------------------ the tools
const tilted = (parts, turn) => put(parts, new THREE.Matrix4().makeRotationZ(turn));

const bigRocket = () => {
  const parts = placed(rocket(0.3), 1.05, -0.2);
  parts.push({
    shape: pipe(
      rounded(
        [
          [-0.2, 0, 0],
          [-0.26, -0.02, -0.02],
          [-0.3, -0.09, -0.05],
          [-0.37, -0.1, -0.03],
        ],
        0.05,
        3,
      ),
      0.007,
      5,
    ),
    colour: 0x3c4a34,
    rough: 0.9,
  });
  return tilted(parts, 0.95);
};
function bigSpring() {
  const [low, high] = [-0.36, 0.36];
  return [
    {
      shape: coil({
        turns: 5.2,
        radius: 0.175,
        wire: 0.036,
        low: low + 0.02,
        high: high - 0.02,
        round: more(20, 10),
        sides: more(9, 5),
      }),
      ...STEEL,
    },
    ...[low - 0.02, high - 0.02].map(y => ({ shape: plate(0.24, 0.04, y), ...STEEL, rough: 0.32 })),
    ...[low, high].map(y => ({
      shape: lathe(
        [
          [0.03, y - 0.05],
          [0.055, y - 0.05],
          [0.055, y + 0.05],
          [0.03, y + 0.05],
        ],
        more(16, 6),
      ),
      ...STEEL,
      colour: 0x8d9094,
    })),
  ];
}
// a small balloon with a short piece of the cord and its hook
function smallBungee() {
  const line = [
    [0.1, 0.02, 0],
    [0.1, -0.09, 0],
    [0.02, -0.14, 0],
    [-0.1, -0.13, 0],
    [-0.15, -0.2, 0],
    [-0.13, -0.27, 0],
  ];
  return [
    ...placed(balloon(), 0.46, 0.1, 0),
    ...cord(line, 0.034, 3, more(4, 3), more(10, 6)),
    ...placed(hook(), 0.27, -0.13, -0.27),
  ];
}
function coin() {
  const [radius, half] = [0.37, 0.042],
    parts = [
      {
        shape: lathe(
          [
            [radius * 0.88, -half * 0.55],
            [radius * 0.92, -half],
            [radius * 0.98, -half],
            [radius, -half * 0.75],
            [radius, half * 0.75],
            [radius * 0.98, half],
            [radius * 0.92, half],
            [radius * 0.88, half * 0.55],
          ],
          more(64, 24),
        ).rotateX(Math.PI / 2),
        ...GOLD,
      },
    ];
  for (const back of [0, 1]) {
    const side = [
        {
          shape: new THREE.CircleGeometry(radius * 0.89, more(48, 20)).translate(0, 0, half * 0.5),
          ...GOLD,
          rough: 0.3,
          spot: 'coin',
        },
      ],
      wide = radius * 0.89 * 2;
    for (const [letter, x, y, high] of COIN_WRITING) {
      const { face, rim, side: wall } = board(letter, { high: high * wide, deep: 0.05, rim: 0.007 });
      for (const shape of [face, rim, wall])
        side.push({
          shape: shape.translate(x * wide, y * wide, half * 0.5 + 0.004),
          ...GOLD,
          colour: 0xffb52e,
          rough: 0.16,
        });
    }
    parts.push(...put(side, new THREE.Matrix4().makeRotationY(back * Math.PI)));
  }
  return parts;
}

// ------------------------------------------------------------------ what is not a tool
// a steel lunch box: three round tiers, a lid with a handle, and brass clips that hold them together
function lunchBox() {
  const R = 0.25,
    line = [
      [0, -0.35],
      [R * 0.86, -0.35],
      [R * 0.95, -0.335],
    ];
  for (let i = 0; i < 3; i++) {
    const y = -0.33 + i * 0.175;
    line.push(
      [R * 0.985, y + 0.005],
      [R, y + 0.03],
      [R, y + 0.135],
      [R * 1.035, y + 0.147],
      [R * 1.035, y + 0.163],
      [R * 0.985, y + 0.17],
    );
  }
  line.push([R * 1.03, 0.2], [R * 1.03, 0.235], [R * 0.95, 0.262], [R * 0.55, 0.285], [0, 0.292]);
  const body = shaded(lathe(line, more(40, 12)), p => {
    const seam = Math.min(...[0, 1, 2, 3].map(i => Math.abs(p.y - (-0.33 + i * 0.175))));
    // brushed steel shows soft bright and dark bands from top to bottom
    return (0.55 + 0.45 * smooth(0, 0.02, seam)) * (0.76 + 0.24 * Math.sin(Math.atan2(p.z, p.x) * 3));
  });
  const parts = [{ shape: body, ...STEEL }];
  for (const s of [-1, 1]) {
    const out = z => [
      [s * (R + 0.012), -0.32, z],
      [s * (R + 0.026), -0.29, z],
      [s * (R + 0.026), 0.2, z],
    ];
    parts.push(
      ...[-0.028, 0.028].map(z => ({ shape: pipe(out(z), 0.0095, more(6, 4)), ...BRASS })),
      {
        shape: rod(
          [s * (R + 0.026), 0.205, -0.045],
          [s * (R + 0.026), 0.205, 0.045],
          0.016,
          0.016,
          more(10, 6),
        ),
        ...BRASS,
      },
      {
        shape: rod(
          [s * (R + 0.026), -0.06, -0.034],
          [s * (R + 0.026), -0.06, 0.034],
          0.013,
          0.013,
          more(8, 5),
        ),
        ...BRASS,
      },
    );
  }
  parts.push({
    shape: pipe(
      rounded(
        [
          [-R - 0.026, 0.2, 0],
          [-R * 0.92, 0.33, 0],
          [-R * 0.45, 0.4, 0],
          [R * 0.45, 0.4, 0],
          [R * 0.92, 0.33, 0],
          [R + 0.026, 0.2, 0],
        ],
        0.09,
        3,
      ),
      0.013,
      more(8, 5),
    ),
    ...BRASS,
  });
  return parts;
}
/*
  A golden feather, bent like a sail. The vane is split here and there, where the barbs have come apart, and its edges
  curl. side -1 is the narrow half, 1 the wide one
*/
function feather() {
  const tall = 0.98,
    n = more(44, 20),
    shaft = t => V(0.13 * Math.sin(t * 2.3) - 0.07, (t - 0.5) * tall, 0.1 * Math.sin(t * 2.6) - 0.05),
    wide = (t, side) => {
      const v = (t - 0.17) / 0.83;
      if (v <= 0) return 0.004;
      const full = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.62)), 0.72) * (side > 0 ? 0.25 : 0.155) + 0.006;
      const split = Math.max(
        ...[0.3, 0.47, 0.71, 0.86].map((at, i) =>
          (i % 2 ? 1 : -1) === side ? 1 - Math.min(1, Math.abs(v - at) / 0.028) : 0,
        ),
      );
      return full * (1 - 0.42 * split);
    },
    parts = [];
  for (const side of [-1, 1]) {
    const vane = sheet(
      n,
      more(4, 2),
      (i, j) => {
        const k = side > 0 ? j : 1 - j, // 0 at the shaft
          t = lerp(0.15, 1, i),
          p = shaft(t),
          w = wide(t, side) * k;
        return [p.x + side * w * 0.94, p.y + w * 0.62, p.z + w * 0.5 * k + 0.006];
      },
      true,
    );
    const uv = vane.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), side > 0 ? uv.getX(i) : 1 - uv.getX(i)); // the picture of the barbs lies on its side
    // darker towards the shaft and towards the quill
    shaded(
      vane,
      p =>
        0.62 +
        0.3 * smooth(0, 0.16, Math.abs(p.x - shaft(p.y / tall + 0.5).x)) +
        0.25 * smooth(-0.4, 0.5, p.y),
    );
    parts.push({ shape: vane, rough: 0.32, metal: 0.55, coat: 0.5, spot: 'barbs' });
  }
  const line = Array.from({ length: 9 }, (_, i) => shaft(i / 8).toArray());
  parts.push({
    shape: pipe(
      line,
      line.map((_, i) => lerp(0.017, 0.003, i / 8)),
      more(7, 4),
    ),
    colour: 0xffe6a8,
    rough: 0.25,
    coat: 0.8,
  });
  return parts;
}
// a letter from the back of a truck. It looks at the player
function letter(which) {
  const { face, rim, side } = board('FLAMINGO'[which], { high: 0.72, deep: 0.17, rim: 0.02 });
  face.computeBoundingBox();
  const { min, max } = face.boundingBox,
    at = face.attributes.position;
  for (let i = 0; i < at.count; i++)
    face.attributes.uv.setXY(
      i,
      (at.getX(i) - min.x) / (max.x - min.x),
      (at.getY(i) - min.y) / (max.y - min.y),
    );
  return put(
    [
      { shape: face, colour: 0xffffff, rough: 0.35, coat: 1, spot: 'face' },
      { shape: rim, colour: 0xfff6e6, rough: 0.35, coat: 1 },
      { shape: side, ...ENAMEL, colour: 0xc4120f },
    ],
    new THREE.Matrix4().makeRotationY(-Math.PI / 2),
  );
}

// ------------------------------------------------------------------ how they move
const HUES = {
  magnet: [1, 0.1, 0.06],
  double: [1, 0.62, 0.12],
  springs: [0.3, 0.75, 1],
  rocket: [1, 0.22, 0.05],
  bungee: [1, 0.36, 0.2],
  box: [0.75, 0.85, 1],
  feather: [1, 0.66, 0.14],
  letter: [1, 0.6, 0.12],
};
// they turn slowly and bob. From far away they are a little bigger than they are, to be seen in time
function float(kind, turn) {
  return (group, time, thing, rider) => {
    const { position } = group,
      far = smooth(10, 65, Run.at(thing, rider.x) - rider.x),
      size = 1 + 0.75 * far,
      behind = 0.45 * size;
    group.rotation.y = turn(time + thing.id * 1.7);
    position.y = (thing.y || 1) + 0.055 * Math.sin(time * 2.6 + thing.id);
    group.scale.setScalar(size);
    if (!glows) return;
    AT.set(position.x + behind, position.y - behind * 0.3, position.z);
    glows.round(AT, 2.5 + 3 * far, HUES[kind], 3 + 5 * far + 0.5 * Math.sin(time * 3.1 + thing.id));
    glows.pool(position.x, 0.03, position.z, 1.6, 1.4, HUES[kind], 1);
  };
}
const AT = V(0, 0, 0);
const round = time => time * 1.5, // all the way round
  toUs = time => 0.75 * Math.sin(time * 1.5); // a letter must not be seen from behind

const pickup = (kind, parts, turn = round, looks = 1) => ({
  looks,
  build: look => model(parts(look)),
  move: float(kind, turn),
});
export const PICKUPS = {
  magnet: pickup('magnet', () => placed(magnet(), 0.8)),
  double: pickup('double', coin),
  springs: pickup('springs', bigSpring),
  rocket: pickup('rocket', bigRocket),
  bungee: pickup('bungee', smallBungee),
  box: pickup('box', lunchBox),
  feather: pickup('feather', feather),
  letter: pickup('letter', letter, toUs, 8),
};

// the shrimp, and the glows of everything else, because they are the last to be moved
export class Shrimp extends Curls {
  constructor() {
    super();
    glows = new Glows(48);
    this.group.add(glows.mesh);
  }
  update(r, ox, time) {
    super.update(r, ox, time);
    glows.done();
    glows.start();
  }
}
