/*
  night_pictures.js: things that only shine, painted on black: neon signs, figures made of bulbs, paper lanterns, the
  cabins of the big wheel. Black adds nothing to the picture (see night_lights.js).

  All of them lie on one sheet, so a whole street of them can be drawn in one go. sheet.where says where on it each
  picture is: [left, bottom, right, top], from 0 to 1.
*/
import { canvas } from '../shapes.js';
import { TAU, lerp } from '../sums.js';

const SIZE = 2048; // pixels along one side of a sheet
// Every system has a font for Hindi and Gujarati, but each has another name for it
const FONT =
  'Khand, Rubik, "Hind Vadodara", "Trebuchet MS", "Nirmala UI", "Kohinoor Devanagari", "Gujarati Sangam MN", "Noto Sans Devanagari", "Noto Sans Gujarati", FreeSans, FreeSerif, sans-serif';

// a sheet that is painted piece by piece. put(name, x, y, w, h, draw) paints one picture onto it
class Sheet {
  constructor(size, background) {
    this.where = {};
    this.texture = canvas(size, size, g => {
      this.g = g;
      g.scale(size / SIZE, size / SIZE);
      g.fillStyle = background;
      g.fillRect(0, 0, SIZE, SIZE);
    });
  }
  put(name, x, y, w, h, draw) {
    const g = this.g;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    draw(g, w, h);
    g.restore();
    const e = 1.5; // stay a little inside, or the neighbour shines through
    this.where[name] = [(x + e) / SIZE, 1 - (y + h - e) / SIZE, (x + w - e) / SIZE, 1 - (y + e) / SIZE];
  }
}

// write a text as large as it fits
function write(g, text, x, y, wide, px, { weight = 700, font = FONT, stroke = false } = {}) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  do g.font = `${weight} ${px}px ${font}`;
  while (g.measureText(text).width > wide && (px -= 2) > 8);
  if (stroke) g.strokeText(text, x, y);
  else g.fillText(text, x, y);
  return px;
}

// ------------------------------------------------------------------ neon
// a glass tube full of light: a wide glow, the colour, and a pale hot middle. trace(g) draws the line
function tube(g, colour, width, trace) {
  const line = (style, w, blur) => {
    g.strokeStyle = style;
    g.lineWidth = w;
    g.shadowColor = colour;
    g.shadowBlur = blur;
    trace(g);
  };
  g.save();
  g.lineCap = g.lineJoin = 'round';
  g.globalAlpha = 0.3;
  line(colour, width * 1.6, width * 9);
  g.globalAlpha = 0.55;
  line(colour, width * 1.2, width * 3.5);
  g.globalAlpha = 1;
  line(colour, width, width);
  g.shadowBlur = 0;
  g.globalAlpha = 0.62;
  line('#fff', width * 0.36, 0);
  g.restore();
}
// a line through points: [x, y] is reached straight, four numbers by a bow, six by a curve with two bends
const path =
  (...points) =>
  g => {
    g.beginPath();
    g.moveTo(...points[0]);
    for (const p of points.slice(1)) {
      if (p.length === 2) g.lineTo(...p);
      else if (p.length === 4) g.quadraticCurveTo(...p);
      else g.bezierCurveTo(...p);
    }
    g.stroke();
  };
const words = (text, x, y, wide, px, more) => g => write(g, text, x, y, wide, px, { stroke: true, ...more });

const RED = '#ff2a1c',
  PINK = '#ff2f86',
  ORANGE = '#ff7a14',
  GOLD = '#ffb83c',
  GREEN = '#28f07a',
  AQUA = '#22d8ff',
  BLUE = '#3a66ff',
  WHITE = '#ffe9c8',
  VIOLET = '#a44bff';

function flamingo(g, w) {
  const s = w / 100;
  g.save();
  g.scale(s, s);
  tube(
    g,
    PINK,
    1.9,
    path(
      [44, 84],
      [30, 84, 22, 74, 24, 66],
      [28, 54, 46, 52, 62, 58],
      [74, 63, 84, 74, 88, 88],
      [74, 88, 56, 92, 44, 84],
    ),
  ); // the body
  tube(
    g,
    PINK,
    1.9,
    path([25, 66], [18, 52, 30, 46, 38, 38], [46, 30, 42, 14, 30, 15], [22, 15.5, 18, 21, 20, 26]),
  ); // the neck
  tube(g, WHITE, 1.5, path([20, 26], [14, 27, 12, 32, 13, 38], [17, 35, 20, 33, 24, 29])); // the beak
  tube(g, PINK, 1.6, path([50, 88], [51, 116], [50, 142], [58, 144]));
  tube(g, PINK, 1.6, path([60, 89], [70, 112], [52, 118]));
  tube(g, ORANGE, 1.4, path([46, 66], [58, 64, 70, 70, 78, 80]));
  tube(g, ORANGE, 1.4, path([46, 73], [56, 72, 64, 76, 70, 82]));
  g.restore();
}
function cup(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  tube(g, ORANGE, 2.4, path([0, 0], [4, 30, 8, 34, 20, 34], [32, 34, 36, 30, 40, 0], [0, 0]));
  tube(g, ORANGE, 2.2, path([40, 6], [54, 4, 54, 24, 36, 22]));
  for (const q of [10, 20, 30]) tube(g, WHITE, 1.7, path([q, -6], [q - 7, -13, q + 7, -18, q, -26]));
  g.restore();
}
const NEON = {
  chai: [
    512,
    256,
    g => {
      tube(g, RED, 7, words('चाय', 190, 140, 300, 190));
      cup(g, 350, 120, 2.6);
    },
  ],
  sweets: [
    512,
    256,
    (g, w) => {
      tube(g, PINK, 6, words('મીઠાઈ', w / 2, 112, 460, 170));
      tube(g, GOLD, 5, path([40, 218], [w / 2, 244, w - 40, 218]));
    },
  ],
  flamingo: [
    256,
    512,
    (g, w) => {
      g.save();
      g.translate(14, 6);
      flamingo(g, w - 34);
      g.restore();
      tube(g, AQUA, 5, words('CAFE', w / 2, 446, 210, 96));
    },
  ],
  night: [
    512,
    256,
    (g, w, h) => {
      tube(g, AQUA, 5, words('OPEN', w / 2, 74, 300, 104));
      tube(g, RED, 5, words('ALL NIGHT', w / 2, 180, 420, 92));
      tube(g, GOLD, 4, path([26, 26], [w - 26, 26], [w - 26, h - 24], [26, h - 24], [26, 26]));
    },
  ],
  hotel: [
    128,
    768,
    (g, w) => {
      [...'HOTEL'].forEach((c, i) => tube(g, RED, 6, words(c, w / 2, 66 + i * 86, 90, 88)));
      [...'SITARA'].forEach((c, i) => tube(g, GOLD, 5, words(c, w / 2, 510 + i * 44, 60, 46)));
    },
  ],
  roshni: [
    192,
    1024,
    (g, w) => {
      [...'ROSHNI'].forEach((c, i) =>
        tube(g, i % 2 ? GOLD : RED, 9, words(c, w / 2, 100 + i * 164, 150, 170)),
      );
    },
  ],
  lassi: [
    512,
    256,
    g => {
      tube(g, GREEN, 6, words('LASSI', 180, 136, 290, 130));
      tube(g, WHITE, 5, path([364, 46], [384, 214], [448, 214], [468, 46], [364, 46]));
      tube(g, AQUA, 4, path([374, 84], [416, 104, 460, 80]));
      tube(g, PINK, 4, path([430, 60], [456, 14]));
    },
  ],
  music: [
    512,
    256,
    g => {
      tube(g, VIOLET, 6, words('संगीत', 200, 138, 330, 150));
      tube(g, AQUA, 6, path([410, 196], [410, 60], [474, 44], [474, 178]));
      for (const [x, y] of [
        [394, 198],
        [458, 180],
      ])
        tube(g, AQUA, 6, c => {
          c.beginPath();
          c.ellipse(x, y, 17, 12, -0.3, 0, TAU);
          c.stroke();
        });
    },
  ],
  radio: [
    512,
    256,
    (g, w) => {
      tube(g, BLUE, 6, words('RADIO', w / 2, 150, 420, 130));
      for (const r of [26, 46, 66])
        tube(g, GOLD, 4, c => {
          c.beginPath();
          c.arc(w / 2, 84, r, Math.PI * 1.15, Math.PI * 1.85);
          c.stroke();
        });
    },
  ],
  light: [
    512,
    256,
    (g, w) => {
      tube(g, GOLD, 6, words('રોશની', w / 2, 122, 440, 170));
      tube(g, GREEN, 4, path([60, 226], [w - 60, 226]));
    },
  ],
  paan: [
    256,
    256,
    g => {
      tube(
        g,
        GREEN,
        6,
        path(
          [128, 236],
          [30, 190, 6, 90, 74, 40],
          [104, 22, 124, 40, 128, 58],
          [132, 40, 152, 22, 182, 40],
          [250, 90, 226, 190, 128, 236],
        ),
      );
      tube(g, RED, 6, words('पान', 128, 128, 130, 96));
    },
  ],
  arrow: [
    256,
    256,
    g => {
      tube(g, GOLD, 8, path([30, 40], [150, 44, 200, 100, 190, 190]));
      tube(g, GOLD, 8, path([140, 164], [190, 224], [232, 160]));
    },
  ],
};

// figures made of little lights, as they hang on the lamp posts of a whole city for the festival
function bulbs(g, colour, points, step = 9, size = 2.5) {
  g.save();
  g.shadowColor = colour;
  g.shadowBlur = 9;
  let left = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1],
      [bx, by] = points[i],
      l = Math.hypot(bx - ax, by - ay);
    for (; left < l; left += step) {
      const x = lerp(ax, bx, left / l),
        y = lerp(ay, by, left / l);
      for (const [c, r] of [
        [colour, size],
        ['#fff', size * 0.5],
      ]) {
        g.fillStyle = c;
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
      }
    }
    left -= l;
  }
  g.restore();
}
const round = (n, at) => Array.from({ length: n + 1 }, (_, i) => at((i / n) * TAU, i / n));
const petal = (x, y, a, long, wide) =>
  round(24, t => {
    const u = ((1 - Math.cos(t)) / 2) * long,
      v = Math.sin(t) * wide * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, u / long)));
    return [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v];
  });
const FIGURES = {
  lamp: g => {
    bulbs(
      g,
      GOLD,
      round(30, a => [128 + Math.cos(a) * 96, 150 + Math.sin(a) * (Math.sin(a) > 0 ? 62 : 9)]),
    );
    bulbs(g, ORANGE, petal(128, 138, -Math.PI / 2, 108, 26));
    bulbs(g, WHITE, petal(128, 132, -Math.PI / 2, 62, 11), 8);
    bulbs(g, RED, [
      [88, 226],
      [168, 226],
    ]);
  },
  lotus: g => {
    for (let i = -3; i <= 3; i++)
      bulbs(g, i % 2 ? PINK : WHITE, petal(128, 200, -Math.PI / 2 + i * 0.4, 140 - Math.abs(i) * 12, 24));
    bulbs(g, GREEN, [
      [40, 214],
      [90, 228],
      [128, 232],
      [166, 228],
      [216, 214],
    ]);
  },
  star: g => {
    bulbs(
      g,
      AQUA,
      round(10, (a, t) => {
        const r = Math.round(t * 10) % 2 ? 50 : 114;
        return [128 + Math.sin(a) * r, 132 - Math.cos(a) * r];
      }),
    );
    bulbs(
      g,
      WHITE,
      round(10, (a, t) => {
        const r = Math.round(t * 10) % 2 ? 26 : 60;
        return [128 + Math.sin(a) * r, 132 - Math.cos(a) * r];
      }),
      8,
    );
  },
  mango: g => {
    const drop = k =>
      round(40, t => {
        const r = k * (1 - 0.32 * Math.cos(t));
        return [
          124 + Math.sin(t) * r * 0.78 + ((24 * k) / 90) * Math.pow((1 + Math.cos(t)) / 2, 3),
          140 - Math.cos(t) * r * 1.1 - ((22 * k) / 90) * Math.pow((1 + Math.cos(t)) / 2, 5),
        ];
      });
    bulbs(g, GREEN, drop(88));
    bulbs(g, GOLD, drop(60));
    bulbs(g, RED, drop(32), 8);
  },
};

// a star of folded paper with a bulb inside, as they hang over the street, and a cabin of the big wheel
const lantern = (light, deep) => g => {
  const at = (i, r) => [128 + Math.sin((i / 10) * TAU) * r, 104 - Math.cos((i / 10) * TAU) * r];
  for (let i = 0; i < 10; i++) {
    const s = g.createRadialGradient(128, 104, 4, 128, 104, 96);
    s.addColorStop(0, '#fff6d8');
    s.addColorStop(0.35, i % 2 ? light : deep);
    s.addColorStop(1, deep);
    g.fillStyle = s;
    g.beginPath();
    g.moveTo(128, 104);
    g.lineTo(...at(i, i % 2 ? 44 : 94));
    g.lineTo(...at(i + 1, i % 2 ? 94 : 44));
    g.fill();
  }
  g.strokeStyle = 'rgba(255,240,200,.8)';
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i <= 10; i++) g.lineTo(...at(i, i % 2 ? 44 : 94));
  g.stroke();
  g.lineWidth = 3;
  for (let i = -3; i < 4; i++) {
    g.strokeStyle = i % 2 ? light : deep;
    g.beginPath();
    g.moveTo(128 + i * 4, 170);
    g.lineTo(128 + i * 8, 244 - Math.abs(i) * 5);
    g.stroke();
  }
};
function cabin(g) {
  g.fillStyle = '#ffd890';
  g.fillRect(50, 96, 156, 74);
  g.fillStyle = '#5a2a18';
  for (const x of [84, 128, 172]) {
    g.beginPath();
    g.ellipse(x, 142, 12, 15, 0, 0, TAU);
    g.fill();
    g.fillRect(x - 17, 156, 34, 16);
  }
  g.fillStyle = '#e8402c';
  g.beginPath();
  g.moveTo(30, 98);
  g.quadraticCurveTo(128, 16, 226, 98);
  g.fill();
  g.fillStyle = '#ffb83c';
  g.fillRect(38, 170, 180, 46);
  g.fillStyle = '#c03020';
  for (let i = 0; i < 6; i++) g.fillRect(38 + i * 32, 170, 14, 46);
}
Object.assign(FIGURES, {
  lantern0: lantern('#ff5a3a', '#c8102a'),
  lantern1: lantern('#ffd060', '#e07010'),
  lantern2: lantern('#ff7ac0', '#a01878'),
  lantern3: lantern('#70f0d8', '#0a7a90'),
  cabin,
});

export function paintTubes(sheet) {
  let x = 0,
    y = 0,
    high = 0;
  const steps = [];
  const list = [
    ...Object.entries(NEON),
    ...Object.entries(FIGURES).map(([k, draw]) => [k, [256, 256, draw]]),
  ].sort((a, b) => b[1][1] - a[1][1]);
  for (const [name, [w, h, draw]] of list) {
    if (x + w > SIZE) {
      x = 0;
      y += high;
      high = 0;
    }
    const at = [x, y];
    steps.push(() => sheet.put(name, ...at, w, h, draw));
    x += w;
    high = Math.max(high, h);
  }
  return steps;
}
export { Sheet, write };
