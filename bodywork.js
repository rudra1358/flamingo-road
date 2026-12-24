/*
  bodywork.js: what every vehicle is made with.

  A vehicle is made like a cardboard model. First a sheet of paper is painted: its back, its front, one side and
  its top, all of them drawn in metres. Then the parts are cut out, and every triangle takes its colours from the
  view it looks towards. So the paint runs on from one part to the next, and so does the dirt.

    Sheet      the painted sheet
    Body       collects the parts of one vehicle and joins them into very few big shapes, which draw fast
    shell      a skin stretched over ribs: bonnets, roofs, cabs, canvas
    bar        a box with soft edges
    spun       a line spun round an axle: tyres, rims, mudguards
    wheel      a tyre on its rim
    enamel     the material: paint under a clear coat, with dents, chips and dirt. Also rubber, steel and glass:
               every part says how rough it is, and whether it is metal (see join in parts.js)
    glowing    the material of all lamps
*/
import * as THREE from './three.module.min.js';
import { V, canvas, patch, rod } from './shapes.js';
import { onPhone, photo, shared, sides } from './kit.js';
import { join, mesh, sprinkled } from './parts.js';
import { points } from './paintwork.js';
import { TAU, lerp, smooth } from './sums.js';

const PHONE_SHEET = 512; // points along each side: phones cannot take bigger pictures
const DAB = 16; // the lower right corner of every sheet stays white, for parts that have a plain colour

// ------------------------------------------------------------------ the sheet
/*
  name     every sheet is painted once, however many vehicles use it
  size     points along each side
  areas    { back: { x, y, px, left, right, bottom, top }, ... }
             x, y     its top left corner on the sheet, in points
             px       points for one metre
             left ... what it shows, in metres. back and front: across; side and top: along the vehicle
  draw     { back(g, area) { ... }, ... }: paints an area. g counts in metres, and y goes up
*/
export const toPaint = []; // Painting takes long, so every area is a step of its own. things.js goes through them
export class Sheet {
  constructor(name, size, areas, draw) {
    Object.assign(this, { size, areas, white: [1 - DAB / 2 / size, DAB / 2 / size] });
    const k = onPhone() ? PHONE_SHEET / size : 1;
    this.picture = shared(name, () =>
      canvas(size * k, size * k, g => {
        g.scale(k, k);
        g.fillStyle = '#fff';
        g.fillRect(size - DAB, size - DAB, DAB, DAB);
        for (const area in draw) toPaint.push(() => this.paint(g, areas[area], draw[area]));
      }),
    );
  }
  paint(g, a, draw) {
    g.save();
    g.beginPath();
    g.rect(a.x, a.y, (a.right - a.left) * a.px, (a.top - a.bottom) * a.px);
    g.clip();
    g.translate(a.x - a.left * a.px, a.y + a.top * a.px);
    g.scale(a.px, -a.px);
    draw(g, a);
    g.restore();
  }
  // where a point of an area lies on the sheet
  at(area, across, up) {
    const a = this.areas[area];
    return [(a.x + (across - a.left) * a.px) / this.size, 1 - (a.y + (a.top - up) * a.px) / this.size];
  }
}

// every triangle takes its colours from the view it looks towards. area: always this one
function dress(shape, sheet, area) {
  const g = shape.index ? shape.toNonIndexed() : shape,
    p = g.attributes.position,
    uv = new Float32Array(p.count * 2),
    corners = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)],
    [a, b, c] = corners,
    way = V(0, 0, 0),
    other = V(0, 0, 0);
  for (let i = 0; i < p.count; i += 3) {
    corners.forEach((q, k) => q.fromBufferAttribute(p, i + k));
    way.subVectors(b, a).cross(other.subVectors(c, a)).normalize();
    const flat = sheet.areas.top && Math.abs(way.y) > 0.85,
      ends = Math.abs(way.x) > Math.abs(way.z),
      view = area || (flat ? 'top' : ends ? (way.x < 0 ? 'back' : 'front') : 'side');
    corners.forEach((q, k) => {
      const across = view === 'back' ? q.z : view === 'front' ? -q.z : q.x;
      uv.set(sheet.at(view, across, view === 'top' ? q.z : q.y), (i + k) * 2);
    });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// a part that gets its colour from join() lies on the white corner of the sheet
function blank(shape, sheet) {
  const n = shape.attributes.position.count,
    uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) uv.set(sheet.white, i * 2);
  shape.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return shape;
}

// ------------------------------------------------------------------ the vehicle
export class Body {
  // shade(p): how much light gets to the point p. Less of it below and in corners.
  // dust: how much of it lies on everything that looks up, from 0 to 1
  constructor(sheet, shade, dust = 0.42) {
    Object.assign(this, { sheet, shade, dust, parts: [], lamps: [], axles: [], more: [] });
  }
  // painted, with the colours of the sheet
  skin(shape, finish = {}, area) {
    this.parts.push([dress(shape, this.sheet, area), { rough: 0.32, shade: this.shade, ...finish }]);
    return this;
  }
  // a whole area of the sheet, stretched over a shape that has a uv from 0 to 1
  sticker(area, shape, finish = {}) {
    const a = this.sheet.areas[area],
      uv = shape.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const across = a.left + uv.getX(i) * (a.right - a.left);
      uv.setXY(i, ...this.sheet.at(area, across, a.bottom + uv.getY(i) * (a.top - a.bottom)));
    }
    this.parts.push([shape, { rough: 0.4, shade: this.shade, ...finish }]);
    return this;
  }
  // one plain colour
  plain(finish, ...shapes) {
    for (const shape of shapes) this.parts.push([blank(shape, this.sheet), { shade: this.shade, ...finish }]);
    return this;
  }
  // for parts that are not put in with plain(): give a shape the white corner of the sheet
  blank(shape) {
    return blank(shape, this.sheet);
  }
  // a lamp is brightest in the middle, where its bulb is
  lamp(colour, ...shapes) {
    for (const shape of shapes) {
      shape.computeBoundingSphere();
      const { center, radius } = shape.boundingSphere;
      const shade = p => lerp(1, 0.3, smooth(0.25, 1, Math.hypot(p.y - center.y, p.z - center.z) / radius));
      this.lamps.push([shape, { colour, shade }]);
    }
    return this;
  }
  // a headlamp in its ring of chrome. x: its glass, deep: how far the ring reaches back
  headlamp(x, y, z, r, deep = 0.08) {
    this.plain(CHROME, rod([x - deep, y, z], [x, y, z], r * 1.2, r * 1.2, sides(18)));
    return this.lamp(WHITE, lens(x, y, z, r, 1));
  }
  // wheels that sit on one axle at the height r and turn together. parts: from wheel()
  axle(x, r, parts) {
    this.axles.push([x, r, parts]);
    return this;
  }
  // something of another material
  add(...meshes) {
    this.more.push(...meshes);
    return this;
  }
  done() {
    const all = new THREE.Group(),
      paint = enamel(this.sheet.picture, this.dust);
    all.add(mesh(join(this.parts), paint), ...this.more);
    if (this.lamps.length) all.add(mesh(join(this.lamps), glowing()));
    for (const [x, r, parts] of this.axles) {
      const turning = new THREE.Group();
      turning.name = 'wheel';
      turning.userData.r = r;
      turning.position.set(x, r, 0);
      turning.add(mesh(join(parts), paint));
      all.add(turning);
    }
    return all;
  }
}

// ------------------------------------------------------------------ materials
/*
  Paint, and everything else a vehicle has. How rough a part is decides what happens to it: glass (below 0.1) and
  rubber (above 0.6) have no chips, and only what is smooth gets the clear coat that mirrors the sky.
  The big chips are painted on the sheet, along the edges. The photograph adds the fine wear in between.

  These lines are put into the shader of three.js. sprinkled() in parts.js brings the dust, and with it: vOwn, the place
  on the vehicle in metres, clean, the colour without dust, and airNoise, soft random numbers.
*/
const ENAMEL_CORNERS = [
  [
    '#include <common>',
    'attribute vec2 aFinish; varying vec2 vFinish; varying vec3 vFace; varying float vLane;',
  ],
  ['#include <begin_vertex>', 'vFinish = aFinish; vFace = normal; vLane = modelMatrix[3].z;'],
];
const ENAMEL_POINTS = [
  [
    '#include <common>',
    `varying vec2 vFinish; varying vec3 vFace; varying float vLane;
     uniform sampler2D uChips; float bare = 0., gloss = 0., glass = 0.;`,
  ],
  [
    '#include <map_fragment>',
    `vec3 f_ = abs(vFace); vec2 q_ = f_.x > max(f_.y, f_.z) ? vOwn.zy : f_.y > f_.z ? vOwn.zx : vOwn.xy;
     float sheetMetal = smoothstep(.10, .20, vFinish.x) * smoothstep(.62, .52, vFinish.x);
     glass = smoothstep(.12, .07, vFinish.x);
     vec3 chip = texture2D(uChips, q_ * 2.3 + vLane * .27).rgb;
     bare = .8 * sheetMetal * smoothstep(.44, .34, chip.g) * smoothstep(.54, .70, airNoise(vOwn * 1.4 + vLane));
     diffuseColor.rgb *= mix(vec3(1.), min(chip * 1.25, vec3(1.)), sheetMetal * .4);
     diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .085, .06), bare);`,
  ],
  // sheet metal is never flat: the sky in it wobbles. Windows are wiped now and then
  [
    '#include <normal_fragment_maps>',
    `diffuseColor.rgb = mix(diffuseColor.rgb, clean, glass * .8);
     roughnessFactor = mix(roughnessFactor, vFinish.x, glass);
     vec3 at_ = vOwn * 2.3 + vLane;
     normal = normalize(normal + sheetMetal * .11 * (vec3(airNoise(at_), airNoise(at_ + 19.), airNoise(at_ + 37.)) - .5));`,
  ],
  [
    '#include <roughnessmap_fragment>',
    `gloss = smoothstep(.55, .35, vFinish.x) * (1. - bare);
     roughnessFactor = mix(clamp(vFinish.x + (.8 - chip.g) * .25 * sheetMetal, .04, 1.), .75, bare);`,
  ],
  ['#include <metalnessmap_fragment>', 'metalnessFactor = vFinish.y;'],
  ['#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal = normal;'],
  // the sky is five times as bright in a window as it is by the laws of light: from a photograph one expects that
  [
    '#include <lights_physical_fragment>',
    `material.clearcoat *= gloss * (1. - vFinish.y);
     material.specularColor = mix(material.specularColor, vec3(.2, .22, .23), glass);
     material.specularColorBlended = mix(material.specularColorBlended, material.specularColor, glass);`,
  ],
];
function enamel(picture, dust) {
  const material = new THREE.MeshPhysicalMaterial({
      map: picture,
      vertexColors: true,
      clearcoat: 1,
      clearcoatRoughness: 0.14,
    }),
    chips = { uChips: { value: photo('metal_painted_color.webp') } };
  return sprinkled(material, dust, chips, ENAMEL_CORNERS, ENAMEL_POINTS);
}

// all lamps. The parts bring their own colour along. They glow a little, even by day
const glowing = () =>
  shared('lamps', () =>
    patch(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.12,
        emissive: 0xffffff,
        emissiveIntensity: onPhone() ? 0.17 : 3, // phones count from 0 to 1: see glow in phone.js
      }),
      {},
      [],
      [['#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;']],
    ),
  );
const WHITE = 0xfff0d8;
export const RED = 0xd8160a,
  AMBER = 0xf08a10;
// what is not painted
export const CHROME = { colour: 0xcdc9c0, rough: 0.18, metal: 1 },
  DARK = { colour: 0x241f1b, rough: 0.88 }; // the frame, the axles, everything below

// ------------------------------------------------------------------ shapes
/*
  A skin stretched over ribs. rows: [[[x, y, z], ...], ...], every row with the same number of points. Seen from
  outside, the points of a row run to the right, and the rows follow each other upwards. Where the skin turns by
  more than the angle crease it gets a hard edge.
*/
export function shell(rows, crease = 0.65) {
  const at = rows.map(row => row.map(p => V(...p))),
    wide = rows[0].length - 1,
    high = rows.length - 1,
    faces = facesOf(at, wide, high),
    [pos, nor, uv] = [[], [], []],
    least = Math.cos(crease),
    sum = V(0, 0, 0);
  // the light flows over from one face to the next, if there is no hard edge between them
  const smoothed = (i, j, own) => {
    sum.set(0, 0, 0);
    for (const m of [j - 1, j])
      for (const k of [i - 1, i]) {
        if (m < 0 || k < 0 || m >= high || k >= wide) continue;
        const { way, size } = faces[m * wide + k];
        if (size > NOTHING && way.dot(own) > least) sum.addScaledVector(way, size);
      }
    return sum.normalize();
  };
  faces.forEach(({ i, j, way, size }) => {
    if (size < NOTHING) return;
    for (const [a, b] of [
      [i, j],
      [i + 1, j],
      [i + 1, j + 1],
      [i, j],
      [i + 1, j + 1],
      [i, j + 1],
    ]) {
      pos.push(...at[b][a].toArray());
      nor.push(...smoothed(a, b, way).toArray());
      uv.push(a / wide, b / high);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
// the four-cornered faces between the points of shell(): where each one looks, and how big it is
const NOTHING = 1e-7; // faces smaller than this are left out: all their points lie in one place
function facesOf(at, wide, high) {
  const faces = [],
    other = V(0, 0, 0);
  for (let j = 0; j < high; j++)
    for (let i = 0; i < wide; i++) {
      const way = at[j + 1][i + 1].clone().sub(at[j][i]);
      way.cross(other.subVectors(at[j + 1][i], at[j][i + 1]));
      const size = way.length();
      faces.push({ i, j, way: way.divideScalar(size || 1), size });
    }
  return faces;
}
// the same rib on the other side of the vehicle
export const mirrored = row => row.map(([x, y, z]) => [x, y, -z]);

/*
  A box from x0 to x1, y0 to y1 and z0 to z1. Its edges are cut off by r, and the light flows round them: 44 triangles.
  On phones it is a plain box with 12.
*/
export function bar(x0, x1, y0, y1, z0, z1, r = 0.012) {
  const mid = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    half = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
  if (onPhone() || !r) return new THREE.BoxGeometry(...half.map(h => h * 2)).translate(...mid).toNonIndexed();
  const cut = Math.min(r, ...half.map(h => h * 0.8)),
    pos = [],
    nor = [],
    SIGNS = [-1, 1];
  // the corner with these three signs, as it is seen on the face that looks along this axis
  const corner = (axis, signs) => ({
    p: mid.map((m, i) => m + signs[i] * (half[i] - (i === axis ? 0 : cut))),
    n: signs.map((s, i) => (i === axis ? s : 0)),
  });
  const face = (...list) => {
    const [a, b, c] = list.map(q => V(...q.p)),
      out = list.reduce((sum, q) => sum.add(V(...q.n)), V(0, 0, 0)),
      order = list.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3];
    if (b.sub(a).cross(c.sub(a)).dot(out) < 0) order.reverse();
    for (const i of order) {
      pos.push(...list[i].p);
      nor.push(...list[i].n);
    }
  };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3,
      c = (a + 2) % 3,
      at = (axis, i, j, k) => {
        const signs = [0, 0, 0];
        signs[a] = i;
        signs[b] = j;
        signs[c] = k;
        return corner(axis, signs);
      };
    for (const i of SIGNS) {
      face(at(a, i, -1, -1), at(a, i, 1, -1), at(a, i, 1, 1), at(a, i, -1, 1));
      for (const j of SIGNS) face(at(a, i, j, -1), at(a, i, j, 1), at(b, i, j, 1), at(b, i, j, -1));
    }
  }
  for (const i of SIGNS)
    for (const j of SIGNS) for (const k of SIGNS) face(...[0, 1, 2].map(axis => corner(axis, [i, j, k])));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
// points [[radius, z], ...] spun round an axis that lies across the vehicle, at the height y. from, to: only a part of
// the circle. 0 is ahead, a quarter of a turn is up
export function spun(points, x, y, steps, from = 0, to = TAU) {
  const rows = points.map(([r, z]) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = from + ((to - from) * i) / steps;
      return [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
    }),
  );
  return shell(rows);
}

/*
  A wheel with its middle at (0, 0, z), looking to the right (s = 1) or to the left (s = -1): the tyre and the rim, as
  two parts for Body.axle.
    rim    how big it is, as a part of the radius r
    dish   how far its middle lies behind the face of the tyre (the twin wheels of trucks), in metres
  The rim has the picture of the area "wheel" of the sheet, everything on it is painted.
*/
export function wheel(sheet, { r, wide, z, s, rim = 0.56, dish = 0.03, tyre = 0x3a3632 }) {
  const n = sides(24),
    face = wide * 0.44,
    rubber = tyreLine(rim).map(([a, across]) => [a * r, z + s * across * wide]),
    metal = rimLine().map(([a, deep, out]) => [a * rim * r, z + s * (face - deep * dish + out)]);
  // shell() wants the points of a row to run to the right, seen from outside: see there
  (s > 0 ? rubber : metal).reverse();
  // the blocks of the tread catch the dust, the grooves between them stay dark
  const tread = p => {
    const far = Math.hypot(p.x, p.y) / r,
      groove = Math.sin(Math.atan2(p.y, p.x) * 13) * Math.sin(p.z * 60);
    return far > 0.93 ? 1.25 + 0.3 * groove : 0.75 + 0.5 * far * far;
  };
  return [
    [blank(spun(rubber, 0, 0, n), sheet), { colour: tyre, rough: 0.92, shade: tread }],
    [dress(spun(metal, 0, 0, n), sheet, 'wheel'), { rough: 0.42 }],
  ];
}
// a tyre cut open, from the rim over the tread to the back: [part of the radius, part of the width]
function tyreLine(rim) {
  const tread = onPhone()
    ? '0.9 0.5, 1 0.32, 1 -0.32, 0.9 -0.5'
    : '0.74 0.54, 0.9 0.5, 0.975 0.4, 1 0.26, 1 -0.26, 0.975 -0.4, 0.9 -0.5, 0.7 -0.52';
  return [[rim, 0.5], ...points(tread)];
}
// a rim cut open, from its edge to its middle: [part of its radius, part of the dish, metres it stands out]
const rimLine = () =>
  points(
    onPhone()
      ? '1 0 0, 0.55 1 0, 0 0.6 0'
      : '1 0 0, 0.93 0 0.008, 0.86 0.4 0, 0.74 1 0, 0.42 0.8 0, 0.36 0.2 0, 0.3 0 0.01, 0 0 0.012',
  );
export const stick = (a, b, r) => rod(a, b, r, r, sides(8)); // a thin round bar from the point a to the point b
// two bars, one on either side of the vehicle: from a to b metres away from its middle
export const pair = (x0, x1, y0, y1, a, b, r) => [
  bar(x0, x1, y0, y1, a, b, r),
  bar(x0, x1, y0, y1, -b, -a, r),
];
// the round glass of a lamp. way: 1 looks ahead, -1 looks back. deep: how far it stands out
export function lens(x, y, z, r, way, deep = 0.35) {
  const [n, m] = onPhone() ? [9, 2] : r > 0.08 ? [20, 6] : [14, 4];
  return new THREE.SphereGeometry(r, n, m, 0, TAU, 0, TAU / 4)
    .scale(1, deep, 1)
    .rotateZ((-way * TAU) / 4)
    .translate(x, y, z);
}

/*
  The lower edge of a body goes round its wheels. wheels: [[x, radius of the opening], ...], y: the height of their
  middles, sill: how high the edge is everywhere else. edgeAt gives its height at x; ribsFor lists the places along
  the vehicle where a rib has to stand, so that the openings look round: those, and the ones in "more"
*/
export const edgeAt = (x, sill, wheels, y) =>
  wheels.reduce((high, [at, r]) => {
    const d = Math.abs(x - at);
    return d < r - 1e-6 ? Math.max(high, y + Math.sqrt(r * r - d * d)) : high;
  }, sill);
export function ribsFor(wheels, more) {
  const steps = onPhone() ? [1, 0.7, 0] : [1, 0.97, 0.85, 0.62, 0.32, 0],
    list = [...more];
  for (const [at, r] of wheels) for (const k of steps) list.push(at + k * r, at - k * r);
  return [...new Set(list.map(x => Math.round(x * 1e4) / 1e4))].sort((a, b) => a - b);
}

/*
  Somebody who sits in the vehicle and looks ahead. (x, y, z): the seat, shirt: its colour, hands: [x, y], where the
  hands hold the steering wheel
*/
export function person(body, x, y, z, shirt, { skin = 0x6b4028, hair = 0x14100e, hands = null } = {}) {
  const n = sides(12),
    round = (cx, cy, cz, a, b, c) =>
      new THREE.SphereGeometry(1, n, sides(9)).scale(a, b, c).translate(cx, cy, cz);
  body.plain(
    { colour: shirt, rough: 0.9 },
    round(x, y + 0.24, z, 0.13, 0.27, 0.19),
    round(x - 0.01, y + 0.42, z, 0.1, 0.09, 0.2),
  );
  body.plain({ colour: skin, rough: 0.6 }, round(x + 0.03, y + 0.62, z, 0.095, 0.12, 0.08));
  body.plain({ colour: hair, rough: 0.7 }, round(x - 0.01, y + 0.665, z, 0.1, 0.1, 0.088));
  if (hands)
    for (const s of [-1, 1])
      body.plain(
        { colour: shirt, rough: 0.9 },
        rodTo([x, y + 0.4, z + s * 0.18], [hands[0], hands[1], z + s * 0.2], 0.045, n),
      );
}
// an arm: a tube from the point a to the point b, a little thinner there
function rodTo(a, b, r, n) {
  const from = V(...a),
    way = V(...b).sub(from),
    g = new THREE.CylinderGeometry(r * 0.8, r, way.length(), Math.max(4, n >> 1), 1, true).translate(
      0,
      way.length() / 2,
      0,
    );
  return g
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way.normalize()))
    .translate(...a);
}
