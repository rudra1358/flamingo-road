/*
  dogskin.js: the shape of a dog.

    JOINTS   where its joints are when it stands still
    BONES    a bone goes from one joint to the next. dogmoves.js moves the joints, and the bones follow
    FLESH    sausages and balls along the bones: ribs, belly, thighs, toes
    net      melts the flesh into one smooth body and lays a net of triangles over it. Every point of the net
             remembers which bones it hangs on, how long its hair is, and which way the hair lies
    onCoat   where a point of the body is on the coat, a flat picture that dogpaint.js paints

  The dog looks along +x, y is up, its right side is +z. In metres; it is 56 cm high at the shoulders.
*/
import * as THREE from './three.module.min.js';
import { TAU, clamp, lerp, smooth } from './sums.js';

// ------------------------------------------------------------------ joints and bones
const MIDDLE = {
  hips: [-0.23, 0.468, 0],
  loin: [-0.085, 0.484, 0],
  ribs: [0.075, 0.474, 0],
  neck: [0.222, 0.482, 0],
  throat: [0.302, 0.572, 0],
  skull: [0.368, 0.655, 0],
  snout: [0.565, 0.637, 0], // the tip of the nose
  hinge: [0.398, 0.63, 0], // of the lower jaw. The mouth is open
  chin: [0.51, 0.568, 0],
  tongue: [0.435, 0.608, 0],
  tongueBend: [0.507, 0.58, 0],
  tongueTip: [0.533, 0.528, 0],
};
export const TAIL = 6; // bones in the tail
for (let i = 0; i <= TAIL; i++) MIDDLE['tail' + i] = [-0.285 - i * 0.053, 0.482 + i * 0.003, 0];

// these there are twice: on the right with an R at the end of the name, and mirrored, with an L
const PAIRS = {
  earRoot: [0.36, 0.704, 0.04],
  earBend: [0.355, 0.75, 0.053],
  earTip: [0.35, 0.8, 0.064],
  bladeTop: [0.145, 0.515, 0.036],
  shoulder: [0.235, 0.4, 0.064],
  elbow: [0.125, 0.297, 0.07],
  wrist: [0.15, 0.11, 0.064],
  knuckle: [0.17, 0.036, 0.064],
  toe: [0.214, 0.016, 0.064],
  hip: [-0.215, 0.446, 0.046],
  knee: [-0.145, 0.286, 0.076],
  hock: [-0.297, 0.15, 0.067],
  ball: [-0.281, 0.036, 0.067],
  claw: [-0.237, 0.016, 0.067],
};
export const JOINTS = { ...MIDDLE };
for (const [name, [x, y, z]] of Object.entries(PAIRS)) {
  JOINTS[name + 'R'] = [x, y, z];
  JOINTS[name + 'L'] = [x, y, -z];
}

// name: [from joint, to joint]
export const BONES = {
  chest: ['ribs', 'neck'],
  belly: ['loin', 'ribs'],
  rump: ['hips', 'loin'],
  neckLow: ['neck', 'throat'],
  neckHigh: ['throat', 'skull'],
  head: ['skull', 'snout'],
  jaw: ['hinge', 'chin'],
  tongue: ['tongue', 'tongueBend'],
  tongueTip: ['tongueBend', 'tongueTip'],
};
for (let i = 0; i < TAIL; i++) BONES['tail' + i] = ['tail' + i, 'tail' + (i + 1)];
const LIMBS = {
  earLow: ['earRoot', 'earBend'],
  earHigh: ['earBend', 'earTip'],
  blade: ['bladeTop', 'shoulder'],
  arm: ['shoulder', 'elbow'],
  fore: ['elbow', 'wrist'],
  palm: ['wrist', 'knuckle'],
  paw: ['knuckle', 'toe'],
  thigh: ['hip', 'knee'],
  shin: ['knee', 'hock'],
  foot: ['hock', 'ball'],
  toes: ['ball', 'claw'],
};
for (const side of 'RL')
  for (const [name, [a, b]] of Object.entries(LIMBS)) BONES[name + side] = [a + side, b + side];

const NAMES = Object.keys(BONES);
export const BONE = Object.fromEntries(NAMES.map((name, i) => [name, i])); // name => number, as the shader knows it
export const MANY = NAMES.length;

// ------------------------------------------------------------------ flesh
/*
  [bone, from, to, thick at from, thick at to, { flat, soft, hair }]
    flat   how wide it is compared to its height: 0.5 is a flat plate
    soft   how it melts into its neighbours: 40 in a wide curve, 200 hardly at all
    hair   how long the hair is there, in metres. It lies in the direction from -> to
    dent   takes flesh away instead of adding some
  Everything with a z is there twice, on the right and on the left.
*/
const FLESH = [
  // the trunk: a deep, narrow chest, muscles along the spine, and a thin waist
  ['chest', [0.185, 0.405, 0], [0.01, 0.418, 0], 0.108, 0.103, { flat: 0.68, hair: 0.009 }],
  ['chest', [0.262, 0.418, 0], [0.16, 0.342, 0], 0.044, 0.046, { flat: 0.95, hair: 0.012 }],
  ['chest', [0.17, 0.503, 0], [0.0, 0.506, 0], 0.041, 0.036, { flat: 0.95, soft: 60, hair: 0.017 }],
  ['belly', [0.01, 0.426, 0], [-0.15, 0.468, 0], 0.094, 0.05, { flat: 0.72, hair: 0.008 }],
  ['belly', [0.01, 0.507, 0], [-0.165, 0.507, 0], 0.034, 0.032, { flat: 1.05, soft: 70, hair: 0.014 }],
  ['rump', [-0.14, 0.468, 0], [-0.262, 0.46, 0], 0.062, 0.053, { flat: 0.95, hair: 0.009 }],
  ['rump', [-0.165, 0.502, 0], [-0.285, 0.483, 0], 0.036, 0.029, { flat: 1.1, soft: 60, hair: 0.013 }],
  ['rump', [-0.162, 0.51, 0.04], [-0.176, 0.503, 0.046], 0.017, 0.02, { soft: 80, hair: 0.008 }], // the hip bone
  ['rump', [-0.268, 0.45, 0.03], [-0.29, 0.436, 0.032], 0.034, 0.028, { hair: 0.012 }],
  // neck and head
  ['neckLow', [0.308, 0.58, 0], [0.2, 0.474, 0], 0.054, 0.082, { flat: 0.8, hair: 0.018 }],
  ['neckLow', [0.32, 0.546, 0], [0.25, 0.43, 0], 0.04, 0.05, { flat: 0.86, hair: 0.018 }],
  ['neckHigh', [0.36, 0.65, 0], [0.308, 0.58, 0], 0.045, 0.053, { flat: 0.88, soft: 60, hair: 0.015 }],
  ['head', [0.402, 0.67, 0], [0.366, 0.669, 0], 0.05, 0.052, { flat: 1.1, soft: 75, hair: 0.005 }], // the skull
  ['head', [0.424, 0.643, 0.03], [0.376, 0.641, 0.037], 0.024, 0.033, { soft: 80, hair: 0.008 }], // cheeks
  ['head', [0.447, 0.684, 0.02], [0.418, 0.692, 0.03], 0.0125, 0.018, { soft: 130, hair: 0.003 }], // brows
  ['head', [0.546, 0.6385, 0], [0.44, 0.653, 0], 0.0165, 0.0315, { flat: 0.94, soft: 110, hair: 0.003 }], // the muzzle
  ['head', [0.539, 0.6275, 0.0085], [0.462, 0.631, 0.017], 0.0128, 0.0185, { soft: 130, hair: 0.004 }], // lips
  ['head', [0.5595, 0.6425, 0], [0.552, 0.641, 0], 0.0098, 0.0115, { flat: 1.2, soft: 220, hair: 0 }], // the nose
  ['head', [0.462, 0.676, 0.034], [0.448, 0.669, 0.046], 0.006, 0.006, { soft: 150, dent: true }], // eye sockets
  ['head', [0.476, 0.698, 0], [0.452, 0.715, 0], 0.008, 0.006, { soft: 110, dent: true }], // between the eyes
  ['jaw', [0.507, 0.568, 0], [0.416, 0.619, 0], 0.0118, 0.0215, { flat: 1.05, soft: 140, hair: 0.004 }],
  // the front leg: shoulder blade, upper arm with the muscle behind it, forearm, wrist, palm and paw
  ['blade', [0.15, 0.506, 0.036], [0.232, 0.402, 0.062], 0.04, 0.046, { flat: 0.52, hair: 0.01 }],
  ['arm', [0.16, 0.425, 0.066], [0.124, 0.318, 0.071], 0.04, 0.026, { flat: 0.66, hair: 0.009 }],
  ['arm', [0.23, 0.396, 0.064], [0.14, 0.306, 0.07], 0.041, 0.031, { flat: 0.72, hair: 0.009 }],
  ['fore', [0.107, 0.306, 0.071], [0.112, 0.288, 0.071], 0.013, 0.013, { soft: 90, hair: 0.007 }],
  ['fore', [0.128, 0.294, 0.07], [0.149, 0.12, 0.065], 0.027, 0.0138, { flat: 0.86, soft: 70, hair: 0.006 }],
  ['fore', [0.143, 0.278, 0.071], [0.153, 0.198, 0.068], 0.024, 0.015, { flat: 0.95, soft: 70, hair: 0.006 }],
  ['palm', [0.15, 0.114, 0.064], [0.153, 0.1, 0.064], 0.0175, 0.017, { soft: 90, hair: 0.004 }],
  ['palm', [0.152, 0.104, 0.064], [0.17, 0.04, 0.064], 0.0135, 0.0145, { soft: 90, hair: 0.004 }],
  [
    'paw',
    [0.167, 0.031, 0.064],
    [0.194, 0.021, 0.064],
    0.019,
    0.0185,
    { flat: 1.15, soft: 110, hair: 0.003 },
  ],
  ...toes('paw', 0.208, 0.064),
  // the hind leg: thigh, the muscle behind it, knee, shin with its calf, heel, foot and paw
  ['thigh', [-0.2, 0.44, 0.044], [-0.15, 0.306, 0.072], 0.07, 0.041, { flat: 0.56, hair: 0.009 }],
  ['thigh', [-0.27, 0.428, 0.043], [-0.2, 0.284, 0.071], 0.052, 0.029, { flat: 0.6, hair: 0.018 }],
  ['thigh', [-0.147, 0.292, 0.076], [-0.143, 0.284, 0.077], 0.031, 0.03, { flat: 0.78, hair: 0.006 }],
  [
    'shin',
    [-0.15, 0.28, 0.077],
    [-0.288, 0.158, 0.068],
    0.031,
    0.0138,
    { flat: 0.82, soft: 66, hair: 0.006 },
  ],
  ['shin', [-0.193, 0.276, 0.075], [-0.258, 0.2, 0.07], 0.029, 0.015, { flat: 0.76, soft: 62, hair: 0.011 }],
  ['shin', [-0.25, 0.232, 0.07], [-0.31, 0.168, 0.068], 0.009, 0.0085, { soft: 100, hair: 0.007 }],
  ['foot', [-0.311, 0.165, 0.068], [-0.299, 0.14, 0.067], 0.0125, 0.0165, { soft: 90, hair: 0.005 }],
  ['foot', [-0.297, 0.148, 0.067], [-0.282, 0.04, 0.067], 0.0143, 0.0138, { soft: 90, hair: 0.004 }],
  [
    'toes',
    [-0.284, 0.031, 0.067],
    [-0.258, 0.021, 0.067],
    0.0185,
    0.0175,
    { flat: 1.15, soft: 110, hair: 0.003 },
  ],
  ...toes('toes', -0.244, 0.067),
];
function toes(bone, x, z) {
  return [-0.021, -0.0077, 0.0077, 0.021].map((side, i) => {
    const back = i === 0 || i === 3 ? 0.007 : 0; // the two in the middle are longer
    return [
      bone,
      [x - 0.014 - back, 0.017, z + side],
      [x - back, 0.0125, z + side * 1.08],
      0.011,
      0.0105,
      { soft: 180, hair: 0.002 },
    ];
  });
}

// the table above as plain numbers, both sides. z is divided by "flat", and then everything is round
const PIECES = FLESH.flatMap(
  ([bone, from, to, r0, r1, { flat = 1, soft = 48, hair = 0.008, dent = false }]) =>
    (from[2] ? [1, -1] : [1]).map(side => {
      const a = [from[0], from[1], (from[2] * side) / flat],
        d = [to[0] - a[0], to[1] - a[1], (to[2] * side) / flat - a[2]],
        name = bone in BONES ? bone : bone + (side > 0 ? 'R' : 'L');
      return {
        bone: BONE[name],
        a,
        d,
        long: d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9,
        r0,
        r1,
        flat,
        soft,
        hair,
        sign: dent ? -1 : 1,
      };
    }),
);

// ------------------------------------------------------------------ the skin over it
/*
  Every piece of flesh adds something to a point in space: 1 on its own surface, more inside, quickly less outside.
  The skin is where all of it together makes 1. Where two pieces meet, the sum bridges the crease between them.
*/
const near = { away: 0, x: 0, y: 0, z: 0 }; // how far a point is from a piece, and in which direction
function measure(p, x, y, z) {
  const ax = x - p.a[0],
    ay = y - p.a[1],
    az = z / p.flat - p.a[2],
    t = clamp((ax * p.d[0] + ay * p.d[1] + az * p.d[2]) / p.long, 0, 1),
    dx = ax - p.d[0] * t,
    dy = ay - p.d[1] * t,
    dz = az - p.d[2] * t,
    l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
  near.away = l - lerp(p.r0, p.r1, t);
  near.x = dx / l;
  near.y = dy / l;
  near.z = dz / l / p.flat;
  return near.away;
}
const here = { out: 0, x: 0, y: 0, z: 0 }; // how far a point is outside the skin (in metres), and which way is out
function feel(x, y, z) {
  let sum = 0,
    gx = 0,
    gy = 0,
    gz = 0;
  for (const p of PIECES) {
    const d = measure(p, x, y, z);
    if (d * p.soft > 9) continue;
    const e = p.sign * Math.exp(-p.soft * d),
      k = e * p.soft;
    sum += e;
    gx += k * near.x;
    gy += k * near.y;
    gz += k * near.z;
  }
  const steep = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1e-9;
  sum = Math.max(sum, 1e-12);
  here.out = (-Math.log(sum) * sum) / steep;
  here.x = gx / steep;
  here.y = gy / steep;
  here.z = gz / steep;
  return here;
}
// from anywhere close by straight to the skin, or a little deeper
function settle(x, y, z, deep) {
  for (let i = 0; i < 5; i++) {
    const h = feel(x, y, z),
      step = clamp(h.out + deep, -0.02, 0.02);
    x -= h.x * step;
    y -= h.y * step;
    z -= h.z * step;
  }
  return [x, y, z];
}

// The sum of all pieces at every crossing of a grid. from: its corner, size: of its cells, many: crossings. All [x, y, z]
function sums(from, size, many) {
  const [nx, ny, nz] = many,
    sum = new Float32Array(nx * ny * nz);
  for (const p of PIECES) {
    const reach = Math.max(p.r0, p.r1) + 5 / p.soft, // further away it adds nothing
      cell = (v, i) => clamp(((i === 2 ? v * p.flat : v) - from[i]) / size[i], 0, many[i] - 1),
      low = p.a.map((v, i) => Math.floor(cell(Math.min(v, v + p.d[i]) - reach, i))),
      high = p.a.map((v, i) => Math.ceil(cell(Math.max(v, v + p.d[i]) + reach, i)));
    for (let k = low[2]; k <= high[2]; k++)
      for (let j = low[1]; j <= high[1]; j++)
        for (let i = low[0]; i <= high[0]; i++) {
          const away = measure(p, from[0] + i * size[0], from[1] + j * size[1], from[2] + k * size[2]);
          sum[(k * ny + j) * nx + i] += p.sign * Math.exp(-p.soft * away);
        }
  }
  return sum;
}
/*
  Lays a net over the flesh inside a box. mesh: how wide its meshes are, along x, y and z. under(x, y): how far a point
  lies under the next net: up to 0 not at all, 1 at the end of this one.
  The box is cut into small cells. Every cell that the skin runs through gets one point; where the skin crosses an
  edge of the grid, the points of the four cells around that edge make a square.
*/
function net({ box, mesh, under }) {
  const from = [box[0], box[2], box[4]],
    many = mesh.map((size, i) => Math.ceil((box[i * 2 + 1] - from[i]) / size) + 1),
    [nx, ny, nz] = many,
    sum = sums(from, mesh, many),
    at = (i, j, k) => (k * ny + j) * nx + i,
    number = new Int32Array(sum.length).fill(-1), // of the point in a cell
    points = [],
    buried = [], // how far each point lies under the next net, 0 to 1
    faces = [];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let inside = 0;
        for (let c = 0; c < 8; c++) if (sum[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))] > 1) inside++;
        if (!inside || inside === 8) continue;
        const [x, y, z] = [i, j, k].map((n, axis) => from[axis] + (n + 0.5) * mesh[axis]),
          deep = Math.max(0, under(x, y));
        if (deep > 1) continue;
        number[at(i, j, k)] = points.length;
        points.push(settle(x, y, z, TUCK * deep));
        buried.push(deep);
      }
  const square = (a, b, c, d, turned) => {
    if (Math.min(a, b, c, d) < 0) return;
    if (turned) faces.push(a, c, b, a, d, c);
    else faces.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const me = sum[at(i, j, k)] > 1,
          n = (a, b, c) => number[at(i - a, j - b, k - c)];
        if (me !== sum[at(i + 1, j, k)] > 1) square(n(0, 1, 1), n(0, 0, 1), n(0, 0, 0), n(0, 1, 0), !me);
        if (me !== sum[at(i, j + 1, k)] > 1) square(n(1, 0, 1), n(1, 0, 0), n(0, 0, 0), n(0, 0, 1), !me);
        if (me !== sum[at(i, j, k + 1)] > 1) square(n(1, 1, 0), n(0, 1, 0), n(0, 0, 0), n(1, 0, 0), !me);
      }
  return { points, buried, faces };
}

/*
  Thin legs, paws and the head need a finer net than the trunk, so there are four nets. Where two of them meet, both go
  on a little way and sink under the other one, up to TUCK metres deep. So there is neither a gap between them nor a rim.
*/
const KNEES = 0.236,
  ANKLES = 0.058,
  TUCK = 0.006,
  toHead = (x, y) => x * 0.622 + y * 0.783 - 0.7; // above 0: head
// how wide the meshes are along x, y and z, in metres: trunk, legs, paws, head
const FINE = {
  laptop: [
    [0.027, 0.0245, 0.0245],
    [0.0125, 0.03, 0.0125],
    [0.008, 0.0076, 0.0076],
    [0.0105, 0.0095, 0.0095],
  ],
  phone: [
    [0.054, 0.0375, 0.037],
    [0.0215, 0.06, 0.0215],
    [0.022, 0.0205, 0.0205],
    [0.0225, 0.0195, 0.0195],
  ],
  shadow: [
    [0.11, 0.066, 0.064],
    [0.038, 0.11, 0.038],
    [0.06, 0.05, 0.05],
    [0.06, 0.055, 0.055],
  ],
};
const nets = fine => {
  const [trunk, leg, paw, head] = FINE[fine],
    lap = 1.6 * Math.max(...trunk, leg[1]), // how far a net goes on under a finer one ...
    rim = 0.6; // ... and under a coarser one, in meshes
  return [
    {
      box: [-0.42, 0.46, KNEES - 2 * lap, 0.75, -0.17, 0.17],
      mesh: trunk,
      under: (x, y) => Math.max(KNEES - y, toHead(x, y)) / lap,
    },
    {
      box: [-0.4, 0.3, ANKLES - 2 * lap, KNEES + 3 * leg[1], -0.14, 0.14],
      mesh: leg,
      under: (x, y) => Math.max((y - KNEES) / (rim * leg[1]), (ANKLES - y) / lap),
    },
    {
      box: [-0.4, 0.3, -0.045, ANKLES + 3 * paw[1], -0.14, 0.14],
      mesh: paw,
      under: (x, y) => (y - ANKLES) / (rim * paw[1]),
    },
    {
      box: [0.27, 0.64, 0.47, 0.8, -0.13, 0.13],
      mesh: head,
      under: (x, y) => -toHead(x, y) / (rim * head[0]),
    },
  ];
};

// ------------------------------------------------------------------ what every point of the skin knows
// A bone may only pull at the skin of its neighbours: one hind paw must not drag the other one along
const FRIENDS = [
  ['blade', 'chest'],
  ['blade', 'neckLow'],
  ['blade', 'belly'],
  ['arm', 'chest'],
  ['arm', 'belly'],
  ['thigh', 'rump'],
  ['thigh', 'belly'],
  ['tail0', 'rump'],
  ['jaw', 'head'],
];
const joined = NAMES.map(a =>
  NAMES.map(b => {
    if (a === b) return true;
    const [p, q] = BONES[a],
      [r, s] = BONES[b],
      begins = (m, n) => a.startsWith(m) && b.startsWith(n);
    return q === r || p === s || FRIENDS.some(([m, n]) => begins(m, n) || begins(n, m));
  }),
);
const GRIP = 36; // how quickly a bone loses its hold on the skin, per metre

// The bones that hold a point: the strongest one, and those that are joined to it. Four at most
function heldBy(pull) {
  let best = 0;
  pull.forEach((w, i) => {
    if (w > pull[best]) best = i;
  });
  const bones = [...pull.keys()]
      .filter(i => joined[best][i])
      .sort((a, b) => pull[b] - pull[a])
      .slice(0, 4),
    sum = bones.reduce((all, i) => all + pull[i] ** 2, 0);
  return { bones, weights: bones.map(i => pull[i] ** 2 / sum) };
}
// Little light gets into corners: walk away from the skin, and see how far from it that really is. 1 in the open
function openness([x, y, z], [nx, ny, nz]) {
  const at = far => clamp(feel(x + nx * far, y + ny * far, z + nz * far).out / far, 0, 1);
  return Math.min(at(0.03), at(0.075));
}
function describe(point) {
  const [x, y, z] = point,
    h = feel(x, y, z),
    normal = [h.x, h.y, h.z],
    pull = new Float32Array(MANY),
    way = [0, 0, 0]; // where the hair points to
  let hair = 0,
    thick = 0,
    all = 0;
  for (const p of PIECES) {
    const w = Math.exp(-GRIP * Math.max(measure(p, x, y, z), -0.01));
    if (w < 0.01 || p.sign < 0) continue;
    pull[p.bone] = Math.max(pull[p.bone], w);
    const k = w * w * w,
      l = Math.sqrt(p.long);
    all += k;
    hair += p.hair * k;
    thick += Math.max(p.r0, p.r1) * k;
    for (let i = 0; i < 3; i++) way[i] += (p.d[i] / l) * k;
  }
  // the hair lies along the bone, close to the skin
  const up = way[0] * normal[0] + way[1] * normal[1] + way[2] * normal[2],
    flat = way.map((v, i) => v - normal[i] * up),
    l = Math.hypot(...flat) || 1;
  return {
    ...heldBy(pull),
    normal,
    hair: normal.map((v, i) => ((v * 0.55 + (flat[i] / l) * 0.8) * hair) / all),
    thick: thick / all,
    shade: 0.4 + 0.6 * smooth(0.1, 0.95, openness(point, normal)),
  };
}

// ------------------------------------------------------------------ the coat, laid out flat
/*
  The coat is a flat picture, like the pattern for a dog's raincoat: the spine runs along its middle, head on the
  right, and the two sides with the legs hang down above and below. One half is its left side, the other its right.
    u   metres along the spine, from the root of the tail (0) to the nose (about 1). The tail is below 0
    v   metres from the spine down the side, + on the right and - on the left
*/
const SPINE = [[-0.3, 0.478], ...['loin', 'ribs', 'neck', 'throat', 'skull', 'snout'].map(j => JOINTS[j])],
  ROUND = 0.075; // about how thick the body is around this line
const on = { u: 0, up: 0, ax: 1, ay: 0 }; // the nearest point of this line, how far we are above it, and its direction
function alongSpine(x, y) {
  let best = 1e9,
    long = 0;
  for (let i = 0; i < SPINE.length - 1; i++) {
    const [ax, ay] = SPINE[i],
      l = Math.hypot(SPINE[i + 1][0] - ax, SPINE[i + 1][1] - ay),
      dx = (SPINE[i + 1][0] - ax) / l,
      dy = (SPINE[i + 1][1] - ay) / l,
      t = clamp((x - ax) * dx + (y - ay) * dy, 0, l),
      away = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (away < best - 1e-6) {
      best = away;
      Object.assign(on, { u: long + t, up: (y - ay) * dx - (x - ax) * dy, ax: dx, ay: dy });
    }
    long += l;
  }
  return on;
}
// thick: how thick the body is there. side: which half of the coat, for points under the belly
function onCoat([x, y, z], normal, thick = ROUND, side = z < 0 ? -1 : 1) {
  const { u, up, ax, ay } = alongSpine(x, y),
    ahead = clamp(normal[0] * ax + normal[1] * ay, -1, 1), // 1: the skin faces ahead, -1: it faces back
    round = Math.atan2(Math.abs(z), up), // 0 on top of the spine, a quarter turn at the side
    above = round < Math.PI / 2,
    below = smooth(0.3, 0.9, -normal[1]) * Math.max(0, 0.06 - Math.abs(z)); // under the belly it goes on to the middle
  return [
    u + Math.asin(ahead) * Math.min(thick, ROUND),
    above ? Math.sign(z) * round * ROUND : side * ((ROUND * Math.PI) / 2 - up + below),
  ];
}
// Free places on that picture, for everything that has no fur, or is not melted from flesh. [u, v]
export const SPOTS = {
  eye: [0.68, 0.5],
  mouth: [0.76, 0.5],
  tongue: [0.84, 0.5],
  tooth: [0.92, 0.5],
  earR: [0.62, -0.34], // the outside of the ear. It is 0.11 long (u) and 0.09 wide (v)
  earL: [0.62, -0.47],
  earInside: [0.76, -0.4],
};
const TAIL_AT = -0.1; // the tail begins here on the coat, and goes on to the left

// ------------------------------------------------------------------ the whole dog
// collects points and triangles
class Hide {
  constructor() {
    for (const list of ['position', 'normal', 'uv', 'bones', 'weights', 'hair', 'shade', 'rough', 'index'])
      this[list] = [];
  }
  get count() {
    return this.position.length / 3;
  }
  // bones, weights: four of each. hair: which way it lies, as long as it is. rough: 0 wet, 1 dull
  point(position, { normal, bones, weights, hair = [0, 0, 0], shade = 1, rough = 0.92 }, uv) {
    const four = list => [0, 1, 2, 3].map(i => list[i] || 0);
    this.position.push(...position);
    this.normal.push(...normal);
    this.uv.push(...uv);
    this.bones.push(...four(bones));
    this.weights.push(...four(weights));
    this.hair.push(...hair);
    this.shade.push(shade);
    this.rough.push(rough);
    return this.count - 1;
  }
  shrink(deep) {
    this.position = this.position.map((v, i) => v - this.normal[i] * deep);
  }
  // everything that was melted from FLESH
  melted({ points, buried, faces }) {
    const all = points.map(describe),
      made = new Map();
    // where this net lies under another one, its hair must not stick out
    all.forEach((a, i) => (a.hair = a.hair.map(v => v * lerp(0.05, 1, smooth(0.3, 0, buried[i])))));
    for (let f = 0; f < faces.length; f += 3) {
      const corners = [faces[f], faces[f + 1], faces[f + 2]],
        mouth = corners.every(i => inMouth(points[i], all[i].normal)),
        side = corners.reduce((sum, i) => sum + points[i][2], 0) < 0 ? -1 : 1;
      for (const i of corners) {
        const key = i * 4 + (mouth ? 2 : side); // a point in the middle may be needed for both halves of the coat
        if (!made.has(key)) {
          const p = points[i],
            a = all[i],
            nose = Math.hypot(p[0] - NOSE[0], p[1] - NOSE[1]) < 0.0145;
          a.rough = mouth || nose ? 0.35 : 0.92;
          made.set(key, this.point(p, a, mouth ? SPOTS.mouth : onCoat(p, a.normal, a.thick, side)));
        }
        this.index.push(made.get(key));
      }
    }
    return this;
  }
  // a finished shape. about(x, y, z, u, v) => { bones, weights, uv, ... } for each of its points
  shape(shape, about) {
    const first = this.count,
      { position: P, normal: N, uv: U } = shape.attributes;
    for (let i = 0; i < P.count; i++) {
      const p = [P.getX(i), P.getY(i), P.getZ(i)],
        a = about(...p, U.getX(i), U.getY(i));
      this.point(p, { normal: [N.getX(i), N.getY(i), N.getZ(i)], ...a }, a.uv);
    }
    for (const i of shape.index.array) this.index.push(first + i);
    return this;
  }
}
export const NOSE = [0.5635, 0.6455];
// between the jaws there is no fur
function inMouth([x, y, z], [, up]) {
  if (x < 0.43 || x > 0.542 || Math.abs(z) > 0.02) return false;
  const middle = 0.618 - (x - 0.43) * 0.19; // between the upper jaw and the lower one
  return y > middle ? up < -0.45 : up > 0.35;
}

// a pipe with a changing thickness along x, closed at both ends. rings: [[x, y, thick, flat], ...]
function sausage(rings, sides) {
  const n = rings.length,
    pos = [],
    uv = [],
    idx = [];
  rings.forEach(([x, y, r, flat = 1], i) => {
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU - Math.PI; // begins below, so that the seam is not on top
      pos.push(x, y + Math.cos(a) * r, Math.sin(a) * r * flat);
      uv.push(i / (n - 1), j / sides);
      if (i === n - 1 || j === sides) continue;
      const k = i * (sides + 1) + j,
        next = k + sides + 1;
      if (rings[1][0] < rings[0][0]) idx.push(k, next, k + 1, k + 1, next, next + 1);
      else idx.push(k, k + 1, next, k + 1, next + 1, next);
    }
  });
  return surface(pos, uv, idx);
}
function surface(pos, uv, idx) {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(idx);
  shape.computeVertexNormals();
  return shape;
}
const mixed = (first, second, k) => ({ bones: [first, second], weights: [1 - k, k] });

function addTail(hide, simple) {
  const steps = simple ? 8 : 14,
    [x0, y0] = JOINTS.tail0,
    [x1, y1] = JOINTS['tail' + TAIL],
    rings = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      bushy = 0.0165 + 0.0065 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.8;
    rings.push([
      lerp(x0 + 0.03, x1 - 0.012, t),
      lerp(y0, y1, t),
      (t < 0.12 ? lerp(0.0225, bushy, t / 0.12) : bushy) *
        (t > 0.82 ? Math.sqrt(1 - ((t - 0.82) / 0.185) ** 2) : 1),
    ]);
  }
  hide.shape(sausage(rings, simple ? 5 : 10), (x, y, z, along, round) => {
    const t = clamp(((x0 - x) / (x0 - x1)) * TAIL - 0.5, -1, TAIL - 1),
      k = Math.floor(t),
      down = 0.5 - round; // 0 on top
    return {
      ...(k < 0
        ? mixed(BONE.rump, BONE.tail0, t + 1)
        : mixed(BONE['tail' + k], BONE['tail' + Math.min(TAIL - 1, k + 1)], t - k)),
      hair: [-0.8, -0.35 * Math.abs(down) * 2, z * 14].map(
        v => v * lerp(0.012, 0.024, smooth(0, 0.35, along)),
      ),
      uv: [TAIL_AT - along * 0.33, -down * 0.14],
      shade: 0.9,
    };
  });
}

// An ear is a leaf, rolled round an upright line and open to the front: first its outer side, then its inner side.
// side: 1 right, -1 left. torn: a piece of its edge is missing. rows, cols: how many squares it is made of
function earShape(side, torn, rows, cols) {
  const [rootX, rootY, rootZ] = JOINTS['earRoot' + (side > 0 ? 'R' : 'L')],
    high = 0.112,
    turn = 0.6, // it opens to the front and a little to the side
    pos = [],
    uv = [],
    idx = [];
  for (const inside of [0, 1])
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) {
        const s = i / rows, // 0 at the root, 1 at the tip
          t = (j / cols) * 2 - 1, // from -1 to 1 across the leaf
          bite = torn && t > 0.4 && s > 0.45 && s < 0.85 ? 0.45 : 1,
          wide = 0.039 * (1 - s ** 1.9) * (0.86 + 0.5 * s) * bite + 0.0015,
          bent = lerp(1.45, 0.75, s), // how far it is rolled
          r = wide / Math.sin(bent),
          thin = inside * 0.0035 * (1 - t * t) * (1 - s * 0.6), // the inner side lies this far inside
          // the back of the ear looks back and outwards
          back = r * (0.55 - Math.cos(t * bent)) + thin,
          out = r * Math.sin(t * bent);
        pos.push(
          rootX + back * Math.cos(turn) - out * Math.sin(turn) - s * 0.012,
          rootY - 0.012 + s * high,
          rootZ + side * (out * Math.cos(turn) + back * Math.sin(turn) + s * 0.026),
        );
        uv.push(s, t);
      }
  const row = cols + 1;
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++)
      for (const inside of [0, 1]) {
        const k = inside * (rows + 1) * row + i * row + j,
          two = [k, k + 1, k + row, k + 1, k + row + 1, k + row];
        idx.push(...(side > 0 === !!inside ? two.reverse() : two));
      }
  return surface(pos, uv, idx);
}
function addEar(hide, side, torn, simple) {
  const shape = simple ? earShape(side, torn, 3, 2) : earShape(side, torn, 6, 4),
    outer = shape.attributes.position.count / 2, // so many points are on its outer side
    name = side > 0 ? 'R' : 'L';
  let n = 0;
  hide.shape(shape, (x, y, z, s, t) => {
    const inside = n++ >= outer,
      [u, v] = SPOTS[inside ? 'earInside' : 'ear' + name],
      head = smooth(0.12, 0, s),
      high = smooth(0.35, 0.7, s);
    return {
      bones: [BONE.head, BONE['earLow' + name], BONE['earHigh' + name]],
      weights: [head, (1 - head) * (1 - high), (1 - head) * high],
      hair: inside ? [0, 0, 0] : [-0.004, 0.006, 0],
      uv: [u + s * 0.1, v + t * 0.04],
      shade: inside ? lerp(0.7, 1, s) : 1,
    };
  });
}

export const EYE_AT = [0.449, 0.678]; // where the eyes are, seen from the side (x, y)
const EYE = 0.0118; // how big the eyeballs are
function addFace(hide, simple) {
  const at = (bone, spot, rough, shade = 1) => ({
      ...mixed(BONE[bone], 0, 0),
      uv: SPOTS[spot],
      rough,
      shade,
    }),
    [ex, ey] = EYE_AT;
  let ez = 0.07; // from the side towards the head, until the skin is reached
  while (feel(ex, ey, ez).out > 0) ez -= 0.0005;
  for (const side of [1, -1]) {
    const eye = new THREE.SphereGeometry(EYE, simple ? 6 : 14, simple ? 4 : 10).translate(
      ex,
      ey,
      side * (ez - EYE * 0.55),
    );
    hide.shape(eye, (x, y) => ({
      ...at('head', 'eye', 0.05),
      uv: [SPOTS.eye[0] + ((x - ex) / EYE) * 0.04, SPOTS.eye[1] + ((y - ey) / EYE) * 0.04], // a round picture, 8 cm big
    }));
    if (simple) continue;
    const tooth = (x, y, up) =>
      new THREE.ConeGeometry(0.0032, 0.013, 5).rotateX(up ? 0 : Math.PI).translate(x, y, side * 0.0105);
    hide.shape(tooth(0.5395, 0.6165, false), () => at('head', 'tooth', 0.3));
    hide.shape(tooth(0.5085, 0.5815, true), () => at('jaw', 'tooth', 0.3));
  }
  const [a, b, c] = [JOINTS.tongue, JOINTS.tongueBend, JOINTS.tongueTip],
    rings = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6,
      [p, q, k] = t < 0.5 ? [a, b, t * 2] : [b, c, t * 2 - 1];
    rings.push([
      lerp(p[0], q[0], k),
      lerp(p[1], q[1], k) + 0.006,
      0.0042 * Math.sqrt(1 - t ** 4) + 0.0004,
      3 + t,
    ]);
  }
  hide.shape(sausage(rings, simple ? 4 : 8), (x, y, z, along) => ({
    bones: [BONE.tongue, BONE.tongueTip],
    weights: [1 - smooth(0.4, 0.75, along), smooth(0.4, 0.75, along)],
    uv: SPOTS.tongue,
    rough: 0.28,
    shade: lerp(0.6, 1, along),
  }));
}

/*
  A dog as plain lists of numbers: position, normal, uv (where on the coat, in metres) and so on; see Hide.
    fine   'laptop', 'phone', or 'shadow': a very simple one, only for the shadow it throws
    torn   the left ear has seen better days
*/
const bodies = {}; // both dogs have the same body, so it is melted only once
export function dogSkin(fine, torn) {
  const body = (bodies[fine] ||= nets(fine).reduce((hide, part) => hide.melted(net(part)), new Hide())),
    hide = new Hide(),
    simple = fine !== 'laptop';
  for (const list in body) hide[list] = body[list].slice();
  addTail(hide, simple);
  addEar(hide, 1, false, simple);
  addEar(hide, -1, torn, simple);
  if (fine === 'shadow')
    hide.shrink(0.007); // or the rough outline of the shadow would lie on the fine dog
  else addFace(hide, simple);
  return hide;
}
