/*
  birdparts.js: the shapes of the flamingo. Nothing moves in here: bird.js puts everything where it belongs.

    skin()        everything smooth, as one shape: body, neck, head, bill, eyes, legs, and the arms inside the wings.
                  Every point hangs on one or two joints, like skin on a skeleton (see JOINT)
    ribbons()     long loose feathers that follow the back and hang over the tail: the cape(), the foldedEnds() of the
                  wings
    bodyFeathers() tailFeathers()   lists of single feathers, each with the place where it lies

  Coordinates of the body: x along the back towards the neck, y up, z to the right, counted from its middle, in metres.
*/
import * as THREE from './three.module.min.js';
import { V, loft } from './shapes.js';
import { BIRD } from './skeleton.js';
import { FLAT } from './plumage.js';
import { TAU, clamp, ease, hash, lerp, smooth } from './sums.js';

// the joints that the skin hangs on. Two lists: right, left
export const NECKS = BIRD.points - 1; // the neck has one joint between every two points of its curve
export const JOINT = {
  body: 0,
  root: 1, // where the neck grows out of the body
  head: 2,
  jaw: 3,
  lids: 4,
  tail: 5,
  fold: 6,
  leg: [
    [7, 8, 9],
    [10, 11, 12],
  ], // thigh, shin, foot
  wing: [
    [13, 14, 15],
    [16, 17, 18],
  ], // upper arm, forearm, hand
  neck: 19,
};
export const JOINTS = JOINT.neck + NECKS;

// ------------------------------------------------------------------ the body
// from the tail (0) to the breast (1): [where, height of its middle, half its height, half its width].
// It is a drop, deepest at the shoulders
const OUTLINE = [
  [0, 0.004, 0.03, 0.038],
  [0.1, -0.002, 0.068, 0.064],
  [0.25, -0.012, 0.112, 0.096],
  [0.45, -0.022, 0.147, 0.124],
  [0.65, -0.022, 0.16, 0.136],
  [0.8, -0.008, 0.143, 0.124],
  [0.92, 0.014, 0.096, 0.086],
  [1, 0.03, 0.014, 0.014],
];
const LONG = 0.625, // the body
  REAR = -0.36;
// a smooth curve through the outline: [x, y, half its height, half its width] at the place t
function bodyAt(t) {
  t = clamp(t, 0, 1);
  let i = 0;
  while (i < OUTLINE.length - 2 && OUTLINE[i + 1][0] < t) i++;
  const before = OUTLINE[Math.max(0, i - 1)],
    a = OUTLINE[i],
    b = OUTLINE[i + 1],
    after = OUTLINE[Math.min(OUTLINE.length - 1, i + 2)],
    h = b[0] - a[0],
    u = (t - a[0]) / h,
    u2 = u * u,
    u3 = u2 * u;
  const curve = k => {
    const from = ((b[k] - before[k]) / (b[0] - before[0] || 1)) * h,
      to = ((after[k] - a[k]) / (after[0] - a[0] || 1)) * h;
    return (
      a[k] * (2 * u3 - 3 * u2 + 1) + from * (u3 - 2 * u2 + u) + b[k] * (3 * u2 - 2 * u3) + to * (u3 - u2)
    );
  };
  return [REAR + LONG * t, curve(1), Math.max(0.004, curve(2)), Math.max(0.004, curve(3))];
}
// a point of its surface. a: the angle round it, 0 = right, a quarter turn = top
const onSurface = (t, a) => {
  const [x, y, h, w] = bodyAt(t);
  return V(x, y + Math.sin(a) * h, Math.cos(a) * w);
};
// which way is out, forwards and round, at a point of the surface
function frameAt(t, a) {
  const ahead = onSurface(Math.min(1, t + 0.01), a)
      .sub(onSurface(Math.max(0, t - 0.01), a))
      .normalize(),
    round = onSurface(t, a + 0.02)
      .sub(onSurface(t, a - 0.02))
      .normalize(),
    out = ahead.clone().cross(round).normalize(),
    at = onSurface(t, a);
  if (out.dot(V(0, at.y - bodyAt(t)[1], at.z)) < 0) out.negate();
  return { at, ahead, round, out };
}

// ------------------------------------------------------------------ single feathers
// one feather: its root at 0, pointing along +y, one long and one wide. cup: how hollow it is, curl: how much its tip bends
export function featherShape(across, along, curl, cup) {
  const g = new THREE.PlaneGeometry(1, 1, across, along).translate(0, 0.5, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getX(i) ** 2) * cup - p.getY(i) ** 2 * curl);
  g.computeVertexNormals();
  return g;
}
const side = V(0, 0, 0),
  face = V(0, 0, 0),
  way = V(0, 0, 0);
// Write the 16 numbers of a matrix into "to", from place k on, that lays a feather at a point: along dir, with its
// upper face towards up
export function lay(to, k, at, dir, up, wide, long) {
  way.copy(dir).normalize();
  side.crossVectors(way, up).normalize();
  face.crossVectors(side, way);
  to[k] = side.x * wide;
  to[k + 1] = side.y * wide;
  to[k + 2] = side.z * wide;
  to[k + 4] = way.x * long;
  to[k + 5] = way.y * long;
  to[k + 6] = way.z * long;
  to[k + 8] = face.x * long;
  to[k + 9] = face.y * long;
  to[k + 10] = face.z * long;
  to[k + 12] = at.x;
  to[k + 13] = at.y;
  to[k + 14] = at.z;
  to[k + 3] = to[k + 7] = to[k + 11] = 0;
  to[k + 15] = 1;
}

// about a thousand small ones, like roof tiles. The cape covers the back, so none are needed there
export function bodyFeathers() {
  const list = [],
    rows = 34;
  let n = 0;
  for (let row = 0; row < rows; row++) {
    const t = 0.015 + (0.965 * row) / (rows - 1),
      [, , h, w] = bodyAt(t),
      many = Math.max(6, Math.round(((h + w) * Math.PI) / 0.022));
    for (let j = 0; j < many; j++) {
      n++;
      const a = ((j + (row % 2) / 2 + (hash(n) - 0.5) * 0.35) / many) * TAU,
        fromTop = Math.abs((a % TAU) - TAU / 4);
      if (t > 0.24 && t < 0.8 && Math.min(fromTop, TAU - fromTop) < 0.98) continue;
      const { at, ahead, round, out } = frameAt(clamp(t + (hash(n + 7e3) - 0.5) * 0.018, 0.01, 0.99), a),
        dir = ahead
          .negate()
          .addScaledVector(out, 0.05 + 0.05 * hash(n + 31)) // the tip lifts a little
          .addScaledVector(round, (hash(n + 57) - 0.5) * 0.34),
        long = t < 0.1 ? 0.075 : lerp(0.105, 0.052, t) * (0.75 + 0.5 * hash(n + 5));
      list.push({
        at: at.addScaledVector(out, -0.004),
        dir,
        up: out,
        wide: long * 0.36,
        long,
        tone:
          0.18 + 0.26 * Math.max(0, Math.sin(a)) * t + 0.3 * smooth(0.72, 1, t) + (hash(n + 3) - 0.5) * 0.1,
        own: hash(n + 11),
      });
    }
  }
  return list;
}

// the tail: twelve firm feathers, and shorter ones above and below that close the gap to the body.
// Counted from ROOT, where it turns
export const TAIL_ROOT = V(-0.3, 0.02, 0);
export function tailFeathers() {
  const list = [],
    add = (at, dir, up, wide, long, tone) =>
      list.push({ at: at.sub(TAIL_ROOT), dir, up, wide, long, tone, own: hash(list.length + 60) });
  for (let i = 0; i < 12; i++) {
    const f = i / 5.5 - 1,
      a = f * 0.13;
    add(
      V(-0.312, 0.04 - 0.01 * Math.abs(f) - 0.006 * f * f, f * 0.024),
      V(-Math.cos(a), -0.2 - 0.1 * f * f, Math.sin(a)),
      V(-0.15, 1, f * 0.75),
      0.03,
      (0.16 - 0.034 * f * f) * (0.96 + 0.08 * hash(i + 3)),
      0.44 + (i % 3) * 0.08,
    );
  }
  for (let i = 0; i < 15; i++) {
    const f = i / 7 - 1,
      a = f * 0.26;
    add(
      V(-0.288 + 0.02 * (i % 2), 0.055 - 0.03 * f * f + 0.003 * (i % 2), f * 0.042),
      V(-Math.cos(a), -0.18, Math.sin(a)),
      V(-0.1, 1, f * 0.7),
      0.03,
      0.1 * (0.85 + 0.3 * hash(i + 21)),
      0.34 + 0.22 * hash(i + 44),
    );
    add(
      V(-0.285, -0.03 + 0.02 * f * f, f * 0.04),
      V(-Math.cos(a), 0.05, Math.sin(a)),
      V(0.1, -1, f * 0.6),
      0.036,
      0.11,
      0.24,
    );
  }
  return list;
}

// ------------------------------------------------------------------ long loose feathers
/*
  Each one is a ribbon. It starts on the back, follows the body backwards, and where the body ends it hangs over.
    from     where its root is (0 tail, 1 breast)      angle   how far down the side, 0 = the middle of the back
    s        1 right, -1 left                          lift    how far above the body it lies
    droop    how much it hangs down behind             tone, tip   its tone at the root and at the tip
*/
export function ribbons(list, pieces) {
  const pos = [],
    nor = [],
    uv = [],
    kind = [],
    loose = [],
    idx = [];
  for (const { from, angle, s, long, wide, tone, tip = tone, dark = 0, lift, droop } of list) {
    const own = hash(pos.length / 3 + 3),
      start = pos.length / 3,
      step = long / pieces;
    let t = from,
      dir,
      up = V(0, 1, 0),
      last = null;
    for (let i = 0; i <= pieces; i++) {
      const u = i / pieces;
      let at;
      if (t > 0.1) {
        const f = frameAt(t, TAU / 4 - s * (angle + 0.1 * u));
        up = f.out;
        at = f.at.addScaledVector(up, lift + 0.004 * u * u);
        dir = f.ahead.negate();
        t -= step / LONG / Math.max(0.6, Math.abs(dir.x));
      } else {
        dir.y -= ((droop * step) / long) * 1.6;
        dir.normalize();
        at = last.clone().addScaledVector(dir, step);
        up = V(dir.y, -dir.x, 0)
          .normalize()
          .multiplyScalar(dir.x < 0 ? 1 : -1)
          .lerp(V(0, 0.25, s), 0.35 * Math.sin(angle))
          .normalize();
      }
      const right = dir.clone().cross(up).normalize(),
        out = right.clone().cross(dir).normalize();
      for (const x of [-1, 0, 1]) {
        const q = at
            .clone()
            .addScaledVector(right, x * wide * 0.5)
            .addScaledVector(out, -x * x * wide * 0.1),
          n = out
            .clone()
            .addScaledVector(right, x * 0.35)
            .normalize();
        pos.push(q.x, q.y, q.z);
        nor.push(n.x, n.y, n.z);
        uv.push((x + 1) / 2, u);
        kind.push(lerp(tone, tip, u), dark, own);
        loose.push(u * u);
      }
      if (i < pieces)
        for (const j of [0, 1]) {
          const a = start + i * 3 + j;
          idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
        }
      last = at;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 3));
  g.setAttribute('aLoose', new THREE.Float32BufferAttribute(loose, 1));
  g.setIndex(idx);
  return g;
}
// a cape of pale feathers over the back, in rows from the tail to the neck. many: 1 all of them, 0.6 for phones
export function cape(many = 1) {
  const list = [];
  let n = 0;
  const dice = () => hash(++n * 7 + 5);
  const row = (count, from, [first, last], long, wide, tone, tip, lift, droop) => {
    count = Math.round(count * many);
    for (const s of [1, -1])
      for (let i = 0; i < count; i++) {
        const f = (i + (dice() - 0.5) * 0.5) / (count - 1),
          angle = lerp(first, last, f);
        list.push({
          s,
          angle,
          droop,
          from: from + (dice() - 0.5) * 0.05,
          long: lerp(...long, f) * (0.86 + 0.28 * dice()),
          wide: (wide * (0.85 + 0.3 * dice())) / many,
          tone: tone + (dice() - 0.5) * 0.14,
          tip: tip + (dice() - 0.5) * 0.14,
          // its outer edge lies over the folded wing
          lift: lift + 0.003 * (1 - f) + 0.0015 * dice() + 0.009 * smooth(0.6, 1, angle),
        });
      }
  };
  row(5, 0.2, [0.25, 0.95], [0.115, 0.115], 0.036, 0.42, 0.55, 0.003, 0.1); // over the root of the tail
  row(13, 0.44, [0.1, 1.25], [0.27, 0.22], 0.034, 0.25, 0.44, 0.005, 0.55); // the longest, hanging over the tail
  row(13, 0.6, [0.06, 1.2], [0.24, 0.19], 0.032, 0.28, 0.32, 0.008, 0.35);
  row(13, 0.74, [0.05, 1.15], [0.17, 0.17], 0.029, 0.4, 0.3, 0.011, 0.2);
  row(12, 0.86, [0.05, 1.2], [0.11, 0.11], 0.025, 0.47, 0.4, 0.013, 0.1); // where the neck begins
  return list;
}
// the ends of the folded wings: crimson, and just below them the black tips
export function foldedEnds(broad = 1) {
  const list = [];
  let n = 900;
  const dice = () => hash(++n * 7 + 5);
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++)
      list.push({
        from: 0.3 + (dice() - 0.5) * 0.04,
        angle: 1.05 + i * 0.1,
        s,
        long: 0.27 + 0.03 * dice(),
        wide: 0.03 * broad,
        tone: 0.7,
        dark: 1,
        lift: 0.006,
        droop: 0.55,
      });
    for (let i = 0; i < 8; i++)
      list.push({
        from: 0.36 + (dice() - 0.5) * 0.05,
        angle: 0.8 + i * 0.085,
        s,
        long: 0.25 + 0.05 * dice(),
        wide: 0.026 * broad,
        tone: 0.8,
        tip: 1,
        lift: 0.009 - i * 0.0004,
        droop: 0.62,
      });
  }
  return list;
}

// ------------------------------------------------------------------ the head
const ROSE = [0.8, 0.27, 0.19],
  PALE = [0.8, 0.55, 0.42],
  INK = [0.012, 0.011, 0.012];
// [x, y, half its height, half its width], from the back of the head to the root of the bill
const SKULL = [
  [-0.06, -0.018, 0.022, 0.019],
  [-0.048, -0.01, 0.03, 0.0265],
  [-0.028, 0.0, 0.037, 0.0315],
  [-0.004, 0.004, 0.0385, 0.032],
  [0.02, 0.001, 0.035, 0.0285],
  [0.04, -0.006, 0.0285, 0.0225],
  [0.052, -0.011, 0.0235, 0.018],
];
// the line where the bill closes, from the corner of the mouth to the tip. It bends down at four tenths of its length
const GAPE = [
  [0.036, -0.019],
  [0.056, -0.0235],
  [0.076, -0.031],
  [0.094, -0.043],
  [0.107, -0.059],
  [0.115, -0.078],
  [0.1185, -0.097],
  [0.117, -0.112],
];
// half of the bill, above (1) or below (-1) that line. The upper half is a thin lid, the lower one a deep trough
const UPPER = [
    [0.019, 0.0155, 0.0125, 0.0108, 0.0098, 0.0085, 0.0062, 0.0024],
    [0.0165, 0.0165, 0.0158, 0.0152, 0.014, 0.0118, 0.0082, 0.0028],
  ],
  LOWER = [
    [0.009, 0.013, 0.0165, 0.018, 0.0162, 0.0128, 0.0082, 0.0024],
    [0.015, 0.016, 0.0166, 0.0164, 0.0148, 0.012, 0.0078, 0.0024],
  ];
function billRings([high, wide], above) {
  return GAPE.map(([x, y], i) => {
    const next = GAPE[Math.min(7, i + 1)],
      last = GAPE[Math.max(0, i - 1)],
      l = Math.hypot(next[0] - last[0], next[1] - last[1]),
      up = [-(next[1] - last[1]) / l, (next[0] - last[0]) / l];
    return [
      x + up[0] * high[i] * above,
      y + up[1] * high[i] * above,
      0,
      high[i] + 0.001,
      wide[i],
      ...(i < 2 ? PALE : i < 4 ? ROSE : INK),
    ];
  });
}
// more rings in between, on a smooth curve. The black tip of the bill begins with a sharp edge
function finer(rings, steps) {
  const all = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[Math.max(0, i - 1)],
      b = rings[i],
      c = rings[i + 1],
      d = rings[Math.min(rings.length - 1, i + 2)];
    for (let j = 0; j < steps; j++) {
      const t = j / steps,
        sharp = ease(clamp((t - 0.3) / 0.3, 0, 1));
      all.push(
        b.map((_, k) => {
          if (k > 4) return lerp(b[k], c[k], b[k] - c[k] > 0.1 && c[k] < 0.02 ? sharp : ease(t));
          const p = 2 * a[k] - 5 * b[k] + 4 * c[k] - d[k],
            q = 3 * b[k] - a[k] - 3 * c[k] + d[k];
          return 0.5 * (2 * b[k] + (c[k] - a[k]) * t + p * t * t + q * t * t * t);
        }),
      );
    }
  }
  all.push(rings[rings.length - 1]);
  return all;
}

// ------------------------------------------------------------------ the foot: three toes with claws and the skin between them
function footShapes() {
  const toes = [-0.5, 0, 0.5].map((a, i) => [Math.cos(a) * (i === 1 ? 0.098 : 0.088), Math.sin(a) * 0.088]),
    web = [];
  for (let i = 0; i < 2; i++) {
    const between = [(toes[i][0] + toes[i + 1][0]) / 2, (toes[i][1] + toes[i + 1][1]) / 2],
      at = (toe, r, y) => [toe[0] * r, y, toe[1] * r];
    for (let k = 0; k < 4; k++) {
      const [r0, r1] = [k / 4, (k + 1) / 4],
        a = r => at(toes[i], r * 0.95, 0.003),
        b = r => at(between, r * 0.88, 0.001),
        c = r => at(toes[i + 1], r * 0.95, 0.003);
      web.push(...a(r0), ...a(r1), ...b(r1), ...a(r0), ...b(r1), ...b(r0));
      web.push(...b(r0), ...b(r1), ...c(r1), ...b(r0), ...c(r1), ...c(r0));
    }
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(web, 3));
  skin.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((web.length / 3) * 2), 2));
  skin.computeVertexNormals();
  const under = skin.clone().scale(1, -1, 1); // the same from below
  const cone = (toe, rs, thick) =>
    loft(
      rs.map((r, i) => [toe[0] * r, thick[i] + 0.002, toe[1] * r, thick[i], thick[i]]),
      7,
    );
  return {
    web: [skin, under],
    toes: [...toes, [-0.022, 0.004]].map(t => cone(t, [0, 0.3, 0.62, 0.96], [0.0085, 0.007, 0.006, 0.0042])),
    claws: toes.map(t => cone(t, [0.94, 1.08], [0.0036, 0.0006])),
  };
}

// ------------------------------------------------------------------ the skin
/*
  A part of the skin:
    shape    in the coordinates of its joint
    joint    which one, or a function (index of a point) => [[joint, how much], [joint, how much]]
    tone     covered in down of this tone (see plumage.js); strands: how long, in metres; lies: which way
    colour   or bare, in this colour (red, green, blue), or in the colours of the shape; leg: tinted like the legs
    rows     only for phones: how often the picture of small feathers repeats along it
*/
function parts(fine) {
  const list = [],
    more = (rough, coarse) => (fine ? rough : coarse),
    add = (shape, joint, what) => list.push({ shape, joint, strands: 0, lies: [0, 0, 0], rows: 4, ...what });

  // body
  const rings = more(26, 14);
  add(
    loft(
      Array.from({ length: rings + 1 }, (_, i) => {
        const [x, y, h, w] = bodyAt(i / rings);
        return [x, y, 0, h * 0.97, w * 0.97];
      }),
      more(28, 14),
    ),
    JOINT.body,
    { tone: 0.22, lies: [-1, 0, 0], rows: 3 },
  );
  add(neckShape(more(72, 34), more(18, 9)), (i, rings) => neckJoints(i, more(18, 9), rings), {
    toneAt: (x, y) => 0.4 + 0.34 * smooth(0.02, 0.45, y / BIRD.neck),
    strands: 0.009,
    lies: [0, -1, 0],
    rows: 8.5,
  });

  // head
  const flat = r => [r[0], r[1], 0, r[2], r[3]];
  const skull = loft(finer(SKULL.map(flat), more(5, 2)), more(24, 12)),
    uv = skull.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 1.1);
  add(skull, JOINT.head, { tone: 0.72, strands: 0.0038, lies: [-1, -0.2, 0], head: 1, rows: 12 });
  for (const [half, above, joint] of [
    [UPPER, 1, JOINT.head],
    [LOWER, -1, JOINT.jaw],
  ])
    add(loft(finer(billRings(half, above), more(5, 2)), more(18, 9)), joint, { rough: 0.36 });
  for (const s of [1, -1]) {
    const eye = new THREE.Matrix4()
      .makeRotationFromEuler(new THREE.Euler(s * -0.12, s * 0.22, 0, 'YXZ'))
      .setPosition(0.0175, 0.01, s * 0.0262);
    const ball = (r, squeeze, out, colour, rough, joint = JOINT.head, leg = false) =>
      add(
        new THREE.SphereGeometry(r, more(20, 10), more(14, 7))
          .scale(1, 1, squeeze)
          .translate(0, 0, s * out)
          .applyMatrix4(eye),
        joint,
        { colour, rough, leg },
      );
    ball(0.0082, 1, 0, [0.89, 0.72, 0.26], 0.12);
    ball(0.0046, 0.55, 0.006, [0.002, 0.002, 0.003], 0.03);
    ball(0.0092, 1, 0, [1, 1, 1], 0.5, JOINT.lids, true);
    add(
      new THREE.TorusGeometry(0.0078, 0.0013, more(8, 5), more(28, 12))
        .translate(0, 0, s * 0.0032)
        .applyMatrix4(eye),
      JOINT.head,
      { colour: [0.93, 0.74, 0.67], rough: 0.4, leg: true },
    );
    add(
      new THREE.SphereGeometry(1, 10, 6)
        .scale(0.0085, 0.0014, 0.001)
        .rotateZ(-0.36)
        .translate(0.066, -0.013, s * 0.0158),
      JOINT.head,
      { colour: INK, rough: 0.6 },
    ); // the slit of the nostril
  }

  // legs: feathered above, scaly below, with the big ankle joint that bends backwards
  const along = (rings, long, sides) =>
    loft(
      rings.map(([y, h, w]) => [0, y * long, 0, h, w]),
      sides,
    );
  const foot = footShapes(),
    leg = { colour: [1, 1, 1], leg: true, rough: 0.46 };
  for (const [thigh, shin, toes] of JOINT.leg) {
    const sides = more(14, 8);
    add(
      along(
        [
          [-0.16, 0.012, 0.01],
          [-0.06, 0.05, 0.036],
          [0.06, 0.047, 0.034],
          [0.18, 0.027, 0.023],
          [0.36, 0.0125, 0.0125],
          [0.44, 0.0095, 0.0095],
        ],
        BIRD.thigh,
        sides,
      ),
      thigh,
      { tone: 0.25, strands: 0.0038, lies: [0, 1, 0], rows: 9 },
    );
    add(
      along(
        [
          [0.34, 0.0092, 0.0092],
          [0.9, 0.0085, 0.0085],
          [1, 0.0125, 0.0125],
        ],
        BIRD.thigh,
        sides,
      ),
      thigh,
      leg,
    );
    add(
      along(
        [
          [0, 0.0135, 0.013],
          [0.04, 0.0115, 0.0105],
          [0.12, 0.0082, 0.0078],
          [0.9, 0.0078, 0.0074],
          [1, 0.011, 0.0095],
        ],
        BIRD.shin,
        sides,
      ),
      shin,
      leg,
    );
    add(new THREE.SphereGeometry(1, more(16, 9), more(12, 6)).scale(0.0165, 0.026, 0.0125), shin, {
      ...leg,
      colour: [0.92, 0.72, 0.7],
      plain: true,
    });
    const drop = g => g.clone().translate(0, -0.02, 0); // from the joint down to the pedal
    for (const g of foot.web) add(drop(g), toes, { ...leg, colour: [0.86, 0.74, 0.74], rough: 0.5 });
    for (const g of foot.toes) add(drop(g), toes, { ...leg, plain: true });
    for (const g of foot.claws) add(drop(g), toes, { colour: INK, rough: 0.5 });
  }

  // the arms inside the wings. The end of the hand is a rounded mitt that covers the grip
  const bone = [
      [-0.02, 0.02, 0.024],
      [0.2, 0.026, 0.03],
      [0.7, 0.021, 0.024],
      [1.03, 0.016, 0.018],
    ],
    mitt = [
      [-0.02, 0.019, 0.022],
      [0.2, 0.025, 0.03],
      [0.62, 0.021, 0.025],
      [0.82, 0.024, 0.029],
      [0.94, 0.027, 0.032],
      [1.03, 0.024, 0.028],
      [1.08, 0.012, 0.014],
    ];
  for (const [upper, fore, hand] of JOINT.wing) {
    const sides = more(12, 8),
      sleeve = { tone: 0.8, lies: [0, 1, 0], rows: 6 };
    add(along(bone, BIRD.arm, sides), upper, sleeve);
    add(along(bone, BIRD.fore, sides), fore, sleeve);
    add(along(mitt, BIRD.hand, sides), hand, sleeve);
  }
  return list;
}

// The neck, stretched out along y, its lower end in the chest. y = 0 is where it leaves the body
const INSIDE = 0.1; // it begins this far inside the body, in parts of its length
const thick = v =>
  (0.0228 + 0.01 * (1 - v) + 0.07 * Math.min(1, 1 - v) ** 4.2) * lerp(0.6, 1, smooth(-INSIDE, 0, v));
function neckShape(rings, sides) {
  const pos = [],
    nor = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= rings; i++) {
    const v = lerp(-INSIDE, 1, i / rings),
      r = thick(v),
      slope = (thick(v + 0.005) - thick(v - 0.005)) / 0.01 / BIRD.neck;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU,
        n = V(-Math.sin(a), -slope, Math.cos(a)).normalize();
      pos.push(-Math.sin(a) * r, v * BIRD.neck, Math.cos(a) * r * 0.94);
      nor.push(n.x, n.y, n.z);
      uv.push(j / sides, v);
      if (i === rings || j === sides) continue;
      const k = i * (sides + 1) + j,
        above = k + sides + 1;
      idx.push(k, above, k + 1, k + 1, above, above + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.userData.rings = rings;
  return g;
}
// Every point of the neck hangs on the two joints nearest to it, and at its foot also on the body
function neckJoints(i, sides, rings) {
  const v = lerp(-INSIDE, 1, Math.floor(i / (sides + 1)) / rings),
    body = smooth(0.07, -0.06, v);
  if (body > 0)
    return [
      [JOINT.root, body],
      [JOINT.neck, 1 - body],
    ];
  const u = clamp(v * NECKS - 0.5, 0, NECKS - 1),
    k = Math.min(NECKS - 2, Math.floor(u));
  return [
    [JOINT.neck + k, 1 - (u - k)],
    [JOINT.neck + k + 1, u - k],
  ];
}

/*
  All parts in one shape, or in two: { down, bare }, for the two materials of a laptop.
  phone: only one, with colours by point, and one picture for everything (see flatFeathers in plumage.js).
  What is needed to work out the colours again, when the bird turns pinker, is kept in userData.
*/
export function skin(phone) {
  const all = parts(!phone);
  if (phone) return { all: together(all, true) };
  return { down: together(all.filter(p => !p.rough)), bare: together(all.filter(p => p.rough)) };
}
function together(list, phone) {
  const count = list.reduce((n, p) => n + p.shape.attributes.position.count, 0),
    room = size => new Float32Array(count * size),
    pos = room(3),
    nor = room(3),
    uv = room(2),
    downs = room(3),
    lies = room(3),
    finish = room(2),
    colour = room(3),
    weight = room(4),
    joints = new Uint16Array(count * 4),
    tone = new Float32Array(count).fill(-1), // below 0: bare
    leg = new Uint8Array(count),
    idx = [];
  let n = 0;
  for (const p of list) {
    const { position, normal, uv: map, color } = p.shape.attributes,
      rings = p.shape.userData.rings;
    for (let i = 0; i < position.count; i++) {
      const k = n + i,
        x = position.getX(i),
        y = position.getY(i),
        feathered = !p.rough,
        t = feathered ? (p.toneAt ? p.toneAt(x, y) : p.tone) : -1;
      pos.set([x, y, position.getZ(i)], k * 3);
      nor.set([normal.getX(i), normal.getY(i), normal.getZ(i)], k * 3);
      tone[k] = t;
      leg[k] = p.leg ? 1 : 0;
      colour.set(feathered ? [1, 1, 1] : p.colour || [color.getX(i), color.getY(i), color.getZ(i)], k * 3);
      finish[k * 2] = feathered ? 0.95 : p.rough;
      downs.set([t, p.strands, p.head || 0], k * 3);
      lies.set(p.lies, k * 3);
      if (phone)
        uv.set(
          feathered
            ? [
                lerp(...(p.strands ? FLAT.velvet : FLAT.feathers), 0.01 + 0.98 * map.getX(i)),
                map.getY(i) * p.rows,
              ]
            : [FLAT.white, 0.5],
          k * 2,
        );
      else uv.set([map.getX(i), feathered || (p.leg && !p.plain) ? map.getY(i) : 0], k * 2);
      const on = typeof p.joint === 'function' ? p.joint(i, rings) : [[p.joint, 1]];
      on.forEach(([joint, much], q) => {
        joints[k * 4 + q] = joint;
        weight[k * 4 + q] = much;
      });
    }
    const index = p.shape.index;
    for (let i = 0; i < (index ? index.count : position.count); i++)
      idx.push(n + (index ? index.getX(i) : i));
    n += position.count;
  }
  const g = new THREE.InstancedBufferGeometry(); // so that it can be drawn in layers (see down in plumage.js)
  g.instanceCount = 1;
  const give = (name, array, size) => g.setAttribute(name, new THREE.BufferAttribute(array, size));
  give('position', pos, 3);
  give('normal', nor, 3);
  give('uv', uv, 2);
  give('color', colour, 3);
  give('aFinish', finish, 2);
  if (!phone) {
    give('aDown', downs, 3);
    give('aAlong', lies, 3);
  }
  give('skinIndex', joints, 4);
  give('skinWeight', weight, 4);
  g.setIndex(idx);
  g.userData = { tone, leg, plain: colour.slice() };
  return g;
}
