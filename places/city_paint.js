/*
  city_paint.js: everything in the old city that is painted instead of built.

    photographs   the pictures of brick, stone, wood and tin that lie under the paint
    walls         plaster that has gone patchy: an older coat and bricks show through, water has run down from the ledges
    woodwork      shutters, doors, railings, friezes. They are painted in shades of grey, and get their colour from the
                  model, so that the same shutter can be green on one house and blue on the next
    signs         boards with invented names, in Gujarati or Hindi and in English
    goods         what lies on the shelves inside the shops
    cloth         awnings and saris

  Every painter is a function (g, w, h): g is the pen, and the picture is w by h dots large.
*/
import { photo, photosReady } from '../kit.js';
import { smallPicture } from '../phone.js';
import { TAU, clamp } from '../sums.js';
import { dice } from '../parts.js';

// ------------------------------------------------------------------ photographs
const PHOTOS = {
  plaster: 'plaster_white',
  concrete: 'concrete',
  brick: 'brick',
  stone: 'sandstone_blocks',
  tiles: 'roof_tiles',
  tin: 'metal_corrugated_rusty',
  wood: 'wood_planks',
};
export async function photographs(phone) {
  const all = {};
  for (const [name, file] of Object.entries(PHOTOS)) {
    if (phone) all[name] = await smallPicture(file + '_color.webp').catch(() => null);
    else all[name] = photo(file + '_color.webp');
  }
  if (!phone) {
    await photosReady();
    for (const name in all) all[name] = all[name].image;
  }
  return all;
}

// ------------------------------------------------------------------ small helps
const box = (g, colour, x, y, w, h) => {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
};
// from one colour to the next, downwards. stops: [[0, colour], ..., [1, colour]]
function fade(g, x, y, w, h, stops) {
  const s = g.createLinearGradient(0, y, 0, y + h);
  for (const [at, colour] of stops) s.addColorStop(at, colour);
  box(g, s, x, y, w, h);
}
// everything that work() paints is mixed with what is there already
function mixed(g, how, strong, work) {
  g.save();
  g.globalCompositeOperation = how;
  g.globalAlpha = strong;
  work();
  g.restore();
}
// lay a photograph over the whole picture. tile: how many dots wide one copy of it is
function cover(g, picture, tile, w, h, dx = 0, dy = 0) {
  if (!picture) return box(g, '#888', 0, 0, w, h);
  for (let y = -dy * tile; y < h; y += tile)
    for (let x = -dx * tile; x < w; x += tile) g.drawImage(picture, x, y, tile + 0.5, tile + 0.5);
}
const dots = (g, r, n, w, h, colour, big) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colour(r);
    g.beginPath();
    g.arc(r(0, w), r(0, h), r(0.3, 1) * big, 0, TAU);
    g.fill();
  }
};

// ------------------------------------------------------------------ walls
// the outline of a spot where the paint has come off, about r wide around (x, y), as ragged as paint that peels
function flake(g, r, x, y, size, squash) {
  const waves = Array.from({ length: 9 }, (_, i) => [
      i + 2,
      (0.42 / (i + 2) ** 0.75) * r(0.4, 1.2),
      r(0, TAU),
    ]),
    n = 70;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      q =
        size *
        Math.max(
          0.15,
          0.8 + waves.reduce((s, [k, much, at]) => s + much * Math.sin(k * a + at), 0) + r(-0.05, 0.05),
        );
    g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * squash);
  }
  g.closePath();
}
// the paint is gone, and grey plaster shows; if deep, there is no plaster either, and the bricks show
function peeled(g, photos, r, x, y, size, k, deep) {
  const { width: w, height: h } = g.canvas,
    squash = r(0.55, 1.1);
  g.save();
  flake(g, r, x, y, size, squash);
  g.clip();
  box(g, r() < 0.5 ? '#c3b8a4' : '#a89f90', x - 2 * size, y - 2 * size, 4 * size, 4 * size);
  mixed(g, 'overlay', 0.9, () =>
    g.drawImage(photos.concrete, x - 1.2 * size, y - 1.2 * size, 2.4 * size, 2.4 * size),
  );
  // the paint above throws a small shadow
  g.strokeStyle = 'rgba(40,28,18,.6)';
  g.lineWidth = 0.035 * k;
  g.stroke();
  if (deep) {
    flake(g, r, x + r(-0.1, 0.1) * size, y + r(-0.1, 0.1) * size, size * r(0.6, 0.85), squash);
    g.clip();
    const tile = 2 * k,
      from = [Math.floor((x - 1.6 * size) / tile) * tile, Math.floor((y - 1.6 * size) / tile) * tile];
    for (let q = from[1]; q < y + 1.6 * size; q += tile)
      for (let p = from[0]; p < x + 1.6 * size; p += tile)
        g.drawImage(photos.brick, p, q, tile + 0.5, tile + 0.5);
    mixed(g, 'multiply', 1, () => box(g, '#b98f78', 0, 0, w, h));
    g.strokeStyle = 'rgba(30,20,12,.75)';
    g.lineWidth = 0.05 * k;
    g.stroke();
  }
  g.restore();
}
// water that has run down from a ledge: many dark streaks that fade away. All in dots
function streaks(g, r, x, y, wide, long, k, strong = 0.4) {
  const n = Math.round((wide / k) * 22);
  for (let i = 0; i < n; i++) {
    const l = long * r(0.25, 1),
      t = k * r(0.008, 0.06),
      much = strong * r(0.2, 1),
      s = g.createLinearGradient(0, y, 0, y + l),
      tone = r() < 0.75 ? '38,34,28' : '92,70,44';
    s.addColorStop(0, `rgba(${tone},${much})`);
    s.addColorStop(0.35, `rgba(${tone},${much * 0.7})`);
    s.addColorStop(1, `rgba(${tone},0)`);
    box(g, s, x + r(0, wide), y, t, l);
  }
}
/*
  A plastered wall, wide metres wide.
    paint    the colour of the house          foot    another colour for the lowest metre
    worn     how much has come off, 0 to 1    ledges  [[x, y, wide], ...] in metres from the lower left corner:
    mud      splashed up from the street              windows and balconies from which water runs down
*/
export function plaster(
  photos,
  { wide, paint, foot, worn = 0.4, ledges = [], seed = 1, top = 0.45, mud = true },
) {
  return (g, w, h) => {
    const k = w / wide,
      r = dice(seed);
    box(g, paint, 0, 0, w, h);
    if (foot) box(g, foot, 0, h - 1.05 * k, w, 1.05 * k);
    mixed(g, 'overlay', 0.8, () => cover(g, photos.concrete, 2.6 * k, w, h, r(), r()));
    mixed(g, 'multiply', 0.3, () => cover(g, photos.plaster, 3.4 * k, w, h, r(), r()));
    // bleached and dark clouds
    for (let i = 0; i < 26; i++) {
      const x = r(0, w),
        y = r(0, h),
        s = r(0.4, 1.7) * k,
        c = g.createRadialGradient(x, y, 0, x, y, s),
        tone = r() < 0.55 ? '255,246,224' : '70,52,36';
      c.addColorStop(0, `rgba(${tone},${r(0.05, 0.17)})`);
      c.addColorStop(1, `rgba(${tone},0)`);
      box(g, c, x - s, y - s, 2 * s, 2 * s);
    }
    const spots = Math.round(worn * 10);
    for (let i = 0; i < spots; i++)
      peeled(g, photos, r, r(0, w), h * (1 - r() ** 1.5), k * r(0.12, 0.3 + 0.75 * worn), k, r() < 0.6);
    dots(g, r, Math.round(40 * worn), w, h, q => `rgba(214,204,186,${q(0.3, 0.8)})`, 0.05 * k);
    // the rain comes down from the edge of the roof and from every ledge
    if (top) streaks(g, r, 0, 0, w, 1.9 * k, k, top);
    for (const [x, y, wide_] of ledges) streaks(g, r, x * k, h - y * k, wide_ * k, r(0.7, 1.5) * k, k, 0.5);
    // mud splashed up from the street
    if (mud)
      fade(g, 0, h - 1.1 * k, w, 1.1 * k, [
        [0, 'rgba(84,62,40,0)'],
        [0.6, 'rgba(84,62,40,.22)'],
        [1, 'rgba(66,48,32,.62)'],
      ]);
  };
}
// a wall of bare brick or stone. tile: metres
export function masonry(photos, which, { wide, tile, colour = '#ffffff', seed = 1, ledges = [], top = 0.4 }) {
  return (g, w, h) => {
    const k = w / wide,
      r = dice(seed);
    cover(g, photos[which], tile * k, w, h, r(), r());
    mixed(g, 'multiply', 1, () => box(g, colour, 0, 0, w, h));
    for (let i = 0; i < 14; i++) {
      const s = r(0.3, 1.2) * k,
        x = r(0, w),
        y = r(0, h),
        c = g.createRadialGradient(x, y, 0, x, y, s);
      c.addColorStop(0, `rgba(${r() < 0.5 ? '255,236,206' : '48,36,28'},${r(0.08, 0.24)})`);
      c.addColorStop(1, 'rgba(0,0,0,0)');
      box(g, c, x - s, y - s, 2 * s, 2 * s);
    }
    if (top) streaks(g, r, 0, 0, w, 1.6 * k, k, top);
    for (const [x, y, wide_] of ledges) streaks(g, r, x * k, h - y * k, wide_ * k, 1.1 * k, k, 0.45);
    fade(g, 0, h - 0.9 * k, w, 0.9 * k, [
      [0, 'rgba(84,62,40,0)'],
      [1, 'rgba(66,48,32,.5)'],
    ]);
  };
}

// ------------------------------------------------------------------ woodwork, in shades of grey
const grey = v => {
  const n = Math.round(clamp(v, 0, 1) * 255);
  return `rgb(${n},${n},${n})`;
};
// a field that lies deeper than its frame: dark at the upper and left edge, light at the lower and right one
function sunk(g, x, y, w, h, tone, deep = 4) {
  box(g, grey(tone), x, y, w, h);
  for (let i = 0; i < deep; i++) {
    const q = 0.5 * (1 - i / deep);
    box(g, `rgba(0,0,0,${q})`, x, y + i, w, 1);
    box(g, `rgba(0,0,0,${q * 0.7})`, x + i, y, 1, h);
    box(g, `rgba(255,255,255,${q * 0.6})`, x, y + h - 1 - i, w, 1);
  }
}
const grain = (g, w, h, seed = 1) => {
  const r = dice(seed);
  for (let i = 0; i < w * 0.7; i++)
    box(
      g,
      `rgba(${r() < 0.6 ? '0,0,0' : '255,255,255'},${r(0.03, 0.13)})`,
      r(0, w),
      r(-0.3, 0.8) * h,
      r(0.6, 1.6),
      r(0.2, 1) * h,
    );
};
// paint that has come off at the lower end, and hands that have been there
function handled(g, w, h, seed) {
  const r = dice(seed);
  dots(g, r, 26, w, h, q => `rgba(${q() < 0.5 ? '30,24,18' : '235,225,205'},${q(0.1, 0.4)})`, w * 0.045);
  fade(g, 0, h * 0.7, w, h * 0.3, [
    [0, 'rgba(40,30,20,0)'],
    [1, 'rgba(40,30,20,.45)'],
  ]);
}
// one leaf of a shutter or a door. rows from the top down: [share of the height, 'slats' or 'panel' or 'flower']
const leaf = (rows, seed) => (g, w, h) => {
  box(g, grey(0.86), 0, 0, w, h);
  grain(g, w, h, seed);
  const frame = w * 0.13,
    all = rows.reduce((s, row) => s + row[0], 0),
    inside = h - frame * (rows.length + 1);
  let y = frame;
  for (const [share, what] of rows) {
    const tall = (inside * share) / all;
    sunk(g, frame, y, w - 2 * frame, tall, what === 'slats' ? 0.35 : 0.74);
    if (what === 'slats') {
      const n = Math.round(tall / 7.5),
        d = tall / n;
      for (let i = 0; i < n; i++)
        fade(g, frame + 2, y + i * d, w - 2 * frame - 4, d, [
          [0, grey(0.42)],
          [0.55, grey(0.95)],
          [0.75, grey(0.82)],
          [1, grey(0.12)],
        ]);
    } else {
      const e = frame * 0.75;
      box(g, 'rgba(255,255,255,.22)', frame + e, y + e, w - 2 * (frame + e), tall - 2 * e);
      box(g, 'rgba(0,0,0,.3)', frame + e, y + tall - e, w - 2 * (frame + e), 2);
      if (what === 'flower') flower(g, w / 2, y + tall / 2, Math.min(w * 0.28, tall * 0.4));
    }
    y += tall + frame;
  }
  handled(g, w, h, seed + 5);
  g.strokeStyle = 'rgba(0,0,0,.65)';
  g.lineWidth = 3;
  g.strokeRect(0, 0, w, h);
};
function flower(g, x, y, r, petals = 8) {
  for (let i = 0; i < petals; i++) {
    g.save();
    g.translate(x, y);
    g.rotate((i / petals) * TAU);
    for (const [dy, tone, k] of [
      [1.6, 0.22, 1],
      [0, 0.92, 0.9],
      [0.5, 0.7, 0.45],
    ]) {
      g.fillStyle = grey(tone);
      g.beginPath();
      g.ellipse(0, -r * 0.6 + dy, r * 0.24 * k, r * 0.42 * k, 0, 0, TAU);
      g.fill();
    }
    g.restore();
  }
  g.fillStyle = grey(0.95);
  g.beginPath();
  g.arc(x, y, r * 0.2, 0, TAU);
  g.fill();
}
// a carved beam: beads on top, hanging petals below
function frieze(g, w, h) {
  box(g, grey(0.62), 0, 0, w, h);
  fade(g, 0, 0, w, h * 0.12, [
    [0, grey(1)],
    [1, grey(0.7)],
  ]);
  const n = 10;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * w) / n;
    for (const [dy, tone, k] of [
      [3, 0.16, 1],
      [0, 0.92, 0.94],
      [2, 0.5, 0.55],
      [2, 0.95, 0.3],
    ]) {
      g.fillStyle = grey(tone);
      g.beginPath();
      g.ellipse(x, h * 0.55 + dy, (w / n) * 0.46 * k, h * 0.3 * k, 0, 0, TAU);
      g.fill();
    }
    for (const q of [-0.25, 0.25]) {
      g.fillStyle = grey(0.95);
      g.beginPath();
      g.arc(x + (q * w) / n, h * 0.18, h * 0.055, 0, TAU);
      g.fill();
    }
  }
  fade(g, 0, h * 0.88, w, h * 0.12, [
    [0, grey(0.95)],
    [0.5, grey(0.8)],
    [1, grey(0.25)],
  ]);
}
function carved(g, w, h) {
  box(g, grey(0.78), 0, 0, w, h);
  grain(g, w, h, 3);
  sunk(g, w * 0.08, h * 0.08, w * 0.84, h * 0.84, 0.52, 5);
  flower(g, w / 2, h / 2, w * 0.36, 10);
}
// a round shaft with a pattern, for columns and posts. Its left and right edges fit together
function shaft(g, w, h) {
  box(g, grey(0.84), 0, 0, w, h);
  grain(g, w, h, 8);
  for (const [y, t] of [
    [0.02, 0.03],
    [0.12, 0.015],
    [0.3, 0.012],
    [0.7, 0.012],
    [0.86, 0.015],
    [0.95, 0.03],
  ]) {
    box(g, 'rgba(0,0,0,.55)', 0, (y + t) * h, w, 3);
    box(g, 'rgba(255,255,255,.4)', 0, y * h, w, t * h);
  }
  for (let i = 0; i < 8; i++)
    fade(g, ((i + 0.4) * w) / 8, h * 0.33, w / 40, h * 0.35, [
      [0, 'rgba(0,0,0,.5)'],
      [1, 'rgba(0,0,0,.3)'],
    ]);
}
// railings, as they look from afar: bars with the dark behind them
const railing = iron => (g, w, h) => {
  box(g, grey(0.13), 0, 0, w, h);
  const n = iron ? 12 : 9;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * w) / n,
      t = iron ? w / n / 9 : w / n / 3.6;
    box(g, grey(0.55), x - t, 0, 2 * t, h);
    box(g, grey(0.95), x - t, 0, t * 0.9, h);
    if (iron) {
      g.strokeStyle = grey(0.85);
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(x + w / n / 2, h * (i % 2 ? 0.34 : 0.62), (w / n) * 0.36, 0, TAU);
      g.stroke();
    } else box(g, grey(0.9), x - t * 1.5, h * 0.42, t * 3, h * 0.12);
  }
  for (const y of [0, 0.88]) {
    box(g, grey(0.95), 0, y * h, w, h * 0.12);
    box(g, 'rgba(0,0,0,.5)', 0, (y + 0.1) * h, w, h * 0.03);
  }
};
// a screen of cut stone: stars with the dark behind them
function lattice(g, w, h) {
  box(g, grey(0.9), 0, 0, w, h);
  const n = 5,
    s = w / n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < h / s; j++) {
      g.fillStyle = grey(0.1);
      g.beginPath();
      for (let q = 0; q < 12; q++) {
        const a = (q / 12) * TAU,
          t = s * (q % 2 ? 0.24 : 0.42);
        g.lineTo((i + 0.5) * s + Math.cos(a) * t, (j + 0.5) * s + Math.sin(a) * t);
      }
      g.fill();
    }
}
function roller(g, w, h) {
  const n = 22,
    d = h / n;
  for (let i = 0; i < n; i++)
    fade(g, 0, i * d, w, d + 0.5, [
      [0, grey(0.3)],
      [0.25, grey(0.86)],
      [0.55, grey(0.98)],
      [0.9, grey(0.7)],
      [1, grey(0.25)],
    ]);
  const r = dice(4);
  streaks(g, r, 0, 0, w, h * 0.8, w / 2.6, 0.3);
  dots(g, r, 30, w, h, q => `rgba(110,60,30,${q(0.05, 0.3)})`, 9);
}
function cooler(g, w, h) {
  box(g, '#ddd9cd', 0, 0, w, h);
  g.fillStyle = '#26262a';
  g.beginPath();
  g.arc(w * 0.37, h / 2, h * 0.4, 0, TAU);
  g.fill();
  g.strokeStyle = '#aaa79c';
  g.lineWidth = 1.8;
  for (let i = 1; i < 8; i++) {
    g.beginPath();
    g.arc(w * 0.37, h / 2, (h * 0.4 * i) / 7, 0, TAU);
    g.stroke();
  }
  for (let i = 0; i < 9; i++) box(g, '#77746b', w * 0.74, h * (0.12 + i * 0.09), w * 0.2, 2.5);
  streaks(g, dice(9), 0, 0, w, h, w / 0.85, 0.35);
  g.strokeStyle = '#8c887c';
  g.lineWidth = 4;
  g.strokeRect(0, 0, w, h);
}
// a dark room behind a window, with half a curtain
const room = hue => (g, w, h) => {
  fade(g, 0, 0, w, h, [
    [0, '#0b0a0a'],
    [1, '#1f1915'],
  ]);
  const r = dice(hue + 3),
    drawn = w * r(0.25, 0.6),
    side = r() < 0.5;
  for (let x = 0; x < drawn; x += 4)
    box(g, `hsl(${hue} 34% ${15 + 12 * Math.sin(x * 0.4)}%)`, side ? x : w - x, 0, 4, h * r(0.93, 0.97));
};
// a window as it looks from afar: shutters half open, dark in between, a ledge below with its shadow
function window_(g, w, h) {
  box(g, grey(0.05), 0, 0, w, h);
  for (const x of [0, w * 0.72]) {
    box(g, grey(0.72), x, 0, w * 0.28, h);
    for (let y = h * 0.05; y < h * 0.95; y += h * 0.05)
      box(g, grey(0.3), x + w * 0.04, y, w * 0.2, h * 0.018);
  }
  box(g, grey(0.02), 0, 0, w, h * 0.07);
}

// ------------------------------------------------------------------ signs
/*
  Not every browser has Gujarati and Hindi letters. It is asked first: a letter that it does not know looks exactly like
  one that nobody knows. Then the sign is in English alone.
*/
const LETTERS =
  '"Noto Sans Gujarati", "Noto Sans Devanagari", "Nirmala UI", Shruti, Mangal, "Gujarati Sangam MN", "Kohinoor Gujarati", "Kohinoor Devanagari", "Devanagari Sangam MN", FreeSerif, sans-serif';
const LATIN = '"Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
const known = new Map();
function canWrite(text) {
  const letter = text[0];
  if (!known.has(letter)) {
    const look = s => {
      const c = document.createElement('canvas');
      c.width = c.height = 24;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.font = `700 20px ${LETTERS}`;
      g.fillText(s, 2, 19);
      return g.getImageData(0, 0, 24, 24).data.join();
    };
    known.set(letter, look(letter) !== look('\u{10FFFE}'));
  }
  return known.get(letter);
}
// what is sold there, its name in Gujarati or Hindi, the same in English, and the colours: board, letters, border
export const SIGNS = [
  ['tea', 'ગુલાબ ચા ઘર', 'GULAB TEA HOUSE', '#a81c18', '#fff0c4', '#f2b61c'],
  ['cloth', 'મોર સાડી સેન્ટર', 'MOR SAREE CENTRE', '#7a1150', '#ffd98a', '#e9a43a'],
  ['pots', 'સૂરજ વાસણ ભંડાર', 'SURAJ VESSELS', '#e2ddd0', '#b0180f', '#1c4f9c'],
  ['tea', 'शीतल लस्सी', 'SHEETAL LASSI', '#1553a0', '#ffffff', '#f6d13a'],
  ['spice', 'કેસર મસાલા', 'KESAR MASALA', '#d2470e', '#fff6d8', '#7c160c'],
  ['sweets', 'અમૃત ફરસાણ', 'AMRUT FARSAN', '#f3c321', '#a3130f', '#0c5a34'],
  ['cloth', 'નવરંગ વસ્ત્ર ભંડાર', 'NAVRANG CLOTH STORE', '#0d6b5c', '#fff4d0', '#f2c230'],
  ['jars', 'સંજીવની દવા', 'SANJEEVANI MEDICAL', '#f4f6f2', '#0c7a3d', '#d11f1b'],
  ['kites', 'પતંગ ઘર', 'PATANG GHAR', '#0f7fa6', '#fff36b', '#f05a1c'],
  ['cycles', 'સુરખાબ સાયકલ', 'SURKHAB CYCLES', '#12306b', '#ff9d8a', '#f5f5f5'],
  ['spice', 'ધરતી અનાજ ભંડાર', 'DHARTI GRAIN STORE', '#22632c', '#fff8dc', '#f0c22a'],
  ['pots', 'पीतल घर', 'PITAL GHAR', '#5b2a10', '#f7c955', '#d79a2b'],
  ['sweets', 'મધુર મીઠાઈ', 'MADHUR SWEETS', '#b81650', '#ffffff', '#ffd23f'],
  ['cloth', 'બાંધણી ઘર', 'BANDHANI GHAR', '#c23a12', '#fff3d6', '#ffcf3d'],
  ['books', 'સરસ્વતી પુસ્તક', 'SARASWATI BOOKS', '#efe3c4', '#1d3f86', '#a01c14'],
  ['cycles', 'ચક્ર ટાયર', 'CHAKRA TYRES', '#1c1c1e', '#ffd21c', '#d8261a'],
  ['tea', 'આનંદ ભોજનાલય', 'ANAND DINING HALL', '#f0b51d', '#8e1410', '#8e1410'],
  ['jars', 'કમલ પાન', 'KAMAL PAAN', '#0a5d3f', '#ffde55', '#e2332a'],
  ['spice', 'चंदन इत्र', 'CHANDAN ATTAR', '#4a1c4f', '#f8dba0', '#c78a2c'],
  ['books', 'मोती स्टेशनरी', 'MOTI STATIONERY', '#c21d1a', '#ffffff', '#f7d417'],
  ['kites', 'આકાશ પતંગ દોરી', 'AKASH KITES & THREAD', '#f05f1a', '#fffbe8', '#0b4b85'],
  ['pots', 'રોશની ઇલેક્ટ્રિક', 'ROSHNI ELECTRIC', '#fbd11a', '#0b3d91', '#d51f18'],
  ['cloth', 'રેશમ ટેલર', 'RESHAM TAILORS', '#274690', '#ffe9b0', '#ffffff'],
  ['sweets', 'જલેબી કોર્નર', 'JALEBI CORNER', '#f6efe0', '#c2380e', '#e58a12'],
];
// write a line as big as it fits: its middle at (x, y), at most w wide and h high
function write(g, text, x, y, w, h, colour, font, shade) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.font = `700 ${h}px ${font}`;
  const px = Math.max(6, h * Math.min(1, w / g.measureText(text).width));
  g.font = `700 ${px}px ${font}`;
  if (shade) {
    g.fillStyle = shade;
    g.fillText(text, x + px * 0.05, y + px * 0.07);
  }
  g.fillStyle = g.strokeStyle = colour;
  g.lineWidth = px * 0.04;
  g.strokeText(text, x, y);
  g.fillText(text, x, y);
}
// a small picture at both ends of the board: what is sold here
const EMBLEMS = {
  tea(g, r) {
    g.moveTo(-r * 0.7, -r * 0.2);
    g.lineTo(r * 0.5, -r * 0.2);
    g.lineTo(r * 0.3, r * 0.7);
    g.lineTo(-r * 0.5, r * 0.7);
    g.fill();
    g.beginPath();
    g.arc(r * 0.5, r * 0.15, r * 0.27, -1.4, 1.5);
    g.stroke();
  },
  kites(g, r) {
    g.moveTo(0, -r);
    g.lineTo(r * 0.8, 0);
    g.lineTo(0, r * 0.9);
    g.lineTo(-r * 0.8, 0);
    g.fill();
  },
  cycles(g, r) {
    g.arc(0, 0, r * 0.8, 0, TAU);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      g.moveTo(-Math.cos(a) * r * 0.8, -Math.sin(a) * r * 0.8);
      g.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
    }
    g.stroke();
  },
  pots(g, r) {
    g.ellipse(0, r * 0.2, r * 0.75, r * 0.65, 0, 0, TAU);
    g.fill();
    g.fillRect(-r * 0.4, -r * 0.85, r * 0.8, r * 0.55);
    g.fillRect(-r * 0.55, -r * 0.95, r * 1.1, r * 0.18);
  },
  flower(g, r) {
    for (let i = 0; i < 8; i++) {
      g.ellipse(
        Math.cos((i / 8) * TAU) * r * 0.55,
        Math.sin((i / 8) * TAU) * r * 0.55,
        r * 0.4,
        r * 0.2,
        (i / 8) * TAU,
        0,
        TAU,
      );
      g.closePath();
    }
    g.fill();
  },
};
function emblem(g, kind, x, y, r, colour) {
  g.save();
  g.translate(x, y);
  g.fillStyle = g.strokeStyle = colour;
  g.lineWidth = r * 0.13;
  g.beginPath();
  (EMBLEMS[kind] || EMBLEMS.flower)(g, r);
  g.restore();
}
// a long board over the shop
const board =
  ([kind, name, english, back, front, edge], seed) =>
  (g, w, h) => {
    box(g, back, 0, 0, w, h);
    g.strokeStyle = edge;
    g.lineWidth = h * 0.05;
    g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
    const wide = w - h * 1.75;
    for (const x of [h * 0.52, w - h * 0.52]) emblem(g, kind, x, h / 2, h * 0.3, edge);
    if (canWrite(name)) {
      write(g, name, w / 2, h * 0.41, wide, h * 0.54, front, LETTERS, 'rgba(0,0,0,.35)');
      write(g, english, w / 2, h * 0.81, wide, h * 0.19, edge, LATIN);
    } else write(g, english, w / 2, h * 0.52, wide, h * 0.5, front, LATIN, 'rgba(0,0,0,.35)');
    weathered(g, w, h, seed);
  };
// a small one that stands out from the wall, so that people in the street can read it
const flag =
  ([kind, name, english, back, front, edge], seed) =>
  (g, w, h) => {
    box(g, back, 0, 0, w, h);
    g.strokeStyle = edge;
    g.lineWidth = w * 0.06;
    g.strokeRect(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1);
    emblem(g, kind, w / 2, h * 0.3, w * 0.28, edge);
    const native = canWrite(name);
    if (native) write(g, name.split(' ')[0], w / 2, h * 0.63, w * 0.8, h * 0.24, front, LETTERS);
    write(g, english.split(' ')[0], w / 2, h * (native ? 0.86 : 0.7), w * 0.78, h * 0.14, front, LATIN);
    weathered(g, w, h, seed);
  };
function weathered(g, w, h, seed) {
  const r = dice(seed + 40);
  fade(g, 0, 0, w, h, [
    [0, 'rgba(255,255,255,.18)'],
    [0.4, 'rgba(255,255,255,0)'],
    [1, 'rgba(30,18,8,.28)'],
  ]);
  streaks(g, r, 0, 0, w, h, w / 3.5, 0.22);
  dots(g, r, 24, w, h, q => `rgba(90,58,34,${q(0.08, 0.35)})`, h * 0.05);
}

// ------------------------------------------------------------------ shelves full of goods
// the colours of cloth, tins and books. Mostly warm ones, so that no shop screams
const HUES = [2, 14, 24, 36, 44, 340, 352, 205, 165, 90];
const bright = r => `hsl(${HUES[Math.floor(r() * HUES.length)] + r(-6, 6)} ${r(35, 70)}% ${r(28, 58)}%)`;
/*
  rows of shelves from the top down. put(g, x, y, r, tall) paints one thing that stands at x on the shelf y and says how
  wide it was
*/
const shelves =
  (seed, rows, put, back = '#3b2c20') =>
  (g, w, h) => {
    const r = dice(seed),
      tall = h / rows;
    box(g, back, 0, 0, w, h);
    for (let k = 0; k < rows; k++) {
      const y = (k + 1) * tall - 5;
      for (let x = 3; x < w;) x += put(g, x, y, r, tall - 10) + r(1, 4);
      box(g, '#7b5c3b', 0, y, w, 5);
      fade(g, 0, k * tall, w, tall * 0.5, [
        [0, 'rgba(0,0,0,.6)'],
        [1, 'rgba(0,0,0,0)'],
      ]);
    }
  };
const GOODS = {
  cloth: shelves(1, 5, (g, x, y, r, tall) => {
    const w = r(26, 40);
    for (let q = y; q > y - tall * r(0.7, 1); q -= 5) {
      box(g, bright(r), x + r(0, 1.5), q - 4.6, w - r(0, 2), 4.6);
      box(g, 'rgba(255,240,215,.22)', x, q - 4.6, w, 1);
    }
    return w;
  }),
  pots: shelves(2, 4, (g, x, y, r, tall) => {
    const w = r(20, 48),
      h = Math.min(tall, w * r(0.7, 1.2)),
      brass = r() < 0.55,
      s = g.createLinearGradient(x, 0, x + w, 0);
    for (const [t, l] of [
      [0, 20],
      [0.25, 80],
      [0.45, 48],
      [0.8, 26],
      [1, 52],
    ])
      s.addColorStop(t, brass ? `hsl(40 66% ${l}%)` : `hsl(210 8% ${l + 6}%)`);
    g.fillStyle = s;
    g.beginPath();
    g.ellipse(x + w / 2, y - h * 0.4, w / 2, h * 0.4, 0, 0, TAU);
    g.fill();
    g.fillRect(x + w * 0.2, y - h, w * 0.6, h * 0.3);
    return w;
  }),
  jars: shelves(
    3,
    6,
    (g, x, y, r, tall) => {
      const w = r(11, 24),
        h = tall * r(0.55, 0.95);
      box(g, bright(r), x, y - h, w, h);
      box(g, 'rgba(255,255,255,.75)', x + 1, y - h * 0.7, w - 2, h * 0.32);
      return w;
    },
    '#4a4036',
  ),
  sweets: shelves(
    4,
    5,
    (g, x, y, r) => {
      const w = r(48, 62),
        c = ['#e08f2c', '#ecd29a', '#bf6a22', '#eadfc4', '#d09a3a', '#a98a4a'][Math.floor(r() * 6)];
      box(g, '#b9b6ae', x, y - 4, w, 4);
      for (let j = 0; j < 4; j++)
        for (let i = j * 0.5; i < 6 - j * 0.5; i++) {
          g.fillStyle = c;
          g.beginPath();
          g.arc(x + 5 + (i * (w - 8)) / 6, y - 8 - j * 7, 4.6, 0, TAU);
          g.fill();
        }
      return w;
    },
    '#6d5138',
  ),
  books: shelves(5, 5, (g, x, y, r, tall) => {
    const w = r(5, 12),
      h = tall * r(0.65, 0.95);
    box(g, bright(r), x, y - h, w, h);
    box(g, 'rgba(255,240,190,.7)', x + 1, y - h * 0.8, w - 2, 3);
    return w;
  }),
  // glasses with lids, full of powders and seeds
  spice: shelves(8, 5, (g, x, y, r, tall) => {
    const w = r(12, 17),
      h = tall * r(0.7, 0.9),
      full = h * r(0.5, 0.88);
    box(g, 'rgba(190,198,190,.8)', x, y - h, w, h);
    box(g, `hsl(${r(8, 54)} ${r(45, 75)}% ${r(24, 48)}%)`, x + 1, y - full, w - 2, full);
    box(g, 'rgba(255,255,255,.35)', x + 2, y - h, 1.6, h);
    box(g, r() < 0.5 ? '#9c2019' : '#8f8b80', x - 0.5, y - h - 2, w + 1, 4.5);
    return w;
  }),
  // paper kites in rows, each of two colours, with the two sticks that hold it
  kites(g, w, h) {
    const r = dice(6);
    box(g, '#4a392a', 0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const s = r(13, 18);
      g.save();
      g.translate((((i * 3) % 10) + r(0.2, 0.8)) * w * 0.1, (Math.floor(i / 10) + r(0.4, 0.8)) * h * 0.14);
      g.rotate(r(-0.3, 0.3));
      for (const side of [-1, 1]) {
        g.fillStyle = bright(r);
        g.beginPath();
        g.moveTo(0, -s);
        g.lineTo(side * s * 0.85, -s * 0.05);
        g.lineTo(0, s);
        g.fill();
      }
      g.strokeStyle = 'rgba(38,24,12,.7)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(0, -s);
      g.lineTo(0, s);
      g.moveTo(-s * 0.85, -s * 0.05);
      g.quadraticCurveTo(0, -s * 0.8, s * 0.85, -s * 0.05);
      g.stroke();
      g.restore();
    }
    fade(g, 0, 0, w, h, [
      [0, 'rgba(30,20,12,.6)'],
      [1, 'rgba(30,20,12,.15)'],
    ]);
  },
  // tyres on hooks, and here and there a wheel with its spokes
  cycles(g, w, h) {
    const r = dice(7),
      size = h * 0.155,
      circle = (radius, thick, colour) => {
        g.strokeStyle = colour;
        g.lineWidth = thick;
        g.beginPath();
        g.arc(0, 0, radius, 0, TAU);
        g.stroke();
      };
    box(g, '#3a322a', 0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      g.save();
      g.translate(((i % 6) + 0.5) * (w / 6) + r(-3, 3), (Math.floor(i / 6) + 0.5) * (h / 3) + r(-3, 3));
      if (r() < 0.3) {
        for (let k = 0; k < 9; k++) {
          g.rotate(TAU / 18);
          box(g, 'rgba(190,188,180,.6)', -size, -0.5, size * 2, 1);
        }
        circle(size * 0.95, 2.5, '#b9b6ac');
      }
      circle(size * 1.12, 6.5, '#121110');
      circle(size * 1.02, 1.2, 'rgba(255,238,214,.3)');
      circle(size * 1.2, 1, 'rgba(255,238,214,.16)');
      g.restore();
    }
    fade(g, 0, 0, w, h, [
      [0, 'rgba(0,0,0,.5)'],
      [0.6, 'rgba(0,0,0,0)'],
    ]);
  },
};
GOODS.tea = GOODS.sweets;

// ------------------------------------------------------------------ cloth and paper
const striped = (a, b, n) => (g, w, h) => {
  for (let i = 0; i < n; i++) box(g, i % 2 ? a : b, (i * w) / n, 0, w / n + 0.5, h);
  streaks(g, dice(n), 0, 0, w, h, w / 4, 0.18);
};
// a sari hung out to be seen: a pattern, and a broad border at the lower end
const sari = (hue, seed) => (g, w, h) => {
  const r = dice(seed),
    pale = `hsl(${hue + r(20, 50)} 90% 78%)`;
  box(g, `hsl(${hue} 72% 42%)`, 0, 0, w, h);
  for (let x = 0; x < w; x += w / 9)
    fade(g, x, 0, w / 18, h, [
      [0, 'rgba(0,0,0,.34)'],
      [1, 'rgba(0,0,0,.2)'],
    ]);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 14; j++) {
      g.fillStyle = pale;
      g.beginPath();
      g.arc(((i + (j % 2) * 0.5 + 0.25) * w) / 6, ((j + 0.5) * h) / 17, w * 0.022, 0, TAU);
      g.fill();
    }
  box(g, `hsl(${hue + 40} 85% 55%)`, 0, h * 0.84, w, h * 0.16);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = `hsl(${hue - 20} 70% 30%)`;
    g.beginPath();
    g.moveTo((i * w) / 8, h * 0.98);
    g.lineTo(((i + 0.5) * w) / 8, h * 0.86);
    g.lineTo(((i + 1) * w) / 8, h * 0.98);
    g.fill();
  }
};
// the corner where everybody sticks his bills: sheets of paper, one over the other, with a headline and small print
const bills = seed => (g, w, h) => {
  const r = dice(seed);
  box(g, '#8d7f69', 0, 0, w, h);
  for (let i = 0; i < 13; i++) {
    const [a, b] = [r(26, 44), r(34, 52)],
      [name, back, front] = [1, 3, 4].map(k => SIGNS[(i * 5 + seed) % SIGNS.length][k]),
      coloured = r() < 0.4;
    g.save();
    g.translate(r(0.1, 0.9) * w, r(0.1, 0.9) * h);
    g.rotate(r(-0.09, 0.09));
    box(g, 'rgba(30,20,10,.4)', 1.5 - a / 2, 1.5 - b / 2, a, b);
    box(g, coloured ? back : ['#e9e0c8', '#ecd98e', '#e3b9ac', '#c9d8c6'][i % 4], -a / 2, -b / 2, a, b);
    if (canWrite(name))
      write(g, name.split(' ')[0], 0, -b * 0.28, a * 0.84, b * 0.28, coloured ? front : '#7a1c14', LETTERS);
    for (let y = -b * 0.06; y < b * 0.42; y += 3.6)
      box(g, coloured ? front : 'rgba(40,32,30,.7)', -a * 0.4, y, a * r(0.4, 0.8), 1.3);
    g.restore();
  }
  weathered(g, w, h, seed);
};
// the face of the clock tower
function clock(g, w, h) {
  const c = w / 2,
    hand = (turn, long, thick) => {
      g.save();
      g.translate(c, h / 2);
      g.rotate(turn);
      box(g, '#1c1a18', -thick / 2, -long, thick, long * 1.15);
      g.restore();
    };
  box(g, '#8d3b2c', 0, 0, w, h);
  g.fillStyle = '#f3ead2';
  g.strokeStyle = '#2a211b';
  g.lineWidth = w * 0.04;
  g.beginPath();
  g.arc(c, h / 2, w * 0.45, 0, TAU);
  g.fill();
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.save();
    g.translate(c + Math.sin(a) * w * 0.36, h / 2 - Math.cos(a) * w * 0.36);
    g.rotate(a);
    box(g, '#2a211b', -w * 0.016, -w * 0.04, w * 0.032, w * (i % 3 ? 0.06 : 0.1));
    g.restore();
  }
  hand((5.35 / 12) * TAU, w * 0.22, w * 0.045); // twenty past five, late in the afternoon
  hand((21 / 60) * TAU, w * 0.34, w * 0.03);
}
// ropes, woven crosswise over the frame of a bed
function ropes(g, w, h) {
  box(g, '#54442f', 0, 0, w, h);
  g.lineWidth = w * 0.055;
  for (let i = -8; i < 8; i++)
    for (const side of [0, 1]) {
      g.strokeStyle = ['#d8c49c', '#b99f74'][(i + 8 + side) % 2];
      g.beginPath();
      g.moveTo((i * w) / 8, side ? h : 0);
      g.lineTo((i * w) / 8 + w, side ? 0 : h);
      g.stroke();
    }
}
// black, white and brown patches of a cow
function hide(g, w, h) {
  const r = dice(12);
  box(g, '#e6dccb', 0, 0, w, h);
  for (let i = 0; i < 7; i++) {
    flake(g, r, r(0, w), r(0, h), w * r(0.08, 0.2), 0.8);
    g.fillStyle = i % 3 ? '#4d3323' : '#2a1d15';
    g.fill();
  }
}
// a heap of round fruit, in shades of grey
function fruit(g, w, h) {
  const n = 9,
    size = w / n;
  box(g, grey(0.3), 0, 0, w, h);
  for (let y = 0; y <= h / size + 1; y++)
    for (let x = -1; x <= n; x++) {
      const at = [(x + (y % 2 ? 0.5 : 0)) * size, y * size * 0.86],
        ball = g.createRadialGradient(at[0] - size * 0.15, at[1] - size * 0.2, 0, at[0], at[1], size * 0.55);
      ball.addColorStop(0, grey(1));
      ball.addColorStop(0.6, grey(0.8));
      ball.addColorStop(1, grey(0.35));
      g.fillStyle = ball;
      g.beginPath();
      g.arc(...at, size * 0.52, 0, TAU);
      g.fill();
    }
}

// ------------------------------------------------------------------ all of it
// name, width and height in dots, how to paint it. The tall ones come first, so that they fill the sheet well
const pictures = photos => [
  [
    'louvre',
    56,
    160,
    leaf(
      [
        [5, 'slats'],
        [1.4, 'panel'],
      ],
      1,
    ),
  ],
  [
    'louvres',
    56,
    160,
    leaf(
      [
        [1, 'slats'],
        [1, 'slats'],
      ],
      2,
    ),
  ],
  [
    'panels',
    56,
    160,
    leaf(
      [
        [1, 'panel'],
        [2.1, 'panel'],
        [1, 'flower'],
      ],
      3,
    ),
  ],
  [
    'door',
    64,
    224,
    leaf(
      [
        [1, 'flower'],
        [1.6, 'panel'],
        [0.7, 'flower'],
        [1.6, 'panel'],
      ],
      4,
    ),
  ],
  ['shaft', 48, 224, shaft],
  ['roller', 224, 224, roller],
  ...[352, 24, 200, 140, 285].map((hue, i) => ['sari' + i, 72, 208, sari(hue, i + 1)]),
  ['room0', 72, 128, room(12)],
  ['room1', 72, 128, room(200)],
  ['room2', 72, 128, room(40)],
  ['window', 72, 128, window_],
  ['bills', 128, 120, bills(2)],
  ['ropes', 64, 64, ropes],
  ['clock', 128, 128, clock],
  ['carved', 96, 96, carved],
  ['lattice', 96, 96, lattice],
  ['iron', 224, 88, railing(true)],
  ['balusters', 192, 88, railing(false)],
  ['frieze', 192, 48, frieze],
  ['cooler', 96, 64, cooler],
  ['hide', 96, 64, hide],
  ['fruit', 128, 64, fruit],
  ['stripes0', 128, 64, striped('#b3261e', '#efe5cf', 9)],
  ['stripes1', 128, 64, striped('#1f5f8b', '#f0d9a4', 9)],
  ['stripes2', 128, 64, striped('#2e7a4b', '#efe5cf', 9)],
  ['tarp', 128, 64, striped('#2b62b0', '#2f6dc0', 5)],
  ['plain', 32, 32, (g, w, h) => box(g, '#fff', -4, -4, w + 8, h + 8)],
  [
    'wood',
    128,
    128,
    (g, w, h) => {
      box(g, grey(0.9), 0, 0, w, h);
      grain(g, w, h, 5);
      handled(g, w, h, 2);
    },
  ],
  ['side', 384, 256, plaster(photos, { wide: 6, paint: '#cdbb9f', worn: 0.7, seed: 3, top: 0, mud: false })],
  [
    'lime',
    192,
    192,
    plaster(photos, { wide: 3, paint: '#f7f0e2', worn: 0.12, seed: 14, top: 0.25, mud: false }),
  ],
  ['brick', 160, 160, masonry(photos, 'brick', { wide: 2.4, tile: 2, colour: '#d9b49e', seed: 9, top: 0.2 })],
  ['stone', 256, 256, masonry(photos, 'stone', { wide: 3, tile: 3, colour: '#ffffff', seed: 5, top: 0.25 })],
  [
    'tiles',
    192,
    192,
    masonry(photos, 'tiles', { wide: 2.5, tile: 2.5, colour: '#d8c0ae', seed: 4, top: 0.2 }),
  ],
  ['tin', 160, 160, masonry(photos, 'tin', { wide: 2, tile: 2, colour: '#c9b7aa', seed: 6, top: 0.3 })],
  [
    'concrete',
    160,
    160,
    masonry(photos, 'concrete', { wide: 2.4, tile: 2, colour: '#f3e6d2', seed: 7, top: 0.5 }),
  ],
];
export async function paintAll(sheet, photos, rest) {
  // The first letter of every script takes long, because the browser has to look for a font that has it
  for (const sign of SIGNS) {
    canWrite(sign[1]);
    await rest();
  }
  for (const [name, w, h, draw] of pictures(photos)) {
    sheet.add(name, w, h, draw);
    await rest();
  }
  for (const [name, draw] of Object.entries(GOODS)) {
    sheet.add('goods ' + name, 224, 160, draw);
    await rest();
  }
  for (const [i, sign] of SIGNS.entries()) {
    sheet.add('flag' + i, 80, 112, flag(sign, i));
    await rest();
  }
  for (const [i, sign] of SIGNS.entries()) {
    sheet.add('sign' + i, 336, 84, board(sign, i));
    await rest();
  }
}
