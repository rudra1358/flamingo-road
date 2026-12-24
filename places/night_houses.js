/*
  night_houses.js: the houses of the festival night, and the plan of who stands where.

  A house is a dark box. What you see of it at night is its light: the rooms behind the windows, the open shops below,
  the bulbs on its balconies, the signs that hang out over the pavement. So a house gets few pieces of wall and
  many pieces of light. house() writes the solid pieces into a Model (night_tools.js) and the lights into a Lights
  (night_lights.js). Both count from the middle of the front: x along it, y up, z out towards the road.

  Riders look along the street, so they see every front at a flat angle. That is why everything that sticks out counts
  most: balconies, slabs over windows, awnings, and above all the signs that hang across the pavement.
*/
import { dice } from '../parts.js';
import { hash } from '../sums.js';
import { COUNT, SHOPLIGHT } from './night_paint.js';
import { GOLD, KIND, MANY, PINK, AQUA, GREEN, RED, WARM, swag } from './night_lights.js';
import { LONG } from './strip.js';

const DEEP = 9; // how far a house reaches back
const STOREY = 3.2,
  BASE = 4.2; // height of the ground floor
// Walls catch a little light from the whole street. The higher up, the less of it
const WASH = 0.05;
const washed = y => 0.42 + 0.95 * Math.exp(-y / 5);

// what an upper front can look like. wall: its picture; bay: metres for one window; open: size of the window;
// balcony: 0 none, 1 one long one on every floor, 2 a small one here and there
const STYLES = {
  flats: { wall: 'wall0', bay: 2.7, open: [1.7, 2.1], balcony: 1, hood: false },
  old: { wall: 'wall1', bay: 2.3, open: [1.05, 1.75], balcony: 2, hood: true },
  tiles: { wall: 'plates', bay: 2.5, open: [1.9, 1.5], balcony: 0, hood: true },
  offices: { wall: 'plates', glass: true },
  plain: { wall: 'wall2', bay: 2.2, open: [1.2, 1.4], balcony: 2, hood: true },
};
const TINTS = [0xc9a184, 0xb98f86, 0xa9b0a0, 0xd0b48a, 0x9aa7b4, 0xc7a7a0, 0xbfb4a2, 0xb7846a];
const NEONS = ['chai', 'sweets', 'night', 'lassi', 'music', 'radio', 'light'];

export function house(m, l, spec) {
  const r = dice(spec.seed),
    style = STYLES[spec.style],
    half = spec.wide / 2,
    top = BASE + spec.floors * STOREY,
    look = { cell: style.wall, tint: spec.tint, glow: WASH };
  body(m, half, top, look);
  shops(m, l, half, r, spec);
  if (style.glass) glassFront(m, l, half, top, spec, r);
  else for (let i = 0; i < spec.floors; i++) floor(m, l, half, BASE + i * STOREY, style, look, spec, r, i);
  if (spec.bare) sideWindows(m, half, spec, r);
  roof(m, l, half, top, look, r);
  signs(m, l, half, top, spec, r);
  decorate(m, l, half, top, spec, r);
}

// front, sides and roof of the box
function body(m, half, top, look) {
  const at = y => washed(y);
  for (let y = BASE - 0.9; y < top - 0.1; y += STOREY) {
    const to = Math.min(y + STOREY, top),
      v = [(y / 14) % 0.75, ((y / 14) % 0.75) + 0.22];
    const lit = { ...look, shade: [at(y), at(to)] };
    m.pane(-half, half, y, to, 0, lit, [0, v[0], 1, v[1]]);
    for (const s of [-1, 1]) {
      const [a, b] = s < 0 ? [-DEEP, 0] : [0, -DEEP],
        x = s * half;
      m.quad([x, y, a], [x, y, b], [x, to, b], [x, to, a], { ...lit, shade: [at(y) * 0.6, at(to) * 0.6] }, [
        0,
        v[0],
        1,
        v[1],
      ]);
    }
  }
  for (const s of [-1, 1])
    m.quad(
      [s * half, 0, s < 0 ? -DEEP : 0],
      [s * half, 0, s < 0 ? 0 : -DEEP],
      [s * half, BASE - 0.9, s < 0 ? 0 : -DEEP],
      [s * half, BASE - 0.9, s < 0 ? -DEEP : 0],
      { ...look, shade: [0.5, 0.7] },
      [0, 0, 1, 0.24],
    );
  m.quad([-half, top, 0], [half, top, 0], [half, top, -DEEP], [-half, top, -DEEP], { ...look, shade: 0.25 });
}

// where a row of houses ends one sees the side of the last one
function sideWindows(m, half, spec, r) {
  for (const s of [-1, 1])
    for (let i = 0; i < spec.floors; i++)
      for (const z of [-2, -4.6, -7.2]) {
        const lit = r() < 0.7,
          y = BASE + i * STOREY + 0.9,
          [a, b] = [z - s * 0.55, z + s * 0.55],
          x = s * (half + 0.02),
          cell = lit ? 'room' + Math.floor(r() * COUNT.room) : 'dark' + Math.floor(r() * COUNT.dark);
        m.quad([x, y, b], [x, y, a], [x, y + 1.5, a], [x, y + 1.5, b], {
          cell,
          glow: lit ? 1 : 0.12,
          shade: lit ? r(0.3, 0.8) : 0.35,
        });
      }
}

// ------------------------------------------------------------------ the ground floor
function shops(m, l, half, r, spec) {
  const n = spec.wide > 9.5 ? 2 : 1,
    wide = (2 * half) / n;
  for (let i = 0; i < n; i++) {
    const x = -half + (i + 0.5) * wide,
      kind = Math.floor(r() * COUNT.shop);
    // the wall between two shops
    for (const s of [-1, 1])
      m.block(
        x + s * (wide / 2 - 0.22) - 0.22,
        x + s * (wide / 2 - 0.22) + 0.22,
        0,
        3.3,
        -0.4,
        0.1,
        { cell: 'plates', tint: spec.tint, glow: WASH * 2, shade: [1, 1.3] },
        'flr',
      );
    if (r() < 0.13 && spec.style !== 'offices')
      m.pane(x - wide / 2 + 0.44, x + wide / 2 - 0.44, 0, 3.3, -0.25, {
        cell: 'shutter',
        glow: WASH,
        shade: [1.4, 0.9],
      });
    else openShop(m, l, x, wide / 2 - 0.44, kind, r);
    front(m, l, x, wide / 2 - 0.1, r, kind);
  }
}
// an open shop is a lit box one metre deep. Seen from the side, its ceiling, its floor and its far wall shine as well
function openShop(m, l, x, half, kind, r) {
  const c = SHOPLIGHT[kind],
    [a, b, back] = [x - half, x + half, -1.1],
    white = { tint: 0xffe2b8, glow: 1 };
  m.pane(a, b, 0.1, 3.2, back, { cell: 'shop' + kind, glow: 1, shade: r(0.75, 1.05) });
  m.quad([a, 3.2, back], [b, 3.2, back], [b, 3.2, 0], [a, 3.2, 0], { ...white, shade: 0.6 });
  m.quad([a, 0.1, 0], [b, 0.1, 0], [b, 0.1, back], [a, 0.1, back], { ...white, tint: 0xc08a58, shade: 0.35 });
  m.quad(
    [a, 0.1, 0],
    [a, 0.1, back],
    [a, 3.2, back],
    [a, 3.2, 0],
    { cell: 'shop' + kind, glow: 1, shade: 0.7 },
    [0, 0, 0.2, 1],
  );
  m.quad(
    [b, 0.1, back],
    [b, 0.1, 0],
    [b, 3.2, 0],
    [b, 3.2, back],
    { cell: 'shop' + kind, glow: 1, shade: 0.7 },
    [0.8, 0, 1, 1],
  );
  l.pool(
    x,
    0.06,
    1.7,
    half * 1.25,
    2.6,
    c.map(v => v * 0.07),
  ); // its light on the wet pavement
}
// what hangs over a shop: a box of light with a name on it or a neon sign, and sometimes an awning
function front(m, l, x, half, r, kind) {
  if (r() < 0.62) {
    const n = Math.floor(r() * COUNT.sign);
    m.block(x - half, x + half, 3.3, 4.12, 0, 0.3, { cell: 'sign' + n, glow: 0.62 }, 'f');
    m.block(x - half, x + half, 3.3, 4.12, 0, 0.3, { tint: 0x3a2c24, glow: WASH }, 'lrtb');
  } else {
    const name = NEONS[Math.floor(r() * NEONS.length)];
    m.block(x - half, x + half, 3.25, 4.3, 0, 0.16, { tint: 0x1b1a20, glow: WASH }, 'flrtb');
    l.picture(name, [x, 3.8, 0.2], 1.5, { strong: 1.2, kind: r() < 0.2 ? KIND.TUBE : KIND.PICTURE });
    l.patch(x, 3.9, 0.22, half * 1.1, 1.6, [0.05, 0.02, 0.03]);
  }
  if (r() < 0.4) {
    const cell = 'stripes' + Math.floor(r() * 2),
      c = SHOPLIGHT[kind];
    const [p, q, s, t] = [
      [x - half, 2.62, 1.5],
      [x + half, 2.62, 1.5],
      [x + half, 3.25, 0.1],
      [x - half, 3.25, 0.1],
    ];
    m.quad(p, q, s, t, { cell, glow: 0.07, loose: [0.3, 0] });
    m.quad(q, p, t, s, { cell, glow: 0.42, tint: 0xffd9a0, loose: [0.3, 0] }); // lit from below by the shop
    m.quad([x - half, 2.38, 1.5], [x + half, 2.38, 1.5], q, p, { cell, glow: 0.16, loose: 0.3 });
    l.string(
      [
        [x - half, 2.36, 1.54],
        [x + half, 2.36, 1.54],
      ],
      l.fine ? 0.3 : 0.6,
      0.09,
      [c],
      { strong: 0.8, wire: false },
    );
  }
}

// ------------------------------------------------------------------ the floors above
function floor(m, l, half, y, style, look, spec, r, level) {
  const n = Math.max(2, Math.round((2 * half) / style.bay)),
    bay = (2 * half) / n,
    [w, h] = style.open,
    long = style.balcony === 1,
    sill = h > 2 ? 0.12 : 0.95;
  const stone = { ...look, shade: washed(y) * 1.5 };
  m.block(-half - 0.06, half + 0.06, y - 0.16, y + 0.02, 0, 0.14, stone, 'ftb'); // a ledge between the storeys
  for (let i = 0; i < n; i++) {
    const x = -half + (i + 0.5) * bay;
    window_(m, x, y + sill, w, h, stone, r, style);
    if (style.hood && r() < 0.85)
      m.block(
        x - w / 2 - 0.2,
        x + w / 2 + 0.2,
        y + sill + h + 0.08,
        y + sill + h + 0.17,
        0,
        0.55,
        stone,
        'flrtb',
      );
    if (style.balcony === 2 && r() < 0.42)
      balcony(m, l, x - bay * 0.46, x + bay * 0.46, y, 0.8, spec, stone, r);
    else if (r() < 0.13)
      m.block(
        x + w / 2 + 0.05,
        x + w / 2 + 0.75,
        y + 0.3,
        y + 0.85,
        0,
        0.35,
        { tint: 0xb9b8b0, glow: WASH, shade: 0.7 },
        'flrtb',
      ); // an air conditioner
  }
  if (long && (level > 0 || r() < 0.7)) balcony(m, l, -half + 0.15, half - 0.15, y, 1.15, spec, stone, r);
}
function window_(m, x, y, w, h, stone, r, style) {
  const lit = r() < 0.72,
    cell = lit ? 'room' + Math.floor(r() * COUNT.room) : 'dark' + Math.floor(r() * COUNT.dark),
    strong = lit ? r(0.3, 0.95) : 0.35;
  if (m.fine) {
    // the wall is 20 cm thick: the side of the opening that we see is lit from inside
    for (const s of [-1, 1])
      m.block(x + s * (w / 2 + 0.05) - 0.05, x + s * (w / 2 + 0.05) + 0.05, y, y + h, 0, 0.1, stone, 'flr');
    m.block(x - w / 2 - 0.12, x + w / 2 + 0.12, y - 0.1, y, 0, 0.18, stone, 'flrtb');
  }
  const twice = style.open[0] > 1.6; // wide windows show two rooms side by side
  const parts = twice
    ? [
        [x - w / 2, x],
        [x, x + w / 2],
      ]
    : [[x - w / 2, x + w / 2]];
  for (const [a, b] of parts)
    m.pane(a, b, y, y + h, 0.02, { cell, glow: lit ? 1 : 0.12, shade: strong, rough: 0.2 });
  if (lit && m.fine)
    m.pane(x - w / 2, x + w / 2, y - 0.55, y - 0.1, 0.01, {
      ...stone,
      tint: 0xd89a60,
      shade: [0.2, 1.1 * strong],
    }); // light on the wall below
}
// a slab with a railing. Bars are thin and dark in front of the bright rooms; people hang strings of bulbs on them
function balcony(m, l, x0, x1, y, deep, spec, stone, r) {
  const rail = { tint: 0x201a18, glow: WASH, rough: 0.6 },
    high = 1.0,
    solid = r() < 0.3;
  m.block(x0, x1, y - 0.14, y, 0, deep, { ...stone, shade: 1.15 }, 'flrtb');
  if (solid) m.block(x0, x1, y, y + high, deep - 0.08, deep, { ...stone, shade: [1.2, 0.8] }, 'fklrt');
  else {
    const step = m.fine ? 0.17 : 0.42,
      thick = m.fine ? 0.016 : 0.03;
    for (let x = x0; x <= x1; x += step) m.pane(x - thick, x + thick, y, y + high, deep - 0.02, rail);
    for (const x of [x0, x1])
      for (let z = 0.15; z < deep; z += step)
        m.quad(
          [x, y, z - thick],
          [x, y, z + thick],
          [x, y + high, z + thick],
          [x, y + high, z - thick],
          rail,
        );
    m.block(x0, x1, y + high, y + high + 0.05, deep - 0.05, deep + 0.02, rail, 'ft');
    for (const x of [x0, x1]) m.block(x - 0.03, x + 0.03, y + high, y + high + 0.05, 0, deep, rail, 'lrt');
  }
  if (r() < 0.78) {
    // bulbs in loops along the railing, and round its two sides
    const n = Math.max(1, Math.round((x1 - x0) / 1.6)),
      z = deep + 0.04;
    for (let i = 0; i < n; i++) {
      const [a, b] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n];
      l.string(
        swag([a, y + high, z], [b, y + high, z], 0.3, l.fine ? 5 : 3),
        l.fine ? 0.17 : 0.36,
        l.fine ? 0.07 : 0.1,
        spec.colours,
        { kind: spec.runs, wire: false },
      );
    }
    l.string(
      [
        [x0, y + high, 0.1],
        [x0, y + high, deep],
      ],
      0.25,
      0.08,
      spec.colours,
      { wire: false },
    );
  }
  if (r() < 0.3) for (let x = x0 + 0.3; x < x1; x += 0.6) l.flame([x, y + high + 0.06, deep - 0.02], 0.13);
}

// a tower of offices: glass from the first floor to the roof
function glassFront(m, l, half, top, spec, r) {
  const n = Math.max(1, Math.round((2 * half) / 5)),
    wide = (2 * half) / n;
  for (let y = BASE + 0.1; y < top - 0.5; y += STOREY * 2)
    for (let i = 0; i < n; i++) {
      const x = -half + i * wide,
        to = Math.min(y + STOREY * 2, top - 0.1),
        cell = 'office' + Math.floor(r() * COUNT.office);
      m.pane(
        x + 0.1,
        x + wide - 0.1,
        y,
        to,
        0.06,
        { cell, glow: 0.7, tint: 0xffe6c8, shade: r(0.4, 0.8), rough: 0.15 },
        [0, 0, 1, (to - y) / (STOREY * 2)],
      );
      m.block(x - 0.12, x + 0.12, y, to, 0, 0.3, { tint: 0x5a5f68, glow: WASH, shade: 0.8 }, 'flr');
    }
  // two edges of light from the ground to the roof
  const c = [AQUA, PINK, GOLD][spec.seed % 3].map(v => v * 0.7);
  for (const x of [-half + 0.05, half - 0.05]) l.line([x, BASE, 0.34], [x, top + 0.8, 0.34], 0.06, c);
}

// ------------------------------------------------------------------ the roof
function roof(m, l, half, top, look, r) {
  const stone = { ...look, shade: 0.7 };
  m.block(-half - 0.15, half + 0.15, top - 0.12, top + 0.12, -0.3, 0.32, stone, 'flrtb');
  m.block(-half, half, top + 0.12, top + 0.9, -0.12, 0.05, stone, 'fkt');
  const x = r(-0.5, 0.5) * half;
  if (r() < 0.6)
    m.turned(
      x,
      -3,
      [0.75, top, 0.75, top + 1.5, 0.3, top + 1.75, 0, top + 1.75],
      m.fine ? 10 : 6,
      { tint: 0x23262c, glow: WASH },
      [0.6, 0.9, 1],
    );
  else m.block(x - 1.5, x + 1.5, top, top + 2.3, -5, -2.2, { ...look, shade: 0.4 }, 'flrt');
}

// ------------------------------------------------------------------ what hangs out over the pavement
function signs(m, l, half, top, spec, r) {
  const x = r(-0.6, 0.6) * half,
    steel = { tint: 0x2a2725, glow: WASH };
  if (r() < 0.5) {
    // a box of light with upright letters
    const n = Math.floor(r() * COUNT.blade),
      high = r(2.2, 3.4),
      wide = high / 3.6,
      y = BASE + r(0.4, 1.4);
    upright(m, x, y, y + high, 0.35, 0.35 + wide, 'blade' + n, 0.75);
    for (const h of [y + 0.3, y + high - 0.3])
      m.block(x - 0.03, x + 0.03, h - 0.03, h + 0.03, 0, 0.36, steel, 'lrtb');
  } else if (spec.floors > 3) {
    // tall neon letters on a dark board
    const name = r() < 0.5 ? 'roshni' : 'hotel',
      high = name === 'hotel' ? 6.6 : 6,
      wide = name === 'hotel' ? 1.1 : 1.15,
      y = BASE + 1.4;
    m.block(x - 0.08, x + 0.08, y, y + high, 0.25, 0.25 + wide, { tint: 0x17151a, glow: WASH }, 'fklrtb');
    for (const s of [-1, 1])
      l.picture(name, [x + s * 0.12, y + high / 2, 0.25 + wide / 2], high, {
        way: 'side',
        strong: 1.25,
        back: s > 0,
      });
    l.patch(x, y + high / 2, 0.06, 2.6, high * 0.7, [0.05, 0.014, 0.008]);
  } else {
    const name = ['flamingo', 'paan', 'arrow'][Math.floor(r() * 3)],
      high = name === 'flamingo' ? 3 : 1.6,
      y = BASE + 0.8;
    m.block(
      x - 0.05,
      x + 0.05,
      y,
      y + high,
      0.3,
      0.3 + (name === 'flamingo' ? 1.5 : 1.6),
      { tint: 0x17151a, glow: WASH },
      'fklrtb',
    );
    for (const s of [-1, 1])
      l.picture(name, [x + s * 0.09, y + high / 2, name === 'flamingo' ? 1.05 : 1.1], high, {
        way: 'side',
        strong: 1.25,
        back: s > 0,
      });
  }
}
// a flat box across the pavement, with the same picture on both of its sides
function upright(m, x, y0, y1, z0, z1, cell, glow) {
  const look = { cell, glow };
  m.quad([x - 0.09, y0, z0], [x - 0.09, y0, z1], [x - 0.09, y1, z1], [x - 0.09, y1, z0], look);
  m.quad([x + 0.09, y0, z1], [x + 0.09, y0, z0], [x + 0.09, y1, z0], [x + 0.09, y1, z1], look);
  m.block(x - 0.09, x + 0.09, y0, y1, z0, z1, { tint: 0x2c2523, glow: WASH }, 'fktb');
}

// ------------------------------------------------------------------ the festival
function decorate(m, l, half, top, spec, r) {
  const fine = l.fine,
    c = spec.colours,
    how = { kind: spec.runs, wire: false };
  // a chain along the edge of the roof
  l.string(
    swag([-half, top + 0.85, 0.12], [half, top + 0.85, 0.12], 0, 1),
    fine ? 0.28 : 0.6,
    fine ? 0.09 : 0.13,
    c,
    how,
  );
  if (spec.curtain) {
    // chains that hang down from the roof like a curtain of light
    const step = fine ? 0.55 : 1.1,
      far = Math.min(top - BASE - 0.6, STOREY * 3);
    for (let x = -half + 0.3, i = 0; x < half; x += step, i++) {
      const long = far * (0.72 + 0.28 * hash(i * 7 + spec.seed));
      l.string(
        [
          [x, top - 0.2, 0.62],
          [x, top - long, 0.62],
        ],
        fine ? 0.3 : 0.62,
        fine ? 0.065 : 0.1,
        [c[i % c.length]],
        how,
      );
    }
  } else if (r() < 0.5) {
    const n = Math.max(2, Math.round((2 * half) / 2.6)),
      w = (2 * half) / n;
    for (let i = 0; i < n; i++)
      l.string(
        swag([-half + i * w, top, 0.36], [-half + (i + 1) * w, top, 0.36], 0.9, fine ? 8 : 4),
        fine ? 0.24 : 0.5,
        fine ? 0.08 : 0.11,
        c,
        how,
      );
  }
  // clay lamps in a row before the door, and a pattern of powder between them
  if (r() < 0.55) {
    const x = r(-0.4, 0.4) * half;
    m.quad([x - 0.95, 0.03, 2.5], [x + 0.95, 0.03, 2.5], [x + 0.95, 0.03, 0.6], [x - 0.95, 0.03, 0.6], {
      cell: 'rangoli' + (spec.seed % 2),
      glow: 0.1,
      tint: 0xffffff,
    });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      clayLamp(m, l, x + Math.cos(a) * 1.05, 0.03, 1.55 + Math.sin(a) * 1.05);
    }
  }
}
export function clayLamp(m, l, x, y, z) {
  if (m.fine) m.turned(x, z, [0.03, y, 0.075, y + 0.045, 0.05, y + 0.04], 6, { tint: 0xa8512a, glow: 0.3 });
  l.flame([x, y + 0.07, z], 0.15);
}

// ------------------------------------------------------------------ the plan
export const LEFT = -1,
  RIGHT = 1;
export const RIVER = [200, 440]; // here the right side is open to the river
export const CLOCK = 112, // squares on the left side: the clock tower,
  TEMPLE = 312; // and the temple
const GAPS = {
  [LEFT]: [
    [CLOCK - 9, CLOCK + 9],
    [TEMPLE - 12, TEMPLE + 12],
  ],
  [RIGHT]: [RIVER],
};
const PALETTES = [[WARM], [GOLD], [WARM], [GOLD, RED], MANY, [WARM, GREEN], [GOLD, PINK], [AQUA, GOLD]];

function row(side, from, to) {
  const r = dice(from * 3 + side + 50),
    list = [],
    styles = Object.keys(STYLES);
  let sum = 0,
    last = '';
  while (to - from - sum > 5) {
    const wide = r(7.2, 12.5);
    list.push(wide);
    sum += wide;
  }
  let at = from;
  return list.map((width, i) => {
    const wide = (width * (to - from)) / sum;
    let style = last;
    while (style === last) style = styles[Math.floor(r() * styles.length)];
    last = style;
    at += wide;
    const middle = at - wide / 2;
    return {
      x: (middle + LONG) % LONG,
      z: side * r(9.2, 10.6),
      turn: side === LEFT ? 0 : Math.PI,
      wide,
      style,
      floors: style === 'offices' ? 4 + Math.floor(r() * 3) : 2 + Math.floor(r() * 3.4),
      tint: TINTS[Math.floor(r() * TINTS.length)],
      colours: PALETTES[Math.floor(r() * PALETTES.length)],
      runs: r() < 0.25 ? KIND.CHASE : KIND.BULB,
      curtain: r() < 0.3,
      bare: i === 0 || i === list.length - 1,
      seed: Math.floor(r() * 9999),
    };
  });
}
// all houses, in the order in which you pass them
export function plan() {
  const all = [];
  for (const side of [LEFT, RIGHT]) {
    const gaps = GAPS[side];
    let from = gaps[gaps.length - 1][1] - LONG; // the row goes on from the end of the street to its beginning
    for (const [a, b] of gaps) {
      all.push(...row(side, from, a));
      from = b;
    }
  }
  // behind the squares the city goes on
  for (const [x, wide] of [
    [CLOCK, 22],
    [TEMPLE, 28],
  ])
    for (const house of row(LEFT, x - wide / 2, x + wide / 2)) all.push({ ...house, z: -27, curtain: false });
  return all.sort((a, b) => a.x - b.x);
}
