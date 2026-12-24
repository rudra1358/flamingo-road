/*
  night_far.js: what one sees from far away.

    skyline     towers with hundreds of windows, painted once on a long strip that goes half round you and rides along
    moon        a disc with a glow
    Fireworks   shells that rise and burst over the skyline again and again
    wheel       the big wheel of a fair, which turns
    bridge      the bridge that crosses river and road, high above everybody, on cables of light

  Things that ride along with you, like the skyline, seem endlessly far away. Haze would swallow them,
  so their colours are worked out beforehand such that they come out right after the haze (CLEAR).
*/
import * as THREE from '../three.module.min.js';
import { canvas } from '../shapes.js';
import { soft } from '../soft.js';
import { TAU, hash, lerp } from '../sums.js';
import { dice } from '../parts.js';
import { AQUA, BLUE, GOLD, KIND, Lights, PINK, RED, WARM } from './night_lights.js';
import { GLEAM } from './night_tools.js';

// soft() mixes the colour with haze at the end. This takes away beforehand what will be added
const CLEAR = 'c.rgb = max((c.rgb - vHaze.rgb * vHaze.a) / max(1. - vHaze.a, .02), vec3(-4.));';

// ------------------------------------------------------------------ the skyline
const FAR = 900, // metres
  FROM = -1.75, // it reaches from the far left to the right, behind the river: angles, 0 is straight ahead
  TO = 1.9,
  TALL = 215,
  FOOT = -14;
const WIDE = 4096,
  HIGH = 512;
/*
  Three rows of towers, one behind the other, the far ones paler and bluer. A window is one or two dots: at this
  distance nobody sees more. Which windows are lit goes by floors, because offices and hotels are lit by floors.
  When we come near the mountain at the end of the road they fade away, or single roofs would seem to float above it
*/
function towers(g, row, from, to, r) {
  const tone = ['26,30,56', '17,20,40', '9,11,24'][row];
  for (let x = from; x < to;) {
    const w = r(26, 74) * (1 - row * 0.1),
      middle =
        Math.exp(-(((x / WIDE - 0.5) / 0.1) ** 2)) + 0.8 * Math.exp(-(((x / WIDE - 0.72) / 0.07) ** 2)), // two hearts of the city
      h = (r(60, 150) + r(0, 80) * middle) * [1.15, 0.95, 0.55][row],
      y = HIGH - h;
    g.fillStyle = `rgb(${tone})`;
    g.fillRect(x, y, w, h);
    const top = r();
    if (top < 0.25) g.fillRect(x + w * 0.2, y - 14, w * 0.6, 14);
    else if (top < 0.42) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + w / 2, y - w * 0.8);
      g.lineTo(x + w, y);
      g.fill();
    } else if (top < 0.6) g.fillRect(x + w * 0.48, y - 46, 2.5, 46);
    windows(g, x, y, w, h, row, r);
    if (r() < 0.24 && row > 0) crown(g, x, y, w, h, r);
    if (h > 170) {
      g.fillStyle = '#ff3020';
      g.fillRect(x + w * 0.48 - 1, y - (top > 0.42 && top < 0.6 ? 48 : 5), 4, 4);
    }
    x += w * r(0.8, 1.25);
  }
}
function windows(g, x, y, w, h, row, r) {
  const [a, b] = [5 + row, 7 + row],
    hue = r() < 0.7 ? 34 : r() < 0.5 ? 200 : 48,
    busy = r(0.15, 0.6);
  for (let j = y + 6; j < HIGH; j += b) {
    const floor = r() < 0.12 ? 0.95 : busy;
    for (let i = x + 4; i < x + w - 4; i += a)
      if (r() < floor) {
        g.fillStyle = `hsla(${hue + r(-8, 8)},${r(50, 90)}%,${r(52, 80)}%,${r(0.45, 1) * [0.6, 0.85, 1][row]})`;
        g.fillRect(i, j, a - 2.4, b - 4);
      }
  }
}
// edges of coloured light on some of the towers
function crown(g, x, y, w, h, r) {
  g.save();
  g.strokeStyle = ['#ff3a86', '#30d0ff', '#ffb040', '#8a5cff', '#36f09a'][Math.floor(r() * 5)];
  g.shadowColor = g.strokeStyle;
  g.shadowBlur = 8;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x + 1, y + h);
  g.lineTo(x + 1, y);
  g.lineTo(x + w - 1, y);
  g.lineTo(x + w - 1, y + h);
  g.stroke();
  g.restore();
}
export async function skyline(kit) {
  let g;
  const picture = canvas(WIDE, HIGH, pen => (g = pen)),
    r = dice(21);
  for (let row = 0; row < 3; row++)
    for (let part = 0; part < 4; part++) {
      towers(g, row, (part * WIDE) / 4, ((part + 1) * WIDE) / 4, r);
      await kit.rest();
    }
  const pos = [],
    uv = [],
    idx = [],
    n = 40;
  for (let i = 0; i <= n; i++) {
    const a = lerp(FROM, TO, i / n);
    for (const j of [0, 1]) {
      pos.push(Math.cos(a) * FAR, FOOT + j * TALL, Math.sin(a) * FAR);
      uv.push(i / n, j);
    }
    if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(idx);
  // near the ground the towers sink into the glow of the streets
  return along(
    kit,
    new THREE.Mesh(
      shape,
      soft({
        side: THREE.DoubleSide,
        uniforms: { uTowers: { value: picture } },
        names: 'uniform sampler2D uTowers;',
        look: `vec4 c = texture2D(uTowers, vUv); if (c.a < .01) return vec4(0.); c.rgb /= c.a;
          float left = uCave.x - cameraPosition.x, low = exp(-vUv.y * 9.); // left: metres to the tunnel. Below zero we are in it
          if (left > -6.) c.a *= smoothstep(430., 640., left);
          c.rgb = c.rgb * ${(GLEAM * 0.5).toFixed(3)} * smoothstep(.02, .30, max(c.r, c.b)) + c.rgb * .5 + vec3(.16, .085, .07) * low; ${CLEAR} return c;`,
      }),
    ),
    1,
  );
}
// it rides along, always at the same distance. order: what is drawn later covers what is drawn earlier
function along(kit, mesh, order) {
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  kit.group.add(mesh);
  kit.each(x => {
    mesh.position.x = x;
  });
  return mesh;
}

// ------------------------------------------------------------------ the moon
const MOON = { round: -0.075, up: 0.19, half: 95 }; // angles as seen from the road, and the size of its glow in metres
export function moon(kit) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    soft({
      place: `at = modelMatrix[3].xyz + (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * (uv.x - .5) + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * (uv.y - .5)) * ${(2 * MOON.half).toFixed(1)};`,
      look: `vec2 p = (vUv * 2. - 1.) * 6.; float r = length(p), disc = smoothstep(1.03, .97, r);
        // the dark seas of the moon, and thin clouds that drift past
        float seas = .5 + .5 * sin(p.x * 3.1 + 1.3 * sin(p.y * 2.7 + .6)) * sin(p.y * 2.3 + 1.1 * sin(p.x * 3.7)), veil = .78 + .22 * sin(p.y * 2.6 + sin(p.x * .9 + uTime * .05) * 1.5);
        vec4 c = vec4((vec3(2.3, 2.15, 1.85) * (.62 + .38 * seas) * disc + vec3(.40, .46, .62) * exp(-r * .85) * smoothstep(6., 3., r)) * veil, max(disc, exp(-r * .8) * smoothstep(6., 3., r)));
        c.rgb /= max(c.a, .001); ${CLEAR} return c;`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  kit.group.add(mesh);
  kit.each(x =>
    mesh.position.set(x + Math.cos(MOON.round) * FAR, Math.sin(MOON.up) * FAR, Math.sin(MOON.round) * FAR),
  );
}

// ------------------------------------------------------------------ fireworks
/*
  There are a few shells, and each of them flies again and again: it rises with a tail of sparks, bursts, and its
  sparks fly apart, slow down, sink and go out. All that is worked out on the graphics chip from the age of the shell, so the
  only thing to do for a new picture is to write down four ages.
*/
const SHELLS = 4,
  RISE = 1.3, // seconds until it bursts
  LIFE = 4.6, // and until its last spark has gone out
  HUES = [
    [WARM, GOLD],
    [RED, GOLD],
    [
      [0.2, 1, 0.45],
      [1, 1, 0.8],
    ],
    [PINK, AQUA],
    [[0.55, 0.35, 1], PINK],
    [GOLD, [1, 0.95, 0.8]],
    [BLUE, [0.9, 0.95, 1]],
  ];
export function fireworks(kit) {
  const many = kit.phone ? 110 : 260,
    where = Array.from({ length: SHELLS }, () => new THREE.Vector4(0, 0, 0, -1)), // x, y, z of the burst, and its age
    looks = Array.from({ length: SHELLS * 2 }, () => new THREE.Vector3());
  const mesh = new THREE.Mesh(
    sparks(many),
    soft({
      adds: true,
      side: THREE.DoubleSide,
      uniforms: { uShells: { value: where }, uHues: { value: looks } },
      names: `
        #ifdef VERTEX
          attribute vec4 aFly; attribute vec2 aWho;          // aFly: which way and how fast. aWho: which shell, and a number of its own
          uniform vec4 uShells[${SHELLS}]; uniform vec3 uHues[${SHELLS * 2}];
        #endif
        varying vec3 vLight; varying float vGlow;`,
      place: `
        int who = int(aWho.x + .5); vec4 shell = uShells[who]; float age = shell.w, t = age - ${RISE.toFixed(1)}, size = 0.; vec3 way = vec3(0., 1., 0.);
        vLight = vec3(0.); vGlow = step(aWho.y, -.5); at = shell.xyz;
        if (vGlow > .5) {                                    // the first one is not a spark: it is the haze around, lit up for a moment
          size = t > 0. ? 64. : 0.; vLight = mix(uHues[who * 2], vec3(1., .8, .6), .3) * .22 * exp(-t * 2.2);
        } else if (t < 0. && age > 0.) {                     // on its way up, with a tail
          float late = max(age - aWho.y * .42, 0.) / ${RISE.toFixed(1)}, up = 1. - (1. - late) * (1. - late);
          at.y = mix(-6., shell.y, up); at.x += (aWho.y - .5) * 1.2; size = aWho.y < .3 ? .9 * (1. - aWho.y * 2.) : 0.; vLight = vec3(1., .6, .25) * 1.6 * (1. - aWho.y * 2.);
        } else if (t > 0.) {
          float slow = (1. - exp(-1.7 * t)) / 1.7, last = 1.6 + 1.4 * aWho.y, left = clamp(1. - t / last, 0., 1.);
          at += aFly.xyz * aFly.w * slow + vec3(0., -2.6 * t * t * .5, 0.); way = normalize(aFly.xyz * exp(-1.7 * t) * aFly.w + vec3(0., -2.6 * t, 0.));
          size = (.62 + .3 * left) * step(.001, left); vec3 hue = mix(uHues[who * 2], uHues[who * 2 + 1], step(.5, fract(aWho.y * 7.)));
          vLight = mix(hue, vec3(1., .95, .85), smoothstep(.25, 0., t)) * left * (2.6 + 1.6 * sin(uTime * 40. + aWho.y * 90.) * smoothstep(.6, .2, left));
        }
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), high = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        if (vGlow < .5) {                                    // sparks are drawn out along the way they fly
          vec2 flat_ = vec2(dot(way, right), dot(way, high)); flat_ /= max(length(flat_), .01); vec3 u = right * flat_.x + high * flat_.y, v = right * flat_.y - high * flat_.x;
          at += (u * (uv.y - .5) * 4.4 + v * (uv.x - .5) * 1.9) * size;
        } else at += (right * (uv.x - .5) + high * (uv.y - .5)) * 2. * size;
        vLight *= ${GLEAM.toFixed(3)};`,
      look: `vec2 p = vUv * 2. - 1.; float r = length(p);
        return vec4(vLight * (vGlow > .5 ? exp(-r * r * 4.) * smoothstep(1., .6, r) : smoothstep(1., .1, r)) / max(1. - vHaze.a, .1), 1.);`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  kit.group.add(mesh);
  const flights = new Array(SHELLS).fill(-1);
  kit.each((x, time) => {
    for (let i = 0; i < SHELLS; i++) {
      const long = LIFE + 1.1 + i * 0.37, // every shell has its own rhythm, so they never burst in step
        beat = time / long + i * 0.31,
        flight = Math.floor(beat);
      where[i].w = (beat - flight) * long;
      if (flight === flights[i]) continue;
      flights[i] = flight;
      const dice_ = n => hash(flight * 13.7 + i * 5.1 + n * 3.3),
        [a, b] = HUES[Math.floor(dice_(4) * HUES.length)];
      where[i].set(x + 430, lerp(68, 122, dice_(1)), lerp(-95, 120, dice_(2)), where[i].w);
      looks[i * 2].set(...a);
      looks[i * 2 + 1].set(...b);
    }
  });
}
// four times a ball of sparks, and with each of them one big soft glow
function sparks(many) {
  const pos = [],
    uv = [],
    fly = [],
    who = [],
    idx = [];
  for (let s = 0; s < SHELLS; s++)
    for (let i = -1; i < many; i++) {
      const up = 1 - (2 * (i + 0.5)) / many, // evenly spread over a ball
        a = i * 2.39996,
        flat = Math.sqrt(Math.max(0, 1 - up * up)),
        speed = s % 2 && i % 3 === 0 ? 28 : 48 + 7 * hash(i + s * 50),
        n = pos.length / 3;
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        pos.push(0, 0, 0);
        uv.push(u, v);
        fly.push(Math.cos(a) * flat, up, Math.sin(a) * flat, speed);
        who.push(s, i < 0 ? -1 : hash(i * 1.7 + s));
      }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aFly', new THREE.Float32BufferAttribute(fly, 4));
  g.setAttribute('aWho', new THREE.Float32BufferAttribute(who, 2));
  g.setIndex(idx);
  return g;
}

// ------------------------------------------------------------------ the big wheel
export const WHEEL = { x: 402, y: 27, z: 37, r: 21 };
// all its lights, seen from the road, around its own middle. It turns round the line along the road
export function wheelLights(rects, material, fine) {
  const l = new Lights(rects, material, fine),
    n = fine ? 32 : 24,
    { r } = WHEEL,
    steel = [0.09, 0.05, 0.09],
    at = (a, d, x = 0) => [x, Math.cos(a) * d, Math.sin(a) * d];
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * TAU, ((i + 1) / n) * TAU];
    for (const d of [r, r * 0.93, r * 0.45]) l.line(at(a, d), at(b, d), 0.07, steel);
    l.line(at(a, 1), at(a, r), 0.05, steel);
    // on every second spoke the lights run outwards
    const c = [PINK, GOLD, AQUA, GOLD][i % 4];
    if (i % 2 === 0)
      for (let d = 2.4; d < r * 0.92; d += fine ? 0.85 : 1.5)
        l.bulb(
          at(a, d, -0.1),
          0.42,
          c.map(v => v * 1.2),
          KIND.CHASE,
          d * 0.7,
        );
  }
  const round = fine ? 150 : 84;
  for (let i = 0; i < round; i++) {
    const a = (i / round) * TAU;
    l.bulb(
      at(a, r, -0.1),
      0.46,
      GOLD.map(v => v * 1.2),
      KIND.CHASE,
      a * 12,
    );
    if (i % 2) l.bulb(at(a, r * 0.93, -0.1), 0.3, RED);
    if (i % 5 === 0) l.bulb(at(a, r * 0.45, -0.1), 0.34, AQUA);
  }
  // the cabins always hang upright, because a light always faces you
  for (let i = 0; i < 16; i++) {
    const p = at(((i + 0.5) / 16) * TAU, r + 0.6);
    l.quad(
      [p, p, p, p],
      rects.cabin,
      [1, 0.9, 0.75].map(v => v * 0.85),
      KIND.PICTURE,
      0,
      [1.25, 1.25],
    );
  }
  l.bulb([-0.2, 0, 0], 2.6, PINK);
  return l.mesh();
}
// what it stands on: a pier in the river, two pairs of legs, booths where one buys a ticket
export function wheelStand(m, l) {
  const { x, y, z } = WHEEL,
    steel = { tint: 0xd8d2c8, glow: 0.12, rough: 0.4 };
  m.block(x - 11, x + 11, -4, 0.2, z - 24, z + 16, { cell: 'plates', tint: 0x9a8a78, glow: 0.05 }, 'flrt');
  for (const a of [-3, 3])
    for (const b of [-9, 9]) m.pipe([x + a, 0, z + b, x + a * 0.25, y, z], 0.32, m.fine ? 7 : 4, steel);
  for (const a of [-3, 3])
    for (const b of [-9, 9])
      l.string(
        [
          [x + a - 0.4, 0.5, z + b],
          [x + a * 0.25 - 0.4, y, z],
        ],
        l.fine ? 0.8 : 1.5,
        0.22,
        [RED, GOLD],
        { wire: false },
      );
  for (let i = 0; i < 5; i++) {
    const at = z - 21 + i * 7.4,
      cell = 'stripes' + (i % 2);
    m.block(x - 10, x - 7.5, 0.2, 2.6, at - 1.6, at + 1.6, { cell: 'shop' + i, glow: 0.9 }, 'l');
    m.turned(x - 8.7, at, [2.6, 2.6, 1.3, 3.6, 0.1, 4.6], m.fine ? 10 : 6, { cell, glow: 0.5, around: 4 });
    l.string(
      [
        [x - 10.3, 2.6, at - 2],
        [x - 10.3, 2.6, at + 2],
      ],
      0.4,
      0.13,
      [GOLD, PINK],
      { wire: false },
    );
  }
}

// ------------------------------------------------------------------ the bridge
export const BRIDGE = { x: 610, y: 21.5, top: 88, z: 27 };
export function bridge(m, l) {
  const { x, y, top, z } = BRIDGE,
    stone = { cell: 'plates', tint: 0xd8cfc8, glow: 0.13, rough: 0.6 },
    far = { left: -170, right: 230 };
  for (let a = far.left; a < far.right; a += 20) {
    m.block(x - 5, x + 5, y, y + 1.7, a, a + 20, { ...stone, tint: 0x6a6670, glow: 0.07 }, 'lb');
    l.string(
      [
        [x - 5.1, y + 0.15, a],
        [x - 5.1, y + 0.15, a + 20],
      ],
      l.fine ? 1.6 : 2.5,
      0.34,
      [GOLD],
      { wire: false },
    );
    l.line([x - 5.05, y + 1.75, a], [x - 5.05, y + 1.75, a + 20], 0.1, [0.5, 0.12, 0.3]);
  }
  for (const a of [-120, -72, -34, 90, 150])
    m.pillar(x, a, 2, -5, y, { ...stone, glow: 0.06, shade: [0.5, 1.2] }, 'fklr');
  // the pylon: two legs that lean together, and one mast above them, lit from below
  const parts = [
    [z - 8, -5, z - 2.4, 56, 1.7],
    [z + 8, -5, z + 2.4, 56, 1.7],
    [z, 54, z, top, 2.4],
  ];
  for (const [z0, y0, z1, y1, w] of parts)
    for (let i = 0; i < 6; i++) {
      const [s, t] = [i / 6, (i + 1) / 6],
        [a, b] = [lerp(z0, z1, s), lerp(z0, z1, t)],
        [c, d] = [lerp(y0, y1, s), lerp(y0, y1, t)],
        shade = [2.6 - s * 1.6, 2.6 - t * 1.6];
      m.quad([x - w, c, a - w], [x - w, c, a + w], [x - w, d, b + w], [x - w, d, b - w], { ...stone, shade });
      m.quad([x + w, c, a - w], [x - w, c, a - w], [x - w, d, b - w], [x + w, d, b - w], {
        ...stone,
        shade: shade.map(v => v * 0.6),
      });
      m.quad([x - w, c, a + w], [x + w, c, a + w], [x + w, d, b + w], [x - w, d, b + w], {
        ...stone,
        shade: shade.map(v => v * 0.6),
      });
    }
  l.string(
    [
      [x - 2.5, top, z],
      [x - 2.5, top + 1, z],
    ],
    1,
    1.2,
    [RED],
    { wire: false },
  );
  // cables, like the strings of a harp. The colour of their light changes from string to string
  const n = l.fine ? 15 : 11;
  for (const side of [-1, 1])
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        c =
          t < 0.5
            ? PINK.map((v, k) => lerp(v, GOLD[k], t * 2))
            : GOLD.map((v, k) => lerp(v, AQUA[k], t * 2 - 1)),
        from = [x - 2, lerp(60, top - 2, t), z],
        to = [x - 4, y + 1.6, z + side * (12 + 128 * t)];
      l.line(
        from,
        to,
        0.09,
        c.map(v => v * 0.34),
      );
      l.string([from, to], l.fine ? 4 : 8, 0.4, [c], { wire: false, strong: 0.8 });
    }
}
