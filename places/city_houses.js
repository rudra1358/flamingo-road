/*
  city_houses.js: the houses of the old city.

  A house is put together from two halves: a shop or an entrance at street level, and one to three storeys on top of it.
  Both halves come in several kinds and in three widths, so a few of them make many different houses.

    House    a Model (see city_tools.js) that knows the pieces of a house: window, balcony, bracket, ledge, shop ...
    UPPER    the storeys: ten kinds
    GROUND   what is at street level: nine kinds

  Every half is built twice: with all its pieces (FINE for laptops, SIMPLE for phones), and as a painted box (FAR).
  x = 0 is the middle of the front, y = 0 its lower edge, and z = 0 the wall of the ground floor.
*/
import { ALL, Model, points } from './city_tools.js';
import { masonry, plaster } from './city_paint.js';
import { TAU } from '../sums.js';

const NARROW = 4.2,
  MIDDLE = 5.4,
  WIDE = 6.6; // the three widths of a house, metres
const DEEP = 8; // how far a house reaches back
const DOTS = 74; // dots per metre on the pictures of walls

// paint on wood and iron
const GREEN = 0x6aa27f,
  BLUE = 0x5b90bd,
  TEAK = 0x9a6a42,
  MAROON = 0x96463a,
  AQUA = 0x5fb3ab,
  CREAM = 0xe9dcbc,
  IRON = 0x4a4f52;

// the outline of a column: how often as thick as its radius, and how far up, from 0 to 1
const COLUMN = [1.35, 0.05, 0.9, 0.1, 1.15, 0.16, 0.95, 0.3, 0.82, 0.72, 1.2, 0.8, 0.9, 0.84, 1.5, 0.97];

class House extends Model {
  constructor(sheet, detail, photos) {
    super(sheet, detail);
    this.photos = photos;
  }

  // ---------------------------------------------------------------- walls
  /*
    The front wall of a half, from x0 to x1 and y0 to y1, in the plane z, with its windows. It has a picture of its own,
    with streaks of water below every window. of: see plaster() in city_paint.js, or { bricks: 'brick', ... }
  */
  front(name, [x0, x1, y0, y1], z, windows, of) {
    const wide = x1 - x0,
      high = y1 - y0;
    if (!this.sheet.has(name)) {
      const ledges = windows.filter(w => w.ledge !== false).map(w => [w.x - w.w / 2 - x0, w.y - y0, w.w]),
        painter = of.bricks
          ? masonry(this.photos, of.bricks, { wide, tile: 2, ...of, ledges })
          : plaster(this.photos, { wide, ...of, ledges });
      this.sheet.add(name, Math.round(wide * DOTS), Math.round(high * DOTS), painter);
    }
    this.skin = { x0, y0, wide, high, z, look: { cell: name, relief: true } };
    const holes = this.far ? [] : windows.map(w => [w.x - w.w / 2, w.x + w.w / 2, w.y, w.y + w.h]);
    this.wall(x0, x1, y0, y1, z, holes, this.skin.look);
    for (const w of windows) this.window(w, z);
  }
  // a piece of the front wall with any four corners, each of them [x, y]
  patch(a, b, c, d) {
    const { x0, y0, wide, high, z, look } = this.skin;
    const crop = [(a[0] - x0) / wide, (a[1] - y0) / high, (b[0] - x0) / wide, (d[1] - y0) / high];
    this.quad(...[a, b, c, d].map(([x, y]) => [x, y, z]), look, crop);
  }
  // the side walls. The picture is laid on top of itself again and again, every other time mirrored
  body(w, y0, y1, z, cell, tint) {
    const look = { cell, tint, relief: true, shade: [0.84, 1] },
      n = this.far ? 1 : Math.max(1, Math.round((y1 - y0) / 5));
    for (let i = 0; i < n; i++) {
      const [a, b] = [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n],
        [x, back] = [w / 2, z - DEEP],
        crop = i % 2 ? [1, 0, 0, 1] : ALL;
      this.quad([x, a, z], [x, a, back], [x, b, back], [x, b, z], look, crop);
      this.quad([-x, a, back], [-x, a, z], [-x, b, z], [-x, b, back], look, crop);
    }
  }
  // a flat roof with a low wall around it
  terrace(w, y, z, { tint = 0xd9cbb4, high = 0.8, cell = 'concrete' } = {}) {
    const x = w / 2,
      look = { cell, tint };
    this.quad([-x, y, z], [x, y, z], [x, y, z - DEEP], [-x, y, z - DEEP], {
      cell: 'concrete',
      tint: 0xb5a792,
      shade: 0.8,
    });
    this.block(-x, x, y - 0.1, y + high, z - 0.14, z, look, this.far ? 'ft' : 'fkt', [0, 0.05, 1, 0.35]);
    this.block(-x, -x + 0.14, y, y + high, z - DEEP, z - 0.14, look, 'lrt');
    this.block(x - 0.14, x, y, y + high, z - DEEP, z - 0.14, look, 'lrt');
    if (!this.far)
      this.block(
        -x - 0.05,
        x + 0.05,
        y + high,
        y + high + 0.08,
        z - 0.2,
        z + 0.07,
        { cell: 'concrete', tint: 0xe4d8c2 },
        'fkt',
      );
  }

  // ---------------------------------------------------------------- openings
  // the four inner sides of a hole in the wall: light at the outer edge, dark inside
  hole(x0, x1, y0, y1, z, deep, tint = 0xcbbda4) {
    const look = { cell: 'concrete', tint, shade: [0.8, 0.34] },
      b = z - deep;
    this.quad([x0, y1, z], [x0, y0, z], [x0, y0, b], [x0, y1, b], look);
    this.quad([x1, y0, z], [x1, y1, z], [x1, y1, b], [x1, y0, b], look);
    this.quad([x1, y1, z], [x0, y1, z], [x0, y1, b], [x1, y1, b], { ...look, shade: [0.5, 0.2] });
    this.quad([x0, y0, z], [x1, y0, z], [x1, y0, b], [x0, y0, b], look);
  }
  /*
    A window: { x, y, w, h, ... }, x its middle and y its lower edge.
      leaf, tint   what the shutters look like, and their colour       open    how far each one stands open, in radians
      hood         a ledge above it, against sun and rain              arch    true: round at the top
      bars         true: iron bars                                     room    which dark room is behind it
  */
  window(window, z) {
    const { x, y, w, h, leaf = 'louvre', tint = GREEN, open = [2.5, 1.9], room = 0, arch, bars } = window,
      { ledge = true, hood = 'slab' } = window,
      [x0, x1, y1] = [x - w / 2, x + w / 2, y + h],
      deep = 0.22;
    if (this.far) this.pane(x0 - 0.1, x1 + 0.1, y, y1, z + 0.08, { cell: 'window', tint });
    else {
      this.hole(x0, x1, y, y1, z, deep);
      this.pane(x0, x1, y, y1, z - deep, { cell: 'room' + (room % 3), rough: 0.1 });
      if (arch) this.archFill(x0, x1, y1 - w / 2, w / 2);
      this.shutters(x0, x1, y, arch ? y1 - w * 0.36 : y1, z, open, { cell: leaf, tint, rough: 0.7 });
      if (bars) this.bars(x0, x1, y, y1, z - 0.05);
      if (this.fine) this.frame(x0, x1, y, y1, z - 0.09, tint);
    }
    if (ledge)
      this.block(
        x0 - 0.09,
        x1 + 0.09,
        y - 0.09,
        y,
        z,
        z + 0.12,
        { cell: 'concrete', tint: 0xded1ba },
        this.far ? 'ft' : 'flrtb',
      );
    const slab = [y1 + 0.24, z, y1 + 0.13, z + 0.46, y1 + 0.07, z + 0.46, y1 + 0.13, z];
    if (hood === 'slab')
      this.moulding(x0 - 0.16, x1 + 0.16, slab, { cell: 'concrete', tint: 0xd6c7ae }, [1, 0.9, 0.5]);
    if (hood === 'gable' && !this.far) this.gable(x0 - 0.12, x1 + 0.12, y1 + 0.08, z);
  }
  shutters(x0, x1, y0, y1, z, open, look) {
    const w = (x1 - x0) / 2,
      faces = this.fine ? 'fklrt' : 'fk';
    this.at(x0, y0, z + 0.02, -open[0], () =>
      this.block(0, w, 0, y1 - y0, 0, this.fine ? 0.035 : 0, look, faces),
    );
    this.at(x1, y0, z + 0.02, open[1], () =>
      this.block(-w, 0, 0, y1 - y0, 0, this.fine ? 0.035 : 0, look, faces),
    );
  }
  frame(x0, x1, y0, y1, z, tint) {
    const t = 0.055,
      look = { cell: 'wood', tint, shade: 0.75 };
    this.block(x0, x0 + t, y0, y1, z - 0.04, z, look, 'fr');
    this.block(x1 - t, x1, y0, y1, z - 0.04, z, look, 'fl');
    this.block(x0 + t, x1 - t, y1 - t, y1, z - 0.04, z, look, 'fb');
    this.block(x0 + t, x1 - t, y1 - (y1 - y0) * 0.3, y1 - (y1 - y0) * 0.3 + t, z - 0.04, z, look, 'ft');
  }
  bars(x0, x1, y0, y1, z) {
    const look = { tint: IRON, rough: 0.6, shade: 0.8 },
      n = Math.round((x1 - x0) / (this.fine ? 0.12 : 0.24));
    for (let i = 1; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      this.block(x - 0.01, x + 0.01, y0, y1, z - 0.01, z + 0.01, look, this.fine ? 'flr' : 'f');
    }
    for (const k of [0.33, 0.66])
      this.block(x0, x1, y0 + (y1 - y0) * k, y0 + (y1 - y0) * k + 0.025, z, z + 0.015, look, 'f');
  }
  // fills the upper corners of a hole so that it becomes a round arch. (y: where the arch begins, r: its radius)
  archFill(x0, x1, y, r) {
    const n = this.fine ? 8 : 4,
      mid = (x0 + x1) / 2,
      top = y + r,
      at = i => {
        const a = Math.PI - (i / n) * Math.PI;
        return [mid + Math.cos(a) * r, y + Math.sin(a) * r];
      };
    const { z } = this.skin,
      inside = { cell: 'concrete', tint: 0xcbbda4, shade: [0.6, 0.25] };
    for (let i = 0; i < n; i++) {
      const [p, q] = [at(i), at(i + 1)];
      this.patch(p, q, [q[0], top], [p[0], top]);
      this.quad([...q, z], [...p, z], [...p, z - 0.22], [...q, z - 0.22], inside);
    }
  }
  // a small pointed roof of stucco over a window
  gable(x0, x1, y, z) {
    const mid = (x0 + x1) / 2,
      look = { cell: 'concrete', tint: 0xe6dac4 },
      h = (x1 - x0) * 0.26;
    this.block(x0, x1, y, y + 0.07, z, z + 0.16, look, 'flrb');
    this.quad([x0, y + 0.07, z + 0.16], [mid, y + h, z + 0.16], [mid, y + h, z], [x0, y + 0.07, z], look);
    this.quad([mid, y + h, z + 0.16], [x1, y + 0.07, z + 0.16], [x1, y + 0.07, z], [mid, y + h, z], look);
    this.quad(
      [x0, y + 0.07, z + 0.15],
      [x1, y + 0.07, z + 0.15],
      [mid, y + h, z + 0.15],
      [mid, y + h, z + 0.15],
      { ...look, shade: 0.7 },
    );
  }

  // ---------------------------------------------------------------- what sticks out of the wall
  // a ledge all along the front, at y, sticking out by deep
  ledge(x0, x1, y, z, deep = 0.18, high = 0.2, tint = 0xe2d6c0, cell = 'lime') {
    // the outline for a ledge that is one metre high and one metre deep
    const line = this.fine
        ? [1, 0, 1, 1, 0.72, 1, 0.6, 0.8, 0.25, 0.45, 0, 0.3, 0, 0]
        : [1, 0, 1, 1, 0.65, 1, 0, 0.25],
      fit = line.map((v, i) => (i % 2 ? z + deep * v : y + high * v));
    this.moulding(x0, x1, fit, { cell, tint }, [1, 1, 0.8, 0.65, 0.55, 0.45]);
  }
  // little blocks in a row under a ledge
  teeth(x0, x1, y, z, tint) {
    if (!this.fine) return;
    const n = Math.round((x1 - x0) / 0.22);
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
      this.block(x - 0.05, x + 0.05, y - 0.11, y, z, z + 0.1, { cell: 'lime', tint, shade: 0.8 }, 'flrb');
    }
  }
  // a carved bracket under something heavy: deep out of the wall and high up it
  bracket(x, y, z, deep, high, look = { cell: 'wood', tint: TEAK }) {
    // its outline from the wall to its tip, for a bracket that is one metre high and one metre deep
    const line = this.fine
        ? [-1, 0.03, -0.86, 0.12, -0.62, 0.11, -0.45, 0.3, -0.3, 0.62, -0.24, 0.9, -0.05, 1, 0, 1]
        : [-1, 0.04, -0.4, 0.35, 0, 1],
      at = points(2, line).map(([up, out]) => [y + high * up, z + deep * out]),
      [left, right] = [x - 0.065, x + 0.065];
    for (let i = 0; i + 1 < at.length; i++) {
      const [p, q] = [at[i], at[i + 1]],
        shaded = { ...look, shade: 0.5 + (0.35 * i) / at.length };
      this.quad([left, ...p], [right, ...p], [right, ...q], [left, ...q], shaded);
      this.quad([right, ...p], [right, p[0], z], [right, q[0], z], [right, ...q], shaded);
      this.quad([left, p[0], z], [left, ...p], [left, ...q], [left, q[0], z], shaded);
    }
  }
  brackets(x0, x1, y, z, deep, high, every = 1.1, look) {
    if (this.far) return;
    const n = Math.max(1, Math.round((x1 - x0) / every));
    for (let i = 0; i <= n; i++) this.bracket(x0 + 0.1 + ((x1 - x0 - 0.2) * i) / n, y, z, deep, high, look);
  }
  // a wooden or a stone column. r: its radius
  post(x, z, y0, y1, r, look = { cell: 'shaft', tint: TEAK }) {
    if (!this.fine) return this.pillar(x, z, r, y0, y1, look, this.far ? 'f' : 'flr');
    const line = COLUMN.map((v, i) => (i % 2 ? y0 + v * (y1 - y0) : v * r));
    this.pillar(x, z, r * 1.5, y0, y0 + 0.16, { cell: 'stone', tint: 0xe8d6bc }, 'fklrt');
    this.turned(x, z, line, 8, look, [], TAU / 16);
    this.pillar(x, z, r * 1.7, y1 - 0.12, y1, { ...look, cell: 'wood' }, 'fklrb');
  }
  /*
    A railing from (x0, z0) to (x1, z1), standing on y. rail: 'iron' or 'balusters'. On a laptop its bars are real; on a
    phone and from afar they are painted
  */
  railing(x0, z0, x1, z1, y, high, rail, tint) {
    const long = Math.hypot(x1 - x0, z1 - z0),
      turn = Math.atan2(-(z1 - z0), x1 - x0),
      look = { cell: 'wood', tint, rough: 0.6 };
    this.at(x0, y, z0, turn, () => {
      if (!this.fine)
        return this.block(0, long, 0, high, -0.02, 0.02, { cell: rail, tint }, this.far ? 'f' : 'fkt', [
          0,
          0,
          long / 2.6,
          1,
        ]);
      const iron = rail === 'iron',
        n = Math.max(1, Math.round(long / (iron ? 0.13 : 0.19)));
      this.block(0, long, high - 0.06, high, -0.035, 0.035, look, 'fktb');
      this.block(0, long, 0.05, 0.1, -0.025, 0.025, look, 'fkt');
      for (let i = 0; i <= n; i++) {
        const x = (long * i) / n;
        if (iron) this.block(x - 0.009, x + 0.009, 0, high, -0.009, 0.009, look, 'fklr');
        else
          this.turned(x, 0, [0.03, 0.1, 0.055, high * 0.35, 0.024, high * 0.55, 0.04, high - 0.06], 5, {
            ...look,
            shade: 0.9,
          });
      }
      if (iron)
        for (const k of [0.3, 0.78])
          this.block(0, long, high * k, high * k + 0.02, -0.012, 0.012, look, 'fkt');
    });
  }
  // a balcony: a slab on brackets with a railing. y: its floor
  balcony(x0, x1, y, z, deep, { rail = 'iron', tint = IRON, high = 0.95, slab = 0xd9ccb5, wood } = {}) {
    const out = z + deep;
    this.block(x0, x1, y - 0.15, y, z, out, { cell: wood ? 'wood' : 'concrete', tint: slab }, 'flrtb');
    this.railing(x0 + 0.03, out - 0.05, x1 - 0.03, out - 0.05, y, high, rail, tint);
    this.railing(x0 + 0.04, z, x0 + 0.04, out - 0.05, y, high, rail, tint);
    this.railing(x1 - 0.04, out - 0.05, x1 - 0.04, z, y, high, rail, tint);
    this.brackets(
      x0 + 0.15,
      x1 - 0.15,
      y - 0.15,
      z,
      deep * 0.8,
      0.45,
      1.3,
      wood ? undefined : { cell: 'concrete', tint: slab },
    );
  }
  // a roof of tiles or of tin that slopes down to the street and hangs over. drop: how much lower its edge is
  eaves(x0, x1, y, z, deep, { cell = 'tiles', tint = 0xffffff, drop = 0.42, back = 1.2 } = {}) {
    const [low, lip] = [y - drop, z + deep],
      [high, rear] = [y + back * 0.35, z - back],
      wood = { cell: 'wood', tint: TEAK, shade: 0.7 };
    this.quad([x0, low, lip], [x1, low, lip], [x1, high, rear], [x0, high, rear], { cell, tint });
    this.block(x0, x1, low - 0.09, low, lip - 0.05, lip, { ...wood, shade: 1 }, 'fb');
    if (this.far) return;
    // the boards below it, and its two ends
    const [a, b] = [y - 0.08, low - 0.05];
    this.quad([x0, a, z], [x1, a, z], [x1, b, lip - 0.02], [x0, b, lip - 0.02], {
      ...wood,
      shade: [0.3, 0.55],
    });
    this.quad([x0, low, lip], [x0, high, rear], [x0, y - 0.1, rear], [x0, y - 0.1, z], wood);
    this.quad([x1, high, rear], [x1, low, lip], [x1, y - 0.1, z], [x1, y - 0.1, rear], wood);
    if (!this.fine) return;
    const n = Math.round((x1 - x0) / 0.55); // the ends of the rafters
    for (let i = 0; i <= n; i++) {
      const x = x0 + 0.06 + ((x1 - x0 - 0.12) * i) / n;
      this.block(
        x - 0.035,
        x + 0.035,
        low - 0.12,
        low - 0.03,
        z + 0.05,
        lip - 0.06,
        { ...wood, shade: 0.55 },
        'flrb',
      );
    }
  }

  // ---------------------------------------------------------------- street level
  // the steps in front of a house, and the wall below its floor
  plinth(w, high, out = 0.25, cell = 'stone', tint = 0xd9c4a4) {
    this.block(-w / 2, w / 2, 0, high, 0, out, { cell, tint, shade: [0.65, 1] }, 'flrt', [0, 0.2, 1, 0.5]);
  }
  /*
    A shop: a hole [x0, x1, y0, y1] with a lit room full of goods behind it. deep: how far it goes in, counter: how much
    of its front the counter takes
  */
  shop([x0, x1, y0, y1], goods, { deep = 1.5, counter = 0, tint = TEAK } = {}) {
    const look = { cell: 'goods ' + goods, shade: [1.1, 0.6] },
      part = Math.min(1, (x1 - x0) / 3), // how much of the picture fits: it is painted for 3 m
      side = [0, 0, deep / 3, 1];
    if (this.far) return this.pane(x0, x1, y0, y1, 0.06, { ...look, shade: [0.7, 0.3] });
    this.pane(x0, x1, y0, y1, -deep, look, [0, 0, part, 1]);
    this.quad([x0, y0, 0], [x0, y0, -deep], [x0, y1, -deep], [x0, y1, 0], look, side);
    this.quad([x1, y0, -deep], [x1, y0, 0], [x1, y1, 0], [x1, y1, -deep], look, side);
    const floor = { cell: 'concrete', tint: 0xb9a78c, shade: [0.9, 0.45] },
      ceiling = { cell: 'wood', tint: 0x7d6a55, shade: [0.35, 0.3] };
    this.quad([x0, y0, 0], [x1, y0, 0], [x1, y0, -deep], [x0, y0, -deep], floor);
    this.quad([x0, y1, -deep], [x1, y1, -deep], [x1, y1, 0], [x0, y1, 0], ceiling);
    if (!counter) return;
    const end = x0 + (x1 - x0) * counter;
    this.block(x0 + 0.1, end, y0, y0 + 0.9, -0.65, -0.12, { cell: 'carved', tint }, 'fkrtl', [0, 0, 3, 1]);
  }
  // a door with two leaves, a carved frame and a beam above it
  door(x, y, w, h, tint = GREEN, open = [0, 0]) {
    const [x0, x1, y1] = [x - w / 2, x + w / 2, y + h],
      look = { cell: 'door', tint };
    if (this.far) return this.pane(x0, x1, y, y1, 0.07, look);
    this.hole(x0, x1, y, y1, 0, 0.3, 0x9c8467);
    this.pane(x0, x1, y, y1, -0.3, { tint: 0x120d0a });
    this.at(x0, y, -0.2, open[0], () => this.block(0, w / 2, 0, h, 0, 0.05, look, 'fr'));
    this.at(x1, y, -0.2, -open[1], () => this.block(-w / 2, 0, 0, h, 0, 0.05, look, 'fl'));
    const t = 0.16,
      frame = { cell: 'shaft', tint: TEAK };
    this.block(x0 - t, x0, y, y1, 0, 0.07, frame, 'flr');
    this.block(x1, x1 + t, y, y1, 0, 0.07, frame, 'flr');
    this.block(x0 - t * 1.5, x1 + t * 1.5, y1, y1 + 0.26, 0, 0.13, { cell: 'frieze', tint: TEAK }, 'flrtb');
  }
  // a shop that is closed: a shutter of steel that rolls up into its box
  roller([x0, x1, y0, y1], tint) {
    if (!this.far) this.hole(x0, x1, y0, y1, 0, 0.16);
    this.pane(x0, x1, y0, y1, this.far ? 0.06 : -0.16, { cell: 'roller', tint, rough: 0.55 });
    if (this.fine) this.block(x0, x1, y1 - 0.3, y1, -0.14, 0.06, { cell: 'wood', tint, rough: 0.6 }, 'fb');
  }
}

// ------------------------------------------------------------------ the storeys
// Every function here puts together one kind of house, h. The numbers come from looking at old houses, and from trying
const row = (xs, more) => xs.map(x => ({ x, ...more })); // the same window at several places
const wood = (cell, tint = TEAK) => ({ cell, tint });

// a rich merchant's house: a wooden gallery with carved columns hangs over the street
function gallery(h) {
  const x = WIDE / 2,
    out = 0.75,
    windows = row([-2, 0, 2], {
      y: 3.9,
      w: 0.95,
      h: 1.6,
      tint: AQUA,
      leaf: 'panels',
      hood: 'gable',
      room: 1,
    });
  h.front('gallery wall', [-x, x, 3.1, 6.7], 0.1, windows, { paint: '#dba551', worn: 0.45, seed: 11 });
  // a carved beam below and above, five bays between six columns, shutters in every bay
  h.block(-x, x, -0.05, 0.42, 0, out, wood('frieze'), 'flrb', [0, 0, 2, 1]);
  h.block(-x, x, 0.42, 1.1, 0, out - 0.06, wood('carved', 0xa9774b), 'flr', [0, 0, 8, 1]);
  h.pane(-x, x, 1.1, 2.75, out - 0.34, { cell: 'room1', shade: 0.8, rough: 0.15 }, [0, 0, 5, 1]);
  const open = points(2, [0.1, 1.3, 1.7, 1.5, 0, 0, 1.4, 0.2, 1.9, 1.6]);
  for (let i = 0; i < 5; i++) {
    const a = -x + (WIDE * i) / 5,
      b = a + WIDE / 5;
    if (h.far) h.pane(a + 0.1, b - 0.1, 1.1, 2.75, out - 0.05, wood('window', GREEN));
    else {
      h.shutters(a + 0.12, b - 0.12, 1.1, 2.5, out - 0.16, open[i], wood('louvre', GREEN));
      h.block(a, b, 1.06, 1.14, out - 0.34, out, wood('wood'), 'ftb');
    }
  }
  for (let i = 0; i <= 5; i++) h.post(0.1 - x + ((WIDE - 0.2) * i) / 5, out - 0.08, 1.1, 2.75, 0.075);
  h.block(-x, x, 2.75, 3.1, 0, out, wood('frieze'), 'flrt', [0, 0, 2, 1]);
  h.brackets(-x, x, -0.05, 0, out * 0.95, 0.75, 0.94);
  h.body(WIDE, 0, 6.7, 0.1, 'side', 0xf0dcc8);
  h.eaves(-x - 0.1, x + 0.1, 6.85, 0.1, 0.8, { back: 3 });
}

// plain and turquoise, with an iron balcony on the first floor
function turquoise(h) {
  const x = MIDDLE / 2,
    look = { w: 0.85, h: 1.5, tint: BLUE };
  const windows = [
    ...row([-1.75, 1.75], { ...look, y: 0.9 }),
    { x: 0, y: 0.15, w: 1.05, h: 2.25, tint: BLUE, leaf: 'panels', open: [1.5, 1.7], ledge: false },
    ...row([-1.75, 0, 1.75], { ...look, y: 3.95, open: [2.8, 1.2], room: 2 }),
  ];
  h.front('turquoise wall', [-x, x, 0, 6.3], 0.25, windows, { paint: '#74b3a7', worn: 0.5, seed: 23 });
  h.balcony(-1.3, 1.3, 0.13, 0.25, 0.85);
  h.ledge(-x, x, 3.05, 0.25, 0.14, 0.18, 0xe9dcc4);
  h.ledge(-x - 0.04, x + 0.04, 6.1, 0.25, 0.22, 0.26, 0xe9dcc4);
  h.body(MIDDLE, 0, 6.3, 0.25, 'side', 0xd9d2c0);
  h.terrace(MIDDLE, 6.3, 0.25, { tint: 0x9cc4b6 });
}

// narrow and tall, three storeys in faded rose
function tall(h) {
  const x = NARROW / 2,
    stucco = 0xe6d0ba,
    red = { tint: MAROON, leaf: 'panels' },
    looks = [
      { ...red, open: [2.6, 1.1], room: 0 },
      { tint: GREEN, leaf: 'louvres', open: [0.2, 2.3], room: 1 },
      { ...red, open: [1.8, 2.6], room: 2 },
    ];
  const windows = looks.flatMap((look, floor) =>
    row([-0.98, 0.98], { y: 0.75 + floor * 3, w: 0.85, h: 1.55, ...look }),
  );
  h.front('tall wall', [-x, x, 0, 9.1], 0.15, windows, { paint: '#cf8b7b', worn: 0.55, seed: 37 });
  for (const y of [2.85, 5.85]) h.ledge(-x, x, y, 0.15, 0.12, 0.16, stucco);
  h.balcony(-x + 0.15, x - 0.15, 3.35, 0.15, 0.75, { tint: 0x7c8f86 });
  h.ledge(-x - 0.05, x + 0.05, 8.85, 0.15, 0.26, 0.3, stucco);
  h.teeth(-x, x, 8.85, 0.15, stucco);
  h.body(NARROW, 0, 9.1, 0.15, 'side', 0xe5c8b4);
  h.terrace(NARROW, 9.1, 0.15, { tint: 0xd9a291 });
}

// stucco from a hundred years ago: round arches, flat columns, teeth under the cornice
function arches(h) {
  const x = MIDDLE / 2,
    stucco = 0xf1e6cd,
    look = { w: 0.98, h: 2.1, arch: true, hood: null, tint: GREEN };
  const windows = [
    ...row([-1.72, 0, 1.72], { ...look, y: 0.55, open: [1.4, 2.6], room: 0 }),
    ...row([-1.72, 0, 1.72], { ...look, y: 3.9, open: [2.4, 2.7], room: 1 }),
  ];
  h.front('arches wall', [-x, x, 0, 6.9], 0.1, windows, { paint: '#e8d7ad', worn: 0.35, seed: 41 });
  for (const y of [0.2, 3.55])
    for (const px of [-x + 0.13, -0.86, 0.86, x - 0.13]) {
      h.block(
        px - 0.13,
        px + 0.13,
        y,
        y + 2.9,
        0.1,
        0.19,
        { cell: 'lime', tint: stucco },
        h.far ? 'f' : 'flr',
      );
    }
  h.ledge(-x, x, 3.1, 0.1, 0.24, 0.26, stucco);
  h.teeth(-x, x, 3.1, 0.1, stucco);
  h.ledge(-x - 0.06, x + 0.06, 6.55, 0.1, 0.34, 0.35, stucco);
  h.teeth(-x, x, 6.55, 0.1, stucco);
  h.body(MIDDLE, 0, 6.9, 0.1, 'side', 0xeedec4);
  h.terrace(MIDDLE, 6.9, 0.1, { tint: 0xeadcbf });
  if (!h.fine) return;
  // five small vases along the edge of the roof
  const vase = [0.1, 7.78, 0.16, 7.95, 0.13, 8.12, 0.04, 8.22, 0.06, 8.3, 0.01, 8.4];
  for (let i = 0; i <= 4; i++)
    h.turned(0.2 - x + ((MIDDLE - 0.4) * i) / 4, 0.03, vase, 8, { cell: 'lime', tint: stucco });
}

// white, with two deep open galleries one above the other
function loggia(h) {
  const x = WIDE / 2,
    white = 0xf0e6d2,
    front = 0.15,
    back = front - 1.15;
  for (const [k, y] of [0, 3.2].entries()) {
    const look = { tint: MAROON, hood: null };
    const windows = [
      ...row([-2.1, 2.1], { ...look, y: y + 0.9, w: 0.95, h: 1.55, leaf: 'louvres', room: 2 }),
      { ...look, x: 0, y: y + 0.12, w: 1.1, h: 2.3, leaf: 'panels', ledge: false, open: [1.8, 0.4] },
    ];
    const paint = k ? '#8fb7c4' : '#dfd2b4';
    h.front('loggia wall ' + k, [-x, x, y + 0.1, y + 3], back, windows, {
      paint,
      worn: 0.3,
      seed: 53 + k,
      top: 0.1,
    });
    if (!h.far) {
      const inside = { cell: 'concrete', tint: 0xd8cfbe, shade: [0.85, 0.5] },
        top = y + 3;
      h.quad([-x, top, back], [x, top, back], [x, top, front], [-x, top, front], {
        ...inside,
        shade: [0.35, 0.6],
      });
      h.quad([-x, top, front], [-x, y, front], [-x, y, back], [-x, top, back], inside);
      h.quad([x, y, front], [x, top, front], [x, top, back], [x, y, back], inside);
    }
    h.block(-x, x, y - 0.12, y + 0.1, back, 0.32, { cell: 'concrete', tint: 0xe9dfca }, 'ftb');
    h.block(-x, x, y + 2.72, y + 3.08, -0.12, 0.17, { cell: 'frieze', tint: 0xefe5cf }, 'fkb', [0, 0, 2, 1]);
    for (let i = 0; i <= 4; i++)
      h.post(0.17 - x + ((WIDE - 0.34) * i) / 4, 0.02, y + 0.1, y + 2.72, 0.13, {
        cell: 'shaft',
        tint: white,
      });
    h.railing(-x + 0.1, 0.04, x - 0.1, 0.04, y + 0.1, 0.9, k ? 'iron' : 'balusters', k ? 0x6d8f9c : white);
  }
  h.ledge(-x - 0.06, x + 0.06, 6.2, front, 0.36, 0.32, white);
  h.body(WIDE, 0, 6.5, front, 'side', white);
  h.terrace(WIDE, 6.5, front, { tint: 0xe3d8c2 });
}

// never finished: bare bricks between grey beams, and iron rods waiting for one more storey
function bricks(h) {
  const x = NARROW / 2,
    beam = { cell: 'concrete', tint: 0xc9bfae },
    look = { w: 0.95, h: 1.3, tint: BLUE };
  const windows = [0.95, 3.9].flatMap(y => [
    { ...look, x: -0.95, y, open: [1.2, 2.2], bars: true, room: 1 },
    { ...look, x: 0.95, y, open: [2.7, 0.9] },
  ]);
  h.front('bricks wall', [-x, x, 0, 5.9], 0, windows, { bricks: 'brick', colour: '#e3bfa6', seed: 61 });
  for (const y of [0, 2.8, 5.65]) h.block(-x, x, y, y + 0.25, 0, 0.06, beam, 'ftb');
  for (const px of [-x + 0.13, x - 0.13]) {
    h.block(px - 0.13, px + 0.13, 0, 5.9, 0, 0.05, beam, 'flr');
    if (!h.fine) continue;
    for (const rod of [px - 0.07, px + 0.07])
      for (const z of [0, -0.13])
        h.pipe([rod, 6.3, z, rod + (rod - px) * 0.3, 7.2, z * 1.4], 0.012, 3, { tint: 0x8a4a2c });
  }
  h.body(NARROW, 0, 5.9, 0, 'side', 0xffe9d8);
  h.terrace(NARROW, 5.9, 0, { high: 0.55, cell: 'brick', tint: 0xe0c0a8 });
}

// golden sandstone with a covered bay of carved stone
function bay(h) {
  const x = MIDDLE / 2,
    gold = 0xf4d4a2;
  const windows = [
    ...row([-2.05, 2.05], { y: 0.9, w: 0.7, h: 1.6, tint: TEAK, leaf: 'panels', hood: 'gable' }),
    ...row([-2.05, 0, 2.05], { y: 4.1, w: 0.75, h: 1.5, tint: TEAK, open: [2, 2.4], room: 1 }),
  ];
  h.front('bay wall', [-x, x, 0, 6.6], 0.1, windows, {
    bricks: 'stone',
    tile: 3,
    colour: '#f0cf9f',
    seed: 71,
  });
  hangingBay(h, { cell: 'stone', tint: gold });
  h.ledge(-x, x, 3.35, 0.1, 0.22, 0.24, gold, 'stone');
  h.ledge(-x - 0.05, x + 0.05, 6.3, 0.1, 0.34, 0.3, gold, 'stone');
  h.teeth(-x, x, 6.3, 0.1, gold);
  h.body(MIDDLE, 0, 6.6, 0.1, 'stone', 0xe2c092);
  h.terrace(MIDDLE, 6.6, 0.1, { tint: 0xf0cc98, cell: 'stone' });
}
// a floor on brackets, screens of cut stone between small columns, a curved roof
function hangingBay(h, stone) {
  h.block(-1.3, 1.3, 0.2, 0.42, 0.1, 1.05, stone, 'flrtb');
  h.block(-1.22, 1.22, 0.42, 1.15, 0.1, 0.97, { cell: 'carved', tint: 0xeec48e }, 'flr', [0, 0, 3, 1]);
  h.block(-1.2, 1.2, 1.15, 2.35, 0.1, 0.9, { cell: 'lattice', tint: 0xf0cc98 }, 'flr', [0, 0, 2, 1]);
  for (const x of [-1.2, -0.4, 0.4, 1.2]) h.post(x, 0.93, 1.15, 2.35, 0.055, { ...stone, cell: 'shaft' });
  h.block(-1.42, 1.42, 2.35, 2.5, 0.1, 1.2, stone, 'flrtb');
  const n = h.fine ? 7 : 4,
    at = i => [1.36 * Math.cos(Math.PI * (1 - i / n)), 2.5 + 0.62 * Math.sin((Math.PI * i) / n)];
  for (let i = 0; i < n; i++) {
    const [[a, low], [b, high]] = [at(i), at(i + 1)];
    h.quad([a, low, 1.1], [b, high, 1.1], [b, high, 0.1], [a, low, 0.1], stone);
    h.quad([a, 2.5, 1.08], [b, 2.5, 1.08], [b, high, 1.08], [a, low, 1.08], { ...stone, shade: 0.85 });
  }
  h.brackets(-1.25, 1.25, 0.2, 0.1, 0.8, 0.6, 0.8, stone);
}

// three storeys of flats from the seventies, with a balcony on every floor
function flats(h) {
  const x = WIDE / 2,
    cream = { tint: 0xe9e4d6, leaf: 'panels' };
  const floor = y => [
    { ...cream, x: -2.2, y: y + 0.95, w: 1.25, h: 1.25, open: [2.7, 2.2], bars: true, room: y / 3 },
    {
      x: 0.55,
      y: y + 0.12,
      w: 0.9,
      h: 2.1,
      tint: 0x8d6b4d,
      leaf: 'panels',
      open: [0.2, 1.4],
      ledge: false,
      hood: null,
    },
    { ...cream, x: 2.15, y: y + 0.95, w: 1.15, h: 1.2, open: [1.9, 2.7], hood: null, room: y / 3 + 1 },
  ];
  h.front('flats wall', [-x, x, 0, 9.2], 0.1, [0, 3, 6].flatMap(floor), {
    paint: '#b9c08d',
    worn: 0.3,
    seed: 83,
    top: 0.6,
  });
  for (const y of [0.08, 3.08, 6.08]) {
    h.balcony(-0.55, x - 0.05, y, 0.1, 1.05, { tint: y > 3 && y < 4 ? 0x8a4a38 : 0x4c6f86, slab: 0xe0d7c2 });
    h.block(-x, -0.55, y - 0.16, y + 0.04, 0.1, 0.18, { cell: 'concrete', tint: 0xe9dfc8 }, 'ftb');
  }
  h.block(-0.95, -0.65, 0, 9.9, 0.1, 0.5, { cell: 'concrete', tint: 0xc8794e }, 'flrt'); // a fin, painted brick red
  const roof = [9.35, 0.1, 9.2, 1.25, 9.08, 1.25, 9.12, 0.1];
  h.moulding(-0.65, x + 0.05, roof, { cell: 'concrete', tint: 0xe0d7c2 }, [1, 0.95, 0.45]);
  h.body(WIDE, 0, 9.2, 0.1, 'side', 0xd8dcb4);
  h.terrace(WIDE, 9.2, 0.1, { tint: 0xc3c69a });
}

// washed with indigo, a wooden balcony with a roof of tin over it
function indigo(h) {
  const x = MIDDLE / 2,
    below = { y: 0.9, w: 0.9, h: 1.45, tint: TEAK, hood: null };
  const windows = [
    { x: -1.6, y: 0.2, w: 1, h: 2.2, tint: TEAK, leaf: 'panels', open: [1.7, 1.2], hood: null, ledge: false },
    { ...below, x: 0.1, room: 1 },
    { ...below, x: 1.75, open: [1.1, 2.6], room: 2 },
    ...row([-1.6, 0.1, 1.75], { y: 3.85, w: 0.85, h: 1.4, tint: CREAM, open: [2.7, 2.1] }),
  ];
  h.front('indigo wall', [-x, x, 0, 6.1], 0, windows, { paint: '#7393c3', worn: 0.5, seed: 97 });
  h.balcony(-x + 0.05, x - 0.05, 0.16, 0, 1.0, { rail: 'balusters', tint: 0xa87a50, slab: TEAK, wood: true });
  for (const px of [-x + 0.13, -0.85, 0.85, x - 0.13]) h.post(px, 0.92, 0.16, 2.62, 0.06);
  h.eaves(-x, x, 3.05, 0, 1.25, { cell: 'tin', tint: 0xe6d6c6, back: 0 });
  h.ledge(-x - 0.04, x + 0.04, 5.85, 0, 0.2, 0.25, 0xc9d2e0);
  h.body(MIDDLE, 0, 6.1, 0, 'side', 0xc3c8d4);
  h.terrace(MIDDLE, 6.1, 0, { tint: 0x8fa9cf });
}

// one storey only, with a roof garden
function low(h) {
  const x = NARROW / 2,
    windows = row([-0.95, 0.95], {
      y: 0.8,
      w: 0.95,
      h: 1.5,
      tint: AQUA,
      leaf: 'louvres',
      open: [2.3, 2.6],
      room: 2,
    });
  h.front('low wall', [-x, x, 0, 3.2], 0.05, windows, { paint: '#e7c98d', worn: 0.45, seed: 103 });
  h.ledge(-x - 0.05, x + 0.05, 2.95, 0.05, 0.24, 0.26, 0xf0e2c4);
  h.teeth(-x, x, 2.95, 0.05, 0xf0e2c4);
  h.body(NARROW, 0, 3.2, 0.05, 'side', 0xf0dcc0);
  h.terrace(NARROW, 3.2, 0.05, { tint: 0xe4cd9c, high: 0.9 });
}

/*
  [its width, its height, who builds it, how far its first floor hangs over the street]. The height is where the roof
  begins. What stands on the roof and hangs on the front comes from dress() in city_street.js
*/
export const UPPER = {
  gallery: [WIDE, 6.7, gallery, 0.78],
  turquoise: [MIDDLE, 6.3, turquoise, 1.12],
  tall: [NARROW, 9.1, tall, 0.92],
  arches: [MIDDLE, 6.9, arches, 0.12],
  loggia: [WIDE, 6.5, loggia, 0.34],
  bricks: [NARROW, 5.9, bricks, 0.1],
  bay: [MIDDLE, 6.6, bay, 1.12],
  flats: [WIDE, 9.2, flats, 0.12],
  indigo: [MIDDLE, 6.1, indigo, 1.02],
  low: [NARROW, 3.2, low, 0.1],
};

// ------------------------------------------------------------------ street level
const HIGH = 3.3; // the ceiling of the ground floor, before it is stretched a little to fit its house
// the wall of a ground floor, w wide, with holes for shops and doors in it: [[x0, x1, y0, y1], ...]
function shopWall(h, name, w, holes, of) {
  const painter = of.bricks
    ? masonry(h.photos, of.bricks, { wide: w, tile: 3, ...of })
    : plaster(h.photos, { wide: w, top: 0.2, ...of });
  if (!h.sheet.has(name)) h.sheet.add(name, Math.round(w * DOTS), Math.round(HIGH * DOTS), painter);
  h.wall(-w / 2, w / 2, 0, HIGH, 0, h.far ? [] : holes, { cell: name, relief: true });
  h.body(w, 0, HIGH, 0, 'side', 0xe2cdb6);
  h.block(-w / 2, w / 2, HIGH - 0.16, HIGH + 0.02, 0, 0.1, { cell: 'concrete', tint: 0xd8cab2 }, 'ftb');
}
// saris hang on both sides of the entrance
function saris(h) {
  const hole = [-2.75, 2.75, 0.4, 2.75];
  shopWall(h, 'saris wall', WIDE, [hole], { paint: '#dcc79c', foot: '#7a3b30', worn: 0.4, seed: 7 });
  h.shop(hole, 'cloth', { deep: 1.8, counter: 0.45 });
  h.plinth(WIDE, 0.4, 0.45);
  for (const [i, x] of [-2.5, -1.95, 1.7, 2.25].entries()) {
    const look = { cell: 'sari' + ((i * 2) % 5) },
      z = 0.1 * i - 0.02;
    h.quad([x, 0.75, z], [x + 0.5, 0.75, 0.06], [x + 0.5, 2.7, 0.06], [x, 2.7, 0.06], look);
  }
}
function vessels(h) {
  const hole = [-2.2, 2.2, 0.45, 2.7];
  shopWall(h, 'vessels wall', MIDDLE, [hole], { paint: '#c9d3c4', foot: '#40635a', worn: 0.5, seed: 17 });
  h.shop(hole, 'pots', { deep: 1.4 });
  h.plinth(MIDDLE, 0.45, 0.55);
  if (!h.far) pots(h);
}
function closed(h) {
  const holes = points(4, [-1.75, 0.55, 0.2, 2.65, 0.95, 1.75, 0.2, 2.4]);
  shopWall(h, 'closed wall', NARROW, holes, { paint: '#cfa58d', foot: '#5d6b74', worn: 0.6, seed: 27 });
  h.roller(holes[0], 0x8fb0ad);
  h.door(1.35, 0.2, 0.8, 2.2, BLUE);
  h.plinth(NARROW, 0.2, 0.35);
}
// no shop, but the entrance of an old house, with a stone bench and four columns
function porch(h) {
  const holes = points(4, [-0.62, 0.62, 0.55, 2.75, 1.375, 2.225, 1.15, 2.5]),
    window = { x: 1.8, y: 1.15, w: 0.85, h: 1.35, tint: AQUA, bars: true, open: [2.7, 2.5], hood: null },
    x = MIDDLE / 2;
  shopWall(h, 'porch wall', MIDDLE, holes, {
    paint: '#e3b56a',
    foot: '#8e4032',
    worn: 0.45,
    seed: 33,
    ledges: [[4.05, 1.1, 0.9]],
  });
  h.window(window, 0);
  h.door(0, 0.55, 1.24, 2.2, GREEN, [0, 0.9]);
  h.pane(-2.5, -1.1, 1, 2.3, 0.03, { cell: 'bills', tint: 0xeee2d2 });
  h.plinth(MIDDLE, 0.55, 1);
  h.block(
    -0.75,
    0.75,
    0,
    0.28,
    1,
    1.3,
    { cell: 'stone', tint: 0xd9c4a4, shade: [0.65, 1] },
    'flrt',
    [0, 0, 1, 0.3],
  );
  for (const px of [-2.45, -0.95, 0.95, 2.45]) h.post(px, 0.82, 0.55, 2.95, 0.1);
  h.block(-x, x, 2.95, 3.25, 0, 1, wood('frieze'), 'flrtb', [0, 0, 2, 1]);
}
// in front of the tea stall stand a stove of clay with a big kettle, and a bench
function tea(h) {
  const hole = [-2.3, 1.5, 0.15, 2.7];
  shopWall(h, 'tea wall', MIDDLE, [hole], { paint: '#7fb0a4', foot: '#2f5d5a', worn: 0.4, seed: 43 });
  h.shop(hole, 'sweets', { deep: 1.9, counter: 0.6, tint: MAROON });
  h.plinth(MIDDLE, 0.15, 0.3);
  if (h.far) return;
  const kettle = [0.2, 0.95, 0.24, 1.05, 0.2, 1.22, 0.07, 1.3, 0.02, 1.36];
  h.block(-2.1, -1.2, 0.15, 0.95, 0.2, 0.85, { cell: 'brick', tint: 0xd9b69c }, 'flrt', [0, 0, 0.4, 0.3]);
  h.turned(-1.65, 0.52, kettle, h.fine ? 12 : 6, { tint: 0xb9b6ae, rough: 0.35, metal: 0.8 });
  h.block(0.1, 1.5, 0.5, 0.56, 0.5, 0.85, wood('wood', BLUE), 'flrtb');
  for (const x of [0.2, 1.36])
    h.block(x, x + 0.05, 0, 0.5, 0.53, 0.82, { ...wood('wood', BLUE), shade: 0.6 }, 'flr');
}
function grain(h) {
  const hole = [-1.7, 1.7, 0.3, 2.65];
  shopWall(h, 'grain wall', NARROW, [hole], { paint: '#d6bd93', foot: '#7d4a2e', worn: 0.55, seed: 57 });
  h.shop(hole, 'spice', { deep: 1.5, counter: 0.4 });
  h.plinth(NARROW, 0.3, 0.6);
  if (!h.far) sacks(h);
}
// two small shops side by side
function twin(h) {
  const holes = points(4, [-2.95, -0.25, 0.35, 2.75, 0.25, 2.95, 0.35, 2.75]);
  shopWall(h, 'twin wall', WIDE, holes, { bricks: 'stone', colour: '#e8c89c', seed: 67 });
  h.shop(holes[0], 'jars', { deep: 1.3, counter: 0.7, tint: AQUA });
  h.shop(holes[1], 'books', { deep: 1.3, counter: 0.55 });
  h.plinth(WIDE, 0.35, 0.4);
  for (const x of [-3.05, 0, 3.05]) h.post(x, 0.14, 0.35, 2.95, 0.13, { cell: 'shaft', tint: 0xe6c79a });
}
function tyres(h) {
  const hole = [-2.25, 1.9, 0.12, 2.7];
  shopWall(h, 'tyres wall', MIDDLE, [hole], { paint: '#b9b3a6', foot: '#27435f', worn: 0.6, seed: 77 });
  h.shop(hole, 'cycles', { deep: 1.7 });
  h.plinth(MIDDLE, 0.12, 0.25);
  if (!h.far) pileOfTyres(h);
}
function kites(h) {
  const hole = [-1.65, 1.65, 0.35, 2.7];
  shopWall(h, 'kites wall', NARROW, [hole], { paint: '#d99a86', foot: '#355a6b', worn: 0.35, seed: 87 });
  h.shop(hole, 'kites', { deep: 1.2, counter: 0.5, tint: BLUE });
  h.plinth(NARROW, 0.35, 0.4);
}
// [its width, its height, who builds it]
export const GROUND = {
  saris: [WIDE, HIGH, saris],
  vessels: [MIDDLE, HIGH, vessels],
  closed: [NARROW, HIGH, closed],
  porch: [MIDDLE, HIGH, porch],
  tea: [MIDDLE, HIGH, tea],
  grain: [NARROW, HIGH, grain],
  twin: [WIDE, HIGH, twin],
  tyres: [MIDDLE, HIGH, tyres],
  kites: [NARROW, HIGH, kites],
};

// ------------------------------------------------------------------ goods in front of the shops
// old tyres beside the door
function pileOfTyres(h) {
  for (let i = 0; i < 5; i++) {
    const y = 0.12 + i * 0.13,
      line = [0.2, y + 0.02, 0.31, y, 0.35, y + 0.065, 0.31, y + 0.13, 0.2, y + 0.11];
    h.turned(2.2 + 0.05 * (i % 3), 0.55, line, h.fine ? 14 : 6, { tint: 0x23211f }, [0.5, 0.6, 1, 0.9, 0.5]);
  }
}
// brass and steel in rows on the steps, on laptops with small ones on top of the big ones
function pots(h) {
  const sides = h.fine ? 12 : 6,
    line = h.fine
      ? [0.5, 0, 1, 0.55, 0.95, 0.95, 0.5, 1.35, 0.55, 1.55, 0.7, 1.65]
      : [0.6, 0, 1, 0.8, 0.6, 1.6],
    BRASS = { tint: 0xd9a441, rough: 0.28, metal: 0.9 },
    STEEL = { ...BRASS, tint: 0xc9ccd0 };
  const pot = (x, y, r, look) => h.at(x, y, 0.3, 0, () => h.turned(0, 0, line, sides, look), { size: r });
  for (let i = 0; i < 9; i++) {
    const r = 0.15 + 0.08 * ((i * 7) % 3),
      x = i * 0.58 - 2.35;
    pot(x, 0.45, r, i % 3 === 1 ? STEEL : BRASS);
    if (h.fine && i % 2) pot(x + 0.1, 0.45 + r * 1.55, r * 0.72, BRASS);
  }
}
// open sacks of rice, chillies, lentils and beans
function sacks(h) {
  const sides = h.fine ? 10 : 6,
    sack = [0.2, 0, 0.27, 0.12, 0.26, 0.38, 0.24, 0.5, 0.27, 0.53, 0.22, 0.48],
    heap = [0.23, 0.47, 0.12, 0.56, 0, 0.59],
    colours = [0xf0e6cc, 0xc4301c, 0xe0a83a, 0xb98a4a, 0x7f8c4a, 0xd96a20];
  colours.forEach((tint, i) => {
    const front = i > 2; // three stand on the step, and three in front of it
    const fill = () => {
      h.turned(0, 0, sack, sides, { cell: 'wood', tint: 0xcdb083, shade: 0.85 });
      h.turned(0, 0, heap, sides, { tint });
    };
    h.at((i % 3) * 0.62 - (front ? 1.4 : 1.6), front ? 0 : 0.3, front ? 0.62 : 0.22, 0, fill);
  });
}

// builds one half. kinds: UPPER or GROUND, name: one of them
export function half(kinds, name, sheet, detail, photos) {
  const house = new House(sheet, detail, photos);
  kinds[name][2](house);
  return house;
}
