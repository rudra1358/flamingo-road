/*
  jeep.js: an old open mountain car. Flat panels with folded edges, everything matt and scratched, a canvas top over
  hoops. One looks right through it from behind, so it has seats, a driver and a steering wheel.
*/
import * as THREE from './three.module.min.js';
import { panel, rod } from './shapes.js';
import { onPhone, sides } from './kit.js';
import { RUBBER, bumps, dice, pipe, rounded } from './parts.js';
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
  person,
  ribsFor,
  shell,
  stick,
  wheel,
} from './bodywork.js';
import { flower, plainWords, plate } from './truckart.js';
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
  rib,
  runs,
  somebody,
} from './paintwork.js';
import { TAU, lerp, smooth } from './sums.js';

const HALF = 0.77,
  TYRE = 0.37,
  TAIL = 0.38, // the tail board. The spare wheel hangs behind it
  WHEELS = points('0.95 0.44, 3.05 0.44');
const AREAS = {
  back: { x: 0, y: 0, px: 300, left: -0.8, right: 0.8, bottom: 0.3, top: 1.8 },
  front: { x: 490, y: 0, px: 300, left: -0.8, right: 0.8, bottom: 0.3, top: 1.8 },
  side: { x: 0, y: 460, px: 265, left: 0, right: 3.8, bottom: 0.3, top: 1.8 },
  wheel: { x: 0, y: 866, px: 200, left: -TYRE, right: TYRE, bottom: -TYRE, top: TYRE },
};
const LOOKS = [
  { paint: '#5c6b3c', cover: '#8a7f5e', can: 0x5a1712, seat: 0x4a3a28, plate: 'FR 30 0707' },
  { paint: '#b9a372', cover: '#4e5440', can: 0x3f5030, seat: 0x2c2a26, plate: 'FR 30 1186' },
];

// ------------------------------------------------------------------ the painted sheet
function canvasTop(g, r, x0, x1, look) {
  rect(g, x0, 1.0, x1, 1.8, look.cover);
  for (let i = 0; i < 80; i++) {
    const x = r(x0, x1),
      y = r(1.0, 1.8);
    g.strokeStyle = `rgba(${r() < 0.5 ? '20,16,10' : '240,230,200'},${r(0.05, 0.22)})`;
    g.lineWidth = r(0.004, 0.02);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + r(-0.2, 0.2), y - r(0.03, 0.2));
    g.stroke();
  }
}
function paintSide(g, look, seed) {
  const r = dice(seed);
  canvasTop(g, r, 0, 3.8, look);
  coat(g, r, 0, 0.3, 3.8, 1.12, look.paint);
  gap(g, points('1.5 1.05, 1.5 0.76, 2.06 0.76, 2.06 1.05'), false);
  gap(g, points('2.24 1.12, 2.24 0.62, 3.62 0.62'), false);
  for (let i = 0; i < 5; i++) rect(g, 2.9 + i * 0.09, 0.72, 2.93 + i * 0.09, 0.95, '#14120d');
  for (let x = 0.45; x < 1.5; x += 0.17) bolt(g, x, 0.98, 0.01, 0.06);
  chips(g, r, TAIL, 1.0, 2.1, 1.0, 60, 0.03);
  chips(g, r, 0.4, 0.55, 3.6, 0.55, 80, 0.04);
  chips(g, r, 2.2, 1.04, 3.6, 0.98, 30, 0.03);
  runs(g, r, 0.4, 3.6, 1.0, 0.4, 60, '70,42,24');
  mud(g, r, 0, 3.8, 0.3, 1.0, 0.85);
}
function paintBack(g, look, seed) {
  const r = dice(seed);
  canvasTop(g, r, -0.8, 0.8, look);
  coat(g, r, -0.8, 0.3, 0.8, 1.06, look.paint);
  for (const y of [0.66, 0.78, 0.9]) rib(g, -0.62, 0.62, y, 0.022);
  gap(g, points('-0.66 0.54, -0.66 1.0, 0.66 1.0, 0.66 0.54'), true, 0.009);
  for (const x of [-0.6, -0.2, 0.2, 0.6]) bolt(g, x, 0.57, 0.012, 0.05);
  plate(g, -0.42, 0.44, 0.42, 0.1, look.plate);
  chips(g, r, -0.74, 1.02, 0.74, 1.02, 50, 0.03);
  chips(g, r, -0.74, 0.5, 0.74, 0.5, 50, 0.04);
  runs(g, r, -0.7, 0.7, 1.0, 0.45, 40, '70,42,24');
  mud(g, r, -0.8, 0.8, 0.3, 1.0, 0.85);
}
function paintFront(g, look, seed) {
  const r = dice(seed);
  canvasTop(g, r, -0.8, 0.8, look);
  coat(g, r, -0.8, 0.3, 0.8, 1.14, look.paint);
  for (const s of [-1, 1]) {
    const inside = () => s < 0 && somebody(g, -0.36, 1.38, '#4a5560', 1); // the driver
    pane(g, corners(s > 0 ? 0.02 : -0.68, 1.12, s > 0 ? 0.68 : -0.02, 1.6), { inside, round: 0.03 });
  }
  boxed(g, -0.25, 0.62, 0.25, 0.95, 0.03);
  g.fillStyle = '#0d0c0a';
  g.fill();
  for (let i = 0; i < 6; i++) rect(g, -0.25, 0.65 + i * 0.05, 0.25, 0.672 + i * 0.05, look.paint);
  plainWords(g, 'HILL TOURS', 0, 1.04, 0.5, 0.05, '#efe6cc');
  flower(g, 0.38, 1.04, 0.04);
  plate(g, 0, 0.54, 0.4, 0.09, look.plate);
  chips(g, r, -0.7, 0.6, 0.7, 0.6, 40, 0.03);
  mud(g, r, -0.8, 0.8, 0.3, 0.95, 0.75);
}

// ------------------------------------------------------------------ the shape
function tub(body, seat) {
  const door = x => 1.02 - 0.26 * smooth(1.48, 1.54, x) * smooth(2.1, 2.04, x), // the upper edge, lower where one gets in
    ribs = ribsFor([WHEELS[0]], [TAIL, 1.48, 1.54, 2.04, 2.1, 2.24]).map(x => {
      const low = edgeAt(x, 0.5, WHEELS, TYRE);
      return [
        [HALF - 0.01, low],
        [HALF, low + 0.03],
        [HALF, door(x) - 0.02],
        [HALF - 0.03, door(x)],
      ].map(([z, y]) => [x, y, z]);
    });
  body.skin(shell(ribs.map(mirrored)), { rough: 0.5 });
  body.skin(shell(ribs.map(row => [...row].reverse())), { rough: 0.5 });
  body.skin(bar(TAIL - 0.03, TAIL + 0.01, 0.5, 1.02, -HALF + 0.01, HALF - 0.01, 0.015), { rough: 0.5 });
  const inner = { colour: 0x6a6448, rough: 0.8 };
  body.plain(inner, ...pair(0.42, 2.2, 0.5, 0.99, 0.6, 0.72), bar(2.2, 2.26, 0.5, 1.04, -0.74, 0.74));
  body.plain(DARK, bar(0.42, 3.5, 0.42, 0.56, -0.5, 0.5));
  const leather = { colour: seat, rough: 0.6 };
  for (const s of [-1, 1])
    body.plain(
      leather,
      bar(1.3, 1.72, 0.6, 0.76, s * 0.36 - 0.22, s * 0.36 + 0.22, 0.04),
      bar(1.24, 1.34, 0.74, 1.16, s * 0.36 - 0.21, s * 0.36 + 0.21, 0.04),
    );
  body.plain(leather, bar(0.56, 0.9, 0.62, 0.78, -0.58, 0.58, 0.04));
  person(body, 1.46, 0.76, 0.36, 0x7a8a9a, { hands: [1.86, 1.08] });
  body.plain(
    DARK,
    new THREE.TorusGeometry(0.19, 0.014, sides(8), sides(20))
      .rotateY(TAU / 4)
      .rotateZ(0.5)
      .translate(1.94, 1.1, 0.36),
  );
}
function bonnet(body) {
  const line = points('2.24 0.56 1.05, 2.7 0.54 1.06, 3.3 0.5 1.02, 3.58 0.48 0.99, 3.64 0.46 0.96');
  const rows = line.map(([x, half, top]) => {
    const right = [
      [half, 0.5],
      [half, top - 0.07],
      [half - 0.02, top - 0.02],
      [half - 0.09, top],
      [0, top + 0.02],
    ].map(([z, y]) => [x, y, z]);
    return [...mirrored(right), ...right.reverse().slice(1)];
  });
  body.skin(shell(rows, 0.7), { rough: 0.45 });
  body.skin(shell([rows.at(-1), rows.at(-1).map(([x, y]) => [x + 0.01, y, 0])]), { rough: 0.45 });
  // the mudguards: flat on top, bent down in front
  const guard = points('2.26 0.94, 3.22 0.94, 3.42 0.9, 3.54 0.8, 3.57 0.66');
  for (const s of [-1, 1]) {
    const ribs = guard.map(([x, y]) =>
      [
        [x, y - 0.06, HALF],
        [x, y - 0.01, HALF],
        [x, y, HALF - 0.02],
        [x, y, 0.44],
      ].map(([a, b, c]) => [a, b, s * c]),
    );
    body.skin(shell(s > 0 ? ribs.map(row => row.reverse()) : ribs), { rough: 0.48 });
  }
  body.skin(bar(3.66, 3.79, 0.46, 0.6, -HALF, HALF, 0.015), { rough: 0.5 });
  for (const s of [-1, 1]) {
    body.headlamp(3.69, 0.8, s * 0.36, 0.085, 0.09);
    body.lamp(AMBER, lens(3.5, 0.98, s * 0.64, 0.04, 1));
  }
}
function canvasRoof(body) {
  const n = onPhone() ? 6 : 14,
    xs = onPhone() ? [0.4, 1.2, 2.2] : [0.38, 0.42, 0.6, 0.82, 1.05, 1.28, 1.5, 1.75, 2.0, 2.2, 2.24];
  const rows = xs.map((x, i) => {
    const line = [
      [-HALF, 1.6],
      [-HALF, 1.68],
    ];
    for (let k = 0; k <= n; k++) {
      const t = k / n,
        z = lerp(-0.72, 0.72, t),
        sag = 0.02 * Math.sin(((x - 0.4) / 0.8) * Math.PI) ** 2 + 0.025 * (bumps(x * 4, z * 4, 9) - 0.5);
      line.push([z, 1.775 - 0.05 * Math.abs(2 * t - 1) ** 3 - sag]);
    }
    line.push([HALF, 1.68], [HALF, 1.6]);
    const end = i === 0 || i === xs.length - 1 ? 0.05 : 0;
    return line.map(([z, y]) => [x, y - (y > 1.65 ? end : 0), z]);
  });
  rows.unshift(rows[0].map(([x, y, z]) => [x - 0.01, Math.min(y, 1.58), z])); // it hangs down behind as well
  body.skin(shell(rows, 1), { rough: 0.85 }, 'side');
  body.plain(
    { colour: 0x3a3324, rough: 1 },
    shell(rows.map(row => row.map(([x, y, z]) => [x, y - 0.015, z * 0.99]).reverse())),
  );
  // the back window of canvas is rolled up and tied
  body.plain({ colour: 0x7a6f50, rough: 0.9 }, stick([0.4, 1.6, -0.66], [0.4, 1.6, 0.66], 0.06));
  // the hoops that carry it
  for (const x of [0.46, 1.24]) {
    const corners = [-0.72, 0.72].flatMap(z => (z < 0 ? [1, 1.69] : [1.69, 1]).map(y => [x, y, z]));
    body.plain(RUBBER, pipe(rounded(corners, 0.12, 3), 0.017, sides(8)));
  }
}
// two panes in a frame that can be folded forward
function windscreen(body) {
  body.skin(panel(1.4, 0.5, 2.27, 1.36, 0, TAU / 4), { rough: 0.06 });
  const frame = [
    bar(2.22, 2.27, 1.06, 1.11, -0.73, 0.73),
    bar(2.22, 2.27, 1.61, 1.66, -0.73, 0.73),
    bar(2.22, 2.27, 1.08, 1.64, -0.02, 0.02),
    ...pair(2.22, 2.27, 1.06, 1.66, 0.69, 0.74),
  ];
  for (const piece of frame) body.skin(piece, { rough: 0.5 });
}
// the spare wheel, the jerry can, the bumpers, the lamps
function behind(body, sheet, look) {
  // the shade of a wheel is made for its place on an axle: it does not fit here
  for (const [shape, finish] of wheel(sheet, { r: 0.36, wide: 0.19, z: 0, s: 1 }))
    body.parts.push([shape.rotateY(-TAU / 4).translate(0.2, 0.86, 0.26), { ...finish, shade: undefined }]);
  const can = { colour: look.can, rough: 0.45 };
  body.plain(
    can,
    bar(0.17, 0.34, 0.6, 1.0, -0.62, -0.28, 0.03),
    bar(0.2, 0.31, 1.0, 1.04, -0.54, -0.36, 0.01),
  );
  if (!onPhone())
    for (const s of [-1, 1])
      body.plain(can, rod([0.166, 0.66, -0.45 - s * 0.12], [0.166, 0.94, -0.45 + s * 0.12], 0.012, 0.012, 5));
  body.plain(RUBBER, bar(0.15, 0.36, 0.56, 0.6, -0.64, -0.26), ...pair(0.24, 0.38, 0.4, 0.5, 0.5, 0.76));
  for (const s of [-1, 1]) {
    body.lamp(RED, lens(0.35, 0.9, s * 0.71, 0.04, -1));
    body.lamp(AMBER, lens(0.35, 0.8, s * 0.71, 0.034, -1));
  }
}
export function jeep(number) {
  const look = LOOKS[number],
    seed = 150 + number * 5,
    sheet = new Sheet('jeep' + number, 1024, AREAS, {
      back: g => paintBack(g, look, seed),
      front: g => paintFront(g, look, seed + 1),
      side: g => paintSide(g, look, seed + 2),
      wheel: g => paintRim(g, TYRE, look.paint),
    }),
    body = new Body(sheet, p => lerp(0.4, 1, smooth(0.2, 0.8, p.y)));
  tub(body, look.seat);
  bonnet(body);
  canvasRoof(body);
  windscreen(body);
  behind(body, sheet, look);
  for (const [x] of WHEELS)
    body.axle(
      x,
      TYRE,
      [0.64, -0.64].flatMap(z => wheel(sheet, { r: TYRE, wide: 0.2, z, s: Math.sign(z) })),
    );
  return body.done();
}
