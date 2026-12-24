/*
  hills_water.js: the two waterfalls, and small streams that run down the red bank. The first waterfall is high and narrow
  and falls freely into a basin beside the road. The second one is broad and comes down over steps of rock. Both have the
  same three parts: a wall of wet rock, a sheet of falling water in front of it, and spray where it lands.
*/
import * as THREE from '../three.module.min.js';
import { canvas } from '../shapes.js';
import { soft } from '../soft.js';
import { hash, lerp } from '../sums.js';
import { LONG, PLAN, bankHigh } from './hills_land.js';
import { cloudy, landmark } from './hills_far.js';
import { BANK, CLIFFS, cliff, lean, sheetOf } from './hills_rock.js';

// ------------------------------------------------------------------ the water
// a picture of falling water: hundreds of white threads. It tiles
let threads = null;
const thread = () =>
  (threads ||= canvas(
    256,
    512,
    (pen, w, h) => {
      const r = n => hash(n * 3.77 + 2);
      pen.fillStyle = '#000';
      pen.fillRect(0, 0, w, h);
      pen.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 560; i++) {
        const x = r(i) * w,
          y = r(i + 600) * h,
          long = h * (0.1 + 0.5 * r(i + 1200) ** 2),
          wide = 1 + 7 * r(i + 1800) ** 4,
          bright = Math.round(255 * (0.1 + 0.34 * r(i + 2400)));
        for (const dy of [-h, 0]) {
          const g = pen.createLinearGradient(0, y + dy, 0, y + dy + long);
          g.addColorStop(0, 'rgb(0,0,0)');
          g.addColorStop(0.25, `rgb(${bright},${bright},${bright})`);
          g.addColorStop(1, 'rgb(0,0,0)');
          pen.fillStyle = g;
          pen.fillRect(x, y + dy, wide, long);
        }
      }
    },
    { repeat: [1, 1], data: true },
  ));
/*
  Two layers of threads run down at different speeds, faster than the eye can follow one of them. at.x: metres across,
  at.y: how long the water has been falling.
*/
const FALLING = /* glsl */ `
  float falling(vec2 at) {
    float a = texture2D(uThreads, vec2(at.x * .55, at.y * .42 - uTime * .55)).r, b = texture2D(uThreads, vec2(at.x * 1.3 + .37, at.y * .8 - uTime * .95)).r;
    return a * .75 + b * .6;
  }
  vec3 white(vec3 n) { return sunlight() * .44 + skylight(n) * .48; }`;
// where the water of each fall is: a sheet in front of the cliff
const SHEETS = [
  // it leaves the rock at the lip and falls freely, in a curve, and spreads a little
  (s, t) => {
    const down = 1 - t,
      [x, y] = CLIFFS[0](s * 0.19 * (1 + 0.6 * down), t * 0.985 + 0.012);
    return [x, y, -(13.9 - 4.3 * Math.sqrt(down) * (1 - 0.25 * s * s)) + 0.35 * Math.sin(s * 5)];
  },
  // it runs over the steps, and lies on whatever sticks out most round about
  (s, t) => {
    const k = s * 0.5,
      [x, y] = CLIFFS[1](k, t);
    let z = -99;
    for (const a of [-0.05, 0, 0.05])
      for (const b of [-0.05, -0.02, 0, 0.02]) z = Math.max(z, CLIFFS[1](k + a, t + b)[2]);
    return [x, y + 0.08, z + 0.15];
  },
];
/*
  A soft() material for running water. look: what it looks like, with falling() and white() from above, and strands(): broad
  strands of water, which can still be seen from far away, where the threads melt into one grey.
*/
function running(look) {
  const m = soft({
    names: `
    uniform sampler2D uThreads, uFluff; varying vec3 vPlace; varying float vFlat;`,
    uniforms: { uThreads: { value: thread() }, uFluff: { value: cloudy() } },
    place: 'vPlace = position; vFlat = clamp(normal.y, 0., 1.);',
    look,
    side: THREE.DoubleSide,
  });
  m.fragmentShader = m.fragmentShader.replace('vec4 look()', FALLING + ' vec4 look()');
  return m;
}
const LOOKS = [
  // down: 0 at the lip, 1 at the foot; the water needs the same time for every tenth of it
  `float down = sqrt(max(1. - vUv.y, 0.)), side = abs(vUv.x - .5) * 2., t = falling(vec2(vPlace.x, down * 3.4));
  float strands = texture2D(uFluff, vec2(vPlace.x * .35, down * .9 - uTime * .40)).r;
  float a = smoothstep(.30, .62, t * .5 + strands * 1.1 - side * side * .55 - .12 * down + .1) * smoothstep(1., .985, vUv.y);
  return vec4(white(vec3(0., .5, .8)) * mix(.55, 1.15, smoothstep(.25, .75, strands + t * .45)), a * .97);`,
  `float t = falling(vec2(vPlace.x, -vPlace.y * .35)), strands = texture2D(uFluff, vec2(vPlace.x * .085, vPlace.y * .02)).r, side = abs(vUv.x - .5) * 2.;
  float a = smoothstep(.40, .80, t * .45 + strands * 1.6 - side * side * .5 + vFlat * .25);
  return vec4(white(vec3(0., .6, .7)) * (.7 + .5 * smoothstep(0., .7, t)), a * .95);`,
];
function water(kit, n) {
  const shape = sheetOf(SHEETS[n], n ? (kit.phone ? 14 : 28) : 8, kit.phone ? 16 : 36),
    mesh = new THREE.Mesh(shape, running(LOOKS[n]));
  mesh.renderOrder = 6;
  landmark(kit, mesh, PLAN.falls[n]);
}
// spray: soft clouds that rise from the foot of the fall and drift away over the road
function spray(kit, n) {
  const many = kit.phone ? 5 : 12,
    g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(1, 1),
    wide = n ? 9 : 4,
    z = n ? -10.6 : -10.2;
  g.index = q.index;
  g.setAttribute('position', q.attributes.position);
  g.setAttribute('uv', q.attributes.uv);
  g.instanceCount = many;
  g.setAttribute(
    'aPuff',
    new THREE.InstancedBufferAttribute(
      new Float32Array(Array.from({ length: many * 4 }, (_, i) => hash(i * 7.7 + n * 31))),
      4,
    ),
  );
  const mesh = new THREE.Mesh(
    g,
    soft({
      names: `
      #ifdef VERTEX
      attribute vec4 aPuff;
      #endif
      uniform sampler2D uFluff; varying float vAge, vKind;`,
      uniforms: { uFluff: { value: cloudy() } },
      place: `float age = fract(uTime * (.10 + .08 * aPuff.y) + aPuff.x); vAge = age; vKind = aPuff.z;
      vec3 root = modelMatrix[3].xyz + vec3((aPuff.w - .5) * ${(wide * 2).toFixed(1)} + age * 1.5, -.4 + age * 4.2, ${z.toFixed(1)} + age * (1.5 + 3. * aPuff.z)), right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      at = root + (right * position.x + vec3(0., 1., 0.) * position.y) * (3.2 + age * 6.5);`,
      look: `float r = length(vUv - .5) * 2., n = texture2D(uFluff, vUv * .45 + vKind + vAge * .12).r; float a = smoothstep(1., .1, r + (.45 - n) * .9) * smoothstep(0., .12, vAge) * smoothstep(1., .35, vAge) * .42;
      return vec4(sunlight() * .20 + skylight(vec3(0., 1., 0.)) * .27, a);`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  landmark(kit, mesh, PLAN.falls[n]);
}
// Small streams run down the red bank, always where two pieces of it meet, because there it is flat. The numbers count
// these joints from the beginning of the landscape
const STREAMS = [5, 8, 16, 30, 47, 78, 83, 92, 114];
function streams(kit) {
  const all = STREAMS.map(n => {
    const x = n * BANK.long,
      high = bankHigh(x);
    return sheetOf(
      (s, t) => [
        x + s * lerp(0.42, 0.2, t) + 0.12 * Math.sin(t * 7 + n),
        lerp(-0.25, high, t),
        -5.36 + lean(t),
      ],
      2,
      9,
    );
  });
  const mesh = new THREE.Mesh(
    THREE.mergeGeometries(all),
    running(`float t = falling(vec2(vPlace.x * 1.6, (1. - vUv.y) * 2.2)), side = abs(vUv.x - .5) * 2.;
      return vec4(white(vec3(0., .6, .7)) * (.35 + .9 * t), smoothstep(.12, .55, t + .42 - side * side * .6) * smoothstep(1., .93, vUv.y) * .9);`),
  );
  mesh.renderOrder = 6;
  kit.group.add(mesh);
  kit.each(x => (mesh.position.x = Math.floor(x / LONG) * LONG));
}
export async function waterfalls(kit) {
  streams(kit);
  for (const n of [0, 1]) {
    cliff(kit, n);
    await kit.rest();
    water(kit, n);
    spray(kit, n);
    await kit.rest();
  }
}
