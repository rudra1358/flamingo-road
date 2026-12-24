/*
  snow_houses.js: the two buildings one remembers.

    shrine      a white dome on steps with a golden spire, on the right side of the road, flags hanging from its top
    monastery   a small town of white houses that climbs up a rock on the left: walls that lean inwards, a dark red band
                below every roof, black window frames, and roofs of gold. One sees it from far away, and for a long time
*/
import * as THREE from '../three.module.min.js';
import { shared, surface } from '../kit.js';
import { canvas, lathe, rod } from '../shapes.js';
import { clamp, hash, lerp, smooth } from '../sums.js';
import { gather, stringOfFlags } from './snow_flags.js';
import { height, place } from './snow_land.js';
import { freshSnow, snowyRock } from './snow_rock.js';

const paint = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...more });
const gold = () => paint(0xe0a030, { metalness: 0.75, roughness: 0.34 });

// a block that gets narrower towards the top; its walls carry a picture of so many metres. half: half its width and depth
function battered(x, y, z, wide, deep, high, lean, tile = [1, 1], rows = [0, 1]) {
  const pos = [],
    uv = [],
    index = [],
    corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
  let round = 0;
  for (let side = 0; side < 4; side++) {
    const [a, b] = [corners[side], corners[(side + 1) % 4]],
      long = side % 2 ? deep : wide,
      base = pos.length / 3;
    for (const t of rows)
      for (const [end, c] of [a, b].entries()) {
        const k = 1 - (lean * t * high) / Math.min(wide, deep);
        pos.push(x + (c[0] * wide * k) / 2, y + t * high, z + (c[1] * deep * k) / 2);
        uv.push((round + end * long) / tile[0], Math.max(0.02, 1 - ((1 - t) * high) / tile[1]));
      }
    for (let r = 0; r < rows.length - 1; r++) {
      const q = base + r * 2;
      index.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
    }
    round += long;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
// a soft slab of snow that lies on something flat
function snowOn(kit, x, y, z, wide, deep, thick) {
  const n = kit.phone ? 3 : 8,
    g = new THREE.BoxGeometry(wide, thick, deep, n, 1, n),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [a, b] = [p.getX(i) / wide, p.getZ(i) / deep],
      rim = Math.max(Math.abs(a), Math.abs(b)) * 2,
      up = p.getY(i) > 0;
    if (up) p.setY(i, thick / 2 + thick * (0.35 * Math.sin(a * 7 + b * 5 + x) - 0.7 * smooth(0.6, 1, rim)));
    p.setX(i, p.getX(i) * (up ? 0.97 : 1.03));
    p.setZ(i, p.getZ(i) * (up ? 0.97 : 1.03));
  }
  g.computeVertexNormals();
  return g.translate(x, y + thick / 2, z);
}

// ------------------------------------------------------------------ the shrine
// the panels around the foot of the dome: a painted frame with a flower in it
const panels = () =>
  canvas(
    512,
    128,
    (g, w, h) => {
      g.fillStyle = '#f3efe6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#8e2018';
      g.fillRect(0, 0, w, 14);
      g.fillStyle = '#d99a2b';
      g.fillRect(0, 14, w, 6);
      for (let i = 0; i < 4; i++) {
        const x = i * 128 + 64;
        g.fillStyle = ['#1f56b8', '#b3231f', '#1d7a4c', '#d98a1c'][i];
        g.fillRect(x - 42, 34, 84, 74);
        g.strokeStyle = '#e9b445';
        g.lineWidth = 6;
        g.strokeRect(x - 42, 34, 84, 74);
        g.fillStyle = '#f6e3b0';
        for (let k = 0; k < 8; k++) {
          g.beginPath();
          g.ellipse(x + 17 * Math.cos(k * 0.785), 71 + 17 * Math.sin(k * 0.785), 9, 5, k * 0.785, 0, 7);
          g.fill();
        }
      }
      // rain and dust run down from every ledge
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(110,90,70,${0.03 + 0.06 * hash(i)})`;
        g.fillRect(hash(i + 50) * w, 20, 3 + 8 * hash(i + 90), 30 + 80 * hash(i + 130));
      }
    },
    { repeat: [1, 1] },
  );

export async function shrine(kit) {
  const white = surface('plaster_white', { repeat: [3, 2], relief: 0.8 }),
    frieze = paint(0xffffff, { map: panels() }),
    red = paint(0x8e2018),
    shining = gold(),
    snow = freshSnow(),
    parts = [];
  white.color.setRGB(1.7, 1.62, 1.55); // the photograph is a grey one
  let y = -0.5;
  for (const [wide, high] of [
    [6.6, 0.95],
    [5.7, 0.5],
    [4.9, 0.5],
  ]) {
    parts.push([battered(0, y, 0, wide, wide, high, 0.12, [4, 4]), white]);
    y += high;
    parts.push([snowOn(kit, 0, y - 0.02, 0, wide * 0.99, wide * 0.99, 0.13), snow]);
  }
  parts.push(
    [battered(0, y, 0, 4.2, 4.2, 1.05, 0, [4.2, 1.05]), frieze],
    [snowOn(kit, 0, y + 1.03, 0, 4.3, 4.3, 0.12), snow],
  );
  y += 1.05;
  const dome = lathe(
    [
      [1.55, 0],
      [1.62, 0.12],
      [1.85, 0.9],
      [1.96, 1.5],
      [1.88, 2.0],
      [1.5, 2.42],
      [0.85, 2.66],
      [0.4, 2.72],
    ],
    kit.sides(40),
  ).translate(0, y, 0);
  parts.push([dome, white]);
  // fresh snow on the shoulder of the dome, thicker on the side the wind did not reach
  const cap = lathe(
    [
      [1.78, 2.12],
      [1.86, 2.26],
      [1.58, 2.56],
      [0.95, 2.8],
      [0.5, 2.8],
    ],
    kit.sides(36),
  );
  const p = cap.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    if (p.getY(i) < 2.3) p.setY(i, p.getY(i) + 0.16 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 7));
  }
  parts.push([cap.translate(0, y, 0), snow]);
  y += 2.66;
  parts.push([battered(0, y, 0, 1.25, 1.25, 0.85, 0, [1.25, 0.9]), paint(0xf0e6d0)]);
  parts.push(
    [battered(0, y + 0.18, 0, 1.29, 1.29, 0.16, 0), red],
    [battered(0, y + 0.85, 0, 1.5, 1.5, 0.16, -0.3), shining],
  );
  y += 1;
  // thirteen rings, one for every step on the way
  const rings = [[0.62, 0]];
  for (let i = 0; i < 13; i++) {
    const r = lerp(0.6, 0.14, i / 12);
    rings.push([r, i * 0.19 + 0.03], [r, i * 0.19 + 0.13], [r * 0.86, i * 0.19 + 0.16]);
  }
  parts.push([lathe(rings, kit.sides(24)).translate(0, y, 0), shining]);
  y += 2.5;
  parts.push([
    lathe(
      [
        [0.05, 0],
        [0.5, 0.02],
        [0.56, 0.12],
        [0.46, 0.22],
        [0.1, 0.34],
        [0.06, 0.6],
        [0.17, 0.72],
        [0.02, 1.0],
      ],
      kit.sides(20),
    ).translate(0, y, 0),
    shining,
  ]);
  await kit.rest();
  const top = y + 0.2,
    ends = kit.phone
      ? [
          [-13, -6],
          [12, -6.5],
          [-11, 8],
          [12, 9],
        ]
      : [
          [-13, -6],
          [12, -6.5],
          [-11, 8],
          [12, 9],
          [-15, 1.5],
          [15, 1],
          [0, 12],
        ];
  ends.forEach(([x, z], i) => {
    parts.push(...stringOfFlags(kit, [0, top, 0], [x, 1.1, z], { sag: 1.1, size: 0.5, seed: 20 + i }));
    parts.push([rod([x, -2, z], [x, 1.5, z], 0.05, 0.04, 6), red]);
  });
  place(
    kit,
    [
      { x: 372, z: 14.2, y: 0, fixed: true },
      { x: 604, z: 11.5, y: 0, fixed: true, size: 0.62 },
    ],
    { parts: gather(parts), near: -45, far: 420 },
  );
}

// ------------------------------------------------------------------ the monastery
const STOREY = 3.1; // metres
// two storeys with four windows each, 8.8 x 6.2 m, and plain wall below
const front = () =>
  canvas(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = '#efe9dd';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(${hash(i) > 0.5 ? '255,255,255' : '150,128,100'},${0.04 + 0.08 * hash(i + 7)})`;
        g.fillRect(hash(i + 300) * w, hash(i + 600) * h, 6 + 22 * hash(i + 900), 40 + 140 * hash(i + 1200));
      }
      for (let row = 0; row < 2; row++)
        for (let i = 0; i < 4; i++) {
          const x = i * 128 + 64,
            y = 70 + row * 230;
          g.fillStyle = '#15110f'; // the black frame gets wider towards the ground
          g.beginPath();
          g.moveTo(x - 32, y);
          g.lineTo(x + 32, y);
          g.lineTo(x + 41, y + 138);
          g.lineTo(x - 41, y + 138);
          g.fill();
          g.fillStyle = '#3b2a22';
          g.fillRect(x - 21, y + 14, 42, 108);
          g.fillStyle = '#d8a13a';
          for (const q of [0.33, 0.66]) g.fillRect(x - 21, y + 14 + 108 * q, 42, 4);
          g.fillRect(x - 2, y + 14, 4, 108);
          g.fillStyle = '#a3271c'; // a short curtain, and snow on the ledge
          g.fillRect(x - 40, y - 14, 80, 16);
          g.fillStyle = '#f1c453';
          g.fillRect(x - 40, y - 2, 80, 5);
          g.fillStyle = '#ffffff';
          g.fillRect(x - 44, y - 22, 88, 9);
          g.fillRect(x - 43, y + 134, 86, 9);
        }
    },
    { repeat: [1, 1] },
  );

// the rock it stands on: how high above the road. Counted from its middle
const SIZE = [62, 46];
function rockHeight(x, z) {
  const d = Math.hypot(x / 29, (z + 1) / 21),
    folds =
      1.6 * Math.sin(x * 0.42 + z * 0.23) +
      1.1 * Math.sin(x * 0.21 - z * 0.52 + 2) +
      0.6 * Math.sin(x * 1.1 + z * 0.9),
    ledge = 17 * smooth(1, 0.74, d) + 13 * smooth(0.66, 0.1, d) + folds * smooth(1.05, 0.8, d);
  return ledge + 1.7 * Math.sin(ledge * 0.9) * smooth(1.1, 0.7, d); // steps in the rock
}
function crag(kit, at) {
  const g = new THREE.PlaneGeometry(...SIZE, ...(kit.phone ? [26, 18] : [84, 62])).rotateX(-Math.PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    p.setY(i, Math.max(height(at.x + x, at.z + z) - 1.5, rockHeight(x, z) + at.ground - 2));
  }
  g.computeVertexNormals();
  return snowyRock(kit, g);
}

// a roof of gold with corners that curl up
function goldenRoof(x, y, z, wide, deep, high) {
  const rows = [
      [1, 0.1],
      [0.8, 0.12],
      [0.55, 0.38],
      [0.3, 0.8],
      [0.24, 1],
    ],
    n = 4,
    pos = [],
    index = [];
  for (const [out, up] of rows)
    for (let side = 0; side < 4; side++)
      for (let i = 0; i < n; i++) {
        const t = (i / n) * 2 - 1,
          corner = Math.abs(t) ** 3 * (out > 0.7 ? 0.16 : 0),
          [a, b] = [
            [t, -1],
            [1, t],
            [-t, 1],
            [-1, -t],
          ][side];
        const ridge = Math.max(out, 0.55); // along its length the roof ends in a ridge, not in a point
        pos.push(x + (a * wide * ridge) / 2, y + (up + corner) * high, z + (b * deep * out) / 2);
      }
  const round = 4 * n;
  for (let r = 0; r < rows.length - 1; r++)
    for (let i = 0; i < round; i++) {
      const a = r * round + i,
        b = r * round + ((i + 1) % round);
      index.push(a, a + round, b, b, a + round, b + round);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2),
  );
  flat.computeVertexNormals();
  return flat;
}

// the houses: [x, z, wide, deep, storeys, roof of gold]. x along the road, z from the middle of the rock, + towards the road
const HOUSES = [
  [-20, 9, 9, 7, 2, 0],
  [-11, 11, 11, 7, 3, 0],
  [1, 12, 12, 7, 2, 0],
  [12, 10, 10, 7, 3, 0],
  [21, 6, 8, 7, 2, 0],
  [-15, 2, 11, 8, 3, 0],
  [-3, 4, 14, 9, 4, 0],
  [10, 1, 11, 9, 3, 1],
  [-9, -6, 10, 8, 3, 1],
  [3, -6, 13, 9, 4, 1],
];
export async function monastery(kit) {
  const at = { x: 446, z: -68 };
  at.ground = height(at.x, at.z);
  const wall = paint(0xffffff, { map: front() }),
    red = paint(0x6f1d16),
    shining = gold(),
    snow = freshSnow(),
    parts = crag(kit, at);
  await kit.rest();
  for (const [x, z, wide, deep, storeys, roof] of HOUSES) {
    const foot = at.ground + rockHeight(x, z) - 2,
      high = storeys * STOREY + 3,
      base = foot - 3 + (hash(x * 3 + z) - 0.5),
      top = base + high,
      shrink = 1 - (0.13 * high) / Math.min(wide, deep);
    parts.push([
      battered(
        x,
        base,
        z,
        wide,
        deep,
        high,
        0.13,
        [8.8, 6.2 * (512 / 460)],
        [0, clamp(1 - 6.6 / high, 0.05, 0.9), 1],
      ),
      wall,
    ]);
    const [w, d] = [wide * shrink, deep * shrink];
    parts.push([battered(x, top, z, w + 0.25, d + 0.25, 1.15, 0), red]);
    parts.push([battered(x, top + 1.15, z, w + 0.6, d + 0.6, 0.22, 0), paintOnce(0xf0e8d8)]);
    parts.push([snowOn(kit, x, top + 1.33, z, w + 0.55, d + 0.55, 0.3), snow]);
    for (let i = 0; i < Math.floor(w / 2.6); i++) {
      const u = x - w / 2 + 1.4 + i * 2.6;
      parts.push([
        new THREE.CircleGeometry(0.34, kit.sides(14)).translate(u, top + 0.6, z + d / 2 + 0.17),
        shining,
      ]);
    }
    if (roof) {
      parts.push([battered(x, top + 1.4, z, w * 0.62, d * 0.62, 2.1, 0), red]);
      parts.push([goldenRoof(x, top + 3.3, z, w * 0.92, d * 0.98, 2.5), shining]);
      parts.push([rod([x, top + 5.7, z], [x, top + 7.2, z], 0.2, 0.03, kit.sides(8)), shining]);
    }
  }
  place(kit, [{ ...at, y: 0, fixed: true }], {
    parts: gather(parts),
    near: -60,
    far: kit.phone ? 480 : 640,
    shadow: !kit.phone,
  });
}
const paintOnce = colour => shared('house ' + colour, () => paint(colour));
