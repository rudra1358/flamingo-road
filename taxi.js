/*
  taxi.js: a black and yellow city taxi of the 1970s: three boxes with round shoulders, a thin roof, small windows,
  chrome, and a rack on the roof.

  The body is a skin over ribs that stand one behind the other, like in a ship. The tables say how wide and how high
  it is at each place along the car; what lies between is worked out.
*/
import * as THREE from './three.module.min.js';
import { onPhone, sides } from './kit.js';
import { dice, pipe, rounded } from './parts.js';
import {
  AMBER,
  CHROME,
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
import { plainWords, plate, words } from './truckart.js';
import { boxed, chips, coat, gap, mud, paintRim, pane, points, rect, runs, somebody } from './paintwork.js';
import { TAU, lerp, smooth } from './sums.js';

const TYRE = 0.3,
  SILL = 0.25,
  WHEELS = points('0.8 0.37, 3.1 0.37');
const AREAS = {
  back: { x: 0, y: 0, px: 330, left: -0.77, right: 0.77, bottom: 0.2, top: 1.5 },
  front: { x: 512, y: 0, px: 330, left: -0.77, right: 0.77, bottom: 0.2, top: 1.5 },
  side: { x: 0, y: 434, px: 262, left: 0, right: 3.9, bottom: 0.2, top: 1.5 },
  top: { x: 0, y: 780, px: 150, left: 0, right: 3.9, bottom: -0.8, top: 0.8 },
  wheel: { x: 600, y: 780, px: 300, left: -TYRE, right: TYRE, bottom: -TYRE, top: TYRE },
};
const LOOKS = [
  { low: '#161514', high: '#e8ab10', plate: 'FR 01 T 4417' },
  { low: '#1a1917', high: '#d99a0c', plate: 'FR 06 T 1930' },
];

// ------------------------------------------------------------------ the painted sheet
const SILVER = '#c9c6be';
function paintSide(g, look, seed) {
  const r = dice(seed);
  coat(g, r, 0, 0.2, 3.9, 0.9, look.low);
  rect(g, 0, 0.9, 3.9, 1.5, look.high);
  const glass = (corners, inside) => pane(g, corners, { inside, chrome: true, round: 0.02 });
  glass(points('1.24 0.94, 1.86 0.94, 1.86 1.3, 1.42 1.29'), () =>
    somebody(g, 1.62, 1.12, '#57222b', 0.5, 0.95),
  );
  glass(points('1.95 0.94, 2.72 0.94, 2.42 1.29, 1.95 1.3'), () =>
    somebody(g, 2.18, 1.13, '#6d695f', 0.5, 0.95),
  );
  // the doors, their handles, a strip of chrome along the side
  gap(g, points('1.16 0.9, 1.16 0.62, 1.02 0.36, 1.02 0.3, 1.9 0.3, 1.9 0.9'), false, 0.007);
  gap(g, points('1.9 0.3, 2.76 0.3, 2.76 0.9'), false, 0.007);
  rect(g, 0.2, 0.655, 3.7, 0.675, SILVER);
  rect(g, 0.2, 0.648, 3.7, 0.655, 'rgba(0,0,0,.6)');
  for (const x of [1.24, 1.98]) {
    rect(g, x, 0.775, x + 0.13, 0.795, SILVER);
    rect(g, x, 0.765, x + 0.13, 0.775, 'rgba(0,0,0,.6)');
  }
  boxed(g, 2.06, 0.42, 2.6, 0.6, 0.03); // the permit, painted on the door
  g.fillStyle = look.high;
  g.fill();
  plainWords(g, look.plate, 2.33, 0.51, 0.44, 0.06);
  chips(g, r, 0.2, 0.3, 3.7, 0.3, 60, 0.03);
  chips(g, r, 1.1, 0.88, 2.8, 0.88, 20, 0.02);
  runs(g, r, 1.2, 2.8, 0.92, 0.3, 24, '120,100,76');
  mud(g, r, 0, 3.9, 0.2, 0.8, 0.8);
}
function paintBack(g, look, seed) {
  const r = dice(seed);
  coat(g, r, -0.77, 0.2, 0.77, 0.9, look.low);
  rect(g, -0.77, 0.9, 0.77, 1.5, look.high);
  const passengers = () => {
    somebody(g, -0.24, 1.1, '#57222b', 0, 0.85);
    somebody(g, 0.22, 1.08, '#23394c', 0, 0.85);
  };
  pane(g, points('-0.5 0.96, 0.5 0.96, 0.4 1.28, -0.4 1.28'), {
    inside: passengers,
    chrome: true,
    round: 0.03,
  });
  // the lid of the boot, its handle, the writing
  gap(g, points('-0.5 0.88, -0.52 0.5, 0.52 0.5, 0.5 0.88'), false, 0.007);
  rect(g, -0.13, 0.66, 0.13, 0.685, SILVER);
  words(g, 'TAXI', 0, 0.775, 0.4, 0.09, { fill: look.high, shade: null, line: 0 });
  plate(g, 0, 0.565, 0.42, 0.095, look.plate);
  runs(g, r, -0.6, 0.6, 0.9, 0.35, 24, '120,100,76');
  chips(g, r, -0.7, 0.44, 0.7, 0.44, 40, 0.03);
  mud(g, r, -0.77, 0.77, 0.2, 0.75, 0.8);
}
function paintFront(g, look, seed) {
  const r = dice(seed);
  coat(g, r, -0.77, 0.2, 0.77, 0.92, look.low);
  rect(g, -0.77, 0.92, 0.77, 1.5, look.high);
  const driver = () => somebody(g, -0.26, 1.11, '#6d695f', 1, 0.95);
  pane(g, points('-0.58 0.95, 0.58 0.95, 0.46 1.29, -0.46 1.29'), {
    inside: driver,
    chrome: true,
    round: 0.03,
  });
  boxed(g, -0.4, 0.5, 0.4, 0.74, 0.05);
  g.fillStyle = '#0c0b0a';
  g.fill();
  for (let i = 0; i < 5; i++) rect(g, -0.39, 0.52 + i * 0.043, 0.39, 0.535 + i * 0.043, SILVER);
  plate(g, 0, 0.42, 0.4, 0.09, look.plate);
  chips(g, r, -0.7, 0.44, 0.7, 0.44, 30, 0.03);
  mud(g, r, -0.77, 0.77, 0.2, 0.7, 0.7);
}
function paintTop(g, look, seed) {
  const r = dice(seed);
  coat(g, r, 0, -0.8, 3.9, 0.8, look.low);
  coat(g, r, 1.0, -0.62, 2.9, 0.62, look.high);
  gap(g, points('0.16 -0.5, 0.92 -0.5, 0.92 0.5, 0.16 0.5'), true, 0.01);
  gap(g, points('3.02 -0.54, 3.72 -0.46, 3.72 0.46, 3.02 0.54'), true, 0.01);
  for (const x of [1.42, 2.3]) chips(g, r, x, -0.46, x, 0.46, 16, 0.03);
  for (let i = 0; i < 50; i++) {
    g.fillStyle = `rgba(134,110,82,${r(0.03, 0.16)})`;
    g.beginPath();
    g.ellipse(r(0, 3.9), r(-0.8, 0.8), r(0.03, 0.3), r(0.03, 0.14), 0, 0, TAU);
    g.fill();
  }
}

// ------------------------------------------------------------------ the shape
// look up x in a table [[x, value], ...], and slide from one entry to the next
function along(table, x) {
  const i = Math.max(
      1,
      table.findIndex(([at]) => at >= x),
    ),
    [[x0, a], [x1, b]] = [table[i - 1], table[i]];
  return lerp(a, b, smooth(x0, x1, x) * 0.5 + 0.5 * Math.min(1, Math.max(0, (x - x0) / (x1 - x0))));
}
const WIDE = points(`
  0.04 0.56, 0.1 0.665, 0.28 0.715, 0.8 0.738, 2.0 0.745, 3.1 0.735, 3.5 0.705, 3.74 0.64, 3.83 0.52`),
  SHOULDER = points(`
    0.04 0.7, 0.09 0.8, 0.24 0.862, 0.9 0.872, 2.95 0.872, 3.4 0.845, 3.66 0.79, 3.78 0.7, 3.83 0.6`),
  MIDDLE = points(`
    0.04 0.71, 0.09 0.82, 0.24 0.895, 0.9 0.93, 2.95 0.94, 3.4 0.915, 3.66 0.85, 3.78 0.74, 3.83 0.62`);
const ribAt = x => {
  const w = along(WIDE, x),
    y = along(SHOULDER, x),
    low = edgeAt(x, SILL, WHEELS, TYRE),
    up = (at, k) => Math.max(at, low + k);
  return [
    [w * 0.93, up(SILL, 0)],
    [w * 0.975, up(0.33, 0.012)],
    [w, up(0.56, 0.03)],
    [w * 0.99, y - 0.1],
    [w * 0.95, y - 0.03],
    [w * 0.87, y],
    [w * 0.6, lerp(y, along(MIDDLE, x), 0.62)],
    [0, along(MIDDLE, x)],
  ].map(([z, h]) => [x, h, z]);
};
function lowerBody(body) {
  const places = ribsFor(
      WHEELS,
      onPhone()
        ? [0.04, 0.1, 0.24, 1.9, 3.6, 3.76, 3.83]
        : [0.04, 0.065, 0.1, 0.16, 0.24, 1.35, 1.9, 2.4, 3.55, 3.66, 3.74, 3.79, 3.83],
    ),
    rows = places.map(x => {
      const right = ribAt(x);
      return [...mirrored(right), ...right.reverse().slice(1)];
    });
  body.skin(shell(rows, 0.9), { rough: 0.2 });
  const flat = row => row.map(([x, y]) => [x, y, 0]);
  body.skin(shell([flat(rows[0]), rows[0]]), { rough: 0.2 });
  body.skin(shell([rows.at(-1), flat(rows.at(-1))]), { rough: 0.2 });
  body.plain({ colour: 0x0e0c0b, rough: 0.95 }, bar(0.15, 3.72, 0.2, 0.62, -0.48, 0.48, 0));
}
// the cabin: rings of points one above the other. [height, back end, front end, half its width]
const CABIN = points(`
  0.86 0.88 3.06 0.67, 0.92 0.93 2.99 0.66, 1.31 1.25 2.52 0.555, 1.355 1.3 2.45 0.53,
  1.4 1.4 2.32 0.46, 1.425 1.6 2.1 0.3`);
function cabin(body) {
  const rows = CABIN.map(([y, back, front, half]) => {
    // from the rear window round the right side to the windscreen
    const right = [
      [back - 0.005, half * 0.5],
      [back + 0.03, half - 0.07],
      [back + 0.14, half],
      [1.9, half + 0.01],
      [front - 0.17, half],
      [front - 0.045, half - 0.06],
      [front + 0.005, half * 0.5],
    ].map(([x, z]) => [x, y, z]);
    return [...right, [front + 0.02, y, 0], ...mirrored(right).reverse(), [back - 0.015, y, 0], right[0]];
  });
  body.skin(shell(rows.slice(0, 3), 0.9), { rough: 0.07 });
  body.skin(shell([...rows.slice(2), rows[5].map(() => [1.85, 1.432, 0])], 0.9), { rough: 0.24 });
}
function chrome(body) {
  const n = sides(8);
  for (const [x, way] of points('0 1, 3.9 -1')) {
    const line = [
      [x + way * 0.24, 0.39, -0.765],
      [x + way * 0.045, 0.39, -0.69],
      [x + way * 0.04, 0.39, 0.69],
      [x + way * 0.24, 0.39, 0.765],
    ];
    body.plain(CHROME, pipe(rounded(line, 0.14, 3), 0.042, n));
    body.plain(
      CHROME,
      ...pair(...[x + way * 0.0, x + way * 0.09].sort((a, b) => a - b), 0.32, 0.5, 0.3, 0.34, 0.015),
    );
  }
  for (const s of [-1, 1]) {
    body.headlamp(3.8, 0.655, s * 0.545, 0.09, 0.16);
    body.lamp(AMBER, lens(3.77, 0.51, s * 0.56, 0.035, 1));
    body.plain(CHROME, bar(0.035, 0.09, 0.545, 0.785, s * 0.6 - 0.045, s * 0.6 + 0.045, 0.02));
    body.lamp(RED, lens(0.035, 0.715, s * 0.6, 0.038, -1, 0.5));
    body.lamp(AMBER, lens(0.035, 0.625, s * 0.6, 0.034, -1, 0.5));
  }
  body.plain(
    CHROME,
    new THREE.SphereGeometry(0.05, n, n).scale(0.6, 0.8, 1).translate(2.72, 0.98, 0.73),
    new THREE.SphereGeometry(0.05, n, n).scale(0.6, 0.8, 1).translate(2.72, 0.98, -0.73),
  );
}
// the rack: two long rails and five across, on four feet
function rack(body) {
  const steel = { colour: 0x9a968c, rough: 0.4, metal: 0.7 };
  for (const s of [-1, 1]) {
    body.plain(steel, stick([1.28, 1.488, s * 0.5], [2.5, 1.488, s * 0.5], 0.012));
    for (const x of [1.45, 2.3]) body.plain(steel, stick([x, 1.36, s * 0.53], [x, 1.488, s * 0.5], 0.01));
  }
  for (let i = 0; i <= (onPhone() ? 4 : 7); i++) {
    const x = lerp(1.28, 2.5, i / (onPhone() ? 4 : 7));
    body.plain(steel, stick([x, 1.488, -0.5], [x, 1.488, 0.5], 0.01));
  }
}
export function taxi(number) {
  const look = LOOKS[number],
    seed = 120 + number * 5,
    sheet = new Sheet('taxi' + number, 1024, AREAS, {
      back: g => paintBack(g, look, seed),
      front: g => paintFront(g, look, seed + 1),
      side: g => paintSide(g, look, seed + 2),
      top: g => paintTop(g, look, seed + 3),
      wheel: g => paintRim(g, TYRE, '#2a2826', SILVER),
    }),
    body = new Body(sheet, p => lerp(0.35, 1, smooth(0.15, 0.6, p.y)), 0.2); // little dust: it looks like clouds on black paint
  lowerBody(body);
  cabin(body);
  chrome(body);
  rack(body);
  for (const [x] of WHEELS)
    body.axle(
      x,
      TYRE,
      [0.62, -0.62].flatMap(z =>
        wheel(sheet, { r: TYRE, wide: 0.15, z, s: Math.sign(z), rim: 0.6, dish: 0.02 }),
      ),
    );
  return body.done();
}
