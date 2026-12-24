/*
  cart.js: the hand cart of a street seller. A table of planks on four bicycle wheels, a printed cloth round its
  edge, and on it a heap of mangoes in neat rows, or green coconuts with garlands of marigolds. A scale hangs beside it.
*/
import * as THREE from './three.module.min.js';
import { panel, rod } from './shapes.js';
import { onPhone, sides } from './kit.js';
import { IRON, STEEL, WOOD, bumps, dice } from './parts.js';
import { Body, Sheet, bar, pair, shell, stick } from './bodywork.js';
import { border, flower, words } from './truckart.js';
import { boards, boxed, chips, coat, mud, rect } from './paintwork.js';
import { TAU, lerp, smooth } from './sums.js';

const TABLE = 0.8, // height of the table
  HALF = 0.66,
  FROM = 0.22, // the table reaches from here ...
  TO = 2.34, // ... to here
  TYRE = 0.33;
const AREAS = {
  top: { x: 0, y: 0, px: 230, left: 0, right: 2.4, bottom: -0.7, top: 0.7 },
  cloth: { x: 0, y: 340, px: 420, left: 0, right: 2.4, bottom: 0, top: 0.32 },
  sign: { x: 600, y: 0, px: 420, left: 0, right: 0.96, bottom: 0, top: 0.4 },
};
const LOOKS = [
  {
    cloth: '#b3243c',
    trim: ['#123a7a', '#f0b02a', '#f6ecd2'],
    sign: 'SWEET MANGO',
    board: '#0f5f49',
    fruit: [0xe8920c, 0xf0b020, 0xd9700e, 0xb8a828],
    core: 0x5a3208,
    size: 0.09,
  },
  {
    cloth: '#1f6f8a',
    trim: ['#a3231a', '#f0b02a', '#f6ecd2'],
    sign: 'COCONUTS',
    board: '#8f1720',
    fruit: [0x5f8a2c, 0x7a9a3a, 0x4a7526, 0x8a8a3c],
    core: 0x1f2c10,
    size: 0.112,
  },
];
function paintTable(g) {
  const r = dice(17);
  for (let i = 0; i < 9; i++)
    rect(g, 0, -0.7 + i * 0.156, 2.4, -0.544 + i * 0.156, ['#8a7153', '#7a6347', '#977d5e'][i % 3]);
  boards(g, r, 0, -0.7, 2.4, 0.7, 9);
}
function paintCloth(g, look) {
  const r = dice(18);
  coat(g, r, 0, 0, 2.4, 0.32, look.cloth);
  border(g, 0, 2.4, 0.06, 0.09, look.trim, 'flowers');
  border(g, 0, 2.4, 0.13, 0.03, look.trim);
  for (let i = 0; i < 24; i++)
    flower(g, 0.05 + i * 0.1, 0.23 + (i % 2) * 0.035, 0.022, ['#fff6e2', look.trim[1]], look.trim[0], 5);
  mud(g, r, 0, 2.4, 0, 0.25, 0.3);
}
function paintSign(g, look) {
  const r = dice(19);
  coat(g, r, 0, 0, 0.96, 0.4, look.board);
  g.strokeStyle = '#f0b02a';
  g.lineWidth = 0.02;
  boxed(g, 0.03, 0.03, 0.93, 0.37, 0.04);
  g.stroke();
  words(g, look.sign, 0.48, 0.245, 0.76, 0.12);
  words(g, 'FRESH TODAY', 0.48, 0.1, 0.5, 0.06, { fill: '#f8cf5a', shade: null, line: 0 });
  chips(g, r, 0, 0.02, 0.96, 0.02, 20, 0.03);
}

// ------------------------------------------------------------------ the parts
/*
  Fruit in neat layers, each one smaller than the one below. Only the outer ones are made: inside every layer lies a
  dark block, so that nobody sees through the gaps.
*/
function heap(body, look) {
  const r = dice(23),
    phone = onPhone(),
    size = look.size * (phone ? 1.2 : 1),
    step = size * 1.86, // from one fruit to the next: they are pressed together a little
    middle = 1.3,
    wide = Math.floor(1.24 / step),
    long = Math.floor(1.76 / step),
    layers = Math.floor((1.49 - TABLE - size * 1.7) / (size * 1.5)) + 1;
  const fruit = (x, y, z) => {
    const shape = new THREE.SphereGeometry(size, phone ? 6 : 8, phone ? 3 : 4).scale(1.12, 0.94, 0.98),
      shade = p => 0.5 + 0.5 * smooth(y - size, y + size * 0.4, p.y);
    shape.rotateY(r(0, TAU)).rotateX(r(-0.5, 0.5));
    shape.translate(x + r(-0.01, 0.01), y + r(-0.008, 0.008), z + r(-0.01, 0.01));
    body.plain({ colour: look.fruit[Math.floor(r(0, look.fruit.length))], rough: 0.45, shade }, shape);
  };
  for (let layer = 0; layer < layers; layer++) {
    const y = TABLE + size * (0.8 + layer * 1.5),
      halfLong = (long - layer - 1) / 2,
      halfWide = (wide - layer - 1) / 2;
    for (let i = -halfLong; i <= halfLong; i++)
      for (let k = -halfWide; k <= halfWide; k++) {
        const inside = Math.abs(i) < halfLong && Math.abs(k) < halfWide;
        if (!inside || layer === layers - 1) fruit(middle + i * step, y, k * step);
      }
    const [a, b] = [halfLong * step, halfWide * step];
    body.plain(
      { colour: look.core, rough: 1 },
      bar(middle - a, middle + a, y - size, y + size * 0.4, -b, b, 0),
    );
  }
}
// a bicycle wheel: tyre, rim, hub and spokes
function spokedWheel(z) {
  const n = sides(24),
    spokes = onPhone() ? 7 : 18,
    parts = [
      [new THREE.TorusGeometry(TYRE - 0.02, 0.02, sides(8), n), { colour: 0x2c2926, rough: 0.9 }],
      [new THREE.TorusGeometry(TYRE - 0.045, 0.011, sides(8), n), STEEL],
      [rod([0, 0, -0.045], [0, 0, 0.045], 0.024, 0.024, sides(10)), STEEL],
    ];
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    parts.push([
      rod(
        [0, 0, i % 2 ? 0.035 : -0.035],
        [Math.cos(a) * (TYRE - 0.05), Math.sin(a) * (TYRE - 0.05), 0],
        0.0035,
        0.0035,
        3,
      ),
      STEEL,
    ]);
  }
  for (const [shape] of parts) shape.translate(0, 0, z);
  return parts;
}
// the cloth hangs down in folds, fixed to the edge of the table
function clothAround(body, sheet) {
  const n = onPhone() ? 8 : 40,
    hang = (from, to, at) => {
      const rows = [0, 0.5, 1].map(down =>
        Array.from({ length: n + 1 }, (_, i) => {
          const t = lerp(from, to, i / n),
            fold = 0.035 * down * (Math.sin(t * 17) * 0.6 + bumps(t * 5, down, 3) - 0.5);
          return at(
            t,
            TABLE + 0.012 - 0.3 * down - 0.015 * down * Math.sin(t * 9),
            0.006 + 0.02 * down + fold,
          );
        }),
      );
      const shape = shell(rows.reverse()),
        uv = shape.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, ...sheet.at('cloth', lerp(0, to - from, uv.getX(i)), 0.32 * uv.getY(i)));
      body.parts.push([shape, { rough: 0.85, shade: body.shade }]);
    };
  hang(-HALF, HALF, (t, y, out) => [FROM - out, y, t]);
  hang(FROM, TO, (t, y, out) => [t, y, HALF + out]);
  hang(-TO, -FROM, (t, y, out) => [-t, y, -HALF - out]);
  hang(-HALF, HALF, (t, y, out) => [TO + out, y, -t]);
}
// a balance: a beam on a post, two pans on strings
function scale(body, x, z) {
  const brass = { colour: 0xb98d3e, rough: 0.35, metal: 0.9 },
    n = sides(14);
  body.plain(
    IRON,
    stick([x, TABLE, z], [x, 1.49, z], 0.014),
    stick([x, 1.44, z - 0.2], [x, 1.47, z + 0.2], 0.009),
  );
  for (const s of [-1, 1]) {
    const y = 1.455 + s * 0.015;
    body.plain(
      brass,
      new THREE.SphereGeometry(0.105, n, sides(8), 0, TAU, TAU / 4, TAU / 4)
        .scale(1, 0.38, 1)
        .translate(x, y - 0.33, z + s * 0.2),
    );
    body.plain(brass, new THREE.CylinderGeometry(0.104, 0.104, 0.004, n).translate(x, y - 0.33, z + s * 0.2));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.4;
      body.plain(
        { colour: 0x8d877a, rough: 0.5 },
        rod(
          [x, y, z + s * 0.2],
          [x + Math.cos(a) * 0.1, y - 0.33, z + s * 0.2 + Math.sin(a) * 0.1],
          0.003,
          0.003,
          3,
        ),
      );
    }
  }
}
// marigolds on strings, hanging from a bar
function garlands(body) {
  const orange = [0xf07a0a, 0xf5a80c],
    n = onPhone() ? 5 : 7,
    many = onPhone() ? 5 : 8;
  for (let k = 0; k < many; k++) {
    const z = lerp(-0.58, 0.58, k / (many - 1)),
      long = 0.3 + 0.1 * (k % 2);
    for (let i = 0; i * 0.062 < long; i++)
      body.plain(
        { colour: orange[k % 2], rough: 0.9 },
        new THREE.SphereGeometry(0.042, n, onPhone() ? 3 : 5)
          .scale(1, 0.8, 1)
          .translate(0.31, 1.4 - i * 0.062, z),
      );
  }
  for (const s of [-1, 1]) body.plain(WOOD, stick([0.32, TABLE, s * 0.62], [0.32, 1.47, s * 0.62], 0.016));
  body.plain(WOOD, stick([0.31, 1.44, -0.64], [0.31, 1.44, 0.64], 0.013));
}

const PLANKS = { colour: 0x7d6246, rough: 0.8 },
  AXLES = [0.42, 1.98];
// the table on its beams, the handle to push it with, a sack that hangs below
function table(body) {
  body.skin(bar(FROM, TO, TABLE - 0.05, TABLE, -HALF, HALF, 0.01), { rough: 0.8 }, 'top');
  body.plain(PLANKS, ...pair(FROM, TO, 0.62, 0.72, 0.42, 0.5));
  for (const s of [-1, 1]) body.plain(PLANKS, stick([0.5, 0.74, s * 0.5], [0.03, 0.96, s * 0.5], 0.02));
  body.plain(PLANKS, stick([0.03, 0.96, -0.56], [0.03, 0.96, 0.56], 0.02));
  for (const x of AXLES) {
    body.plain(PLANKS, bar(x - 0.04, x + 0.04, 0.5, 0.62, -0.62, 0.62));
    body.plain(IRON, stick([x, TYRE, -0.62], [x, TYRE, 0.62], 0.012));
    for (const s of [-1, 1]) body.plain(IRON, stick([x, 0.62, s * 0.5], [x, TYRE, s * 0.57], 0.016));
  }
  const sack = new THREE.SphereGeometry(0.2, sides(12), sides(8)).scale(1.5, 0.75, 1.1);
  body.plain({ colour: 0xa38a5e, rough: 1 }, sack.translate(1.2, 0.66, 0.1));
}

export function cart(number) {
  const look = LOOKS[number],
    sheet = new Sheet('cart' + number, 1024, AREAS, {
      top: paintTable,
      cloth: g => paintCloth(g, look),
      sign: g => paintSign(g, look),
    }),
    body = new Body(sheet, p => lerp(0.45, 1, smooth(0.1, 0.75, p.y)));
  table(body);
  clothAround(body, sheet);
  heap(body, look);
  // the sign stands on the table. The seller of coconuts has flowers beside it, the other one his scale
  const z = number ? 0 : -0.24;
  body.sticker('sign', panel(0.72, 0.3, 0.258, 0.955, z, -TAU / 4), { rough: 0.5 });
  body.plain(PLANKS, bar(0.26, 0.28, TABLE, 1.11, z - 0.37, z + 0.37, 0));
  if (number) garlands(body);
  else scale(body, 0.34, 0.4);
  for (const x of AXLES) {
    const wheels = [...spokedWheel(0.6), ...spokedWheel(-0.6)];
    body.axle(
      x,
      TYRE,
      wheels.map(([shape, finish]) => [body.blank(shape), finish]),
    );
  }
  return body.done();
}
