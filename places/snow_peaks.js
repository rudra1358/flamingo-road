/*
  snow_peaks.js: the mountains around the high pass.

    chart     a piece of land seen from above, painted by the graphics chip: how high it is, which way it tips, and where
              the sun gets to. Water and ice cut mountains into sharp ridges with gullies between them; ridges() does the same
    COAT      what such a piece of land looks like: snow, and bare rock where it is too steep for snow to stay
    peaks     three pieces: a range on the left, one across the valley, and the high peaks far ahead of us

  A laptop bends flat sheets into mountains with these charts and looks up every point of the surface there. On a phone the
  sheets were bent beforehand (HIGH in snow_heights.js), and photographs of the finished mountains lie on them, with
  sun and shadow already in the picture.
*/
import * as THREE from '../three.module.min.js';
import { FULL, NOISE, paint } from '../sky.js';
import { photo } from '../kit.js';
import { melted } from '../phone.js';
import { patch } from '../shapes.js';
import { soft } from '../soft.js';
import { HIGH } from './snow_heights.js';
import { LONG } from './snow_land.js';

export const SUN = [-0.52, 0.5, 0.7];

const RIDGES = /* glsl */ `
  // hills and hollows: how high (x), and how they tip (yz). They repeat after n steps
  vec3 hills(vec2 p, vec2 n) {
    vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.), du = 30. * f * f * (f * (f - 2.) + 1.);
    vec2 a = hash2(mod(i, n)) * 2. - 1., b = hash2(mod(i + vec2(1., 0.), n)) * 2. - 1., c = hash2(mod(i + vec2(0., 1.), n)) * 2. - 1., d = hash2(mod(i + 1., n)) * 2. - 1.;
    float va = dot(a, f), vb = dot(b, f - vec2(1., 0.)), vc = dot(c, f - vec2(0., 1.)), vd = dot(d, f - 1.);
    return vec3(va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * (va - vb - vc + vd),
      a + u.x * (b - a) + u.y * (c - a) + u.x * u.y * (a - b - c + d) + du * (u.yx * (va - vb - vc + vd) + vec2(vb, vc) - va));
  }
  // sharp ridges with gullies between them, as water and ice cut them
  float ridges(vec2 p, vec2 n) {
    float sum = 0., high = 1., fine = 1.; vec2 lean = vec2(0.);
    for (int i = 0; i < 9; i++) {
      vec3 h = hills((p + .16 * lean) * fine + vec2(5., 2.) * float(i), n * fine);
      sum += high * (1. - abs(h.x) * 2.); lean += high * h.yz * -h.x;
      high *= .5 * clamp(sum, 0., 1.); fine *= 2.;
    }
    return sum * .5;
  }
`;

// paints a piece of land seen from above. r: height, g and b: how it tips, a: how much sun gets there past the ridges
export async function chart(kit, { size, metres, sun, shape, uniforms = {}, high = 1, tile = false }) {
  const [w, h] = size,
    look = {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      wrapS: THREE.RepeatWrapping,
      wrapT: tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping,
    };
  const first = new THREE.WebGLRenderTarget(w, h, look),
    out = new THREE.WebGLRenderTarget(w, h, {
      ...look,
      minFilter: THREE.LinearMipmapLinearFilter,
      anisotropy: 8,
    });
  const u = {
    uMetres: { value: new THREE.Vector2(...metres) },
    uSun: { value: sun },
    uChart: { value: first.texture },
    uHigh: { value: high },
    ...uniforms,
  };
  const start = `precision highp float; varying vec2 vUv; uniform vec2 uMetres; uniform vec3 uSun; uniform sampler2D uChart; uniform float uHigh; ${NOISE} ${RIDGES}`;
  const heights = new THREE.ShaderMaterial({
    vertexShader: FULL,
    depthTest: false,
    uniforms: u,
    fragmentShader: `${start} ${shape}
    void main() { vec2 p = vUv * uMetres; float e = .5 * uMetres.x / ${w}.; float h = height(p); gl_FragColor = vec4(h, (height(p + vec2(e, 0.)) - h) / e, (height(p + vec2(0., e)) - h) / e, 1.); }`,
  });
  const light = new THREE.ShaderMaterial({
    vertexShader: FULL,
    depthTest: false,
    uniforms: u,
    fragmentShader: `${start}
    void main() { vec4 c = texture2D(uChart, vUv); float free = 1., walk = 0., dot_ = uMetres.x / ${w}.; vec3 d = uSun / length(uSun.xz);
      for (int i = 0; i < 48; i++) { walk += dot_ * (1.5 + float(i) * .5); float over = c.r + d.y * walk - texture2D(uChart, vUv + d.xz * walk / uMetres).r; free = min(free, .5 + over / (walk * .05 + 2. * dot_)); }
      gl_FragColor = vec4(c.rgb, clamp(free, 0., 1.)); }`,
  });
  const strips = 32;
  for (const [material, target] of [
    [heights, first],
    [light, out],
  ]) {
    target.scissorTest = true;
    for (let i = 0; i < strips; i++) {
      target.scissor.set(Math.floor((i * w) / strips), 0, Math.ceil(w / strips), h);
      target.texture.generateMipmaps = target === out && i === strips - 1;
      paint(kit.renderer, material, target);
      await kit.rest();
    }
    target.scissorTest = false;
  }
  first.dispose();
  return out.texture;
}

// snow after a windy night: long low waves with a sharp edge, and small lumps. 12 x 12 m
export const DRIFTS = /* glsl */ `
  float height(vec2 p) {
    vec2 u = p / uMetres; vec3 bend = hills(u * 3., vec2(3.)); vec2 q = vec2(u.x * 4. + u.y * 0. + bend.x * .9, u.y * 11. + bend.y * .5);
    float wave = 1. - abs(hills(q, vec2(4., 11.)).x) * 2.2, soft = hills(u * 5. + 7., vec2(5.)).x, lumps = hills(u * 40., vec2(40.)).x * .6 + hills(u * 90., vec2(90.)).x * .4;
    return .16 * wave * wave * smoothstep(-.25, .3, soft) + .16 * soft + .014 * lumps;
  }`;

// one horn after the other: the far peaks. Seen from the road, x runs from left to right and y away from us
const FAR = /* glsl */ `
  float horn(vec2 p, float x, float z, float wide, float high) { return high * pow(max(1. - length(p - vec2(x, z)) / wide, 0.), 1.45); }
  float height(vec2 p) {
    float r = ridges(p / 520. + 3., vec2(1e4)), v = p.y / uMetres.y, peak = .12;
    peak = max(peak, horn(p, 4720., 1050., 950., 1.05)); peak = max(peak, horn(p, 5050., 1250., 700., .80)); peak = max(peak, horn(p, 3350., 1150., 800., .80));
    peak = max(peak, horn(p, 3700., 1500., 1000., .72)); peak = max(peak, horn(p, 5900., 1300., 900., .86)); peak = max(peak, horn(p, 6500., 1100., 800., .74));
    peak = max(peak, horn(p, 2500., 1200., 900., .90)); peak = max(peak, horn(p, 1700., 1000., 800., .8)); peak = max(peak, horn(p, 4250., 1700., 900., .62)); peak = max(peak, horn(p, 5500., 1800., 900., .66));
    return uHigh * (peak * (.55 + .75 * r) + .10 * r) * smoothstep(0., .18, v) * smoothstep(1., .9, v);
  }`;
const SIDE = /* glsl */ `
  uniform float uSeed, uCount;
  float height(vec2 p) {
    vec2 q = vec2(p.x / uMetres.x * uCount, p.y / uMetres.x * uCount) + vec2(0., uSeed); float v = p.y / uMetres.y, r = ridges(q, vec2(uCount, 1e4)), big = hills(q * vec2(1., .7) + 9., vec2(uCount, 1e4)).x + .5;
    return uHigh * smoothstep(0., .5, v) * smoothstep(1., .85, v) * pow(clamp(r * (.75 + .6 * big), 0., 1.5), 1.35);
  }`;

// the colour of a mountain: steep places are rock. at: metres along it and into it, high: metres up
export const COAT = /* glsl */ `
  vec3 coat(vec4 land, vec2 at, float high, sampler2D rock) {
    vec2 side = vec2(at.x, high * 1.3 + at.y * .4); vec3 stone = texture2D(rock, side / 90.).rgb, close = texture2D(rock, side / 23.).rgb;
    float steep = length(land.gb) + (stone.g - .45) * .9 + (close.g - .45) * .7, bare = smoothstep(1.15, 1.5, steep);
    return mix(vec3(.90, .92, .95), stone * close * vec3(.78, .84, .98) * 1.15, bare);
  }`;

/*
  The three pieces of mountains. metres: how long and how deep; size: points of its chart; high: the tops;
  steps: how finely the sheet is cut. The light in the charts comes from where the sun stands as seen on the sheet
*/
const LOOP = LONG * 2,
  one = value => ({ value });
export const PIECES = {
  far: {
    size: [2048, 768],
    metres: [8000, 2400],
    high: 430,
    sun: new THREE.Vector3(SUN[2], SUN[1] * 0.8, SUN[0]),
    shape: FAR,
    steps: [320, 60],
    photos: 4,
  },
  left: {
    size: [2048, 896],
    metres: [LOOP, 840],
    high: 300,
    sun: new THREE.Vector3(SUN[0], SUN[1], -SUN[2]),
    shape: SIDE,
    uniforms: { uSeed: one(3), uCount: one(4) },
    steps: [96, 40],
    photos: 2,
  },
  right: {
    size: [2048, 896],
    metres: [LOOP, 840],
    high: 230,
    sun: new THREE.Vector3(...SUN),
    shape: SIDE,
    uniforms: { uSeed: one(17), uCount: one(4) },
    steps: [96, 40],
    photos: 2,
  },
};
const photoOf = (name, i) => `snow_peaks_${name}_${'abcd'[i]}.webp`;

// laptops: a flat sheet, bent into shape by its chart
async function chartedSheet(kit, name) {
  const piece = PIECES[name],
    [wide, deep] = piece.metres,
    map = await chart(kit, piece),
    g = new THREE.PlaneGeometry(wide, deep, ...piece.steps)
      .rotateX(-Math.PI / 2)
      .translate(wide / 2, 0, deep / 2),
    uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
  patch(
    m,
    { uChart: { value: map }, uRock: { value: photo('rock_grey_color.webp') } },
    [
      [
        '#include <common>',
        'uniform sampler2D uChart; varying vec2 vMap; varying mat3 vTurn; varying float vHigh;',
      ],
      [
        '#include <begin_vertex>',
        'vMap = uv; vTurn = normalMatrix; transformed.y = vHigh = textureLod(uChart, uv, 1.5).r;',
      ],
    ],
    [
      [
        '#include <common>',
        `uniform sampler2D uChart, uRock; varying vec2 vMap; varying mat3 vTurn; varying float vHigh; vec4 land; ${COAT}`,
      ],
      [
        '#include <color_fragment>',
        `land = texture2D(uChart, vMap); diffuseColor.rgb = coat(land, vMap * vec2(${wide.toFixed(1)}, ${deep.toFixed(1)}), vHigh, uRock);`,
      ],
      ['#include <normal_fragment_maps>', 'normal = normalize(vTurn * vec3(-land.g, 1., -land.b));'],
      [
        '#include <lights_fragment_begin>',
        'reflectedLight.directDiffuse *= land.a; reflectedLight.directSpecular *= land.a;',
      ],
    ],
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return new THREE.Group().add(mesh);
}

// phones: the same sheet, bent beforehand, in two or four parts with one photograph each. The light is in the
// photographs, so every point is told that it looks straight into the sun. mirror: this sheet is shown as its mirror image
function photographedSheet(name, mirror) {
  const { metres, high, photos } = PIECES[name],
    { across, back, heights } = HIGH[name],
    all = Uint8Array.from(atob(heights), c => c.charCodeAt(0)),
    n = across / photos,
    group = new THREE.Group(),
    sun = new THREE.Vector3(...mirror(SUN)).normalize();
  for (let part = 0; part < photos; part++) {
    const pos = [],
      uv = [],
      nor = [],
      index = [];
    for (let j = 0; j <= back; j++)
      for (let i = 0; i <= n; i++) {
        pos.push(
          ((part * n + i) / across) * metres[0],
          (all[j * (across + 1) + part * n + i] / 255) * high * 1.4,
          (j / back) * metres[1],
        );
        uv.push(0.002 + (0.996 * i) / n, 1 - (0.002 + (0.996 * j) / back));
        nor.push(sun.x, sun.y, sun.z);
        if (i < n && j < back) {
          const a = j * (n + 1) + i,
            b = a + n + 1;
          index.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(index);
    group.add(
      new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: photo(photoOf(name, part)), roughness: 1 })),
    );
  }
  return group;
}

// snow that the storm up there tears off the highest tops. It is drawn as flat pictures that face the road
function plumes() {
  const g = new THREE.PlaneGeometry(1, 1, 8, 1).translate(0.5, 0, 0),
    list = [
      [4720, 455, 760, 230],
      [5900, 370, 420, 130],
      [2500, 385, 460, 130],
    ].map(([z, y, long, high]) =>
      g
        .clone()
        .rotateY(-Math.PI / 2)
        .scale(1, high, -long)
        .translate(1000, y, z),
    ); // z, height, length, width
  return new THREE.Mesh(
    THREE.mergeGeometries(list),
    soft({
      names: NOISE,
      side: THREE.DoubleSide,
      look: /* glsl */ `
        float far = vUv.x, wide = .10 + .85 * pow(far, .7), high = (vUv.y - .34 - .22 * far) / wide;
        float rag = fbm(vec2(far * 5. - uTime * .10, high * 2.2 + far)) + .35 * fbm(vec2(far * 17. - uTime * .22, high * 7.));
        float a = smoothstep(.42, .9, rag + .35 - abs(high) * 1.5) * smoothstep(0., .05, far) * pow(1. - far, 1.3);
        return vec4(sunlight() * .30 + skylight(vec3(-.7, .7, 0.)) * .9, a * .85);`,
    }),
  );
}

export async function peaks(kit) {
  const sheet = async (name, mirror) => {
    const made = kit.phone ? photographedSheet(name, mirror) : await chartedSheet(kit, name);
    await kit.rest();
    return made;
  };
  // The range on the left is the mirror image of its sheet: that one reaches away to the right, as all sheets do
  const left = await sheet('left', ([x, y, z]) => [x, y, -z]);
  left.scale.z = -1;
  left.position.set(0, -4, -190);
  kit.loop(new THREE.Group().add(left), LOOP);
  const right = await sheet('right', sun => sun);
  right.position.set(0, -62, 420);
  kit.loop(new THREE.Group().add(right), LOOP);

  // The far peaks lie across our way. We never get any nearer to them
  const far = await sheet('far', ([x, y, z]) => [z, y, x]);
  far.scale.x = -1;
  far.rotation.y = Math.PI / 2;
  const holder = new THREE.Group();
  holder.add(kit.phone ? melted(new THREE.Group().add(far), kit.stack, false) : far, plumes());
  kit.group.add(holder);
  kit.each(x => holder.position.set(x + 2500, -30, -4000));
}
