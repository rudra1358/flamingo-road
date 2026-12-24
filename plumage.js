/*
  plumage.js: what the flamingo's feathers are made of: its coats, the pictures of single feathers, and the materials.

  Every feather has a tone, a number from 0 to 1, and a coat is a row of five colours. The tone says where on that row
  the feather takes its colour from: near 0 are the pale feathers of the back, in the middle neck and head, near 1 the
  crimson coverts of the wings. Only the long flight feathers are black, whatever the coat.

  A hungry flamingo is pale, and shrimp make it pink. So every coat has two rows, "poor" and "rich", and the class Dye
  mixes them.
*/
import * as THREE from './three.module.min.js';
import { V, canvas, patch } from './shapes.js';
import { NOISE } from './sky.js';
import { TAU, clamp, hash, lerp } from './sums.js';

// ------------------------------------------------------------------ coats
// colours are amounts of red, green and blue light. leg: also the rims of the eyes. colour: the button in the shop
export const COATS = [
  {
    id: 'coral',
    name: 'Coral',
    price: 0,
    colour: '#f27d63',
    rich: [
      [0.93, 0.6, 0.51],
      [0.905, 0.44, 0.355],
      [0.88, 0.285, 0.2],
      [0.82, 0.17, 0.12],
      [0.76, 0.055, 0.032],
    ],
    poor: [
      [0.86, 0.83, 0.78],
      [0.855, 0.765, 0.7],
      [0.85, 0.7, 0.62],
      [0.825, 0.47, 0.405],
      [0.8, 0.24, 0.19],
    ],
    leg: [0.8, 0.27, 0.24],
  },
  {
    id: 'snow',
    name: 'Snow',
    price: 1500,
    colour: '#f3dcd2',
    rich: [
      [0.92, 0.89, 0.85],
      [0.91, 0.86, 0.81],
      [0.9, 0.8, 0.74],
      [0.9, 0.62, 0.55],
      [0.88, 0.42, 0.35],
    ],
    poor: [
      [0.82, 0.8, 0.76],
      [0.82, 0.79, 0.74],
      [0.82, 0.77, 0.71],
      [0.82, 0.67, 0.6],
      [0.8, 0.52, 0.45],
    ],
    leg: [0.85, 0.42, 0.37],
  },
  {
    id: 'scarlet',
    name: 'Scarlet',
    price: 3000,
    colour: '#c92a1c',
    rich: [
      [0.62, 0.1, 0.07],
      [0.6, 0.06, 0.042],
      [0.56, 0.034, 0.025],
      [0.47, 0.018, 0.015],
      [0.34, 0.009, 0.01],
    ],
    poor: [
      [0.8, 0.44, 0.35],
      [0.8, 0.35, 0.26],
      [0.78, 0.25, 0.17],
      [0.7, 0.13, 0.085],
      [0.58, 0.05, 0.035],
    ],
    leg: [0.62, 0.12, 0.1],
  },
  {
    id: 'peacock',
    name: 'Peacock',
    price: 6000,
    colour: '#1766a8',
    rich: [
      [0.2, 0.34, 0.05],
      [0.045, 0.27, 0.13],
      [0.008, 0.12, 0.36],
      [0.01, 0.055, 0.4],
      [0.36, 0.16, 0.03],
    ],
    poor: [
      [0.36, 0.4, 0.26],
      [0.24, 0.35, 0.26],
      [0.14, 0.24, 0.38],
      [0.12, 0.18, 0.38],
      [0.4, 0.27, 0.15],
    ],
    leg: [0.3, 0.25, 0.23],
  },
];
const PALE_LEG = [0.62, 0.47, 0.42], // the legs of a hungry one
  BLACK = [0.014, 0.012, 0.013];

// the colours of a coat at the present pinkness
export class Dye {
  constructor() {
    this.row = { value: Array.from({ length: 5 }, () => V(1, 1, 1)) }; // for the shaders
    this.leg = [1, 1, 1];
  }
  // pink: 0 hungry, 1 full of shrimp
  mix(id, pink) {
    const coat = COATS.find(c => c.id === id) || COATS[0],
      full = clamp(pink, 0, 1) ** 0.8;
    this.row.value.forEach((colour, i) =>
      colour.set(...coat.rich[i].map((v, k) => lerp(coat.poor[i][k], v, full))),
    );
    this.leg = coat.leg.map((v, k) => lerp(PALE_LEG[k], v, 0.25 + 0.75 * full));
  }
  // the colour of a feather, written into out from place "at" on. dark: 1 for the black ones
  at(tone, dark, out = [], at = 0, light = 1) {
    const t = clamp(tone, 0, 1) * 4,
      i = Math.min(3, Math.floor(t)),
      a = this.row.value[i],
      b = this.row.value[i + 1];
    ['x', 'y', 'z'].forEach((k, n) => {
      out[at + n] = lerp(lerp(a[k], b[k], t - i), BLACK[n], dark) * light;
    });
    return out;
  }
}
const COLOUR = /* glsl */ `
  uniform vec3 uRow[5];
  vec3 plumage(float tone, float dark) {
    float t = clamp(tone, 0., 1.) * 4.; int i = int(min(t, 3.));
    return mix(mix(uRow[i], uRow[i + 1], t - float(i)), vec3(.014, .012, .013), dark);
  }`;

// ------------------------------------------------------------------ pictures of feathers
/*
  A feather is a shaft with hundreds of fine barbs, so it is painted barb by barb. The root is at the lower edge.
    wide(t)   how long the barbs are at the height t (0 root, 1 tip)
    torn      [how often, how long]: here and there some barbs have come apart and are shorter
    bow(r)    how far a barb of the length r sweeps upwards, at its middle and at its end
*/
function feather(w, h, { barbs, wide, torn, rough = 0.05, line, tall, light, bow }) {
  return canvas(w, h, g => {
    for (let k = 0; k < barbs; k++) {
      const t = k / barbs,
        side = k % 2 ? 1 : -1,
        y = h * (1 - t * tall),
        gap = hash(k >> 3) < torn[0] ? torn[1] : 1,
        r = w * 0.47 * wide(t) * gap * (1 - rough + rough * hash(k)),
        grey = Math.floor(light + hash(k + 99) * (255 - light)),
        [middle, end] = bow(r, k);
      g.strokeStyle = `rgb(${grey},${grey},${grey})`;
      g.lineWidth = line;
      g.beginPath();
      g.moveTo(w / 2, y);
      g.quadraticCurveTo(w / 2 + side * r * 0.55, y - middle, w / 2 + side * r, y - end);
      g.stroke();
    }
    g.strokeStyle = '#ffffff';
    g.lineWidth = line;
    g.beginPath();
    g.moveTo(w / 2, h);
    g.lineTo(w / 2, h * 0.08);
    g.stroke();
  });
}
const round = (from, t) => Math.max(0, 1 - Math.max(0, (t - from) / (1 - from)) ** 2.6) ** 0.5;
const once = make => {
  let made = null;
  return () => (made ||= make());
};
// a small round feather of the body
export const smallFeather = once(() =>
  feather(128, 256, {
    barbs: 520,
    wide: t =>
      Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)) ** 0.55 *
      (t < 0.12 ? 0.45 + t * 4.6 : 1) *
      (t > 0.8 ? 0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 1),
    torn: [0.05, 0.8],
    line: 2.2,
    tall: 0.93,
    light: 200,
    bow: r => [r * 0.28, r * 0.62],
  }),
);
// a firm feather of the wing or the tail, with a blunt tip
export const flightFeather = once(() =>
  feather(128, 256, {
    barbs: 560,
    wide: t => Math.min(1, 0.38 + 3.4 * t) * round(0.72, t),
    torn: [0.04, 0.84],
    line: 2.2,
    tall: 0.93,
    light: 205,
    bow: r => [r * 0.28, r * 0.62],
  }),
);
// a long loose one, of those that hang over the back
export const longFeather = once(() =>
  feather(64, 512, {
    barbs: 900,
    wide: t =>
      Math.min(1, 0.55 + t * 2.2) * (t > 0.55 ? Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2) ** 0.62 : 1),
    torn: [0.07, 0.72],
    rough: 0.14,
    line: 1.5,
    tall: 0.95,
    light: 190,
    bow: (r, k) => [7, 20 + 8 * hash(k + 7)],
  }),
);
// Only for phones: feathers painted flat, all in one picture, so that the whole bird can be drawn in one go. From left
// to right: rows of small feathers for the body, velvet for neck, head and thighs, and white for bill and legs
export const FLAT = { feathers: [0, 0.5], velvet: [0.5, 0.9], white: 0.95 };
export const flatFeathers = once(() =>
  canvas(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, w, h);
      // velvet: thousands of short soft strokes. What sticks out at one edge comes in again at the other
      const left = w * FLAT.velvet[0],
        broad = w * (FLAT.velvet[1] - FLAT.velvet[0]);
      g.save();
      g.beginPath();
      g.rect(left, 0, broad, h);
      g.clip();
      g.fillStyle = '#e2e2e2';
      g.fillRect(left, 0, broad, h);
      g.lineWidth = 1.6;
      for (let i = 0; i < 2600; i++) {
        const x = left + broad * hash(i),
          y = h * hash(i + 0.3),
          long = 12 + 18 * hash(i + 0.6),
          grey = Math.floor(200 + 55 * hash(i + 0.9));
        g.strokeStyle = `rgba(${grey},${grey},${grey},.55)`;
        g.beginPath();
        for (const dx of [-broad, 0, broad])
          for (const dy of [0, h]) {
            g.moveTo(x + dx, y - dy);
            g.lineTo(x + dx + 5 * (hash(i + 0.2) - 0.5), y - dy + long);
          }
        g.stroke();
      }
      g.restore();
      // small feathers
      const wide = w * FLAT.feathers[1],
        rows = 16,
        many = 12,
        tall = h / rows;
      g.fillStyle = '#dcdcdc';
      g.fillRect(0, 0, wide, h);
      for (let row = rows + 1; row >= -1; row--)
        for (let i = -1; i <= many; i++) {
          const n = (((row % rows) + rows) % rows) * 40 + ((i + many) % many),
            x = ((i + (row % 2) / 2 + 0.3 * (hash(n) - 0.5)) * wide) / many,
            y = row * tall,
            grey = Math.floor(222 + 26 * hash(n + 0.5)),
            fade = g.createLinearGradient(0, y - tall * 0.4, 0, y + tall * 1.25);
          fade.addColorStop(0, `rgb(${grey - 24},${grey - 24},${grey - 24})`);
          fade.addColorStop(1, `rgb(${grey + 6},${grey + 6},${grey + 6})`);
          g.save();
          g.beginPath();
          g.rect(0, 0, wide, h);
          g.clip();
          g.fillStyle = fade;
          g.beginPath();
          g.ellipse(x, y + tall * 0.42, (wide / many) * 0.62, tall * 0.86, 0, 0, TAU);
          g.fill();
          g.restore();
        }
    },
    { repeat: [1, 1] },
  ),
);

// ------------------------------------------------------------------ materials of the laptop
// Light that comes through from behind. Only thin things glow in it: the body does not
const through = much => `
  { float lit = max(dot(-normal, directLight.direction), 0.) * ${much};
    reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * diffuseColor.rgb * lit * RECIPROCAL_PI; }`;

/*
  Feathers. Every one has aKind: its tone, 1 if it is black, and a number of its own from 0 to 1.
    glow       how much light comes through
    tremble    how far the tips shake in the wind. In metres, or for feathers that are placed one by one in lengths
*/
export function feathers(picture, dye, wind, { glow = 0.42, tremble = 0.02, cut = 0.42 } = {}) {
  const material = new THREE.MeshStandardMaterial({
    map: picture,
    roughness: 0.62,
    side: THREE.DoubleSide,
    alphaTest: cut,
    alphaToCoverage: true,
  });
  return patch(
    material,
    { uRow: dye.row, uWind: wind },
    [
      [
        '#include <common>',
        'attribute vec3 aKind; varying vec3 vKind; varying vec2 vF; uniform float uTime; uniform vec2 uWind;',
      ],
      // body feathers are lit almost like the smooth body below them, or they would look like scales
      [
        '#include <beginnormal_vertex>',
        `#ifdef USE_INSTANCING
           objectNormal = normalize(mix(objectNormal, vec3(0., 0., 1.), .65));
         #endif`,
      ],
      [
        '#include <begin_vertex>',
        `vKind = aKind; vF = uv;
         float shake = uWind.x * sin(uTime * (44. + 26. * aKind.z) + aKind.z * 40. + uv.y * 3.);
         transformed += objectNormal * uv.y * uv.y * (shake * ${tremble.toFixed(4)} + uWind.y);`,
      ],
    ],
    [
      ['#include <common>', `varying vec3 vKind; varying vec2 vF; ${COLOUR}`],
      [
        '#include <map_fragment>',
        `float side_ = abs(vF.x - .5) * 2.;
         diffuseColor.rgb = plumage(vKind.x + (vF.y - .6) * .16, vKind.y) * (.86 + .14 * sampledDiffuseColor.r)
           * (.96 + .08 * vKind.z) * mix(.93, 1.05, side_ * side_) * mix(.80, 1.02, smoothstep(.0, .6, vF.y));`,
      ],
      ['#include <roughnessmap_fragment>', 'roughnessFactor = mix(.66, .72, vKind.y);'],
      // the black ones are dull. With a shine they would look like steel blades
      [
        '#include <lights_fragment_end>',
        through(`mix(${glow.toFixed(2)}, .06, vKind.y)`) +
          `reflectedLight.indirectSpecular *= mix(1., .30, vKind.y);
           reflectedLight.directSpecular *= mix(1., .45, vKind.y);`,
      ],
    ],
  );
}

/*
  Down: the velvet of neck, head and thighs. The same skin is drawn LAYERS times, each time a little further out, and
  every layer keeps only those points that belong to a strand. From far away the strands would flicker, so there they
  fade into one even colour.
    aDown      tone, length of the strands in metres (0: only the lowest layer), and 1 on the head
    aAlong     which way the strands lie
*/
export const LAYERS = 9;
export function down(dye) {
  const material = new THREE.MeshPhysicalMaterial({
    roughness: 0.9,
    sheen: 0.55,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(1, 0.52, 0.38),
    specularIntensity: 0.3,
  });
  return patch(
    material,
    { uRow: dye.row },
    [
      [
        '#include <common>',
        'attribute vec3 aAlong, aDown; varying float vLayer; varying vec2 vF, vKind; varying vec3 vP;',
      ],
      [
        '#include <begin_vertex>',
        `vP = position; vF = uv; vKind = aDown.xz; vLayer = float(gl_InstanceID) / ${LAYERS.toFixed(1)};
         transformed += (normal + aAlong * vLayer * 1.5) * vLayer * aDown.y;
         if (vLayer > 0. && aDown.y <= 0.) transformed = vec3(0.);`,
      ],
    ],
    [
      [
        '#include <common>',
        `varying float vLayer; varying vec2 vF, vKind; varying vec3 vP; ${COLOUR} ${NOISE}
         // no down between the bill and the eye, and around the eye
         float bareSkin(vec3 p) {
           float lore = smoothstep(-.004, .004, p.x - .0375 + .55 * abs(p.y + .004));
           return max(lore, smoothstep(.0135, .0105, length(p.xy - vec2(.0190, .0100))));
         }`,
      ],
      [
        '#include <color_fragment>',
        `vec2 q = vec2(vF.x * 84., vF.y * 250.), w_ = fwidth(q); float far = smoothstep(.30, .95, max(w_.x, w_.y));
         q.x += .5 * step(.5, fract(floor(q.y) * .5)); vec2 c = floor(q), f = fract(q) - .5;
         float r = hash(mod(c, vec2(64., 9999.))), strand = 1. - length(f * vec2(1.25, .95)) * 1.5;
         float bare = vKind.y > .5 ? bareSkin(vP) : 0.;
         if (vLayer > 0. && (bare > .5 || mix(strand * (.65 + .5 * r), .52, far) < vLayer * .92)) discard;
         float patchy = noise(vec2(vF.x * 7., vF.y * 11.)), streak = tnoise(vec2(vF.x * 40., vF.y * 24.), 40.);
         float fold = pow(.5 + .5 * sin(vF.y * 105. + 3. * tnoise(vec2(vF.x * 6., vF.y * 9.), 6.)), 8.);
         diffuseColor.rgb = plumage(vKind.x + (patchy - .5) * .25, 0.) * mix(mix(.66, 1.05, vLayer) * (.92 + .13 * r), .97, far)
           * (.93 + .14 * noise(vec2(vF.x * 26., vF.y * 62.))) * (.93 + .14 * streak) * (1. - .09 * fold);
         diffuseColor.rgb = mix(diffuseColor.rgb, plumage(.72, 0.) * vec3(.88, .86, 1.), bare);`,
      ],
      ['#include <lights_fragment_end>', through('.10')],
    ],
  );
}

// bill, eyes and legs: colours by point, and aFinish for how smooth each point is (see join in parts.js)
export function bare() {
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    clearcoat: 0.3,
    clearcoatRoughness: 0.3,
  });
  return patch(
    material,
    {},
    [
      ['#include <common>', 'attribute vec2 aFinish; varying float vRough; varying float vPlates;'],
      ['#include <begin_vertex>', 'vRough = aFinish.x; vPlates = uv.y;'],
    ],
    [
      ['#include <common>', 'varying float vRough; varying float vPlates;'],
      // the legs are covered in fine plates, 5.5 mm high. uv.y counts metres there, and is 0 on everything else
      [
        '#include <color_fragment>',
        `float plate = vPlates / .0055, seam = smoothstep(.38, .5, abs(fract(plate) - .5));
         diffuseColor.rgb *= 1. - .22 * seam * step(.001, vPlates) * smoothstep(.9, .3, fwidth(plate));`,
      ],
      ['#include <roughnessmap_fragment>', 'roughnessFactor = vRough;'],
    ],
  );
}
