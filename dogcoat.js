/*
  dogcoat.js: both dogs as things to draw. dogskin.js has their shape, dogpaint.js their colours.

    coats    the skin of both dogs in one mesh. For the shadow there are two much simpler dogs in the same mesh
    layers   longer hair on neck, back and tail, for laptops: the skin drawn several times, further and further out
    tufts    the same for phones: little cards with hair painted on them
*/
import * as THREE from './three.module.min.js';
import { canvas, patch } from './shapes.js';
import { photo } from './kit.js';
import { NOISE } from './sky.js';
import { MANY, dogSkin } from './dogskin.js';
import { COATS, SHEET, inPicture, paintCoats } from './dogpaint.js';
import { hash, lerp } from './sums.js';

const three = (list, i) => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]];
const attribute = (list, n) => new THREE.Float32BufferAttribute(list, n);

// Several skins (see dogSkin) in one shape. whose[i]: which dog the skin i belongs to
function together(skins, whose, shape = new THREE.BufferGeometry()) {
  const all = name => skins.flatMap(skin => skin[name]),
    index = [],
    uv = [];
  let first = 0;
  skins.forEach((skin, i) => {
    for (const k of skin.index) index.push(k + first);
    for (let k = 0; k < skin.count; k++) uv.push(...inPicture(whose[i], skin.uv[k * 2], skin.uv[k * 2 + 1]));
    first += skin.count;
  });
  shape.setAttribute('position', attribute(all('position'), 3));
  shape.setAttribute('normal', attribute(all('normal'), 3));
  shape.setAttribute('uv', attribute(uv, 2));
  shape.setAttribute(
    'color',
    attribute(
      all('shade').flatMap(v => [v, v, v]),
      3,
    ),
  );
  shape.setAttribute(
    'aFinish',
    attribute(
      all('rough').flatMap(v => [v, 0]),
      2,
    ),
  );
  shape.setAttribute('aHair', attribute(all('hair'), 3));
  shape.setAttribute('skinWeight', attribute(all('weights'), 4));
  shape.setAttribute(
    'skinIndex',
    bonesOf(skins.flatMap((skin, i) => skin.bones.map(b => b + whose[i] * MANY))),
  );
  shape.setIndex(index);
  return shape;
}
const bonesOf = list => new THREE.Uint16BufferAttribute(list, 4);

// ------------------------------------------------------------------ hair for laptops
const FUR = 5, // the photograph of fur is laid over the coat so many times per metre
  FUR_LIGHT = 0.62, // how bright it is on average
  furOver = [SHEET.long * FUR, SHEET.high * 2 * FUR],
  fur = () => ({ uFur: { value: photo('fur_curly_tan.webp') } }),
  // light that slides along the hair takes on its colour
  SHEEN = ['#include <lights_physical_fragment>', 'material.sheenColor = diffuseColor.rgb;'];

function skinMaterial(picture) {
  const material = new THREE.MeshPhysicalMaterial({
    map: picture,
    vertexColors: true,
    normalMap: photo('fur_curly_tan_normal.webp', { data: true, repeat: furOver }),
    normalScale: new THREE.Vector2(0.7, 0.7),
    sheen: 0.6,
    sheenRoughness: 0.5,
    specularIntensity: 0.6,
  });
  return patch(
    material,
    fur(),
    [
      ['#include <common>', 'attribute vec2 aFinish; varying float vRough;'],
      ['#include <begin_vertex>', 'vRough = aFinish.x;'],
    ],
    [
      ['#include <common>', 'uniform sampler2D uFur; varying float vRough;'],
      [
        '#include <map_fragment>',
        `if (vRough > .5) diffuseColor.rgb *= mix(1., texture2D(uFur, vMapUv * vec2(${furOver})).g / ${FUR_LIGHT}, .6);`,
      ],
      ['#include <roughnessmap_fragment>', 'roughnessFactor = vRough;'],
      SHEEN,
    ],
  );
}

/*
  Longer hair: the hairy parts of the skin are drawn LAYERS times, each time a little further along the hair, and every
  layer has more holes than the one below. What is left of all of them looks like strands and tufts.
*/
const LAYERS = 6,
  LONG_HAIR = 0.0078; // in metres. Where it is shorter there are no layers
function layers(joints, skins, picture) {
  const shape = together(skins, [0, 1], new THREE.InstancedBufferGeometry()),
    long = shape.attributes.aHair,
    size = i => Math.hypot(long.getX(i), long.getY(i), long.getZ(i)),
    { array } = shape.index,
    hairy = [];
  for (let f = 0; f < array.length; f += 3) {
    const [a, b, c] = [array[f], array[f + 1], array[f + 2]];
    if ((size(a) + size(b) + size(c)) / 3 > LONG_HAIR) hairy.push(a, b, c);
  }
  shape.setIndex(hairy);
  shape.instanceCount = LAYERS;
  const mesh = joints.mesh(shape, layerMaterial(picture));
  mesh.receiveShadow = true;
  return mesh;
}
function layerMaterial(picture) {
  const material = new THREE.MeshPhysicalMaterial({
    map: picture,
    vertexColors: true,
    roughness: 0.92,
    sheen: 0.7,
    sheenRoughness: 0.5,
    specularIntensity: 0.4,
  });
  // strand: single hairs, 2 mm apart. From afar they are too fine for the screen, and only the tufts are left
  return patch(
    material,
    {},
    [
      ['#include <common>', 'attribute vec3 aHair; varying float vLayer;'],
      [
        '#include <begin_vertex>',
        `vLayer = (float(gl_InstanceID) + 1.) / ${LAYERS.toFixed(1)}; transformed += aHair * vLayer * 1.25;`,
      ],
    ],
    [
      ['#include <common>', `varying float vLayer; ${NOISE}`],
      [
        '#include <map_fragment>',
        `vec2 metres = vMapUv * vec2(${SHEET.long}, ${SHEET.high * 2}), fine = metres / .0021;
         float far = smoothstep(.4, 1.1, max(fwidth(fine.x), fwidth(fine.y)));
         float strand = mix((.45 + .75 * hash(floor(fine))) * (1.15 - 1.5 * length(fract(fine) - .5)), .62, far);
         float tuft = noise(metres * vec2(70., 150.)) * .6 + noise(metres * vec2(190., 330.)) * .4;
         if (strand * (.45 + 1.1 * tuft) < vLayer) discard;
         diffuseColor.rgb *= mix(.74, 1.12, vLayer) * mix(.85, 1.1, tuft);`,
      ],
      SHEEN,
    ],
  );
}

// ------------------------------------------------------------------ hair for phones
// Little cards on neck, back and tail, which stand off the skin a bit and have a tuft of hair painted on them
const TUFTS = 95, // for each dog
  APART = 0.03, // metres between two of them
  TAIL_FROM = -0.31; // what is behind this (x) belongs to the tail
function tufts(joints, skins) {
  const cards = new Cards();
  skins.forEach((skin, which) => {
    for (const i of tuftRoots(skin)) cards.add(skin, i, which);
  });
  const material = new THREE.MeshStandardMaterial({
      map: tuftPicture(),
      vertexColors: true,
      roughness: 0.95,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    }),
    mesh = joints.mesh(cards.shape(), material);
  mesh.receiveShadow = true;
  return mesh;
}
// On which points of the skin they grow: on the tail, and along the ridge of neck and back
function tuftRoots(skin) {
  const points = [],
    roots = [];
  for (let i = 0; i < skin.count; i++) {
    const at = three(skin.position, i),
      n = three(skin.normal, i),
      long = Math.hypot(...three(skin.hair, i)),
      tail = at[0] < TAIL_FROM,
      ridge = n[1] > 0.45 && at[1] > 0.45;
    if (long < 0.0085 || !(tail || ridge)) continue;
    points.push({ i, at, rank: hash(i + 0.3) - 40 * long - (tail ? 0.5 : 0) }); // the tail and the longest hair first
  }
  points.sort((a, b) => a.rank - b.rank);
  const near = (p, q) => Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1], p.at[2] - q.at[2]) < APART;
  for (const p of points) if (roots.length < TUFTS && !roots.some(q => near(p, q))) roots.push(p);
  return roots.map(p => p.i);
}

const CORNERS = [
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 1],
]; // of a card: 0 at the root, 1 at the tip; -1 on its left, 1 on its right
class Cards {
  constructor() {
    for (const list of ['position', 'normal', 'uv', 'color', 'bones', 'weights', 'index']) this[list] = [];
  }
  // a card on the point i of the skin, along the hair there
  add(skin, i, which) {
    const at = three(skin.position, i),
      n = three(skin.normal, i),
      hair = three(skin.hair, i),
      l = Math.hypot(...hair),
      way = hair.map((v, k) => v / l - 0.25 * n[k]), // closer to the skin than the hair itself
      side = [n[1] * way[2] - n[2] * way[1], n[2] * way[0] - n[0] * way[2], n[0] * way[1] - n[1] * way[0]],
      wide = 0.014 + 0.006 * hash(i + 0.7),
      long = 0.018 + 1.2 * l,
      first = this.position.length / 3,
      colour = new THREE.Color(`rgb(${COATS[which].colour(at, n).map(Math.round)})`);
    for (const [out, across] of CORNERS) {
      const light = (skin.shade[i] / TUFT_LIGHT) * lerp(0.8, 1, out);
      this.position.push(
        ...at.map(
          (v, k) => v + side[k] * across * wide + way[k] * long * (out - 0.2) - n[k] * 0.003 * (1 - out),
        ),
      );
      this.normal.push(...n);
      this.uv.push(out, (across + 1) / 2);
      this.color.push(colour.r * light, colour.g * light, colour.b * light);
      this.bones.push(...skin.bones.slice(i * 4, i * 4 + 4).map(bone => bone + which * MANY));
      this.weights.push(...skin.weights.slice(i * 4, i * 4 + 4));
    }
    this.index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
  }
  shape() {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', attribute(this.position, 3));
    shape.setAttribute('normal', attribute(this.normal, 3));
    shape.setAttribute('uv', attribute(this.uv, 2));
    shape.setAttribute('color', attribute(this.color, 3));
    shape.setAttribute('skinWeight', attribute(this.weights, 4));
    shape.setAttribute('skinIndex', bonesOf(this.bones));
    shape.setIndex(this.index);
    return shape;
  }
}
// A tuft of hair, from its roots on the left to the tips on the right: a few strands that come to a point
const STRANDS = 8,
  TUFT_LIGHT = 0.8; // how bright this picture is on average
const tuftPicture = () =>
  canvas(128, 64, (pen, w, h) => {
    pen.lineCap = 'round';
    pen.lineWidth = 2;
    for (let i = 0; i < 120; i++) {
      const strand = i % STRANDS,
        tip = h * (0.1 + (0.8 * strand) / (STRANDS - 1) + 0.05 * (hash(strand + 0.2) - 0.5)),
        root = lerp(tip, h * (0.1 + 0.8 * hash(i)), 0.85),
        long = w * (0.5 + 0.45 * hash(strand + 0.4)) * (0.6 + 0.4 * hash(i + 0.3)),
        light = Math.round(205 + 50 * hash(i + 0.6));
      pen.strokeStyle = `rgb(${light}, ${light}, ${light})`;
      pen.beginPath();
      pen.moveTo(-4, root);
      pen.quadraticCurveTo(long * 0.5, root, long, lerp(root, tip, long / w));
      pen.stroke();
    }
  });

// ------------------------------------------------------------------ both dogs
// joints: see skeleton.js. The first MANY of them belong to the tan dog. Gives back the meshes
export function coats(joints, phone) {
  const both = fine => [dogSkin(fine, false), dogSkin(fine, true)], // the second one has a torn ear
    simple = both('shadow'),
    rough = both('phone'),
    skins = phone ? rough : both('laptop'),
    picture = phone
      ? paintCoats(skins, { size: 512, many: 9000, fine: 3 })
      : paintCoats(skins, { size: 2048, many: 30000, fine: 2, rough }),
    shape = together([...simple, ...skins], [0, 1, 0, 1]),
    first = simple[0].index.length + simple[1].index.length,
    rest = shape.index.count - first,
    material = phone
      ? new THREE.MeshStandardMaterial({ map: picture, vertexColors: true, roughness: 0.92 })
      : skinMaterial(picture),
    body = joints.mesh(shape, material);
  body.castShadow = body.receiveShadow = true;
  // The simple dogs come first in the shape. Only they are drawn when the shadow is worked out, and only the others here
  shape.setDrawRange(first, rest);
  body.onBeforeShadow = () => body.geometry.setDrawRange(0, first);
  body.onAfterShadow = () => body.geometry.setDrawRange(first, rest);
  return [body, phone ? tufts(joints, skins) : layers(joints, rough, picture)];
}
