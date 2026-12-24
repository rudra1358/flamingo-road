/*
  dogpaint.js: the colours of the two dogs, painted into one picture.

    COATS       what colour a dog has at any point of its body: first the tan one, then the black and white one
    paintCoats  paints both coats, hair by hair: every hair starts somewhere on the dog, has the colour of the spot where
                it grows, and lies the way hair lies there. How a coat is laid out flat: see onCoat in dogskin.js
    inPicture   where a point of the flat coat is in that picture

  Colours are as on a screen: red, green and blue from 0 to 255. Points are [x, y, z] in metres, see dogskin.js.
*/
import { canvas } from './shapes.js';
import { EYE_AT, NOSE, SPOTS } from './dogskin.js';
import { TAU, clamp, hash, lerp, smooth } from './sums.js';

// ------------------------------------------------------------------ the colours of a dog
const blend = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
// a slow wave through space, from -1 to 1. It makes the edges of the spots uneven
const wavy = (x, y, z) =>
  0.5 * Math.sin(x * 41 + 3 * Math.sin(y * 33 + z * 12)) +
  0.5 * Math.sin(y * 57 + z * 47 + 2 * Math.sin(x * 29));

const CREAM = [226, 212, 190],
  SOOT = [40, 31, 27],
  DUST = [176, 156, 130],
  FAWN = [172, 140, 106];

// The tan one is darker along the back. Chest, belly, socks and the tip of the tail are white, the muzzle is dark.
// [ahead, up]: which way the skin faces
function tan([x, y, z], [ahead, up]) {
  const w = wavy(x, y, z),
    side = Math.abs(z);
  let c = blend(FAWN, [122, 90, 64], smooth(0.455, 0.555, y + 0.012 * w));
  if (x > 0.27) c = blend(c, [146, 110, 79], smooth(0.27, 0.34, x) * smooth(0.56, 0.63, y)); // the neck
  const belly = smooth(-0.05, -0.75, up) * smooth(0.29, 0.35, y),
    chest =
      smooth(0.205, 0.255, x + 0.012 * w - side * 0.35) *
      smooth(0.61, 0.5, y) *
      smooth(0, 0.5, ahead - up * 0.6);
  c = blend(c, CREAM, Math.max(belly, chest));
  c = blend(c, [188, 158, 124], smooth(0.32, 0.14, y)); // legs get paler downwards ...
  c = blend(c, CREAM, smooth(x > 0 ? 0.1 : 0.075, x > 0 ? 0.055 : 0.04, y + 0.016 * w)); // ... to white socks
  if (x > 0.33 && y > 0.52) c = tanHead(c, x, y, side, up);
  if (onTail(x, y)) {
    c = blend(c, [104, 70, 46], smooth(-0.31, -0.4, x) * smooth(-0.2, 0.7, up)); // dark on top,
    c = blend(c, CREAM, smooth(0.1, -0.7, up) * smooth(-0.32, -0.4, x)); // pale below,
    c = blend(c, CREAM, smooth(-0.53, -0.56, x + 0.01 * w)); // and white at the tip
  }
  return dusty(c, y);
}
function tanHead(c, x, y, side, up) {
  c = blend(c, [200, 170, 136], smooth(0.655, 0.62, y) * smooth(0.36, 0.4, x)); // cheeks and lips
  c = blend(c, CREAM, smooth(-0.2, -0.8, up) * smooth(0.64, 0.6, y));
  c = blend(c, [84, 60, 44], smooth(0.47, 0.545, x) * smooth(0.585, 0.62, y)); // the muzzle
  if (onEar(x, y)) c = blend(c, [92, 62, 42], 0.8);
  return eyesAndNose(c, x, y, side);
}
// some of the hairs on its back have dark tips. luck: from 0 to 1, another one for every hair
const tanHair = (at, normal, luck) => {
  const back = smooth(0.46, 0.52, at[1]) * smooth(0, 0.7, normal[1]) * smooth(0.37, 0.31, at[0]);
  return luck < 0.4 * back ? [70, 50, 38] : tan(at, normal);
};

const onTail = (x, y) => x < -0.3 && y > 0.42,
  onEar = (x, y) => x > 0.3 && y > 0.725,
  dusty = (c, y) => blend(c, DUST, 0.45 * smooth(0.16, 0, y));
function eyesAndNose(c, x, y, side) {
  c = blend(c, SOOT, smooth(0.0165, 0.013, Math.hypot(x - NOSE[0], y - NOSE[1])));
  return side > 0.02 ? blend(c, SOOT, smooth(0.016, 0.0125, Math.hypot(x - EYE_AT[0], y - EYE_AT[1]))) : c;
}

// The black and white one. Its black spots: the middle, how big they are along x, y and z, how soft the edge is
const BLACK = [30, 27, 26],
  RUSTY = [74, 54, 42], // black hair, bleached by the sun
  WHITE = [221, 212, 197],
  BLACK_SPOTS = [
    [[-0.1, 0.55, 0], [0.2, 0.13, 0.105], 0.05], // a saddle, further down on the left
    [[-0.06, 0.45, -0.09], [0.13, 0.11, 0.07], 0.05],
    [[-0.24, 0.5, 0], [0.12, 0.08, 0.1], 0.06],
    [[0.16, 0.45, 0.09], [0.075, 0.06, 0.05], 0.07], // two that run into each other on the right shoulder
    [[0.205, 0.41, 0.085], [0.04, 0.05, 0.05], 0.09],
    [[-0.21, 0.34, 0.09], [0.05, 0.06, 0.05], 0.08],
    [[0.33, 0.67, 0.07], [0.12, 0.085, 0.057], 0.06], // both sides of the head
    [[0.34, 0.67, -0.068], [0.115, 0.09, 0.052], 0.06],
    [[0.3, 0.63, 0], [0.06, 0.055, 0.06], 0.08],
  ];
function pied([x, y, z], [, up]) {
  const w = wavy(x, y, z);
  let dark = 0;
  for (const [at, size, soft] of BLACK_SPOTS) {
    const away = Math.hypot((x - at[0]) / size[0], (y - at[1]) / size[1], (z - at[2]) / size[2]);
    dark = Math.max(dark, smooth(1 + soft, 1 - soft, away + (x > 0.3 ? 0.06 : 0.2) * w));
  }
  if (onTail(x, y)) dark = smooth(-0.52, -0.5, x + 0.012 * w); // with a white tip
  if (onEar(x, y)) dark = 1;
  const bleached = clamp(0.28 + 0.35 * wavy(x * 0.4, y * 0.5, z * 0.4) - 0.3 * up * up, 0, 1);
  return dusty(eyesAndNose(blend(WHITE, blend(BLACK, RUSTY, bleached), dark), x, y, Math.abs(z)), y);
}

export const COATS = [
  { base: FAWN, colour: tan, hair: tanHair },
  { base: WHITE, colour: pied, hair: pied },
];

// ------------------------------------------------------------------ the picture
// A coat reaches from u = left over "long" metres, and from v = -high / 2 to high / 2. The two lie one above the other
export const SHEET = { left: -0.46, long: 1.5, high: 1.2 };
export const inPicture = (which, u, v) => [(u - SHEET.left) / SHEET.long, (which + v / SHEET.high + 0.5) / 2];

/*
  skins: a dogSkin for each dog. size: of the picture, in points. many: hairs on a square metre. fine: into how small
  pieces the skin is cut at the edges of the spots, see triangle
  rough: coarser skins of the same dogs, if they use the picture as well. Their points lie a little differently on it
*/
export function paintCoats(skins, { size, many, fine, rough }) {
  return canvas(size, size, pen => {
    const painter = new Painter(pen, size, many);
    skins.forEach((skin, which) => painter.dog(skin, which, fine, rough && rough[which]));
  });
}

const minus = (a, b) => a.map((v, i) => v - b[i]),
  half = (a, b) => a.map((v, i) => (v + b[i]) / 2),
  dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0),
  area = (a, b) => 0.5 * Math.sqrt(Math.max(0, dot(a, a) * dot(b, b) - dot(a, b) ** 2));

/*
  The skin of a dog is a net of triangles. Their corners know: at, where they are on the dog; normal, which way the skin
  faces there; flat, where they are on the coat; hair, its direction and length; colour
*/
class Painter {
  constructor(pen, size, many) {
    Object.assign(this, { pen, size, many });
    pen.lineCap = pen.lineJoin = 'round';
  }
  dog(skin, which, fine, rough) {
    const { pen, size } = this;
    this.which = which;
    this.coat = COATS[which];
    pen.save();
    pen.beginPath();
    pen.rect(0, ((1 - which) * size) / 2, size, size / 2);
    pen.clip();
    this.use(this.coat.base);
    pen.fillRect(0, 0, size, size);
    if (rough) this.skin(rough, 1);
    const hairs = this.skin(skin, fine).flatMap((triangle, n) => this.strew(triangle, n));
    hairs.sort((a, b) => a.order - b.order);
    for (const hair of hairs) this.hair(hair);
    this.spots();
    pen.restore();
  }
  // Everything but the hair. Gives back the triangles on the outside, where the hair is seen
  skin(skin, fine) {
    const { index } = skin,
      corners = Array.from({ length: skin.count }, (_, i) => this.corner(skin, i)),
      outer = [];
    // the inner side of a leg lies on the same place of the picture as its outer side. So it is painted first
    for (let f = 0; f < index.length; f += 3) {
      const triangle = [corners[index[f]], corners[index[f + 1]], corners[index[f + 2]]],
        { at, normal, colour } = triangle[0];
      if (at[1] < 0.4 && normal[2] * Math.sign(at[2]) < -0.2) this.fill(triangle, colour);
      else outer.push(triangle);
    }
    for (const triangle of outer) this.triangle(...triangle, fine);
    return outer;
  }
  corner(skin, i) {
    const three = list => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]],
      at = three(skin.position),
      normal = three(skin.normal),
      hair = three(skin.hair),
      long = Math.hypot(...hair),
      colour = long ? this.coat.colour(at, normal) : [132, 98, 86], // no hair at all: the inside of an ear
      flat = [skin.uv[i * 2], skin.uv[i * 2 + 1]];
    return { at, normal, flat, hair, long: skin.rough[i] < 0.5 ? 0 : long, colour };
  }

  // from the coat to the picture
  place(u, v) {
    const [x, y] = inPicture(this.which, u, v);
    return [x * this.size, (1 - y) * this.size];
  }
  use(colour, light = 1) {
    const [r, g, b] = colour.map(v => Math.round(clamp(v * light, 0, 255)));
    this.pen.fillStyle = this.pen.strokeStyle = `rgb(${r},${g},${b})`;
  }

  // At the edge of a spot a triangle is cut into four smaller ones, up to so many times
  triangle(a, b, c, times) {
    const far = (p, q) => Math.abs(p.colour[1] - q.colour[1]) > 18;
    if (!times || !(far(a, b) || far(b, c) || far(c, a))) {
      this.fill([a, b, c], blend(half(a.colour, b.colour), c.colour, 1 / 3));
      return;
    }
    const between = (p, q) => {
      const at = half(p.at, q.at),
        normal = half(p.normal, q.normal);
      return { at, normal, flat: half(p.flat, q.flat), colour: this.coat.colour(at, normal) };
    };
    const ab = between(a, b),
      bc = between(b, c),
      ca = between(c, a);
    this.triangle(a, ab, ca, times - 1);
    this.triangle(ab, b, bc, times - 1);
    this.triangle(ca, bc, c, times - 1);
    this.triangle(ab, bc, ca, times - 1);
  }
  fill([a, b, c], colour) {
    const { pen } = this;
    this.use(colour);
    pen.lineWidth = 1.5; // the outline closes the fine cracks between two triangles
    pen.beginPath();
    pen.moveTo(...this.place(...a.flat));
    pen.lineTo(...this.place(...b.flat));
    pen.lineTo(...this.place(...c.flat));
    pen.closePath();
    pen.fill();
    pen.stroke();
  }

  // the hairs that grow on a triangle. n: the number of the triangle
  strew([a, b, c], n) {
    const hairs = [];
    if (!a.long) return hairs;
    const e1 = minus(b.at, a.at),
      e2 = minus(c.at, a.at),
      f1 = minus(b.flat, a.flat),
      f2 = minus(c.flat, a.flat),
      way = onto(a.hair, e1, e2, f1, f2),
      dense = clamp(0.008 / a.long, 1, 2.5), // short hairs cover less, so there are more of them
      many = area(e1, e2) * this.many * dense + hash(n + 0.5);
    for (let i = 1; i <= many; i++) {
      const seed = n * 1.37 + i * 17.13;
      let p = hash(seed),
        q = hash(seed + 0.31);
      if (p + q > 1) [p, q] = [1 - p, 1 - q];
      const inside = (from, one, two) => from.map((v, k) => v + one[k] * p + two[k] * q);
      hairs.push({
        seed,
        order: hash(seed + 0.51),
        from: inside(a.flat, f1, f2),
        way,
        colour: this.coat.hair(inside(a.at, e1, e2), a.normal, hash(seed + 0.71)),
      });
    }
    return hairs;
  }
  hair({ from: [u, v], way, colour, seed }) {
    const { pen } = this,
      long = 0.6 + 0.6 * hash(seed + 0.1),
      du = way[0] * long + 0.004 * (hash(seed + 0.2) - 0.5),
      dv = way[1] * long + 0.004 * (hash(seed + 0.3) - 0.5);
    this.use(colour, 0.8 + 0.4 * hash(seed + 0.4));
    pen.globalAlpha = 0.7;
    pen.lineWidth = Math.max(1, this.size * 0.0009);
    pen.beginPath();
    pen.moveTo(...this.place(u, v));
    pen.lineTo(...this.place(u + du, v + dv));
    pen.stroke();
    pen.globalAlpha = 1;
  }

  // everything without fur: eyes, mouth, tongue, teeth and the inside of the ears
  spots() {
    const box = ([u, v], colour) => {
      const [x0, y0] = this.place(u - 0.036, v + 0.055),
        [x1, y1] = this.place(u + 0.036, v - 0.055);
      this.use(colour);
      this.pen.fillRect(x0, y0, x1 - x0, y1 - y0);
    };
    box(SPOTS.mouth, [92, 40, 40]);
    box(SPOTS.tongue, [206, 112, 112]);
    box(SPOTS.tooth, [232, 222, 200]);
    box(SPOTS.eye, [22, 15, 12]);
    this.disc(0.027, [66, 39, 22]); // the iris
    this.disc(0.021, [98, 60, 31], 0, -0.005);
    this.disc(0.0165, [10, 8, 8]); // the pupil
    this.disc(0.0055, [235, 238, 240], 0.009, 0.013); // the sky in it
    this.fluff();
  }
  disc(r, colour, x = 0, y = 0) {
    const [u, v] = SPOTS.eye,
      [cx, cy] = this.place(u + x, v + y),
      [ex, ey] = this.place(u + x + r, v + y + r);
    this.use(colour);
    this.pen.beginPath();
    this.pen.ellipse(cx, cy, Math.abs(ex - cx), Math.abs(ey - cy), 0, 0, TAU);
    this.pen.fill();
  }
  // short hair at both edges of an ear
  fluff() {
    const [u, v] = SPOTS.earInside,
      { pen } = this;
    pen.lineWidth = Math.max(1, this.size * 0.0007);
    for (let i = 0; i < 260; i++) {
      const side = i % 2 ? 1 : -1,
        along = 0.1 * hash(i + 0.4),
        long = 0.008 + 0.014 * hash(i + 0.8);
      this.use([196, 172, 146], 0.7 + 0.4 * hash(i + 0.2));
      pen.beginPath();
      pen.moveTo(...this.place(u + along, v + side * 0.041));
      pen.lineTo(...this.place(u + along + long * 0.8, v + side * (0.041 - long)));
      pen.stroke();
    }
  }
}

// A direction d on a triangle with the edges e1 and e2, as a direction on the flat coat, where these edges are f1 and f2
function onto(d, e1, e2, f1, f2) {
  const a = dot(e1, e1),
    b = dot(e1, e2),
    c = dot(e2, e2),
    p = dot(d, e1),
    q = dot(d, e2),
    all = a * c - b * b || 1e-12,
    k1 = (p * c - q * b) / all, // d is k1 times the first edge and k2 times the second one
    k2 = (q * a - p * b) / all;
  return f1.map((v, i) => clamp(v * k1 + f2[i] * k2, -0.03, 0.03));
}
