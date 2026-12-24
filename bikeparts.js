/*
  bikeparts.js: the shapes of the bicycle, a black roadster like millions of them in India. Nothing moves in here:
  bike.js puts everything where it belongs.

  parts() gives back a list of { shape, joint, ...finish }:
    joint     what the part turns with (see JOINT). Its shape is measured from there: frame, fork and load from the hub
              of the back wheel, everything else from its own axle. x ahead, y up, z to the right, in metres
    finish    colour, rough, metal, coat (how shiny the enamel on top is), dust, rust (how much of it), dye (painted in
              the colours the player has chosen: see PAINTS in bike.js), spot (which piece of the picture it shows)
*/
import * as THREE from './three.module.min.js';
import { V, lathe, loft, rod, tube } from './shapes.js';
import { bend, shapeOf } from './parts.js';
import { TAU, lerp, smooth } from './sums.js';

export const JOINT = { frame: 0, fork: 1, back: 2, front: 3, cranks: 4, right: 5, left: 6, load: 7, flap: 8 };
export const JOINTS = 9;

// ------------------------------------------------------------------ what things are made of
export const LINE = 6; // the dye of the thin lines. 0 to 5 are bands of paint along a tube
const PAINT = { dye: 0, rough: 0.42, coat: 1, dust: 0.1, rust: 0.14 },
  GOLD_LINE = { dye: LINE, rough: 0.35, metal: 0.8 },
  CHROME = { colour: 0xb9b8b4, rough: 0.28, metal: 1, dust: 0.22, rust: 0.25 },
  RUBBER = { colour: 0x242220, rough: 0.95, dust: 0.4 },
  SIDE_WALL = { colour: 0x2a2320, rough: 0.9, dust: 0.5 },
  LEATHER = { colour: 0x7a3d1b, rough: 0.46, coat: 0.3, dust: 0.25, spot: 'leather' },
  WHITE = { colour: 0xe8e4da, rough: 0.45, coat: 0.6, dust: 0.7, rust: 0.15 },
  BRASS = { colour: 0xc79a45, rough: 0.35, metal: 0.9 },
  RED_GLASS = { colour: 0xb00c08, rough: 0.12, coat: 1 },
  GLASS = { colour: 0xfff3dc, rough: 0.08, coat: 1, metal: 0.2 },
  REFLECTOR = { colour: 0xf06a10, rough: 0.15, coat: 1 },
  BLACK = { colour: 0x1c1b1d, rough: 0.8 };

// the main points of the frame, from the hub of the back wheel
const BRACKET = [0.44, -0.05], // where the cranks turn
  SEAT = [0.265, 0.475],
  SADDLE = [0.215, 0.615],
  HEAD = [0.865, 0.525], // upper and lower end of the tube that holds the fork
  HEAD_LOW = [0.912, 0.385],
  STEM = [0.838, 0.606],
  GRIP = [0.744, 0.718, 0.281],
  FRONT = [1.06, 0],
  RACK = 0.43; // how high the carrier is
const at = ([x, y], z = 0) => [x, y, z];

// ------------------------------------------------------------------ tools
// the pieces of the picture: x, y, width, height, in parts of it. See picture() in bike.js
export const SPOTS = {
  white: [0.97, 0.97, 0, 0],
  tread: [0.01, 0.52, 0.18, 0.18],
  leather: [0.01, 0.76, 0.4, 0.23],
  jute: [0.51, 0.51, 0.4, 0.4],
  flap: [0.01, 0.01, 0.34, 0.47],
};
// a sheet of points, bent into any form: at(i, j) says where the point is. ring: its two long edges meet
function sheet(n, m, point, ring = false) {
  const pos = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      pos.push(...point(i / n, ring ? (j % m) / m : j / m));
      uv.push(j / m, i / n);
      if (i === n || j === m) continue;
      const a = i * (m + 1) + j,
        b = a + m + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = shapeOf(pos, uv, idx);
  if (ring) {
    // the first and the last point of a row are the same one, so they face the same way
    const q = g.attributes.normal;
    for (let i = 0; i <= n; i++) {
      const a = i * (m + 1),
        v = V(q.getX(a) + q.getX(a + m), q.getY(a) + q.getY(a + m), q.getZ(a) + q.getZ(a + m)).normalize();
      for (const k of [a, a + m]) q.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return g;
}
// more rings for loft() in between, on a smooth curve
const smoothed = (rings, steps) =>
  rings.flatMap((b, i) => {
    if (i === rings.length - 1) return [b];
    const a = rings[Math.max(0, i - 1)],
      c = rings[i + 1],
      d = rings[Math.min(rings.length - 1, i + 2)];
    return Array.from({ length: steps }, (_, j) => {
      const t = j / steps;
      return b.map((_, k) => {
        const p = 2 * a[k] - 5 * b[k] + 4 * c[k] - d[k],
          q = 3 * b[k] - a[k] - 3 * c[k] + d[k];
        return 0.5 * (2 * b[k] + (c[k] - a[k]) * t + p * t * t + q * t * t * t);
      });
    });
  });
const coil = (turns, r, from, to, centre) =>
  Array.from({ length: turns * 9 + 1 }, (_, i) => {
    const a = (i / 9) * TAU,
      t = i / (turns * 9);
    return centre(Math.cos(a) * r, lerp(from, to, t), Math.sin(a) * r);
  });
// the outline of a belt round two wheels: one at the cranks (radius big), one at the back hub (radius small)
function belt(big, small, n) {
  const [x, y] = BRACKET,
    way = Math.atan2(y, x),
    open = Math.acos((big - small) / Math.hypot(x, y)),
    points = [];
  for (let i = 0; i <= n; i++) {
    const a = way - open + (i / n) * 2 * open;
    points.push([x + Math.cos(a) * big, y + Math.sin(a) * big]);
  }
  for (let i = 0; i <= n; i++) {
    const a = way + open + (i / n) * (TAU - 2 * open);
    points.push([Math.cos(a) * small, Math.sin(a) * small]);
  }
  return points;
}

/*
  All parts. fine: with everything a laptop can show. Without it, for phones: fewer sides, and nothing thinner than
  a pencil except the spokes.
*/
export function parts(fine) {
  const list = [],
    more = (much, few) => (fine ? much : few),
    round = more(12, 6);
  // add(joint, finish, shape, shape, ...)
  const add = (joint, finish, ...shapes) => {
    for (const shape of shapes) list.push({ shape, joint, ...finish });
  };
  // a painted tube, cut into bands, so that it can be painted in several colours
  const painted = (joint, a, b, r, r2 = r) => {
    const A = V(...a),
      B = V(...b),
      n = Math.max(2, Math.round(A.distanceTo(B) / more(0.05, 0.1)));
    for (let i = 0; i < n; i++) {
      const p = A.clone().lerp(B, i / n),
        q = A.clone().lerp(B, (i + 1) / n);
      const g = rod(p.toArray(), q.toArray(), lerp(r, r2, i / n), lerp(r, r2, (i + 1) / n), round);
      add(joint, { ...PAINT, dye: i % 6 }, g);
    }
  };
  const both = work => [1, -1].forEach(work); // right and left

  // ---------------- frame
  const { frame, fork } = JOINT,
    T = 0.0155;
  painted(frame, at(BRACKET), at(SEAT), T);
  painted(frame, at(SEAT), at(HEAD), T);
  painted(frame, at(BRACKET), at(HEAD_LOW), T * 1.1);
  add(frame, PAINT, rod(at(HEAD_LOW), at(HEAD), T * 1.25, T * 1.25, round));
  add(frame, PAINT, rod(at(BRACKET, -0.034), at(BRACKET, 0.034), 0.024, 0.024, more(20, 8)));
  both(z => {
    painted(frame, at(BRACKET, z * 0.022), [0.3, -0.035, z * 0.04], 0.0095);
    painted(frame, [0.3, -0.035, z * 0.04], [0, 0, z * 0.062], 0.0095);
    painted(frame, [SEAT[0], SEAT[1] - 0.01, z * 0.014], [0.18, 0.31, z * 0.045], 0.008);
    painted(frame, [0.18, 0.31, z * 0.045], [0, 0, z * 0.062], 0.008);
  });
  if (fine) {
    for (const [x, y, d] of [
      [...SEAT, -0.014],
      [...HEAD, -0.014],
      [...HEAD_LOW, 0.018],
    ])
      add(
        frame,
        GOLD_LINE,
        new THREE.TorusGeometry(0.0195, 0.0016, 6, 24).rotateX(Math.PI / 2).translate(x, y + d, 0),
      );
    // two thin lines along each side of the big tubes
    for (const [a, b] of [
      [SEAT, HEAD],
      [BRACKET, HEAD_LOW],
    ]) {
      const A = V(...at(a)),
        way = V(...at(b)).sub(A),
        up = V(-way.y, way.x, 0).setLength(0.0032);
      both(z =>
        both(s => {
          const point = t =>
            A.clone()
              .addScaledVector(way, t)
              .addScaledVector(up, s)
              .setZ(z * T * 1.03)
              .toArray();
          add(frame, GOLD_LINE, rod(point(0.1), point(0.9), 0.0009, 0.0009, 4));
        }),
      );
    }
    // the badge at the front
    const badge = new THREE.SphereGeometry(0.017, 14, 10).scale(0.35, 1.45, 1);
    add(frame, BRASS, badge.translate((HEAD[0] + HEAD_LOW[0]) / 2 + 0.019, (HEAD[1] + HEAD_LOW[1]) / 2, 0));
  }

  // ---------------- saddle: wide, of leather, on two big springs
  const [sx, sy] = SADDLE;
  add(frame, CHROME, rod(at(SEAT), [sx + 0.012, sy - 0.05, 0], 0.0125, 0.0125, round));
  add(
    frame,
    LEATHER,
    loft(
      smoothed(
        [
          [-0.145, -0.022, 0, 0.008, 0.055],
          [-0.138, -0.006, 0, 0.02, 0.095],
          [-0.108, 0.007, 0, 0.028, 0.115],
          [-0.055, 0.005, 0, 0.028, 0.1],
          [0.01, -0.004, 0, 0.026, 0.056],
          [0.075, -0.006, 0, 0.024, 0.031],
          [0.13, -0.006, 0, 0.022, 0.024],
          [0.152, -0.014, 0, 0.012, 0.014],
        ].map(([x, y, z, h, w]) => [sx + x, sy + y, z, h, w]),
        more(4, 2),
      ),
      more(30, 14),
    ),
  );
  both(z => {
    const wire = [
      [-0.1, -0.02, 0.058],
      [-0.07, -0.055, 0.036],
      [0.03, -0.055, 0.018],
      [0.13, -0.02, 0.008],
    ];
    add(
      frame,
      CHROME,
      tube(
        wire.map(p => [sx + p[0], sy + p[1], z * p[2]]),
        0.0036,
        more(20, 6),
        more(8, 4),
      ),
    );
    const spring = coil(more(5, 4), 0.017, sy - 0.068, sy - 0.014, (a, y, b) => [
      sx - 0.098 + a,
      y,
      z * 0.064 + b,
    ]);
    add(frame, CHROME, tube(spring, more(0.0029, 0.004), more(120, 36), more(6, 3)));
    if (fine)
      for (const x of [-0.122, -0.088])
        add(
          frame,
          BRASS,
          new THREE.SphereGeometry(0.006, 8, 6).scale(1, 0.5, 1).translate(sx + x, sy + 0.031, z * 0.062),
        );
  });

  // ---------------- mudguards, bent round the wheels
  // from angle a to angle b; counted from the front over the top
  const gutter = (a, b, n) =>
    sheet(
      n,
      more(16, 8),
      (t, j) => {
        const over = j < 0.5, // first over it, then back below it
          s = over ? j * 4 - 1 : 3 - j * 4,
          angle = lerp(a, b, t),
          r = 0.366 + 0.02 * Math.sqrt(1 - 0.92 * s * s) - (over ? 0 : 0.0022);
        return [Math.cos(angle) * r, Math.sin(angle) * r, s * 0.034];
      },
      true,
    );
  add(frame, PAINT, gutter(0.35, 2.78, more(44, 16)));
  add(frame, WHITE, gutter(2.78, 3.02, more(6, 3)));
  add(fork, PAINT, gutter(0.75, 2.75, more(36, 13)).translate(...at(FRONT)));
  if (fine) add(frame, PAINT, new THREE.TorusGeometry(0.386, 0.004, 6, 60, 2.62).rotateZ(0.37));
  both(z => {
    if (fine)
      for (const a of [1.9, 2.7])
        add(
          frame,
          CHROME,
          rod([0, 0, z * 0.055], [Math.cos(a) * 0.37, Math.sin(a) * 0.37, z * 0.034], 0.0022, 0.0022, 5),
        );
  });
  // the tail lamp
  const [tx, ty] = [-0.388, 0.122];
  add(
    frame,
    RED_GLASS,
    new THREE.SphereGeometry(0.022, more(18, 8), more(12, 6)).scale(0.45, 1, 1).translate(tx, ty, 0),
  );
  add(
    frame,
    CHROME,
    new THREE.TorusGeometry(0.0225, 0.0032, more(8, 4), more(26, 10))
      .rotateY(Math.PI / 2)
      .translate(tx, ty, 0),
  );
  // the flap below it, with a painted flower. It swings on its upper edge
  both(side => {
    const g = new THREE.PlaneGeometry(0.1, 0.122, 1, more(6, 2))
      .translate(0, -0.061, 0)
      .rotateY((side * Math.PI) / 2);
    bend(g, p => p.set(side * 0.001 - 0.7 * p.y * p.y, p.y, p.z * lerp(0.7, 1, p.y / -0.122)));
    add(JOINT.flap, { colour: 0xffffff, rough: 0.75, spot: 'flap' }, g);
  });
  add(frame, BLACK, new THREE.BoxGeometry(0.008, 0.012, 0.078).translate(-0.376, 0.052, 0));

  // ---------------- carrier, with a sack under its clip
  both(z => {
    const side = [
      [0.215, RACK - 0.03, z * 0.028],
      [0.17, RACK, z * 0.066],
      [-0.05, RACK, z * 0.07],
      [-0.27, RACK, z * 0.066],
      [-0.3, RACK, z * 0.04],
      [-0.3, RACK, 0],
    ];
    add(frame, PAINT, tube(side, 0.0062, more(36, 12), more(8, 4)));
    for (const [x, foot] of [
      [-0.215, -0.01],
      [-0.03, 0.01],
    ])
      add(
        frame,
        PAINT,
        loft(
          [
            [x, RACK, z * 0.071, 0.0075, 0.002],
            [(x + foot) / 2, RACK / 2, z * 0.073, 0.0075, 0.002],
            [foot, 0.014, z * 0.068, 0.0075, 0.002],
          ],
          more(8, 4),
        ),
      );
    add(frame, PAINT, new THREE.BoxGeometry(0.44, 0.003, 0.016).translate(-0.065, RACK + 0.001, z * 0.03));
  });
  for (const x of [-0.24, -0.15, -0.06, 0.03, 0.12])
    add(frame, PAINT, new THREE.BoxGeometry(0.016, 0.003, 0.136).translate(x, RACK + 0.002, 0));
  const top = RACK + 0.052,
    clip = [
      [0.135, RACK + 0.012, 0.03],
      [0.06, top - 0.004, 0.036],
      [-0.14, top, 0.038],
      [-0.205, top - 0.004, 0.034],
      [-0.215, top - 0.006, 0],
    ];
  add(
    JOINT.load,
    CHROME,
    tube(
      [
        ...clip,
        ...clip
          .slice(0, -1)
          .reverse()
          .map(p => [p[0], p[1], -p[2]]),
      ],
      more(0.0036, 0.0045),
      more(50, 16),
      more(8, 4),
    ),
  );
  add(JOINT.load, { colour: 0xffffff, rough: 0.95, dust: 0.3, spot: 'jute' }, sack(fine));

  // ---------------- chain case, stand and dynamo
  const outline = new THREE.Shape(belt(0.107, 0.054, more(26, 9)).map(p => new THREE.Vector2(...p)));
  add(
    frame,
    PAINT,
    new THREE.ExtrudeGeometry(outline, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.0055,
      bevelSize: 0.0055,
      bevelSegments: more(3, 1),
      curveSegments: 1,
    }).translate(0, 0, 0.0415),
  );
  if (fine) {
    const line = belt(0.098, 0.046, 26).map(p => [...p, 0.0673]);
    add(frame, GOLD_LINE, tube([...line, line[0]], 0.0012, 130, 4));
  }
  both(z =>
    add(
      frame,
      PAINT,
      tube(
        [
          [0.005, -0.012, z * 0.088],
          [-0.1, 0.03, z * 0.092],
          [-0.325, 0.1, z * 0.076],
        ],
        0.0068,
        more(14, 5),
        more(8, 4),
      ),
    ),
  );
  add(
    frame,
    PAINT,
    tube(
      [
        [-0.325, 0.1, 0.076],
        [-0.354, 0.109, 0.055],
        [-0.354, 0.109, -0.055],
        [-0.325, 0.1, -0.076],
      ],
      0.0068,
      more(20, 6),
      more(8, 4),
    ),
  );
  const bottle = [
    [0, -0.036],
    [0.0165, -0.031],
    [0.0175, 0.01],
    [0.007, 0.026],
    [0.0098, 0.034],
    [0.0098, 0.045],
    [0, 0.046],
  ];
  add(frame, CHROME, lathe(bottle, more(18, 7)).rotateZ(0.38).translate(0.128, 0.322, -0.052));

  bars(add, both, more, fine);
  wheels(add, both, more, fine);
  cranks(add, both, more, round);
  return list;
}

// a sack of rice, pressed in by the clip
function sack(fine) {
  const high = 0.04,
    g = new THREE.BoxGeometry(0.255, high, 0.17, ...(fine ? [18, 3, 14] : [6, 2, 5])),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      edge = Math.min(1 - (Math.abs(x) / 0.1275) ** 6, 1 - (Math.abs(z) / 0.085) ** 5),
      above = y > 0 ? 1 : 0,
      lumps = above * (0.004 * Math.sin(x * 60 + z * 24) + 0.003 * Math.sin(z * 90 - x * 31)),
      pressed = above * 0.01 * Math.exp(-((Math.abs(z) - 0.037) ** 2) / 0.00012),
      hangs = 0.018 * smooth(0.066, 0.085, Math.abs(z));
    p.setXYZ(i, x - 0.085, RACK + 0.004 + high / 2 + y * (0.62 + 0.38 * edge) + lumps - pressed - hangs, z);
  }
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ fork, handlebars, brakes, lamp and bell
function bars(add, both, more, fine) {
  const { fork } = JOINT,
    [gx, gy, gz] = GRIP,
    eight = more(8, 4);
  add(
    fork,
    CHROME,
    rod(at(HEAD), at(STEM), 0.0125, 0.0125, more(14, 6)),
    rod(
      [HEAD_LOW[0] - 0.006, HEAD_LOW[1] - 0.004, -0.045],
      [HEAD_LOW[0] - 0.006, HEAD_LOW[1] - 0.004, 0.045],
      0.013,
      0.013,
      more(14, 6),
    ),
    rod(at(HEAD), [HEAD[0] - 0.005, HEAD[1] + 0.012, 0], 0.02, 0.02, more(16, 7)),
  );
  // the bar goes forwards from the stem, out, and back to the grips
  const bar = [
    [gx, gy, gz + 0.004],
    [gx + 0.07, gy + 0.004, 0.268],
    [0.845, 0.715, 0.205],
    [0.888, 0.69, 0.11],
    [0.866, 0.64, 0.035],
    [STEM[0], STEM[1] + 0.012, 0],
  ];
  add(
    fork,
    CHROME,
    tube(
      [
        ...bar,
        ...bar
          .slice(0, -1)
          .reverse()
          .map(p => [p[0], p[1], -p[2]]),
      ],
      0.0105,
      more(70, 26),
      more(12, 6),
    ),
  );
  both(z => {
    add(
      fork,
      PAINT,
      tube(
        [
          [HEAD_LOW[0], HEAD_LOW[1], z * 0.044],
          [0.955, 0.25, z * 0.048],
          [1.005, 0.1, z * 0.05],
          at(FRONT, z * 0.052),
        ],
        0.0095,
        more(18, 7),
        more(10, 5),
      ),
    );
    add(
      fork,
      BLACK,
      loft(
        [
          [gx - 0.014, gy - 0.001, z * 0.289, 0.008, 0.008],
          [gx - 0.01, gy - 0.001, z * 0.288, 0.0165, 0.0165],
          [gx + 0.045, gy + 0.002, z * 0.276, 0.017, 0.017],
          [gx + 0.08, gy + 0.004, z * 0.264, 0.016, 0.016],
          [gx + 0.098, gy + 0.004, z * 0.256, 0.0185, 0.0185],
        ],
        more(14, 7),
      ),
    );
    // the levers of the rod brakes run below the bar
    const lever = [
      [gx + 0.004, gy - 0.034, z * 0.292],
      [gx + 0.06, gy - 0.032, z * 0.276],
      [0.838, 0.668, z * 0.2],
      [0.872, 0.655, z * 0.09],
      [0.88, 0.65, z * 0.052],
      [0.905, 0.56, z * 0.026],
    ];
    add(fork, CHROME, tube(lever, 0.0046, more(44, 14), eight));
    if (fine) {
      add(fork, CHROME, rod([0.846, 0.69, z * 0.196], [0.846, 0.66, z * 0.196], 0.005, 0.005, 7));
      add(fork, CHROME, rod([0.88, 0.672, z * 0.1], [0.88, 0.642, z * 0.1], 0.005, 0.005, 7));
      add(
        fork,
        RUBBER,
        new THREE.BoxGeometry(0.03, 0.01, 0.009).rotateZ(-0.2).translate(1.03, 0.292, z * 0.0235),
      );
    }
  });
  if (fine) {
    const stirrup = [
      [1.035, 0.3, 0.03],
      [0.985, 0.345, 0.028],
      [0.972, 0.352, 0],
      [0.985, 0.345, -0.028],
      [1.035, 0.3, -0.03],
    ];
    add(
      fork,
      CHROME,
      rod([0.905, 0.56, 0], [0.972, 0.352, 0], 0.0034, 0.0034, 6),
      tube(stirrup, 0.0038, 24, 7),
    );
  }
  // lamp and bell
  const lamp = [
    [0.925, 0.01],
    [0.932, 0.032],
    [0.955, 0.045],
    [0.985, 0.049],
    [0.993, 0.052],
    [0.998, 0.047],
  ];
  add(
    fork,
    CHROME,
    loft(
      lamp.map(([x, r]) => [x, 0.5, 0, r, r]),
      more(26, 12),
    ),
    rod([0.88, 0.47, 0], [0.945, 0.468, 0], 0.007, 0.007, eight),
  );
  const pane = new THREE.SphereGeometry(0.046, more(22, 10), more(8, 3), 0, TAU, 0, 0.9);
  add(
    fork,
    GLASS,
    pane
      .scale(1, 0.55, 1)
      .rotateZ(-Math.PI / 2)
      .translate(0.979, 0.5, 0),
  );
  add(
    fork,
    CHROME,
    new THREE.SphereGeometry(0.027, more(20, 9), more(9, 4), 0, TAU, 0, Math.PI / 2).translate(
      0.872,
      0.712,
      0.135,
    ),
  );
}

// ------------------------------------------------------------------ wheels. The spokes are drawn apart: see bike.js
// points: [radius, half the width]
const ring = (points, n) => lathe(points, n).rotateX(Math.PI / 2),
  mirrored = points => points.map(([r, w]) => [r, -w]).reverse();
function wheels(add, both, more, fine) {
  const n = more(90, 30),
    wall = more(
      [
        [0.3075, 0.015],
        [0.313, 0.0184],
        [0.32, 0.02],
        [0.3268, 0.0192],
      ],
      [
        [0.3075, 0.015],
        [0.32, 0.02],
        [0.328, 0.019],
      ],
    ),
    tread = more(
      [
        [0.3268, 0.0192],
        [0.3335, 0.016],
        [0.338, 0.01],
        [0.34, 0.0034],
      ],
      [
        [0.328, 0.019],
        [0.336, 0.012],
      ],
    ),
    rim = more(
      [
        [0.3085, -0.0148],
        [0.31, -0.0172],
        [0.306, -0.0184],
        [0.2985, -0.0176],
        [0.293, -0.012],
        [0.2915, -0.005],
        [0.294, 0],
      ],
      [
        [0.31, -0.016],
        [0.297, -0.018],
        [0.292, 0],
      ],
    );
  for (const joint of [JOINT.back, JOINT.front]) {
    const rubber = ring([...tread, ...(fine ? [] : [[0.34, 0]]), ...mirrored(tread)], n);
    add(joint, { ...RUBBER, spot: 'tread', often: n }, rubber);
    add(joint, SIDE_WALL, ring(wall, n), ring(mirrored(wall), n));
    add(joint, CHROME, ring([...rim, ...mirrored(rim).slice(1)], n));
    // the hub
    add(
      joint,
      CHROME,
      rod([0, 0, -0.045], [0, 0, 0.045], 0.0125, 0.0125, more(14, 6)),
      rod([0, 0, -0.07], [0, 0, 0.07], 0.005, 0.005, more(8, 4)),
    );
    const flange = more(
      [
        [0.0125, 0.036],
        [0.027, 0.036],
        [0.027, 0.033],
        [0.0125, 0.031],
      ],
      [
        [0.0125, 0.037],
        [0.026, 0.0345],
        [0.0125, 0.032],
      ],
    );
    both(z => add(joint, CHROME, ring(z > 0 ? flange : mirrored(flange), more(24, 8))));
    if (fine)
      add(
        joint,
        RUBBER,
        rod(
          [Math.cos(2) * 0.29, Math.sin(2) * 0.29, 0],
          [Math.cos(2) * 0.255, Math.sin(2) * 0.255, 0],
          0.0035,
          0.0035,
          6,
        ),
      );
  }
}
// 36 spokes for each wheel, and two orange reflectors between them
export function spokes(fine) {
  const list = [];
  for (const joint of [JOINT.back, JOINT.front]) {
    for (let i = 0; i < 36; i++) {
      const z = i % 2 ? 1 : -1,
        a = (i / 36) * TAU,
        h = a + (i % 4 < 2 ? 1 : -1) * 1.15; // they cross on their way from the hub to the rim
      const from = [Math.cos(h) * 0.021, Math.sin(h) * 0.021, z * 0.034],
        to = [Math.cos(a) * 0.293, Math.sin(a) * 0.293, z * 0.003];
      list.push({ shape: rod(from, to, 0.0013, 0.0013, fine ? 5 : 3), joint, ...CHROME, rust: 0.05 });
      if (fine) {
        const nipple = rod(
          [Math.cos(a) * 0.284, Math.sin(a) * 0.284, z * 0.0035],
          [Math.cos(a) * 0.2945, Math.sin(a) * 0.2945, z * 0.002],
          0.0022,
          0.0022,
          5,
        );
        list.push({ shape: nipple, joint, ...BRASS });
      }
    }
    for (const a of [0.6, 0.6 + Math.PI])
      list.push({
        shape: new THREE.BoxGeometry(0.034, 0.075, 0.007).translate(0.2, 0, 0).rotateZ(a),
        joint,
        ...REFLECTOR,
      });
  }
  return list;
}

// ------------------------------------------------------------------ cranks and pedals
export const CRANK = 0.165;
function cranks(add, both, more, round) {
  const joint = JOINT.cranks;
  add(joint, CHROME, rod([0, 0, -0.08], [0, 0, 0.08], 0.0095, 0.0095, round));
  add(
    joint,
    CHROME,
    new THREE.CylinderGeometry(0.03, 0.034, 0.005, more(24, 10)).rotateX(Math.PI / 2).translate(0, 0, 0.069),
  );
  both(z =>
    add(
      joint,
      CHROME,
      loft(
        [
          [0, 0, z * 0.076, 0.0135, 0.006],
          [0, z * CRANK * 0.5, z * 0.083, 0.0105, 0.006],
          [0, z * CRANK, z * 0.088, 0.0125, 0.006],
        ],
        more(12, 6),
      ),
    ),
  );
  for (const [pedal, z] of [
    [JOINT.right, 1],
    [JOINT.left, -1],
  ]) {
    both(s => {
      add(pedal, RUBBER, new THREE.BoxGeometry(0.03, 0.02, 0.08).translate(s * 0.027, 0, 0));
      add(pedal, REFLECTOR, new THREE.BoxGeometry(0.003, 0.013, 0.052).translate(s * 0.043, 0, 0));
      if (round > 6)
        add(pedal, CHROME, new THREE.BoxGeometry(0.088, 0.006, 0.004).translate(0, 0, s * 0.042));
    });
    add(pedal, CHROME, rod([0, 0, z * -0.052], [0, 0, z * 0.044], 0.006, 0.006, round));
  }
}
export const HUBS = { bracket: BRACKET, front: FRONT, flap: [-0.379, 0.05] };
