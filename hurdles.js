/*
  hurdles.js: what you jump over, and (from overhead.js) what you slide under.

  Every one says from far away what to do. The ones to jump over are solid, wide, and end below 0.95 m. How long and how
  high each of them is, stands in KINDS in run.js: what you see is what you hit.
*/
import * as THREE from './three.module.min.js';
import { dusty } from './air.js';
import { V, box, canvas, lathe, loft, patch } from './shapes.js';
import { photo, shared } from './kit.js';
import { cards, leafy } from './plants.js';
import {
  IRON,
  ROPE,
  RUBBER,
  STEEL,
  WOOD,
  bend,
  bumps,
  crop,
  dice,
  grime,
  group,
  join,
  mesh,
  painted,
  pipe,
  rounded,
  scratches,
  shapeOf,
  solid,
  spot,
  sprinkled,
} from './parts.js';
import { OVERHEAD } from './overhead.js';
import { TAU, clamp, hash, lerp, smooth } from './sums.js';

// lamps that blink in turn, one at either end. uTime stands still for people who do not want flashing things: then one of them just shines
const lamp = patch(
  new THREE.MeshStandardMaterial({
    color: 0xd06a08,
    roughness: 0.15,
    emissive: 0xff7a10,
    emissiveIntensity: 16,
  }),
  {},
  [],
  [
    ['#include <common>', 'uniform float uTime;'],
    [
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance *= mix(.02, 1., step(.5, fract(uTime * .8 + step(0., vOwn.z) * .5 + .6)));',
    ],
  ],
);

// ================================================================== low
// ------------------------------------------------------------------ a police barrier of steel pipe and sheet
function barrierPicture() {
  return canvas(1024, 352, (g, w) => {
    const r = dice(1),
      h = 320,
      black = '#1a1714',
      yellow = '#e3a20d';
    g.fillStyle = yellow;
    g.fillRect(0, 0, w, 352);
    g.fillStyle = black;
    for (let x = -h; x < w + h; x += 168) {
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + 84, h);
      g.lineTo(x + 84 + 190, 0);
      g.lineTo(x + 190, 0);
      g.fill();
    }
    g.fillStyle = yellow;
    g.fillRect(214, 0, 596, h);
    g.strokeStyle = black;
    g.lineWidth = 9;
    g.strokeRect(232, 17, 560, h - 34);
    g.fillStyle = black;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 226px Hind, "Trebuchet MS", sans-serif';
    g.fillText('SLOW', w / 2, h / 2 + 14, 500);
    g.fillStyle = 'rgba(255,240,200,.14)';
    g.fillRect(0, 0, w, 40);
    scratches(g, w, h, r, 90, '235,225,200', 46);
    scratches(g, w, h, r, 60, '40,30,22', 70);
    grime(g, w, h, r, 260);
  });
}
function barrier() {
  const X = 0.25,
    Z = 1.06,
    plain = g => spot(g, 0.5, 0.03),
    steel = [],
    bits = [],
    lamps = [];
  const dent = (y, z) =>
    0.007 * Math.sin(z * 2.9 + 1) * Math.sin(y * 6) +
    0.018 * Math.exp(-((z - 0.42) ** 2 + (y - 0.52) ** 2) / 0.012) -
    0.013 * Math.exp(-((z + 0.7) ** 2 + (y - 0.7) ** 2) / 0.02);
  const sheet = new THREE.BoxGeometry(0.022, 0.64, 2.05, 1, 6, 18).translate(X - 0.032, 0.545, 0),
    side = 7 * 19,
    uv = sheet.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const seen = i >= side && i < side * 2;
    uv.setXY(i, seen ? uv.getX(i) : 0.5, seen ? lerp(32 / 352, 1, uv.getY(i)) : 0.03);
  } // only the side towards the player has the picture
  steel.push(
    bend(sheet, p => {
      p.x += dent(p.y, p.z);
    }),
    plain(
      pipe(
        rounded(
          [
            [X, 0.06, -Z],
            [X, 0.905, -Z],
            [X, 0.905, Z],
            [X, 0.06, Z],
          ],
          0.1,
        ),
        0.021,
      ),
    ),
    plain(
      pipe(
        [
          [X, 0.13, -Z],
          [X, 0.13, Z],
        ],
        0.016,
        6,
      ),
    ),
  );
  for (let i = -4; i <= 4; i++)
    steel.push(
      plain(
        pipe(
          [
            [X, 0.13, i * 0.235],
            [X, 0.24, i * 0.235],
          ],
          0.009,
          5,
        ),
      ),
    );
  for (const s of [-1, 1]) {
    steel.push(
      plain(
        pipe(
          [
            [0.02, 0.05, s * Z],
            [0.48, 0.05, s * Z],
          ],
          0.02,
          6,
        ),
      ),
      plain(
        pipe(
          [
            [0.05, 0.06, s * Z],
            [X, 0.4, s * Z],
            [0.45, 0.06, s * Z],
          ],
          0.013,
          5,
        ),
      ),
    );
    for (const x of [0.035, 0.465])
      bits.push([new THREE.CylinderGeometry(0.034, 0.042, 0.045, 10).translate(x, 0.0225, s * Z), RUBBER]);
    for (const y of [0.3, 0.79])
      bits.push([new THREE.SphereGeometry(0.014, 6, 4).translate(X - 0.045, y, s * 0.98), STEEL]);
    // a lamp at either end, clamped to the upper pipe
    const face = g => g.rotateZ(Math.PI / 2).translate(X - 0.045, 0.895, s * 0.8);
    bits.push([
      face(
        lathe(
          [
            [0.0, -0.05],
            [0.05, -0.05],
            [0.066, -0.02],
            [0.072, 0.018],
            [0.064, 0.02],
          ],
          16,
        ),
      ),
      RUBBER,
    ]);
    lamps.push(
      face(
        lathe(
          [
            [0.064, 0.012],
            [0.056, 0.03],
            [0.034, 0.042],
            [0.0, 0.046],
          ],
          16,
        ),
      ),
    );
  }
  return group(
    mesh(join(steel.map(g => [g, {}])), painted(shared('barrier', barrierPicture))),
    mesh(join(bits), solid),
    mesh(join(lamps.map(g => [g, {}])), lamp),
  );
}

// ------------------------------------------------------------------ three traffic cones with striped boards between them
function conesPicture() {
  return canvas(1024, 512, (g, w, h) => {
    const r = dice(2),
      at = y => h * (1 - y / 0.85),
      band = (y0, y1, colour) => {
        g.fillStyle = colour;
        g.fillRect(0, at(y1), 256, at(y0) - at(y1));
      };
    g.fillStyle = '#e4e0d6';
    g.fillRect(0, 0, w, h);
    band(0, 0.85, '#e8531a');
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(${r() < 0.6 ? '255,190,140' : '110,40,14'},${r(0.02, 0.1)})`;
      g.fillRect(r(0, 256), 0, r(2, 26), h);
    } // faded by the sun, in streaks
    for (const [y0, y1] of [
      [0.36, 0.49],
      [0.575, 0.665],
    ]) {
      band(y0, y1, '#dcd8cc');
      g.strokeStyle = 'rgba(120,120,120,.25)';
      g.lineWidth = 1;
      for (let x = -40; x < 260; x += 9)
        for (const s of [1, -1]) {
          g.beginPath();
          g.moveTo(x, at(y0));
          g.lineTo(x + s * 40, at(y1));
          g.stroke();
        }
    }
    g.save();
    g.beginPath();
    g.rect(0, 0, 256, h);
    g.clip();
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(24,20,18,${r(0.15, 0.65)})`;
      g.lineWidth = r(2, 12);
      const x = r(0, 256),
        y = at(r(0.04, 0.5));
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + r(-30, 30), y + r(-8, 8), x + r(-60, 60), y + r(-14, 14));
      g.stroke();
    } // rubbed by tyres
    grime(g, 256, h, r, 240, '70,58,46', 0.2);
    g.restore();
    for (const y of [16, 176]) {
      // two boards
      g.save();
      g.beginPath();
      g.rect(272, y, 736, 140);
      g.clip();
      g.fillStyle = '#e6e2d8';
      g.fillRect(272, y, 736, 140);
      g.fillStyle = '#c3211a';
      for (let x = 160; x < w + 140; x += 172) {
        g.beginPath();
        g.moveTo(x, y + 140);
        g.lineTo(x + 86, y + 140);
        g.lineTo(x + 176, y);
        g.lineTo(x + 90, y);
        g.fill();
      }
      g.translate(272, y);
      scratches(g, 736, 140, r, 60, '40,30,24', 60);
      scratches(g, 736, 140, r, 40, '240,236,225', 40);
      grime(g, 736, 140, r, 160, '80,66,50', 0.22);
      g.restore();
    }
  });
}
function cones() {
  const plastic = [],
    bits = [],
    X = 0.32;
  [
    [-0.93, 0.02, 1],
    [0.03, -0.035, 2],
    [0.94, 0.05, 3],
  ].forEach(([z, lean, seed]) => {
    const c = lathe(
        [
          [0.15, 0.03],
          [0.143, 0.06],
          [0.1, 0.36],
          [0.0815, 0.49],
          [0.0695, 0.575],
          [0.0565, 0.665],
          [0.036, 0.815],
          [0.03, 0.828],
          [0.022, 0.826],
          [0.026, 0.72],
        ],
        18,
      ),
      t = c.attributes.uv;
    for (let i = 0; i < t.count; i++)
      t.setXY(i, ((t.getX(i) + seed * 0.31) % 1) * 0.23 + 0.005, c.attributes.position.getY(i) / 0.85);
    const place = g =>
      g
        .rotateY(seed * 1.3)
        .rotateZ(-lean * 0.5)
        .rotateX(lean)
        .translate(X + (seed - 2) * 0.012, 0, z);
    bend(c, p => {
      const k = 1 + 0.05 * Math.sin(Math.atan2(p.z, p.x) * 2 + seed) * smooth(0, 0.5, p.y);
      p.x *= k;
      p.z /= k;
    });
    plastic.push([place(c), {}]);
    bits.push(
      [place(box(-0.185, 0.185, 0, 0.042, 0.37, 0.022)), RUBBER],
      [place(new THREE.TorusGeometry(0.052, 0.012, 5, 12).rotateX(Math.PI / 2).translate(0, 0.7, 0)), RUBBER],
    );
  });
  [
    [-0.45, 0.7, 0.02],
    [0.485, 0.705, -0.015],
    [-0.45, 0.36, -0.03],
    [0.485, 0.35, 0.02],
  ].forEach(([z, y, tip], i) => {
    const b = new THREE.BoxGeometry(0.02, 0.165, 0.95),
      t = b.attributes.uv,
      top = i % 2 ? 176 : 16;
    for (let k = 0; k < t.count; k++) {
      const seen = k >= 4 && k < 8;
      t.setXY(
        k,
        seen ? lerp(272, 1008, t.getX(k)) / 1024 : 0.27,
        seen ? 1 - (top + 140 * (1 - t.getY(k))) / 512 : 0.7,
      );
    }
    plastic.push([b.rotateX(tip).translate(X - 0.075 - (y < 0.5 ? 0.05 : 0), y, z), {}]);
  });
  return group(
    mesh(join(plastic), painted(shared('cones', conesPicture), { worn: 0.0, rough: 0.5 })),
    mesh(join(bits), solid),
  );
}

// ------------------------------------------------------------------ a heap: salt in the desert, snow in the mountains
const white = () =>
  shared('heap', () =>
    sprinkled(
      new THREE.MeshStandardMaterial({
        color: 0xc4c0b8,
        roughness: 0.9,
        normalMap: photo('gravel_normal.webp', { data: true }),
        normalScale: new THREE.Vector2(1.5, 1.5),
        vertexColors: true,
      }),
      0.3,
      {},
      [],
      [
        [
          '#include <color_fragment>',
          `float damp = airNoise(vOwn * 3.1 + 5.), grain = airNoise(vOwn * 34.) * .5 + airNoise(vOwn * 120.) * .5;
       diffuseColor.rgb *= mix(vec3(.84, .82, .77), vec3(1.21, 1.23, 1.27), smoothstep(.25, .75, damp)) * (.72 + .5 * grain);`,
        ],
        // light gets into the grains and comes out again somewhere else: that is why shadows on salt and snow are soft
        [
          '#include <lights_fragment_end>',
          `{ float in_ = max(dot(normal, directLight.direction) * .5 + .5, 0.);
         reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(.12, .14, .18) * in_ * RECIPROCAL_PI; }`,
        ],
      ],
    ),
  );
function heap(look) {
  const nx = 22,
    nz = 34,
    pos = [],
    uv = [],
    idx = [],
    r = dice(30 + look),
    s = look * 7.7;
  const high = (x, z) => {
    const across = Math.max(0, Math.abs(z + 0.1 * Math.sin(s)) - 0.46),
      d = Math.hypot((x - 0.76) * 1.04, across * 1.05),
      soft = Math.sqrt(d * d + 0.012) - 0.11;
    let y = 0.8 - 1.06 * soft;
    y +=
      0.05 * Math.exp(-(((d - 0.74) / 0.1) ** 2)) +
      (bumps(x * 4.2 + s, z * 4.2, 1) - 0.5) * 0.17 +
      (bumps(x * 11, z * 11 + s, 2) - 0.5) * 0.075;
    y -= 0.15 * smooth(0.3, 0.12, Math.hypot(x - 0.3, z - 0.55 + look * 1.0)); // somebody has taken a shovelful
    return clamp(y, -0.1, 0.8);
  };
  for (let i = 0; i <= nx; i++)
    for (let k = 0; k <= nz; k++) {
      const x = lerp(-0.1, 1.6, i / nx),
        z = lerp(-1.24, 1.24, k / nz);
      pos.push(x, high(x, z), z);
      uv.push((x + high(x, z) * 0.4) / 0.55, z / 0.55);
    }
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      const a = i * (nz + 1) + k,
        b = a + nz + 1;
      if (Math.max(pos[a * 3 + 1], pos[a * 3 + 4], pos[b * 3 + 1], pos[b * 3 + 4]) > -0.06)
        idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const dirty = p => lerp(0.62, 1, smooth(-0.02, 0.2, p.y + (bumps(p.x * 7, p.z * 7, 3) - 0.5) * 0.16)),
    parts = [[shapeOf(pos, uv, idx), { shade: dirty, colour: 0xfffaf2 }]];
  for (let i = 0; i < 34; i++) {
    const a = r(0, TAU),
      size = 0.014 + 0.055 * r() ** 2.2,
      out = r(0.8, 1.04),
      x = 0.76 + Math.cos(a) * 0.8 * out,
      z = Math.sin(a) * 1.16 * out;
    parts.push([
      bend(new THREE.IcosahedronGeometry(size, 0), p =>
        p.multiplyScalar(0.7 + 0.6 * hash(p.x * 91 + p.y * 37 + i)),
      )
        .rotateY(a)
        .translate(x, Math.max(high(x, z), 0) + size * 0.45, z),
      { shade: () => 0.92 },
    ]);
  }
  // a shovel, left in the heap
  const bits = [
    [
      pipe(
        [
          [0.52, 0.66, 0.36],
          [0.36, 0.56, 0.74],
          [0.18, 0.43, 1.12],
        ],
        0.017,
        7,
      ),
      WOOD,
    ],
    [
      loft(
        [
          [0.58, 0.68, 0.24, 0.022, 0.022],
          [0.5, 0.64, 0.42, 0.024, 0.024],
        ],
        7,
      ).deleteAttribute('color'),
      IRON,
    ],
  ];
  return group(mesh(join(parts), white()), mesh(join(bits), solid));
}

// ------------------------------------------------------------------ crates full of oranges
// a board cut from the photograph wood_planks: its longest side runs along the grain. It has no back and no underside: nobody sees them
const PLANKS = [0.004, 0.121, 0.238, 0.352, 0.459, 0.562, 0.665, 0.778, 0.883, 0.993]; // where the gaps between the planks are in the photograph
function board(x0, x1, y0, y1, z0, z1, r) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      (z0 + z1) / 2,
    ),
    size = [x1 - x0, y1 - y0, z1 - z0],
    long = size.indexOf(Math.max(...size));
  const p = g.attributes.position,
    n = g.attributes.normal,
    uv = g.attributes.uv,
    k = Math.floor(r(0, 9)),
    left = PLANKS[k] + 0.01,
    right = PLANKS[k + 1] - 0.008,
    start = r(0, 1),
    shift = r(0, 0.03);
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i) - x0, p.getY(i) - y0, p.getZ(i) - z0],
      faces = [n.getX(i), n.getY(i), n.getZ(i)].findIndex(v => Math.abs(v) > 0.5),
      across = [0, 1, 2].find(a => a !== long && a !== faces);
    uv.setXY(
      i,
      Math.min(right, left + shift + q[across]),
      start + (faces === long ? q[3 - across - faces] : q[long]),
    );
  }
  g.setIndex(
    [...g.index.array].filter((_, i) => {
      const f = Math.floor(i / 6);
      return f !== 0 && f !== 3;
    }),
  );
  return g; // sides: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z
}
const timber = () =>
  shared('timber', () =>
    dusty(
      new THREE.MeshStandardMaterial({
        map: photo('wood_planks_color.webp'),
        normalMap: photo('wood_planks_normal.webp', { data: true }),
        color: new THREE.Color(2.5, 1.95, 1.28),
        roughness: 0.85,
        vertexColors: true,
      }),
    ),
  );
function labelPicture() {
  return canvas(512, 256, (g, w, h) => {
    const r = dice(5);
    for (const [x, sky, land, text] of [
      [0, '#1f5f7a', '#2f7d3a', 'SUNRISE'],
      [256, '#c8391f', '#f0b323', 'GOLDEN'],
    ]) {
      g.save();
      g.beginPath();
      g.rect(x, 0, 256, h);
      g.clip();
      g.translate(x, 0);
      g.fillStyle = sky;
      g.fillRect(0, 0, 256, h);
      g.fillStyle = '#f7d98c';
      for (let i = 0; i < 18; i++) {
        const a = (-i / 18) * Math.PI;
        g.beginPath();
        g.moveTo(128, 170);
        g.lineTo(128 + 260 * Math.cos(a), 170 + 260 * Math.sin(a));
        g.lineTo(128 + 260 * Math.cos(a - 0.08), 170 + 260 * Math.sin(a - 0.08));
        g.fill();
      }
      g.fillStyle = land;
      g.fillRect(0, 168, 256, 90);
      for (const [cx, cy, q] of [
        [92, 140, 44],
        [164, 142, 42],
        [128, 118, 46],
      ]) {
        const c = g.createRadialGradient(cx - 14, cy - 16, 4, cx, cy, q);
        c.addColorStop(0, '#ffc45a');
        c.addColorStop(0.6, '#f08a1c');
        c.addColorStop(1, '#b9500c');
        g.fillStyle = c;
        g.beginPath();
        g.arc(cx, cy, q, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#fff3d6';
      g.textAlign = 'center';
      g.font = '700 44px Hind, "Trebuchet MS", sans-serif';
      g.fillText(text, 128, 52, 230);
      g.font = '700 38px Hind, "Trebuchet MS", sans-serif';
      g.fillText('ORANGES', 128, 232, 220);
      g.strokeStyle = '#fff3d6';
      g.lineWidth = 8;
      g.strokeRect(7, 7, 242, h - 14);
      scratches(g, 256, h, r, 26, '240,232,215', 40);
      grime(g, 256, h, r, 120, '90,70,44', 0.18);
      g.restore();
    }
  });
}
function crates(look) {
  const r = dice(50 + look),
    wood = [],
    bits = [[box(0.05, 0.85, 0, 0.78, 2.06, 0.01), { colour: 0x2a1a0e, rough: 1 }]],
    labels = [],
    W = 0.53,
    H = 0.283,
    D = 0.43,
    tones = [0xffffff, 0xf0dcc0, 0xffe9cc, 0xd9c2a6, 0xe8d6c4];
  const add = (g, turn) =>
      wood.push([
        turn(g),
        { colour: tones[Math.floor(r(0, 5))], shade: p => lerp(0.7, 1, smooth(0, 0.3, p.y)) },
      ]),
    open = look ? [1, 2] : [0, 2];
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 4; i++)
      for (let deep = row === 2 ? 1 : 0; deep >= 0; deep--) {
        const y = row * (H + 0.004),
          z = (i - 1.5) * (W + 0.008) + r(-0.012, 0.012),
          x = deep * (D + 0.01) + (deep ? 0 : r(0, 0.018)),
          a = r(-0.025, 0.025),
          turn = g =>
            g
              .translate(-x - D / 2, 0, -z)
              .rotateY(a)
              .translate(x + D / 2, y, z),
          z0 = z - W / 2,
          z1 = z + W / 2;
        if (!deep) {
          for (let k = 0; k < 3; k++) {
            const y0 = 0.008 + k * 0.096 + r(-0.006, 0.006);
            add(board(x, x + 0.011, y0, y0 + r(0.07, 0.082), z0 + r(0, 0.01), z1 - r(0, 0.01), r), turn);
          }
          for (const s of [z0 + 0.012, z1 - 0.05])
            add(board(x + 0.012, x + 0.045, 0, H - 0.004, s, s + 0.038, r), turn);
        }
        if (i === 0 || i === 3)
          for (let k = 0; k < 3; k++) {
            const y0 = 0.008 + k * 0.096,
              s = i ? z1 - 0.011 : z0;
            add(board(x + 0.012, x + D, y0, y0 + 0.076, s, s + 0.011, r), turn);
          }
        if (row < 2) continue;
        if (open.includes(i) && !deep) {
          add(board(x + D - 0.011, x + D, H - 0.09, H, z0, z1, r), turn);
          for (let a = 0; a < 4; a++)
            for (let b = 0; b < 5; b++) {
              const q = r(0.043, 0.05),
                g = new THREE.SphereGeometry(q, 7, 3, 0, TAU, 0, Math.PI * 0.62)
                  .rotateX(r(-0.4, 0.4))
                  .translate(
                    x + 0.062 + a * 0.098 + r(-0.008, 0.008),
                    y +
                      H -
                      0.03 +
                      r(-0.012, 0.018) +
                      0.035 * Math.sin((Math.PI * (a + 0.5)) / 4) * Math.sin((Math.PI * (b + 0.5)) / 5),
                    z0 + 0.07 + b * 0.098 + r(-0.008, 0.008),
                  );
              bits.push([
                g,
                { colour: ['#e8790c', '#ee8c14', '#e36c0a', '#f0a024'][Math.floor(r(0, 4))], rough: 0.42 },
              ]);
            }
        } else
          for (let k = 0; k < 4; k++) {
            const x0 = x + 0.004 + k * 0.108;
            add(
              board(x0, x0 + r(0.08, 0.098), H - 0.002, H + 0.009, z0 + r(0, 0.012), z1 - r(0, 0.012), r),
              turn,
            );
          }
      }
  [
    [0, 0],
    [0, 2],
    [1, 1],
    [1, 3],
    [2, 0],
    [2, 2],
  ].forEach(([row, i], k) => {
    const g = new THREE.PlaneGeometry(0.23, 0.155)
      .rotateZ(r(-0.05, 0.05))
      .rotateY(-Math.PI / 2)
      .translate(-0.004, row * (H + 0.004) + 0.145, (i - 1.5) * (W + 0.008) + r(-0.05, 0.05));
    labels.push([crop(g, (k % 2) * 0.5, 0, (k % 2) * 0.5 + 0.5, 1), {}]);
  });
  for (const z of [-0.6, 0.52])
    bits.push([
      pipe(
        rounded(
          [
            [0.9, 0.02, z + 0.02],
            [0.885, 0.875, z],
            [-0.012, 0.875, z + 0.03],
            [-0.014, 0.01, z - 0.02],
          ],
          0.03,
          2,
        ),
        0.009,
        5,
      ),
      ROPE,
    ]);
  return group(
    mesh(join(wood), timber()),
    mesh(join(bits), solid),
    mesh(join(labels), painted(shared('labels', labelPicture), { worn: 0.0, rough: 0.7 })),
  );
}

// ------------------------------------------------------------------ a tree trunk that has fallen across the lane
const bark = () =>
  shared('fallen tree', () =>
    dusty(
      patch(
        new THREE.MeshStandardMaterial({
          map: photo('bark_oak_rough.webp'),
          normalMap: photo('bark_oak_rough_normal.webp', { data: true }),
          normalScale: new THREE.Vector2(2, 2),
          roughness: 0.95,
          vertexColors: true,
        }),
        {},
        [],
        [
          // moss: where it is damp, on top
          [
            '#include <normal_fragment_maps>',
            '{ float up_ = dot(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)), n_ = airNoise(vOwn * 4.) * .65 + airNoise(vOwn * 19.) * .35, moss = smoothstep(.62, .86, n_ + up_ * .30); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .115, .018) * (.6 + 1.1 * airNoise(vOwn * 70.)), moss); }',
          ],
        ],
      ),
    ),
  );
function log(look) {
  const sides = 26,
    long = 15,
    r = dice(70 + look),
    pos = [],
    uv = [],
    idx = [],
    mid = V(0.4, 0.355, 0),
    way = look ? -1 : 1;
  const thick = (t, a) =>
    lerp(0.325, 0.375, t) *
      (1 +
        0.05 * Math.sin(a * 3 + t * 5) +
        0.035 * Math.sin(a * 7 - t * 9) +
        0.05 * (bumps(a * 3, t * 6, look) - 0.5)) +
    0.05 * Math.exp(-(((t - 0.34) / 0.07) ** 2 + ((a - 2.2) / 0.5) ** 2));
  const at = (t, a) => {
    const q = thick(t, a);
    return [
      mid.x + Math.cos(a) * q * 0.98,
      Math.max(-0.05, mid.y + Math.sin(a) * q),
      way * lerp(-1.08, 1.08, t) + 0.05 * Math.sin(a * 4 + t * 9) * (t < 0.1 || t > 0.9),
    ];
  };
  for (let i = 0; i <= long; i++)
    for (let k = 0; k <= sides; k++) {
      const t = i / long,
        a = (k / sides) * TAU;
      pos.push(...at(t, a % TAU));
      uv.push((k / sides) * 3, (t * 2.16) / 1.5);
    }
  for (let i = 0; i < long; i++)
    for (let k = 0; k < sides; k++) {
      const a = i * (sides + 1) + k,
        b = a + sides + 1;
      idx.push(...(way > 0 ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1]));
    }
  const trunk = shapeOf(pos, uv, idx),
    N = trunk.attributes.normal;
  for (let i = 0; i <= long; i++) {
    const a = i * (sides + 1),
      b = a + sides,
      v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, v.x, v.y, v.z);
    N.setXYZ(b, v.x, v.y, v.z);
  }
  const rind = [[trunk, { shade: p => lerp(0.45, 1, smooth(0, 0.3, p.y)) }]],
    wood = [];
  // where it broke: a crown of long splinters
  for (const end of [0, 1]) {
    const s = end ? way : -way,
      rings = [1, 0.86, 0.62, 0.34, 0],
      p2 = [],
      i2 = [],
      n = sides;
    rings.forEach((q, j) => {
      for (let k = 0; k <= n; k++) {
        const a = ((k % n) / n) * TAU,
          e = at(end, a),
          spike =
            j === 0
              ? 0
              : j === rings.length - 1
                ? 0.03
                : 0.13 * hash((k % n) * 7.7 + j * 31 + end * 5 + look) ** 2.2 - 0.035 * j;
        p2.push(lerp(mid.x, e[0], q), lerp(mid.y, e[1], q), e[2] + s * spike);
      }
    });
    for (let j = 0; j < rings.length - 1; j++)
      for (let k = 0; k < n; k++) {
        const a = j * (n + 1) + k,
          b = a + n + 1;
        i2.push(...(s > 0 ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1]));
      }
    const cap = shapeOf(
      p2,
      p2.flatMap((v, i) => (i % 3 === 0 ? [v, 0] : [])),
      i2,
    ).toNonIndexed();
    cap.computeVertexNormals();
    wood.push([
      cap,
      {
        colour: 0xb98d55,
        rough: 0.8,
        shade: p => 0.55 + 0.75 * hash(Math.round(Math.atan2(p.y - mid.y, p.x - mid.x) * 9) * 3.3 + end),
      },
    ]);
  }
  // stubs of branches
  for (const [t, a, l] of [
    [0.34, 2.2, 0.16],
    [0.7, 1.1, 0.1],
    [0.55, 2.75, 0.12],
  ]) {
    const e = V(...at(t, a)),
      out = V(Math.cos(a), Math.sin(a), r(-0.5, 0.5)).normalize(),
      tip = e.clone().addScaledVector(out, l),
      low = e.clone().addScaledVector(out, -0.08),
      q = 0.045 + 0.02 * r();
    if (tip.y > 0.8) tip.y = 0.8;
    rind.push([
      pipe([low.toArray(), e.toArray(), tip.toArray()], [q * 1.5, q * 1.05, q * 0.85], 9, false),
      { shade: () => 0.8 },
    ]);
    wood.push([
      bend(new THREE.ConeGeometry(q * 0.84, 0.035, 9, 1, true), p => {
        p.y += 0.04 * hash(p.x * 77 + p.z * 13) * (p.y > 0 ? 0 : 1);
      })
        .applyQuaternion(
          new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), tip.clone().sub(e).normalize()),
        )
        .translate(tip.x, tip.y, tip.z),
      { colour: 0xc39a62, rough: 0.8 },
    ]);
  }
  const twigs = cards(
    [
      [0.3, 0.62, -0.72, -0.5, 0.25, -0.8, 0.6],
      [0.25, 0.56, 0.62, -0.65, 0.1, 0.5, 0.55],
      [0.5, 0.66, 0.2, 0.3, 0.1, 0.9, 0.55],
    ].map(([x, y, z, dx, dy, dz, l], i) => ({
      at: V(x, y, z * way),
      dir: V(dx, dy, dz * way),
      face: V(-0.3, 1, 0.2),
      length: l,
      width: l * 0.9,
      droop: 0.12,
      steps: 3,
      crop: i % 2 ? [1, 0, 0, 1] : [0, 0, 1, 1],
    })),
  );
  return group(
    mesh(join(rind), bark()),
    mesh(join(wood), solid),
    mesh(twigs, leafy('branch_oak_green', { wind: 0.02, tint: 0xcfc79a })),
  );
}

// ------------------------------------------------------------------ rocks from a landslide, in the earth that came down with them
// a ball cut flat by a few planes, as if it had been broken out of a cliff
function stone(size, seed, detail = 2) {
  const r = dice(seed),
    cuts = Array.from({ length: 16 }, () => ({
      n: V(r(-1, 1), r(-1, 1), r(-1, 1)).normalize(),
      d: r(0.45, 0.74),
    }));
  const g = weld(new THREE.IcosahedronGeometry(1, detail));
  bend(g, p => {
    for (const { n, d } of cuts) {
      const t = p.dot(n) - d;
      if (t > 0) p.addScaledVector(n, -t * 0.94);
    }
    p.multiplyScalar(1.45 + 0.1 * (bumps(p.x * 5 + seed, p.y * 5 + p.z * 3, seed) - 0.5)).multiply(
      V(...size),
    );
  });
  return crisp(wrap(g, 1.1, seed), 0.75);
}
// points at the same spot become one point, so that light flows smoothly over the edges
function weld(g) {
  const p = g.attributes.position,
    seen = new Map(),
    pos = [],
    idx = [];
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)],
      key = q.map(v => Math.round(v * 1e4)).join();
    if (!seen.has(key)) {
      seen.set(key, pos.length / 3);
      pos.push(...q);
    }
    idx.push(seen.get(key));
  }
  return shapeOf(pos, new Array((pos.length / 3) * 2).fill(0), idx);
}
// lay a picture round a shape from three sides, like wrapping a parcel. size: metres of one copy
function wrap(shape, size, shift = 0) {
  const g = shape.index ? shape.toNonIndexed() : shape,
    p = g.attributes.position,
    uv = g.attributes.uv,
    a = V(0, 0, 0),
    b = V(0, 0, 0),
    c = V(0, 0, 0);
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    const n = b.cross(c),
      f = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)],
      side = f.indexOf(Math.max(...f));
    for (let k = i; k < i + 3; k++) {
      const q = [p.getX(k), p.getY(k), p.getZ(k)];
      uv.setXY(
        k,
        (side === 0 ? q[2] : q[0]) / size + shift * 0.37,
        (side === 1 ? q[2] : q[1]) / size + shift * 0.61,
      );
    }
  }
  return g;
}
// edges: 0 as soft as they are, 1 every triangle flat
function crisp(g, edges) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    a = V(0, 0, 0),
    b = V(0, 0, 0),
    c = V(0, 0, 0);
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    const flat = b.cross(c).normalize();
    for (let k = i; k < i + 3; k++) {
      a.fromBufferAttribute(n, k).lerp(flat, edges).normalize();
      n.setXYZ(k, a.x, a.y, a.z);
    }
  }
  return g;
}
const rock = () =>
  shared('rocks', () =>
    dusty(
      new THREE.MeshStandardMaterial({
        map: photo('rock_grey_color.webp'),
        normalMap: photo('rock_grey_normal.webp', { data: true }),
        normalScale: new THREE.Vector2(1.6, 1.6),
        roughness: 0.9,
        vertexColors: true,
        color: new THREE.Color(0.74, 0.69, 0.62),
      }),
    ),
  );
const earth = () =>
  shared('earth', () =>
    dusty(
      new THREE.MeshStandardMaterial({
        map: photo('laterite_color.webp'),
        normalMap: photo('laterite_normal.webp', { data: true }),
        normalScale: new THREE.Vector2(2, 2),
        roughness: 1,
        vertexColors: true,
        color: new THREE.Color(1.5, 1.4, 1.25),
      }),
    ),
  );
function rocks(look) {
  const r = dice(90 + look),
    stones = [],
    soil = [],
    s = look * 5.3,
    way = look ? -1 : 1;
  for (const [x, y, z, a, b, c] of [
    [0.6, 0.3, -0.62, 0.5, 0.42, 0.46],
    [0.66, 0.34, 0.2, 0.46, 0.44, 0.5],
    [0.62, 0.24, 0.84, 0.42, 0.34, 0.34],
    [0.26, 0.13, -0.18, 0.24, 0.2, 0.27],
    [0.28, 0.1, 0.62, 0.22, 0.17, 0.2],
    [1.02, 0.18, -0.2, 0.27, 0.24, 0.3],
  ]) {
    const g = stone([a, b, c], 91 + look * 20 + stones.length, stones.length < 3 ? 2 : 1).rotateY(r(0, TAU));
    g.computeBoundingBox();
    const top = g.boundingBox.max.y;
    g.translate(x, Math.min(y, 0.79 - top), z * way);
    stones.push([
      g,
      {
        shade: p => lerp(0.5, 1, smooth(0, 0.35, p.y)),
        colour: ['#ffffff', '#e8ddd0', '#f3e8dc', '#d8d0c8'][stones.length % 4],
      },
    ]);
  }
  for (let i = 0; i < 16; i++) {
    const a = r(0, TAU),
      q = r(0.03, 0.09),
      out = r(0.85, 1.05);
    stones.push([
      stone([q * 1.2, q, q * 1.1], 200 + i + look * 30, 0)
        .rotateY(a)
        .translate(0.65 + Math.cos(a) * 0.68 * out, q * 0.5, Math.sin(a) * 1.1 * out),
      { shade: () => 0.9 },
    ]);
  }
  const nx = 12,
    nz = 20,
    pos = [],
    uv = [],
    idx = [];
  for (let i = 0; i <= nx; i++)
    for (let k = 0; k <= nz; k++) {
      const x = lerp(-0.06, 1.36, i / nx),
        z = lerp(-1.22, 1.22, k / nz),
        d = Math.hypot((x - 0.65) / 0.72, z / 1.16),
        y = 0.42 * (1 - d ** 1.7) + (bumps(x * 5 + s, z * 5, 4) - 0.5) * 0.2 - 0.02;
      pos.push(x, Math.max(-0.08, y), z);
      uv.push(x / 0.9, z / 0.9);
    }
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      const a = i * (nz + 1) + k,
        b = a + nz + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  soil.push([shapeOf(pos, uv, idx), { shade: p => 0.75 + 0.5 * bumps(p.x * 9, p.z * 9, 6) }]);
  const tufts = cards(
    [
      [0.35, 0.22, -0.95],
      [0.95, 0.3, 0.45],
      [0.3, 0.25, 0.3],
    ].flatMap(([x, y, z], i) =>
      [0, 1, 2].map(k => ({
        at: V(x, y, z * way),
        dir: V(r(-0.4, 0.2), 1, r(-0.3, 0.3)),
        face: V(Math.cos(k * 1.05 + i), 0, Math.sin(k * 1.05 + i)),
        length: r(0.3, 0.42),
        width: 0.34,
        round: V(x, y - 0.3, z * way),
        steps: 2,
      })),
    ),
  );
  return group(
    mesh(join(stones), rock()),
    mesh(join(soil), earth()),
    mesh(tufts, leafy('grass_dry_clump', { wind: 0.05, tint: 0xf2e2a2 })),
  );
}

export const HURDLES = {
  barrier: { looks: 1, build: barrier },
  cones: { looks: 1, build: cones },
  heap: { looks: 2, build: heap },
  crates: { looks: 2, build: crates },
  log: { looks: 2, build: log },
  rocks: { looks: 2, build: rocks },
  ...OVERHEAD,
};
