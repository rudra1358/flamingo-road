/*
  road.js: the ground. The road and the land beside it are one sheet of triangles that stays put under the camera;
  what changes is uOrigin, how far into this place the sheet now stands. From that the shader works out what every
  point is: tarmac, paint, sand, water ...

  The tarmac is the same everywhere (written here). What the land looks like is written in the file of each place:

    land.height   how high the land is at (x, z). Written twice, once for the shader and once for everything that stands on it
    land.paint    what the land looks like there: fills in a Ground (see below)
    land.road     changes the finished road, if it has to: snow in the tracks, or wet all over
*/
import * as THREE from './three.module.min.js';
import { NOISE, FULL, paint } from './sky.js';
import { breathe } from './air.js';
import { photo } from './kit.js';
import { MIRRORED } from './ridge.js';
import { lerp, smooth } from './sums.js';

// what the shader has to know about a point of the ground
const GROUND = /* glsl */ `
  struct Ground {
    vec3 colour;
    vec2 slope;       // relief: how the surface tips along x and z
    float rough;      // 0 a mirror, 1 chalk
    float wet;        // 0 dry, 1 standing water: mirrors what stands on it
    float open;       // how much sky this point sees; less in cracks and hollows
  };
  uniform sampler2D uNoise;
  // four cloudy patterns at once, each from 0 to 1, made of blots up to this many metres
  vec4 blots(vec2 p, float size) { return texture2D(uNoise, p / (size * 8.)); }
  // a photograph laid over the land without its repeats showing: two copies, one of them turned, mixed by blots
  const mat2 TURN = mat2(.788, .616, -.616, .788);
  float mixer(vec2 p, float size) { return smoothstep(.40, .60, blots(p, size * .9).g); }
  vec4 spread(sampler2D t, vec2 p, float size) { return mix(texture2D(t, p / size), texture2D(t, TURN * p / (size * 1.31) + .37), mixer(p, size)); }
  // the same for a photograph of relief. Gives a slope
  vec2 relief(sampler2D t, vec2 p, float size) {
    vec2 a = texture2D(t, p / size).xy * 2. - 1., b = (texture2D(t, TURN * p / (size * 1.31) + .37).xy * 2. - 1.) * TURN;
    return -mix(a, b, mixer(p, size));
  }
`;
const TARMAC = /* glsl */ `
  uniform sampler2D uTar, uTarRelief, uOld; uniform vec4 uBlown; uniform vec3 uLines, uEdges; uniform float uRain, uTime;
  // rings of rain drops in standing water
  vec2 drops(vec2 p) { vec2 s = vec2(0.); for (int k = 0; k < 2; k++) { vec2 q = p * (2.6 + float(k)) + float(k) * 7.3, c = floor(q); float t = uTime * 1.3 + hash(c + float(k) * 31.); vec2 f = fract(q) - .5 - (hash2(c + floor(t)) - .5) * .5; float r = length(f), w = fract(t) * .5; s += f / max(r, .01) * sin((r - w) * 60.) * smoothstep(.07, 0., abs(r - w)) * (1. - fract(t)); } return s; }
  Ground tarmac(vec2 p, float away) {
    Ground g; float az = abs(p.y); vec4 big = blots(p, 5.), low = blots(p + 31., 1.7);
    float near = smoothstep(60., 6., away), lane = abs(abs(mod(p.y + 1.25, 2.5) - 1.25) - .72), run = exp(-lane * lane * 14.);     // run: where the wheels of the trucks go
    float aged = smoothstep(.50, .66, big.b); vec3 c = mix(spread(uTar, p, 2.4).rgb * .62, texture2D(uOld, p / 4.3).rgb * 1.05, aged * .85); float stone = dot(c, vec3(.333)) * 1.3;
    c = mix(vec3(stone * .77), c, .6) * vec3(1.03, 1., .95) * (.62 + .55 * big.r) * (1. - .14 * run);
    // mended places: darker and smoother
    vec2 cell = vec2(floor(p.x / 11.), floor((p.y + 3.75) / 2.5)), at = vec2(fract(p.x / 11.) * 11., mod(p.y + 3.75, 2.5)); float long_ = 1.4 + 5. * hash(cell + 8.);
    float mended = step(.82, hash(cell + 3.)) * smoothstep(0., .03, at.x - 1.) * smoothstep(0., .03, 1. + long_ - at.x) * smoothstep(0., .03, at.y - .25) * smoothstep(0., .03, 2.1 - at.y); c *= 1. - .42 * mended;
    // cracks, filled with tar
    float vein = abs(blots(p * vec2(1., 1.3), 1.1).b - .5), crack = smoothstep(.016, .004, vein) * smoothstep(.54, .68, big.g) * (1. - mended) * smoothstep(40., 10., away); c *= 1. - .6 * crack;
    // lines, worn away by the wheels
    float aa = max(.012, fwidth(p.y)), worn = smoothstep(.22, .55, low.a * .5 + stone * 1.1 + low.r * .35);
    float dash = (1. - smoothstep(.055, .055 + aa, abs(az - 1.25))) * step(fract(p.x / 9.), .40), edge = 1. - smoothstep(.065, .065 + aa, abs(az - 3.80)), line = max(dash, edge) * worn * (1. - mended) * (1. - crack);
    c = mix(c, mix(uLines, uEdges, step(3., az)), line * .85);
    // what the wind has blown onto it from the land
    float blown = smoothstep(.62, 1., smoothstep(1.6, 4.5, az) * .78 + blots(p * vec2(.35, 1.), 1.).r * .62 - stone * .2) * uBlown.a * airOpen(vAir).y; c = mix(c, uBlown.rgb, blown * .85);
    g.colour = c; g.rough = mix(mix(.86 - .14 * run, .94, blown), .62, line * .4); g.open = 1.;
    g.slope = relief(uTarRelief, p, 3.1) * .75 * near * (1. - blown * .7);
    // rain: the tarmac turns dark, and the ruts and hollows fill with water
    float hollow = smoothstep(.66 - .20 * uRain, .72 - .12 * uRain, blots(p * vec2(.30, 1.), 2.6).r + run * .06 * uRain) * (1. - blown), damp = uRain * (1. - blown * .6);
    g.wet = max(hollow * step(.01, uRain + uBlown.a), damp * .45); g.colour *= 1. - .45 * max(damp, hollow * .8); float water = smoothstep(.40, .60, hollow); g.slope *= 1. - .95 * water; g.rough = mix(mix(g.rough, .32, damp), .04, water);       // a narrow shore: a wide half-wet one would glare in the sun
    if (uRain > .6 && away < 26.) g.slope += drops(p) * .10 * smoothstep(26., 8., away) * hollow;
    return g;
  }
`;

export const NOTHING = {
  rain: 0,
  blown: [1, 1, 1, 0],
  lines: [0.66, 0.64, 0.59],
  edges: [0.7, 0.45, 0.07],
  shoulder: [4.9, 8.6],
  ragged: 0.34,
};

// a picture full of blots that tiles, to be looked up instead of worked out again and again
export function blotsPicture(renderer) {
  const picture = new THREE.WebGLRenderTarget(512, 512, {
    depthBuffer: false,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    anisotropy: 4,
  });
  paint(
    renderer,
    new THREE.ShaderMaterial({
      vertexShader: FULL,
      depthTest: false,
      fragmentShader: `precision highp float; varying vec2 vUv; ${NOISE}
    float even(float v) { return clamp((v - .5) * 1.7 + .5, 0., 1.); }
    void main() { gl_FragColor = vec4(even(tfbm(vUv * 8., 8.)), even(tfbm(vUv * 8. + 3.7, 8.)), even(tfbm(vUv * 8. + 9.1, 8.)), even(tfbm(vUv * 64. + 1.3, 64.))); }`,
    }),
    picture,
  );
  return picture;
}
// how high the ground of a place is: place.heightAt(x, z) for us, and the same as text for the shader.
// A road is a little higher in the middle, so that rain runs off
export function heights(place, land) {
  const [from, to] = land.shoulder;
  place.heightAt = (x, z) => {
    const a = Math.abs(z);
    return lerp(-a * 0.012, a > from ? land.height(x, z) : 0, smooth(from, to, a));
  };
  return /* glsl */ `float landHeight(float x, float z) { ${land.heightGLSL} }
    float heightAt(float x, float z) { float a = abs(z); return mix(-a * .012, landHeight(x, z), smoothstep(${from.toFixed(2)}, ${to.toFixed(2)}, a)); }`;
}

export class Road {
  constructor(renderer) {
    // small triangles near the rider, ever larger ones far away: 110,000 of them
    const [step, ahead, side, near, far] = [0.4, 1.08, 0.25, 1.018, 1.14];
    const xs = [],
      zs = [0];
    for (let x = -14; x <= 48; x += step) xs.push(x);
    for (let s = step, x = xs[xs.length - 1]; x < 2800; s *= ahead) xs.push((x += s));
    for (let s = step, x = -14; x > -300; s *= 1.4) xs.unshift((x -= s));
    for (let s = side, z = 0; z < 2800; s *= z < 26 ? near : far) {
      z += s;
      zs.push(z);
      zs.unshift(-z);
    }
    const pos = new Float32Array(xs.length * zs.length * 3),
      up = new Float32Array(pos.length),
      idx = [];
    let q = 0;
    for (const z of zs)
      for (const x of xs) {
        up[q + 1] = 1;
        pos[q++] = x;
        pos[q++] = 0;
        pos[q++] = z;
      }
    for (let j = 0; j < zs.length - 1; j++)
      for (let i = 0; i < xs.length - 1; i++) {
        const a = j * xs.length + i,
          b = a + xs.length;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const shape = (this.shape = new THREE.BufferGeometry());
    shape.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    shape.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    shape.setIndex(idx);

    this.noise = blotsPicture(renderer);
    this.mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial());
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  // the material for the ground of one place
  material(place) {
    const land = { ...NOTHING, ...place.land },
      HEIGHT = heights(place, land);
    const u = {
      uNoise: { value: this.noise.texture },
      uTar: { value: photo('asphalt_fine_color.webp') },
      uTarRelief: { value: photo('asphalt_fine_normal.webp', { data: true }) },
      uOld: { value: photo('asphalt_cracked_color.webp') },
      uRain: { value: land.rain },
      uBlown: { value: new THREE.Vector4(...land.blown) },
      uLines: { value: new THREE.Color(...land.lines) },
      uEdges: { value: new THREE.Color(...land.edges) },
      ...land.uniforms,
      ...(land.wet && MIRRORED.uniforms),
    };
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    mat.onBeforeCompile = s => {
      breathe(s);
      Object.assign(s.uniforms, u);
      const vert = (a, b) => {
          s.vertexShader = s.vertexShader.replace(a, b);
        },
        frag = (a, b) => {
          s.fragmentShader = s.fragmentShader.replace(a, b);
        };
      vert('#include <common>', `#include <common>\n${HEIGHT}\nvarying vec3 vAt, vUp;`);
      vert(
        '#include <beginnormal_vertex>',
        /* glsl */ `float X = position.x + uOrigin, e_ = max(.12, .012 * length(position.xz)), y_ = heightAt(X, position.z);
        vec3 objectNormal = normalize(vec3(heightAt(X - e_, position.z) - heightAt(X + e_, position.z), 2. * e_, heightAt(X, position.z - e_) - heightAt(X, position.z + e_))); vUp = objectNormal;`,
      );
      vert(
        '#include <begin_vertex>',
        'vec3 transformed = vec3(position.x, y_, position.z); vAt = vec3(X, y_, position.z);',
      );
      frag(
        '#include <common>',
        `#include <common>\n${NOISE}\nvarying vec3 vAt, vUp; ${GROUND} ${TARMAC} ${land.glsl} ${land.wet ? MIRRORED.glsl : ''}\nGround here;`,
      );
      frag(
        '#include <color_fragment>',
        /* glsl */ `{ vec2 p = vAt.xz; float away = length(vViewPosition), az = abs(p.y);
        float edge = az + (blots(vec2(p.x, 3.), 1.2).r - .5) * ${(land.ragged * 2).toFixed(3)}, paved = smoothstep(4.34, 4.26, edge);
        here.colour = vec3(.4); here.slope = vec2(0.); here.rough = .9; here.wet = 0.; here.open = 1.;
        if (paved < 1.) paintLand(here, p, away, normalize(vUp));
        if (paved > 0.) { Ground t = tarmac(p, away); ${land.road || ''}
          here.colour = mix(here.colour, t.colour, paved); here.slope = mix(here.slope, t.slope, paved); here.rough = mix(here.rough, t.rough, paved); here.wet = mix(here.wet, t.wet, paved); here.open = mix(here.open, t.open, paved); }
        diffuseColor.rgb = here.colour; }`,
      );
      frag('#include <roughnessmap_fragment>', 'float roughnessFactor = here.rough;');
      frag(
        '#include <normal_fragment_maps>',
        'normal = normalize((viewMatrix * vec4(normalize(vUp) + vec3(here.slope.x, 0., here.slope.y), 0.)).xyz);',
      );
      // three.js knows only the sky as something to be mirrored
      const mirrored = /* glsl */ `if (here.wet > .02) {
          vec3 look = normalize(vAir - cameraPosition), n = normalize(normalize(vUp) + vec3(here.slope.x, 0., here.slope.y)), r = reflect(look, n); r.y = abs(r.y);
          vec4 m = mountainAt(vAir, r); reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, m.rgb * (.04 + .96 * pow(1. - max(-dot(look, n), 0.), 5.)), m.a * here.wet);
        }`;
      frag(
        '#include <aomap_fragment>',
        `reflectedLight.indirectDiffuse *= here.open; ${land.wet ? mirrored : ''}`,
      );
      // how much of a mirror this point is goes into the alpha channel. lens.js looks there
      frag('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.a = 1. - .9 * here.wet;');
    };
    mat.customProgramCacheKey = () => 'ground ' + place.id;
    return mat;
  }
}
