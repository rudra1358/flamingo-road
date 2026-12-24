/*
  shrimp.js: what the flamingo eats, and the money of the game. A cooked shrimp, curled up, orange and pink, 30 cm big.

  Dozens of them are in view all the time, so all of them are drawn in two goes: the near ones with everything a shrimp
  has, the far ones as a simple curl. run.js says where each one is.
*/
import * as THREE from './three.module.min.js';
import { onPhone } from './kit.js';
import { pipe } from './parts.js';
import { V, loft } from './shapes.js';
import { BLACK_EYE, glue, shaded, sheet, toolMaterial } from './toolshapes.js';
import { clamp, lerp, smooth } from './sums.js';
import { SHELL_RIMS } from './toolpicture.js';

const MOST = 200, // of both kinds together
  SEEN = 150, // metres: further away they are not drawn
  NEAR = { laptop: 34, phone: 17 }; // metres: closer than this they get their feelers

const SHELL = { rough: 0.34, coat: 0.9 };
const DARK = [0.72, 0.05, 0.012], // the tail and the feelers
  LIGHT = [1.0, 0.27, 0.1]; // from far away its whole shell

// the middle line of the body: from the head over the back to the tail. t: 0 to 1
const spine = t => {
  const a = lerp(2.7, -2.3, t),
    r = lerp(0.1, 0.082, t);
  return V(Math.cos(a) * r, Math.sin(a) * r, 0);
};
// how thick it is there
const thick = t =>
  t < 0.22
    ? lerp(0.014, 0.05, Math.sin((t / 0.22) * 1.57))
    : lerp(0.052, 0.015, Math.pow((t - 0.22) / 0.78, 1.7));

/*
  The body. rings: [[t, wider or narrower], ...]. Each piece of its shell overlaps the next one, so every ring is a small
  step. Its picture runs from the back (0) down both sides to the belly (1)
*/
function body(rings, sides) {
  const shape = loft(
      rings.map(([t, wide]) => {
        const p = spine(t),
          r = thick(t) * wide;
        return [p.x, p.y, 0, r * 1.08, r * 0.9];
      }),
      sides,
    ),
    { position, uv } = shape.attributes;
  for (let i = 0; i < uv.count; i++) {
    const [t] = rings[Math.min(rings.length - 1, Math.floor(i / (sides + 1)))],
      m = spine(t),
      out = (Math.hypot(position.getX(i), position.getY(i)) - m.length()) / thick(t); // -1 at the belly, 1 at the back
    uv.setXY(i, t, 0.5 + 0.5 * clamp(out, -1, 1));
  }
  return shape;
}
// steps: every ring is drawn as a real step
function rings(steps) {
  const list = [
    [0, 1],
    [0.12, 1],
  ];
  if (steps) list.push([0.18, 1]);
  SHELL_RIMS.forEach(([t], i) => {
    if (steps) list.push([t - 0.012, 1.06], [t + 0.012, 0.95]);
    else if (i % 2) list.push([t, 1]);
  });
  list.push([1, 1]);
  return list;
}
// one leaf of the fan at its tail: from the last ring outwards. turn: how far to the side
function leaf(turn, long, wide, pieces) {
  const from = spine(1),
    ahead = from.clone().sub(spine(0.97)).normalize(),
    away = from.clone().normalize();
  return shaded(
    sheet(
      pieces,
      pieces > 1 ? 2 : 1,
      (i, j) => {
        const w = (j - 0.5) * wide * (pieces > 1 ? Math.sin(0.35 + i * 2.35) : 0.4 + i),
          far = long * i,
          side = Math.sin(turn) * far + Math.cos(turn) * w,
          on = Math.cos(turn) * far - Math.sin(turn) * w;
        return from
          .clone()
          .addScaledVector(ahead, on)
          .addScaledVector(away, 0.02 * i * i - 0.006 * Math.abs(j - 0.5))
          .setZ(side)
          .toArray();
      },
      true,
    ),
    p => (p.distanceTo(from) > long * 0.5 ? DARK : LIGHT),
  );
}
const tail = fine =>
  (fine
    ? [
        // turned to the side, how long, how wide
        [-1.0, 0.095, 0.05],
        [-0.5, 0.11, 0.05],
        [0, 0.09, 0.034],
        [0.5, 0.11, 0.05],
        [1.0, 0.095, 0.05],
      ]
    : [
        [-0.7, 0.11, 0.075],
        [0.7, 0.11, 0.075],
      ]
  ).map(([turn, long, wide]) => ({ shape: leaf(turn, long, wide, fine ? 2 : 1), ...SHELL }));
// an eye and a feeler, which sweeps back over the body. s: -1 left, 1 right
function face(s, fine) {
  const head = spine(0.09),
    line = [
      [-0.098, 0.05, s * 0.008],
      [-0.15, 0.09, s * 0.03],
      [-0.165, 0.16, s * 0.055],
      [-0.11, 0.235, s * 0.08],
      [-0.01, 0.262, s * 0.095],
    ];
  return [
    {
      shape: new THREE.SphereGeometry(0.0125, fine ? 7 : 5, fine ? 4 : 3).translate(
        head.x * 1.18,
        head.y * 1.18 + 0.004,
        s * 0.033,
      ),
      ...BLACK_EYE,
    },
    {
      shape: fine
        ? pipe(line, [0.0055, 0.0045, 0.0035, 0.0028, 0.0012], 3, false)
        : pipe([line[0], line[2], line[4]], [0.007, 0.005, 0.002], 3, false),
      colour: 0xe0401a,
      ...SHELL,
    },
  ];
}
// one of the small legs on the inside of the curl: a triangle. i: 0 to 4
function leg(s, i) {
  const t = 0.3 + i * 0.11,
    inside = (at, deeper) => {
      const p = spine(at);
      return p.multiplyScalar(1 - (thick(t) * 0.92 + deeper) / p.length());
    },
    root = inside(t, 0),
    end = inside(t + 0.05, 0),
    tip = inside(t, 0.026),
    shape = new THREE.BufferGeometry();
  shape.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [root.x, root.y, s * 0.02, end.x, end.y, s * 0.02, tip.x, tip.y, s * 0.03],
      3,
    ),
  );
  shape.setIndex([0, 1, 2, 0, 2, 1]);
  shape.computeVertexNormals();
  return { shape, colour: 0xff8a5c, ...SHELL };
}
function near() {
  const fine = !onPhone(),
    legs = fine ? [0, 1, 2, 3, 4] : [];
  return glue([
    { shape: body(rings(fine), fine ? 8 : 6), ...SHELL, spot: 'shrimp' },
    ...tail(fine),
    ...[-1, 1].flatMap(s => [...face(s, fine), ...legs.map(i => leg(s, i))]),
  ]);
}
function far() {
  const shell = shaded(body(rings(false), 4), p => (Math.hypot(p.x, p.y) > 0.1 ? 0.9 : 1.15));
  return glue([
    { shape: shell, ...SHELL, colour: new THREE.Color(...LIGHT) },
    ...[-0.6, 0.6].map(turn => ({ shape: leaf(turn, 0.12, 0.08, 1), ...SHELL })),
  ]);
}

export class Shrimp {
  constructor() {
    const material = toolMaterial(0.1),
      many = shape => {
        const mesh = new THREE.InstancedMesh(shape, material, MOST);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        return mesh;
      };
    this.mesh = many(near());
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.far = many(far());
    this.group = new THREE.Group();
    this.group.add(this.mesh, this.far);
    this.reach = onPhone() ? NEAR.phone : NEAR.laptop;
  }
  // r: the rider, ox: where on the road the scene begins. All of them turn, one after the other, like a wave
  update(r, ox, time) {
    let near = 0,
      far = 0;
    for (const s of r.world.shrimp) {
      const away = s.x - r.x;
      if (s.gone || away > SEEN || away < -7 || near + far === MOST) continue;
      const size = 1.05 + 0.55 * smooth(8, 70, away); // from far away a little bigger than they are, to be seen in time
      M.makeRotationY(time * 2.4 + s.x * 0.35)
        .scale(SIZE.setScalar(size))
        .setPosition(s.x - ox, s.y, s.z);
      if (away < this.reach) this.mesh.setMatrixAt(near++, M);
      else this.far.setMatrixAt(far++, M);
    }
    this.mesh.count = near;
    this.far.count = far;
    this.mesh.instanceMatrix.needsUpdate = this.far.instanceMatrix.needsUpdate = true;
  }
}
const M = new THREE.Matrix4(),
  SIZE = V(1, 1, 1);
