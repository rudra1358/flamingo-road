/*
  phoneroad.js: the ground (see road.js), drawn the light way for phones.

  It is the same sheet of triangles with fewer of them, and the same idea: the shader works out what every point
  is. But all stones, cracks and crystals come from photographs with the relief already lit into them, and the
  water mirrors only the sky and the mountain at the end of the road.

  A place says what its land looks like in land.phone:

    photos   { SALT: 'mud_cracked_color.webp', ... }: photographs, by the names under which the shader knows them
    glsl     void paintLand(inout Ground g, vec2 p, float away, vec3 up). It fills in g.colour, g.slope (ripples),
             g.wet and g.open. To look at a photograph: spread(SALT, p, 3.4), where 3.4 m is the size of one tile
*/
import * as THREE from './three.module.min.js';
import { NOISE } from './sky.js';
import { BENT, PIECES } from './air.js';
import { GLSL, LOOK, smallPicture } from './phone.js';
import { MIRRORED } from './ridge.js';
import { NOTHING, blotsPicture, heights } from './road.js';

const GROUND = /* glsl */ `
  struct Ground { vec3 colour; vec2 slope; float wet, open; };
  uniform highp sampler2D uNoise; uniform sampler2DArray uPhotos;
  // four cloudy patterns at once, each from 0 to 1, made of blots up to this many metres
  vec4 blots(highp vec2 p, float size) { return texture(uNoise, p / (size * 8.)); }
  // a photograph laid over the land without its repeats showing: two copies, one of them turned, mixed by blots
  const highp mat2 TURN = mat2(.788, .616, -.616, .788);
  vec4 spread(float photo, highp vec2 p, float size) {
    return mix(texture(uPhotos, vec3(p / size, photo)), texture(uPhotos, vec3(TURN * p / (size * 1.31) + .37, photo)), smoothstep(.40, .60, blots(p, size * .9).g));
  }`;

const TARMAC = /* glsl */ `
  uniform sampler2D uTar; uniform highp vec4 uBlown; uniform highp vec3 uLines, uEdges; uniform highp float uRain;      // uTar: red new tar, green old cracked tar, blue gravel
  Ground tarmac(highp vec2 p, float open) {
    Ground g; float az = abs(p.y); vec4 big = blots(p, 5.), low = blots(p + 31., 1.7); vec3 p1 = texture(uTar, p / 2.).rgb, p2 = texture(uTar, p.yx * .375 + .37).rgb;
    float lane = abs(abs(mod(p.y + 1.25, 2.5) - 1.25) - .72), run = exp(-lane * lane * 14.);                 // run: where the wheels of the trucks go
    // mended places: darker and smoother
    highp vec2 cell = vec2(floor(p.x / 11.), floor((p.y + 3.75) / 2.5)); vec2 at = vec2(fract(p.x / 11.) * 11., mod(p.y + 3.75, 2.5)); float long_ = 1.4 + 5. * hash(cell + 8.);
    float mended = step(.82, hash(cell + 3.)) * smoothstep(0., .03, at.x - 1.) * smoothstep(0., .03, 1. + long_ - at.x) * smoothstep(0., .03, at.y - .25) * smoothstep(0., .03, 2.1 - at.y);
    float aged = smoothstep(.50, .66, big.b) * (1. - mended), crack = aged * smoothstep(.38, .24, p2.g), stone = mix(mix(p1.r, p2.r, smoothstep(.4, .6, big.g)), p2.g, aged);
    vec3 c = stone * stone * vec3(.72, .70, .665) * (.60 + .55 * big.r) * (.80 + .40 * low.g) * (1. - .16 * run); c *= 1. - .42 * mended;
    // lines, worn away by the wheels
    float aa = max(.012, fwidth(p.y)), worn = smoothstep(.22, .55, low.a * .45 + stone * .5 + low.r * .3);
    float dash = (1. - smoothstep(.055, .055 + aa, abs(az - 1.25))) * step(fract(p.x / 9.), .40), edge = 1. - smoothstep(.065, .065 + aa, abs(az - 3.80)), line = max(dash, edge) * worn * (1. - mended) * (1. - crack);
    c = mix(c, mix(uLines, uEdges, step(3., az)), line * .88);
    // what the wind has blown onto it from the land
    float blown = smoothstep(.62, 1., smoothstep(1.6, 4.5, az) * .78 + blots(p * vec2(.35, 1.), 1.).r * .62 - stone * .12) * uBlown.a * open; c = mix(c, uBlown.rgb, blown * .85);
    // rain: the tarmac turns dark, and the ruts and hollows fill with water
    float hollow = smoothstep(.66 - .20 * uRain, .72 - .12 * uRain, blots(p * vec2(.30, 1.), 2.6).r + run * .06 * uRain) * (1. - blown), damp = uRain * (1. - blown * .6);
    g.wet = max(hollow * step(.01, uRain + uBlown.a), damp * .30); g.colour = c * (1. - .45 * max(damp, hollow * .8)); g.slope = (low.rg - .5) * .02; g.open = 1.;
    return g;
  }`;

export class PhoneRoad {
  constructor(renderer) {
    // small triangles near the rider, ever larger ones far away: 21,000 of them
    const xs = [],
      zs = [0];
    for (let x = -14; x <= 48; x += 1.55) xs.push(x);
    for (let s = 1.55, x = xs[xs.length - 1]; x < 2800; s *= 1.13) xs.push((x += s));
    for (let s = 1.55, x = -14; x > -260; s *= 1.5) xs.unshift((x -= s));
    for (const z of [2.5, 4.9, 5.3, 5.8, 6.4, 7.0, 7.6, 8.2, 8.7]) zs.push(z);
    for (let s = 0.6, z = 8.7; z < 2800; s *= z < 26 ? 1.05 : 1.25) zs.push((z += s));
    const all = [
        ...zs
          .slice(1)
          .reverse()
          .map(z => -z),
        ...zs,
      ],
      pos = new Float32Array(xs.length * all.length * 3),
      idx = [];
    let q = 0;
    for (const z of all)
      for (const x of xs) {
        pos[q] = x;
        pos[q + 2] = z;
        q += 3;
      }
    for (let j = 0; j < all.length - 1; j++)
      for (let i = 0; i < xs.length - 1; i++) {
        const a = j * xs.length + i,
          b = a + xs.length;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    shape.setIndex(idx);
    this.noise = blotsPicture(renderer);
    this.tar = this.photos();
    this.mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial());
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5; // after everything that stands on it: what is hidden need not be worked out
  }
  // in the file tar.webp three grey photographs lie above each other. Here they become the red, green and blue of one picture
  photos() {
    const N = 512,
      dots = new Uint8Array(N * N * 4).fill(115),
      t = new THREE.DataTexture(dots, N, N);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    this.ready = smallPicture('tar.webp').then(
      im => {
        const c = document.createElement('canvas');
        c.width = N;
        c.height = N * 3;
        const pen = c.getContext('2d');
        pen.drawImage(im, 0, 0);
        const d = pen.getImageData(0, 0, N, N * 3).data;
        for (let i = 0; i < N * N; i++) for (let k = 0; k < 3; k++) dots[i * 4 + k] = d[(i + k * N * N) * 4];
        t.needsUpdate = true;
      },
      () => {}, // no photograph: plain grey tar
    );
    return t;
  }

  // the material for the ground of one place. Its photographs go into the pile of that place
  material(place, stack) {
    const land = { ...NOTHING, ...place.land },
      { photos = {}, glsl, uniforms = {} } = land.phone,
      names = Object.entries(photos).map(([name, file]) => `#define ${name} ${stack.photo(file).toFixed(1)}`);
    return new THREE.ShaderMaterial({
      toneMapped: false,
      uniforms: {
        ...LOOK,
        uPhotos: { value: stack.texture },
        uNoise: { value: this.noise.texture },
        uTar: { value: this.tar },
        uRain: { value: land.rain },
        uBlown: { value: new THREE.Vector4(...land.blown) },
        uLines: { value: new THREE.Color(...land.lines) },
        uEdges: { value: new THREE.Color(...land.edges) },
        ...(land.wet && MIRRORED.uniforms),
        ...uniforms,
      },
      vertexShader: /* glsl */ `
        ${PIECES} uniform mat4 uShade, uCloseAt; varying vec3 vAt, vUp, vHere, vShade, vClose; ${heights(place, land)}
        void main() {
          float X = position.x + uOrigin, e = max(.12, .012 * length(position.xz)), y = heightAt(X, position.z);
          vUp = normalize(vec3(heightAt(X - e, position.z) - heightAt(X + e, position.z), 2. * e, heightAt(X, position.z - e) - heightAt(X, position.z + e)));
          vAt = vec3(X, y, position.z); vHere = vec3(position.x, y, position.z); vShade = (uShade * vec4(vHere + vUp * .05, 1.)).xyz; vClose = (uCloseAt * vec4(vHere, 1.)).xyz;
          vec4 mvPosition = viewMatrix * vec4(vHere, 1.); ${BENT}
          gl_Position = projectionMatrix * mvPosition;
        }`,
      fragmentShader: /* glsl */ `
        precision highp float; precision mediump sampler2D; precision mediump sampler2DArray;
        ${names.join('\n')}
        ${PIECES} uniform float uTime; varying vec3 vAt, vUp, vHere; ${GLSL.LAMPS} ${GLSL.HAZE} ${GLSL.LIGHT.replace('uniform highp vec3 uSunW;', '')} ${GLSL.FILM} ${GLSL.MIRROR.replace('uniform highp vec3 uHaze;', '')}
        ${NOISE} ${GROUND} ${TARMAC} ${glsl} ${land.wet ? MIRRORED.glsl : ''}
        void main() {
          vec2 p = vAt.xz, open = airOpen(vHere); vec3 look = vHere - cameraPosition; float away = length(look); look /= away; vec3 up = normalize(vUp);
          float edge = abs(p.y) + (blots(vec2(p.x, 3.), 1.2).r - .5) * ${(land.ragged * 2).toFixed(3)}, paved = smoothstep(4.34, 4.26, edge);
          Ground here; here.colour = vec3(.4); here.slope = vec2(0.); here.wet = 0.; here.open = 1.;
          if (paved < 1.) paintLand(here, p, away, up);
          if (paved > 0.) { Ground t = tarmac(p, open.y); ${land.phone.road || ''}
            here.colour = mix(here.colour, t.colour, paved); here.slope = mix(here.slope, t.slope, paved); here.wet = mix(here.wet, t.wet, paved); here.open = mix(here.open, t.open, paved); }
          vec3 n = normalize(up + vec3(here.slope.x, 0., here.slope.y)); float sun = max(dot(n, uSunW), 0.) * open.x; if (sun > 0.) sun *= shade();
          vec3 c = here.colour * (uSunlight * sun + skylight(n) * open.y * here.open + lamps(vHere, n, open.y) + uCaveLight * .3183 * (1. - open.y));
          float graze = 1. - max(-dot(look, n), 0.); graze *= graze; graze *= graze; c += uHaze * graze * .10 * (1. - here.wet) * open.y;
          if (here.wet > .02) { vec3 r = reflect(look, n); r.y = abs(r.y); vec3 seen = skyAt(r, 1.5); ${land.wet ? 'vec4 m = mountainAt(vHere, r); seen = mix(seen, m.rgb, m.a);' : ''}
            c = mix(c, c * .8 + ((seen + uSunlight * sun * 30. * pow(max(dot(r, uSunW), 0.), 500.)) * open.y + uCaveLight * .2 * (1. - open.y)) * (.03 + .97 * graze), here.wet); }
          vec4 haze = hazeAt(vHere); gl_FragColor = vec4(film(mix(min(c, vec3(60.)), haze.rgb, haze.a)), 1.);
        }`,
    });
  }
}
