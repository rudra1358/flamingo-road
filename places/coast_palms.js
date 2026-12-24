/*
  coast_palms.js: coconut palms for the palm coast (see coast.js).

  A frond is a long strip with a photograph of a palm leaf on it. Its stalk rises out of the crown, bends over and
  hangs down at the tip. The leaflets on both sides of the stalk hang down from it like a curtain, more and more the
  older the frond is. So the strip has a ridge where the stalk is, and two halves that fall away from it.

  At the top of the trunk grow young fronds, upright and stiff. The older ones are pushed outwards and down, and the
  oldest are dry and brown and hang along the trunk.
*/
import * as THREE from '../three.module.min.js';
import { V } from '../shapes.js';
import { onPhone } from '../kit.js';
import { barkOf, leafy, stem } from '../plants.js';
import { TAU, clamp, hash, lerp, smooth } from '../sums.js';

// the photograph palm_frond_date: how far across the stalk is, from the lower edge to the upper one
const STALK = [0.5, 0.495, 0.49, 0.486, 0.485, 0.49, 0.505, 0.54, 0.585, 0.615, 0.64],
  SWEPT = 0.14; // its leaflets point ahead: their tips are so much higher in the picture than their roots
const stalkAt = v => {
  const k = clamp(v, 0, 0.9999) * 10,
    i = Math.floor(k);
  return lerp(STALK[i], STALK[i + 1], k - i);
};

const GREEN = [1.25, 1.3, 0.55],
  YELLOW = [2.2, 1.6, 0.5],
  BROWN = [2.5, 1.45, 0.95]; // times the green of the photograph

/*
  at     where it grows                         long, wide   metres, wide is one half of it
  turn   to which side it points                hang         how steeply the leaflets hang: 0 flat, 1.5 straight down
  rise   how steeply it starts: 1.57 upright    colour       of the whole frond
  sag    how much it bends over until its tip   middle       the middle of the crown, for the light
*/
function frond({ at, turn, rise, sag, long, wide, hang, colour, middle, dark, fine }) {
  const steps = fine ? 9 : 4,
    across = fine ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1],
    out = V(Math.cos(turn), 0, Math.sin(turn)),
    side = V(-Math.sin(turn), 0, Math.cos(turn)),
    p = at.clone(),
    ahead = V(0, 0, 0),
    down = V(0, 0, 0),
    q = V(0, 0, 0),
    n = V(0, 0, 0),
    [pos, nor, uv, col, free, idx] = [[], [], [], [], [], []];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      up = rise - sag * Math.pow(t, 1.25);
    ahead.copy(out).multiplyScalar(Math.cos(up)).setY(Math.sin(up));
    if (i) p.addScaledVector(ahead, long / steps);
    p.z += i ? (0.1 * t * long) / steps : 0; // the wind comes from the sea
    down.set(0, -1, 0).addScaledVector(ahead, ahead.y); // down, but square to the stalk
    for (const j of across) {
      const far = Math.abs(j),
        h = hang * (0.5 + 0.5 * t) * (0.65 + 0.5 * far),
        v = t + far * SWEPT * (1 - t);
      q.copy(p)
        .addScaledVector(side, j * wide * Math.cos(h))
        .addScaledVector(down, far * wide * Math.sin(h));
      pos.push(q.x, q.y, q.z);
      n.copy(q)
        .sub(middle)
        .normalize()
        .multiplyScalar(0.7)
        .addScaledVector(side, j * 0.35);
      n.y += 0.35;
      n.normalize();
      nor.push(n.x, n.y, n.z);
      uv.push(clamp(stalkAt(v) + j * 0.47, 0.01, 0.99), Math.min(v, 0.995));
      const k = dark * lerp(0.55, 1.08, smooth(0, 0.7, t));
      col.push(colour[0] * k, colour[1] * k, colour[2] * k);
      free.push(t * t + 0.25 * far * t);
    }
  }
  const w = across.length;
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < w - 1; j++) {
      const a = i * w + j,
        b = a + w;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aLoose', new THREE.Float32BufferAttribute(free, 1));
  g.setIndex(idx);
  return g;
}

const mixed = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

// all the fronds that grow out of the point "top"
function crown(top, { fronds, dry, long, seed, fine }) {
  const r = n => hash(seed * 57.3 + n * 7.7),
    list = [],
    middle = top.clone().add(V(0, -1.3, 0)),
    all = fronds + dry;
  for (let i = 0; i < all; i++) {
    const old = clamp(i / (fronds - 1), 0, 1), // 0 the youngest, 1 the oldest green one
      dead = i >= fronds,
      rise = dead ? -0.75 - 0.35 * r(i) : lerp(1.32, -0.35, Math.pow(old, 0.8)) + (r(i + 30) - 0.5) * 0.22,
      l = long * (0.86 + 0.26 * r(i + 60)) * (dead ? 0.8 : lerp(0.72, 1, smooth(0, 0.25, old)));
    list.push(
      frond({
        at: top.clone().add(V(0, dead ? -0.25 : 0.05, 0)),
        turn: i * 2.39996 + (r(i + 5) - 0.5) * 0.5,
        rise,
        sag: Math.min(rise + 1.45, lerp(0.55, 1.45, smooth(0, 0.45, old)) * (0.85 + 0.3 * r(i + 90))),
        long: l,
        wide: l * (dead ? 0.19 : 0.36),
        hang: dead ? 1.1 : lerp(0.05, 1.05, old) + (r(i + 120) - 0.5) * 0.3,
        colour: dead ? BROWN : mixed(GREEN, YELLOW, Math.pow(old, 3) * 0.75 * r(i + 150) + 0.12 * r(i + 180)),
        middle,
        dark: dead ? 0.55 + 0.3 * r(i) : lerp(1.05, 0.78, old),
        fine,
      }),
    );
  }
  return THREE.mergeGeometries(list);
}

// one colour for a whole shape, or colour(p) for each of its points
function tinted(g, colour) {
  const p = g.attributes.position,
    q = V(0, 0, 0),
    list = [];
  for (let i = 0; i < p.count; i++)
    list.push(...(typeof colour === 'function' ? colour(q.fromBufferAttribute(p, i)) : colour));
  g.setAttribute('color', new THREE.Float32BufferAttribute(list, 3));
  return g;
}

// the trunk is thick at the foot, leans over there and grows upright again further up
function trunk(top, thick, sides, rings) {
  const points = [];
  for (let i = 0; i <= rings; i++) {
    const t = Math.pow(i / rings, 1.5),
      over = 1 - (1 - t) * (1 - t);
    points.push([
      top.x * over,
      i ? top.y * t : -0.4,
      top.z * over,
      thick * (0.86 + 1.05 * Math.pow(1 - t, 14) + 0.55 * smooth(0.965, 1, t) - 0.12 * t),
    ]);
  }
  return tinted(stem(points, sides), p => {
    const k = lerp(0.62, 1, smooth(0, 1.6, p.y)) * lerp(1, 0.6, smooth(top.y - 1.2, top.y, p.y));
    return [k * 1.08, k, k * 0.9];
  });
}

function nuts(top, many, seed, detail) {
  const list = [];
  for (let i = 0; i < many; i++) {
    const a = (i / many) * TAU + hash(seed + i) * 0.6,
      far = 0.24 + 0.12 * hash(seed + i * 3.1),
      ripe = hash(seed * 3 + i * 1.7),
      g = new THREE.IcosahedronGeometry(0.135, detail)
        .scale(1, 1.18, 1)
        .translate(
          top.x + Math.cos(a) * far,
          top.y - 0.18 - 0.3 * hash(seed + i * 5.3),
          top.z + Math.sin(a) * far,
        );
    g.setIndex([...Array(g.attributes.position.count).keys()]); // the trunk has one too, and they become one shape
    list.push(tinted(g, ripe < 0.55 ? [0.95, 1.05, 0.28] : [1.5, 0.72, 0.2]));
  }
  return list;
}

/*
  high     metres                          lean    [x, z]: how far the top stands beside the foot
  fronds   green ones; dry: brown ones     long    of one frond, in metres
  grove    a simple one that stands far behind the others
  distant  the same palm out of fewer triangles, for where nobody can see the difference
*/
export function palm({
  high = 10,
  lean = [0, 0],
  fronds,
  dry = 3,
  long = 4.3,
  thick = 0.15,
  seed = 1,
  grove = false,
  distant = false,
}) {
  const rich = !onPhone() && !grove, // a full crown
    fine = rich && !distant,
    top = V(lean[0], high, lean[1]),
    many = fronds || (grove ? 9 : rich ? 26 : 15);
  const bark = barkOf('bark_palm_ringed', { repeat: [1, 0.8], relief: 1.6, color: 0xfffefd }),
    leaves = leafy('palm_frond_date', { cut: 0.24, through: 1.5, wind: 0.2, rough: 0.55 });
  bark.vertexColors = leaves.vertexColors = true;
  const wood = [trunk(top, thick, fine ? 12 : grove ? 5 : 7, fine ? 9 : grove ? 3 : 4)];
  if (!grove) wood.push(...nuts(top, fine ? 12 : 3, seed, fine ? 1 : 0));
  return [
    [THREE.mergeGeometries(wood), bark],
    [crown(top, { fronds: many, dry: grove ? 1 : rich ? dry : Math.min(dry, 2), long, seed, fine }), leaves],
  ];
}
