/*
  toolshapes.js: the shapes of the tools. The ones that lie on the road (pickups.js) and the ones that work at the
  bicycle (gear.js) are made of the same parts, so they always look the same.

  Each of the functions magnet(), rocket(), balloon(), hook() ... gives back a list of parts, { shape, ...finish }.
  A finish says what the part is made of: colour, rough, metal, coat (how shiny the lacquer on top is), spot (which piece
  of the picture it shows, see toolpicture.js). glue() makes one shape out of such a list, which is drawn in one go.

  Things that bend hang on joints (see Joints in skeleton.js): hang() says which point hangs on which joint.
*/
import * as THREE from './three.module.min.js';
import { onPhone } from './kit.js';
import { pipe, rounded, shapeOf } from './parts.js';
import { V, lathe, patch, rod, tube } from './shapes.js';
import { placeOnPicture, toolPicture } from './toolpicture.js';
import { TAU, lerp, smooth } from './sums.js';

// a laptop gets the first number (of sides, of pieces), a phone the second one
export const more = (much, few) => (onPhone() ? few : much);

// ------------------------------------------------------------------ what things are made of
export const STEEL = { colour: 0xc4c6c8, rough: 0.2, metal: 1 },
  IRON = { colour: 0x9fa1a4, rough: 0.36, metal: 1 }, // forged, not polished
  BRASS = { colour: 0xd9a441, rough: 0.24, metal: 1 },
  GOLD = { colour: 0xffc24a, rough: 0.2, metal: 1 },
  ENAMEL = { colour: 0xb80d0d, rough: 0.3, coat: 1 },
  ROPE = { colour: 0xffffff, rough: 0.95, spot: 'rope' },
  BAMBOO = { colour: 0xffffff, rough: 0.6, coat: 0.2, spot: 'bamboo' },
  PAPER = { colour: 0xffffff, rough: 0.45, coat: 0.35, spot: 'paper' },
  BLUE_PAPER = { colour: 0x1c4fb4, rough: 0.4, coat: 0.35 },
  CLAY = { colour: 0x6b5140, rough: 0.95 },
  SOOT = { colour: 0x0c0a09, rough: 1 },
  CORD = { colour: 0xffffff, rough: 0.7, spot: 'cord' },
  BLACK_EYE = { colour: 0x0a0808, rough: 0.12, coat: 1 };

/*
  The material. Every point brings along how rough it is, whether it is metal, and how shiny the lacquer on it is (aFinish).
  gleam: how much light it seems to have of its own, for the things to pick up: they must be seen in the dark as well
*/
export function toolMaterial(gleam = 0) {
  const material = new THREE.MeshPhysicalMaterial({
    map: toolPicture(),
    vertexColors: true,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    emissive: 0xffffff,
    emissiveIntensity: gleam,
  });
  return patch(
    material,
    {},
    [
      ['#include <common>', 'attribute vec3 aFinish; varying vec3 vFinish, vSpot;'],
      ['#include <begin_vertex>', 'vFinish = aFinish; vSpot = position;'],
    ],
    [
      ['#include <common>', 'varying vec3 vFinish, vSpot;'],
      // nothing real is perfectly even: fingerprints and wear
      [
        '#include <roughnessmap_fragment>',
        'roughnessFactor = clamp(vFinish.x + (airNoise(vSpot * 34.) * .6 + airNoise(vSpot * 130.) * .4 - .45) * .26, .06, 1.);',
      ],
      ['#include <metalnessmap_fragment>', 'metalnessFactor = vFinish.y;'],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb * 4.;'],
      ['#include <lights_physical_fragment>', 'material.clearcoat *= vFinish.z;'],
    ],
  );
}

// ------------------------------------------------------------------ many parts, one shape
/*
  parts: [{ shape, joint, ...finish }, ...]. joint: the joint that the whole part hangs on; not needed if the shape has
  been hung with hang(). bones: false for things that never bend.
  On phones metal mirrors nothing but the sky, so what looks down to the road has to be made darker here (dim)
*/
export function glue(parts, bones = false) {
  const count = parts.reduce((n, { shape }) => n + shape.attributes.position.count, 0),
    room = size => new Float32Array(count * size),
    pos = room(3),
    nor = room(3),
    uv = room(2),
    colours = room(3),
    finish = room(3),
    weight = room(4),
    joints = new Uint16Array(count * 4),
    index = [],
    c = new THREE.Color();
  let n = 0;
  for (const part of parts) {
    const { shape, colour = 0xffffff, rough = 0.5, metal = 0, coat = 0, spot = 'white', joint = 0 } = part,
      { position, normal, uv: from, color, skinIndex, skinWeight } = shape.attributes,
      many = position.count;
    pos.set(position.array, n * 3);
    nor.set(normal.array, n * 3);
    if (from) placeOnPicture(from, spot, uv, n);
    c.set(colour);
    for (let i = 0; i < many; i++) {
      const at = n + i,
        dim = metal > 0.5 && onPhone() ? lerp(0.24, 1, smooth(-0.75, 0.3, normal.getY(i))) : 1;
      colours.set([c.r * dim, c.g * dim, c.b * dim], at * 3);
      if (color) for (let k = 0; k < 3; k++) colours[at * 3 + k] *= color.array[i * 3 + k];
      finish.set([rough, metal, coat], at * 3);
      weight[at * 4] = 1;
      joints[at * 4] = joint;
    }
    if (skinIndex) {
      joints.set(skinIndex.array, n * 4);
      weight.set(skinWeight.array, n * 4);
    }
    if (shape.index) for (const i of shape.index.array) index.push(n + i);
    else for (let i = 0; i < many; i++) index.push(n + i);
    n += many;
  }
  const g = new THREE.BufferGeometry(),
    give = (name, array, size) => g.setAttribute(name, new THREE.BufferAttribute(array, size));
  give('position', pos, 3);
  give('normal', nor, 3);
  give('uv', uv, 2);
  give('color', colours, 3);
  give('aFinish', finish, 3);
  if (bones) {
    give('skinIndex', joints, 4);
    give('skinWeight', weight, 4);
  }
  g.setIndex(index);
  return g;
}
// on which joints every point of a shape hangs. how(i): [[joint, weight], ...] for its point number i, four at most
export function hang(shape, how) {
  const { count } = shape.attributes.position,
    joints = new Uint16Array(count * 4),
    weights = new Float32Array(count * 4);
  for (let i = 0; i < count; i++)
    how(i).forEach(([joint, weight], k) => {
      joints[i * 4 + k] = joint;
      weights[i * 4 + k] = weight;
    });
  shape.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4));
  shape.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
  return shape;
}
// all parts of a list, moved, turned or resized: put(parts, matrix)
export function put(parts, matrix) {
  for (const { shape } of parts) shape.applyMatrix4(matrix);
  return parts;
}
// colours for each point of a shape: how(p, i) gives back how bright it is, or [red, green, blue]
export function shaded(shape, how) {
  const at = shape.attributes.position,
    colours = new Float32Array(at.count * 3),
    p = V(0, 0, 0);
  for (let i = 0; i < at.count; i++) {
    const c = how(p.fromBufferAttribute(at, i), i);
    colours.set(c.length ? c : [c, c, c], i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return shape;
}
// a sheet of points, n pieces long and m wide. at(i, j) says where each one is, i and j from 0 to 1.
// both: it can be seen from both sides
export function sheet(n, m, at, both = false) {
  const pos = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      pos.push(...at(i / n, j / m));
      uv.push(j / m, i / n);
      if (i === n || j === m) continue;
      const a = i * (m + 1) + j,
        b = a + m + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const front = shapeOf(pos, uv, idx);
  if (!both) return front;
  const back = shapeOf(pos, uv, [...idx].reverse());
  return THREE.mergeGeometries([front, back]); // the points of the back come after those of the front
}

// ------------------------------------------------------------------ the magnet
// a horseshoe magnet that opens upwards, 1 m high, with its middle in the origin
export function magnet() {
  const across = 0.27, // from the middle to the middle of a leg
    low = -0.13, // where the legs begin
    [red, bare] = [0.32, 0.49], // where the red ends, and where the steel ends
    round = more(16, 8),
    arc = Array.from({ length: round + 1 }, (_, i) => {
      const a = Math.PI + (i / round) * Math.PI;
      return [Math.cos(a) * across, low + Math.sin(a) * across];
    });
  const parts = [
    { shape: bar([[-across, red], ...arc, [across, red]], 0.21, 0.22), ...ENAMEL, spot: 'enamel' },
  ];
  for (const s of [-1, 1])
    parts.push({
      shape: bar(
        [
          [s * across, red - 0.004],
          [s * across, bare],
        ],
        0.2,
        0.21,
      ),
      ...IRON,
    });
  return parts;
}
// a bar with rounded edges along a flat line. wide: in the plane of the line, deep: across it
function bar(line, wide, deep, edge = 0.045) {
  const corner = more(3, 2),
    section = [];
  for (let q = 0; q < 4; q++)
    for (let k = 0; k < corner; k++) {
      const a = ((q + k / (corner - 1)) * Math.PI) / 2,
        out = [Math.cos(a), Math.sin(a)],
        mid = [(wide / 2 - edge) * (q === 0 || q === 3 ? 1 : -1), (deep / 2 - edge) * (q < 2 ? 1 : -1)];
      section.push([mid[0] + out[0] * edge, mid[1] + out[1] * edge, ...out]);
    }
  section.push(section[0]);
  const n = line.length,
    m = section.length,
    pos = [],
    nor = [],
    uv = [],
    idx = [];
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)],
      b = line[Math.min(n - 1, i + 1)],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      side = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
    section.forEach(([s, z, ns, nz], j) => {
      pos.push(p[0] + side[0] * s, p[1] + side[1] * s, z);
      nor.push(side[0] * ns, side[1] * ns, nz);
      uv.push(j / (m - 1), i / (n - 1));
      if (i && j) {
        const k = i * m + j;
        idx.push(k, k - m, k - m - 1, k, k - m - 1, k - 1);
      }
    });
  });
  // the end of it
  const last = line[n - 1],
    up = [last[0] - line[n - 2][0], last[1] - line[n - 2][1]].map(
      v => v / Math.hypot(last[0] - line[n - 2][0], last[1] - line[n - 2][1]),
    ),
    first = pos.length / 3;
  for (let j = 0; j < m - 1; j++) {
    pos.push(...pos.slice(((n - 1) * m + j) * 3, ((n - 1) * m + j) * 3 + 3));
    nor.push(...up, 0);
    uv.push(0.5, 0.5);
    if (j > 1) idx.push(first, first + j, first + j - 1);
  }
  return shapeOf(pos, uv, idx, nor);
}

// ------------------------------------------------------------------ the spring
/*
  A coil spring round the y axis, from low to high. Its first and last turn lie flat, as in every real one.
  The uv of its points: u round the wire, v from 0 at the lower end to 1 at the upper one
*/
export function coil({ turns, radius, wire, low = 0, high = 1, round = more(16, 9), sides = more(8, 5) }) {
  const n = Math.round(turns * round),
    flat = 0.7 / turns,
    rise = t =>
      t < flat
        ? 0.02 * (t / flat)
        : t > 1 - flat
          ? 1 - 0.02 * ((1 - t) / flat)
          : lerp(0.02, 0.98, (t - flat) / (1 - 2 * flat)),
    pos = [],
    nor = [],
    uv = [],
    colours = [],
    idx = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / round) * TAU,
      y = lerp(low + wire, high - wire, rise(i / n));
    for (let j = 0; j <= sides; j++) {
      const b = (j / sides) * TAU,
        out = radius + Math.cos(b) * wire;
      pos.push(Math.cos(a) * out, y + Math.sin(b) * wire, Math.sin(a) * out);
      nor.push(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
      uv.push(j / sides, rise(i / n));
      // the other turns take the light away from its inner side and from below
      const light = 0.62 + 0.3 * Math.cos(b) + 0.16 * Math.sin(b);
      colours.push(light, light, light);
      if (i && j) {
        const k = i * (sides + 1) + j,
          p = k - sides - 1;
        idx.push(p - 1, p, k, p - 1, k, k - 1);
      }
    }
  }
  const shape = shapeOf(pos, uv, idx, nor);
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return shape;
}
// a round plate with soft edges: lies on the height y
export const plate = (radius, thick, y, sides = more(28, 12)) =>
  lathe(
    [
      [0, y],
      [radius * 0.94, y],
      [radius, y + thick * 0.3],
      [radius, y + thick * 0.7],
      [radius * 0.94, y + thick],
      [0, y + thick],
    ],
    sides,
  );

// ------------------------------------------------------------------ the rocket
// a fat firework rocket that points along x: the fire comes out at x = 0
export const ROCKET = { long: 0.5, thick: 0.09, tip: 0.71 };
export function rocket(stick = 0.36) {
  const { long, thick, tip } = ROCKET,
    round = more(22, 12),
    ahead = shape => shape.rotateZ(-Math.PI / 2), // up becomes ahead
    turned = (...line) => ahead(lathe(line, round)), // [how far out, how far ahead], ...
    side = thick + 0.013;
  return [
    {
      shape: ahead(new THREE.CylinderGeometry(thick, thick, long, round, 1, true).translate(0, long / 2, 0)),
      ...PAPER,
    },
    // the plug of clay with the hole that the fire comes out of
    {
      shape: turned([0, 0.05], [0.035, 0.05], [0.05, 0.004], [thick * 0.93, -0.006], [thick, 0.004]),
      ...CLAY,
    },
    {
      shape: ahead(new THREE.CircleGeometry(0.036, round).rotateX(Math.PI / 2).translate(0, 0.012, 0)),
      ...SOOT,
    },
    // the cap, and the gold ring below it
    {
      shape: turned([thick * 0.9, long - 0.012], [thick * 1.2, long - 0.014], [thick * 1.17, long + 0.004]),
      ...GOLD,
      rough: 0.35,
    },
    {
      shape: turned(
        [thick * 1.17, long + 0.004],
        [thick * 0.72, long + 0.09],
        [thick * 0.3, long + 0.17],
        [0.004, tip],
        [0, tip + 0.002],
      ),
      ...BLUE_PAPER,
    },
    { shape: rod([-stick, 0, side], [long * 0.86, 0, side], 0.011, 0.0125, more(8, 5)), ...BAMBOO },
    // the stick is tied on in two places. The loops are wider on its side
    ...[0.15, 0.36].map(x => ({
      shape: ropeLoop(thick + 0.007, 0.07)
        .scale(1, 1, 1.13)
        .translate(x, 0, 0.012),
      ...ROPE,
    })),
  ];
}
// a loop of rope round the x axis. wide: how much of the tube it covers
export const ropeLoop = (radius, wide) =>
  new THREE.TorusGeometry(1, 0.08, more(5, 4), more(20, 12)).scale(radius, radius, wide).rotateY(Math.PI / 2);

// ------------------------------------------------------------------ the balloon
const MOUTH = 0.15,
  STRIPES = [
    [1.25, 0.4, 0.04], // saffron
    [1.3, 1.24, 1.12], // white
    [1.25, 0.24, 0.4], // pink
  ];
/*
  A paper balloon, 1 m wide. The knot at its lower end, where the cord begins, is the origin. Twelve strips of paper
  bulge out between their seams. The sun shines through thin paper, so the side in the shade is bright too
*/
export const BALLOON = { foot: 0.22, tall: 1.16 }; // where the paper begins, and how high it is
export function balloon() {
  const [rows, wide] = [more(14, 9), more(4, 2)],
    { foot, tall } = BALLOON,
    belly = 0.64; // it is widest here, as a share of its height
  // half its width and its height, from the mouth (0) to the crown (1): a cone that swells into half a ball
  const outline = t => {
    if (t < 0.5) return [MOUTH + (0.5 - MOUTH) * Math.sin(t * Math.PI), foot + tall * belly * t * 2];
    const a = (t - 0.5) * Math.PI;
    return [Math.max(0.004, 0.5 * Math.cos(a)), foot + tall * (belly + (1 - belly) * Math.sin(a))];
  };
  const parts = [];
  for (let k = 0; k < 12; k++) {
    const strip = sheet(rows, wide, (i, j) => {
      const a = ((k + j) / 12) * TAU,
        [r, y] = outline(i),
        bulge = 0.945 + 0.075 * Math.sin(Math.PI * j) * smooth(1, 0.7, i);
      return [Math.sin(a) * r * bulge, y, Math.cos(a) * r * bulge];
    });
    const [red, green, blue] = STRIPES[k % 3];
    shaded(strip, p => {
      const deep = 0.74 + 0.26 * smooth(foot, foot + 0.6, p.y);
      return [red * deep, green * deep, blue * deep];
    });
    parts.push({ shape: strip, rough: 0.85, coat: 0.06, spot: 'gore' });
  }
  // the ring of bamboo at the mouth, the light of the fire inside, and four strings down to the knot
  const mouth = MOUTH * 0.95;
  parts.push(
    {
      shape: new THREE.TorusGeometry(mouth, 0.012, more(5, 4), more(20, 12))
        .rotateX(Math.PI / 2)
        .translate(0, foot, 0),
      ...BAMBOO,
    },
    {
      shape: shaded(
        new THREE.CircleGeometry(mouth, more(24, 10)).rotateX(Math.PI / 2).translate(0, foot + 0.02, 0),
        p => (Math.hypot(p.x, p.z) < 0.01 ? [2.5, 1.7, 0.7] : [1.6, 0.42, 0.06]),
      ),
      rough: 1,
    },
  );
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) / 4) * TAU;
    parts.push({
      shape: rod([0, 0, 0], [Math.sin(a) * mouth, foot, Math.cos(a) * mouth], 0.005, 0.005, more(5, 3)),
      ...ROPE,
    });
  }
  return parts;
}

// ------------------------------------------------------------------ the hook
// a steel hook, about 1 m high: its eye, where the cord begins, is the origin, and it hangs down
export function hook() {
  const line = [
    [0, -0.12, 0],
    [0, -0.42, 0],
    [0.02, -0.62, 0],
    [0.14, -0.83, 0],
    [0.34, -0.9, 0],
    [0.52, -0.78, 0],
    [0.56, -0.56, 0],
  ];
  return [
    { shape: tube(line, 0.062, more(18, 11), more(8, 6)), ...IRON },
    { shape: new THREE.SphereGeometry(0.064, more(10, 6), more(8, 4)).translate(0.56, -0.56, 0), ...IRON },
    { shape: new THREE.TorusGeometry(0.12, 0.05, more(6, 5), more(14, 9)), ...IRON },
    {
      shape: pipe(
        rounded(
          [
            [0.02, -0.34, 0],
            [0.12, -0.36, 0],
            [0.5, -0.56, 0],
          ],
          0.06,
          2,
        ),
        0.022,
        more(6, 4),
      ),
      ...IRON,
    },
  ];
}
/*
  The plaited cord along a line in the x-y plane. radius: how thick; repeats: how often its pattern is laid out along it.
  Every repeat has a first and a last row of points of its own, because there the pattern begins again
*/
export function cord(line, radius, repeats, steps = more(6, 3), sides = more(12, 7)) {
  const curve = new THREE.CatmullRomCurve3(line.map(p => V(...p))),
    aside = V(0, 0, 1);
  return Array.from({ length: repeats }, (_, k) => ({
    shape: sheet(steps, sides, (i, j) => {
      const t = Math.min(1, (k + i) / repeats),
        up = aside.clone().cross(curve.getTangentAt(t)).normalize(),
        a = j * TAU;
      return curve
        .getPointAt(t)
        .addScaledVector(up, Math.cos(a) * radius)
        .addScaledVector(aside, Math.sin(a) * radius)
        .toArray();
    }),
    ...CORD,
  }));
}
