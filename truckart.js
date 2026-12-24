/*
  truckart.js: painting on vehicles, the way the sign painters along the Indian highways do it: clear shapes with a
  dark outline, each one shaded from light to dark, a border along every edge, and letters with a thick shade.

    lotus, peacock, elephant, eye, flower     the motifs
    border                                    a band of leaves, flowers or dots
    words, plate                              letters, number plates

  Everything is drawn in metres, and y goes up (see Sheet in bodywork.js). size is the height of the whole motif, and
  (x, y) the middle of its foot.
*/
import { points } from './paintwork.js';
import { TAU, lerp } from './sums.js';

const INK = '#1d0f0a'; // the outlines: nearly black, but warm

// ------------------------------------------------------------------ strokes of the brush
// a smooth curve through these points: [[x, y], ...]
function curve(g, points, closed = false) {
  const n = points.length,
    at = i => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  g.moveTo(...points[0]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    g.bezierCurveTo(
      b[0] + (c[0] - a[0]) / 6,
      b[1] + (c[1] - a[1]) / 6,
      c[0] - (d[0] - b[0]) / 6,
      c[1] - (d[1] - b[1]) / 6,
      ...c,
    );
  }
}
// a closed smooth shape with an outline
function blob(g, points, fill, line = 0.012) {
  g.beginPath();
  curve(g, points, true);
  g.fillStyle = fill;
  g.fill();
  if (!line) return;
  g.strokeStyle = INK;
  g.lineWidth = line;
  g.lineJoin = 'round';
  g.stroke();
}
function stroke(g, points, width, colour = INK) {
  g.beginPath();
  curve(g, points);
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.stroke();
}
function disc(g, x, y, r, fill, line = 0) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = fill;
  g.fill();
  if (!line) return;
  g.strokeStyle = INK;
  g.lineWidth = line;
  g.stroke();
}
function mixed(gradient, colours) {
  colours.forEach((c, i) => gradient.addColorStop(i / (colours.length - 1), c));
  return gradient;
}
const shaded = (g, x0, y0, x1, y1, ...colours) => mixed(g.createLinearGradient(x0, y0, x1, y1), colours);
const shadedRound = (g, x, y, r, ...colours) => mixed(g.createRadialGradient(x, y, 0, x, y, r), colours);

// draw something in its own units: size 1 at (0, 0). flip: looking to the left
function place(g, x, y, size, flip, draw) {
  g.save();
  g.translate(x, y);
  g.scale(flip ? -size : size, size);
  draw();
  g.restore();
}

// ------------------------------------------------------------------ flowers
function petal(g, turn, long, wide, colours, line) {
  g.save();
  g.rotate(turn);
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(wide, long * 0.22, wide * 0.92, long * 0.7, 0, long);
  g.bezierCurveTo(-wide * 0.92, long * 0.7, -wide, long * 0.22, 0, 0);
  g.fillStyle = shaded(g, 0, 0, 0, long, ...colours);
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = line;
  g.stroke();
  const shine = [
    [-wide * 0.3, long * 0.3],
    [-wide * 0.33, long * 0.6],
    [-wide * 0.06, long * 0.86],
  ];
  stroke(g, shine, line * 0.9, 'rgba(255,255,255,.55)');
  g.restore();
}
const PINK = ['#fff3ea', '#f7b3bf', '#dc3f68'];
export const GOLDEN = ['#fff6d8', '#f8cf5a', '#e07f16'];
const LEAF = ['#0e4a2a', '#2f8a45', '#8fc458'];
export function lotus(g, x, y, size, colours = PINK) {
  place(g, x, y, size, false, () => {
    for (const s of [-1, 1]) {
      petal(g, s * 1.36, 0.62, 0.1, LEAF, 0.014);
      petal(g, s * 1.66, 0.5, 0.1, LEAF, 0.014);
    }
    // three rows of petals, the last one in front
    for (const t of [-1.02, -0.62, -0.22, 0.22, 0.62, 1.02])
      petal(g, t, 0.98 - Math.abs(t) * 0.2, 0.17, colours, 0.013);
    for (const t of [-0.84, -0.42, 0, 0.42, 0.84])
      petal(g, t, 0.84 - Math.abs(t) * 0.18, 0.17, colours, 0.013);
    for (const t of [-0.56, 0.56, -0.24, 0.24]) petal(g, t, 0.6 - Math.abs(t) * 0.1, 0.15, colours, 0.013);
    petal(g, 0, 0.52, 0.14, colours, 0.013);
  });
}
// x, y: its middle, r: its radius
export function flower(g, x, y, r, colours = ['#fff3d8', '#f3b52c'], middle = '#a3231a', petals = 8) {
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU;
    g.save();
    g.translate(x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56);
    g.rotate(a);
    g.beginPath();
    g.ellipse(0, 0, r * 0.46, r * 0.3, 0, 0, TAU);
    g.fillStyle = shaded(g, -r * 0.4, 0, r * 0.4, 0, colours[1], colours[0]);
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = r * 0.07;
    g.stroke();
    g.restore();
  }
  disc(g, x, y, r * 0.3, middle, r * 0.07);
  disc(g, x - r * 0.08, y + r * 0.08, r * 0.08, 'rgba(255,255,255,.7)');
}

// ------------------------------------------------------------------ animals
// one eye of a peacock's tail
function eyeSpot(g, x, y, r, turn) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  for (const [k, colour] of [
    [1.25, '#1f6e35'],
    [1, '#e8b52a'],
    [0.7, '#14808c'],
    [0.42, '#141d63'],
  ]) {
    g.beginPath();
    g.ellipse(0, (1 - k) * r * 0.35, r * k * 0.8, r * k, 0, 0, TAU);
    g.fillStyle = colour;
    g.fill();
  }
  g.restore();
}
// its tail, a fan from the angle "from" to the angle "to"
function fan(g, cx, cy, from, to) {
  const on = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  g.beginPath();
  g.moveTo(cx, cy);
  for (let i = 0; i <= 90; i++) {
    const a = lerp(from, to, i / 90);
    g.lineTo(...on(a, 0.62 + 0.035 * Math.cos(a * 22)));
  }
  g.closePath();
  g.fillStyle = shadedRound(g, cx, cy, 0.66, '#0b3d24', '#15713a', '#3da24c');
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 0.012;
  g.stroke();
  for (let i = 0; i <= 44; i++) {
    const tip = on(lerp(from, to, i / 44), 0.62);
    stroke(g, [[cx, cy], tip], 0.007, i % 2 ? 'rgba(190,220,90,.75)' : 'rgba(5,40,30,.55)');
  }
  for (const [r, n, big] of points('0.33 8 0.036, 0.45 10 0.045, 0.56 12 0.052'))
    for (let i = 0; i < n; i++) {
      const a = lerp(from + 0.12, to - 0.12, (i + 0.5) / n);
      eyeSpot(g, ...on(a, r), big, a - TAU / 4);
    }
}
const PEACOCK = points(`
  0.265 0.86, 0.215 0.74, 0.13 0.56, -0.02 0.47, -0.17 0.36, -0.12 0.2, 0.06 0.13, 0.22 0.2,
  0.315 0.36, 0.33 0.54, 0.345 0.72, 0.35 0.85`);
export function peacock(g, x, y, size, flip) {
  place(g, x, y, size, flip, () => {
    fan(g, -0.02, 0.36, 0.62, 3.62);
    peacockLegs(g);
    blob(g, PEACOCK, shaded(g, 0.1, 0.12, 0.3, 0.9, '#123089', '#1657c4', '#2fa3e6'));
    smallFeathers(g);
    const wing = points('0.1 0.42, 0.02 0.46, -0.12 0.4, -0.27 0.27, -0.12 0.24, 0.04 0.27');
    blob(g, wing, shaded(g, -0.2, 0.25, 0.08, 0.42, '#8a3d12', '#e9a13b', '#fbe7b8'));
    for (let i = 0; i < 4; i++) {
      const feather = [
        [0.05 - i * 0.05, 0.41 - i * 0.012],
        [-0.01 - i * 0.055, 0.34 - i * 0.012],
        [-0.02 - i * 0.055, 0.28],
      ];
      stroke(g, feather, 0.008);
    }
    peacockHead(g);
  });
}
// [where the leg begins, where its foot stands]
function peacockLegs(g) {
  const SKIN = '#c98a3a';
  for (const [a, b] of points('0.02 -0.02, 0.13 0.12')) {
    const leg = [
      [a, 0.16],
      [a - 0.02, 0.08],
      [b, 0],
    ];
    stroke(g, leg, 0.026);
    stroke(g, leg, 0.014, SKIN);
    for (const d of [-0.05, 0.05, 0.08]) stroke(g, points(`${b} 0.005, ${b + d} -0.012`), 0.014, SKIN);
  }
}
// rows of little arcs on its breast
function smallFeathers(g) {
  g.strokeStyle = 'rgba(160,220,255,.6)';
  g.lineWidth = 0.006;
  for (let row = 0; row < 6; row++)
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(0.115 + i * 0.045 + (row % 2) * 0.022, 0.2 + row * 0.045, 0.02, Math.PI, TAU);
      g.stroke();
    }
}
// the crown of five feathers, the head, the beak, the eye
function peacockHead(g) {
  for (let i = 0; i < 5; i++) {
    const a = 1.15 + i * 0.22,
      tip = [0.3 + Math.cos(a) * 0.15, 0.9 + Math.sin(a) * 0.12];
    stroke(g, [[0.3, 0.9], tip], 0.007);
    disc(g, ...tip, 0.014, '#2fa3e6', 0.005);
  }
  disc(g, 0.305, 0.86, 0.058, '#1d6fd0', 0.011);
  blob(g, points('0.35 0.885, 0.44 0.845, 0.352 0.835'), '#d9c9a0', 0.009);
  disc(g, 0.318, 0.868, 0.026, '#fff');
  disc(g, 0.324, 0.868, 0.013, '#000');
}

// the colours of what the elephant wears
const [RED, GOLD, GREEN] = ['#b3221c', '#f2b92c', '#0f6a4a'];
const ELEPHANT = points(`
  -0.5 0.55, -0.42 0.76, -0.18 0.84, 0.08 0.82, 0.22 0.88, 0.38 0.92, 0.49 0.84, 0.54 0.68, 0.5 0.52,
  0.36 0.4, 0.22 0.28, -0.1 0.24, -0.36 0.28, -0.48 0.38`);
const TRUNK = points('0.5 0.62, 0.72 0.36, 0.92 0.62, 0.74 0.98');
// the trunk, raised for a greeting: a thick line that gets thinner
function trunk(g) {
  const on = t => {
    const u = 1 - t,
      k = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
    return [0, 1].map(i => TRUNK.reduce((sum, p, j) => sum + k[j] * p[i], 0));
  };
  for (const [more, colour] of [
    [0.012, INK],
    [0, '#8f8c9c'],
  ])
    for (let i = 0; i <= 40; i++) disc(g, ...on(i / 40), lerp(0.092, 0.036, i / 40) + more, colour);
  for (let i = 3; i < 36; i += 3) {
    const [x, y] = on(i / 40),
      r = lerp(0.08, 0.03, i / 40);
    stroke(
      g,
      [
        [x - r * 0.7, y - r * 0.4],
        [x, y - r * 0.75],
        [x + r * 0.7, y - r * 0.4],
      ],
      0.006,
      'rgba(40,36,52,.55)',
    );
  }
}
// x: its middle. It wears a golden ring above the foot
function elephantLeg(g, x, colour) {
  blob(
    g,
    [
      [x - 0.085, 0.36],
      [x - 0.08, 0.05],
      [x - 0.095, 0],
      [x + 0.095, 0],
      [x + 0.08, 0.05],
      [x + 0.085, 0.36],
    ],
    colour,
  );
  g.fillStyle = GOLD;
  g.fillRect(x - 0.083, 0.07, 0.166, 0.035);
  for (const d of [-0.05, 0, 0.05]) {
    g.beginPath();
    g.arc(x + d, 0.004, 0.02, 0, Math.PI);
    g.fillStyle = '#efe6d2';
    g.fill();
  }
}
export function elephant(g, x, y, size, flip) {
  place(g, x, y, size, flip, () => {
    const grey = shaded(g, 0, 0, 0, 0.9, '#5f5c6c', '#8f8c9c', '#b9b5c2');
    stroke(g, points('-0.5 0.62, -0.58 0.46, -0.56 0.28'), 0.026); // the tail
    stroke(g, points('-0.56 0.3, -0.555 0.22'), 0.05);
    for (const far of [-0.22, 0.24]) elephantLeg(g, far, '#5a5766');
    blob(g, ELEPHANT, grey);
    for (const near of [-0.37, 0.1]) elephantLeg(g, near, grey);
    trunk(g);
    blob(g, points('0.49 0.56, 0.6 0.5, 0.68 0.56, 0.6 0.47, 0.5 0.5'), '#fff8e4', 0.01); // the tusk
    elephantCloth(g);
    elephantHead(g);
  });
}
// the cloth on its back, with a border, flowers and tassels
function elephantCloth(g) {
  const outside = points(
      '-0.37 0.8, -0.39 0.55, -0.35 0.36, -0.12 0.32, 0.08 0.36, 0.1 0.6, 0.08 0.83, -0.15 0.86',
    ),
    inside = points(
      '-0.33 0.79, -0.345 0.56, -0.31 0.41, -0.12 0.375, 0.045 0.41, 0.06 0.6, 0.04 0.8, -0.15 0.83',
    );
  blob(g, outside, GOLD);
  blob(g, inside, RED, 0.008);
  flower(g, -0.14, 0.6, 0.115, ['#fff3d8', GOLD], GREEN);
  for (const a of [-0.27, -0.01])
    for (const b of [0.74, 0.46]) flower(g, a, b, 0.04, ['#fff', GOLD], GREEN, 5);
  for (let i = 0; i < 8; i++) {
    const at = -0.34 + i * 0.058,
      hem = 0.345 - 0.02 * Math.sin((i / 7) * Math.PI);
    stroke(g, points(`${at} ${hem}, ${at} ${hem - 0.05}`), 0.016, GREEN);
  }
}
// the ear, the plate on its forehead, the eye
function elephantHead(g) {
  const ear = points('0.2 0.84, 0.1 0.74, 0.08 0.56, 0.17 0.42, 0.27 0.5, 0.32 0.66, 0.31 0.8');
  blob(g, ear, shaded(g, 0.1, 0.4, 0.3, 0.85, '#7d7888', '#a9a4b4'));
  blob(g, points('0.21 0.78, 0.145 0.7, 0.13 0.57, 0.18 0.49, 0.24 0.56, 0.27 0.68'), '#d99aa0', 0.006);
  blob(g, points('0.33 0.9, 0.45 0.88, 0.5 0.72, 0.44 0.66, 0.38 0.76'), RED, 0.009);
  for (const [a, b] of points('0.42 0.83, 0.445 0.755, 0.45 0.7')) disc(g, a, b, 0.018, GOLD, 0.004);
  blob(g, points('0.355 0.67, 0.395 0.695, 0.435 0.665, 0.395 0.645'), '#fff', 0.008);
  disc(g, 0.4, 0.67, 0.015, '#000');
}

const EYE = points(`
  -0.48 -0.06, -0.26 0.13, 0.04 0.21, 0.32 0.12, 0.5 0.02, 0.28 -0.13, 0 -0.19, -0.28 -0.15`);
// an eye that keeps bad luck away. size: its width, (x, y): its middle
export function eye(g, x, y, size, flip) {
  place(g, x, y, size, flip, () => {
    blob(g, EYE, shaded(g, 0, -0.2, 0, 0.2, '#fffdf4', '#e9dcc8'), 0.03);
    g.save();
    g.beginPath();
    curve(g, EYE, true);
    g.clip();
    disc(g, 0.02, 0.02, 0.19, shadedRound(g, 0.02, 0.02, 0.19, '#d8822a', '#8a3f12', '#3a1606'), 0.02);
    disc(g, 0.02, 0.02, 0.09, '#050303');
    disc(g, -0.04, 0.09, 0.035, '#fff');
    disc(g, -0.42, -0.05, 0.07, 'rgba(200,60,50,.6)');
    g.restore();
    blob(
      g,
      points('-0.5 -0.06, -0.27 0.17, 0.05 0.255, 0.36 0.15, 0.66 0.1, 0.36 0.115, 0.04 0.2, -0.26 0.12'),
      INK,
      0.01,
    );
    for (let i = 0; i < 7; i++) {
      const a = -0.22 + i * 0.11,
        h = 0.2 - Math.abs(a - 0.05) * 0.25;
      stroke(
        g,
        [
          [a, h],
          [a + 0.02 + i * 0.008, h + 0.1],
        ],
        0.022,
      );
    }
    blob(g, points('-0.52 0.3, -0.15 0.47, 0.3 0.44, 0.62 0.26, 0.3 0.375, -0.14 0.395'), INK, 0.01); // the brow
  });
}

// ------------------------------------------------------------------ borders and letters
// one leaf of a border: a pointed arch that stands on the edge s (1 above, -1 below)
function leaf(g, x, step, high, s, colour) {
  g.beginPath();
  g.moveTo(x - step * 0.48, s * high * 0.46);
  g.quadraticCurveTo(x - step * 0.12, s * high * 0.34, x, -s * high * 0.02);
  g.quadraticCurveTo(x + step * 0.12, s * high * 0.34, x + step * 0.48, s * high * 0.46);
  g.closePath();
  g.fillStyle = colour;
  g.fill();
}
/*
  A band of leaves, flowers or dots. It runs from "from" to "to" at the height "at", or upwards if upright, and is
  "high" metres wide. colours: the ground and two more
*/
export function border(g, from, to, at, high, [ground, one, two], kind = 'leaves', upright = false) {
  g.save();
  if (upright) {
    g.translate(at, 0);
    g.rotate(TAU / 4);
  } else g.translate(0, at);
  g.fillStyle = ground;
  g.fillRect(from, -high / 2, to - from, high);
  const n = Math.max(1, Math.round((to - from) / (high * 1.05))),
    step = (to - from) / n;
  for (let i = 0; i < n; i++) {
    const x = from + (i + 0.5) * step;
    if (kind === 'flowers') flower(g, x, 0, high * 0.4, ['#fff6e2', one], two, 6);
    else if (kind === 'dots') disc(g, x, 0, high * 0.26, i % 2 ? one : two, high * 0.05);
    else {
      leaf(g, x, step, high, 1, one);
      leaf(g, x, step, high, -1, two);
    }
  }
  g.fillStyle = INK;
  for (const s of [-1, 1]) g.fillRect(from, (s * high) / 2 - high * 0.035, to - from, high * 0.07);
  g.restore();
}

const FAT = '900 100px "Arial Black", Inter, Impact, "DejaVu Sans", sans-serif',
  PLAIN = '700 100px "Arial Narrow", Inter, "DejaVu Sans Condensed", sans-serif';
/*
  Letters that exactly fill a box, whatever font this computer has. (x, y): the middle of the box.
  shade: the colour of the thick letters behind them, deep: how thick, line: the outline
*/
export function words(g, text, x, y, wide, high, o = {}) {
  const { fill = '#fff6e2', shade = '#7a1410', deep = high * 0.09, line = high * 0.05, font = FAT } = o;
  g.save();
  g.font = font;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const m = g.measureText(text),
    w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft,
    h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
    px = h / high;
  g.translate(x - wide / 2, y - high / 2);
  g.scale(wide / w, -high / h); // y goes up on the sheet, but letters are drawn downwards
  g.translate(m.actualBoundingBoxLeft, -m.actualBoundingBoxDescent);
  g.lineJoin = 'round';
  g.lineWidth = line * px;
  if (shade) {
    g.fillStyle = g.strokeStyle = shade;
    for (let i = 8; i > 0; i--) {
      const d = (deep * px * i) / 8;
      g.fillText(text, d, d);
      if (line) g.strokeText(text, d, d);
    }
  }
  g.strokeStyle = INK;
  if (line) g.strokeText(text, 0, 0);
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
  g.restore();
}
export const plainWords = (g, text, x, y, wide, high, fill = '#17130f') =>
  words(g, text, x, y, wide, high, { fill, shade: null, line: 0, font: PLAIN });
// a number plate, painted by hand like most of them
export function plate(g, x, y, wide, high, text, ground = '#e8b81e') {
  g.fillStyle = INK;
  g.fillRect(x - wide / 2 - 0.008, y - high / 2 - 0.008, wide + 0.016, high + 0.016);
  g.fillStyle = ground;
  g.fillRect(x - wide / 2, y - high / 2, wide, high);
  plainWords(g, text, x, y, wide * 0.9, high * 0.62);
}
