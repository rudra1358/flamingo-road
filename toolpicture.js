/*
  toolpicture.js: the one picture that all tools share, on the road and at the bicycle. Everything on it is painted by
  code: the carpet, the paper of the rocket and of the balloon, the woven cord, the flag, the feather, the gold of the
  coin. Because there is only one picture, any number of tools can be drawn in one go.

  SPOTS says where on the picture each of them lies: x, y, width, height, in parts of it, from the upper left corner.
*/
import { onPhone, shared } from './kit.js';
import { outlineOf } from './letters.js';
import { dice } from './parts.js';
import { canvas } from './shapes.js';
import { TAU, clamp } from './sums.js';

const SPOTS = {
  white: [0.985, 0.985, 0, 0], // for everything that has one plain colour
  carpet: [0.004, 0.004, 0.49, 0.85],
  paper: [0.504, 0.004, 0.49, 0.24],
  gore: [0.504, 0.254, 0.24, 0.43],
  coin: [0.754, 0.254, 0.24, 0.24],
  flag: [0.754, 0.504, 0.24, 0.27],
  cord: [0.504, 0.694, 0.12, 0.28],
  barbs: [0.004, 0.864, 0.49, 0.13],
  shrimp: [0.636, 0.698, 0.11, 0.076],
  enamel: [0.634, 0.784, 0.17, 0.19],
  face: [0.814, 0.784, 0.08, 0.19],
  bamboo: [0.904, 0.784, 0.04, 0.19],
  rope: [0.954, 0.784, 0.04, 0.18],
};

// where the rings of a shrimp are along its body, and how wide their red rims are. shrimp.js bends its shape there
export const SHELL_RIMS = [
  [0.25, 0.035],
  [0.38, 0.045],
  [0.5, 0.045],
  [0.62, 0.045],
  [0.74, 0.04],
  [0.86, 0.035],
];

export const toolPicture = () =>
  shared('tools', () => {
    const size = onPhone() ? 512 : 1024;
    return canvas(size, size, g => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, size, size);
      for (const [name, paint] of Object.entries(PAINTERS)) {
        const [x, y, w, h] = SPOTS[name].map(v => v * size);
        g.save();
        g.translate(x, y);
        g.beginPath();
        g.rect(-size * 0.003, -size * 0.003, w + size * 0.006, h + size * 0.006); // a little over the edge, so that nothing shines through
        g.clip();
        paint(g, w, h);
        g.restore();
      }
    });
  });

// ------------------------------------------------------------------ small patterns
const RED = '#8f1220',
  WINE = '#5d0c1a',
  INDIGO = '#1a2560',
  GOLD = '#dda233',
  CREAM = '#f1e0ba',
  ROSE = '#d9657c';

function fill(g, colour, x, y, w, h) {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
}
function polygon(g, colour, points) {
  g.fillStyle = colour;
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
}
function star(g, colour, x, y, size) {
  polygon(
    g,
    colour,
    Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 ? size * 0.42 : size,
        a = (i / 10) * TAU;
      return [x + Math.sin(a) * r, y - Math.cos(a) * r];
    }),
  );
}
function flower(g, x, y, size, petals, outer, inner) {
  g.fillStyle = outer;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU;
    g.beginPath();
    g.ellipse(
      x + Math.cos(a) * size * 0.6,
      y + Math.sin(a) * size * 0.6,
      size * 0.42,
      size * 0.24,
      a,
      0,
      TAU,
    );
    g.fill();
  }
  g.fillStyle = inner;
  g.beginPath();
  g.arc(x, y, size * 0.3, 0, TAU);
  g.fill();
}
// a diamond with steps instead of slanted sides, the way a weaver has to make it
function steps(g, colour, x, y, w, h, many) {
  g.fillStyle = colour;
  for (let i = 0; i < many; i++) {
    const wide = (w * (many - i)) / many,
      high = (h * (i + 1)) / many;
    g.fillRect(x - wide / 2, y - high / 2, wide, high);
  }
}
// thin lines that go all the way across: threads, brush strokes, creases
function threads(g, w, h, r, many, colours, strong, across = true) {
  for (let i = 0; i < many; i++) {
    g.fillStyle = `rgba(${colours[Math.floor(r() * colours.length)]},${r(0, strong)})`;
    if (across) g.fillRect(0, r(0, h), w, r(0.5, 1.5) * (h / many) * 1.5);
    else g.fillRect(r(0, w), 0, r(0.5, 1.5) * (w / many) * 1.5, h);
  }
}
function letterPath(g, letter, x, y, high) {
  g.beginPath();
  for (const loop of outlineOf(letter, high)) {
    loop.forEach(([a, b], i) => (i ? g.lineTo(x + a, y - b) : g.moveTo(x + a, y - b)));
    g.closePath();
  }
}

// ------------------------------------------------------------------ one painter for each spot
// The carpet is drawn in units of a hundredth of its width. tall: its length in these units
function carpet(g, W, H) {
  const u = W / 100,
    r = dice(5);
  g.save();
  g.scale(u, u);
  carpetBorder(g, H / u);
  carpetField(g, H / u, r);
  carpetMedallion(g, H / u);
  g.restore();
  // it is woven: every row of knots has a slightly different colour
  threads(g, W, H, r, 260, ['20,4,10', '255,225,190'], 0.16);
  threads(g, W, H, r, 120, ['20,4,10', '255,225,190'], 0.07, false);
}
// stripes, and between them a broad band of diamonds and flowers in turn
function carpetBorder(g, tall) {
  for (const [from, colour] of [
    [-1, GOLD],
    [3.2, WINE],
    [4.6, INDIGO],
    [17, GOLD],
    [18.6, WINE],
    [20, CREAM],
    [20.9, RED],
  ])
    fill(g, colour, from, from, 100 - 2 * from, tall - 2 * from);
  const motif = (i, x, y) => {
    if (i % 2) flower(g, x, y, 3.6, 8, i % 4 === 1 ? ROSE : CREAM, GOLD);
    else {
      steps(g, GOLD, x, y, 8.6, 8.6, 4);
      steps(g, RED, x, y, 5, 5, 3);
    }
  };
  const middle = 10.8, // of the band
    along = Math.round((tall - 2 * middle) / 11.4) * 2,
    across = 14;
  for (let i = 0; i <= along; i++)
    for (const x of [middle, 100 - middle]) motif(i, x, middle + ((tall - 2 * middle) * i) / along);
  for (let i = 1; i < across; i++)
    for (const y of [middle, tall - middle]) motif(i, middle + ((100 - 2 * middle) * i) / across, y);
}
// small flowers, the same in all four quarters, and a stepped triangle in each corner
function carpetField(g, tall, r) {
  for (let i = 0; i < 30; i++) {
    const x = r(3, 26),
      y = r(5, tall / 2 - 24),
      size = r(1.1, 2.1),
      colour = [GOLD, ROSE, CREAM][i % 3];
    for (const a of [-1, 1])
      for (const b of [-1, 1]) flower(g, 50 + a * x, tall / 2 + b * y, size, 6, colour, INDIGO);
  }
  g.save();
  g.beginPath();
  g.rect(21, 21, 58, tall - 42);
  g.clip();
  for (const a of [0, 1])
    for (const b of [0, 1]) {
      const x = 21 + a * 58,
        y = 21 + b * (tall - 42);
      steps(g, GOLD, x, y, 36, 50, 8);
      steps(g, INDIGO, x, y, 32, 46, 8);
      flower(g, x + (a ? -6 : 6), y + (b ? -8 : 8), 3.4, 8, ROSE, GOLD);
    }
  g.restore();
}
// the big diamond in the middle, with a lamp hanging from either end of it
function carpetMedallion(g, tall) {
  const y = tall / 2;
  for (const s of [-1, 1]) {
    fill(g, GOLD, 49.3, Math.min(y, y + s * 58), 1.4, 58);
    steps(g, GOLD, 50, y + s * 50, 13, 18, 5);
    steps(g, INDIGO, 50, y + s * 50, 10, 14, 5);
  }
  steps(g, GOLD, 50, y, 53, 84, 11);
  steps(g, INDIGO, 50, y, 49, 79, 11);
  steps(g, CREAM, 50, y, 33, 53, 8);
  steps(g, RED, 50, y, 31, 50, 8);
  steps(g, GOLD, 50, y, 17, 27, 6);
  flower(g, 50, y, 8, 12, WINE, GOLD);
  flower(g, 50, y, 4, 8, CREAM, RED);
  for (const s of [-1, 1]) {
    flower(g, 50, y + s * 32, 3, 8, ROSE, GOLD);
    flower(g, 50 + s * 18, y, 3, 8, ROSE, GOLD);
  }
}
// red paper with gold stars, printed. Left to right goes round the tube, the lower end is the one with the fire
function paper(g, W, H) {
  const r = dice(11);
  fill(g, '#a80d17', -9, -9, W + 18, H + 18);
  threads(g, W, H, r, 60, ['60,0,8', '255,120,90'], 0.1, false);
  for (let row = 0; row < 3; row++)
    for (let i = -1; i < 7; i++)
      star(g, '#f0b93c', ((i + (row % 2) / 2 + 0.25) * W) / 6, H * (0.27 + row * 0.215), H * 0.075);
  for (const [y, h] of [
    [-0.02, 0.115],
    [0.875, 0.145],
  ]) {
    fill(g, '#5a0509', -9, (y - 0.012) * H, W + 18, (h + 0.024) * H);
    fill(g, '#e2a52f', -9, y * H, W + 18, h * H);
    for (let i = 0; i < 24; i++)
      polygon(
        g,
        '#a80d17',
        [
          [0, 0.82],
          [0.5, 0.2],
          [1, 0.82],
        ].map(([a, b]) => [((i + a) * W) / 24, (y + b * h) * H]),
      );
  }
  // where the paper is pasted together, and the black from the fire
  const seam = g.createLinearGradient(W * 0.02, 0, W * 0.07, 0);
  seam.addColorStop(0, 'rgba(30,0,4,.55)');
  seam.addColorStop(1, 'rgba(30,0,4,0)');
  fill(g, seam, W * 0.02, 0, W * 0.05, H);
  const soot = g.createLinearGradient(0, H * 0.78, 0, H);
  soot.addColorStop(0, 'rgba(15,8,6,0)');
  soot.addColorStop(1, 'rgba(15,8,6,.72)');
  fill(g, soot, -9, H * 0.78, W + 18, H * 0.25);
}
// one of the twelve strips of the balloon, in white: the colour comes from the shape
function gore(g, W, H) {
  const r = dice(17);
  fill(g, '#f4f1ea', -9, -9, W + 18, H + 18);
  for (let i = 0; i < 90; i++) {
    // creases in thin paper: a light side and a dark side
    const x = r(0, W),
      y = r(0, H),
      a = r(-0.9, 0.9) + (r() < 0.4 ? 1.57 : 0),
      long = r(0.1, 0.5) * W;
    for (const [side, colour] of [
      [0, '90,70,60'],
      [1, '255,255,255'],
    ]) {
      g.strokeStyle = `rgba(${colour},${r(0.05, 0.22)})`;
      g.lineWidth = W / 150;
      g.beginPath();
      g.moveTo(x + side * g.lineWidth, y + side * g.lineWidth);
      g.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long);
      g.stroke();
    }
  }
  // two rows of flowers cut out of darker paper, and the seams on both sides
  for (const y of [0.3, 0.62]) {
    fill(g, 'rgba(150,20,40,.55)', -9, H * (y - 0.052), W + 18, H * 0.012);
    fill(g, 'rgba(150,20,40,.55)', -9, H * (y + 0.04), W + 18, H * 0.012);
    for (const x of [0.18, 0.5, 0.82])
      flower(g, W * x, H * y, W * 0.1, 8, 'rgba(150,20,40,.6)', 'rgba(255,240,200,.9)');
  }
  for (const x of [0, 1]) {
    const seam = g.createLinearGradient(W * x, 0, W * (x ? 0.9 : 0.1), 0);
    seam.addColorStop(0, 'rgba(70,30,20,.5)');
    seam.addColorStop(0.35, 'rgba(70,30,20,.16)');
    seam.addColorStop(1, 'rgba(70,30,20,0)');
    fill(g, seam, x ? W * 0.9 : -9, 0, W * 0.1 + 9, H);
  }
}
// orange and white threads, plaited round the rubber: broad bands that climb round the cord. The pattern can be
// repeated in both directions
const ROUND = 8,
  ROWS = 16;
function cord(g, W, H) {
  fill(g, '#4d2410', -9, -9, W + 18, H + 18);
  const a = W / ROUND,
    b = H / ROWS;
  for (let i = -1; i <= ROUND; i++)
    for (let j = -1; j <= ROWS; j++) {
      const orange = (((i + j) % 8) + 8) % 8 < 4,
        lean = i % 2 ? 0.5 : -0.5;
      for (const [size, colour] of [
        [1, orange ? '#b8480c' : '#b9a888'],
        [0.68, orange ? '#f07818' : '#f5ead2'],
      ]) {
        g.fillStyle = colour;
        g.beginPath();
        g.ellipse((i + 0.5) * a, (j + 0.5) * b, a * 0.62 * size, b * 0.52 * size, lean, 0, TAU);
        g.fill();
      }
    }
}
// a gold flag that hangs from its broad side and ends in a point
function flag(g, W, H) {
  const r = dice(23),
    edge = d => [
      [W * d, H * d],
      [W * (1 - d), H * d],
      [W / 2 + W * 0.1 * (1 - d * 3), H * (1 - d * 2.6)],
      [W / 2 - W * 0.1 * (1 - d * 3), H * (1 - d * 2.6)],
    ];
  fill(g, '#8c1018', -9, -9, W + 18, H + 18);
  const satin = g.createLinearGradient(0, 0, W, H * 0.5);
  satin.addColorStop(0, '#d8921c');
  satin.addColorStop(0.35, '#f8c549');
  satin.addColorStop(0.6, '#e6a428');
  satin.addColorStop(1, '#f6bd3e');
  polygon(g, satin, edge(0.055));
  threads(g, W, H, r, 90, ['120,60,0', '255,240,190'], 0.12);
  g.fillStyle = '#8c1018';
  g.strokeStyle = '#8c1018';
  g.lineJoin = 'round';
  g.lineWidth = W * 0.012;
  for (const [letter, x, y, high] of [
    ['×', 0.29, 0.35, 0.36],
    ['2', 0.61, 0.31, 0.38],
  ]) {
    letterPath(g, letter, x * W, y * H, high * H);
    g.fill();
    g.stroke();
  }
}
// half of a feather: the shaft is on the left, the tip at the top. Fine barbs, some of them stuck together
function barbs(g, W, H) {
  // it lies on its side to make better use of the picture: the shaft is the lower edge, the tip on the right
  const r = dice(31),
    ground = g.createLinearGradient(0, H, 0, 0);
  ground.addColorStop(0, '#b8761a');
  ground.addColorStop(0.35, '#eeb236');
  ground.addColorStop(1, '#ffdf86');
  fill(g, ground, -9, -9, W + 18, H + 18);
  for (let i = 0; i < 420; i++) {
    const x = r(-0.15, 1) * W;
    g.strokeStyle = r() < 0.55 ? `rgba(120,62,6,${r(0.06, 0.4)})` : `rgba(255,248,214,${r(0.06, 0.5)})`;
    g.lineWidth = (W / 900) * r(0.7, 2.4);
    g.beginPath();
    g.moveTo(x, H * 1.02);
    g.quadraticCurveTo(x + H * 0.32, H * 0.55, x + H * 0.95, -H * 0.02);
    g.stroke();
  }
}
// the ground of the coin: turned on a lathe, with rays and a ring of beads
function coin(g, W) {
  const m = W / 2,
    r = dice(41);
  fill(g, '#e9c98c', -9, -9, W + 18, W + 18);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU,
      b = ((i + 0.5) / 48) * TAU;
    polygon(g, 'rgba(255,244,205,.8)', [
      [m + Math.cos(a) * m * 0.12, m + Math.sin(a) * m * 0.12],
      [m + Math.cos(a) * m * 0.78, m + Math.sin(a) * m * 0.78],
      [m + Math.cos(b) * m * 0.78, m + Math.sin(b) * m * 0.78],
    ]);
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU,
      [x, y] = [m + Math.cos(a) * m * 0.88, m + Math.sin(a) * m * 0.88];
    for (const [dx, size, colour] of [
      [0.012, 0.05, '#8a5a18'],
      [0, 0.042, '#fff0c0'],
    ]) {
      g.fillStyle = colour;
      g.beginPath();
      g.arc(x + dx * m, y + dx * m, size * m, 0, TAU);
      g.fill();
    }
  }
  coinShadows(g, W, r);
}
// the shadow of the raised ×2, the dark line at the foot of the rim, and what is left of the polishing
function coinShadows(g, W, r) {
  const m = W / 2;
  g.lineJoin = 'round';
  for (const [letter, x, y, high] of COIN_WRITING)
    for (const wide of [0.02, 0.045, 0.075, 0.11]) {
      letterPath(g, letter, m + x * W, m - (y - 0.012) * W, high * W);
      g.strokeStyle = 'rgba(96,50,6,.22)';
      g.lineWidth = W * wide;
      g.stroke();
    }
  g.strokeStyle = 'rgba(96,50,6,.6)';
  g.lineWidth = W * 0.02;
  g.beginPath();
  g.arc(m, m, m * 0.985, 0, TAU);
  g.stroke();
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(${r() < 0.5 ? '90,50,8' : '255,250,220'},${r(0, 0.2)})`;
    g.lineWidth = W / 500;
    g.beginPath();
    g.arc(m, m, r(0, m), r(0, 6), r(0, 9));
    g.stroke();
  }
}
// letter, how far to the right of the middle, how far above it, height: in parts of the width of the coin's ground
export const COIN_WRITING = [
  ['×', -0.21, -0.02, 0.47],
  ['2', 0.15, 0.01, 0.5],
];
// old enamel, in white: fine scratches, and chips along the edges
function enamel(g, W, H) {
  const r = dice(47);
  for (let i = 0; i < 70; i++) {
    const x = r(0, W),
      y = r(0, H),
      a = r(0, 6);
    g.strokeStyle = r() < 0.6 ? `rgba(255,235,220,${r(0.1, 0.5)})` : `rgba(60,0,0,${r(0.05, 0.35)})`;
    g.lineWidth = W / 260;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * W * 0.12, y + Math.sin(a) * W * 0.12);
    g.stroke();
  }
  // the bar has four edges, so there are four lines on the picture where it gets knocked
  for (let i = 0; i < 46; i++) {
    const edge = i < 34 ? 0.07 + 0.25 * (i % 4) + r(-0.012, 0.012) : r(),
      x = edge * W,
      y = r(0, H),
      long = r(0.004, 0.022) * H * (i < 34 ? 1 : 0.4),
      wide = r(0.004, 0.012) * W;
    polygon(
      g,
      'rgba(52,36,34,.9)',
      Array.from({ length: 7 }, (_, k) => {
        const a = (k / 7) * TAU,
          out = r(0.55, 1);
        return [x + Math.cos(a) * wide * out, y + Math.sin(a) * long * out];
      }),
    );
  }
}
// the shell of a cooked shrimp, from the head (left) to the tail, and from the back (above) down to the belly
function shrimp(g, W, H) {
  const r = dice(23),
    down = g.createLinearGradient(0, 0, 0, H);
  down.addColorStop(0, '#f0591f');
  down.addColorStop(0.45, '#fb8a50');
  down.addColorStop(0.8, '#ffc09a');
  down.addColorStop(1, '#ffdcc2');
  fill(g, down, -W, -H, 3 * W, 3 * H);
  // the rim of each piece of the shell is red, and bends forwards towards the belly
  for (const [at, wide] of SHELL_RIMS) {
    for (let k = 0; k < 6; k++) {
      g.strokeStyle = `rgba(206,38,12,${0.16 + 0.07 * k})`;
      g.lineWidth = W * wide * (1 - k / 7);
      g.beginPath();
      g.moveTo(at * W, -2);
      g.quadraticCurveTo(at * W, H * 0.6, (at - 0.035) * W, H * 0.92);
      g.stroke();
    }
  }
  for (let i = 0; i < 150; i++)
    fill(g, `rgba(190,30,10,${r(0.1, 0.4)})`, r(0, W), r(0, 1) * r(0, H), W * 0.008, H * 0.012);
  const tail = g.createLinearGradient(W * 0.86, 0, W, 0);
  tail.addColorStop(0, 'rgba(200,30,8,0)');
  tail.addColorStop(1, 'rgba(200,30,8,.9)');
  fill(g, tail, W * 0.86, -4, W * 0.2, H + 8);
}
// the painted front of a letter: light above, dark below, with the strokes of the brush
function face(g, W, H) {
  const r = dice(53),
    down = g.createLinearGradient(0, 0, 0, H);
  down.addColorStop(0, '#ffe64d');
  down.addColorStop(0.5, '#ffc814');
  down.addColorStop(1, '#f58a08');
  fill(g, down, -9, -9, W + 18, H + 18);
  threads(g, W, H, r, 40, ['255,250,190', '190,90,0'], 0.2);
}
function bamboo(g, W, H) {
  const r = dice(59);
  fill(g, '#d9b56a', -9, -9, W + 18, H + 18);
  threads(g, W, H, r, 26, ['110,70,20', '255,240,190'], 0.4, false);
  for (const y of [0.2, 0.52, 0.86]) {
    fill(g, 'rgba(80,45,15,.8)', -9, H * y, W + 18, H * 0.012);
    fill(g, 'rgba(255,246,214,.7)', -9, H * (y + 0.012), W + 18, H * 0.02);
  }
}
function rope(g, W, H) {
  fill(g, '#6d4f28', -9, -9, W + 18, H + 18);
  g.strokeStyle = '#c9a565';
  g.lineWidth = H / 26;
  for (let i = -4; i < 22; i++) {
    g.beginPath();
    g.moveTo(-9, (i * H) / 16);
    g.lineTo(W + 9, ((i + 2.2) * H) / 16);
    g.stroke();
  }
}
const PAINTERS = { carpet, paper, gore, cord, flag, barbs, coin, shrimp, enamel, face, bamboo, rope };

// ------------------------------------------------------------------ and back: which piece of the picture a shape shows
// writes the place on the picture for each point of a shape, whose own uv runs from 0 to 1 over the whole spot
export function placeOnPicture(from, name, to, start) {
  const [x, y, w, h] = SPOTS[name];
  for (let i = 0; i < from.count; i++) {
    to[(start + i) * 2] = x + clamp(from.getX(i), 0, 1) * w;
    to[(start + i) * 2 + 1] = 1 - (y + (1 - clamp(from.getY(i), 0, 1)) * h);
  }
}
