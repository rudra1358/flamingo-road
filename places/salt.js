/*
  salt.js: the salt desert. A white crust over mud, shallow water that mirrors the sky, thorn trees, round mud
  houses, heaps of salt along the road, and far out in the water the rest of the flock. Two things are in files of
  their own: a caravan of camels (salt_camels.js) and an old pavilion on an island (salt_pavilion.js).

  This is what every place looks like to the game:

    sky      the sun and the air (see PLAIN in sky.js for all that can be said)
    fog      haze: thickness, how fast it grows with distance, ground mist, and the height of that mist
    dust     what lies on trucks, crates and stones here: its colour, and how much of it
    land     the ground: how high it is, and what it looks like (see road.js)
    build    puts the houses, trees and stones beside the road (see kit.js)
*/
import * as THREE from '../three.module.min.js';
import { V, Merge, canvas, loft, rod, tube } from '../shapes.js';
import { FULL, NOISE, paint } from '../sky.js';
import { TAU, hash, smooth } from '../sums.js';
import { photo, surface } from '../kit.js';
import { tree, tuft } from '../plants.js';
import { camels } from './salt_camels.js';
import { pavilion } from './salt_pavilion.js';

// ------------------------------------------------------------------ the ground
// two pictures of salt that tile, painted once at the start: plates with raised rims, and fine crystals.
// red and green: which way the surface tips; alpha: how high it is
export function relief(renderer, size, shape) {
  const tile = {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
  };
  const high = new THREE.WebGLRenderTarget(size, size, tile),
    out = new THREE.WebGLRenderTarget(size, size, {
      ...tile,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      anisotropy: 8,
    });
  paint(
    renderer,
    new THREE.ShaderMaterial({
      vertexShader: FULL,
      depthTest: false,
      fragmentShader: `precision highp float; varying vec2 vUv; ${NOISE} ${shape} void main() { gl_FragColor = vec4(shape(vUv), 0., 0., 1.); }`,
    }),
    high,
  );
  paint(
    renderer,
    new THREE.ShaderMaterial({
      vertexShader: FULL,
      depthTest: false,
      uniforms: { h: { value: high.texture }, e: { value: 1 / size } },
      fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D h; uniform float e;
    float at(vec2 o) { return texture2D(h, vUv + o * e).r; }
    void main() { gl_FragColor = vec4((at(vec2(-1., 0.)) - at(vec2(1., 0.))) / (2. * e), (at(vec2(0., -1.)) - at(vec2(0., 1.))) / (2. * e), 1., at(vec2(0.))); }`,
    }),
    out,
  );
  high.dispose();
  return out.texture;
}
export const PLATES = /* glsl */ `
  float shape(vec2 u) {
    const float N = 7.; vec2 p = u * N + (vec2(tfbm(u * 14., 14.), tfbm(u * 14. + .5, 14.)) - .5) * .35, c = floor(p), f = p - c, m = vec2(0.), o = vec2(0.); float d = 9., e = 9.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), r = g + .15 + .7 * hash2(mod(c + g, N)) - f; float l = dot(r, r); if (l < d) { d = l; m = r; o = g; } }
    for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = o + vec2(i, j), r = g + .15 + .7 * hash2(mod(c + g, N)) - f; if (dot(m - r, m - r) > 1e-4) e = min(e, dot(.5 * (m + r), normalize(r - m))); }
    float crumbs = tfbm(u * 90., 90.), rim = exp(-e * e * 620.) * (.45 + .9 * crumbs) + .28 * exp(-e * 13.);
    return (rim * .042 + (tfbm(u * 24., 24.) - .5) * .018 + crumbs * .007) / 8.;
  }`;
export const CRYSTALS = /* glsl */ `
  float shape(vec2 u) {
    float s = 0.;
    for (int k = 0; k < 3; k++) {
      float N = 34. * pow(2., float(k)); vec2 p = u * N, c = floor(p); float d = 9.;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), h = hash2(mod(c + g, N) + float(k) * 9.); d = min(d, length(g + h - fract(p)) / (.45 + .6 * h.x)); }
      s += max(0., 1. - d) / pow(1.8, float(k));
    }
    return s * .0042 + tfbm(u * 9., 9.) * .012;
  }`;

const LAND = /* glsl */ `
  uniform sampler2D uPlates, uCrystals, uMud, uGravel; 
  void paintLand(inout Ground g, vec2 p, float away, vec3 up) {
    float az = abs(p.y), fine = smoothstep(26., 3., away); vec4 pl = texture2D(uPlates, p / 8.), cr = texture2D(uCrystals, p);
    float big = blots(p, 22.).r, med = blots(p + 9., 2.5).g, wide = blots(p * vec2(.6, 1.) + 41., 14.).b;
    // salt over mud
    float rim = smoothstep(.0022, .0060, pl.a), thin = smoothstep(.50, .72, big * .55 + med * .55 - rim * .35);
    vec3 white = mix(vec3(.80, .77, .72), vec3(.93, .92, .90), rim * .6 + cr.a * 22.), mud = spread(uMud, p, 3.4).rgb * vec3(.62, .56, .52), land = mix(white, mud, thin * .82);
    // standing water, first pools and further out a lagoon
    float level = smoothstep(.975, .995, up.y), pool = smoothstep(.600, .640, wide - rim * .035) * level * smoothstep(8.6, 11., az), lagoon = smoothstep(-.03, .03, (big - .5) * .45 + smoothstep(16., 50., az) - .42), water = max(pool, lagoon);
    land *= mix(1., .7, smoothstep(.52, .63, wide) * (1. - water) * step(8., az)); land = mix(land, vec3(.10, .10, .085) * (.8 + .5 * med), water);
    // gravel along the edge of the road
    float side = smoothstep(7.4, 5.6, az + (med - .5) * 2.); vec3 gravel = spread(uGravel, p, 2.2).rgb * vec3(.80, .70, .58) * (.7 + .5 * med);
    vec2 ripple = (vec2(noise(p * vec2(5., 11.) + uTime * vec2(.7, .4)), noise(p * vec2(6., 13.) - uTime * vec2(.5, .6) + 7.)) - .5) * mix(.010, .05, lagoon) / (1. + away * .02);
    g.colour = mix(land, gravel, side); g.wet = water * (1. - side); g.rough = mix(mix(mix(.86, .66, rim), .055, water), .95, side);
    vec2 dry = (pl.xy * smoothstep(90., 14., away) * .95 + cr.xy * fine * .9) * (1. - side) + (blots(p, .6).rg - .5) * .25; g.slope = mix(dry, ripple, g.wet);
    g.open = mix(1., .62 + .38 * smoothstep(0., .004, pl.a), smoothstep(40., 6., away) * (1. - g.wet));
  }`;

// the same for phones, out of photographs
const PHONE_LAND = /* glsl */ `
  void paintLand(inout Ground g, vec2 p, float away, vec3 up) {
    float az = abs(p.y), big = blots(p, 22.).r, med = blots(p + 9., 2.5).g, wide = blots(p * vec2(.6, 1.) + 41., 14.).b;
    vec3 crust = spread(CRUST, p, 8.).rgb, mud = spread(MUD, p, 3.4).rgb * vec3(.62, .56, .52), land = mix(crust, mud, smoothstep(.50, .72, big * .55 + med * .55 - crust.b * .16) * .82);
    float level = smoothstep(.975, .995, up.y), pool = smoothstep(.590, .630, wide) * level * smoothstep(8.6, 11., az), lagoon = smoothstep(-.03, .03, (big - .5) * .45 + smoothstep(16., 50., az) - .42), water = max(pool, lagoon);
    land *= mix(1., .7, smoothstep(.52, .63, wide) * (1. - water) * step(8., az)); land = mix(land, vec3(.10, .10, .085) * (.8 + .5 * med), water);
    float side = smoothstep(7.4, 5.6, az + (med - .5) * 2.), pebble = texture(uTar, p / 2.2).b; vec3 gravel = mix(vec3(.24, .19, .14), vec3(.66, .58, .48), smoothstep(.15, .75, pebble)) * (.7 + .5 * med);
    g.colour = mix(land, gravel, side); g.wet = water * (1. - side); g.slope = water > 0. ? (blots(p * vec2(1., 2.) + uTime * vec2(.12, .07), .8).rg - .5) * mix(.012, .05, lagoon) / (1. + away * .02) : vec2(0.);
  }`;

// ------------------------------------------------------------------ what stands there
const white = o => new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.8, ...o });

// painted guard stones along both edges
function posts(kit) {
  const paintwork = canvas(32, 128, (g, w, h) => {
    g.fillStyle = '#e9e4d8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#17171a';
    g.fillRect(0, h * 0.3, w, h * 0.24);
    g.fillStyle = 'rgba(120,90,60,.35)';
    for (let i = 0; i < 90; i++) g.fillRect(hash(i) * w, h * (0.55 + hash(i + 200) * 0.45), 3, 3);
  });
  kit.scatter({
    every: 6,
    per: 2,
    far: 170,
    seed: 2,
    parts: [
      [
        new THREE.CylinderGeometry(0.085, 0.11, 0.85, kit.sides(16), 1, true).translate(0, 0.25, 0),
        white({ map: paintwork, color: 0xffffff }),
      ],
      [
        new THREE.SphereGeometry(0.085, kit.sides(16), kit.phone ? 2 : 6, 0, TAU, 0, Math.PI / 2)
          .scale(1, 0.6, 1)
          .translate(0, 0.675, 0),
        white(),
      ],
    ],
    where: (k, dice, i) => ({ z: i ? 4.75 : -4.75 }),
  });
}

// a power line along the right side
function powerLine(kit) {
  const m = new Merge(),
    grey = new THREE.MeshStandardMaterial({ color: 0x8f8b84, roughness: 0.9 }),
    glass = white({ roughness: 0.25 }),
    black = new THREE.MeshStandardMaterial({ color: 0x0a0909, roughness: 0.5 });
  black.userData.thin = true;
  m.add(
    grey,
    rod([0, -1.4, 0], [0, 7.6, 0], 0.15, 0.09, kit.sides(12)),
    rod([0, 7.1, -1.0], [0, 7.1, 1.0], 0.045, 0.045, kit.sides(12)),
    rod([0, 6.5, -0.7], [0, 6.5, 0.7], 0.04, 0.04, kit.sides(12)),
  );
  for (const [y, z] of [
    [7.1, -0.95],
    [7.1, 0],
    [7.1, 0.95],
    [6.5, -0.65],
    [6.5, 0.65],
  ]) {
    m.add(glass, rod([0, y, z], [0, y + 0.17, z], 0.04, 0.025, kit.sides(10)));
    const wire = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      wire.push([t * 44, y + 0.17 - 4.4 * t * (1 - t), z]);
    }
    m.add(black, tube(wire, 0.008, kit.sides(28), kit.phone ? 3 : 4));
  }
  kit.scatter({
    every: 44,
    far: 330,
    near: -50,
    seed: 3,
    parts: m.parts(),
    where: () => ({ z: 8.6, fixed: true }),
  });
}

// round mud houses with thatched roofs, always two or three together
function houses(kit) {
  const band = canvas(1024, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#efe6d6';
    g.fillRect(0, 30, w, 34);
    g.fillStyle = '#9d3324';
    for (let x = 0; x < w; x += 32) {
      g.beginPath();
      g.moveTo(x, 62);
      g.lineTo(x + 16, 36);
      g.lineTo(x + 32, 62);
      g.fill();
    }
    g.fillStyle = '#241a12';
    g.fillRect(200, 38, 74, 90);
    g.fillRect(560, 60, 46, 30);
    g.strokeStyle = '#efe6d6';
    g.lineWidth = 9;
    g.strokeRect(200, 38, 74, 100);
    g.strokeRect(560, 60, 46, 30);
  });
  const wall = surface('plaster_warm', { repeat: [5, 1], relief: 1.5, color: 0xe6c9a8 }),
    paintwork = new THREE.MeshStandardMaterial({
      map: band,
      transparent: true,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    straw = surface('thatch', { repeat: [9, 1.6], relief: 2, color: 0xe0b878 });
  const roof = new THREE.ConeGeometry(2.85, 1.95, kit.sides(64), kit.sides(10), true).translate(0, 3.0, 0),
    p = roof.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.03 * Math.sin(i * 12.9898) + 0.02 * Math.sin(i * 4.1);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) - 0.08 * (Math.sin(i * 7.7) > 0 ? 1 : 0), p.getZ(i) * k);
  }
  roof.computeVertexNormals();
  kit.scatter({
    every: 65,
    per: 3,
    far: 260,
    near: -30,
    seed: 4,
    parts: [
      [new THREE.CylinderGeometry(2.0, 2.1, 2.7, kit.sides(40), 1, true).translate(0, 1.0, 0), wall],
      [new THREE.CylinderGeometry(2.012, 2.112, 2.7, kit.sides(40), 1, true).translate(0, 1.0, 0), paintwork],
      [roof, straw],
      [rod([0, 3.7, 0], [0, 4.35, 0], 0.05, 0.02, 8), white({ color: 0x5b4632 })],
    ],
    where: (k, dice, i) => {
      const side = hash(k * 11 + 5) < 0.5 ? -1 : 1;
      return hash(k * 11 + 2) > 0.45 && (i < 2 || dice(4) > 0.5)
        ? {
            x: 14 + i * 7.2 + dice(1) * 1.5,
            z: side * (16 + 5 * hash(k * 11 + 1) + (i % 2) * 5),
            y: -0.1,
            turn: (side > 0 ? 1.9 : -1.2) + dice(3),
            size: 0.92 + 0.2 * dice(5),
          }
        : null;
    },
  });
}

// heaps of harvested salt
function heaps(kit) {
  const cone = new THREE.ConeGeometry(1.5, 1.35, kit.sides(40), kit.sides(12), true).translate(0, 0.62, 0),
    p = cone.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      a = Math.atan2(z, x),
      k = 1 + 0.05 * Math.sin(a * 5 + y * 3) + 0.03 * Math.sin(a * 11 + y * 7);
    p.setXYZ(i, x * k, y - 0.1 * Math.hypot(x, z) ** 2 * 0.2, z * k);
  }
  cone.computeVertexNormals();
  const salt = surface('snow', { repeat: [4, 1.6], relief: 1.3, color: 0xf6f0e8 });
  kit.scatter({
    every: 26,
    per: 6,
    far: 230,
    seed: 5,
    parts: [[cone, salt]],
    where: (k, dice, i) => {
      const side = hash(k * 7 + 1) < 0.5 ? -1 : 1;
      return hash(k * 7) > 0.6
        ? {
            x: 3 + (i % 3) * 3.5 + dice(1) * 0.5,
            z: side * (9.3 + Math.floor(i / 3) * 3.6 + dice(2) * 0.4),
            y: -0.08,
            turn: dice(3) * 6,
            size: 0.85 + 0.35 * dice(4),
          }
        : null;
    },
  });
}

function stones(kit) {
  const rock = new THREE.IcosahedronGeometry(1, kit.phone ? 1 : 3),
    p = rock.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i)),
      k =
        0.78 +
        0.16 * Math.sin(v.x * 3.1 + v.y * 2.3) +
        0.12 * Math.sin(v.z * 4.7 - v.x * 2.9) +
        0.05 * Math.sin(v.y * 11 + v.z * 9);
    p.setXYZ(i, v.x * k, v.y * k * 0.62, v.z * k * 0.86);
  }
  rock.computeVertexNormals();
  kit.scatter({
    every: 4,
    per: 3,
    far: 80,
    seed: 6,
    shadow: !kit.phone,
    parts: [[rock, surface('rock_grey', { relief: 1, color: 0xcdb49c })]],
    where: (k, dice) => {
      const s = 0.025 + 0.16 * dice(3) ** 4,
        r = dice(1),
        z = 5 + r * r * 24;
      return {
        x: dice(0) * 4,
        z: (dice(2) < 0.5 ? -1 : 1) * z,
        y: s * 0.1,
        turn: dice(4) * 6,
        size: [s, s * (0.7 + dice(5) * 0.6), s].map(v => v * (z > 7 ? 2.6 : 0.6)),
      };
    },
  });
}

function plants(kit) {
  const sprigs = [];
  for (const v of [0.04, 0.55]) for (const u of [0.1, 0.4, 0.74]) sprigs.push([u, v, u + 0.18, v + 0.41]);
  for (const seed of [1, 2])
    kit.scatter({
      every: 19,
      far: 250,
      seed: 10 + seed,
      parts: tree({
        leaf: 'twigs_small_leaves',
        crops: sprigs,
        high: 3.6,
        wide: 2.3,
        flat: 0.42,
        many: kit.phone ? 90 : 170,
        size: 0.95,
        thick: 0.13,
        seed,
        tint: 0xb9b48c,
        wind: 0.05,
      }),
      where: (k, dice) =>
        dice(3) < 0.62
          ? {
              x: dice(0) * 19,
              z: (dice(1) < 0.5 ? -1 : 1) * (10.5 + 20 * dice(2) ** 1.5),
              y: -0.05,
              turn: dice(5) * 6,
              size: 0.75 + 0.7 * dice(4),
            }
          : null,
    });
  kit.scatter({
    every: 5,
    per: 4,
    far: 90,
    seed: 13,
    shadow: false,
    parts: tuft({
      leaf: 'grass_dry_clump',
      many: 3,
      long: 0.62,
      wide: 0.46,
      crossed: true,
      wind: 0.1,
      tint: 0xf2d9a2,
    }),
    where: (k, dice) =>
      hash((k >> 1) + 777) > 0.4
        ? {
            x: dice(0) * 5,
            z: (hash((k >> 1) * 3) < 0.5 ? -1 : 1) * (5.3 + dice(2) ** 2 * 12),
            turn: dice(4) * 6,
            size: 0.6 + dice(3) * 0.8,
          }
        : null,
  });
  kit.scatter({
    every: 23,
    per: 1,
    far: 140,
    seed: 14,
    parts: tuft({
      leaf: 'bush_dry_red',
      many: 4,
      long: 1.1,
      wide: 1.3,
      crossed: true,
      wind: 0.03,
      tint: 0xe3b98e,
    }),
    where: (k, dice) =>
      dice(3) < 0.6
        ? {
            x: dice(0) * 23,
            z: (dice(1) < 0.5 ? -1 : 1) * (6.6 + 9 * dice(2)),
            turn: dice(4) * 6,
            size: 0.6 + 0.7 * dice(5),
          }
        : null,
  });
}

// the flock, wading far out. Half of them have their heads in the water
function flock(kit) {
  const pink = new THREE.MeshStandardMaterial({ color: 0xe39a8c, roughness: 0.8 }),
    leg = new THREE.MeshStandardMaterial({ color: 0xb5625a, roughness: 0.7 }),
    black = new THREE.MeshStandardMaterial({ color: 0x0a0909, roughness: 0.5 }),
    { sides } = kit,
    thin = kit.phone ? 3 : 5;
  const bird = (neck, beak) => {
    const m = new Merge();
    m.add(
      pink,
      loft(
        [
          [-0.4, 0.02, 0, 0.01, 0.01],
          [-0.28, 0.05, 0, 0.09, 0.08],
          [-0.05, 0.08, 0, 0.17, 0.14],
          [0.14, 0.06, 0, 0.14, 0.11],
          [0.25, 0.06, 0, 0.05, 0.05],
        ],
        sides(12),
      ).translate(0, 0.98, 0),
      tube(neck, 0.03, sides(20), sides(7)),
      new THREE.SphereGeometry(0.052, sides(10), sides(7))
        .scale(1.3, 1, 0.9)
        .translate(...neck[neck.length - 1]),
    );
    m.add(
      leg,
      rod([0, 0.95, 0.05], [-0.05, 0.5, 0.05], 0.012, 0.01, thin),
      rod([-0.05, 0.5, 0.05], [0, -0.15, 0.05], 0.01, 0.009, thin),
      rod([0, 0.95, -0.05], [0.03, 0.5, -0.05], 0.012, 0.01, thin),
      rod([0.03, 0.5, -0.05], [0.08, -0.15, -0.05], 0.01, 0.009, thin),
    );
    m.add(
      black,
      rod(beak[0], beak[1], 0.018, 0.008, sides(7)),
      loft(
        [
          [-0.42, 0.98, 0, 0.012, 0.05],
          [-0.25, 1.05, 0, 0.03, 0.09],
          [-0.16, 1.07, 0, 0.01, 0.06],
        ],
        sides(7),
      ),
    );
    return m.parts();
  };
  const up = bird(
      [
        [0.2, 1.06, 0],
        [0.38, 1.16, 0],
        [0.34, 1.42, 0],
        [0.26, 1.64, 0],
        [0.38, 1.78, 0],
        [0.47, 1.74, 0],
      ],
      [
        [0.52, 1.73, 0],
        [0.58, 1.62, 0],
      ],
    ),
    down = bird(
      [
        [0.2, 1.04, 0],
        [0.42, 1.0, 0],
        [0.52, 0.7, 0],
        [0.48, 0.38, 0],
        [0.42, 0.18, 0],
      ],
      [
        [0.42, 0.14, 0],
        [0.35, 0.02, 0],
      ],
    );
  [up, down].forEach((parts, n) =>
    kit.scatter({
      every: 6,
      per: 2,
      far: 270,
      seed: 20 + n,
      shadow: false,
      parts,
      where: (k, dice) =>
        hash(Math.floor(k / 7) + 1234) > 0.35
          ? {
              x: dice(0) * 6,
              z: (hash(Math.floor(k / 7) + 4321) < 0.5 ? -1 : 1) * (24 + 80 * dice(1) ** 1.6),
              y: -0.02,
              turn: dice(3) < 0.5 ? 0.4 * dice(4) : Math.PI + 0.5 * dice(4),
              size: 1 + 0.25 * dice(2),
            }
          : null,
    }),
  );
}

export const salt = {
  id: 'salt',
  name: 'The salt desert',
  sky: { sun: [-0.5, 0.62, 0.6], ground: [0.8, 0.76, 0.7], expose: 0.4, power: 1, fill: 1 },
  fog: [0.00055, 1.1e-6, 0, 1],
  dust: [0.88, 0.85, 0.8, 0.55],
  land: {
    blown: [0.86, 0.83, 0.78, 1],
    wet: true,
    glsl: LAND,
    phone: { photos: { CRUST: 'salt_crust.webp', MUD: 'mud_cracked_color.webp' }, glsl: PHONE_LAND },
    uniforms: {
      uPlates: { value: null },
      uCrystals: { value: null },
      uMud: { value: null },
      uGravel: { value: null },
    }, // filled in by build()
    height: (x, z) => {
      const a = Math.abs(z);
      return (
        -1.05 +
        (Math.sin(x * 0.11 + z * 0.07) * 0.3 +
          Math.sin(x * 0.043 - z * 0.13 + 2) * 0.35 +
          Math.sin(x * 0.31 + z * 0.23) * 0.08) *
          smooth(9, 20, a) *
          (1 - 0.96 * smooth(26, 50, a))
      );
    },
    heightGLSL:
      'float a = abs(z); return -1.05 + (sin(x * .11 + z * .07) * .30 + sin(x * .043 - z * .13 + 2.) * .35 + sin(x * .31 + z * .23) * .08) * smoothstep(9., 20., a) * (1. - .96 * smoothstep(26., 50., a));',
  },
  async build(kit) {
    if (!kit.phone) {
      const u = this.land.uniforms;
      u.uMud.value = photo('mud_cracked_color.webp');
      u.uGravel.value = photo('gravel_color.webp');
      u.uPlates.value = relief(kit.renderer, 2048, PLATES);
      await kit.rest();
      u.uCrystals.value = relief(kit.renderer, 1024, CRYSTALS);
      await kit.rest();
    }
    for (const part of [posts, powerLine, houses, heaps, stones, plants, flock, camels, pavilion]) {
      await part(kit);
      await kit.rest();
    }
  },
};
