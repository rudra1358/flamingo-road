/*
  parts.js: tools for things that stand or drive on the road: obstacles, vehicles, what you pick up.

    dice, bumps         chance that is the same every time the game starts
    pipe, rounded       a pipe along a line with corners; round those corners off
    bend, spot, crop    change a shape, or which piece of a picture it shows
    join                many parts become one shape, which draws much faster. Each part says what it is made of
    solid               the material for everything without a picture (rubber, steel, wood, rope ...)
    painted             the material for painted steel: a picture, with chips, streaks and rust laid over it
    grime, scratches    dirt, drawn onto a picture
*/
import * as THREE from './three.module.min.js';
import { dusty } from './air.js';
import { V, fewer, patch } from './shapes.js';
import { photo } from './kit.js';
import { TAU, ease, hash, lerp } from './sums.js';

// ------------------------------------------------------------------ chance
// a row of numbers from 0 to 1 that look random, but are the same every time the game starts
export function dice(seed) {
  let n = 0;
  return (from = 0, to = 1) => from + (to - from) * hash(seed * 131.7 + ++n * 7.13);
}

// hills and valleys: smooth, but without any order. About one hill for every 1 of x and z. From 0 to 1
export function bumps(x, z, seed = 0) {
  const i = Math.floor(x),
    k = Math.floor(z),
    u = ease(x - i),
    v = ease(z - k),
    at = (a, b) => hash(a * 57.31 + b * 131.7 + seed * 977.1);
  return lerp(lerp(at(i, k), at(i + 1, k), u), lerp(at(i, k + 1), at(i + 1, k + 1), u), v);
}

// ------------------------------------------------------------------ shapes
// a pipe along a line with corners. thick: its radius, or a list with one radius for every point
export function pipe(points, thick, sides = 8, closed = true) {
  sides = fewer(sides);
  const at = points.map(p => V(...p)),
    last = at.length - 1,
    pos = [],
    nor = [],
    uv = [],
    idx = [];
  const way = i => at[i + 1].clone().sub(at[i]).normalize(),
    radius = i => (thick.length ? thick[i] : thick),
    up = V(0, 1, 0);
  let along = 0;
  if (Math.abs(way(0).y) > 0.9) up.set(1, 0, 0);
  for (let i = 0; i <= last; i++) {
    const ahead = way(Math.max(0, i - 1))
      .add(way(Math.min(last - 1, i)))
      .normalize();
    up.addScaledVector(ahead, -up.dot(ahead)).normalize();
    const side = ahead.clone().cross(up);
    if (i) along += at[i].distanceTo(at[i - 1]);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU,
        out = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)),
        p = at[i].clone().addScaledVector(out, radius(i));
      pos.push(p.x, p.y, p.z);
      nor.push(out.x, out.y, out.z);
      uv.push(a * radius(i), along);
    }
  }
  for (let i = 0; i < last; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j,
        b = a + sides + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  if (closed)
    for (const i of [0, last]) {
      const out = way(Math.min(i, last - 1)).multiplyScalar(i ? 1 : -1),
        mid = pos.length / 3;
      pos.push(at[i].x, at[i].y, at[i].z);
      nor.push(out.x, out.y, out.z);
      uv.push(0, along);
      for (let j = 0; j <= sides; j++) {
        const a = (i * (sides + 1) + j) * 3;
        pos.push(pos[a], pos[a + 1], pos[a + 2]);
        nor.push(out.x, out.y, out.z);
        uv.push(0, along);
        if (j < sides) idx.push(...(i ? [mid, mid + 2 + j, mid + 1 + j] : [mid, mid + 1 + j, mid + 2 + j]));
      }
    }
  return shapeOf(pos, uv, idx, nor);
}
// the same line with its corners rounded off
export const rounded = (points, r, steps = 3) =>
  points.flatMap((p, i) => {
    if (!i || i === points.length - 1) return [p];
    const here = V(...p),
      towards = q => {
        const d = V(...q).sub(here);
        return here.clone().add(d.setLength(Math.min(r, d.length() / 2)));
      };
    return new THREE.QuadraticBezierCurve3(towards(points[i - 1]), here, towards(points[i + 1]))
      .getPoints(steps)
      .map(q => q.toArray());
  });
export function shapeOf(pos, uv, idx, nor) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  else g.computeVertexNormals();
  return g;
}
// move every point of a shape: change(p, i) changes the vector p
export function bend(g, change) {
  const p = g.attributes.position,
    v = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    change(v.fromBufferAttribute(p, i), i);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
// the whole shape gets its colour from one spot of the picture
export function spot(g, u, v) {
  const t = g.attributes.uv;
  for (let i = 0; i < t.count; i++) t.setXY(i, u, v);
  return g;
}
// this piece of the picture covers the shape: from u0, v0 to u1, v1
export function crop(g, u0, v0, u1, v1, from = 0, count = g.attributes.uv.count) {
  const t = g.attributes.uv;
  for (let i = from; i < from + count; i++) t.setXY(i, lerp(u0, u1, t.getX(i)), lerp(v0, v1, t.getY(i)));
  return g;
}

// glue parts together into one shape, to be drawn in one go: [[shape, finish], ...]. What a part is made of travels
// along with its points: colour, how rough it is, and whether it is metal
//   shade(p): how much light is left at the point p: less in corners and near the ground
export function join(parts) {
  const p = V(0, 0, 0);
  return THREE.mergeGeometries(
    parts.map(([shape, { colour = 0xffffff, rough = 0.6, metal = 0, shade }]) => {
      const g = shape.index ? shape.toNonIndexed() : shape,
        n = g.attributes.position.count,
        c = new THREE.Color(colour),
        colours = [],
        finish = [];
      for (const k of Object.keys(g.attributes))
        if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(n * 2, 2));
      for (let i = 0; i < n; i++) {
        const k = shade ? shade(p.fromBufferAttribute(g.attributes.position, i)) : 1;
        colours.push(c.r * k, c.g * k, c.b * k);
        finish.push(rough, metal);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
      g.setAttribute('aFinish', new THREE.Float32BufferAttribute(finish, 2));
      return g;
    }),
  );
}
export const mesh = (shape, material) => {
  const m = new THREE.Mesh(shape, material);
  m.castShadow = m.receiveShadow = true;
  return m;
};
export const group = (...meshes) => {
  const g = new THREE.Group();
  g.add(...meshes);
  return g;
};

// ------------------------------------------------------------------ materials
// the dust of the place lies on this material, but only so much of it (0 to 1).
// uniforms, vertex, fragment: lines for its shader, see patch() in shapes.js
export function sprinkled(material, much, uniforms = {}, vertex = [], fragment = []) {
  material.userData.dust = much; // for phone.js, which has its own shader
  const less = [
    // air.js mixes the dust in at normal_fragment_maps
    ['#include <normal_fragment_begin>', 'vec3 clean = diffuseColor.rgb;'],
    [
      '#include <normal_fragment_maps>',
      `diffuseColor.rgb = mix(clean, diffuseColor.rgb, ${much.toFixed(2)});`,
    ],
  ];
  return dusty(patch(material, uniforms, vertex, [...fragment, ...less]));
}

// for everything without a picture. The parts bring their colour, roughness and metal along (see join)
export const solid = sprinkled(
  new THREE.MeshStandardMaterial({ vertexColors: true }),
  0.5,
  {},
  [
    ['#include <common>', 'attribute vec2 aFinish; varying vec2 vFinish;'],
    ['#include <begin_vertex>', 'vFinish = aFinish;'],
  ],
  [
    ['#include <common>', 'varying vec2 vFinish;'],
    // nothing real is perfectly even
    [
      '#include <color_fragment>',
      `float blotch = airNoise(vOwn * 11.) * .6 + airNoise(vOwn * 47.) * .4;
       diffuseColor.rgb *= .78 + .44 * blotch;`,
    ],
    ['#include <roughnessmap_fragment>', 'roughnessFactor = clamp(vFinish.x + (blotch - .5) * .3, .05, 1.);'],
    ['#include <metalnessmap_fragment>', 'metalnessFactor = vFinish.y;'],
  ],
);
export const RUBBER = { colour: 0x1c1b1a, rough: 0.9 },
  STEEL = { colour: 0xb9b7b2, rough: 0.35, metal: 1 },
  IRON = { colour: 0x6b645c, rough: 0.6, metal: 0.8 },
  WOOD = { colour: 0x9c7a50, rough: 0.75 },
  ROPE = { colour: 0xa5895a, rough: 1 };

// paint on steel sheet. picture: what is painted. The chips, the streaks and the rust come from a photograph, laid
// over it in its real size (size: metres). worn: 0 new, 1 old
export function painted(picture, { worn = 1, rough = 0.45, size = 1.1 } = {}) {
  const material = new THREE.MeshPhysicalMaterial({
    map: picture,
    vertexColors: true,
    roughness: rough,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
  });
  return sprinkled(
    material,
    0.55,
    { uChips: { value: photo('metal_painted_color.webp') }, uWorn: { value: worn } },
    [
      ['#include <common>', 'varying vec3 vFace; varying float vLane;'],
      ['#include <begin_vertex>', 'vFace = normal; vLane = modelMatrix[3].z;'],
    ],
    [
      [
        '#include <common>',
        'varying vec3 vFace; varying float vLane; uniform sampler2D uChips; uniform float uWorn;',
      ],
      [
        '#include <map_fragment>',
        `vec3 f_ = abs(vFace); vec2 q_ = f_.x > max(f_.y, f_.z) ? vOwn.zy : f_.y > f_.z ? vOwn.zx : vOwn.xy;
         vec3 chip = texture2D(uChips, q_ / ${size.toFixed(2)} + vLane * .27).rgb;
         float bare = smoothstep(.50, .38, chip.g) * uWorn * smoothstep(.40, .55, airNoise(vOwn * 2.7 + vLane));
         vec3 streaked = diffuseColor.rgb * mix(vec3(1.), min(chip * 1.3, vec3(1.)), uWorn);
         diffuseColor.rgb = mix(streaked, chip, bare);`,
      ],
      [
        '#include <roughnessmap_fragment>',
        'roughnessFactor = mix(roughnessFactor + (1. - chip.g) * .3, .7, bare);',
      ],
    ],
  );
}

// ------------------------------------------------------------------ dirt, painted onto pictures
// n blots of dust or mud, more of them lower down
export function grime(g, w, h, r, n, colour = '96,76,52', strong = 0.13) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${colour},${r(0, strong)})`;
    g.beginPath();
    g.arc(r(0, w), h * Math.pow(r(), 0.45), r(0.004, 0.06) * h, 0, TAU);
    g.fill();
  }
}
export function scratches(g, w, h, r, n, colour, long = 60) {
  for (let i = 0; i < n; i++) {
    const x = r(0, w),
      y = r(0, h);
    g.strokeStyle = `rgba(${colour},${r(0.1, 0.6)})`;
    g.lineWidth = r(0.4, 1.8);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(
      x + r(-0.5, 0.5) * long,
      y + r(-0.2, 0.2) * long,
      x + r(-1, 1) * long,
      y + r(-0.4, 0.4) * long,
    );
    g.stroke();
  }
}
