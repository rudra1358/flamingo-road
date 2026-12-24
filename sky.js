/*
  sky.js: the sky, and the light that comes from it.

  Air scatters the light of the sun, and that is what makes a sky blue at noon and orange in the evening. The
  shader below adds that up along every line of sight, and walks through the clouds as well. This is far too slow
  to do for every picture, so it is done once for every place, painted onto a wide picture that goes all around us.

  The sky of the next place is painted while you still ride through this one, one narrow strip at a time.
*/
import * as THREE from './three.module.min.js';
import { AIR } from './air.js';
import { skylight } from './phone.js';

export const NOISE = /* glsl */ `
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  float hash3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
  float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0, 1);
    return mix(mix(mix(hash3(i), hash3(i + e.yxx), f.x), mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y), mix(mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x), mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y), f.z); }
  float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
  // the same noise, repeating every n, for pictures that must tile
  float tnoise(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(mod(i, n)), hash(mod(i + vec2(1, 0), n)), f.x), mix(hash(mod(i + vec2(0, 1), n)), hash(mod(i + 1., n)), f.x), f.y); }
  float tfbm(vec2 p, float n) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * tnoise(p, n); p *= 2.; n *= 2.; a *= .5; } return s; }
`;

// run a shader over a whole picture
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
  flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
quad.frustumCulled = false;
export const FULL = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export function paint(renderer, material, target) {
  quad.material = material;
  renderer.setRenderTarget(target);
  renderer.render(quad, flat);
  renderer.setRenderTarget(null);
}

const SKY = /* glsl */ `
  precision highp float; varying vec2 vUv; uniform vec3 uSun, uTown; uniform float uDusty, uCover, uGrey, uWisps, uNight; ${NOISE}
  const float RE = 6360e3, RA = 6420e3;                                      // radius of the earth, and of the top of the air
  const vec3 BR = vec3(5.8e-6, 13.5e-6, 33.1e-6), BO = vec3(.65e-6, 1.88e-6, .085e-6);     // air scatters blue the most; ozone swallows some green
  float ozone(float h) { return max(0., 1. - abs(h - 25000.) / 15000.); }
  float exits(vec3 o, vec3 d, float r) { float l = length(o), b = dot(o, d), c = (l - r) * (l + r); return -b + sqrt(max(b * b - c, 0.)); }
  // walk along the line of sight, with small steps nearby and long ones far off, adding up the light scattered into it
  vec3 air(vec3 d, vec3 light, out vec3 through) {
    float BM = 12e-6 * uDusty; vec3 o = vec3(0., RE + 20., 0.);
    float len = exits(o, d, RA), mu = dot(d, light), dr = 0., dm = 0., dz = 0., before = 0.; vec3 r = vec3(0.), m = vec3(0.), again = vec3(0.);
    for (int i = 0; i < 40; i++) {
      float u = float(i + 1) / 40., to = len * u * u * u, step_ = to - before; vec3 p = o + d * (before + step_ * .5); before = to;
      float h = max(length(p) - RE, 0.), hr = exp(-h / 8000.) * step_, hm = exp(-h / 1200.) * step_;
      float l = exits(p, light, RA), lr = 0., lm = 0., lz = 0., q = 0.;
      for (int j = 0; j < 12; j++) { float v = float(j + 1) / 12., e = l * v * v, w = e - q; float g = max(length(p + light * (q + w * .5)) - RE, 0.); q = e; lr += exp(-g / 8000.) * w; lm += exp(-g / 1200.) * w; lz += ozone(g) * w; }
      vec3 see = exp(-(BR * (dr + hr * .5) + BM * 1.1 * (dm + hm * .5) + BO * dz)), t = see * exp(-(BR * lr + BM * 1.1 * lm + BO * lz));
      r += t * hr; m += t * hm; again += see * (hr * BR + hm * BM); dr += hr; dm += hm; dz += ozone(h) * step_;
    }
    through = exp(-(BR * dr + BM * 1.1 * dm + BO * dz)); float g = .78;
    return 21. * (r * BR * .0597 * (1. + mu * mu) + m * BM * .1194 * (1. - g * g) * (1. + mu * mu) / ((2. + g * g) * pow(1. + g * g - 2. * g * mu, 1.5)) + again * (.012 + .085 * light.y));
  }
  // how thick the cloud is at a point
  float cloud(vec3 p) {
    vec3 q = p * .00042; float base = noise3(q * vec3(.55, 1., .8)) * .55 + noise3(q * 2.1 + 5.) * .27 + noise3(q * 4.7) * .13 + noise3(q * 10.) * .07 + noise3(q * 23.) * .035;
    float h = (p.y - 2300.) / 1500., edge = mix(.72, .20, uCover);
    return smoothstep(edge, edge + .19, base * (1.06 - .35 * h * (1. - uCover))) * smoothstep(0., .12, h) * smoothstep(1., .45, h);
  }
  void main() {
    float az = vUv.x * 6.2831853, el = vUv.y * vUv.y * 1.5707963; vec3 d = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el)), tr, c, sun, above;
    float mu = dot(d, uSun);
    if (uNight > .5) {                                        // at night: deep blue, and the glow of the town on the horizon
      c = mix(vec3(.030, .045, .085), vec3(.006, .012, .032), smoothstep(0., .7, d.y)) + uTown * exp(-max(d.y, 0.) * 7.) * (.7 + .6 * fbm(vec2(az * 1.5, 2.)));
      c += vec3(.35, .42, .55) * (.05 * pow(max(mu, 0.), 24.) + .30 * pow(max(mu, 0.), 400.));
      sun = vec3(.30, .36, .50); above = vec3(.018, .024, .045) + uTown * .35;
    } else {
      vec3 t2; c = air(normalize(d + vec3(0., .004, 0.)), uSun, tr); air(uSun, uSun, t2); sun = t2 * 17.;
      above = air(vec3(0., 1., 0.), uSun, tr) * 2.6 + vec3(.08);
    }
    if (d.y > .025) {                                         // the clouds, walked through step by step
      float a = 2300. / d.y, b = 3800. / d.y, st = (b - a) / 26., T = 1.; vec3 L = vec3(0.);
      float phase = .12 + .5 * pow(max(mu, 0.), 6.) + .9 * pow(max(mu, 0.), 40.);
      for (int i = 0; i < 26; i++) {
        vec3 p = d * (a + (float(i) + hash(vUv * 811.)) * st); float k = cloud(p); if (k < .01) continue;
        float s = 0.; for (int j = 1; j < 5; j++) s += cloud(p + uSun * float(j) * 130.);
        float e = 1. - exp(-k * min(st, 260.) * .010);
        vec3 l = sun * (exp(-s * .95) * .8 + .12) * (phase + .16) * (1. - .75 * uGrey) + above * (.5 + .5 * (p.y - 2300.) / 1500.) * (1. - .35 * uGrey);
        L += T * e * l; T *= 1. - e;
      }
      c = mix(c, c * T + L, exp(-a / 26000.));
      float wisps = smoothstep(.5, .85, fbm(d.xz / d.y * vec2(1.1, 3.2) + 3.)) * uWisps * smoothstep(.03, .25, d.y); c += sun * wisps * (.10 + .35 * pow(max(mu, 0.), 8.));
    }
    // under a closed grey sky even the horizon is grey
    float l = dot(c, vec3(.25, .6, .15)); c = mix(c, vec3(l) * vec3(.93, .98, 1.05), uGrey * .85);
    gl_FragColor = vec4(c, 1.);
  }`;

// what a sky can be. A place names only what is different
const PLAIN = {
  sun: [0.34, 0.5, -0.74],
  dusty: 1,
  cover: 0.32,
  grey: 0,
  wisps: 0.22,
  night: 0,
  town: [0, 0, 0],
  ground: [0.8, 0.76, 0.7],
  road: [0.115, 0.11, 0.105],
  stars: 0,
  expose: 0.4,
  power: 1,
  fill: 1,
};
const STRIPS = 24;

export class Sky {
  constructor(renderer, scene) {
    this.r = renderer;
    this.scene = scene;
    this.size = [2048, 640];
    this.pages = new Map();
    const u = (this.bake = {});
    for (const k of ['uDusty', 'uCover', 'uGrey', 'uWisps', 'uNight']) u[k] = { value: 0 };
    u.uSun = { value: new THREE.Vector3() };
    u.uTown = { value: new THREE.Color() };
    this.brush = new THREE.ShaderMaterial({
      vertexShader: FULL,
      fragmentShader: SKY,
      uniforms: u,
      depthTest: false,
    });
    this.see = {
      uSky: { value: null },
      uSun: { value: new THREE.Vector3() },
      uGround: { value: new THREE.Color() },
      uRoad: { value: new THREE.Color() },
      uStars: { value: 0 },
      uMoon: { value: 0 },
      uTime: AIR.uTime,
    };
    this.dome = this.half(1);
    this.dome.renderOrder = 10;
    scene.add(this.dome);
    this.lit = new THREE.Scene();
    this.lit.add(this.half(0)); // the same sky with ground below it: what things are lit by
  }
  half(disc) {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { ...this.see, uDisc: { value: disc } },
      vertexShader:
        'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */ `varying vec3 vD; uniform sampler2D uSky; uniform vec3 uSun, uGround, uRoad; uniform float uDisc, uStars, uMoon, uTime; ${NOISE}
        void main() {
          vec3 d = normalize(vD); float a = atan(d.z, d.x) / 6.2831853, v = sqrt(asin(clamp(d.y, 0., 1.)) / 1.5707963);
          vec3 c = textureGrad(uSky, vec2(fract(a), clamp(v, .012, .998)), vec2(0.), vec2(0.)).rgb;
          // what lights things from below: the dark road, and the land beside it. This is also what chrome mirrors
          if (uDisc < .5 && d.y < 0.) { float across = abs(d.z) / max(-d.y, .01) * .8; c = mix(c, mix(uGround, uRoad, smoothstep(4.8, 3.9, across)) * (.9 + 2. * max(uSun.y, 0.)), smoothstep(0., .06, -d.y)); }
          float m = dot(d, uSun);
          if (uMoon > .5) { vec3 e = normalize(cross(uSun, vec3(0., 1., 0.))), q = d - uSun; float r = length(q) / .012; vec2 at = vec2(dot(q, e), q.y) / .012;
            c += uDisc * step(m, 2.) * smoothstep(1., .93, r) * step(0., m) * vec3(1.9, 1.85, 1.7) * (.72 + .5 * fbm(at * 1.6 + 7.)); }
          else c += uDisc * vec3(1., .82, .58) * (smoothstep(.99992, .99997, m) * 260. + pow(max(m, 0.), 900.) * 5. + pow(max(m, 0.), 60.) * .35) * step(uStars, .5) * uGround.r / max(uGround.r, .001);
          if (uStars * uDisc > 0. && d.y > 0.) { vec3 g = d * 190., i = floor(g); float h = hash3(i); vec3 f = fract(g) - .5 - (vec3(hash3(i + 7.), hash3(i + 13.), hash3(i + 29.)) - .5) * .6;
            c += uStars * step(.985, h) * smoothstep(.20, .0, length(f)) * (.4 + .6 * sin(uTime * (1. + 3. * h) + h * 900.) * .5 + .3) * smoothstep(.02, .3, d.y) * vec3(.8, .9, 1.1); }
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    const o = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m);
    o.frustumCulled = false;
    return o;
  }

  // start the sky of a place. Nothing is painted yet: that happens in work()
  start(id, look) {
    if (this.pages.has(id)) return this.pages.get(id);
    const [w, h] = this.size,
      page = { id, look: { ...PLAIN, ...look }, strip: 0, ready: false };
    page.sun = new THREE.Vector3(...page.look.sun).normalize();
    page.target = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      depthBuffer: false,
      wrapS: THREE.RepeatWrapping,
    });
    this.pages.set(id, page);
    return page;
  }
  // paint one strip of a sky that is not finished. True when there was something to do
  work() {
    const page = [...this.pages.values()].find(p => p.strip < STRIPS);
    if (!page) return false;
    const u = this.bake,
      k = page.look,
      [w, h] = this.size,
      wide = Math.ceil(w / STRIPS),
      x = page.strip * wide;
    u.uSun.value.copy(page.sun);
    u.uTown.value.setRGB(...k.town);
    u.uDusty.value = k.dusty;
    u.uCover.value = k.cover;
    u.uGrey.value = k.grey;
    u.uWisps.value = k.wisps;
    u.uNight.value = k.night;
    page.target.scissorTest = true;
    page.target.scissor.set(x, 0, Math.min(wide, w - x), h);
    paint(this.r, this.brush, page.target);
    page.target.scissorTest = false;
    if (++page.strip === STRIPS) this.measure(page);
    return true;
  }
  // the colour of the air at the horizon, away from the sun and towards it: that is what far things fade into
  measure(page) {
    const [w, h] = this.size,
      row = new Uint16Array(w * 4),
      at = Math.atan2(page.sun.z, page.sun.x),
      sum = [
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ];
    this.r.readRenderTargetPixels(page.target, 0, Math.round(h * 0.11), w, 1, row);
    for (let i = 0; i < w; i++) {
      const near = Math.cos((i / w) * Math.PI * 2 - at),
        k = near > 0.96 ? 1 : near < 0.3 ? 0 : -1;
      if (k < 0) continue;
      for (let j = 0; j < 3; j++) sum[k][j] += THREE.DataUtils.fromHalfFloat(row[i * 4 + j]);
      sum[k][3]++;
    }
    page.air = sum.map(q => q.slice(0, 3).map(v => v / q[3]));
    page.ready = true;
  }
  finish(id) {
    while (!this.pages.get(id).ready) this.work();
  }

  // how things are lit under this sky, from all sides
  light(id) {
    this.finish(id);
    const page = this.pages.get(id),
      k = page.look,
      u = this.see;
    if (page.env) return;
    const before = [
      u.uSky.value,
      u.uSun.value.clone(),
      u.uGround.value.clone(),
      u.uStars.value,
      u.uMoon.value,
    ];
    u.uSky.value = page.target.texture;
    u.uSun.value.copy(page.sun);
    u.uGround.value.setRGB(...k.ground);
    u.uRoad.value.setRGB(...k.road);
    u.uStars.value = k.stars;
    u.uMoon.value = k.night;
    const pm = new THREE.PMREMGenerator(this.r);
    page.env = pm.fromScene(this.lit, 0, 0.1, 100);
    pm.dispose();
    u.uSky.value = before[0];
    u.uSun.value.copy(before[1]);
    u.uGround.value.copy(before[2]);
    u.uStars.value = before[3];
    u.uMoon.value = before[4];
  }

  // from now on we are under this sky
  show(id) {
    this.finish(id);
    const page = this.pages.get(id),
      k = page.look,
      u = this.see;
    u.uSky.value = page.target.texture;
    u.uSun.value.copy(page.sun);
    u.uGround.value.setRGB(...k.ground);
    u.uStars.value = k.stars;
    u.uMoon.value = k.night;
    AIR.uSunW.value.copy(page.sun);
    AIR.uHaze.value.setRGB(...(k.haze || page.air[0]));
    AIR.uGlow.value.setRGB(...(k.glow || page.air[1]));
    this.light(id);
    skylight(id, k);
    this.scene.environment = page.env.texture;
    this.scene.environmentIntensity = k.fill;
    return page;
  }
}

// the colour of sunlight after its way through the air: white at noon, orange in the evening
export function sunlight(height, dusty = 1) {
  const s = Math.max(height, 0.01),
    air = 1 / (s + 0.15 * Math.pow(93.9 - Math.acos(s) * 57.3, -1.253));
  return [
    [5.8e-6, 0.65e-6],
    [13.5e-6, 1.88e-6],
    [33.1e-6, 0.085e-6],
  ].map(([b, z]) => Math.exp(-(b * 8000 + 13.2e-6 * dusty * 1200 + z * 15000) * air));
}
