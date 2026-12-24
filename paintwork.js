/*
  paintwork.js: what a painter does to a sheet of metal or wood before and after the pictures, and what the years do to
  it afterwards: boards that shrink, paint that chips, dirt that runs down with the rain, mud from the road.

  Everything is drawn in metres, and y goes up (see Sheet in bodywork.js). r: a row of random numbers, from dice() in
  parts.js. It is the same every time, so a truck keeps its scratches.
*/
import { dice } from './parts.js';
import { TAU, clamp, lerp } from './sums.js';

// points written as text, because long lists of pairs are hard to read: '0 1, 2 3' => [[0, 1], [2, 3]]
export const points = text => text.split(',').map(pair => pair.trim().split(/\s+/).map(Number));

const DUST = '134,110,82'; // the colour of the road, as it lies on everything below one metre

export function rect(g, x0, y0, x1, y1, fill) {
  g.fillStyle = fill;
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
}
export const corners = (x0, y0, x1, y1) => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
// the outline of a shape with these corners, all of them rounded off, to be filled or drawn
function softly(g, list, round) {
  const [first, last] = [list[0], list.at(-1)];
  g.beginPath();
  g.moveTo((first[0] + last[0]) / 2, (first[1] + last[1]) / 2);
  list.forEach((corner, i) => g.arcTo(...corner, ...list[(i + 1) % list.length], round));
  g.closePath();
}
export const boxed = (g, x0, y0, x1, y1, round) => softly(g, corners(x0, y0, x1, y1), round);
// from light to dark or from one colour to the next, upwards from y0 to y1
export function fade(g, y0, y1, ...colours) {
  const s = g.createLinearGradient(0, y0, 0, y1);
  colours.forEach((c, i) => s.addColorStop(i / (colours.length - 1), c));
  return s;
}

// a coat of enamel, put on with a wide brush: never quite even
export function coat(g, r, x0, y0, x1, y1, colour) {
  rect(g, x0, y0, x1, y1, colour);
  for (let i = 0; i < 26; i++) {
    const wide = (x1 - x0) * r(0.2, 0.8),
      high = Math.min(y1 - y0, r(0.03, 0.13)),
      x = lerp(x0, x1 - wide, r()),
      y = lerp(y0, y1 - high, r());
    rect(g, x, y, x + wide, y + high, `rgba(${r() > 0.5 ? '255,240,210' : '30,12,0'},${r(0.02, 0.07)})`);
  }
}

// boards that lie one above the other. The paint goes on over them, but the grain and the gaps come through
export function boards(g, r, x0, y0, x1, y1, many) {
  const each = (y1 - y0) / many;
  for (let i = 0; i < many; i++) {
    const y = y0 + i * each;
    rect(g, x0, y, x1, y + each, r() > 0.5 ? `rgba(255,235,200,${r(0, 0.1)})` : `rgba(20,8,0,${r(0, 0.16)})`);
    for (let k = 0; k < 20; k++) {
      const from = lerp(x0, x1, r(0, 0.8)),
        long = r(0.1, 0.6),
        at = y + each * r();
      g.strokeStyle = `rgba(30,14,4,${r(0.05, 0.2)})`;
      g.lineWidth = r(0.001, 0.004);
      g.beginPath();
      g.moveTo(from, at);
      g.bezierCurveTo(from + long * 0.3, at + 0.006, from + long * 0.6, at - 0.006, from + long, at);
      g.stroke();
    }
    if (!i) continue;
    rect(g, x0, y - 0.005, x1, y + 0.004, 'rgba(8,4,2,.88)');
    rect(g, x0, y - 0.011, x1, y - 0.006, 'rgba(255,240,215,.25)');
  }
}

const BARE = ['#6b4a33', '#8a8378', '#4a2c1b'];
// paint that has come off along the line from (x0, y0) to (x1, y1). big: how far from it, in metres
export function chips(g, r, x0, y0, x1, y1, many, big = 0.02) {
  const long = Math.hypot(x1 - x0, y1 - y0),
    along = [(x1 - x0) / long, (y1 - y0) / long];
  for (let i = 0; i < many; i++) {
    const t = r(),
      off = r(-0.55, 0.55) * big,
      size = big * (0.15 + r() ** 3),
      stretch = r(1, 3),
      x = lerp(x0, x1, t) - along[1] * off,
      y = lerp(y0, y1, t) + along[0] * off;
    g.fillStyle = BARE[Math.floor(r(0, BARE.length))];
    g.beginPath();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU,
        far = size * r(0.55, 1.15),
        u = Math.cos(a) * far * stretch,
        v = Math.sin(a) * far;
      g.lineTo(x + along[0] * u - along[1] * v, y + along[1] * u + along[0] * v);
    }
    g.fill();
  }
}
// dirt that the rain has washed down from an edge at the height y
export function runs(g, r, x0, x1, y, long, many, colour = '40,26,14') {
  for (let i = 0; i < many; i++) {
    const x = r(x0, x1),
      l = long * r(0.25, 1),
      w = 0.003 + 0.018 * r() ** 3;
    rect(
      g,
      x - w / 2,
      y - l,
      x + w / 2,
      y,
      fade(g, y, y - l, `rgba(${colour},${r(0.12, 0.42)})`, `rgba(${colour},0)`),
    );
  }
}
// what sun, rain and a thousand loads do to a painted wall: the colours fade in patches, and fine scratches run along it
export function weather(g, r, x0, y0, x1, y1, many = 90) {
  for (let i = 0; i < many / 4; i++) {
    const x = r(x0, x1),
      y = r(y0, y1),
      size = r(0.12, 0.45),
      colour = r() < 0.65 ? '224,206,172' : '48,30,18',
      cloud = g.createRadialGradient(x, y, 0, x, y, size);
    cloud.addColorStop(0, `rgba(${colour},${r(0.06, 0.2)})`);
    cloud.addColorStop(1, `rgba(${colour},0)`);
    rect(
      g,
      Math.max(x0, x - size),
      Math.max(y0, y - size),
      Math.min(x1, x + size),
      Math.min(y1, y + size),
      cloud,
    );
  }
  for (let i = 0; i < many; i++) {
    const x = r(x0, x1),
      y = r(y0, y1),
      long = r(0.03, 0.4);
    g.strokeStyle = `rgba(${r() < 0.6 ? '236,224,200' : '30,18,10'},${r(0.12, 0.45)})`;
    g.lineWidth = r(0.001, 0.004);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(clamp(x + long, x0, x1), y + long * r(-0.12, 0.12));
    g.stroke();
  }
}
// what the wheels throw up: thick at the height y0, thin at y1
export function mud(g, r, x0, x1, y0, y1, much = 0.6, colour = DUST) {
  const c = k => `rgba(${colour},${much * k})`;
  rect(g, x0, y0, x1, y1, fade(g, y0, y1, c(1), c(0.35), c(0)));
  for (let i = 0; i < 150; i++) {
    const size = 0.003 + 0.016 * r() ** 4;
    g.fillStyle = c(r());
    g.beginPath();
    g.ellipse(r(x0, x1), lerp(y0, y1, r() ** 2), size, size * r(1, 2), 0, 0, TAU);
    g.fill();
  }
}
// the head of a bolt, with rust running down below it
export function bolt(g, x, y, size = 0.012, rust = 0.1) {
  const dot = (dx, dy, k, colour) => {
    g.beginPath();
    g.arc(x + dx * size, y + dy * size, size * k, 0, TAU);
    g.fillStyle = colour;
    g.fill();
  };
  if (rust)
    rect(
      g,
      x - size * 0.7,
      y - rust,
      x + size * 0.7,
      y,
      fade(g, y, y - rust, 'rgba(92,46,20,.55)', 'rgba(92,46,20,0)'),
    );
  dot(0.15, -0.25, 1.25, 'rgba(0,0,0,.45)');
  dot(0, 0, 1, '#8d857a');
  dot(-0.25, 0.35, 0.45, '#d9d3c6');
}
// a chain that hangs from one hook to the other. sag: how far its middle hangs down
export function chain(g, x0, y0, x1, y1, sag) {
  const LINK = 0.036,
    many = Math.round((Math.hypot(x1 - x0, y1 - y0) + sag) / LINK),
    at = i => [lerp(x0, x1, i / many), lerp(y0, y1, i / many) - 4 * sag * (i / many) * (1 - i / many)];
  for (const [moved, colour, thick] of [
    [0.012, 'rgba(0,0,0,.5)', 0.011],
    [0, '#1d1a17', 0.012],
    [-0.002, '#a29b8d', 0.005],
  ])
    for (let i = 0; i < many; i++) {
      const [ax, ay] = at(i),
        [bx, by] = at(i + 1);
      g.save();
      g.translate((ax + bx) / 2 + moved, (ay + by) / 2 - moved);
      g.rotate(Math.atan2(by - ay, bx - ax));
      g.strokeStyle = colour;
      g.lineWidth = thick;
      g.beginPath();
      g.ellipse(0, 0, LINK * 0.62, i % 2 ? 0.013 : 0.002, 0, 0, TAU); // every second link is seen from its edge
      g.stroke();
      g.restore();
    }
}
// a round reflector of red or yellow glass
export function reflector(g, x, y, size, colour) {
  for (const [far, c] of [
    [1.3, '#1a1714'],
    [1, colour],
    [0.45, 'rgba(255,240,220,.55)'],
  ]) {
    g.beginPath();
    g.arc(x, y, size * far, 0, TAU);
    g.fillStyle = c;
    g.fill();
  }
}
// a gap between two sheets of metal, for example round a door: dark, and lighter where the light catches its edge
export function gap(g, points, closed = true, width = 0.008) {
  for (const [colour, down] of [
    ['rgba(255,250,235,.4)', 0.8],
    ['rgba(6,4,3,.9)', 0],
  ]) {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y - width * down) : g.moveTo(x, y - width * down)));
    if (closed) g.closePath();
    g.lineJoin = 'round';
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.stroke();
  }
}
export const seam = (g, x0, y0, x1, y1, width) =>
  gap(
    g,
    [
      [x0, y0],
      [x1, y1],
    ],
    false,
    width,
  );
// a bumper with stripes of a second colour. lean: how far their upper ends are shifted
export function stripes(g, x0, y0, x1, y1, ground, colour, lean) {
  const EACH = 0.2;
  rect(g, x0, y0, x1, y1, ground);
  g.fillStyle = colour;
  for (let x = x0 - lean; x < x1; x += EACH) {
    g.beginPath();
    for (const [dx, y] of [
      [0, y0],
      [EACH / 2, y0],
      [EACH / 2 + lean, y1],
      [lean, y1],
    ])
      g.lineTo(x + dx, y);
    g.fill();
  }
}
// a rib pressed into sheet metal, from x0 to x1 at the height y: light above, dark below
export function rib(g, x0, x1, y, high = 0.03) {
  rect(
    g,
    x0,
    y - high,
    x1,
    y + high,
    fade(
      g,
      y - high,
      y + high,
      'rgba(0,0,0,0)',
      'rgba(0,0,0,.30)',
      'rgba(255,250,235,.32)',
      'rgba(255,250,235,0)',
    ),
  );
}

/*
  The glass of a window: darkness behind it, the sky at its top, and a streak of light across it.
    outline  its corners: see corners()
    inside   paints what one sees behind the glass
    chrome   a frame of chrome instead of black rubber
*/
export function pane(g, outline, { inside, round = 0.05, chrome = false } = {}) {
  const xs = outline.map(c => c[0]),
    ys = outline.map(c => c[1]),
    [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  g.save();
  softly(g, outline, round);
  g.fillStyle = fade(g, low, high, '#1b2325', '#2f3e44', '#84999f');
  g.fill();
  g.clip();
  inside?.();
  g.beginPath();
  for (const [k, y] of [
    [0.12, low],
    [0.42, low],
    [0.72, high],
    [0.42, high],
  ])
    g.lineTo(lerp(left, right, k), y);
  g.fillStyle = 'rgba(200,222,228,.15)';
  g.fill();
  g.restore();
  softly(g, outline, round);
  for (const [colour, wide] of chrome
    ? [
        ['#c9c6be', 0.022],
        ['#0b0a09', 0.01],
      ]
    : [['#0c0b0a', 0.03]]) {
    g.strokeStyle = colour;
    g.lineWidth = wide;
    g.stroke();
  }
}
// Somebody behind a window, dim like everything in there. (x, y): the middle of the head.
// face: 1 it looks at us, 0.5 we see it from the side, 0 from behind
export function somebody(g, x, y, shirt, face, size = 1) {
  const oval = (up, a, b, colour) => {
    g.beginPath();
    g.ellipse(x, y + up * size, a * size, b * size, 0, 0, TAU);
    g.fillStyle = colour;
    g.fill();
  };
  boxed(g, x - 0.17 * size, y - 0.6 * size, x + 0.17 * size, y - 0.12 * size, 0.1 * size);
  g.fillStyle = shirt;
  g.fill();
  oval(0, 0.078, 0.105, '#4a2e1f');
  oval(0.055 * face, 0.084, 0.108 - 0.05 * face, '#0d0a09');
}
// n dots in a ring
function ring(g, n, far, size, fill) {
  g.fillStyle = fill;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    g.beginPath();
    g.arc(Math.cos(a) * far, Math.sin(a) * far, size, 0, TAU);
    g.fill();
  }
}
// the rim of a wheel with the radius r: holes, nuts, a hub, dust. cap: a cap of chrome covers the nuts
export function paintRim(g, r, colour, cap) {
  const chance = dice(5);
  rect(g, -r, -r, r, r, colour);
  ring(g, 8, r * 0.37, r * 0.068, '#0c0a09');
  if (cap) ring(g, 1, 0, r * 0.24, cap);
  else {
    ring(g, 10, r * 0.224, r * 0.026, '#3a332c');
    ring(g, 1, 0, r * 0.14, '#4a4139');
  }
  for (let i = 0; i < 70; i++) {
    const a = chance(0, TAU),
      far = chance(0, r * 0.64);
    g.fillStyle = `rgba(${DUST},${chance(0.1, 0.4)})`;
    g.beginPath();
    g.arc(Math.cos(a) * far, Math.sin(a) * far, chance(0.02, 0.1) * r, 0, TAU);
    g.fill();
  }
}
