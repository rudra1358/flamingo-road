/*
  bus.js: an old state bus. Sheet metal in two colours, rows of windows with bars, and a ladder at the back up to the
  roof. The roof is free and flat, 3 m high: you can ride on it.

  The body is a skin over ribs that stand one behind the other. The windows lie 3 cm deeper than the sheet metal round
  them; what is behind the glass is painted: seats, heads, and light from the windows on the other side.
*/
import * as THREE from './three.module.min.js';
import { canvas, panel, rod } from './shapes.js';
import { onPhone, shared } from './kit.js';
import { RUBBER, dice, join, mesh, sprinkled } from './parts.js';
import {
  AMBER,
  DARK,
  RED,
  Body,
  Sheet,
  bar,
  edgeAt,
  lens,
  mirrored,
  pair,
  ribsFor,
  shell,
  stick,
  wheel,
} from './bodywork.js';
import { flower, plate, words } from './truckart.js';
import {
  bolt,
  boxed,
  chips,
  coat,
  corners,
  fade,
  gap,
  mud,
  paintRim,
  pane,
  points,
  rect,
  reflector,
  rib,
  runs,
  somebody,
  stripes,
  weather,
} from './paintwork.js';
import { TAU, lerp, smooth } from './sums.js';

const LONG = 9.4,
  HALF = 1.13, // half its width
  BACK = 0.05, // the flat part of its back ...
  NOSE = 9.33, // ... and of its front
  SILL = 0.42,
  GLASS = [1.56, 2.3], // lower and upper edge of the windows
  TYRE = 0.48,
  WHEELS = points('2.55 0.62, 7.35 0.62'); // where they are, and the radius of the opening round them

const AREAS = {
  back: { x: 0, y: 0, px: 300, left: -1.15, right: 1.15, bottom: 0.36, top: 3.02 },
  front: { x: 700, y: 0, px: 300, left: -1.15, right: 1.15, bottom: 0.36, top: 3.02 },
  side: { x: 0, y: 806, px: 162, left: 0, right: LONG, bottom: 0.36, top: 2.76 },
  wheel: { x: 0, y: 1206, px: 260, left: -0.5, right: 0.5, bottom: -0.5, top: 0.5 },
  name: { x: 280, y: 1206, px: 240, left: 0, right: 3.6, bottom: 0, top: 0.24 },
  board: { x: 280, y: 1270, px: 300, left: 0, right: 1.3, bottom: 0, top: 0.26 },
};

const LOOKS = [
  {
    low: '#a5231c',
    high: '#e6d9b8',
    line: '#e9b021',
    to: 'SALTPUR',
    number: '42',
    plate: 'FR 01 6120',
    roof: 0xe8e2d2,
  },
  {
    low: '#1f5f8f',
    high: '#e2e4de',
    line: '#d9551c',
    to: 'HILLGAON',
    number: '7',
    plate: 'FR 09 2245',
    roof: 0xdfe3e4,
  },
  {
    low: '#2c6b45',
    high: '#ead79a',
    line: '#b0261d',
    to: 'PALM BAY',
    number: '118',
    plate: 'FR 16 8031',
    roof: 0xd8d6c4,
  },
];

// ------------------------------------------------------------------ the painted sheet
// sheet metal with pressed ribs, and rows of rivets where two sheets meet
function ribbed(g, r, x0, x1, y0, y1, look, seams) {
  coat(g, r, x0, y0, x1, y1, look.low);
  for (let y = y0 + 0.1; y < y1 - 0.06; y += 0.115) rib(g, x0, x1, y, 0.028);
  for (const x of seams) {
    gap(
      g,
      [
        [x, y0],
        [x, y1],
      ],
      false,
      0.007,
    );
    for (let y = y0 + 0.05; y < y1; y += 0.115) for (const d of [-0.025, 0.025]) bolt(g, x + d, y, 0.007, 0);
  }
}
const SHIRTS = ['#6d695f', '#57222b', '#23394c', '#75531f', '#33482f', '#7d7a70', '#4a2a40'];
// what one sees through a window: the seats, somebody in every second one, and light from the other side
function inside(g, r, x0, x1) {
  const [low, high] = GLASS,
    mid = (x0 + x1) / 2;
  rect(g, x0, low, x1, high, fade(g, low, high, '#0c0e0f', '#15191a', '#232a2c'));
  rect(
    g,
    x0 + 0.1,
    low + 0.3,
    x1 - 0.12,
    high - 0.12,
    fade(g, low + 0.3, high, 'rgba(120,150,160,.10)', 'rgba(150,185,195,.42)'),
  );
  for (const x of [mid - 0.24, mid + 0.26]) {
    g.fillStyle = '#23343a';
    boxed(g, x - 0.2, low - 0.1, x + 0.16, low + 0.24, 0.05);
    g.fill();
    if (r() > 0.45) somebody(g, x + 0.02, low + r(0.3, 0.38), SHIRTS[Math.floor(r(0, SHIRTS.length))], 0.5);
  }
}
// one window: two panes that slide, bars in front of them
function busWindow(g, r, x0, x1) {
  const [low, high] = GLASS,
    mid = (x0 + x1) / 2;
  g.save();
  g.beginPath();
  g.rect(x0, low, x1 - x0, high - low);
  g.clip();
  inside(g, r, x0, x1);
  if (r() < 0.6) {
    const [a, b] = r() < 0.5 ? [x0, mid + 0.03] : [mid - 0.03, x1];
    rect(g, a, low, b, high, fade(g, low, high, 'rgba(150,175,180,.10)', 'rgba(190,215,220,.40)'));
  }
  rect(g, mid - 0.018, low, mid + 0.018, high, '#5f625f');
  for (const y of [low + 0.17, low + 0.33, low + 0.49]) {
    rect(g, x0, y - 0.012, x1, y + 0.012, '#0d0d0d');
    rect(g, x0, y + 0.002, x1, y + 0.012, '#9a978d');
  }
  g.restore();
  g.strokeStyle = '#14120f';
  g.lineWidth = 0.035;
  g.strokeRect(x0, low, x1 - x0, high - low);
}
const PILLARS = [0.62, 1.62, 2.62, 3.62, 4.62, 5.62, 6.62, 7.62, 8.62]; // between the windows
function paintSide(g, look, seed) {
  const r = dice(seed),
    [low, high] = GLASS;
  ribbed(g, r, 0, LONG, 0.36, 1.42, look, [1.3, 3.5, 4.7, 5.9, 8.3]);
  coat(g, r, 0, 1.4, LONG, 2.76, look.high);
  rect(g, 0, 1.4, LONG, 1.47, look.line);
  rect(g, 0, 2.4, LONG, 2.6, look.low);
  rect(g, 0, low - 0.03, LONG, high + 0.03, look.high);
  for (let i = 0; i < PILLARS.length - 1; i++) busWindow(g, r, PILLARS[i] + 0.06, PILLARS[i + 1] - 0.06);
  pane(g, corners(8.72, low, 9.2, high));
  pane(g, corners(0.24, low + 0.05, 0.54, high - 0.05));
  // the door for getting off
  gap(g, points('8.42 0.5, 8.42 2.36, 9.2 2.36, 9.2 0.5'));
  rect(g, 8.55, 1.2, 8.58, 1.5, '#cfcabd');
  for (let x = 0.3; x < LONG; x += 0.62) bolt(g, x, 2.66, 0.009, 0.1);
  runs(g, r, 0, LONG, 2.62, 0.35, 70);
  runs(g, r, 0, LONG, low, 0.7, 130);
  chips(g, r, 0, 1.44, LONG, 1.44, 60, 0.03);
  for (const [x, wide] of WHEELS) chips(g, r, x - wide, 1.05, x + wide, 1.05, 40, 0.05);
  chips(g, r, 0, 0.45, LONG, 0.45, 120, 0.05);
  mud(g, r, 0, LONG, 0.36, 1.5, 0.75);
}
// the rear window: rows of seats inside, some people, light from the windscreen far ahead
function rearWindow(g, look, low, high) {
  const shirt = i => SHIRTS[(i + LOOKS.indexOf(look) * 2) % SHIRTS.length];
  const inside = () => {
    const daylight = fade(g, low, high, 'rgba(120,150,160,.12)', 'rgba(170,200,208,.55)');
    rect(g, -0.34, low + 0.2, 0.34, high - 0.12, daylight);
    [-0.62, -0.26, 0.62].forEach((x, i) => somebody(g, x, low + 0.38 + 0.03 * (i % 2), shirt(i), 0));
    g.fillStyle = '#22363c';
    for (const x of [-0.62, -0.26, 0.26, 0.62]) {
      boxed(g, x - 0.175, low - 0.1, x + 0.175, low + 0.2, 0.05);
      g.fill();
    }
  };
  pane(g, corners(-0.84, low, 0.84, high), { inside });
}
function paintBack(g, look, seed) {
  const r = dice(seed),
    [low, high] = [1.62, 2.26];
  ribbed(g, r, -1.15, 1.15, 0.36, 1.46, look, [-0.42, 0.42]);
  coat(g, r, -1.15, 1.42, 1.15, 3.02, look.high);
  rect(g, -1.15, 1.42, 1.15, 1.49, look.line);
  rect(g, -1.15, 2.36, 1.15, 2.7, look.low);
  rearWindow(g, look, low, high);
  gap(g, points('-0.42 0.62, -0.42 1.42, 0.42 1.42, 0.42 0.62')); // the flap over the engine
  words(g, 'STOP', 0, 1.14, 0.5, 0.15, { fill: '#f4efe2', shade: null, line: 0 });
  flower(g, -0.68, 1.1, 0.11);
  flower(g, 0.68, 1.1, 0.11);
  plate(g, 0, 0.8, 0.6, 0.15, look.plate);
  for (const s of [-1, 1]) reflector(g, s * 0.8, 0.8, 0.036, '#d8261a');
  weather(g, r, -1.15, 0.68, 1.15, 3, 120);
  stripes(g, -1.15, 0.4, 1.15, 0.68, '#ddd6c6', '#a3231a', 0.1);
  // soot from the exhaust, dents, rust
  rect(
    g,
    0.3,
    0.36,
    1.15,
    1.5,
    fade(g, 0.4, 1.5, 'rgba(15,12,10,.62)', 'rgba(15,12,10,.2)', 'rgba(15,12,10,0)'),
  );
  runs(g, r, -1, 1, 2.72, 0.4, 40);
  runs(g, r, -1, 1, low, 0.9, 70);
  chips(g, r, -1.1, 0.68, 1.1, 0.68, 70, 0.04);
  chips(g, r, -1.1, 1.46, 1.1, 1.46, 36, 0.025);
  for (const s of [-1, 1]) chips(g, r, s * 1.08, 0.6, s * 1.08, 2.6, 50, 0.03);
  mud(g, r, -1.15, 1.15, 0.36, 1.7, 0.75);
}
function paintFront(g, look, seed) {
  const r = dice(seed),
    [low, high] = [1.5, 2.3];
  ribbed(g, r, -1.15, 1.15, 0.36, 1.4, look, []);
  coat(g, r, -1.15, 1.34, 1.15, 3.02, look.high);
  rect(g, -1.15, 1.34, 1.15, 1.42, look.line);
  for (const s of [-1, 1]) {
    const inside = () => s < 0 && somebody(g, -0.52, low + 0.42, '#7d6a41', 1); // the driver
    pane(g, corners(s > 0 ? 0.03 : -1.02, low, s > 0 ? 1.02 : -0.03, high), { inside, round: 0.09 });
  }
  boxed(g, -0.55, 0.78, 0.55, 1.24, 0.06);
  g.fillStyle = '#100f0e';
  g.fill();
  for (let i = 0; i < 7; i++) rect(g, -0.53, 0.81 + i * 0.06, 0.53, 0.84 + i * 0.06, '#b9b5aa');
  stripes(g, -1.15, 0.36, 1.15, 0.7, '#e6e0d0', '#26231f', 0);
  plate(g, 0, 0.55, 0.6, 0.14, look.plate);
  runs(g, r, -1, 1, 1.46, 0.5, 40);
  chips(g, r, -1.1, 0.7, 1.1, 0.7, 60, 0.03);
  mud(g, r, -1.15, 1.15, 0.36, 1.3, 0.6);
}
function paintBoard(g, look) {
  rect(g, 0, 0, 1.3, 0.26, '#16140f');
  words(g, look.number, 0.17, 0.13, look.number.length * 0.075, 0.15, {
    fill: '#ffd75a',
    shade: null,
    line: 0,
  });
  words(g, look.to, 0.79, 0.13, 0.86, 0.14, { fill: '#fff1c8', shade: null, line: 0 });
}

// ------------------------------------------------------------------ the shape
// one half of a rib, from the sill up to the edge of the roof: [distance from the middle, height]
const WALL = [
  [1.09, SILL],
  [1.125, 0.52],
  [HALF, 1.0],
  [HALF, 1.51],
  [HALF - 0.03, 1.545],
  [HALF - 0.03, 2.315],
  [HALF, 2.35],
  [1.12, 2.64],
];
const ROOF = points('1.12 2.64, 1.075 2.79, 0.975 2.905, 0.82 2.97, 0.6 2.99, 0 3');
// the ends are rounded: [x, how much narrower and lower the bus is there]
const ENDS = points('0 0.17, 0.02 0.09, 0.07 0.03, 0.17 0');
// where the ribs stand: [x, how much narrower and lower]
const ribsAlong = () => {
  const ends = onPhone() ? [ENDS[0], ENDS[2], ENDS[3]] : ENDS,
    middle = ribsFor(WHEELS, onPhone() ? [4.95] : [0.7, 4.0, 4.95, 5.9, 8.6]);
  return [
    ...ends.map(([x, less]) => [BACK + x, less]),
    ...middle.map(x => [x, 0]),
    ...[...ends].reverse().map(([x, less]) => [NOSE - x, less]),
  ];
};
// the rib at x. Over a wheel its lower end is lifted up to the edge of the opening
const ribAt = (line, x, less) =>
  line.map(([z, y]) => {
    const low = edgeAt(x, SILL, WHEELS, TYRE);
    return [
      x,
      y > 2.4 ? y - less * smooth(2.4, 3, y) * 0.7 : Math.max(y, low + (y - SILL) * 0.2),
      Math.max(0, z - less),
    ];
  });
function busBody(body) {
  const ribs = ribsAlong();
  // the two walls. On the right side the ribs run downwards, or the skin would be inside out
  body.skin(shell(ribs.map(([x, less]) => mirrored(ribAt(WALL, x, less)))), { rough: 0.3 });
  body.skin(shell(ribs.map(([x, less]) => ribAt(WALL, x, less).reverse())), { rough: 0.3 });
  // the flat ends: from the middle line out to the first rib
  const all = [...WALL, ...ROOF.slice(1)];
  for (const [[x, less], way] of [
    [ribs[0], -1],
    [ribs.at(-1), 1],
  ]) {
    const right = ribAt(all, x, less).map(([a, y, z]) => [a, Math.max(y, 0.5), z]),
      left = mirrored(right),
      line = [...left, ...right.reverse()],
      mid = line.map(([a, y]) => [a, y, 0]);
    body.skin(shell(way < 0 ? [mid, line] : [line, mid]), { rough: 0.3 });
  }
  body.plain(DARK, bar(0.3, 9.1, 0.36, 1.2, -0.8, 0.8, 0));
  body.plain(DARK, bar(0.12, 9.2, 0.38, SILL + 0.03, -1.06, 1.06, 0));
}
/*
  The roof seen from above. The picture shows one half of it and is used twice: its edges lie below the strips of metal
  that cover the seams. White paint, dull from the sun; luggage has scratched it along the bus, dust has collected
  beside the strips, and rust comes through where the paint is gone.
*/
const HALF_ROOF = (NOSE - BACK) / 2,
  AROUND = 3, // metres across the roof, with its bent edges
  STRIPS = 4; // in one half
function paintRoof(g, w) {
  const r = dice(41),
    each = HALF_ROOF / STRIPS,
    spot = (x, y, a, b, colour) => {
      g.fillStyle = colour;
      g.beginPath();
      g.ellipse(x, y, a, b, r(0, 3), 0, TAU);
      g.fill();
    };
  g.scale(w / HALF_ROOF, w / AROUND);
  rect(g, 0, 0, HALF_ROOF, AROUND, '#ece9e0');
  weather(g, r, 0, 0, HALF_ROOF, AROUND, 220);
  for (let i = 0; i <= STRIPS; i++)
    for (const s of [-1, 1])
      for (const wide of [0.05, 0.12, 0.26])
        rect(g, i * each, 0, i * each + s * wide, AROUND, 'rgba(120,98,72,.13)');
  for (let i = 0; i < 130; i++) {
    const y = r(0.3, 2.7);
    g.strokeStyle = `rgba(${r() < 0.7 ? '104,94,82' : '255,255,255'},${r(0.1, 0.4)})`;
    g.lineWidth = r(0.002, 0.007);
    g.beginPath();
    g.moveTo(r(0, 4), y);
    g.lineTo(r(0.4, HALF_ROOF), y + r(-0.05, 0.05));
    g.stroke();
  }
  for (const [x, y] of points('0.42 1.75, 2.75 0.8')) mendedPlace(g, x, y);
  for (let i = 0; i < 70; i++) {
    const x = Math.round(r(0, STRIPS)) * each + r(-0.16, 0.16),
      y = r(0.2, 2.8),
      size = 0.006 + 0.03 * r() ** 3;
    spot(x, y, size * 2.6, size * 2, 'rgba(150,92,48,.16)');
    spot(x, y, size, size * r(0.6, 1.4), 'rgba(98,54,28,.8)');
  }
}
// a sheet of new metal over a hole, with two rows of rivets
function mendedPlace(g, x, y) {
  rect(g, x, y, x + 0.55, y + 0.4, 'rgba(196,199,196,.85)');
  gap(g, corners(x, y, x + 0.55, y + 0.4), true, 0.007);
  for (let k = 0; k < 6; k++) for (const d of [0.03, 0.37]) bolt(g, x + 0.03 + k * 0.098, y + d, 0.008, 0);
}
function roof(colour) {
  const line = ROOF.map(([z, y]) => [z, y]),
    ribs = ribsAlong().filter(
      ([, less], i, all) => less || !(i % (onPhone() ? 3 : 1)) || i === all.length - 1,
    );
  const rows = ribs.map(([x, less]) => {
    const right = ribAt(line, x, less);
    return [...right.map(([a, y, z]) => [a, y, -z]), ...right.reverse().slice(1)];
  });
  const parts = [shell(rows)];
  // strips of metal over the seams, and a hatch
  for (let i = 1; i < STRIPS * 2; i++) {
    const x = BACK + (i * HALF_ROOF) / STRIPS;
    parts.push(bar(x - 0.03, x + 0.03, 2.975, 3.008, -0.84, 0.84, 0.006));
  }
  parts.push(bar(6.3, 6.95, 2.98, 3.018, -0.3, 0.3, 0.015));
  const shade = p => 1 - 0.3 * smooth(2.85, 2.64, p.y);
  const shape = join(parts.map(g => [g, { colour, rough: 0.5, shade }])),
    at = shape.attributes.position,
    uv = shape.attributes.uv;
  for (let i = 0; i < at.count; i++) {
    const z = at.getZ(i),
      across = z + Math.sign(z) * (3 - at.getY(i));
    uv.setXY(i, (at.getX(i) - BACK) / HALF_ROOF, 0.5 + across / AROUND);
  }
  return mesh(shape, roofMetal());
}
const roofMetal = () =>
  shared('bus roof', () => {
    const size = onPhone() ? 512 : 1024,
      map = canvas(size, size, paintRoof, { repeat: [1, 1] });
    return sprinkled(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.48 }), 0.25);
  });

function atTheBack(body) {
  // the window in its rubber, the box with the destination, the ladder, the bumper
  const steel = { colour: 0xa9a498, rough: 0.45, metal: 0.6 };
  body.skin(panel(1.68, 0.64, 0.04, 1.94, 0, -TAU / 4), { rough: 0.06 });
  body.plain(
    RUBBER,
    bar(0.02, 0.07, 1.59, 1.63, -0.86, 0.86),
    bar(0.02, 0.07, 2.25, 2.29, -0.86, 0.86),
    bar(0.02, 0.07, 1.6, 2.28, -0.02, 0.02),
    ...pair(0.02, 0.07, 1.6, 2.28, 0.83, 0.87),
  );
  body.plain(RUBBER, bar(0.0, 0.1, 2.38, 2.68, -0.68, 0.68));
  body.sticker('board', panel(1.28, 0.25, -0.003, 2.53, 0, -TAU / 4), { rough: 0.2 });
  for (const z of [0.72, 1.0])
    body.plain(
      steel,
      stick([-0.02, 0.75, z], [-0.02, 2.72, z], 0.016),
      stick([-0.02, 2.72, z], [0.22, 2.99, z], 0.016),
    );
  for (let i = 0; i < 7; i++)
    body.plain(steel, stick([-0.02, 0.85 + i * 0.29, 0.72], [-0.02, 0.85 + i * 0.29, 1.0], 0.013));
  body.skin(bar(-0.02, 0.12, 0.44, 0.64, -1.09, 1.09, 0.03));
  for (const s of [-1, 1]) {
    body.plain(RUBBER, bar(0.0, 0.08, 0.7, 1.28, s * 0.98 - 0.09, s * 0.98 + 0.09, 0.02));
    body.lamp(RED, lens(0.0, 1.17, s * 0.98, 0.07, -1));
    body.lamp(AMBER, lens(0.0, 0.99, s * 0.98, 0.065, -1));
    body.lamp(RED, lens(0.0, 0.81, s * 0.98, 0.065, -1));
  }
}
function atTheFront(body) {
  const x = NOSE;
  body.skin(panel(2.08, 0.84, x + 0.012, 1.9, 0, TAU / 4), { rough: 0.06 });
  body.plain(
    RUBBER,
    bar(x, x + 0.05, 1.46, 1.5, -1.05, 1.05),
    bar(x, x + 0.05, 2.3, 2.34, -1.05, 1.05),
    bar(x, x + 0.05, 1.47, 2.33, -0.025, 0.025),
  );
  body.plain(RUBBER, bar(x - 0.03, x + 0.05, 2.38, 2.68, -0.68, 0.68));
  body.sticker('board', panel(1.28, 0.25, x + 0.053, 2.53, 0, TAU / 4), { rough: 0.2 });
  body.skin(bar(x - 0.05, x + 0.04, 0.74, 1.28, -0.58, 0.58));
  body.skin(bar(x - 0.05, LONG, 0.42, 0.68, -1.09, 1.09, 0.03));
  for (const s of [-1, 1]) {
    body.headlamp(x + 0.045, 1, s * 0.82, 0.11, 0.045);
    body.lamp(AMBER, lens(x + 0.02, 1.26, s * 0.92, 0.045, 1));
  }
}

export function bus(number) {
  const look = LOOKS[number],
    seed = 60 + number * 9,
    sheet = new Sheet('bus' + number, 1536, AREAS, {
      back: g => paintBack(g, look, seed),
      front: g => paintFront(g, look, seed + 1),
      side: g => paintSide(g, look, seed + 2),
      wheel: g => paintRim(g, TYRE, '#8d8a82'),
      name: g => {
        rect(g, 0, 0, 3.6, 0.24, look.low);
        words(g, 'FLAMINGO ROAD TRANSPORT', 1.8, 0.12, 3.4, 0.13, { shade: null, line: 0 });
      },
      board: g => paintBoard(g, look),
    }),
    body = new Body(sheet, p => lerp(0.4, 1, smooth(0.3, 1.0, p.y)));
  busBody(body);
  body.add(roof(look.roof));
  atTheBack(body);
  atTheFront(body);
  for (const s of [-1, 1])
    body.sticker('name', panel(3.6, 0.2, 4.6, 2.5, s * 1.131, s > 0 ? 0 : Math.PI), { rough: 0.35 });
  // pillars and bars stand in front of the windows
  for (const x of PILLARS)
    for (const pillar of pair(x - 0.05, x + 0.05, 1.5, 2.36, HALF - 0.05, HALF + 0.004)) body.skin(pillar);
  if (!onPhone())
    for (const y of [1.73, 1.89, 2.05])
      for (const s of [-1, 1])
        body.plain(
          { colour: 0x9a978d, rough: 0.4, metal: 0.5 },
          rod([0.62, y, s * 1.12], [8.62, y, s * 1.12], 0.01, 0.01, 5),
        );
  for (const [x] of WHEELS) {
    const at = x > 5 ? [0.96, -0.96] : onPhone() ? [0.96, -0.96] : [0.96, -0.96, 0.68, -0.68];
    body.axle(
      x,
      TYRE,
      at.flatMap(z => wheel(sheet, { r: TYRE, wide: 0.25, z, s: Math.sign(z), dish: x > 5 ? -0.02 : 0.1 })),
    );
  }
  return body.done();
}
