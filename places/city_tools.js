/*
  city_tools.js: the tools with which the old city is built.

    Sheet    one big sheet of paper with all painted pictures on it: walls, shutters, signs, shelves full of goods.
             Everything in the city looks at this one sheet, so one material is enough, and a house is drawn in one go
    Model    something made of flat pieces and simple round ones. Every piece says which picture it shows, its colour,
             how rough it is, and how much light gets there
    (Everything that stands there only once is laid out in strips: strip.js)

  In a model x runs along the front of the house, y is up, and z comes out of the wall towards the road. An outline, a
  pipe or a rope is one flat list of numbers, which is cut into its points by points().
*/
import * as THREE from '../three.module.min.js';
import { dusty } from '../air.js';
import { photo, sway } from '../kit.js';
import { TAU, lerp } from '../sums.js';

// points(2, [1, 2, 3, 4]) is [[1, 2], [3, 4]]
export const points = (n, list) =>
  Array.from({ length: list.length / n }, (_, i) => list.slice(i * n, i * n + n));

// ------------------------------------------------------------------ the sheet
const SMALLER = 0.5; // the pictures of a phone are this much smaller

export class Sheet {
  constructor(wide, high, phone) {
    Object.assign(this, { wide, high, phone, cells: {}, shelves: [], used: 0 });
    if (phone) return;
    this.paper = paperOf(wide, high);
    this.pen = this.paper.getContext('2d');
    this.material = everything(textureOf(this.paper));
  }
  has(name) {
    return name in this.cells;
  }
  /*
    Paint one more picture, w by h dots: draw(g, w, h). A phone keeps every picture on a paper of its own, because
    phone.js packs them itself. On a laptop they lie side by side on the big sheet, with a rim of 3 dots around them,
    so that no neighbour shines through from far away.
  */
  add(name, w, h, draw) {
    if (this.phone) {
      const paper = paperOf(Math.round(w * SMALLER), Math.round(h * SMALLER)),
        g = paper.getContext('2d');
      g.scale(paper.width / w, paper.height / h);
      draw(g, w, h);
      const material = new THREE.MeshStandardMaterial({ map: textureOf(paper), vertexColors: true });
      material.userData.wind = WIND; // see sway() in kit.js
      return (this.cells[name] = { material, u: 0, v: 0, w: 1, h: 1 });
    }
    const rim = 3,
      W = w + 2 * rim,
      H = h + 2 * rim;
    const spot = this.shelf(W, H),
      x = spot.x + rim,
      y = spot.y + rim,
      g = this.pen;
    g.save();
    g.beginPath();
    g.rect(spot.x, spot.y, W, H);
    g.clip();
    g.translate(x, y);
    draw(g, w, h);
    g.restore();
    return (this.cells[name] = {
      material: this.material,
      u: x / this.wide,
      v: 1 - (y + h) / this.high,
      w: w / this.wide,
      h: h / this.high,
    });
  }
  // The pictures stand on shelves, like books. This finds the shelf that fits best, or puts up a new one below
  shelf(w, h) {
    let best = null;
    for (const s of this.shelves)
      if (s.high >= h && s.x + w <= this.wide && (!best || s.high < best.high)) best = s;
    if (!best || best.high > h * 1.6) {
      const next = { x: 0, y: this.used, high: h };
      if (this.used + h <= this.high) {
        this.shelves.push((best = next));
        this.used += h;
      } else if (!best) throw new Error('the sheet is full');
    }
    best.x += w;
    return { x: best.x - w, y: best.y };
  }
}
function paperOf(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function textureOf(paper) {
  const t = new THREE.CanvasTexture(paper);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const WIND = 0.1; // metres that the loosest cloth moves
// the material of a laptop for everything in the city. How rough and how much of a metal a piece is comes along with
// its points (aFinish), and so does how loose it hangs in the wind (aLoose). Plaster also gets the relief of a real
// wall: uv1 counts metres there, and stands still elsewhere
function everything(map) {
  const relief = photo('plaster_white_normal.webp', { data: true, repeat: [0.5, 0.5] });
  relief.channel = 1;
  const material = new THREE.MeshStandardMaterial({
    map,
    vertexColors: true,
    normalMap: relief,
    normalScale: new THREE.Vector2(1.6, 1.6),
  });
  material.shadowSide = THREE.DoubleSide;
  return dusty(
    sway(material, WIND, true, [
      [
        ['#include <common>', 'attribute vec2 aFinish; varying vec2 vFinish;'],
        ['#include <begin_vertex>', 'vFinish = aFinish;'],
      ],
      [
        ['#include <common>', 'varying vec2 vFinish;'],
        ['#include <roughnessmap_fragment>', 'roughnessFactor = vFinish.x;'],
        ['#include <metalnessmap_fragment>', 'metalnessFactor = vFinish.y;'],
      ],
    ]),
  );
}

// ------------------------------------------------------------------ what can be seen
// where the camera can be, as seen from any point of the street: from far behind it up to beside it, and up to the height
// at which the rocket flies. [metres behind, to the side]: from far away it is more to the side, because the road winds
const EYES = points(2, [-100, -9, -100, 9, 0, -4, 0, 4]).flatMap(([x, z]) => [0.5, 16].map(y => [x, y, z]));
const EDGE_ON = 0.04; // so flat that it is only a line: the sine of the angle at which one sees it
// Whether anybody can see the front of a triangle. at: a list of numbers, x, y and z of one point after the other; a, b, c:
// where the three points begin in it. This is asked a hundred thousand times, so it makes no small lists on the way
function canBeSeen(at, a, b, c) {
  const sx = at[b] - at[a],
    sy = at[b + 1] - at[a + 1],
    sz = at[b + 2] - at[a + 2],
    tx = at[c] - at[a],
    ty = at[c + 1] - at[a + 1],
    tz = at[c + 2] - at[a + 2];
  const nx = sy * tz - sz * ty, // the way it faces
    ny = sz * tx - sx * tz,
    nz = sx * ty - sy * tx,
    least = EDGE_ON * Math.sqrt(nx * nx + ny * ny + nz * nz);
  for (const [x, eyeY, eyeZ] of EYES) {
    const y = eyeY - at[a + 1],
      z = eyeZ - at[a + 2];
    if (nx * x + ny * y + nz * z > least * Math.sqrt(x * x + y * y + z * z)) return true;
  }
  return false;
}
const SIZES = { at: 3, face: 3, uv: 2, metres: 2, colour: 3, finish: 2, loose: 1 }; // numbers for each point of a bag
// a copy of a bag with only these corners, and only the points they need
function onlyUsed(bag, corners) {
  const points = [], // the old numbers of the points that are needed
    number = new Int32Array(bag.at.length / 3).fill(-1); // old number of a point => its new one
  const kept = {
    corners: corners.map(c => {
      if (number[c] < 0) number[c] = points.push(c) - 1;
      return number[c];
    }),
  };
  for (const name in SIZES) {
    const size = SIZES[name],
      from = bag[name],
      to = (kept[name] = []);
    for (const p of points) for (let k = p * size; k < (p + 1) * size; k++) to.push(from[k]);
  }
  return kept;
}

// ------------------------------------------------------------------ models
const colours = new Map(); // 0xrrggbb => how much red, green and blue light
function light(hex) {
  if (!colours.has(hex)) colours.set(hex, new THREE.Color(hex).toArray());
  return colours.get(hex);
}
const PLAIN = { cell: 'plain', tint: 0xffffff, rough: 0.9, metal: 0, shade: 1, loose: 0, relief: false };
const two = v => (v.length ? v : [v, v]); // one number for the whole piece, or [lower edge, upper edge]
export const ALL = [0, 0, 1, 1]; // the whole picture
export const FAR = 0,
  SIMPLE = 1,
  FINE = 2; // how much detail: a distant house, a house on a phone, a house on a laptop

export class Model {
  constructor(sheet, detail = FINE) {
    Object.assign(this, { sheet, detail, bags: new Map(), place: null });
  }
  get fine() {
    return this.detail === FINE;
  }
  get far() {
    return this.detail === FAR;
  }
  bag(material) {
    if (!this.bags.has(material))
      this.bags.set(material, {
        at: [],
        face: [],
        uv: [],
        metres: [],
        colour: [],
        finish: [],
        loose: [],
        corners: [],
      });
    return this.bags.get(material);
  }
  // one corner of a piece: where, which way it faces, where on the picture, and how much light gets there
  corner(bag, cell, look, p, n, u, v, shade, loose = 0) {
    let [x, y, z] = p,
      [nx, ny, nz] = n;
    if (this.place) {
      const e = this.place.elements;
      [x, y, z] = [0, 1, 2].map(i => e[i] * p[0] + e[4 + i] * p[1] + e[8 + i] * p[2] + e[12 + i]);
      [nx, ny, nz] = [0, 1, 2].map(i => e[i] * n[0] + e[4 + i] * n[1] + e[8 + i] * n[2]);
    }
    const t = light(look.tint);
    bag.at.push(x, y, z);
    bag.face.push(nx, ny, nz);
    bag.uv.push(cell.u + cell.w * u, cell.v + cell.h * v);
    bag.metres.push(look.relief ? x + z : 0, look.relief ? y : 0);
    bag.colour.push(t[0] * shade, t[1] * shade, t[2] * shade);
    bag.finish.push(look.rough, look.metal);
    bag.loose.push(loose);
  }
  /*
    A flat piece with four corners, against the clock when you look at its front: low left, low right, high right,
    high left. crop: the part of the picture it shows, [left, bottom, right, top] from 0 to 1; [0, 0, 3, 1] shows it
    three times side by side. look.shade: how much light gets there; [low, high] if it is darker at one end
  */
  quad(a, b, c, d, how = {}, crop = ALL) {
    if (crop[2] - crop[0] > 1.01) return this.repeated(a, b, c, d, how, crop);
    const look = { ...PLAIN, ...how },
      cell = this.sheet.cells[look.cell],
      bag = this.bag(cell.material),
      from = bag.at.length / 3,
      [low, high] = two(look.shade),
      [l, h] = two(look.loose);
    const s = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      t = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    const n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]],
      long = Math.hypot(...n) || 1;
    for (let i = 0; i < 3; i++) n[i] /= long;
    this.corner(bag, cell, look, a, n, crop[0], crop[1], low, l);
    this.corner(bag, cell, look, b, n, crop[2], crop[1], low, l);
    this.corner(bag, cell, look, c, n, crop[2], crop[3], high, h);
    this.corner(bag, cell, look, d, n, crop[0], crop[3], high, h);
    bag.corners.push(from, from + 1, from + 2, from, from + 2, from + 3);
    return this;
  }
  // On the sheet another picture begins where this one ends, so what is repeated has to be laid down piece by piece
  repeated(a, b, c, d, how, [, low, right, high]) {
    const times = this.far ? 1 : right, // from afar once is enough
      between = (p, q, t) => p.map((v, i) => lerp(v, q[i], t));
    for (let i = 0; i < times; i++) {
      const [s, t] = [i / times, Math.min((i + 1) / times, 1)],
        crop = [0, low, Math.min(times - i, 1), high];
      this.quad(between(a, b, s), between(a, b, t), between(d, c, t), between(d, c, s), how, crop);
    }
    return this;
  }
  // an upright rectangle that looks at the road
  pane(x0, x1, y0, y1, z, how, crop) {
    return this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], how, crop);
  }
  /*
    A box. faces: the ones that can be seen: f front, k back, l left, r right, t top, b bottom. The picture is laid over
    the front and the back; the narrow sides continue the colours at its edge
  */
  block(x0, x1, y0, y1, z0, z1, how = {}, faces = 'flrtb', crop = ALL) {
    const [u0, v0, u1, v1] = crop,
      e = (u1 - u0) * 0.06,
      f = (v1 - v0) * 0.06,
      dim = (k, o = how.shade ?? 1) => ({ ...how, shade: (o.length ? (o[0] + o[1]) / 2 : o) * k });
    for (const face of faces) {
      if (face === 'f') this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], how, crop);
      if (face === 'k') this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], how, crop);
      if (face === 'l')
        this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], how, [u0, v0, u0 + e, v1]);
      if (face === 'r')
        this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], how, [u1 - e, v0, u1, v1]);
      if (face === 't')
        this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], how, [u0, v1 - f, u1, v1]);
      if (face === 'b')
        this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], dim(0.55), [u0, v0, u1, v0 + f]);
    }
    return this;
  }
  // a square post around (x, z). half: half its width
  pillar(x, z, half, y0, y1, how, faces = 'fklr') {
    return this.block(x - half, x + half, y0, y1, z - half, z + half, how, faces);
  }
  // a wall that lies in the plane z, with holes in it: [[x0, x1, y0, y1], ...]. The picture covers the whole wall
  wall(x0, x1, y0, y1, z, holes, how) {
    const cuts = [...new Set([x0, x1, ...holes.flatMap(h => [h[0], h[1]])])].sort((a, b) => a - b),
      u = x => (x - x0) / (x1 - x0),
      v = y => (y - y0) / (y1 - y0);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [a, b] = [cuts[i], cuts[i + 1]],
        here = holes.filter(h => h[0] < b - 1e-6 && h[1] > a + 1e-6).sort((p, q) => p[2] - q[2]);
      let y = y0;
      for (const top of [...here, null]) {
        const to = top ? top[2] : y1;
        if (to > y + 1e-6) this.pane(a, b, y, to, z, how, [u(a), v(y), u(b), v(to)]);
        if (top) y = top[3];
      }
    }
    return this;
  }
  // a long piece with the same outline all along x: a beam, a ledge, an awning. line: [y, z, y, z, ...] from the wall
  // outwards and down. shades: how much light gets to each piece of the line
  moulding(x0, x1, line, how = {}, shades = [], ends = true) {
    const at = points(2, line),
      n = at.length - 1;
    for (let i = 0; i < n; i++) {
      const [ya, za] = at[i],
        [yb, zb] = at[i + 1];
      this.quad(
        [x0, yb, zb],
        [x1, yb, zb],
        [x1, ya, za],
        [x0, ya, za],
        { ...how, shade: shades[i] ?? how.shade ?? 1 },
        [0, 1 - (i + 1) / n, 1, 1 - i / n],
      );
    }
    if (ends)
      for (const x of [x0, x1])
        for (let i = 1; i < n; i++) {
          const p = [at[0], at[i], at[i + 1]].map(([y, z]) => [x, y, z]);
          if (x === x1) p.reverse();
          this.quad(p[2], p[1], p[0], p[0], { ...how, shade: 0.85 }, [0.1, 0.4, 0.2, 0.6]);
        }
    return this;
  }
  // something turned on a lathe, upright at (x, z). line: [radius, y, radius, y, ...] from the bottom up. shades: how much
  // light gets to each of its points. how.around: how often the picture goes round it, every other time mirrored
  turned(x, z, line, sides, how = {}, shades = [], start = 0) {
    const ring = ([r, y], j) => {
      const a = start + (j / sides) * TAU;
      return [x + Math.cos(a) * r, y, z - Math.sin(a) * r];
    };
    const look = { ...PLAIN, ...how },
      cell = this.sheet.cells[look.cell],
      bag = this.bag(cell.material),
      at = points(2, line);
    for (let i = 0; i + 1 < at.length; i++) {
      const tilt = Math.atan2(at[i][0] - at[i + 1][0], at[i + 1][1] - at[i][1]),
        from = bag.at.length / 3,
        shade = shades[i] ?? two(look.shade)[0],
        next = shades[i + 1] ?? shade;
      for (let j = 0; j <= sides; j++) {
        const a = start + (j / sides) * TAU,
          n = [Math.cos(a) * Math.cos(tilt), Math.sin(tilt), -Math.sin(a) * Math.cos(tilt)],
          turns = (j / sides) * (how.around || 1),
          u = 1 - Math.abs(1 - (turns % 2));
        this.corner(bag, cell, look, ring(at[i], j), n, u, i / (at.length - 1), shade);
        this.corner(bag, cell, look, ring(at[i + 1], j), n, u, (i + 1) / (at.length - 1), next);
      }
      for (let j = 0; j < sides; j++) {
        const a = from + j * 2;
        bag.corners.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    return this;
  }
  // a wire, a pipe, a rope along a line [x, y, z, x, y, z, ...]. thick: its radius
  pipe(line, thick, sides, how = {}) {
    const at = points(3, line),
      last = at[at.length - 1],
      lies = Math.abs(at[0][1] - last[1]) < Math.abs(at[0][0] - last[0]) + Math.abs(at[0][2] - last[2]),
      up = new THREE.Vector3(...(lies ? [0, 1, 0] : [1, 0, 0]));
    for (let i = 0; i + 1 < at.length; i++) {
      const [p, q] = [at[i], at[i + 1]],
        along = new THREE.Vector3(...q).sub(new THREE.Vector3(...p)).normalize(),
        a = along.clone().cross(up).normalize(), // two directions across the pipe
        b = a.clone().cross(along);
      const rim = ([x, y, z], s) => {
        const t = (s / sides) * TAU,
          c = Math.cos(t) * thick,
          n = Math.sin(t) * thick;
        return [x + a.x * c + b.x * n, y + a.y * c + b.y * n, z + a.z * c + b.z * n];
      };
      for (let s = 0; s < sides; s++) this.quad(rim(p, s + 1), rim(p, s), rim(q, s), rim(q, s + 1), how);
    }
    return this;
  }
  // one of three.js's own shapes
  shape(g, how = {}) {
    const look = { ...PLAIN, ...how },
      cell = this.sheet.cells[look.cell],
      bag = this.bag(cell.material),
      from = bag.at.length / 3,
      { position: p, normal: n, uv } = g.attributes,
      [low, high] = two(look.shade),
      wide = Math.max(1, ...uv.array.filter((_, i) => i % 2 === 0)), // the picture lies once around the whole shape
      long = Math.max(1, ...uv.array.filter((_, i) => i % 2));
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    for (let i = 0; i < p.count; i++) {
      const at = [p.getX(i), p.getY(i), p.getZ(i)],
        k = (at[1] - min.y) / (max.y - min.y || 1);
      this.corner(
        bag,
        cell,
        look,
        at,
        [n.getX(i), n.getY(i), n.getZ(i)],
        uv.getX(i) / wide,
        uv.getY(i) / long,
        low + (high - low) * k,
      );
    }
    for (let i = 0; i < (g.index ? g.index.count : p.count); i++)
      bag.corners.push(from + (g.index ? g.index.getX(i) : i));
    return this;
  }
  // everything that work() adds is moved to (x, y, z) and turned: turn round an upright line, tip forwards, lean sideways
  at(x, y, z, turn, work, { size = 1, tip = 0, lean = 0 } = {}) {
    const before = this.place,
      m = new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, turn, lean, 'YXZ')),
        new THREE.Vector3(size, size, size),
      );
    this.place = before ? before.clone().multiply(m) : m;
    work();
    this.place = before;
    return this;
  }
  // a copy of another model, put where matrix says, its colours multiplied by tint
  paste(other, matrix, tint = [1, 1, 1]) {
    const N = new THREE.Matrix3().getNormalMatrix(matrix),
      v = new THREE.Vector3();
    for (const [material, b] of other.bags) {
      const bag = this.bag(material),
        from = bag.at.length / 3;
      for (let i = 0; i < b.at.length; i += 3) {
        v.fromArray(b.at, i).applyMatrix4(matrix);
        bag.at.push(v.x, v.y, v.z);
        v.fromArray(b.face, i).applyMatrix3(N).normalize();
        bag.face.push(v.x, v.y, v.z);
        for (let k = 0; k < 3; k++) bag.colour.push(b.colour[i + k] * tint[k]);
      }
      for (const name of ['uv', 'metres', 'finish', 'loose']) for (const q of b[name]) bag[name].push(q);
      for (const c of b.corners) bag.corners.push(from + c);
    }
  }
  /*
    Leaves out all that the rider can never see. He always looks ahead, and stays over the road: so nobody sees what
    faces the far end of the street or the houses behind, nor the lower side of what lies low. Only for things that throw
    no shadow, because it takes the hidden sides as well
  */
  trim() {
    for (const [material, b] of this.bags) {
      const corners = [];
      for (let i = 0; i < b.corners.length; i += 3) {
        const [p, q, r] = [b.corners[i], b.corners[i + 1], b.corners[i + 2]];
        if (canBeSeen(b.at, p * 3, q * 3, r * 3)) corners.push(p, q, r);
      }
      this.bags.set(material, onlyUsed(b, corners));
    }
    return this;
  }
  // [[shape, material], ...], ready for kit.scatter
  parts() {
    const list = [];
    for (const [material, b] of this.bags) {
      if (!b.corners.length) continue;
      const g = new THREE.BufferGeometry(),
        set = (name, values, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(values, n));
      set('position', b.at, 3);
      set('normal', b.face, 3);
      set('uv', b.uv, 2);
      if (!this.sheet.phone) set('uv1', b.metres, 2);
      set('color', b.colour, 3);
      set('aFinish', b.finish, 2);
      set('aLoose', b.loose, 1);
      g.setIndex(b.corners);
      list.push([g, material]);
    }
    return list;
  }
}
