/*
  snow_wayside.js: the people of the pass, and what they have left there.

    hut     a tea hut of corrugated iron, warm inside, smoke from its pipe
    signs   yellow boards with good advice
    truck   a painted truck that came too late in the year. The snow has it until spring
    yaks    they stand, chew, and wear their best tassels
*/
import * as THREE from '../three.module.min.js';
import { photo } from '../kit.js';
import { box, canvas, loft, panel, rod, tube } from '../shapes.js';
import { NOISE } from '../sky.js';
import { soft } from '../soft.js';
import { TAU, hash, smooth } from '../sums.js';
import { gather, stringOfFlags } from './snow_flags.js';
import { place } from './snow_land.js';
import { freshSnow } from './snow_rock.js';

const paint = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...more });

// a heap or a slab of snow: a flat piece of cloth, pushed up. height(a, b): a and b go from -1 to 1
function blanket(kit, wide, deep, fine, height) {
  const n = kit.phone ? Math.ceil(fine * 0.5) : fine,
    g = new THREE.PlaneGeometry(wide, deep, n, n).rotateX(-Math.PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height((p.getX(i) / wide) * 2, (p.getZ(i) / deep) * 2));
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ the tea hut
const HUT = { long: 6.4, deep: 3.6, low: 2.35, high: 2.95 }; // metres. The roof falls towards the back
// painted corrugated iron, rusty where the paint has gone
function corrugated(g, w, h) {
  for (let x = 0; x < w; x += 4) {
    const wave = Math.sin((x / 16) * TAU);
    g.fillStyle = `rgb(${66 + 26 * wave},${116 + 30 * wave},${128 + 30 * wave})`;
    g.fillRect(x, 0, 4, h);
  }
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(122,58,26,${0.1 + 0.3 * hash(i)})`;
    g.fillRect(
      hash(i + 100) * w,
      hash(i + 200) * h * 0.7,
      4 + 14 * hash(i + 300),
      30 + 160 * hash(i + 400) ** 2,
    );
  }
}
// the side that faces the road
const hutFront = () =>
  canvas(1024, 472, (g, w, h) => {
    corrugated(g, w, h);
    const glow = g.createLinearGradient(0, 150, 0, 400);
    glow.addColorStop(0, '#ffb545');
    glow.addColorStop(1, '#7c3414');
    g.fillStyle = '#2a1c14'; // the window with its counter, and the door
    g.fillRect(90, 132, 420, 190);
    g.fillRect(640, 120, 170, 352);
    g.fillStyle = glow;
    g.fillRect(104, 146, 392, 164);
    g.fillRect(654, 134, 142, 338);
    g.fillStyle = '#3a2013';
    g.fillRect(104, 196, 392, 7);
    for (let i = 0; i < 15; i++) {
      g.fillStyle = ['#c23b22', '#e8d9b0', '#2f7d57', '#e0a21f'][i % 4];
      g.fillRect(114 + i * 25, 166 + 6 * (i % 3), 15, 30 - 6 * (i % 3));
    }
    g.fillStyle = '#241811'; // two guests and a kettle
    for (const [x, y] of [
      [210, 262],
      [292, 255],
    ]) {
      g.beginPath();
      g.arc(x, y, 21, 0, 7);
      g.fill();
      g.fillRect(x - 32, y + 20, 64, 60);
    }
    g.fillStyle = '#c9cdd2';
    g.beginPath();
    g.ellipse(420, 290, 25, 21, 0, 0, 7);
    g.fill();
    g.fillStyle = '#b3231f'; // a curtain in the door
    g.fillRect(654, 134, 64, 210);
    g.fillStyle = '#e9b445';
    for (let y = 150; y < 340; y += 38) g.fillRect(654, y, 64, 7);
    g.fillStyle = '#f4ead2'; // what there is
    g.fillRect(840, 140, 150, 210);
    g.fillStyle = '#8e2018';
    g.textAlign = 'center';
    g.font = '600 38px Khand, sans-serif';
    ['TEA', 'MORE TEA', 'NOODLES', 'SHRIMP?', 'NO.'].forEach((t, i) => g.fillText(t, 915, 180 + i * 38));
  });
const hutSign = () =>
  canvas(512, 96, (g, w, h) => {
    g.fillStyle = '#b3231f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f1c453';
    g.lineWidth = 6;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#fff3d0';
    g.textAlign = 'center';
    g.font = '600 62px Khand, sans-serif';
    g.fillText('LAST TEA BEFORE THE SKY', w / 2, 69);
  });

const smoke = () =>
  soft({
    names: NOISE,
    side: THREE.DoubleSide,
    // the flat picture turns towards the camera, and leans over with the wind
    place: /* glsl */ `{ vec3 foot = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz, side = normalize(cross(vec3(0., 1., 0.), cameraPosition - foot));
      at = foot + side * position.x + vec3(0., position.y, 0.) + vec3(.10, 0., -.34) * position.y * position.y * .18; }`,
    look: /* glsl */ `
      float up = vUv.y, wide = .16 + .72 * up, x = (vUv.x - .5) * 2. / wide + .5 * (noise(vec2(up * 4. - uTime * .7, 3.)) - .5);
      float curl = fbm(vec2(x * 1.4, up * 5. - uTime * .8) + .8 * noise(vec2(x * 2., up * 3. - uTime * .5)));
      float a = smoothstep(1., .1, abs(x)) * smoothstep(.22, .62, curl + .22 * (1. - up)) * smoothstep(0., .04, up) * pow(1. - up, 1.1);
      return vec4((sunlight() * .27 + skylight(vec3(0., 1., 0.)) * .7) * mix(vec3(.62, .66, .74), vec3(1.), up), a * .75);`,
  });

export async function hut(kit) {
  await Promise.all([document.fonts?.load('600 40px Khand'), document.fonts?.load('40px Shrikhand')]).catch(
    () => {},
  );
  await kit.rest();
  const { long, deep, high } = HUT,
    tin = paint(0xffffff, { map: canvas(576, 472, corrugated), roughness: 0.55 }),
    snow = freshSnow(),
    wood = paint(0x5d4330, { map: photo('wood_planks_color.webp') }),
    parts = [];
  parts.push([
    panel(long, high, 0, high / 2, deep / 2 + 0.01),
    paint(0xffffff, { map: hutFront(), roughness: 0.55 }),
  ]);
  for (const x of [-1, 1])
    parts.push([panel(deep, high, (x * long) / 2, high / 2 - 0.05, 0, (x * Math.PI) / 2), tin]);
  parts.push([
    box(-long / 2 - 0.4, long / 2 + 0.4, 0, 0.07, deep + 1.3, 0.02)
      .rotateX(0.13)
      .translate(0, high - 0.06, 0.25),
    wood,
  ]);
  parts.push([
    blanket(kit, long + 1.0, deep + 1.45, 16, (a, b) => {
      const rim = Math.max(a * a, b * b);
      return 0.42 * Math.sqrt(Math.max(0, 1 - rim ** 5)) + 0.06 * Math.sin(a * 5 + b * 3) - 0.05;
    })
      .rotateX(0.13)
      .translate(0, high + 0.03, 0.25),
    snow,
  ]);
  parts.push([
    box(-1.75, 1.75, 0, 0.66, 0.06, 0.02).translate(-0.6, high + 0.42, deep / 2 + 0.75),
    paint(0x7a1c14),
  ]);
  parts.push([
    panel(3.4, 0.6, -0.6, high + 0.75, deep / 2 + 0.79),
    paint(0xffffff, { map: hutSign(), roughness: 0.6 }),
  ]);
  parts.push([
    rod([2.2, 2.4, -0.6], [2.2, 4.3, -0.6], 0.09, 0.09, kit.sides(12)),
    paint(0x3a3634, { metalness: 0.6 }),
  ]);
  parts.push([new THREE.ConeGeometry(0.2, 0.16, kit.sides(12)).translate(2.2, 4.42, -0.6), paint(0x3a3634)]);
  await kit.rest();
  // a bench, a counter, and the firewood
  parts.push([box(-2.7, 0.1, 1.02, 1.09, 0.5, 0.02).translate(0, 0, deep / 2 + 0.2), wood]);
  parts.push([box(-2.6, 0, 0.42, 0.48, 0.34, 0.02).translate(0, 0, deep / 2 + 1.0), wood]);
  for (const x of [-2.4, -0.2])
    parts.push([box(x - 0.05, x + 0.05, -0.3, 0.44, 0.3, 0.02).translate(0, 0, deep / 2 + 1.0), wood]);
  const log = paint(0x8a6a4a);
  for (let i = 0; i < 12; i++) {
    const row = Math.floor(i / 5);
    parts.push([
      rod(
        [2.5 + 0.2 * (i % 5) + 0.1 * (row % 2), 0.1 + row * 0.17, 1.95],
        [2.5 + 0.2 * (i % 5) + 0.1 * (row % 2), 0.1 + row * 0.17, 2.5],
        0.09,
        0.09,
        kit.sides(10),
      ),
      log,
    ]);
  }
  // the wind has piled snow against its walls
  parts.push([
    blanket(
      kit,
      9.6,
      6.6,
      18,
      (a, b) =>
        1.1 * smooth(1, 0.35, Math.hypot(a, b * 0.9 + 0.35)) * (0.7 + 0.3 * Math.sin(a * 4 + 1)) - 0.15,
    ).translate(0, -0.05, -1.6),
    snow,
  ]);
  parts.push(...stringOfFlags(kit, [3.4, 3.6, 1.6], [9, 0.6, 2.5], { sag: 0.3, size: 0.42, seed: 40 }));
  parts.push(...stringOfFlags(kit, [-3.4, 3.6, 1.9], [-9, 0.5, 2.5], { sag: 0.3, size: 0.42, seed: 41 }));
  const spots = [{ x: 191, z: -9.9, y: 0, turn: 0 }];
  await kit.rest();
  place(kit, spots, { parts: gather(parts), far: kit.phone ? 260 : 340 });

  const drifting = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(4.6, 7.5, 1, 10).translate(0, 3.75, 0),
    smoke(),
    1,
  );
  drifting.frustumCulled = false;
  drifting.renderOrder = 20;
  drifting.position.set(spots[0].x + 2.2, kit.height(spots[0].x, spots[0].z) + 4.45, spots[0].z - 0.6);
  drifting.setMatrixAt(0, new THREE.Matrix4());
  kit.group.add(drifting);
  kit.each(x => {
    drifting.visible = x > spots[0].x - 260 && x < spots[0].x + 20;
  });
}

// ------------------------------------------------------------------ the signs
const ADVICE = [
  ['FLAMINGOS:', 'STAND ON BOTH LEGS'],
  ['ICE NEVER LOSES', 'TO A BICYCLE'],
  ['DO NOT RACE THE YAK.', 'THE YAK IS NOT RACING.'],
  ['ALTITUDE 4000 M', 'PLEASE BREATHE TWICE'],
  ['BRAKE GENTLY.', 'SNOW HOLDS A GRUDGE.'],
  ['COLD KNEES?', 'PEDAL FASTER.'],
];
const board = lines =>
  canvas(512, 256, (g, w, h) => {
    g.fillStyle = '#f2b705';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#17130c';
    g.lineWidth = 9;
    g.strokeRect(13, 13, w - 26, h - 26);
    g.fillStyle = '#17130c';
    g.textAlign = 'center';
    lines.forEach((text, i) => {
      let size = 92;
      do g.font = `600 ${(size -= 4)}px Khand, sans-serif`;
      while (g.measureText(text).width > w - 64);
      g.fillText(text, w / 2, 112 + i * 88);
    });
    g.fillStyle = 'rgba(95,50,15,.35)';
    for (let i = 0; i < 40; i++)
      g.fillRect(hash(i) * w, hash(i + 60) * h, 2 + 4 * hash(i + 90), 4 + 26 * hash(i + 120));
  });

export async function signs(kit) {
  const post = paint(0x4b4f55, { metalness: 0.5, roughness: 0.5 }),
    snow = freshSnow(),
    back = paint(0x7d8288);
  const where = [
    [6.7, 60],
    [6.7, 160],
    [6.9, 226],
    [6.7, 422],
    [-6.9, 520],
    [6.7, 604],
  ];
  for (const [i, lines] of ADVICE.entries()) {
    const parts = [
      [
        panel(2.5, 1.25, -0.05, 1.95, 0, -Math.PI / 2),
        paint(0xffffff, { map: board(lines), roughness: 0.55 }),
      ],
      [panel(2.5, 1.25, -0.03, 1.95, 0, Math.PI / 2), back],
      [rod([0, -1, -0.8], [0, 2.5, -0.8], 0.045, 0.045, kit.sides(10)), post],
      [rod([0, -1, 0.8], [0, 2.5, 0.8], 0.045, 0.045, kit.sides(10)), post],
      [
        loft(
          [
            [0, 2.57, -1.3, 0.02, 0.05],
            [0, 2.62, -1.0, 0.1, 0.1],
            [0, 2.64, -0.2, 0.15, 0.12],
            [0, 2.62, 0.7, 0.11, 0.1],
            [0, 2.57, 1.3, 0.02, 0.05],
          ],
          kit.sides(12),
        ),
        snow,
      ],
    ];
    const [z, x] = where[i];
    place(kit, [{ x, z, y: 0, turn: z > 0 ? 0.12 : -0.12 }], { parts, far: kit.phone ? 115 : 240, near: -6 });
    await kit.rest();
  }
}

// ------------------------------------------------------------------ the truck
const truckSide = () =>
  canvas(512, 256, (g, w, h) => {
    g.fillStyle = '#d9571a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#123f7c';
    g.fillRect(0, h * 0.62, w, h * 0.38);
    for (let i = 0; i < 4; i++) {
      const x = 64 + i * 128;
      g.fillStyle = '#f1c453';
      g.fillRect(x - 56, 14, 112, 130);
      g.fillStyle = ['#1d7a4c', '#b3231f', '#1f56b8', '#b3231f'][i];
      g.fillRect(x - 48, 22, 96, 114);
      g.fillStyle = '#fff3d0';
      for (let k = 0; k < 10; k++) {
        g.beginPath();
        g.ellipse(x + 24 * Math.cos(k * 0.628), 79 + 24 * Math.sin(k * 0.628), 13, 6, k * 0.628, 0, 7);
        g.fill();
      }
      g.fillStyle = '#e8590c';
      g.beginPath();
      g.arc(x, 79, 11, 0, 7);
      g.fill();
    }
    g.fillStyle = '#fff3d0';
    g.textAlign = 'center';
    g.font = '600 54px Khand, sans-serif';
    g.fillText('BACK IN SPRING', w / 2, h * 0.86);
  });
export async function truck(kit) {
  const body = paint(0xffffff, { map: truckSide() }),
    orange = paint(0xd9571a, { roughness: 0.5 }),
    glass = paint(0x1b2630, { roughness: 0.12 }),
    dark = paint(0x1c1c1f),
    snow = freshSnow(),
    parts = [
      // it stands with its front towards us, so that one sees its face
      [box(1.6, 6.6, 0.9, 3.1, 2.3, 0.05), orange],
      [panel(5, 2.2, 4.1, 2.0, -1.18, Math.PI), body],
      [box(-0.2, 1.5, 0.75, 2.9, 2.2, 0.16), orange],
      [panel(1.9, 0.72, -0.22, 2.35, 0, -Math.PI / 2), glass],
      [panel(1.0, 0.62, 0.7, 2.35, -1.13, Math.PI), glass],
      [box(-0.42, -0.2, 0.7, 1.02, 2.3, 0.05), paint(0xe9e4d8)],
      [box(-0.32, 0.4, 2.95, 3.35, 2.3, 0.1), paint(0x123f7c)],
      [panel(2.0, 0.26, -0.34, 3.15, 0, -Math.PI / 2), paint(0xf1c453)],
    ];
  for (const z of [-0.8, 0.8]) {
    parts.push([
      new THREE.SphereGeometry(0.15, kit.sides(14), kit.sides(8)).scale(0.5, 1, 1).translate(-0.22, 1.35, z),
      paint(0xf3f1e4, { roughness: 0.2 }),
    ]);
    for (const x of [0.6, 5.4])
      parts.push([
        new THREE.CylinderGeometry(0.5, 0.5, 0.3, kit.sides(20))
          .rotateX(Math.PI / 2)
          .translate(x, 0.5, z * 1.25),
        dark,
      ]);
  }
  const heap = blanket(kit, 11.5, 7.4, 30, (a, b) => {
    const x = a * 5.75,
      over =
        0.75 * smooth(-4.6, -2.2, x) +
        0.6 * smooth(-1.5, 2.6, x) +
        2.5 * smooth(-0.5, 2.6, x) * smooth(-0.45, 0.35, b);
    return (
      (over * smooth(1, 0.62, Math.abs(a)) + 0.12 * Math.sin(x * 1.3 + b * 4)) * smooth(1, 0.6, Math.abs(b)) -
      0.2
    );
  }).translate(2.2, 0.55, 0);
  parts.push([heap, snow]);
  parts.push([
    blanket(
      kit,
      5.3,
      2.7,
      14,
      (a, b) =>
        0.62 * Math.sqrt(Math.max(0, 1 - Math.max(a * a, b * b) ** 3)) + 0.05 * Math.sin(a * 6) - 0.04,
    ).translate(4.1, 3.08, 0),
    snow,
  ]);
  parts.push([
    blanket(
      kit,
      2.1,
      2.5,
      10,
      (a, b) => 0.36 * Math.sqrt(Math.max(0, 1 - Math.max(a * a, b * b) ** 3)) - 0.03,
    ).translate(0.55, 3.3, 0),
    snow,
  ]);
  place(kit, [{ x: 446, z: 9.6, y: -0.6, turn: -0.16, lean: 0.07 }], {
    parts: gather(parts),
    far: kit.phone ? 220 : 300,
  });
}

// ------------------------------------------------------------------ the yaks
/*
  A yak is a low wall of hair on short legs. The body is a skin over rings; long hair hangs down from it in rings.
  Its head hangs lower than its shoulders.
*/
// long hair as a picture: streaks, and a ragged lower edge
const hairPicture = colour =>
  canvas(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const x = hash(i) * w,
        long = h * (0.55 + 0.45 * hash(i + 500)),
        light = 0.45 + 0.95 * hash(i + 900) ** 2;
      g.strokeStyle = `rgb(${colour.map(c => Math.min(255, c * light)).join()})`;
      g.lineWidth = 2 + 3 * hash(i + 700);
      g.beginPath();
      g.moveTo(x, 0);
      g.quadraticCurveTo(x + 9 * (hash(i + 40) - 0.5), long * 0.6, x + 20 * (hash(i + 80) - 0.5), long);
      g.stroke();
    }
  });
// one ring of it. a, b: half its length and half its width at the top
function locks(a, b, top, long, seed, n) {
  const pos = [],
    uv = [],
    index = [];
  for (let i = 0; i <= n; i++) {
    const t = ((i % n) / n) * TAU,
      c = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.7,
      s = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.8,
      wavy = 1 + 0.08 * (hash((i % n) + seed * 40) - 0.5);
    pos.push(c * a * 0.86 - 0.05, top + 0.05 * c, s * b * 0.8);
    pos.push(c * a * wavy - 0.05, top - long * 0.45, s * b * 1.06 * wavy);
    pos.push(
      c * a * wavy * 1.01 - 0.05,
      top - long * (0.9 + 0.2 * hash((i % n) * 3 + seed)),
      s * b * 1.08 * wavy,
    );
    for (const v of [0.98, 0.5, 0.02]) uv.push((i / n) * 3 + seed * 0.3, v);
    if (i < n) for (const q of [i * 3, i * 3 + 1]) index.push(q, q + 3, q + 1, q + 1, q + 3, q + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function yak(kit, look) {
  const picture = hairPicture(look.coat);
  picture.wrapS = THREE.RepeatWrapping;
  const coat = new THREE.MeshStandardMaterial({
    map: picture,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.95,
  });
  const hair = paint(look.hair, {
      map: photo('fur_curly_tan.webp', { repeat: [3, 1.2] }),
      roughness: 1,
      vertexColors: true,
    }),
    pale = paint(0xb9aa98, { roughness: 0.9 }),
    horn = paint(0x2a2622, { roughness: 0.4 }),
    red = paint(0xc8202c, { side: THREE.DoubleSide }),
    yellow = paint(0xf0b414, { side: THREE.DoubleSide }),
    blue = paint(0x1787a8, { side: THREE.DoubleSide }),
    { sides } = kit,
    parts = [];
  // [x, y, z, half height, half width, colour]: from the tail to the neck. The front is +x
  const ring = (x, y, h, w, c = 1) => [x, y, 0, h, w, c, c, c];
  const body = loft(
    [
      ring(-1.12, 1.12, 0.1, 0.1),
      ring(-1.05, 1.08, 0.38, 0.3),
      ring(-0.7, 1.06, 0.5, 0.42),
      ring(-0.1, 1.08, 0.52, 0.46),
      ring(0.45, 1.16, 0.6, 0.46),
      ring(0.72, 1.2, 0.55, 0.38),
      ring(1.0, 1.08, 0.36, 0.26),
      ring(1.22, 0.98, 0.25, 0.19),
    ],
    sides(24),
  );
  parts.push([body, hair]);
  // The coat: rings of long locks, one above the other like the skirts of a tent. [height, how far out, length]
  for (const [i, [top, out, long]] of [
    [1.42, 0.86, 0.62],
    [1.14, 1.0, 0.6],
    [0.84, 1.02, 0.6],
  ].entries())
    parts.push([locks(out * 1.02, out * 0.47, top, long, i, sides(30)), coat]);
  // and a beard along the throat
  const beard = new THREE.PlaneGeometry(0.75, 0.5, 3, 1).translate(1.2, 0.72, 0);
  parts.push([beard, coat]);
  for (const [x, z] of [
    [-0.72, 0.22],
    [-0.72, -0.22],
    [0.62, 0.22],
    [0.62, -0.22],
  ])
    parts.push([tinted(rod([x, -0.05, z], [x, 0.7, z], 0.075, 0.13, sides(10)), 0.45), hair]);

  // the head, on its own so that it can move
  const head = tinted(
      loft(
        [
          [1.12, 1.02, 0, 0.22, 0.17],
          [1.36, 0.98, 0, 0.2, 0.16],
          [1.56, 0.86, 0, 0.15, 0.12],
          [1.7, 0.75, 0, 0.12, 0.11],
          [1.77, 0.7, 0, 0.05, 0.06],
        ],
        sides(16),
      ),
      0.85,
    ),
    nose = loft(
      [
        [1.62, 0.78, 0, 0.1, 0.1],
        [1.74, 0.72, 0, 0.125, 0.118],
        [1.8, 0.69, 0, 0.05, 0.06],
      ],
      sides(14),
    );
  const moving = [
    [head, hair],
    [nose, pale],
  ];
  for (const z of [-1, 1]) {
    moving.push([
      tube(
        [
          [1.27, 1.13, 0.1 * z],
          [1.25, 1.17, 0.36 * z],
          [1.33, 1.3, 0.56 * z],
          [1.38, 1.5, 0.58 * z],
          [1.3, 1.68, 0.46 * z],
        ],
        0.04,
        sides(14),
        sides(8),
      ),
      horn,
    ]);
    moving.push([
      tinted(
        new THREE.ConeGeometry(0.07, 0.26, sides(8)).rotateX(-1.9 * z).translate(1.24, 1.02, 0.27 * z),
        0.6,
      ),
      hair,
    ]);
    for (const [k, m] of [red, yellow, blue].entries())
      moving.push([
        new THREE.ConeGeometry(0.05, 0.24, sides(8)).translate(
          1.28 + 0.05 * k,
          0.86 - 0.12 * k,
          (0.24 - 0.02 * k) * z,
        ),
        m,
      ]);
  }
  moving.push([
    new THREE.TorusGeometry(0.2, 0.022, sides(8), sides(20)).rotateY(Math.PI / 2).translate(1.42, 0.95, 0),
    red,
  ]);
  moving.push([
    tinted(
      loft(
        [
          [-1.08, 1.2, 0, 0.05, 0.05],
          [-1.22, 0.95, 0, 0.09, 0.09],
          [-1.26, 0.6, 0, 0.13, 0.12],
          [-1.24, 0.38, 0, 0.03, 0.03],
        ],
        sides(12),
      ),
      0.6,
    ),
    hair,
  ]);
  parts.push(...moving);
  // a blanket on its back, with tassels, and last night's snow
  const cover = (x0, x1, up, m) => {
    const g = new THREE.CylinderGeometry(
      0.53 + up,
      0.57 + up,
      x1 - x0,
      sides(24),
      1,
      true,
      Math.PI * 0.5 + 0.35,
      Math.PI - 0.7,
    ).rotateZ(Math.PI / 2);
    return [g.scale(1, 1.06, 1).translate((x0 + x1) / 2, 1.09, 0), m];
  };
  parts.push(
    cover(-0.52, 0.3, 0.02, red),
    cover(-0.42, 0.2, 0.03, look.cloth === 'blue' ? blue : yellow),
    cover(-0.3, 0.08, 0.04, red),
  );
  for (const z of [-1, 1])
    for (let i = 0; i < 6; i++)
      parts.push([
        new THREE.ConeGeometry(0.035, 0.18, sides(6)).translate(-0.46 + i * 0.14, 0.86, 0.6 * z),
        i % 2 ? yellow : blue,
      ]);
  return parts;
}
// give a shape one tone, for materials with colours at their corners
function tinted(g, tone) {
  g.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(tone), 3),
  );
  return g;
}

export async function yaks(kit) {
  const herd = [
    [
      { hair: 0x32251d, coat: [62, 46, 36], cloth: 'yellow' },
      [
        { x: 205, z: -7.6, turn: 0.5 },
        { x: 352, z: -9.2, turn: -0.7 },
        { x: 540, z: -7.4, turn: -2.6 },
      ],
    ],
    [
      { hair: 0x5a5048, coat: [86, 75, 66], cloth: 'blue' },
      [
        { x: 209, z: -10.2, turn: 2.3, size: 0.88 },
        { x: 357, z: -12.5, turn: 1.9, size: 0.95 },
        { x: 389, z: 8.2, turn: 2.8, size: 0.85 },
      ],
    ],
  ];
  if (kit.phone) herd.splice(0, 2, [herd[0][0], [...herd[0][1], ...herd[1][1]]]); // there they all look alike
  for (const [look, spots] of herd) {
    place(
      kit,
      spots.map(s => ({ size: 1.25, ...s, y: -0.08 })),
      { parts: gather(yak(kit, look)), far: kit.phone ? 130 : 200 },
    );
    await kit.rest();
  }
}
