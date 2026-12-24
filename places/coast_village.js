/*
  coast_village.js: the village on the land side of the palm coast (see coast.js): low houses with tiled roofs and
  verandas, a small white chapel, a tea stall, hammocks, and what grows in the gardens.

  All houses are built the same way: walls and roofs out of flat pieces (slab, in coast_tools.js) with a photograph of
  plaster or of roof tiles on them, and doors and windows out of one painted picture. Dirt, and the shade below the
  eaves, are painted into the corners of the pieces.
*/
import * as THREE from '../three.module.min.js';
import { V, canvas, lathe, rod } from '../shapes.js';
import { bumps, crop, dice, pipe } from '../parts.js';
import { cards, leafy, stem } from '../plants.js';
import { TAU, lerp, smooth } from '../sums.js';
import { coloured } from './coast_beach.js';
import { dress, glue, slab, spots } from './coast_tools.js';

// ------------------------------------------------------------------ doors, windows and signs
// where they are in the picture: x, y, width, height in dots
const W = 1024,
  H = 512,
  DOORS = [
    [0, 0, 170, 340],
    [170, 0, 170, 340],
  ],
  WINDOWS = [
    [340, 0, 200, 210],
    [540, 0, 200, 210],
    [740, 0, 200, 210],
  ],
  ROSE = [340, 220, 120, 120],
  TEA = [0, 344, 420, 96],
  SHELF = [470, 220, 400, 200],
  LAMP = [960, 20, 40, 40];
function openings() {
  return canvas(W, H, g => {
    const r = dice(77);
    g.fillStyle = '#6b5a48';
    g.fillRect(0, 0, W, H);
    const wear = (x, y, w, h, n = 120) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 2 ? `rgba(255,240,210,${r(0.03, 0.2)})` : `rgba(20,12,6,${r(0.05, 0.28)})`;
        g.fillRect(x + r(0, w - 8), y + r(0, h - 6), r(1, 4), r(4, 34));
      }
    };
    const frame = (x, y, w, h, colour, thick) => {
      g.fillStyle = colour;
      g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(0,0,0,.35)';
      g.lineWidth = 3;
      g.strokeRect(x + thick, y + thick, w - 2 * thick, h - 2 * thick);
    };
    // two doors of planks with panels. The second one stands open, and a lamp is lit inside
    DOORS.forEach(([x, y, w, h], i) => {
      frame(x, y, w, h, i ? '#d8cdb4' : '#e6dcc6', 14);
      const inside = [x + 14, y + 14, w - 28, h - 14];
      if (i) {
        const glow = g.createLinearGradient(0, y, 0, y + h);
        glow.addColorStop(0, '#5a3413');
        glow.addColorStop(0.35, '#f0a844');
        glow.addColorStop(1, '#6b3a18');
        g.fillStyle = glow;
        g.fillRect(...inside);
        g.fillStyle = 'rgba(40,20,10,.75)';
        g.fillRect(x + 30, y + 190, 46, 150);
        g.fillStyle = '#2d6a63';
        g.fillRect(x + w - 58, y + 14, 44, h - 14);
      } else {
        g.fillStyle = '#23596e';
        g.fillRect(...inside);
      }
      for (const px of i ? [x + w - 52] : [x + 24, x + 90])
        for (const [py, ph] of [
          [30, 90],
          [136, 80],
          [232, 92],
        ]) {
          g.fillStyle = 'rgba(0,0,0,.28)';
          g.fillRect(px, y + py, i ? 32 : 56, ph);
          g.fillStyle = 'rgba(255,255,255,.10)';
          g.fillRect(px + 5, y + py + 5, i ? 22 : 46, ph - 10);
        }
      wear(x, y, w, h);
    });
    // windows with shutters: blue, green, and one with iron bars in front of lamp light
    WINDOWS.forEach(([x, y, w, h], i) => {
      frame(x, y, w, h, '#ece3cf', 12);
      if (i === 2) {
        const glow = g.createRadialGradient(x + w / 2, y + h * 0.4, 10, x + w / 2, y + h / 2, 130);
        glow.addColorStop(0, '#ffc25e');
        glow.addColorStop(1, '#7a4216');
        g.fillStyle = glow;
        g.fillRect(x + 14, y + 14, w - 28, h - 28);
        g.fillStyle = '#2a2320';
        for (let k = 0; k < 9; k++) g.fillRect(x + 22 + k * 19, y + 12, 5, h - 24);
        g.fillRect(x + 12, y + h * 0.36, w - 24, 5);
        g.fillRect(x + 12, y + h * 0.66, w - 24, 5);
      } else
        for (const s of [0, 1]) {
          const sx = x + 14 + s * (w / 2 - 14),
            sw = w / 2 - 15;
          g.fillStyle = i ? '#3d7d54' : '#2f6f9c';
          g.fillRect(sx, y + 14, sw, h - 28);
          for (let k = 0; k < 13; k++) {
            g.fillStyle = 'rgba(0,0,0,.33)';
            g.fillRect(sx + 9, y + 24 + k * 12.6, sw - 18, 4);
            g.fillStyle = 'rgba(255,255,255,.17)';
            g.fillRect(sx + 9, y + 28 + k * 12.6, sw - 18, 3);
          }
        }
      wear(x, y, w, h, 80);
    });
    // a round window for the chapel
    const [rx, ry, rw] = ROSE;
    g.fillStyle = '#f4eee0';
    g.fillRect(rx, ry, rw, rw);
    g.fillStyle = '#2f6fa3';
    g.beginPath();
    g.arc(rx + 60, ry + 60, 56, 0, TAU);
    g.fill();
    for (let k = 0; k < 8; k++) {
      g.fillStyle = ['#c9402f', '#e8b53a', '#3d8a5a', '#7cc0e0'][k % 4];
      g.beginPath();
      g.moveTo(rx + 60, ry + 60);
      g.arc(rx + 60, ry + 60, 46, (k / 8) * TAU + 0.08, ((k + 1) / 8) * TAU - 0.08);
      g.fill();
    }
    // the sign of the tea stall: "chai", in Devanagari
    const [tx, ty, tw, th] = TEA;
    g.fillStyle = '#c4281e';
    g.fillRect(tx, ty, tw, th);
    g.strokeStyle = '#ffd766';
    g.lineWidth = 6;
    g.strokeRect(tx + 8, ty + 8, tw - 16, th - 16);
    g.fillStyle = '#fff3cf';
    g.font = '600 62px Khand, "Noto Sans Devanagari", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('गरम चाय', tx + tw / 2, ty + th / 2 + 4);
    // the shelf inside the stall: jars, bottles, packets
    const [sx, sy, sw, sh] = SHELF;
    const back = g.createLinearGradient(0, sy, 0, sy + sh);
    back.addColorStop(0, '#ffcf7a');
    back.addColorStop(1, '#8a4a1c');
    g.fillStyle = back;
    g.fillRect(sx, sy, sw, sh);
    for (const y of [92, 188]) {
      for (let x = 8; x < sw - 24; x += r(24, 38)) {
        const jar = r(18, 28),
          tall = r(34, 72);
        g.fillStyle = ['#b8342a', '#e9b73c', '#2e7d8c', '#efe6d0', '#4d8a3e', '#c96a28', '#8c3f7a'][
          Math.floor(r(0, 7))
        ];
        g.fillRect(sx + x, sy + y - tall, jar, tall);
        g.fillStyle = 'rgba(255,255,255,.35)';
        g.fillRect(sx + x + 3, sy + y - tall + 6, 4, tall - 12);
      }
      g.fillStyle = '#4a2c16';
      g.fillRect(sx, sy + y, sw, 8);
    }
    g.fillStyle = '#ffdf94';
    g.fillRect(...LAMP);
  });
}
const piece = (shape, [x, y, w, h]) => crop(shape, x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H);

// ------------------------------------------------------------------ houses
/*
  Seen from the road: x along it, y up, z away from it. The front wall stands at z = 0, the veranda in front of it.
    long, deep, high   of the walls, in metres        hip    how far the two ends of the roof lean in (0: upright gables)
    wall, trim         colours                        holes  what is in the front wall: [x, 'door' | 'window', which one]
*/
const LOOKS = [
  {
    long: 8.4,
    deep: 5,
    high: 2.9,
    hip: 2.4,
    wall: 0xf2a49c,
    trim: 0xfbf3e4,
    holes: [
      [-2.6, 0, 0],
      [0.1, 1, 1],
      [2.7, 0, 2],
    ],
  },
  {
    long: 9.6,
    deep: 5.4,
    high: 3.0,
    hip: 0,
    wall: 0xf3c860,
    trim: 0xfaf4e6,
    holes: [
      [-3.3, 0, 1],
      [-0.9, 1, 0],
      [1.4, 0, 1],
      [3.5, 0, 2],
    ],
  },
  {
    long: 7.6,
    deep: 4.8,
    high: 2.8,
    hip: 2.2,
    wall: 0x7db4d4,
    trim: 0xf4f2ea,
    holes: [
      [-2.2, 0, 2],
      [0.2, 1, 1],
      [2.3, 0, 0],
    ],
  },
  {
    long: 8.8,
    deep: 5,
    high: 3.1,
    hip: 0,
    wall: 0xf4ede0,
    trim: 0x4f93b8,
    holes: [
      [-2.9, 0, 0],
      [-0.2, 1, 0],
      [2.6, 0, 0],
    ],
  },
];
const PORCH = 1.9, // how deep the veranda is
  EAVES = 2.28; // and how high the edge of its roof

function house(look, fine) {
  const { long, deep, high, hip, wall, trim, holes } = look,
    r = dice(long * 10),
    half = long / 2,
    plaster = [],
    tiles = [],
    glass = [];
  // dirty near the ground, dark below the eaves
  const lit = p =>
    (1 - 0.42 * smooth(0.95, 0.25, p.y)) *
    (1 - 0.38 * smooth(high - 1.1, high, p.y)) *
    (0.86 + 0.24 * bumps(p.x * 0.8 + p.z, p.y * 1.3 + long, 4));
  const flat = (a, b, c, d, colour, nx = 1, ny = 1, shade = lit) =>
    plaster.push(dress(slab(a, b, c, d, fine ? nx * 2 : nx, fine ? ny * 2 : ny), colour, { shade }));
  const block = (x0, x1, y0, y1, z0, z1, colour, shade = lit) =>
    plaster.push(
      dress(
        new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, 1, fine ? 3 : 1).translate(
          (x0 + x1) / 2,
          (y0 + y1) / 2,
          (z0 + z1) / 2,
        ),
        colour,
        { shade },
      ),
    );

  // The walls: the front, and the two ends. They go up to the tiles, or one could look through the house below the roof.
  // In a house with gables they even go up to the ridge
  const ridge = deep / 2 + 0.1,
    tiled = high + 0.25,
    top = high + 0.25 + (ridge + 0.1) * 0.66;
  flat([half, 0.3, 0], [-half, 0.3, 0], [-half, high, 0], [half, high, 0], wall, 4, 3);
  for (const s of [-1, 1]) {
    const x = s * half,
      a = [x, 0, s < 0 ? 0 : deep],
      b = [x, 0, s < 0 ? deep : 0];
    flat(a, b, [b[0], tiled, b[2]], [a[0], tiled, a[2]], wall, 2, 3);
    if (!hip) {
      const g = new THREE.BufferGeometry(),
        tri =
          s < 0
            ? [x, tiled, 0, x, tiled, deep, x, top - 0.05, ridge]
            : [x, tiled, deep, x, tiled, 0, x, top - 0.05, ridge];
      g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2));
      g.computeVertexNormals();
      plaster.push(dress(g, wall, { shade: p => 0.8 + 0.2 * smooth(top, high, p.y) }));
      // a little window up there, with a white rim
      block(x - 0.05, x + 0.05, high + 0.55, high + 1.05, ridge - 0.28, ridge + 0.28, 0x3a3029, () => 1);
    }
  }
  // the floor of the veranda, one step high, with steps in front of the door
  block(
    -half - 0.12,
    half + 0.12,
    -0.3,
    0.32,
    -PORCH - 0.15,
    0.06,
    0x9c4a38,
    p => 0.75 + 0.3 * smooth(0, 0.3, p.y),
  );
  const door = holes.find(h => h[1])[0];
  block(door - 0.8, door + 0.8, -0.3, 0.16, -PORCH - 0.55, -PORCH - 0.1, 0x9c4a38, () => 0.85);
  // its pillars, and the low wall between them, open in front of the door
  const many = Math.round(long / 2.2);
  for (let i = 0; i <= many; i++) {
    const x = lerp(-half + 0.12, half - 0.12, i / many);
    block(
      x - 0.12,
      x + 0.12,
      0.3,
      EAVES + 0.1,
      -PORCH - 0.1,
      -PORCH + 0.14,
      trim,
      p => 1 - 0.3 * smooth(EAVES - 0.5, EAVES, p.y),
    );
    block(x - 0.18, x + 0.18, 0.3, 0.52, -PORCH - 0.16, -PORCH + 0.2, trim, () => 0.8);
  }
  for (const [a, b] of [
    [-half, door - 0.85],
    [door + 0.85, half],
  ])
    if (b - a > 0.5) {
      block(a, b, 0.3, 0.86, -PORCH - 0.04, -PORCH + 0.08, wall, p => 0.7 + 0.35 * smooth(0.3, 0.8, p.y));
      block(a - 0.02, b + 0.02, 0.86, 0.95, -PORCH - 0.09, -PORCH + 0.13, trim, () => 1);
    }
  // a white band along the edge of the walls
  for (const s of [-1, 1]) block(s * half - 0.09, s * half + 0.09, 0.3, high, -0.04, 0.12, trim);

  // doors and windows, a finger's breadth in front of the wall
  for (const [x, isDoor, which] of holes) {
    const [w, h, y] = isDoor ? [1.12, 2.2, 0.32] : [1.3, 1.32, 1.12];
    glass.push(
      dress(
        piece(
          new THREE.PlaneGeometry(w, h).rotateY(Math.PI).translate(x, y + h / 2, -0.025),
          (isDoor ? DOORS : WINDOWS)[which],
        ),
        0xffffff,
        { keep: true, shade: p => 1 - 0.35 * smooth(high - 1.3, high, p.y) },
      ),
    );
    if (!isDoor) block(x - w / 2 - 0.08, x + w / 2 + 0.08, y - 0.08, y, -0.14, 0, trim, () => 0.95);
  }
  for (const s of [-1, 1])
    glass.push(
      dress(
        piece(
          new THREE.PlaneGeometry(1.2, 1.25)
            .rotateY((s * Math.PI) / 2)
            .translate(s * (half + 0.025), 1.75, deep * 0.55),
          WINDOWS[(holes.length + (s > 0 ? 1 : 0)) % 2],
        ),
        0xffffff,
        { keep: true },
      ),
    );

  roof(look, ridge, top, tiles, fine, r);
  // wooden boards along the edge of the roof, and the dark underside of it
  const wood = p => 0.8 + 0.3 * bumps(p.x * 2, p.z);
  block(-half - 0.65, half + 0.65, EAVES - 0.1, EAVES + 0.05, -PORCH - 0.62, -PORCH - 0.56, 0x6b4630, wood);
  flat(
    [-half - 0.6, EAVES, -PORCH - 0.55],
    [half + 0.6, EAVES, -PORCH - 0.55],
    [half + 0.6, high + 0.1, 0],
    [-half - 0.6, high + 0.1, 0],
    0x4a3324,
    1,
    1,
    () => 0.55,
  );
  return { plaster: glue(plaster), tiles: glue(tiles), glass: glue(glass) };
}
// The big roof, and the flatter one over the veranda that goes on from it. Old tiles: dark streaks run down from the ridge
function roof({ long, deep, high, hip }, ridge, top, tiles, fine, r) {
  const half = long / 2,
    over = 0.62,
    knee = high + 0.2, // height where the two roofs meet
    seed = r(0, 90);
  const old = p =>
    (0.62 +
      0.5 * bumps(p.x * 0.55 + seed, p.y * 0.4 + p.z * 0.3, 5) +
      0.16 * bumps(p.x * 3.1, p.y * 0.8 + seed, 6)) *
    lerp(0.85, 1.05, smooth(EAVES, top, p.y));
  const field = (a, b, c, d, nx, ny) => {
    const g = slab(a, b, c, d, fine ? nx * 3 : nx, fine ? ny * 3 : ny),
      { position } = g.attributes,
      A = V(...a),
      along = V(...b)
        .sub(A)
        .normalize(),
      n = V(...d)
        .sub(A)
        .cross(along)
        .normalize(),
      up = along.clone().cross(n).multiplyScalar(-1),
      q = V(0, 0, 0),
      uv = [];
    // the rows of tiles run straight up the roof, whatever its outline is
    for (let i = 0; i < position.count; i++) {
      q.fromBufferAttribute(position, i).sub(A);
      uv.push(q.dot(along) / 2.3, Math.abs(q.dot(up)) / 2.3);
      position.setY(
        i,
        position.getY(i) + (bumps(position.getX(i) * 0.8 + seed, position.getZ(i), 8) - 0.5) * 0.07,
      ); // old beams sag
    }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    tiles.push(dress(g, 0xffffff, { keep: true, shade: old }));
  };
  const l = half + over,
    k = half + over - hip * 1.0,
    back = deep + over;
  field([l, knee, -0.12], [-l, knee, -0.12], [-k, top, ridge], [k, top, ridge], 4, 2);
  field([-l, knee, back], [l, knee, back], [k, top, ridge], [-k, top, ridge], 3, 1);
  if (hip) {
    field([-l, knee, -0.12], [-l, knee, back], [-k, top, ridge + 0.02], [-k, top, ridge - 0.02], 2, 2);
    field([l, knee, back], [l, knee, -0.12], [k, top, ridge - 0.02], [k, top, ridge + 0.02], 2, 2);
  }
  field(
    [l, EAVES, -PORCH - 0.6],
    [-l, EAVES, -PORCH - 0.6],
    [-l, knee + 0.02, -0.1],
    [l, knee + 0.02, -0.1],
    4,
    1,
  );
  // round tiles along the ridge and the hips
  const bead = (a, b) =>
    tiles.push(
      dress(pipe([a, b], 0.13, fine ? 7 : 4, false), 0xe8b49c, {
        keep: true,
        shade: p => 0.75 + 0.35 * bumps(p.x * 2.5, p.z * 2.5, 9),
      }),
    );
  bead([-k, top + 0.02, ridge], [k, top + 0.02, ridge]);
  if (hip)
    for (const s of [-1, 1]) {
      bead([s * l, knee, -0.12], [s * k, top, ridge]);
      bead([s * l, knee, back], [s * k, top, ridge]);
    }
}

export async function houses(kit, places) {
  const fine = !kit.phone,
    plaster = coloured('plaster_white', { relief: 0.8 }),
    tiles = coloured('roof_tiles', { relief: 1.5, color: 0xd8dcd4 }),
    glass = new THREE.MeshStandardMaterial({ map: openings(), vertexColors: true, roughness: 0.6 });
  for (const [i, look] of LOOKS.entries()) {
    await kit.rest();
    const parts = house(look, fine);
    kit.scatter({
      ...spots(places.filter(p => p.look === i)),
      far: 270,
      near: -20,
      seed: 60 + i,
      parts: [
        [parts.plaster, plaster],
        [parts.tiles, tiles],
        [parts.glass, glass],
      ],
    });
  }
  return { plaster, tiles, glass };
}

// ------------------------------------------------------------------ garden walls, with bougainvillea hanging over them
export function gardenWalls(kit, plaster, places) {
  const long = 5,
    fine = !kit.phone;
  const shade = p => (1 - 0.5 * smooth(0.5, 0, p.y)) * (0.8 + 0.35 * bumps(p.x * 1.1, p.y * 2 + 3));
  const wall = glue([
    dress(
      new THREE.BoxGeometry(long, 1.25, 0.24, fine ? 10 : 3, fine ? 4 : 2).translate(0, 0.42, 0),
      0xffffff,
      { shade },
    ),
    dress(new THREE.BoxGeometry(long + 0.02, 0.1, 0.36).translate(0, 1.08, 0), 0xffffff, {
      shade: () => 1.05,
    }),
    dress(new THREE.BoxGeometry(0.42, 1.6, 0.42, 1, 3).translate(long / 2, 0.55, 0), 0xffffff, { shade }),
    dress(new THREE.BoxGeometry(0.54, 0.1, 0.54).translate(long / 2, 1.4, 0), 0xffffff, {
      shade: () => 1.05,
    }),
  ]);
  kit.scatter({ ...spots(places), far: 200, near: -16, seed: 71, tinted: true, parts: [[wall, plaster]] });
}
export function flowers(kit, places) {
  const fine = !kit.phone,
    list = [],
    r = dice(41);
  // branches grow out of the garden, over the wall, and hang down in front of it
  for (let i = 0; i < (fine ? 30 : 13); i++) {
    const x = r(-1.7, 1.7),
      out = r(-1, 0.75);
    list.push({
      at: V(x, r(0.55, 1.35) - Math.abs(x) * 0.18, 0.2 + r(0, 0.25)),
      dir: V(r(-0.7, 0.7) + x * 0.2, r(0.15, 1.1), out),
      face: V(r(-0.4, 0.4), 0.7, -0.7),
      length: r(0.9, 1.6),
      width: r(0.9, 1.5),
      droop: 0.32,
      round: V(0, 0.2, 0.7),
      loose: 0.3,
      steps: 2,
    });
  }
  kit.scatter({
    ...spots(places),
    far: 190,
    seed: 72,
    tinted: true,
    parts: [[cards(list), leafy('bougainvillea_branch', { wind: 0.07, through: 0.5, tint: 0xffe6f0 })]],
  });
}

// banana plants: a green stem and huge leaves that the wind has torn
export function bananas(kit, places) {
  const fine = !kit.phone,
    r = dice(19),
    list = [],
    wood = [];
  for (const [x, z, s] of fine
    ? [
        [0, 0, 1],
        [0.9, 0.5, 0.75],
        [-0.6, 0.8, 0.6],
      ]
    : [
        [0, 0, 1],
        [0.9, 0.5, 0.75],
      ]) {
    wood.push(
      stem(
        [
          [x, -0.2, z, 0.13 * s],
          [x + 0.05, 1.1 * s, z, 0.11 * s],
          [x, 2.2 * s, z, 0.07 * s],
        ],
        fine ? 9 : 7,
      ),
    );
    for (let i = 0; i < (fine ? 9 : 6); i++) {
      const a = i * 2.39996 + r(0, 0.5),
        up = lerp(1.35, 0.35, i / 8);
      list.push({
        at: V(x, 2.05 * s, z),
        dir: V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)),
        length: r(1.9, 2.5) * s,
        width: r(0.75, 0.95) * s,
        droop: lerp(0.15, 0.5, i / 8),
        fold: -0.2,
        round: V(x, 0.7 * s, z),
        loose: 0.15,
        steps: 5,
      });
    }
  }
  kit.scatter({
    ...spots(places),
    far: 190,
    seed: 73,
    parts: [
      [cards(list), leafy('banana_leaf', { wind: 0.09, through: 0.8, tint: 0xd9f0a8 })],
      [glue(wood), new THREE.MeshStandardMaterial({ color: 0x7c8a48, roughness: 0.7 })],
    ],
  });
}

// ------------------------------------------------------------------ the chapel
export function chapel(kit, { plaster, tiles, glass }, x, z) {
  const fine = !kit.phone,
    white = [],
    red = [],
    holes = [];
  const lit = p => (1 - 0.35 * smooth(0.9, 0, p.y)) * (0.88 + 0.2 * bumps(p.x * 0.7 + p.z, p.y * 0.9, 12));
  const block = (x0, x1, y0, y1, z0, z1, colour = 0xfdf8ee) =>
    white.push(
      dress(
        new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, 2, fine ? 5 : 2).translate(
          (x0 + x1) / 2,
          (y0 + y1) / 2,
          (z0 + z1) / 2,
        ),
        colour,
        { shade: lit },
      ),
    );
  // the outline of the front, with its curls and steps
  const side = [
    [3.1, 0],
    [3.1, 4.3],
    [3.35, 4.4],
    [3.3, 4.75],
    [2.75, 4.9],
    [2.35, 5.3],
    [2.2, 5.9],
    [1.75, 6.05],
    [1.5, 6.4],
    [1.35, 7.5],
    [1.0, 7.65],
    [0.75, 8.1],
    [0, 8.45],
  ];
  const outline = new THREE.Shape(
    [
      ...side,
      ...side
        .slice(0, -1)
        .reverse()
        .map(([a, b]) => [-a, b]),
    ].map(p => new THREE.Vector2(...p)),
  );
  outline.holes.push(
    new THREE.Path(
      [
        [-0.5, 6.1],
        [0.5, 6.1],
        [0.5, 7.0],
        [0.3, 7.3],
        [0, 7.4],
        [-0.3, 7.3],
        [-0.5, 7.0],
      ].map(p => new THREE.Vector2(...p)),
    ),
  );
  white.push(
    dress(
      new THREE.ExtrudeGeometry(outline, { depth: 0.55, bevelEnabled: false }).translate(0, 0, -0.55),
      0xfdf8ee,
      { shade: lit },
    ),
  );
  for (const s of [-1, 1]) {
    block(s * 2.75 - 0.24, s * 2.75 + 0.24, 0, 4.35, -0.72, 0);
    block(s * 2.9 - 0.14, s * 2.9 + 0.14, 4.5, 6.2, -0.4, -0.12); // small towers at the corners
    white.push(
      dress(
        lathe(
          [
            [0, 0.75],
            [0.12, 0.3],
            [0.2, 0],
          ],
          fine ? 10 : 5,
        ).translate(s * 2.9, 6.2, -0.26),
        0xfdf8ee,
      ),
    );
  }
  block(-3.3, 3.3, 4.3, 4.5, -0.78, 0.05, 0x5b9fc6);
  block(-2.95, 2.95, 0, 0.3, -1.3, 0, 0xb8a894);
  block(-0.06, 0.06, 8.35, 9.6, -0.34, -0.22, 0x5b9fc6); // the cross
  block(-0.36, 0.36, 9.0, 9.12, -0.34, -0.22, 0x5b9fc6);
  // the bell
  white.push(
    dress(
      lathe(
        [
          [0.3, 6.35],
          [0.24, 6.45],
          [0.17, 6.75],
          [0.08, 6.95],
          [0, 6.98],
        ],
        fine ? 14 : 6,
      ).translate(0, 0, -0.28),
      0x8a6a2c,
    ),
  );
  holes.push(
    dress(
      piece(new THREE.PlaneGeometry(1.5, 2.7).rotateY(Math.PI).translate(0, 1.65, -0.575), DOORS[1]),
      0xffffff,
      { keep: true },
    ),
  );
  holes.push(
    dress(
      piece(new THREE.CircleGeometry(0.62, fine ? 24 : 10).rotateY(Math.PI).translate(0, 5.25, -0.575), ROSE),
      0xffffff,
      { keep: true },
    ),
  );
  for (const s of [-1, 1])
    holes.push(
      dress(
        piece(
          new THREE.PlaneGeometry(0.85, 1.5).rotateY(Math.PI).translate(s * 1.75, 2.6, -0.575),
          WINDOWS[0],
        ),
        0xffffff,
        { keep: true },
      ),
    );
  // the long house behind it
  block(-2.7, 2.7, 0, 3.7, 0, 9.5);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      holes.push(
        dress(
          piece(
            new THREE.PlaneGeometry(0.9, 1.5)
              .rotateY((s * Math.PI) / 2)
              .translate(s * 2.73, 2.1, 1.9 + i * 2.8),
            WINDOWS[0],
          ),
          0xffffff,
          { keep: true },
        ),
      );
    const g = slab(
        [s * 3.1, 3.55, s > 0 ? 9.8 : 0],
        [s * 3.1, 3.55, s > 0 ? 0 : 9.8],
        [0, 5.75, s > 0 ? 0 : 9.8],
        [0, 5.75, s > 0 ? 9.8 : 0],
        fine ? 10 : 3,
        fine ? 6 : 2,
      ),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4.3, uv.getY(i) * 1.6);
    red.push(dress(g, 0xffffff, { keep: true, shade: p => 0.6 + 0.6 * bumps(p.z * 0.6, p.y * 0.7, 3) }));
  }
  kit.scatter({
    ...spots([{ x, z, turn: -0.12 }]),
    far: 330,
    near: -30,
    parts: [
      [glue(white), plaster],
      [glue(red), tiles],
      [glue(holes), glass],
    ],
  });
}

// ------------------------------------------------------------------ the tea stall
export function teaStall(kit, { glass }, places) {
  const fine = !kit.phone,
    wood = [],
    picture = [],
    leaves = [];
  const old = p => 1.3 + 0.9 * bumps(p.x * 2.1, p.y * 1.1 + p.z * 2, 21); // it stands against the light: bright paint
  const add = (g, colour = 0xb08e68, shade = old) => wood.push(dress(g, colour, { size: 1, shade }));
  const bar = (a, b, thick = 0.05, colour) => add(rod(a, b, thick, thick * 0.9, fine ? 7 : 4), colour);
  const block = (x0, x1, y0, y1, z0, z1, colour) =>
    add(
      new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
      colour,
    );
  for (const x of [-1.6, 1.6]) for (const z of [0, 1.9]) bar([x, -0.2, z], [x, z ? 2.45 : 2.2, z], 0.06);
  block(-1.7, 1.7, 0.08, 0.98, 0.0, 0.1, 0x3f7f8c); // the counter
  block(-1.8, 1.8, 0.98, 1.05, -0.14, 0.5, 0xc7a884);
  block(-1.62, 1.62, 0, 2.3, 1.86, 1.92, 0x8a6a4c);
  for (const s of [-1, 1]) block(s * 1.62 - 0.03, s * 1.62 + 0.03, 0, 1.6, 0.1, 1.9, 0x4d8d9a);
  // two benches with a glass of tea on one of them
  for (const [x, z] of [
    [-0.6, -1.05],
    [2.6, 0.3],
  ]) {
    block(x - 0.75, x + 0.75, 0.42, 0.47, z - 0.15, z + 0.15);
    for (const s of [-0.6, 0.6]) block(x + s - 0.04, x + s + 0.04, 0, 0.42, z - 0.13, z + 0.13);
  }
  // the kettle, pots and jars on the counter
  const steel = (g, colour = 0xd9dadc) => add(g, colour, () => 1);
  steel(
    lathe(
      [
        [0, 1.05],
        [0.17, 1.06],
        [0.2, 1.16],
        [0.15, 1.3],
        [0.05, 1.36],
        [0, 1.4],
      ],
      fine ? 16 : 7,
    ).translate(-1.1, 0, 0.18),
    0xe2e0da,
  );
  for (let i = 0; i < 5; i++)
    steel(
      lathe(
        [
          [0.075, 1.05],
          [0.085, 1.25],
          [0.05, 1.3],
          [0, 1.31],
        ],
        fine ? 12 : 5,
      ).translate(0.2 + i * 0.26, 0, 0.16),
      [0xd8a23a, 0xb84a2c, 0xe9dcc0, 0x7f9a4a, 0xc9803a][i],
    );
  // a bunch of bananas and strings of packets under the roof
  for (let i = 0; i < 9; i++)
    steel(
      new THREE.IcosahedronGeometry(0.07, 0)
        .scale(0.6, 1.7, 0.6)
        .translate(1.25 + 0.09 * Math.cos(i * 2.1), 1.85 - (i % 3) * 0.12, -0.05 + 0.08 * Math.sin(i * 2.1)),
      0xf0c93c,
    );
  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 4; k++)
      steel(
        new THREE.BoxGeometry(0.1, 0.13, 0.015).translate(-0.9 + i * 0.27, 2.05 - k * 0.15, -0.02),
        [0xc8322a, 0x2f6fb0, 0xe8b83a, 0x3f8f4f][(i * 3 + k) % 4],
      );
  picture.push(
    dress(
      piece(new THREE.PlaneGeometry(2.7, 0.62).rotateY(Math.PI).translate(0, 2.52, -0.36), TEA),
      0xffffff,
      { keep: true },
    ),
  );
  picture.push(
    dress(piece(new THREE.PlaneGeometry(2.7, 0.62).translate(0, 2.52, -0.33), TEA), 0x8a8078, { keep: true }),
  );
  picture.push(
    dress(
      piece(new THREE.PlaneGeometry(3.2, 1.3).rotateY(Math.PI).translate(0, 1.6, 1.84), SHELF),
      0xffffff,
      { keep: true },
    ),
  );
  // a roof of plaited palm leaves
  for (const s of [0, 1])
    leaves.push(
      dress(
        slab(
          [2.15, 2.1 + s * 0.02, -0.75],
          [-2.15, 2.1 + s * 0.02, -0.75],
          [-2.1, 2.86, 2.3],
          [2.1, 2.86, 2.3],
          fine ? 14 : 4,
          fine ? 8 : 2,
        ),
        0xe0c090,
        { size: 2, shade: p => 0.7 + 0.5 * bumps(p.x * 1.5, p.z * 2.4) },
      ),
    );
  const lampLight = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffb050,
    emissiveIntensity: 1,
  });
  const straw = coloured('thatch', { relief: 1.6 });
  straw.side = THREE.DoubleSide;
  kit.scatter({
    ...spots(places),
    far: 220,
    near: -16,
    seed: 81,
    parts: [
      [glue(wood), coloured('wood_planks', { relief: 1 })],
      [glue(picture), glass],
      [leaves[0], straw],
      [new THREE.IcosahedronGeometry(0.07, 2).translate(0.4, 2.0, 0.6), lampLight],
    ],
  });
}

// ------------------------------------------------------------------ small things
// a cloth hung between two posts, 4.4 m apart
export function hammocks(kit, places) {
  const fine = !kit.phone,
    cloth = [],
    long = 4.4,
    n = fine ? 22 : 9,
    m = fine ? 8 : 4,
    pos = [],
    uv = [],
    idx = [],
    colours = [];
  const STRIPES = [0xd8432f, 0xf2e6cf, 0x2f7f9c, 0xf0b93a, 0xf2e6cf];
  const c = new THREE.Color();
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const t = i / n,
        a = Math.abs(2 * t - 1),
        wide = 0.62 * Math.pow(1 - Math.pow(a, 2.5), 0.7) + 0.03,
        s = (2 * j) / m - 1;
      pos.push((t - 0.5) * (long - 1), 1.45 - 0.85 * (1 - a * a) + 0.3 * wide * s * s, s * wide);
      uv.push(t, j / m);
      c.set(STRIPES[Math.min(4, Math.floor((j / (m + 1)) * 5))]).multiplyScalar(0.75 + 0.35 * Math.abs(s));
      colours.push(c.r, c.g, c.b);
    }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j,
        b = a + m + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  cloth.push(g.toNonIndexed());
  for (const s of [-1, 1])
    cloth.push(
      dress(rod([(s * (long - 1)) / 2, 1.45, 0], [(s * long) / 2, 1.75, 0], 0.012, 0.012, 3), 0xc9b48c, {
        keep: true,
      }),
    );
  for (const s of [-1, 1])
    cloth.push(
      dress(rod([(s * long) / 2, -0.3, 0], [(s * long) / 2, 1.95, 0], 0.07, 0.06, kit.sides(9)), 0x9a7a54, {
        keep: true,
      }),
    );
  kit.scatter({
    ...spots(places),
    far: 150,
    seed: 91,
    parts: [
      [
        glue(cloth),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
      ],
    ],
  });
}
