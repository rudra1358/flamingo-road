/*
  hills_far.js: everything on the other side of the valley. One ridge behind the other, mist that drifts between them, a
  hamlet with red roofs, and the old railway bridge, which crosses the road and the valley, with a train on it.
*/
import * as THREE from '../three.module.min.js';
import { Merge, box, canvas } from '../shapes.js';
import { surface } from '../kit.js';
import { AIR } from '../air.js';
import { mountains } from '../far.js';
import { melted } from '../phone.js';
import { soft } from '../soft.js';
import { clamp, hash, lerp, smooth } from '../sums.js';
import { CANOPY } from './hills_leaves.js';
import { FLOOR, LONG, PLAN, height } from './hills_land.js';
import { coloured } from './hills_trees.js';

// put two copies of something long one behind the other, like kit.loop, but leave its material as it is
function leapfrog(kit, mesh, long) {
  const twice = [mesh, mesh.clone()];
  kit.group.add(...twice);
  kit.each(x => twice.forEach((m, i) => (m.position.x = (Math.floor((x - long * 0.12) / long) + i) * long)));
}
// parts, [[shape, material], ...], as one thing. On phones it is melted into one or two meshes
export function whole(kit, parts) {
  if (kit.phone) return melted(parts, kit.stack, false);
  const group = new THREE.Group();
  for (const [shape, material] of parts) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
/*
  Something big that stands at one spot of the landscape (at: metres, see PLAN), and comes again when the landscape
  repeats. It is drawn only when the rider is less than "far" metres away, and never behind the next tunnel.
*/
export function landmark(kit, object, at, far = 330) {
  kit.group.add(object);
  kit.each(x => {
    const here = Math.ceil((x - 25 - at) / LONG) * LONG + at,
      tunnel = AIR.uCave.value.x + AIR.uOrigin.value;
    object.position.x = here;
    object.visible = here - x < far && !(tunnel > x - 30 && here > tunnel);
  });
}

// ------------------------------------------------------------------ mountains
const NEAR = {
  side: 1,
  near: 118,
  deep: 270,
  high: 66,
  base: FLOOR - 4,
  sharp: 0.35,
  size: 266,
  long: 1600,
  rise: 0.85,
  seed: 5,
};
// forest, with lighter patches of tea and grass on gentle slopes, dark rock where it is steep, and the light of a
// sky full of gaps: some slopes lie in the sun, others in the shade of a cloud
// calm: 0 all of that, 1 one even colour, for ridges so far away that nobody could see it
function dress(shape, tile, calm = 0) {
  const land = shape.attributes.aLand,
    { uv, normal } = shape.attributes,
    { array } = shape.index;
  if (normal.getY(0) < 0) {
    // the triangles look down: turn them round
    for (let i = 0; i < array.length; i += 3) [array[i], array[i + 1]] = [array[i + 1], array[i]];
    for (let i = 0; i < normal.array.length; i++) normal.array[i] *= -1;
  }
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
  coloured(shape, (p, n, i) => {
    const high = land.getX(i),
      steep = land.getY(i),
      patch = land.getZ(i),
      sun =
        0.62 +
        0.75 *
          smooth(
            0.35,
            0.65,
            Math.sin(p.x * 0.0118 + p.z * 0.007) * 0.35 +
              Math.sin(p.x * 0.0039 - p.z * 0.011 + 2) * 0.35 +
              0.5,
          ),
      open = smooth(0.58, 0.7, patch - high * 0.25) * smooth(0.5, 0.25, steep),
      rock = smooth(0.42, 0.6, steep + (patch - 0.5) * 0.3);
    const wood = [1.15 + 0.5 * (patch - 0.5), 1.25, 1.05],
      field = [2.3, 2.35, 1.3],
      stone = [1.5, 1.35, 2.1];
    return wood.map((w, c) => lerp(lerp(lerp(w, field[c], open), stone[c], rock) * sun, w * 0.8, calm));
  });
  shape.deleteAttribute('aLand');
  return shape;
}
export async function ridges(kit) {
  const { phone } = kit,
    look = new THREE.MeshStandardMaterial({ map: CANOPY, vertexColors: true, roughness: 0.95 }),
    strip = (o, step, rows, tile, calm) =>
      dress(
        mountains({ ...o, step: phone ? step * 2.6 : step, rows: phone ? Math.round(rows * 0.6) : rows }),
        tile,
        calm,
      );
  const far = { base: FLOOR, long: 4800 };
  kit.loop(new THREE.Mesh(strip(NEAR, 13, 24, 74), look), NEAR.long);
  await kit.rest();
  const all = [];
  for (const [o, ...rest] of [
    [
      { ...far, side: 1, near: 430, deep: 460, high: 165, size: 430, sharp: 0.5, seed: 8, rise: 0.9 },
      30,
      18,
      120,
    ],
    [
      { ...far, side: 1, near: 1000, deep: 900, high: 330, size: 900, sharp: 0.45, seed: 12, rise: 0.9 },
      55,
      15,
      240,
      0.5,
    ],
    [
      { ...far, side: 1, near: 2200, deep: 1300, high: 520, size: 1600, sharp: 0.4, seed: 17, rise: 0.9 },
      90,
      12,
      420,
      0.9,
    ],
    [
      { ...far, side: -1, near: 420, deep: 700, high: 250, size: 600, sharp: 0.55, seed: 21, rise: 0.9 },
      55,
      14,
      180,
    ],
    [
      { ...far, side: -1, near: 1700, deep: 1400, high: 500, size: 1600, sharp: 0.4, seed: 27, rise: 0.9 },
      90,
      12,
      420,
      0.9,
    ],
  ]) {
    all.push(strip(o, ...rest));
    await kit.rest();
  }
  kit.loop(new THREE.Mesh(THREE.mergeGeometries(all), look), far.long);

  // Straight ahead three more ridges close the view. They are so far away that they hardly seem to come nearer, so they
  // move along with the rider, and only fall back a little
  const ahead = [
    strip(
      {
        side: 1,
        near: 950,
        deep: 420,
        high: 84,
        base: FLOOR,
        size: 420,
        sharp: 0.45,
        seed: 31,
        long: 3000,
        rise: 0.8,
      },
      30,
      10,
      130,
    ),
    strip(
      {
        side: 1,
        near: 1650,
        deep: 700,
        high: 170,
        base: FLOOR,
        size: 880,
        sharp: 0.4,
        seed: 36,
        long: 4400,
        rise: 0.8,
      },
      50,
      10,
      260,
      0.6,
    ),
    strip(
      {
        side: 1,
        near: 2700,
        deep: 1000,
        high: 300,
        base: FLOOR,
        size: 1650,
        sharp: 0.35,
        seed: 41,
        long: 6600,
        rise: 0.8,
      },
      80,
      10,
      420,
      1,
    ),
  ].map((shape, i) => shape.translate([-1500, -2200, -3300][i], 0, 0).rotateY(Math.PI / 2));
  const mesh = new THREE.Mesh(THREE.mergeGeometries(ahead), look),
    model = phone ? melted(mesh, kit.stack, false) : mesh;
  kit.group.add(model);
  kit.each(x => (model.position.x = x * 0.86));
}

// ------------------------------------------------------------------ mist
// a small cloudy picture that tiles
const fluff = () =>
  canvas(
    256,
    256,
    (pen, w) => {
      pen.fillStyle = '#000';
      pen.fillRect(0, 0, w, w);
      pen.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 260; i++) {
        const r = w * lerp(0.2, 0.03, i / 260) * (0.7 + 0.6 * hash(i)),
          x = hash(i + 500) * w,
          y = hash(i + 900) * w;
        for (const dx of [-w, 0, w])
          for (const dy of [-w, 0, w]) {
            if (x + dx < -r || x + dx > w + r || y + dy < -r || y + dy > w + r) continue;
            const g = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r),
              k = lerp(22, 40, i / 260) | 0;
            g.addColorStop(0, `rgba(${k},${k},${k},1)`);
            g.addColorStop(1, 'rgba(0,0,0,1)');
            pen.fillStyle = g;
            pen.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
          }
      }
    },
    { repeat: [1, 1], data: true },
  );
let clouds = null;
export const cloudy = () => (clouds ||= fluff());

/*
  A sheet of mist that lies in the valley. Every corner knows how deep the ground is below it (aDeep): where the land comes
  up through the sheet it fades away, so that no edge can be seen. The same before a tunnel, where the valley ends (see
  hills_land.js).
*/
export function valleyMist(kit) {
  const MIST = -15,
    step = 40,
    long = NEAR.long,
    n = long / step,
    hill = mountains({ ...NEAR, step, rows: 14 }),
    h = hill.attributes.position,
    rows = [];
  for (const z of [34, 46, 60, 78, 98])
    rows.push(Array.from({ length: n + 1 }, (_, i) => [i * step, z, height(i * step, z)]));
  for (let j = 1; j < 9; j++)
    rows.push(
      Array.from({ length: n + 1 }, (_, i) => {
        const k = j * (n + 1) + i;
        return [h.getX(k), h.getZ(k), h.getY(k)];
      }),
    );
  const pos = [],
    uv = [],
    deep = [],
    idx = [];
  rows.forEach((row, j) =>
    row.forEach(([x, z, y], i) => {
      pos.push(x, MIST, z);
      uv.push(x / 400, z / 400);
      deep.push(MIST - y);
      if (j && i) {
        const b = j * (n + 1) + i,
          a = b - n - 1;
        idx.push(a - 1, a, b - 1, a, b, b - 1);
      }
    }),
  );
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aDeep', new THREE.Float32BufferAttribute(deep, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const look = soft({
    names: `
      #ifdef VERTEX
      attribute float aDeep;
      #endif
      uniform sampler2D uFluff; varying float vDeep, vFlat, vLeft;`,
    uniforms: { uFluff: { value: cloudy() } },
    place:
      'vDeep = aDeep; vLeft = uCave.x - at.x; vFlat = clamp(distance(at, cameraPosition) / 260., 0., 1.);',
    look: `
      float a = texture2D(uFluff, vUv * 2.1 + vec2(uTime * .0011, 0.)).r, b = texture2D(uFluff, vUv * 5.3 + vec2(uTime * .0019, .3)).r;
      float ends = vLeft < -119. ? 1. : smoothstep(195., 290., vLeft);
      float thick = smoothstep(.30, .75, a * .75 + b * .35) * smoothstep(0., 9., vDeep) * vFlat * ends;
      return vec4((sunlight() * .16 + skylight(vec3(0., 1., 0.)) * .30) * 1.05, thick * .82);`,
    side: THREE.DoubleSide,
  });
  leapfrog(kit, new THREE.Mesh(g, look), long);
}

// ------------------------------------------------------------------ the railway bridge
/*
  It comes out of the mountain on the left, crosses the road high above it, and then the whole valley. The road lies
  below the middle of an arch, and nothing of that arch is lower than 17 m above the road, because the rider flies there.
*/
const SPAN = 20, // metres from one pier to the next
  ARCHES = 13,
  START = -2.5 * SPAN, // where the bridge begins, counted from the middle of the road
  DECK = 22, // how high above the road the rails are
  ROUND = 8.3, // half the width of an arch
  SPRING = -9.5, // where an arch begins to be round, counted from the rails
  THICK = 4.6, // from one side of the bridge to the other
  STONES = 6.4; // so many metres of masonry are in the picture
// courses of cut granite, dark in the joints, with lichen, moss and old rain. It tiles
const masonry = px =>
  canvas(
    px,
    px,
    (pen, w) => {
      const r = n => hash(n * 7.13 + 2),
        ROWS = 8,
        high = w / ROWS,
        wide = w / 4;
      pen.fillStyle = '#2b2a22';
      pen.fillRect(0, 0, w, w);
      for (let row = 0; row < ROWS; row++)
        for (let i = 0; i < 4; i++) {
          const n = row * 4 + i,
            [x0, x1] = [i, i + 1].map(
              k => (k + (row % 2) / 2 + 0.25 * (r(row * 4 + (k % 4) + 60) - 0.5)) * wide,
            ), // no two blocks equally long
            tone = 0.86 + 0.26 * r(n),
            stone = r(n + 100) < 0.25 ? [150, 132, 102] : [146, 139, 122],
            gap = w * 0.006;
          for (const dx of [0, -w]) {
            const [x, y, long, tall] = [x0 + dx + gap, row * high + gap, x1 - x0 - 2 * gap, high - 2 * gap];
            pen.fillStyle = `rgb(${stone.map(c => Math.round(c * tone))})`;
            pen.fillRect(x, y, long, tall);
            pen.fillStyle = 'rgba(255,246,220,.22)'; // light on the upper edge, shade on the lower one
            pen.fillRect(x, y, long, gap * 1.5);
            pen.fillStyle = 'rgba(10,12,8,.35)';
            pen.fillRect(x, y + tall - gap * 1.5, long, gap * 1.5);
          }
        }
      spots(pen, w, 520, i => [
        ['rgba(20,20,16,.22)', 'rgba(222,214,190,.20)', 'rgba(62,78,34,.42)'][i % 3],
        0.004 + 0.022 * r(i + 200) ** 3,
      ]);
      // black where the water runs down
      for (let i = 0; i < 9; i++) {
        const x = r(i + 700) * w * 0.9,
          half = w * (0.012 + 0.035 * r(i + 720)),
          g = pen.createLinearGradient(x, 0, x + half * 2, 0);
        g.addColorStop(0, 'rgba(14,15,12,0)');
        g.addColorStop(0.5, `rgba(14,15,12,${0.25 + 0.3 * r(i + 740)})`);
        g.addColorStop(1, 'rgba(14,15,12,0)');
        pen.fillStyle = g;
        pen.fillRect(x, 0, half * 2, w);
      }
    },
    { repeat: [1, 1] },
  );
// round spots all over a picture that tiles. look(i) => [colour, radius as a part of the width]
function spots(pen, w, many, look) {
  for (let i = 0; i < many; i++) {
    const [colour, size] = look(i);
    pen.fillStyle = colour;
    for (const dx of [0, -w])
      for (const dy of [0, -w]) {
        pen.beginPath();
        pen.ellipse(
          hash(i * 3.3 + 1) * w + w * 0.02 + dx,
          hash(i * 5.9 + 4) * w + w * 0.02 + dy,
          size * w * 1.3,
          size * w,
          0,
          0,
          7,
        );
        pen.fill();
      }
  }
}
// the side of the bridge as a flat shape with holes. low: how far down the piers reach
function archedWall(low) {
  const long = ARCHES * SPAN,
    wall = new THREE.Shape();
  wall.moveTo(0, low);
  wall.lineTo(long, low);
  wall.lineTo(long, 0);
  wall.lineTo(0, 0);
  for (let i = 0; i < ARCHES; i++) {
    const middle = (i + 0.5) * SPAN,
      foot = ROUND - 0.9, // the piers are thicker at the bottom
      hole = new THREE.Path();
    hole.moveTo(middle - foot, low + 0.01);
    hole.lineTo(middle + foot, low + 0.01);
    hole.lineTo(middle + ROUND, SPRING);
    hole.absarc(middle, SPRING, ROUND, 0, Math.PI, false);
    hole.lineTo(middle - foot, low + 0.01);
    wall.holes.push(hole);
  }
  return wall;
}
// the ring of wedge-shaped stones round every arch, on both sides
function archStones(all, stone, bits) {
  const HIGH = 0.6; // metres. One course of the picture is laid round the arch, so its joints point to the middle
  for (let i = 0; i < ARCHES; i++)
    for (const side of [0, Math.PI]) {
      const ring = new THREE.RingGeometry(ROUND - 0.02, ROUND + HIGH, bits, 1, 0, Math.PI),
        { uv, position: p } = ring.attributes;
      for (let k = 0; k < p.count; k++)
        uv.setXY(
          k,
          (Math.atan2(p.getY(k), p.getX(k)) * ROUND * 1.7) / STONES,
          (Math.hypot(p.getX(k), p.getY(k)) - ROUND) / HIGH / 8,
        );
      all.add(
        stone,
        ring
          .translate(0, 0, THICK / 2 + 0.07)
          .rotateY(side)
          .translate((i + 0.5) * SPAN, SPRING, 0),
      );
    }
}
export async function bridge(kit) {
  const { phone } = kit,
    low = FLOOR - DECK - 1.5,
    long = ARCHES * SPAN,
    beam = (high, thick, y, z) =>
      new THREE.BoxGeometry(long, high, thick, ARCHES * 2, 1, 1).translate(long / 2, y, z),
    block = (wide, top, bottom, deep, x, z, rows = 1) =>
      new THREE.BoxGeometry(wide, top - bottom, deep, 1, rows, 1).translate(x, (top + bottom) / 2, z),
    picture = masonry(phone ? 256 : 512),
    stone = new THREE.MeshStandardMaterial({ map: picture, vertexColors: true, roughness: 0.8 }),
    all = new Merge(),
    rings = new Merge();
  if (!phone) Object.assign(stone, { bumpMap: picture, bumpScale: 3 });
  await kit.rest();
  all.add(
    stone,
    new THREE.ExtrudeGeometry(archedWall(low), {
      depth: THICK,
      bevelEnabled: false,
      curveSegments: phone ? 6 : 16,
    }).translate(0, 0, -THICK / 2),
  );
  await kit.rest();
  for (const side of [-1, 1]) {
    all.add(stone, beam(0.95, 0.45, 0.45, side * 2.35), beam(0.35, 0.5, -0.35, side * 2.5)); // a wall beside the rails, a ledge below it
    for (let i = 0; i <= ARCHES; i++)
      all.add(
        stone,
        block(1.7, -0.5, low, 0.7, i * SPAN, side * 2.4, phone ? 5 : 12),
        block(2.1, SPRING + 0.35, SPRING - 0.35, 1.1, i * SPAN, side * 2.4),
      ); // a pillar in front of every pier, with a band where the arches begin
    if (!phone) for (let x = 1; x < long; x += 2) all.add(stone, block(0.5, -0.5, -1.1, 0.4, x, side * 2.45)); // small stones that carry the ledge
  }
  archStones(rings, stone, phone ? 8 : 18);
  await kit.rest();
  const [[body]] = all.parts(),
    [[ring]] = rings.parts();
  layStones(body);
  const parts = [body, ring].map(shape => [
    weathered(shape, low)
      .rotateY(-Math.PI / 2)
      .translate(0, DECK, START),
    stone,
  ]);
  landmark(kit, whole(kit, parts), PLAN.bridge, 520);
}
// courses that run level all round the piers
function layStones(shape) {
  const { uv, position: p, normal: n } = shape.attributes;
  for (let i = 0; i < p.count; i++) {
    const across = Math.abs(n.getX(i)) > 0.7,
      flat = Math.abs(n.getY(i)) > 0.7;
    uv.setXY(i, (across ? p.getZ(i) : p.getX(i)) / STONES, (flat ? p.getZ(i) : p.getY(i)) / STONES);
  }
}
// a hundred years of rain: dark below the wall, moss on top and at the feet of the piers
function weathered(shape, low) {
  return coloured(shape, (q, out) => {
    const wet = smooth(0.45, 0.75, hash(Math.round(q.x * 1.3) * 3.7 + Math.round(q.y / 4))),
      moss = clamp(
        smooth(-13, low * 0.75, q.y) * 0.8 +
          out.y * 0.5 +
          (hash(Math.round(q.x * 0.7) + Math.round(q.y / 4) * 9) - 0.5) * 0.6,
        0,
        1,
      ),
      k = lerp(1.1, 0.6, wet) * (out.y < -0.3 ? 0.5 : 1); // dark below the arches
    return [0.42, 0.66, 0.22].map(green => lerp(1, green, moss) * k);
  });
}

// ------------------------------------------------------------------ the train
// a steam engine. Its front points along x
function engine(all, sides) {
  const black = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.4 }),
    red = new THREE.MeshStandardMaterial({ color: 0x8d2219, roughness: 0.5 });
  all.add(
    black,
    new THREE.CylinderGeometry(0.72, 0.72, 4.6, sides).rotateZ(Math.PI / 2).translate(3.4, 1.9, 0),
    new THREE.CylinderGeometry(0.2, 0.16, 0.9, sides).translate(5.1, 2.9, 0),
    box(0.2, 6, 0.4, 1.1, 1.9, 0.05),
    box(-3.6, -0.4, 0.6, 2.3, 2.1, 0.08), // the coal
    box(-0.2, 1.4, 1, 3.4, 2.2, 0.08), // the driver's cab
  );
  all.add(red, box(5.9, 6.2, 0.4, 1.1, 2.2, 0.04));
  return black;
}
const CARRIAGES = 5,
  APART = 9.6, // metres from one carriage to the next
  LENGTH = 6 + 4.6 + CARRIAGES * APART; // of the whole train
function carriages(all, sides, black) {
  const paint = canvas(256, 64, (pen, w, h) => {
      pen.fillStyle = '#1d3f7c';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#e6d8ae';
      pen.fillRect(0, h * 0.18, w, h * 0.4);
      pen.fillStyle = '#10161c';
      for (let i = 0; i < 10; i++) pen.fillRect(10 + i * 24.4, h * 0.22, 15, h * 0.3); // windows
      pen.fillStyle = 'rgba(0,0,0,.35)';
      pen.fillRect(0, h * 0.9, w, h * 0.1);
    }),
    side = new THREE.MeshStandardMaterial({ map: paint, roughness: 0.4 }),
    roof = new THREE.MeshStandardMaterial({ color: 0x8f9596, roughness: 0.6 }),
    half = new THREE.CylinderGeometry(1.42, 1.42, 9.2, sides, 1, false, -Math.PI / 2, Math.PI)
      .rotateZ(Math.PI / 2)
      .scale(1, 0.38, 1);
  for (let i = 0; i < CARRIAGES; i++) {
    const x = -4.6 - i * APART;
    for (const s of [-1, 1]) {
      all.add(
        side,
        new THREE.PlaneGeometry(9, 2.1).rotateY(s > 0 ? 0 : Math.PI).translate(x - 4.5, 1.95, s * 1.3),
      );
      all.add(
        side,
        new THREE.PlaneGeometry(2.6, 2.1).rotateY((s * Math.PI) / 2).translate(s > 0 ? x : x - 9, 1.95, 0),
      );
    }
    all.add(roof, half.clone().translate(x - 4.5, 2.98, 0));
    all.add(black, box(x - 8.6, x - 0.4, 0.35, 0.92, 1.8, 0.04));
  }
}
/*
  The train comes across the valley, over the road, and goes into the mountain. It moves as fast as the rider, so that
  both reach the crossing at about the same time, and it goes on slowly if the rider stops.
*/
export function train(kit) {
  const all = new Merge(),
    sides = kit.sides(12),
    whole = new THREE.Group(),
    FROM = START + ARCHES * SPAN + 20, // where it waits: behind the other end of the bridge
    AWAY = 390, // it starts when the bridge is so far ahead of the rider
    SLOW = 9; // metres in a second
  carriages(all, sides, engine(all, sides));
  whole.add(kit.phone ? melted(all.into(), kit.stack, false) : all.into(), steam());
  whole.rotation.y = Math.PI / 2; // its front points to the road
  kit.group.add(whole);
  let gone = 0,
    here = -1;
  kit.each((x, time, dt) => {
    const at = Math.floor((x + AWAY - PLAN.bridge) / LONG + 1e-6) * LONG + PLAN.bridge, // this bridge
      came = x + AWAY - at; // so far the rider has come since the train started
    gone = at === here ? Math.max(gone + SLOW * dt, came) : came;
    here = at;
    whole.position.set(at, DECK, FROM - gone);
    whole.visible = at > x - 20 && FROM - gone > START - LENGTH;
  });
}
// white clouds that stay behind the chimney
function steam() {
  const many = 9,
    g = new THREE.InstancedBufferGeometry(),
    square = new THREE.PlaneGeometry(1, 1);
  g.index = square.index;
  g.setAttribute('position', square.attributes.position);
  g.setAttribute('uv', square.attributes.uv);
  g.instanceCount = many;
  g.setAttribute(
    'aNumber',
    new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: many }, (_, i) => i / many)), 1),
  );
  const look = soft({
    names: `
      #ifdef VERTEX
      attribute float aNumber;
      #endif
      uniform sampler2D uFluff; varying float vAge;`,
    uniforms: { uFluff: { value: cloudy() } },
    place: `float age = fract(uTime * .22 + aNumber); vAge = age;
      vec3 root = (modelMatrix * vec4(5.1 - age * 24., 3.6 + age * 5.5, 0., 1.)).xyz, right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      at = root + (right * position.x + vec3(0., 1., 0.) * position.y) * (1.4 + age * 7.);`,
    look: `float r = length(vUv - .5) * 2., n = texture2D(uFluff, vUv * .5 + vAge).r, a = smoothstep(1., .2, r + (.5 - n) * .7) * (1. - vAge) * .75;
      return vec4(sunlight() * .3 + skylight(vec3(0., 1., 0.)) * .33, a);`,
  });
  const mesh = new THREE.Mesh(g, look);
  mesh.frustumCulled = false;
  return mesh;
}

// ------------------------------------------------------------------ the hamlet
// a wall with a door and two windows, damp at the bottom
const houseFront = () =>
  canvas(256, 128, (pen, w, h) => {
    pen.fillStyle = '#d9cdb4';
    pen.fillRect(0, 0, w, h);
    const damp = pen.createLinearGradient(0, h * 0.45, 0, h);
    damp.addColorStop(0, 'rgba(90,70,40,0)');
    damp.addColorStop(1, 'rgba(86,62,36,.75)');
    pen.fillStyle = damp;
    pen.fillRect(0, 0, w, h);
    for (const [x, y, wide, high, colour] of [
      [26, 34, 34, 40, '#2c4a52'],
      [108, 30, 36, 98, '#33231a'],
      [190, 34, 34, 40, '#2c4a52'],
    ]) {
      pen.fillStyle = '#5b4430';
      pen.fillRect(x - 4, y - 4, wide + 8, high + 8);
      pen.fillStyle = colour;
      pen.fillRect(x, y, wide, high);
    }
  });
// four slopes that meet in a short ridge
function hippedRoof() {
  const corner = (x, z) => [x * 4.7, 2.35, z * 3.3],
    [A, B, C, D] = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)],
    [P, Q] = [
      [-2, 4.6, 0],
      [2, 4.6, 0],
    ],
    wide = [
      [0, 0],
      [1, 0],
      [0.71, 1],
      [0, 0],
      [0.71, 1],
      [0.29, 1],
    ],
    narrow = [
      [0, 0],
      [0.7, 0],
      [0.35, 1],
    ],
    g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([A, B, Q, A, Q, P, C, D, P, C, P, Q, B, C, Q, D, A, P].flat(), 3),
  );
  g.setAttribute('uv', new THREE.Float32BufferAttribute([wide, wide, narrow, narrow].flat(2), 2));
  g.computeVertexNormals();
  return g;
}
// where each house stands: [metres from the beginning of the terrace, metres from the road, how it is turned]
const HOUSES = [
    [4, 27, 0.3],
    [19, 24, -0.2],
    [35, 29, 0.15],
    [52, 25, 0.5],
    [12, 37, 1.5],
    [29, 39, 0.1],
    [46, 38, -0.4],
    [22, 47, 0.7],
  ],
  WASH = [
    [1, 1, 1],
    [1, 0.9, 0.75],
    [0.8, 0.95, 1.05],
  ]; // the colours of the walls
export function hamlet(kit) {
  const wall = new THREE.MeshStandardMaterial({ map: houseFront(), roughness: 0.9 }),
    tiles = surface('roof_tiles', { repeat: [3.2, 1.8], relief: 1.4, color: 0xd6a48c }),
    house = new Merge(),
    [begins] = PLAN.hamlet;
  for (const s of [0, 1, 2, 3]) {
    const [wide, off] = s % 2 ? [4.6, 3.7] : [7.4, 2.3];
    house.add(wall, new THREE.PlaneGeometry(wide, 3.6).translate(0, 0.9, off).rotateY((s * Math.PI) / 2));
  }
  house.add(tiles, hippedRoof());
  const parts = house.parts().map(([shape, material]) => {
    material.vertexColors = true;
    const all = HOUSES.map(([x, z, turn], i) => {
      const size = 0.95 + 0.25 * hash(i * 3.7);
      return coloured(shape.clone(), () => (material === wall ? WASH[i % 3] : [1, 1, 1]))
        .rotateY(turn)
        .scale(size, size, size)
        .translate(x, height(begins + x, z), z);
    });
    return [THREE.mergeGeometries(all), material];
  });
  landmark(kit, whole(kit, parts), begins, kit.phone ? 350 : 420);
}
