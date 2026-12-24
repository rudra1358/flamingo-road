/*
  night_paint.js: the pictures of the night street that are not made of light alone: walls, rooms behind windows, shops,
  signs, shutters. All of them are painted here once, piece by piece, onto the sheet of night_tools.js.

  A lit room is painted the way a camera sees it from the dark street: the lamp under the ceiling is nearly white, the
  wall below it warm, and the corners of the room are much darker.
*/
import { TAU } from '../sums.js';
import { dice } from '../parts.js';
import { write } from './night_pictures.js';

const box = (g, colour, x, y, w, h) => {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
};
const disc = (g, colour, x, y, r, high = r) => {
  g.fillStyle = colour;
  g.beginPath();
  g.ellipse(x, y, r, high, 0, 0, TAU);
  g.fill();
};
// a round patch of light, or of darkness
function glow(g, colour, x, y, r, how = 'lighter') {
  const s = g.createRadialGradient(x, y, 0, x, y, r);
  s.addColorStop(0, colour);
  s.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.globalCompositeOperation = how;
  g.fillStyle = s;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.restore();
}
const pick = (r, list) => list[Math.floor(r() * list.length)];

// ------------------------------------------------------------------ walls
// plaster: patches, streaks of rain below the ledges, dirt at the foot. Pale, because every house has its own tint
const plaster = seed => (g, w, h) => {
  const r = dice(seed);
  box(g, '#cfc8bd', 0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    const k = r();
    glow(
      g,
      k < 0.5 ? `rgba(70,60,52,${r(0.05, 0.22)})` : `rgba(255,248,232,${r(0.05, 0.2)})`,
      r(0, w),
      r(0, h),
      r(14, 90),
      'source-over',
    );
  }
  for (let i = 0; i < 70; i++) {
    const x = r(0, w),
      y = pick(r, [0, h * 0.25, h * 0.5, h * 0.75]) + r(0, 8),
      long = r(20, h * 0.2),
      s = g.createLinearGradient(0, y, 0, y + long);
    s.addColorStop(0, `rgba(42,36,32,${r(0.1, 0.4)})`);
    s.addColorStop(1, 'rgba(42,36,32,0)');
    g.fillStyle = s;
    g.fillRect(x, y, r(2, 9), long);
  }
  g.strokeStyle = 'rgba(40,34,30,.35)';
  for (let i = 0; i < 9; i++) {
    let [x, y] = [r(0, w), r(0, h)];
    g.lineWidth = r(0.6, 1.6);
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 7; k++) g.lineTo((x += r(-12, 12)), (y += r(4, 18)));
    g.stroke();
  }
};
// plates of a modern front, with dark joints
const plates = seed => (g, w, h) => {
  const r = dice(seed),
    [a, b] = [w / 4, h / 8];
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 4; i++) {
      box(g, `hsl(30 6% ${r(66, 78)}%)`, i * a, j * b, a, b);
      box(g, 'rgba(20,18,18,.75)', i * a, j * b, a, 2.5);
      box(g, 'rgba(20,18,18,.75)', i * a, j * b, 2.5, b);
      box(g, 'rgba(255,255,255,.18)', i * a + 3, j * b + 3, a - 4, 1.5);
    }
  for (let i = 0; i < 30; i++) box(g, `rgba(40,34,30,${r(0.05, 0.2)})`, r(0, w), r(0, h), r(2, 6), r(20, 90));
};

// ------------------------------------------------------------------ rooms
const PAINT = ['#d99a55', '#e0a860', '#c98f5a', '#c9b48a', '#9fb39a', '#d8b27a', '#b9a0a0', '#e3c08a'],
  CLOTH = ['#b8432c', '#c8792a', '#7d3350', '#3f6a78', '#5d7a42', '#e2c795', '#94402e', '#d9a648'];
function person(g, x, foot, tall, colour) {
  const head = tall * 0.07,
    at = (a, b) => [x + a * tall * 0.72, foot - b * tall];
  disc(g, '#2a1710', x, foot - tall + head, head * 0.86, head * 1.15);
  box(g, '#5a3420', x - head * 0.35, foot - tall * 0.88, head * 0.7, tall * 0.08);
  g.fillStyle = colour;
  g.beginPath();
  // hip, waist, elbow, shoulder, and back down on the other side
  g.moveTo(...at(-0.1, 0));
  g.lineTo(...at(-0.1, 0.45));
  g.lineTo(...at(-0.16, 0.6));
  g.quadraticCurveTo(...at(-0.16, 0.82), ...at(-0.04, 0.85));
  g.lineTo(...at(0.04, 0.85));
  g.quadraticCurveTo(...at(0.16, 0.82), ...at(0.17, 0.58));
  g.lineTo(...at(0.1, 0.45));
  g.lineTo(...at(0.11, 0));
  g.fill();
  // the side towards us is dark, for the light comes from behind; folds, and a rim of light
  g.fillStyle = 'rgba(16,8,10,.5)';
  g.fill();
  for (const a of [-0.045, 0.005, 0.045])
    box(g, 'rgba(0,0,0,.3)', x + a * tall, foot - tall * 0.42, tall * 0.016, tall * 0.42);
  box(g, 'rgba(255,214,150,.35)', x - tall * 0.068, foot - tall * 0.44, tall * 0.012, tall * 0.44);
}
function curtains(g, w, h, r) {
  const colour = pick(r, CLOTH),
    wide = r(0.12, 0.42) * w;
  for (const x of [0, w - wide]) {
    box(g, colour, x, 0, wide, h);
    for (let i = 0; i < 7; i++) {
      box(g, 'rgba(0,0,0,.28)', x + (i * wide) / 7, 0, wide / 18, h);
      box(g, 'rgba(255,225,170,.25)', x + ((i + 0.5) * wide) / 7, 0, wide / 16, h);
    }
  }
}
function furniture(g, w, h, r) {
  for (let i = 0; i < 3; i++) {
    const what = r(),
      x = r(0, 0.8) * w;
    if (what < 0.3) {
      box(g, '#4a2c1a', x, h * 0.42, w * 0.3, h * 0.6);
      box(g, '#6b4326', x + 2, h * 0.44, w * 0.3 - 4, h * 0.6);
    } else if (what < 0.55) {
      const c = pick(r, CLOTH);
      box(g, '#3a2414', x, h * 0.22, w * 0.2, h * 0.16);
      box(g, c, x + 3, h * 0.22 + 3, w * 0.2 - 6, h * 0.16 - 6);
    } else if (what < 0.75) {
      box(g, '#523018', x, h * 0.36, w * 0.4, 3);
      for (let k = 0; k < 6; k++)
        box(g, pick(r, CLOTH), x + 2 + k * w * 0.06, h * 0.36 - r(6, 14), w * 0.05, 14);
    } else for (let k = 0; k < 12; k++) disc(g, '#2c4a22', x + r(0, 24), h * r(0.6, 0.85), r(4, 9), r(3, 7));
  }
}
// the window itself: a frame with a post, and bars in front of some
function frame(g, w, h, r, colour = pick(r, ['#2a1c14', '#e6d9c0', '#3b4a44', '#55331c'])) {
  g.strokeStyle = colour;
  g.lineWidth = w * 0.09;
  g.strokeRect(0, 0, w, h);
  g.lineWidth = w * 0.045;
  g.strokeRect(w * 0.5, 0, 0.1, h);
  if (r() < 0.6) box(g, colour, 0, h * 0.27, w, w * 0.04);
  if (r() < 0.35) for (let i = 1; i < 9; i++) box(g, 'rgba(20,14,10,.85)', (i * w) / 9, 0, 2, h);
}
const room = seed => (g, w, h) => {
  const r = dice(seed + 100),
    cool = r() < 0.16;
  box(g, cool ? '#a9c2c4' : pick(r, PAINT), 0, 0, w, h);
  glow(g, 'rgba(40,20,10,.85)', 0, h, w * 0.95, 'source-over');
  glow(g, 'rgba(40,20,10,.75)', w, h, w * 0.8, 'source-over');
  furniture(g, w, h, r);
  if (r() < 0.42) person(g, w * r(0.3, 0.7), h * 1.15, h * r(0.8, 0.95), pick(r, CLOTH));
  const x = w * r(0.3, 0.7);
  glow(g, cool ? 'rgba(210,240,255,.9)' : 'rgba(255,196,110,.9)', x, h * 0.1, w * 0.75);
  if (cool) box(g, '#ffffff', x - w * 0.2, h * 0.09, w * 0.4, 5);
  else disc(g, '#fff6dc', x, h * 0.12, 6);
  if (r() < 0.75) curtains(g, w, h, r);
  frame(g, w, h, r);
};
// nobody at home: the glass mirrors the blue of the night and a little of the lamps
const dark = seed => (g, w, h) => {
  const r = dice(seed + 300),
    s = g.createLinearGradient(0, 0, w * 0.4, h);
  s.addColorStop(0, '#4b5a78');
  s.addColorStop(0.5, '#1c2435');
  s.addColorStop(1, '#3a2c26');
  g.fillStyle = s;
  g.fillRect(0, 0, w, h);
  if (seed % 2) curtains(g, w, h, r);
  box(g, 'rgba(10,12,20,.55)', 0, 0, w, h);
  frame(g, w, h, r, '#3a322c');
};
// a front of glass: offices, some still at work
const office = seed => (g, w, h) => {
  const r = dice(seed + 500),
    [nx, ny] = [6, 6],
    [a, b] = [w / nx, h / ny];
  box(g, '#10141c', 0, 0, w, h);
  for (let j = 0; j < ny; j++) {
    const floor = r();
    for (let i = 0; i < nx; i++) {
      const on = r() < 0.25 + floor * 0.6,
        l = on ? r(55, 88) : r(9, 17),
        warm = floor > 0.45;
      box(
        g,
        on ? `hsl(${warm ? 38 : 195} ${warm ? 62 : 28}% ${l}%)` : `hsl(220 30% ${l}%)`,
        i * a + 2,
        j * b + 3,
        a - 4,
        b - 10,
      );
      if (!on) continue;
      box(g, '#ffffff', i * a + 8, j * b + 8, a - 18, 3);
      box(g, 'rgba(30,20,20,.55)', i * a + 4, j * b + b * 0.62, a - 8, b * 0.24);
      if (r() < 0.4) person(g, i * a + a * r(0.3, 0.7), (j + 0.9) * b, b * 0.7, '#3a3030');
    }
  }
};

// ------------------------------------------------------------------ shops
const LOUD = [2, 14, 28, 44, 330, 350, 200, 165, 90, 280],
  bright = (r, s = 78, l = 55) =>
    `hsl(${LOUD[Math.floor(r() * LOUD.length)] + r(-6, 6)} ${s}% ${l + r(-12, 12)}%)`;
// rows of shelves. put(g, x, foot, r, tall) paints one thing and says how wide it was
const shelves = (g, r, x0, y0, w, h, rows, put, back) => {
  const tall = h / rows;
  box(g, back, x0, y0, w, h);
  for (let k = 0; k < rows; k++) {
    const y = y0 + (k + 1) * tall - 4;
    for (let x = x0 + 3; x < x0 + w - 8;) x += put(g, x, y, r, tall - 8) + r(1, 4);
    box(g, '#fff0c8', x0, y, w, 3);
    box(g, 'rgba(0,0,0,.45)', x0, y + 3, w, 6);
  }
};
const THINGS = {
  cloth: (g, x, y, r, tall) => {
    const w = r(22, 36);
    for (let q = y; q > y - tall * r(0.75, 1); q -= 5) {
      box(g, bright(r), x, q - 4.6, w, 4.6);
      box(g, 'rgba(255,240,215,.35)', x, q - 4.6, w, 1.2);
    }
    return w;
  },
  sweets: (g, x, y, r) => {
    const w = r(40, 56),
      c = pick(r, ['#f0a030', '#ffe6a8', '#d8752a', '#fff2d8', '#e8b040', '#8fbf50', '#ee8a90']);
    for (let j = 0; j < 4; j++)
      for (let i = j * 0.5; i < 6 - j * 0.5; i++) disc(g, c, x + 5 + (i * (w - 8)) / 6, y - 5 - j * 7, 4.4);
    return w;
  },
  lamps: (g, x, y, r, tall) => {
    const c = `hsl(${pick(r, [40, 30, 350, 190, 280, 120])} 95% 70%)`,
      w = r(16, 30);
    glow(g, c, x + w / 2, y - tall * 0.5, w * 1.3);
    disc(g, '#fffbe8', x + w / 2, y - tall * 0.5, w * 0.24, w * 0.34);
    return w + 4;
  },
  boxes: (g, x, y, r, tall) => {
    const [w, h] = [r(12, 28), tall * r(0.5, 0.95)];
    box(g, bright(r), x, y - h, w, h);
    box(g, 'rgba(255,255,255,.7)', x + 2, y - h * 0.7, w - 4, h * 0.25);
    return w;
  },
  brass: (g, x, y, r, tall) => {
    const w = r(18, 40),
      h = Math.min(tall, w * r(0.8, 1.2)),
      s = g.createLinearGradient(x, 0, x + w, 0);
    for (const [t, l] of [
      [0, 28],
      [0.25, 88],
      [0.45, 55],
      [0.8, 34],
      [1, 60],
    ])
      s.addColorStop(t, `hsl(40 78% ${l}%)`);
    g.fillStyle = s;
    g.beginPath();
    g.ellipse(x + w / 2, y - h * 0.4, w / 2, h * 0.4, 0, 0, TAU);
    g.fill();
    g.fillRect(x + w * 0.25, y - h, w * 0.5, h * 0.3);
    return w;
  },
};
// saris on hangers, side by side, each with a golden border
function saris(g, r, x0, y0, w, h) {
  for (let x = x0; x < x0 + w;) {
    const wide = r(18, 30);
    box(g, bright(r, 80, 45), x, y0, wide, h);
    for (let i = 0; i < 3; i++) box(g, 'rgba(0,0,0,.25)', x + (i * wide) / 3, y0, wide / 9, h);
    box(g, '#f5c860', x, y0 + h * 0.82, wide, h * 0.1);
    x += wide + 1;
  }
}
/*
  A shop, seen through its open front: tubes under the ceiling, shelves behind, a counter, the shopkeeper and people
  who buy. what: the goods; back: the colour of the back wall
*/
const shop =
  (seed, what, back, light = 'rgba(255,190,110,.5)') =>
  (g, w, h) => {
    const r = dice(seed + 700);
    box(g, back, 0, 0, w, h);
    if (what === 'saris') saris(g, r, 0, h * 0.14, w, h * 0.62);
    else shelves(g, r, 8, h * 0.13, w - 16, h * 0.64, 4, THINGS[what], 'rgba(60,30,14,.55)');
    for (let i = 0; i < 4; i++) glow(g, light, w * (0.13 + 0.25 * i), h * 0.06, w * 0.2);
    for (const x of [0.1, 0.38, 0.66]) box(g, '#ffffff', w * x, h * 0.05, w * 0.22, 6);
    box(g, 'rgba(30,14,8,.55)', 0, h * 0.8, w, h * 0.2);
    person(g, w * r(0.25, 0.75), h * 0.95, h * 0.58, pick(r, ['#8a6a48', '#6a3a30', '#46606a']));
    // the counter, with a front of glass
    const s = g.createLinearGradient(0, h * 0.72, 0, h);
    s.addColorStop(0, '#fff0cc');
    s.addColorStop(0.14, '#c98a48');
    s.addColorStop(1, '#4a2614');
    g.fillStyle = s;
    g.fillRect(w * 0.06, h * 0.74, w * 0.88, h * 0.26);
    for (let i = 0; i < 26; i++)
      box(g, bright(r, 70, 60), w * 0.08 + i * w * 0.033, h * 0.79, w * 0.026, h * 0.07);
    for (let i = 0; i < 3; i++)
      if (r() < 0.5)
        person(
          g,
          w * (0.16 + 0.32 * i + r(-0.06, 0.06)),
          h * 1.04,
          h * r(0.62, 0.72),
          pick(r, ['#5a1a24', '#6a4018', '#1c2c48', '#23402c', '#4a1c4a']),
        );
  };
const shutter = (g, w, h) => {
  const r = dice(9);
  for (let y = 0; y < h; y += 9) {
    box(g, `hsl(205 9% ${r(40, 46)}%)`, 0, y, w, 9);
    box(g, 'rgba(255,255,255,.18)', 0, y + 1, w, 2);
    box(g, 'rgba(0,0,0,.45)', 0, y + 7, w, 2);
  }
  for (let i = 0; i < 40; i++)
    glow(g, `rgba(70,40,24,${r(0.1, 0.35)})`, r(0, w), h * r(0.6, 1), r(6, 26), 'source-over');
  box(g, '#22201e', w * 0.46, h - 16, w * 0.08, 7);
};

// ------------------------------------------------------------------ signs
// boxes of light with a name on them: name, ground, letters
const SIGNS = [
  ['मिठाई घर', '#c4201c', '#fff3c8'],
  ['SITARA SAREES', '#fbe9c2', '#a3123a'],
  ['રોશની લાઇટ', '#123c8a', '#ffe680'],
  ['NEW MOON RADIO', '#101820', '#7be8ff'],
  ['कपड़ा बाज़ार', '#0d6a50', '#fff6d8'],
  ['PINK BIRD CAFE', '#e8447c', '#ffffff'],
  ['MEHTA & DAUGHTERS', '#f2b120', '#40160c'],
  ['ज्वैलर्स', '#5a1030', '#ffd860'],
  ['MOTI MEDICAL', '#f4fbf6', '#0c8a48'],
  ['ચા નાસ્તો', '#d8541a', '#fff2d0'],
];
const sign =
  ([name, back, front], seed) =>
  (g, w, h) => {
    const r = dice(seed),
      s = g.createLinearGradient(0, 0, 0, h);
    box(g, back, 0, 0, w, h);
    s.addColorStop(0, 'rgba(255,255,255,.35)');
    s.addColorStop(0.5, 'rgba(255,255,255,.05)');
    s.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = front;
    g.lineWidth = 4;
    g.strokeRect(7, 7, w - 14, h - 14);
    g.fillStyle = front;
    write(g, name, w / 2, h * 0.54, w * 0.84, h * 0.6);
    for (let i = 0; i < 14; i++) box(g, 'rgba(30,20,14,.12)', r(0, w), 0, r(2, 8), h);
  };
// the same, upright, to hang out from a wall
const BLADES = [
  ['HOTEL', '#b01018', '#fff2c8'],
  ['BOOKS', '#0e3f78', '#ffe48a'],
  ['CAFE', '#e8447c', '#ffffff'],
  ['SILK', '#5b1a78', '#ffd870'],
  ['TAILOR', '#f0e2c0', '#8a1230'],
  ['CINEMA', '#101418', '#ffb038'],
];
const blade =
  ([name, back, front]) =>
  (g, w, h) => {
    box(g, back, 0, 0, w, h);
    g.strokeStyle = front;
    g.lineWidth = 4;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = front;
    const step = (h - 30) / name.length;
    [...name].forEach((c, i) =>
      write(g, c, w / 2, 15 + step * (i + 0.54), w * 0.74, Math.min(w * 0.78, step * 0.94)),
    );
  };

// a pattern of coloured powder that is laid out before the door for the festival
const rangoli = seed => (g, w, h) => {
  const r = dice(seed + 40),
    c = w / 2;
  box(g, '#37322e', 0, 0, w, h);
  for (let ring = 6; ring > 0; ring--) {
    const colour = bright(r, 85, 58),
      n = 8 + 4 * (ring % 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      disc(
        g,
        colour,
        c + Math.cos(a) * c * 0.15 * ring * 0.92,
        c + Math.sin(a) * c * 0.15 * ring * 0.92,
        c * 0.12,
      );
      disc(
        g,
        '#fff4dc',
        c + Math.cos(a) * c * 0.15 * ring * 0.92,
        c + Math.sin(a) * c * 0.15 * ring * 0.92,
        c * 0.03,
      );
    }
  }
};
const stripes = (a, b) => (g, w, h) => {
  for (let i = 0; i < 10; i++) box(g, i % 2 ? a : b, (i * w) / 10, 0, w / 10 + 0.5, h);
};
function clock(g, w, h) {
  box(g, '#fff3cf', 0, 0, w, h);
  g.strokeStyle = '#2a1a12';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(w / 2, h / 2, w * 0.45, 0, TAU);
  g.stroke();
  g.lineCap = 'round';
  const hand = (turn, long, thick) => {
    g.lineWidth = thick;
    g.beginPath();
    g.moveTo(w / 2, h / 2);
    g.lineTo(w / 2 + Math.sin(turn * TAU) * w * long, h / 2 - Math.cos(turn * TAU) * h * long);
    g.stroke();
  };
  for (let i = 0; i < 12; i++)
    disc(
      g,
      '#2a1a12',
      w / 2 + Math.sin((i / 12) * TAU) * w * 0.38,
      h / 2 - Math.cos((i / 12) * TAU) * h * 0.38,
      4,
    );
  hand(0.74, 0.22, 8);
  hand(0.9, 0.34, 5);
}

export const COUNT = {
  room: 14,
  dark: 4,
  office: 3,
  wall: 3,
  shop: 9,
  sign: SIGNS.length,
  blade: BLADES.length,
  rangoli: 2,
};
// the colour of the light that falls out of each shop
export const SHOPLIGHT = [
  [1, 0.6, 0.25],
  [1, 0.45, 0.35],
  [1, 0.66, 0.34],
  [0.75, 0.9, 1],
  [1, 0.62, 0.3],
  [1, 0.55, 0.2],
  [1, 0.7, 0.4],
  [0.85, 0.95, 1],
  [1, 0.5, 0.4],
];
export async function paintAll(sheet, rest) {
  const many = (name, w, h, make) => Array.from({ length: COUNT[name] }, (_, i) => [name + i, w, h, make(i)]);
  const list = [
    ...many('wall', 256, 512, plaster),
    ['plates', 256, 512, plates(3)],
    ...many('office', 384, 384, office),
    ...['sweets', 'saris', 'cloth', 'boxes', 'brass', 'lamps', 'cloth', 'boxes', 'saris'].map((what, i) => [
      'shop' + i,
      512,
      256,
      shop(
        i,
        what,
        ['#c98a48', '#e0b890', '#b87848', '#c4d2d4', '#a86a34', '#5a3a28', '#d8a868', '#b8ccd0', '#c89070'][
          i
        ],
      ),
    ]),
    ['shutter', 256, 192, shutter],
    ...many('room', 112, 144, room),
    ...many('dark', 112, 144, dark),
    ...many('sign', 512, 96, i => sign(SIGNS[i], i)),
    ...many('blade', 96, 384, i => blade(BLADES[i])),
    ...many('rangoli', 192, 192, rangoli),
    ['clock', 192, 192, clock],
    ['stripes0', 128, 64, stripes('#c02a22', '#f2e6cc')],
    ['stripes1', 128, 64, stripes('#1d6a6a', '#f2d890')],
    ['plain', 8, 8, (g, w, h) => box(g, '#ffffff', 0, 0, w, h)],
  ];
  for (const [name, w, h, draw] of list) {
    sheet.add(name, w, h, draw);
    await rest();
  }
}
