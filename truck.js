/*
  truck.js: an Indian goods truck. Its owner has it painted by an artist, and is proud of it.

  From the back to the front: the tail board with its picture, a body of boards in a painted frame, the cab. A load
  under a tarpaulin fills the body and reaches over the cab: that is the flat road on top, 3 m high.
  There are three looks. They share the shape; the paint, the picture on the tail board and the tarpaulin differ.
*/
import * as THREE from './three.module.min.js';
import { outline, panel } from './shapes.js';
import { onPhone, sides } from './kit.js';
import { RUBBER, dice } from './parts.js';
import { AMBER, DARK, RED, Body, Sheet, bar, lens, pair, shell, spun, stick, wheel } from './bodywork.js';
import {
  GOLDEN,
  border,
  elephant,
  eye,
  flower,
  lotus,
  peacock,
  plainWords,
  plate,
  words,
} from './truckart.js';
import {
  boards,
  bolt,
  boxed,
  chain,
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
  runs,
  seam,
  somebody,
  stripes,
  weather,
} from './paintwork.js';
import { ropes, tarpaulin } from './tarpaulin.js';
import { TAU, lerp, smooth } from './sums.js';

const SIDE = 1.1, // the walls of the body stand this far from the middle ...
  EDGE = 1.15, // ... and their frame sticks out up to here
  BACK = 0.1, // the tail board
  HEAD = 5.5, // the front end of the body
  FLOOR = 1.0,
  RAIL = 2.42, // the top of the walls
  TYRE = 0.5, // radius of the wheels
  REAR = 1.72, // where the axles are
  FRONT = 6.42,
  POSTS = [0.145, 1.21, 2.28, 3.35, 4.42, 5.455];

const AREAS = {
  back: { x: 0, y: 0, px: 400, left: -EDGE, right: EDGE, bottom: 0.4, top: 2.45 },
  front: { x: 930, y: 0, px: 256, left: -EDGE, right: EDGE, bottom: 0.42, top: 3.02 },
  side: { x: 0, y: 830, px: 200, left: 0, right: 7.6, bottom: 0.38, top: 2.48 },
  wheel: { x: 0, y: 1262, px: 260, left: -0.5, right: 0.5, bottom: -0.5, top: 0.5 },
  flap: { x: 280, y: 1262, px: 260, left: 0, right: 0.5, bottom: 0, top: 0.76 },
};

// ------------------------------------------------------------------ the three looks
/*
  frame, board, door   the colours of the woodwork: the posts, the tail board and every second field, the other fields
  trim                 three colours for the borders
  cover                the tarpaulin
  art(g)               the picture on the tail board
*/
const LOOKS = [
  {
    frame: '#d2540f',
    board: '#0d6279',
    door: '#e8a315',
    trim: ['#7c1414', '#f0b02a', '#1c7a4c'],
    cover: 0x6d745f,
    plate: 'FR 05 1234',
    art(g) {
      rect(g, -0.96, 2.12, 0.96, 2.38, '#9c1a16');
      words(g, 'HORN PLEASE', 0, 2.25, 1.72, 0.19);
      g.fillStyle = '#f2b531';
      boxed(g, -0.33, 1.42, 0.33, 2.06, 0.32);
      g.fill();
      lotus(g, 0, 1.45, 0.58);
      peacock(g, -0.62, 1.4, 0.68);
      peacock(g, 0.62, 1.4, 0.68, true);
    },
  },
  {
    frame: '#1a4f9e',
    board: '#8f1720',
    door: '#e9e2d0',
    trim: ['#e9a81a', '#b3221c', '#0f5f49'],
    cover: 0x3f5f86,
    plate: 'FR 11 4078',
    art(g) {
      words(g, 'BLOW HORN', 0, 2.23, 1.6, 0.23, { fill: '#f8cf5a', shade: '#2a0c10' });
      g.fillStyle = '#e8951c';
      g.beginPath();
      g.arc(0, 1.66, 0.3, 0, TAU);
      g.fill();
      lotus(g, 0, 1.42, 0.42, GOLDEN);
      elephant(g, -0.6, 1.38, 0.7);
      elephant(g, 0.6, 1.38, 0.7, true);
    },
  },
  {
    frame: '#a3161f',
    board: '#125a3a',
    door: '#f0ead8',
    trim: ['#123a7a', '#f0b02a', '#e8e0cc'],
    cover: 0x7a5a3a,
    plate: 'FR 27 0919',
    art(g) {
      eye(g, -0.5, 2.02, 0.84, true);
      eye(g, 0.5, 2.02, 0.84);
      flower(g, 0, 2.22, 0.1);
      words(g, 'HORN PLEASE', 0, 1.58, 1.74, 0.24, { fill: '#f8cf5a', shade: '#3a0d10' });
      for (const s of [-1, 1]) flower(g, s * 0.5, 1.36, 0.07);
    },
  },
];

// ------------------------------------------------------------------ the painted sheet
function paintBack(g, look, seed) {
  const r = dice(seed),
    { frame, board, trim } = look,
    [x, low, high] = [1.02, 1.17, RAIL];
  coat(g, r, -EDGE, 0.4, EDGE, 2.45, frame);
  coat(g, r, -x, low, x, high, board);
  look.art(g);
  border(g, -x, x, low + 0.07, 0.13, trim, 'flowers');
  boards(g, r, -x, low, x, high, 6);
  weather(g, r, -x, low, x, high, 130);
  rect(g, -x, 2.2, x, high, fade(g, 2.2, high, 'rgba(0,0,0,0)', 'rgba(0,0,0,.45)')); // the shadow of the tarpaulin
  runs(g, r, -x, x, high, 0.8, 46);
  for (const s of [-1, 1]) {
    border(g, low, high, s * 1.085, 0.1, trim, 'leaves', true);
    for (const y of [low + 0.08, 1.8, high - 0.12]) bolt(g, s * 0.98, y, 0.014, 0.16);
    seam(g, s * x, low, s * x, high, 0.012);
    chain(g, s * 0.985, 1.98, s * 0.985, 1.24, 0);
    chips(g, r, s * 1.03, low, s * 1.03, high, 40, 0.02);
  }
  chips(g, r, -x, low, x, low, 70, 0.022);
  chips(g, r, -x, high, x, high, 40, 0.02);
  for (let i = 1; i < 6; i++) chips(g, r, -x, lerp(low, high, i / 6), x, lerp(low, high, i / 6), 26, 0.014);
  paintBeam(g, look);
  chips(g, r, -EDGE, 0.5, EDGE, 0.5, 60, 0.03);
  mud(g, r, -EDGE, EDGE, 0.4, 1.75, 0.62);
}
// below the tail board: a beam with small writing, the number plate, the bumper
function paintBeam(g, look) {
  rect(g, -EDGE, 0.98, EDGE, 1.165, look.frame);
  rect(g, -0.99, 1.0, 0.99, 1.15, '#f0e6cc');
  plainWords(g, 'KEEP DISTANCE', -0.56, 1.075, 0.72, 0.075, '#8f1720');
  plainWords(g, 'GOOD LUCK', 0.62, 1.075, 0.56, 0.075, '#8f1720');
  flower(g, 0, 1.075, 0.055);
  for (const s of [-1, 1]) reflector(g, s * 1.07, 1.075, 0.034, '#d8261a');
  seam(g, -EDGE, 1.17, EDGE, 1.17, 0.012);
  plate(g, 0, 0.8, 0.64, 0.17, look.plate);
  stripes(g, -EDGE, 0.44, EDGE, 0.64, '#e6b41c', '#1b1815', 0.1);
}

// one field between two posts of the side wall: a frame, and a diamond with a flower in it
function field(g, r, x0, x1, look, i) {
  const [, gold] = look.trim,
    mid = (x0 + x1) / 2,
    y = 1.78;
  coat(g, r, x0, 1.12, x1, RAIL, i % 2 ? look.board : look.door);
  g.strokeStyle = i % 2 ? gold : look.frame;
  g.lineWidth = 0.028;
  boxed(g, x0 + 0.09, 1.22, x1 - 0.09, 2.3, 0.1);
  g.stroke();
  g.beginPath();
  for (const [a, b] of points('0.36 0, 0 0.4, -0.36 0, 0 -0.4')) g.lineTo(mid + a, y + b);
  g.closePath();
  g.fillStyle = i % 2 ? look.door : look.trim[0];
  g.fill();
  g.stroke();
  if (i % 2) lotus(g, mid, y - 0.17, 0.34);
  else flower(g, mid, y, 0.17);
  boards(g, r, x0, 1.12, x1, RAIL, 6);
  weather(g, r, x0, 1.12, x1, RAIL, 40);
}
function paintSide(g, look, seed) {
  const r = dice(seed),
    { frame, door, trim } = look;
  coat(g, r, 0, 0.38, 7.6, 2.48, frame);
  for (let i = 0; i < 5; i++) field(g, r, POSTS[i], POSTS[i + 1], look, i);
  border(g, 0, HEAD, 1.06, 0.1, trim, 'dots');
  border(g, 0, HEAD, 2.37, 0.09, trim);
  for (const x of POSTS) {
    rect(g, x - 0.045, FLOOR, x + 0.045, RAIL, frame);
    rect(g, x - 0.012, 1.1, x + 0.012, 2.33, trim[1]);
    for (const y of [1.16, 1.75, 2.28]) bolt(g, x, y, 0.014);
  }
  // the cab: two bands of colour, the door with its window
  rect(g, 5.6, 1.22, 7.6, 1.52, door);
  border(g, 5.6, 7.6, 1.56, 0.08, trim);
  peacock(g, 6.5, 1.2, 0.33);
  pane(g, corners(6.2, 1.66, 6.98, 2.24), { inside: () => somebody(g, 6.45, 2.02, '#6d5a3c', 0.5) });
  pane(g, corners(5.8, 1.72, 6.04, 2.18), { round: 0.04 });
  gap(g, points('6.12 1.02, 6.12 2.31, 6.99 2.31, 7.08 1.6, 7.08 1.02'));
  rect(g, 6.17, 1.42, 6.33, 1.45, '#d8d4cc');
  runs(g, r, 0.1, HEAD, RAIL, 0.7, 90);
  runs(g, r, 5.7, 7.5, 1.62, 0.4, 16);
  for (const x of POSTS) chips(g, r, x, FLOOR, x, RAIL, 14, 0.03);
  chips(g, r, 0, 1.04, HEAD, 1.04, 90, 0.03);
  chips(g, r, 6.12, 1.02, 7.08, 1.02, 30, 0.03);
  mud(g, r, 0, 7.6, 0.38, 1.6, 0.7);
}

function paintFront(g, look, seed) {
  const r = dice(seed),
    { frame, door, trim } = look;
  coat(g, r, -EDGE, 0.42, EDGE, 3.02, frame);
  // the crown above the windscreen
  rect(g, -EDGE, 2.42, EDGE, 3.02, look.board);
  border(g, -EDGE, EDGE, 2.47, 0.08, trim, 'flowers');
  words(g, 'GOODS CARRIER', 0, 2.68, 1.5, 0.17);
  for (const s of [-1, 1]) flower(g, s * 0.94, 2.66, 0.1);
  lotus(g, 0, 2.8, 0.17);
  // the windscreen
  for (const s of [-1, 1]) {
    const inside = () => s < 0 && somebody(g, -0.52, 2.0, '#6d5a3c', 1); // the driver
    pane(g, corners(s > 0 ? 0.03 : -0.98, 1.66, s > 0 ? 0.98 : -0.03, 2.26), { inside, round: 0.08 });
    g.strokeStyle = '#0c0b0a';
    g.lineWidth = 0.016;
    g.beginPath();
    g.moveTo(s * 0.5, 1.66);
    g.lineTo(s * 0.3, 2.06);
    g.stroke();
  }
  rect(g, -EDGE, 1.3, EDGE, 1.56, door);
  border(g, -EDGE, EDGE, 1.59, 0.07, trim);
  border(g, -EDGE, EDGE, 1.29, 0.07, trim, 'dots');
  words(g, 'FLAMINGO', 0, 1.44, 0.9, 0.13, { fill: look.board, shade: null, line: 0.004 });
  for (const s of [-1, 1]) lotus(g, s * 0.78, 1.35, 0.17);
  // the grille between the headlamps
  boxed(g, -0.6, 0.84, 0.6, 1.22, 0.05);
  g.fillStyle = '#0e0d0c';
  g.fill();
  for (let i = 0; i < 6; i++)
    rect(g, -0.58, 0.865 + i * 0.06, 0.58, 0.895 + i * 0.06, i % 2 ? '#cfcabf' : trim[1]);
  // the bumper
  stripes(g, -EDGE, 0.42, EDGE, 0.74, '#efe9da', '#b3221c', 0);
  plate(g, 0, 0.58, 0.6, 0.15, look.plate);
  runs(g, r, -1, 1, 1.62, 0.4, 26);
  chips(g, r, -EDGE, 0.72, EDGE, 0.72, 60, 0.03);
  chips(g, r, -EDGE, 1.24, EDGE, 1.24, 24, 0.02);
  mud(g, r, -EDGE, EDGE, 0.42, 1.3, 0.55);
}

function paintFlap(g, look) {
  rect(g, 0, 0, 0.5, 0.76, '#23201d');
  g.fillStyle = look.trim[0];
  boxed(g, 0.06, 0.3, 0.44, 0.7, 0.04);
  g.fill();
  lotus(g, 0.25, 0.4, 0.24, GOLDEN);
  mud(g, dice(8), 0, 0.5, 0, 0.7, 0.7);
}

// ------------------------------------------------------------------ the parts of the truck

function bodyOfBoards(body) {
  const long = HEAD - BACK,
    high = RAIL - FLOOR;
  for (const s of [1, -1])
    body.skin(panel(long, high, (BACK + HEAD) / 2, (FLOOR + RAIL) / 2, s * SIDE, s > 0 ? 0 : Math.PI));
  body.skin(panel(2.06, 1.26, BACK, 1.79, 0, -TAU / 4));
  for (const x of POSTS)
    for (const post of pair(x - 0.045, x + 0.045, FLOOR, RAIL, SIDE - 0.02, EDGE)) body.skin(post);
  for (const rail of [
    ...pair(BACK, HEAD, 2.32, RAIL, SIDE - 0.02, EDGE),
    ...pair(BACK, HEAD, FLOOR, 1.12, SIDE - 0.02, EDGE),
  ])
    body.skin(rail);
  // the frame of the tail board, the beam below it, the bumper
  for (const post of pair(0.03, 0.2, 0.98, RAIL, 1.02, EDGE)) body.skin(post);
  body.skin(bar(0.02, 0.16, 0.98, 1.17, -EDGE, EDGE));
  body.skin(bar(-0.02, 0.05, 0.45, 0.63, -1.12, 1.12, 0.02));
  body.plain(DARK, bar(BACK, HEAD, 0.94, FLOOR + 0.01, -1.06, 1.06), panel(2.2, 1.5, HEAD, 1.75, 0, TAU / 4));
  body.plain(DARK, ...pair(0.04, 0.12, 0.6, 1, 0.5, 0.58));
  body.skin(panel(0.66, 0.19, 0.0, 0.8, 0, -TAU / 4));
}
function chassis(body) {
  const n = sides(14);
  body.plain(DARK, ...pair(0.12, 7.3, 0.78, 0.94, 0.36, 0.44));
  // the rear axle with its ball
  body.plain(
    DARK,
    stick([REAR, TYRE, -0.9], [REAR, TYRE, 0.9], 0.075),
    new THREE.SphereGeometry(0.22, n, sides(10)).translate(REAR, TYRE, 0),
  );
  body.plain(DARK, stick([FRONT, TYRE, -0.9], [FRONT, TYRE, 0.9], 0.06));
  // tanks and boxes hang between the wheels, and a rail keeps cyclists away from them
  body.plain({ colour: 0x4a4640, rough: 0.5, metal: 0.4 }, stick([3.2, 0.68, 0.8], [4.4, 0.68, 0.8], 0.25));
  body.plain(RUBBER, bar(3.3, 4.2, 0.48, 0.92, -1.05, -0.62, 0.03));
  if (!onPhone())
    for (const y of [0.5, 0.74])
      body.plain({ colour: 0xc9b98a, rough: 0.6 }, ...pair(2.5, 5.4, y, y + 0.05, 1.07, 1.1, 0));
  // the spare wheel lies under the tail
  const spare = spun(points('0.24 0.1, 0.42 0.12, 0.47 0, 0.42 -0.12, 0.24 -0.1').reverse(), 0, 0, sides(20));
  body.plain({ colour: 0x35312d, rough: 0.92 }, spare.rotateX(TAU / 4 + 0.12).translate(0.66, 0.68, 0));
}
function flapsAndTassels(body) {
  for (const s of [-1, 1])
    body.sticker('flap', panel(0.5, 0.76, 1.1, 0.6, s * 0.84, -TAU / 4), { rough: 0.85 });
  // tassels of black hair keep bad luck away: at the upper corners of the tail, and below the beam
  const line = points('0 0, 0.013 0, 0.013 -0.05, 0.036 -0.08, 0.038 -0.26, 0 -0.36'),
    above = points('2.34 -1.085, 2.34 1.085'),
    below = [-0.98, -0.64, -0.42, 0.42, 0.64, 0.98].map(z => [0.98, z]);
  for (const [y, z] of onPhone() ? above : [...above, ...below]) {
    const edge = line.map(p => new THREE.Vector2(...p)).reverse();
    body.plain({ colour: 0x0c0b0c, rough: 0.95 }, new THREE.LatheGeometry(edge, sides(8)).translate(0, y, z));
  }
}
function tailLamps(body) {
  for (const s of [-1, 1]) {
    body.plain(RUBBER, bar(0.0, 0.08, 0.68, 0.86, s * 0.86 - 0.19, s * 0.86 + 0.19));
    body.lamp(RED, lens(0, 0.77, s * 0.94, 0.068, -1));
    body.lamp(AMBER, lens(0, 0.77, s * 0.78, 0.058, -1));
    body.lamp(RED, lens(0.025, 1.24, s * 1.085, 0.035, -1));
  }
}

// the cab: rings of points, one above the other, from the back of its right side round the front to the left.
// Each ring: [height, half its width, front end]
const RINGS = points(`
  0.98 1.07 7.46, 1.04 1.1 7.5, 1.58 1.12 7.51, 2.3 1.08 7.38, 2.4 1.05 7.32, 2.45 0.96 7.22`);
function cab(body) {
  const round = onPhone() ? 2 : 4; // pieces of the round corners
  const rows = RINGS.map(([y, half, nose]) => {
    const right = [
      [5.68, half],
      [6.12, half],
      [6.9, half],
    ];
    for (let i = 0; i <= round; i++) {
      const a = ((i / round) * TAU) / 4;
      right.push([nose - 0.17 + Math.sin(a) * 0.14, half - 0.14 + Math.cos(a) * 0.14]);
    }
    right.push([nose, half * 0.42]);
    const left = right.map(([x, z]) => [x, -z]).reverse();
    return [...right, [nose + 0.012, 0], ...left].map(([x, z]) => [x, y, z]);
  });
  body.skin(shell(rows, 0.5), { rough: 0.28 });
  body.plain(DARK, bar(5.62, 5.72, 0.95, 2.42, -1.06, 1.06), bar(5.7, 7.1, 0.9, 1.0, -1.0, 1.0));
  windows(body);
  mudguards(body);
}
// in front of the cab: a crown over the windscreen, a sun shield, the grille, the bumper, lamps and mirrors
function face(body) {
  const crown = points('-1.1 2.43, 1.1 2.43, 1.1 2.72');
  for (let i = 0; i <= 8; i++)
    crown.push([lerp(1.1, -1.1, i / 8), 2.76 + 0.22 * Math.sin((i / 8) * Math.PI)]);
  const sheetMetal = outline(crown, 0.05, 0.012).rotateY(TAU / 4);
  body.skin(sheetMetal.translate(7.42, 0, 0), {}, 'front');
  body.skin(bar(7.36, 7.47, 2.3, 2.42, -1.08, 1.08));
  body.skin(bar(7.42, 7.545, 0.82, 1.24, -0.62, 0.62));
  body.skin(bar(7.42, 7.6, 0.45, 0.72, -1.13, 1.13, 0.03));
  body.plain(
    RUBBER,
    ...pair(7.3, 7.46, 0.72, 0.98, 0.3, 1.05),
    ...pair(7.28, 7.34, 1.72, 2.06, 1.085, 1.155),
  );
  for (const s of [-1, 1]) {
    body.headlamp(7.52, 1.03, s * 0.84, 0.105);
    body.lamp(AMBER, lens(7.51, 1.24, s * 0.98, 0.04, 1));
  }
}
// The windows are painted on the cab. Sheets of real glass lie over them, so that the sky is mirrored in them
function windows(body) {
  const [low, high] = [1.66, 2.25],
    lean = y => (y - 1.58) / 0.72, // from the lower to the upper edge of the windscreen the cab leans back
    glass = (view, row) => body.skin(shell([row(low), row(high)]), { rough: 0.05 }, view);
  // the windscreen has two halves: [distance from the middle, how far it bulges]
  const ahead = points('0.98 -0.024, 0.47 0.006, 0.03 0.017'),
    half = (y, s) => ahead.map(([z, out]) => [lerp(7.51, 7.38, lean(y)) + out, y, s * z]);
  glass('front', y => half(y, 1));
  glass('front', y => half(y, -1).reverse());
  for (const [x0, x1] of points('5.82 6.02, 6.22 6.88'))
    for (const s of [-1, 1])
      glass('side', y => {
        const z = s * (lerp(1.12, 1.08, lean(y)) + 0.006);
        return (s > 0 ? [x0, x1] : [x1, x0]).map(x => [x, y - 0.02, z]);
      });
}
// sheets of metal bent round the front wheels
function mudguards(body) {
  const line = [
    [TYRE + 0.09, 0.74],
    [TYRE + 0.09, 1.1],
    [TYRE + 0.15, 1.12],
  ];
  for (const s of [-1, 1]) {
    const own = s > 0 ? line : line.map(([r, z]) => [r, -z]).reverse();
    body.plain({ colour: 0x26211d, rough: 0.6 }, spun(own, FRONT, TYRE, sides(16), 0.12, 2.9));
  }
}

// ------------------------------------------------------------------ all together
export function truck(number) {
  const look = LOOKS[number],
    seed = 20 + number * 7,
    sheet = new Sheet('truck' + number, 1536, AREAS, {
      back: g => paintBack(g, look, seed),
      side: g => paintSide(g, look, seed + 1),
      front: g => paintFront(g, look, seed + 2),
      wheel: g => paintRim(g, TYRE, look.trim[1]),
      flap: g => paintFlap(g, look),
    }),
    body = new Body(sheet, p => lerp(0.35, 1, smooth(0.35, 1.15, p.y)));
  bodyOfBoards(body);
  chassis(body);
  flapsAndTassels(body);
  tailLamps(body);
  cab(body);
  face(body);
  body.add(tarpaulin(look.cover));
  body.plain({ colour: 0xb59a68, rough: 1, shade: null }, ...ropes());
  const tyres = (list, dish) =>
      list.flatMap(z => wheel(sheet, { r: TYRE, wide: 0.26, z, s: Math.sign(z), dish })),
    rubber = 0; // the inner tyres of the twins need no rim: nobody sees it
  body.axle(REAR, TYRE, [
    ...tyres([0.95, -0.95], 0.1),
    ...(onPhone() ? [] : [0.66, -0.66].map(z => tyres([z], 0)[rubber])),
  ]);
  body.axle(FRONT, TYRE, tyres([0.95, -0.95], -0.02));
  return body.done();
}
