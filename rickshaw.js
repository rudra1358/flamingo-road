/*
  rickshaw.js: the taxi with three wheels. A hood of canvas stretched over hoops, a tub of sheet metal with the engine
  under the back seat, open sides. The driver and a passenger sit inside.
*/
import { panel } from './shapes.js';
import { onPhone, sides } from './kit.js';
import { RUBBER, bumps, dice, pipe, rounded } from './parts.js';
import { AMBER, RED, Body, Sheet, bar, lens, person, shell, spun, stick, wheel } from './bodywork.js';
import { GOLDEN, border, flower, lotus, peacock, plainWords, plate, words } from './truckart.js';
import {
  bolt,
  boxed,
  chips,
  coat,
  corners,
  gap,
  mud,
  paintRim,
  pane,
  points,
  rect,
  runs,
  somebody,
} from './paintwork.js';
import { TAU, lerp, smooth } from './sums.js';

const HALF = 0.66, // half its width
  BELT = 0.95, // where the hood is buttoned to the tub
  TYRE = 0.21,
  REAR = 0.48,
  FRONT = 2.2;
const AREAS = {
  back: { x: 0, y: 0, px: 330, left: -0.7, right: 0.7, bottom: 0.2, top: 1.8 },
  front: { x: 470, y: 0, px: 330, left: -0.7, right: 0.7, bottom: 0.2, top: 1.8 },
  side: { x: 0, y: 536, px: 300, left: 0, right: 2.6, bottom: 0.2, top: 1.8 },
  wheel: { x: 790, y: 540, px: 280, left: -TYRE, right: TYRE, bottom: -TYRE, top: TYRE },
  flap: { x: 790, y: 680, px: 200, left: 0, right: 1.12, bottom: 0, top: 0.26 },
};
const LOOKS = [
  { tub: '#1c7a3c', band: '#e8b21a', hood: '#e3a910', seam: '#7d5a08', dark: false, plate: 'FR 02 T 501' },
  { tub: '#e2a30f', band: '#1b1917', hood: '#1f1d1c', seam: '#4a4642', dark: true, plate: 'FR 08 T 277' },
];

// ------------------------------------------------------------------ the painted sheet
// canvas over hoops: lighter where a hoop pushes it up, darker folds in between, seams with stitches
function canvasHood(g, r, x0, x1, look, hoops) {
  rect(g, x0, 0.9, x1, 1.8, look.hood);
  const light = look.dark ? '150,145,140' : '255,240,190';
  for (const x of hoops) {
    rect(g, x - 0.012, 0.9, x + 0.012, 1.8, look.seam);
    rect(g, x + 0.014, 0.9, x + 0.03, 1.8, `rgba(${light},.35)`);
  }
  for (let i = 0; i < 90; i++) {
    const x = r(x0, x1),
      y = r(0.9, 1.75),
      long = r(0.05, 0.3);
    g.strokeStyle = `rgba(${r() < 0.55 ? '10,8,6' : light},${r(0.04, 0.2)})`;
    g.lineWidth = r(0.004, 0.02);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + r(-0.05, 0.05), y - long / 2, x + r(-0.1, 0.1), y - long);
    g.stroke();
  }
}
function paintBack(g, look, seed) {
  const r = dice(seed);
  canvasHood(g, r, -0.7, 0.7, look, []);
  // the window of clear plastic, sewn in. The passenger sits behind it, on the right
  boxed(g, -0.31, 1.2, 0.31, 1.47, 0.05);
  g.fillStyle = look.seam;
  g.fill();
  const inside = () => {
    rect(g, -0.28, 1.34, 0.28, 1.45, 'rgba(190,212,218,.35)'); // light from the windscreen
    somebody(g, 0.11, 1.355, '#5c2436', 0, 0.8);
    rect(g, -0.28, 1.22, 0.28, 1.45, 'rgba(205,205,190,.14)'); // the plastic has gone dull
  };
  pane(g, corners(-0.28, 1.225, 0.28, 1.445), { inside, round: 0.03 });
  for (const x of [-0.47, 0.47]) {
    rect(g, x - 0.02, 0.96, x + 0.02, 1.56, look.seam); // straps with buckles
    rect(g, x - 0.028, 1.08, x + 0.028, 1.13, '#a9a398');
  }
  words(g, 'GOOD LUCK', 0, 1.08, 0.62, 0.09, {
    fill: look.dark ? '#f0b52a' : '#a3231a',
    shade: null,
    line: 0,
  });
  // the tub: a band, slots for the engine to breathe, the number
  coat(g, r, -0.7, 0.2, 0.7, BELT, look.tub);
  rect(g, -0.7, 0.84, 0.7, BELT, look.band);
  border(g, -0.7, 0.7, 0.8, 0.06, ['#7c1414', '#f6ecd2', '#f0b02a']);
  for (let i = 0; i < 5; i++) {
    for (const s of [-1, 1]) {
      rect(g, s * 0.26 - 0.15, 0.55 + i * 0.045, s * 0.26 + 0.15, 0.575 + i * 0.045, '#0d0c0a');
      rect(g, s * 0.26 - 0.15, 0.575 + i * 0.045, s * 0.26 + 0.15, 0.585 + i * 0.045, 'rgba(255,250,230,.4)');
    }
  }
  gap(g, points('-0.46 0.38, -0.46 0.76, 0.46 0.76, 0.46 0.38'));
  plate(g, 0, 0.45, 0.5, 0.1, look.plate);
  runs(g, r, -0.6, 0.6, 0.76, 0.4, 40);
  runs(g, r, -0.6, 0.6, 1.6, 0.5, 20);
  chips(g, r, -0.62, 0.4, 0.62, 0.4, 40, 0.03);
  for (const s of [-1, 1]) chips(g, r, s * 0.62, 0.35, s * 0.62, 0.9, 24, 0.03);
  mud(g, r, -0.7, 0.7, 0.2, 1.0, 0.7);
}
function paintSide(g, look, seed) {
  const r = dice(seed);
  canvasHood(g, r, 0, 2.6, look, [0.42, 0.95, 1.45, 1.95]);
  coat(g, r, 0, 0.2, 2.6, BELT, look.tub);
  rect(g, 0, 0.84, 2.6, BELT, look.band);
  border(g, 0, 0.78, 0.8, 0.06, ['#7c1414', '#f6ecd2', '#f0b02a']);
  flower(g, 0.42, 0.62, 0.1);
  for (const x of [0.2, 0.7]) bolt(g, x, 0.42);
  chips(g, r, 0, 0.36, 2.6, 0.36, 60, 0.03);
  runs(g, r, 0, 2.6, 0.8, 0.4, 40);
  mud(g, r, 0, 2.6, 0.2, 0.95, 0.7);
}
function paintFront(g, look, seed) {
  const r = dice(seed);
  canvasHood(g, r, -0.7, 0.7, look, []);
  pane(g, corners(-0.55, 1.06, 0.55, 1.6), { inside: () => somebody(g, 0, 1.38, '#7d6a41', 1), round: 0.06 });
  coat(g, r, -0.7, 0.2, 0.7, 1.05, look.tub);
  rect(g, -0.7, 0.94, 0.7, 1.05, look.band);
  lotus(g, 0, 0.5, 0.16, GOLDEN);
  for (const s of [-1, 1]) flower(g, s * 0.36, 0.72, 0.07);
  plainWords(g, 'TAXI', 0, 0.995, 0.2, 0.06, look.dark ? '#f0b52a' : '#1b1917');
  chips(g, r, -0.5, 0.42, 0.5, 0.42, 30, 0.03);
  mud(g, r, -0.7, 0.7, 0.2, 0.9, 0.6);
}
function paintFlap(g) {
  rect(g, 0, 0, 1.12, 0.26, '#8f1720');
  border(g, 0, 1.12, 0.235, 0.04, ['#123a7a', '#f0b02a', '#f6ecd2']);
  peacock(g, 0.2, 0.03, 0.19);
  peacock(g, 0.92, 0.03, 0.19, true);
  words(g, 'SMILE', 0.56, 0.11, 0.42, 0.1, { line: 0.004 });
  mud(g, dice(6), 0, 1.12, 0, 0.24, 0.6);
}

// ------------------------------------------------------------------ the shape
// the hood from behind to the front: [x, height, half its width]
const HOOPS = [
  [0.06, 1.0, 0.58],
  [0.075, 1.2, 0.62],
  [0.13, 1.45, 0.64],
  [0.23, 1.62, 0.65],
  [0.42, 1.735, HALF],
  [0.68, 1.75, 0.65],
  [0.95, 1.785, HALF],
  [1.2, 1.765, 0.648],
  [1.45, 1.79, HALF],
  [1.7, 1.755, 0.645],
  [1.95, 1.74, 0.64],
  [2.02, 1.68, 0.63],
];
const openSide = x => BELT + 0.47 * smooth(0.72, 0.84, x); // the lower edge of the hood: high above the doors
function hood(body, look) {
  const n = onPhone() ? 8 : 18,
    hoops = onPhone() ? HOOPS.filter((_, i) => i !== 1 && i !== 5 && i !== 7 && i !== 9) : HOOPS;
  const rows = hoops.map(([x, high, half]) =>
    Array.from({ length: n + 1 }, (_, i) => {
      // a box with very round corners
      const a = Math.PI * (1 - i / n),
        round = v => Math.sign(v) * Math.abs(v) ** 0.45,
        fold = 0.02 * (bumps(x * 6, i * 0.8, 5) - 0.5);
      return [
        x - fold,
        Math.max(openSide(x), BELT - 0.03 + (high - BELT) * round(Math.sin(a))),
        half * round(Math.cos(a)) * (1 + fold),
      ];
    }),
  );
  body.skin(shell(rows, 1.2), { rough: look.dark ? 0.62 : 0.7 });
  // its lining, seen through the open sides
  body.plain(
    { colour: 0x1b1816, rough: 1 },
    shell(rows.map(row => row.map(([x, y, z]) => [x, y - 0.012, z * 0.985]).reverse())),
  );
  if (onPhone()) return;
  for (const s of [-1, 1])
    body.plain(
      { colour: 0x15130f, rough: 0.8 },
      pipe(
        HOOPS.slice(5).map(([x, , half]) => [x, openSide(x), s * (half + 0.004)]),
        0.01,
        5,
      ),
    );
}
// rings of points from the left side round the back to the right side, one above the other
function tub(body) {
  const rows = [
    [0.33, 0.17, 0.62],
    [0.4, 0.12, 0.645],
    [0.68, 0.085, HALF],
    [0.92, 0.085, HALF],
    [0.96, 0.11, 0.645],
  ].map(([y, back, half]) => {
    const left = [
      [0.8, half],
      [back + 0.2, half],
      [back + 0.09, half - 0.02],
      [back + 0.03, half - 0.07],
      [back, half - 0.17],
    ];
    return [
      ...left.map(([x, z]) => [x, y, -z]),
      [back - 0.012, y, 0],
      ...left.reverse().map(([x, z]) => [x, y, z]),
    ];
  });
  body.skin(shell(rows, 0.6));
  const dark = { colour: 0x191614, rough: 0.9 },
    seat = { colour: 0x5a1f1c, rough: 0.55 };
  body.plain(dark, bar(0.2, 2.15, 0.32, 0.38, -0.6, 0.6), bar(0.2, 0.62, 0.38, 0.94, -0.62, 0.62));
  body.skin(bar(0.76, 2.1, 0.33, 0.47, 0.6, HALF));
  body.skin(bar(0.76, 2.1, 0.33, 0.47, -HALF, -0.6));
  body.plain(
    seat,
    bar(0.6, 1.05, 0.55, 0.68, -0.58, 0.58, 0.04),
    bar(0.58, 0.72, 0.66, 1.12, -0.58, 0.58, 0.04),
    bar(1.38, 1.68, 0.5, 0.66, -0.2, 0.2, 0.04),
  );
  person(body, 0.86, 0.66, 0.12, 0xb03a5a);
  person(body, 1.52, 0.64, 0, 0xa88a4a, { hands: [1.93, 1.0] });
}
function nose(body) {
  const levels = points('0.36 2.3 0.48, 0.48 2.43 0.56, 0.78 2.5 0.6, 0.98 2.4 0.6, 1.05 2.27 0.58'), // [height, tip, half its width]
    line = points('0 1, 0 1, -0.14 0.74, -0.035 0.4'); // from the side to the tip
  const rows = levels.map(([y, tip, half]) => {
    const right = line.map(([back, k], i) => [i < 2 ? 1.98 + i * 0.14 : tip + back, y, half * k]);
    return [...right, [tip, y, 0], ...right.map(([x, , z]) => [x, y, -z]).reverse()];
  });
  body.skin(shell(rows, 0.8));
  // the wheel in front with its mudguard, the lamps
  const guard = [
    [TYRE + 0.05, -0.09],
    [TYRE + 0.065, 0],
    [TYRE + 0.05, 0.09],
  ];
  body.skin(spun(guard, FRONT, TYRE, sides(14), -0.1, 2.9));
  body.headlamp(2.52, 0.84, 0, 0.085, 0.14);
  for (const s of [-1, 1]) body.lamp(AMBER, lens(2.4, 0.86, s * 0.36, 0.035, 1));
}
// it leans back, between two posts. Below it is the handlebar
function windscreen(body) {
  const glass = [points('2.27 1.04 0.57, 2.27 1.04 -0.57'), points('2.0 1.58 0.52, 2.0 1.58 -0.52')];
  body.skin(shell(glass), { rough: 0.06 });
  for (const s of [-1, 1]) body.plain(RUBBER, stick([2.28, 1.0, s * 0.58], [2.0, 1.6, s * 0.53], 0.018));
  body.plain(
    RUBBER,
    stick([2.29, 1.05, -0.58], [2.29, 1.05, 0.58], 0.016),
    stick([1.95, 1, -0.3], [1.95, 1, 0.3], 0.014),
  );
}

export function rickshaw(number) {
  const look = LOOKS[number],
    seed = 90 + number * 5,
    sheet = new Sheet('rickshaw' + number, 1024, AREAS, {
      back: g => paintBack(g, look, seed),
      front: g => paintFront(g, look, seed + 1),
      side: g => paintSide(g, look, seed + 2),
      wheel: g => paintRim(g, TYRE, '#c9c4b8'),
      flap: paintFlap,
    }),
    body = new Body(sheet, p => lerp(0.4, 1, smooth(0.15, 0.6, p.y)), 0.3);
  hood(body, look);
  tub(body);
  nose(body);
  windscreen(body);
  // behind: a bumper of pipe, lamps, the painted flap
  const steel = { colour: 0x2a2724, rough: 0.5 };
  body.plain(
    steel,
    pipe(
      rounded(points('0.3 0.38 -0.6, 0.02 0.38 -0.56, 0.02 0.38 0.56, 0.3 0.38 0.6'), 0.08, 3),
      0.018,
      sides(8),
    ),
  );
  body.sticker('flap', panel(1.12, 0.26, 0.09, 0.23, 0, -TAU / 4), { rough: 0.7 });
  for (const s of [-1, 1]) {
    body.plain(steel, bar(0.05, 0.12, 0.58, 0.78, s * 0.54 - 0.055, s * 0.54 + 0.055, 0.015));
    body.lamp(RED, lens(0.05, 0.725, s * 0.54, 0.045, -1));
    body.lamp(AMBER, lens(0.05, 0.63, s * 0.54, 0.04, -1));
  }
  const tyre = (z, s) => wheel(sheet, { r: TYRE, wide: 0.11, z, s, rim: 0.58, dish: 0.02 });
  body.axle(REAR, TYRE, [...tyre(0.56, 1), ...tyre(-0.56, -1)]);
  body.axle(FRONT, TYRE, [...tyre(0, 1), ...tyre(0, -1).slice(1)]);
  return body.done();
}
