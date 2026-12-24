/*
  hills_leaves.js: pictures of thick green, made once at the start out of photographs of trees, twigs and single leaves.

  A tree made of single twigs needs so many cards over one another that a phone cannot draw it. So whole bunches are
  put together here, in a picture: dark deep inside, bright where the light gets to. One card then shows a bunch with
  its own light and shade, and forty cards make a tree.

    CROWNS   four bunches for trees:                broad, loose, climber, bamboo
    VERGE    four plants for the edge of the road:  ferns, flowers, grass, creeper
    FRONDS   single big leaves:                     banana, palm, frond
    CARPET   leaves without an end, seen from above. It tiles. For tea bushes and thickets
    CANOPY   the crowns of a forest, seen from an aeroplane. It tiles. For slopes far away
    BANK     the red bank beside the road: earth, stones, roots, black streaks and moss. It tiles from left to right

  All six are canvases that exist from the start, so that the ground of phones can already count on them
  (see stack.photo in phone.js); paintLeaves() fills them when the place is built.
*/
import * as THREE from '../three.module.min.js';
import { onPhone } from '../kit.js';
import { picture as load } from '../phone.js';
import { TAU, clamp, hash, lerp, smooth } from '../sums.js';

const sheet = (w, h = w) => {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  return c;
};
const picture = (tiles = false) => {
  const t = new THREE.CanvasTexture(sheet(2));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (tiles) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.userData.file = t.image; // on phones: the layer of the pile is found by this canvas
  return t;
};
export const CROWNS = picture(),
  VERGE = picture(),
  FRONDS = picture(),
  CARPET = picture(true),
  CANOPY = picture(true),
  BANK = picture(true);
// which quarter of the first three pictures shows what: [u0, v0, u1, v1], as card() in plants.js wants it
const quarter = (x, y) => [x / 2 + 0.004, y / 2 + 0.004, x / 2 + 0.496, y / 2 + 0.496];
export const CROP = {
  broad: quarter(0, 1),
  loose: quarter(1, 1),
  climber: quarter(0, 0),
  bamboo: quarter(1, 0),
  ferns: quarter(0, 1),
  flowers: quarter(1, 1),
  grass: quarter(0, 0),
  creeper: quarter(1, 0),
  banana: quarter(0, 1),
  palm: quarter(1, 1),
  frond: quarter(0, 0),
};

// ------------------------------------------------------------------ single twigs
// how the light changes a leaf, from deep inside the tree to the sunny outside: a wash of colour over the photograph
const WASHES = [
  'rgba(4,12,9,.82)',
  'rgba(7,20,12,.62)',
  'rgba(13,34,14,.36)',
  'rgba(44,66,16,.10)',
  'rgba(158,176,52,.18)',
  'rgba(222,232,190,.30)',
];
// one part [x, y, w, h] of a photograph (from 0 to 1), "long" points long, in all washes. hue: a wash for all of them
function twig({ image, wide }, [x, y, w, h], long, hue) {
  const k = long / Math.max(w * wide, h);
  return WASHES.map(wash => {
    const c = sheet(w * wide * k, h * k),
      pen = c.getContext('2d');
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(
      image,
      x * image.width,
      y * image.height,
      w * image.width,
      h * image.height,
      0,
      0,
      c.width,
      c.height,
    );
    pen.globalCompositeOperation = 'source-atop';
    for (const colour of [hue, wash])
      if (colour) {
        pen.fillStyle = colour;
        pen.fillRect(0, 0, c.width, c.height);
      }
    return c;
  });
}
// one of the six leaves of a photograph, turned by a quarter so that its tip points up
function upright({ image }, i) {
  const w = image.width / 2,
    h = image.height / 3,
    c = sheet(h, w),
    pen = c.getContext('2d');
  pen.translate(c.width / 2, c.height / 2);
  pen.rotate(-Math.PI / 2);
  pen.drawImage(image, (i % 2) * w, Math.floor(i / 2) * h, w, h, -w / 2, -h / 2, w, h);
  return { image: c, wide: c.width / c.height };
}
// root: which point of the twig stays where it is, 0 its foot, 1 its tip
function stamp(pen, twig, x, y, turn, size, root) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.scale(size, size);
  pen.drawImage(twig, -twig.width / 2, -twig.height * (1 - root));
  pen.restore();
}

// a soft shadow on what is painted there already
function shade(pen, x, y, r, dark) {
  const g = pen.createRadialGradient(x, y, r * 0.3, x, y, r);
  g.addColorStop(0, `rgba(5,13,8,${0.72 * dark})`);
  g.addColorStop(1, 'rgba(5,13,8,0)');
  pen.globalCompositeOperation = 'source-atop';
  pen.fillStyle = g;
  pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  pen.globalCompositeOperation = 'source-over';
}

// ------------------------------------------------------------------ bunches
/*
  A bunch is made of some lumps, painted from the top ones to the bottom ones. Each is darker below and brighter on
  top, so that every lump stands out against the shade of the one behind it.
    lumps, many   how many lumps, and twigs in each     big      radius of a lump
    wide, tall    how far the lumps reach               hang     0 the twigs point outwards, 1 they hang down
    dark          how much shade there is inside        root     which point of a twig stays where it is
*/
function bunch(
  pen,
  [x0, y0, px],
  twigs,
  { lumps = 11, many = 58, wide = 0.31, tall = 0.29, big = 0.135, hang = 0, root = 0.35, dark = 1, seed = 1 },
) {
  const r = n => hash(seed * 83.1 + n * 7.13),
    middles = Array.from({ length: lumps }, (_, j) => {
      const a = j * 2.39996 + r(j),
        d = Math.sqrt((j + 0.35) / lumps);
      return [0.5 + Math.cos(a) * d * wide, 0.51 + Math.sin(a) * d * tall, big * (0.7 + 0.6 * r(j + 50))];
    }).sort((a, b) => a[1] - b[1]);
  middles.forEach(([cx, cy, reach], j) => {
    shade(pen, x0 + cx * px, y0 + (cy + reach * 0.35) * px, reach * 1.75 * px, dark);
    for (let i = 0; i < many; i++) {
      const n = 100 + j * many + i,
        t = i / many,
        a = r(n) * TAU,
        d = Math.sqrt(r(n + 3000)) * lerp(1.2, 0.85, t),
        dx = Math.cos(a) * d,
        dy = Math.sin(a) * d - 0.2 * t; // the bright ones sit higher
      const light = clamp(
          0.8 * (1 - dark) + t * 3.4 - dy * 1.0 + (r(n + 6000) - 0.45) * 2 - (cy - 0.5) * 1.4,
          0,
          5.3,
        ),
        out = Math.atan2(dx + (cx - 0.5) * 2.2, 0.5 - dy - (cy - 0.5) * 1.6),
        turn = lerp(out, Math.PI + out * 0.35 * Math.sign(dy + 2), hang) + (r(n + 9000) - 0.5) * 1.3;
      stamp(
        pen,
        twigs[Math.floor(r(n + 12000) * twigs.length)][Math.floor(light)],
        x0 + (cx + dx * reach) * px,
        y0 + (cy + dy * reach) * px,
        turn,
        0.7 + 0.55 * r(n + 15000),
        root,
      );
    }
  });
}
/*
  A bunch cut out of the photograph of a whole tree. from: [x, y, r], its middle and how far it reaches, in parts of the
  width of the photograph. It is cut along the dark gaps between the leaves: near the edge only what is bright stays, so
  that the outline is made of leaves. loose: how far the gaps reach inwards. Then the colours: a chestnut in the spring
  sun has to become a wet tree of the mountains.
*/
async function cutBunch(
  pen,
  [x0, y0, px],
  { image, wide },
  { from: [cx, cy, reach], loose = 0.3, seed = 1 },
  rest,
) {
  const r = n => hash(seed * 37.7 + n * 5.3),
    part = [
      (cx - reach) * image.width,
      (cy - reach * wide) * image.height,
      2 * reach * image.width,
      2 * reach * wide * image.height,
    ],
    tiny = sheet(px / 9);
  tiny.getContext('2d').drawImage(image, ...part, 0, 0, tiny.width, tiny.height);
  const cell = points(px, image, ...part),
    d = cell.data;
  await rest();
  // the same part, blurred: how light it is round about, so that whole bunches of leaves stay together
  const about = points(px, tiny).data;
  await rest();
  for (let y = 0; y < px; y++) {
    if (y === px / 2) await rest();
    for (let x = 0; x < px; x++) {
      const i = (y * px + x) * 4,
        u = (x + 0.5) / px - 0.5,
        v = (y + 0.5) / px - 0.5,
        a = Math.atan2(v, u),
        // soft bulges round the outside
        edge =
          0.455 +
          0.022 * Math.sin(a * 3 + r(1) * 6) +
          0.028 * Math.sin(a * 5 + r(2) * 6) +
          0.02 * Math.sin(a * 9 + r(3) * 6),
        inside = (edge - Math.hypot(u, v)) / loose, // 0 at the edge, 1 where nothing is cut any more
        white = smooth(0.62, 0.9, d[i + 2] / Math.max(d[i + 1], 1)), // the blossoms of the chestnut
        light = ((d[i] * 0.35 + d[i + 1] * 0.55 + d[i + 2] * 0.1) / 255) * lerp(1, 0.7, white),
        round = (about[i] * 0.35 + about[i + 1] * 0.65) / 255,
        shown = light * lerp(1.18, 0.72, smooth(-0.1, 0.45, v));
      if (light * 0.5 + round * 0.6 < 0.86 - 1.05 * inside + 0.4 * smooth(0.1, 0.45, v) * (1 - inside))
        d[i + 3] = 0;
      const green = RAMP[clamp(Math.round(shown * 255), 0, 255)];
      for (let c = 0; c < 3; c++) d[i + c] = green[c];
    }
  }
  pen.putImageData(cell, x0, y0);
}
// a picture (or a part of it: x, y, width, height) made px points wide and high, as numbers that can be read
function points(px, picture, ...part) {
  const pen = sheet(px).getContext('2d', { willReadFrequently: true });
  pen.drawImage(picture, ...part, 0, 0, px, px);
  return pen.getImageData(0, 0, px, px);
}
// the greens of a wet leaf, from the deepest shade to the sunny edge: [how light, red, green, blue]. RAMP holds 256 steps
const GREENS = [
    [0, 12, 20, 12],
    [0.22, 34, 54, 24],
    [0.45, 66, 96, 36],
    [0.7, 116, 146, 58],
    [1, 188, 204, 118],
  ],
  RAMP = Array.from({ length: 256 }, (_, i) => {
    const t = i / 255,
      k = Math.max(
        1,
        GREENS.findIndex(g => g[0] >= t),
      ),
      [a, b] = [GREENS[k - 1], GREENS[k]];
    return [1, 2, 3].map(c => lerp(a[c], b[c], (t - a[0]) / (b[0] - a[0])));
  });
// a plant whose fronds all grow out of one spot at the bottom: dark ones first, then the ones in front
function fan(pen, [x0, y0, px], twigs, { many, spread = 1.3, seed }) {
  const r = n => hash(seed * 51.7 + n * 3.9);
  for (let i = 0; i < many; i++) {
    if (i % 7 === 6) shade(pen, x0 + 0.5 * px, y0 + 0.95 * px, 0.62 * px, 0.6); // what lies behind is darker
    const t = i / (many - 1),
      turn = (i % 2 ? 1 : -1) * spread * (0.12 + 0.88 * r(i)),
      size = (0.62 + 0.36 * r(i + 20)) * lerp(1, 0.62, Math.abs(turn) / 1.4) * (1 - 0.3 * t * t); // short ones at the sides, or they would leave the picture
    stamp(
      pen,
      twigs[i % twigs.length][Math.floor(0.6 + t * 2.6 + r(i + 40) * 1.6)],
      x0 + (0.5 + 0.06 * (r(i + 80) - 0.5)) * px,
      y0 + 0.985 * px,
      turn,
      size,
      0,
    );
  }
}
function flowers(pen, [x0, y0, px], blossoms, { many, size, seed }) {
  const r = n => hash(seed * 29.3 + n * 5.1);
  for (let i = 0; i < many; i++) {
    const a = r(i) * TAU,
      d = Math.sqrt(r(i + 500)),
      y = 0.44 + Math.sin(a) * d * 0.33;
    stamp(
      pen,
      blossoms[i % blossoms.length][y > 0.56 ? 2 : r(i + 900) < 0.6 ? 3 : 5],
      x0 + (0.5 + Math.cos(a) * d * 0.38) * px,
      y0 + y * px,
      r(i + 700) * TAU,
      size * (0.7 + 0.6 * r(i + 800)),
      0.5,
    );
  }
}

// one long leaf, standing upright in its quarter
const single = (pen, [x, y, px], { image }) =>
  pen.drawImage(image, x + px * 0.03, y + px * 0.01, px * 0.94, px * 0.98);

// ------------------------------------------------------------------ pictures that tile
// draw something again on the other side wherever it reaches over an edge
function wrapped(px, x, y, reach, draw) {
  for (const dx of [-px, 0, px])
    for (const dy of [-px, 0, px])
      if (x + dx > -reach && x + dx < px + reach && y + dy > -reach && y + dy < px + reach)
        draw(x + dx, y + dy);
}
function carpet(pen, px, twigs, from, to) {
  const r = n => hash(n * 3.77 + 5);
  for (let i = from; i < to; i++) {
    const t = i / 560,
      level = t < 0.3 ? 1 : t < 0.62 ? 2 : r(i + 2800) < 0.55 ? 3 : r(i + 3500) < 0.72 ? 4 : 5,
      twig = twigs[Math.floor(r(i + 4200) * twigs.length)][level],
      turn = r(i + 1400) * TAU,
      size = 0.7 + 0.5 * r(i + 2100);
    wrapped(px, r(i) * px, r(i + 700) * px, twig.height, (x, y) => stamp(pen, twig, x, y, turn, size, 0.5));
  }
}
// trees from above, each a heap of small lumps with the sun on its upper right side
function canopy(pen, px, from, to, all) {
  const r = n => hash(n * 5.31 + 11);
  for (let i = from; i < to; i++) {
    const R = px * lerp(0.075, 0.03, i / all) * (0.75 + 0.5 * r(i)),
      hue = r(i + 300),
      base = [lerp(38, 72, hue), lerp(66, 86, r(i + 400)), lerp(20, 34, r(i + 500))];
    wrapped(px, r(i + 100) * px, r(i + 200) * px, R * 1.6, (x, y) => {
      pen.fillStyle = 'rgba(5,14,8,.55)';
      pen.beginPath();
      pen.arc(x - R * 0.28, y + R * 0.34, R * 1.12, 0, TAU);
      pen.fill();
      for (let k = 0; k < 34; k++) {
        const a = k * 2.39996,
          d = Math.sqrt(1 - k / 34) * 0.95,
          dx = Math.cos(a) * d,
          dy = Math.sin(a) * d,
          light = clamp(0.62 + (dx - dy) * 0.42 + (r(i * 40 + k) - 0.5) * 0.5, 0.16, 1.45);
        pen.fillStyle = `rgb(${base.map((v, c) => Math.round(v * light + (c < 2 ? 14 : 0) * Math.max(0, light - 0.9)))})`;
        pen.beginPath();
        pen.arc(x + dx * R, y + dy * R, R * (0.2 + 0.16 * r(i * 40 + k + 9)), 0, TAU);
        pen.fill();
      }
    });
  }
}

// ------------------------------------------------------------------ the red bank
/*
  A wall of earth, one piece long and up to its upper edge (see bank() in hills_rock.js). It is painted in the order in
  which it came to be: earth, the stones in it, the dark of old rain, roots, and at last the moss.
*/
const across = (px, x, reach, draw) => {
  for (const dx of [-px, 0, px]) if (x + dx > -reach && x + dx < px + reach) draw(x + dx);
};
function bareEarth(pen, w, h, earth) {
  const r = n => hash(n * 4.13 + 3),
    tile = w / 3; // metres: the photograph shows 2 m
  for (let y = 0; y < h; y += tile)
    for (let i = 0; i < 3; i++) pen.drawImage(earth.image, i * tile, y, tile + 1, tile + 1);
  pen.globalCompositeOperation = 'multiply';
  pen.fillStyle = '#fff4ea';
  pen.fillRect(0, 0, w, h);
  // lighter and darker layers and spots, brown, ochre and grey
  for (let i = 0; i < 70; i++) {
    const R = h * (0.04 + 0.14 * r(i) ** 2),
      y = r(i + 200) * h;
    across(w, r(i + 100) * w, R * 2.5, x => {
      const g = pen.createRadialGradient(0, 0, 0, 0, 0, R);
      g.addColorStop(0, ['rgba(150,112,92,.8)', 'rgba(214,184,140,.8)', 'rgba(128,112,104,.8)'][i % 3]);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      pen.save();
      pen.translate(x, y);
      pen.scale(2.2, 1);
      pen.fillStyle = g;
      pen.fillRect(-R, -R, 2 * R, 2 * R);
      pen.restore();
    });
  }
  pen.globalCompositeOperation = 'source-over';
}
function stones(pen, w, h) {
  const r = n => hash(n * 6.71 + 9);
  for (let i = 0; i < 60; i++) {
    const R = h * (0.006 + 0.036 * r(i) ** 2.5),
      y = h * (0.12 + 0.85 * r(i + 200)),
      tone = 0.5 + 0.5 * r(i + 300),
      outline = k =>
        Array.from({ length: 9 }, (_, j) => {
          const a = (j / 9) * TAU,
            d = R * k * (0.72 + 0.4 * r(i * 9 + j));
          return [Math.cos(a) * d * 1.35, Math.sin(a) * d];
        });
    across(w, r(i + 100) * w, R * 2, x => {
      for (const [k, dy, colour] of [
        [1.25, R * 0.2, 'rgba(18,10,7,.7)'], // the gap round it
        [1, 0, `rgb(${[128, 92, 72].map(c => Math.round(c * tone))})`],
        [0.7, -R * 0.2, `rgba(196,160,132,${0.3 * tone})`], // light from above
      ]) {
        pen.fillStyle = colour;
        pen.beginPath();
        for (const [a, b] of outline(k)) pen.lineTo(x + a, y + b + dy);
        pen.fill();
      }
    });
  }
}
function streaksAndRoots(pen, w, h) {
  const r = n => hash(n * 9.37 + 1);
  // where water runs down: soft black stains, in groups, long and narrow
  for (let i = 0; i < 90; i++) {
    const group = (i % 7) / 7 + 0.05,
      wide = w * (0.006 + 0.022 * r(i) ** 2),
      y = h * (0.1 + 0.6 * r(i + 200)),
      long = h * (0.12 + 0.4 * r(i + 300));
    across(w, w * (group + 0.09 * (r(i + 100) + r(i + 150) - 1)), wide, x => {
      const g = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(12,9,8,${0.15 + 0.35 * r(i + 400)})`);
      g.addColorStop(1, 'rgba(12,9,8,0)');
      pen.save();
      pen.translate(x, y);
      pen.scale(wide, long);
      pen.fillStyle = g;
      pen.fillRect(-1, -1, 2, 2);
      pen.restore();
    });
  }
  // roots, each with its shadow
  pen.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    const x0 = r(i + 500) * w,
      y0 = h * 0.22 * r(i + 550) ** 2,
      long = h * (0.08 + 0.42 * r(i + 600) ** 2),
      bend = (r(i + 650) - 0.5) * long * 0.9,
      thick = w * (0.0012 + 0.0035 * r(i + 700) ** 2);
    across(w, x0, w * 0.2, x => {
      for (const [d, colour] of [
        [thick * 0.9, 'rgba(14,8,6,.7)'],
        [0, r(i + 750) < 0.5 ? 'rgb(112,88,68)' : 'rgb(66,48,38)'],
      ]) {
        pen.strokeStyle = colour;
        pen.lineWidth = thick;
        pen.beginPath();
        pen.moveTo(x + d, y0);
        pen.bezierCurveTo(
          x + d + bend * 0.2,
          y0 + long * 0.4,
          x + d + bend,
          y0 + long * 0.6,
          x + d + bend * 0.7,
          y0 + long,
        );
        pen.stroke();
      }
    });
  }
}
// a soft dark green ground for the leaves
function cushion(pen, x, y, r) {
  const g = pen.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, 'rgba(26,40,12,.9)');
  g.addColorStop(0.6, 'rgba(28,42,13,.75)');
  g.addColorStop(1, 'rgba(28,42,13,0)');
  pen.save();
  pen.translate(x, y);
  pen.scale(1.6, 1);
  pen.fillStyle = g;
  pen.fillRect(-r, -r, 2 * r, 2 * r);
  pen.restore();
}
// moss and small leaves in cushions: many at the top and at the foot. twigs: see twig()
function mossOnEarth(pen, w, h, twigs, from, to) {
  const r = n => hash(n * 3.31 + 7);
  for (let i = from; i < to; i++) {
    const heap = Math.floor(i / 46), // so many twigs make a cushion
      foot = r(heap + 900),
      y0 =
        foot < 0.4
          ? 0.02 + 0.1 * r(heap + 950)
          : foot < 0.66
            ? 0.98 - 0.08 * r(heap + 950)
            : 0.12 + 0.8 * r(heap + 950),
      reach = 0.025 + 0.06 * r(heap + 980),
      a = r(i) * TAU,
      d = Math.sqrt(r(i + 2000)) * reach * h,
      level = clamp(Math.floor(((i % 46) / 46) * 3 + 0.9 - 1.4 * Math.sin(a) * r(i + 2500)), 0, 4),
      picked = twigs[i % twigs.length][level];
    if (i % 46 === 0)
      across(w, r(heap + 1000) * w, reach * h * 2, x => cushion(pen, x, y0 * h, reach * h * 1.2));
    across(w, r(heap + 1000) * w + Math.cos(a) * d * 1.7, picked.height, x =>
      stamp(pen, picked, x, y0 * h + Math.sin(a) * d, r(i + 3000) * TAU, 0.6 + 0.6 * r(i + 3500), 0.5),
    );
  }
}

// ------------------------------------------------------------------ all of them
// the photographs and how wide they really are for their height: the small ones for phones are squeezed into squares
const PHOTOGRAPHS = [
    ['twigs_small_leaves', 1],
    ['leaves_heart_green', 1],
    ['fern_frond_green', 0.511],
    ['bamboo_branch', 1],
    ['grass_clump_green', 1.333],
    ['flowers_atlas', 1],
    ['tree_chestnut', 0.764],
    ['banana_leaf', 0.553],
    ['palm_frond_feather', 0.81],
    ['laterite_color', 1],
  ],
  // createImageBitmap unpacks a photograph in the background
  open = async ([name, wide]) => ({
    image: await createImageBitmap(await load(`${onPhone() ? 'small/' : ''}${name}.webp`)),
    wide,
  });
// cell: points along one side of a quarter; rest: a pause, see kit.js
export async function paintLeaves(cell, rest) {
  const [small, heart, fern, bamboo, grass, atlas, chestnut, banana, palm, earth] = await Promise.all(
    PHOTOGRAPHS.map(open),
  );
  await rest(); // they are here. From now on every step is counted
  const px = cell * 2,
    all = [0, 0, 1, 1],
    six = [0, 1, 2, 3, 4, 5],
    laurel = (long, hue) =>
      six.map(i => twig(small, [0.08 + (i % 3) * 0.31, i < 3 ? 0.04 : 0.55, 0.26, 0.42], long, hue)),
    hearts = (long, hue) => six.map(i => twig(upright(heart, i), all, long, hue));
  for (const t of [CROWNS, VERGE, FRONDS, CARPET, CANOPY, BANK]) {
    t.image.width = t.image.height = px;
    t.needsUpdate = true;
  }
  const [crowns, verge, fronds, leaves, trees, wall] = [CROWNS, VERGE, FRONDS, CARPET, CANOPY, BANK].map(t =>
      t.image.getContext('2d'),
    ),
    // work in one quarter only: nothing may reach over into its neighbours
    at = (x, y) => {
      for (const pen of [crowns, verge, fronds]) {
        pen.restore();
        pen.save();
        pen.beginPath();
        pen.rect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
        pen.clip();
      }
      return [x * cell, y * cell, cell];
    };

  await cutBunch(crowns, at(0, 0), chestnut, { from: [0.4, 0.42, 0.3], seed: 1 }, rest);
  await rest();
  await cutBunch(crowns, at(1, 0), chestnut, { from: [0.62, 0.42, 0.29], loose: 0.42, seed: 2 }, rest);
  await rest();
  bunch(crowns, at(0, 1), hearts(cell * 0.085, 'rgba(20,50,20,.45)'), {
    seed: 3,
    lumps: 16,
    many: 30,
    wide: 0.3,
    tall: 0.43,
    big: 0.105,
    hang: 1,
    root: 0.2,
  });
  await rest();
  bunch(crowns, at(1, 1), [twig(bamboo, all, cell * 0.34, 'rgba(96,120,34,.22)')], {
    seed: 4,
    lumps: 7,
    many: 7,
    wide: 0.24,
    tall: 0.22,
    root: 0.3,
    dark: 0,
  });
  await rest();

  fan(verge, at(0, 0), [twig(fern, all, cell * 0.92, 'rgba(34,74,26,.40)')], { many: 26, seed: 5 });
  await rest();
  bunch(verge, at(1, 0), laurel(cell * 0.15, 'rgba(30,58,24,.42)'), {
    seed: 6,
    lumps: 9,
    many: 34,
    wide: 0.3,
    tall: 0.24,
  });
  flowers(verge, at(1, 0), [twig(atlas, [0, 0, 0.25, 0.25], cell * 0.052, 'rgba(66,58,190,.62)')], {
    many: 120,
    size: 1,
    seed: 7,
  });
  await rest();
  fan(verge, at(0, 1), [twig(grass, all, cell * 1.05, 'rgba(60,88,20,.18)')], {
    many: 7,
    spread: 0.4,
    seed: 8,
  });
  bunch(verge, at(1, 1), hearts(cell * 0.09, 'rgba(18,46,22,.55)'), {
    seed: 9,
    lumps: 14,
    many: 26,
    wide: 0.32,
    tall: 0.42,
    big: 0.1,
    hang: 1,
    root: 0.2,
  });
  await rest();

  single(fronds, at(0, 0), banana);
  single(fronds, at(1, 0), palm);
  single(fronds, at(0, 1), fern);
  await rest();

  leaves.fillStyle = '#0b1408';
  leaves.fillRect(0, 0, px, px);
  const twigs = laurel(px * 0.15, 'rgba(56,86,18,.20)');
  for (let i = 0; i < 560; i += 140) {
    carpet(leaves, px, twigs, i, i + 140);
    await rest();
  }
  trees.fillStyle = '#0a160c';
  trees.fillRect(0, 0, px, px);
  for (let i = 0; i < 420; i += 70) {
    canopy(trees, px, i, i + 70, 420);
    await rest();
  }
  bareEarth(wall, px, px, earth);
  await rest();
  stones(wall, px, px);
  streaksAndRoots(wall, px, px);
  await rest();
  const cushions = laurel(px * 0.038, 'rgba(36,58,16,.55)');
  for (let i = 0; i < 2300; i += 460) {
    mossOnEarth(wall, px, px, cushions, i, i + 460);
    await rest();
  }
}
