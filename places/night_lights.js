/*
  night_lights.js: everything that only shines: bulbs, flames, neon tubes, the glow around a lamp, light that lies on the
  pavement. No real lamps, only pictures that add their light to what is behind them. That is so cheap that the street
  can have thousands of them, and all of them together are drawn in one go.

    Lights    collects them. bulb() is a small round light that always faces you, string() a chain of bulbs,
              picture() a neon sign or a figure made of bulbs, patch() a soft patch of light on a wall or on the ground
    KIND      what a light does: burn steadily, flicker like a flame or like an old tube, or run along its chain

  A bulb far away would be smaller than a point of the screen, and glitter while you ride. So from afar it is
  drawn larger, and weaker to make up for it.
*/
import * as THREE from '../three.module.min.js';
import { onPhone } from '../kit.js';
import { soft } from '../soft.js';
import { hash } from '../sums.js';
import { GLEAM } from './night_tools.js';

export const KIND = { PICTURE: 0, BULB: 1, FLAME: 2, TUBE: 3, PLAIN: 4, CHASE: 5, HALO: 6 };

// On phones light is added when the picture has its final colours already. It is laid over the picture like a second
// slide on the same screen: the brighter a spot is already, the less is added (see glows.js)
const SCREEN = {
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneMinusDstColorFactor,
  blendDst: THREE.OneFactor,
};

export const lightMaterial = tubes =>
  soft({
    adds: true,
    side: THREE.DoubleSide,
    ...(onPhone() && SCREEN),
    uniforms: { uTubes: { value: tubes } },
    names: `
      #ifdef VERTEX
        attribute vec3 aLight; attribute vec4 aSpot;       // aSpot: how far this corner is from the middle of its light, then kind and phase
      #endif
      uniform sampler2D uTubes; varying vec3 vLight; varying float vKind;`,
    place: `
      vKind = aSpot.z; vLight = aLight * ${GLEAM.toFixed(3)}; float wide = max(abs(aSpot.x), abs(aSpot.y)), more = 1.;
      if (wide > 0.) {
        if (vKind < 5.5) { more = max(1., distance(at, cameraPosition) * .0026 / wide); vLight /= more; }
        at += (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * aSpot.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * aSpot.y) * more;
      }
      if (vKind == 2.) vLight *= .8 + .2 * sin(uTime * 11. + aSpot.w * 9.) * sin(uTime * 7.3 + aSpot.w * 23.);
      if (vKind == 3.) vLight *= .3 + .7 * smoothstep(-.93, -.80, sin(uTime * 23.) * sin(uTime * 3.1 + aSpot.w) + .3 * sin(uTime * 1.7));
      if (vKind == 5.) { float run = .5 + .5 * sin(uTime * 2.6 - aSpot.w); vLight *= .25 + 1.1 * run * run; }`,
    look: `
      if (vKind < .5 || (vKind > 2.5 && vKind < 3.5)) return vec4(texture2D(uTubes, vUv).rgb * vLight, 1.);
      if (vKind > 3.5 && vKind < 4.5) return vec4(vLight, 1.);
      vec2 p = vUv * 2. - 1.; float r = length(p);
      if (vKind > 5.5) return vec4(vLight * exp(-r * r * 4.) * smoothstep(1., .6, r), 1.);
      if (vKind > 1.5 && vKind < 2.5) {                    // a drop of fire, standing on its fat end
        vec2 q = vec2(p.x * (1.6 + 2.2 * max(p.y + .3, 0.)), p.y * .9 + .1) * 1.9; float d = length(q);
        return vec4(vLight * (3. * smoothstep(1., .35, d) + .30 * exp(-r * r * 5.) * smoothstep(1., .7, r)), 1.);
      }
      return vec4(vLight * (2.6 * smoothstep(.34, .16, r) + .32 * exp(-r * r * 6.) * smoothstep(1., .7, r)), 1.);`,
  });

export class Lights {
  // rects: where on the sheet of tubes each picture is (see night_pictures.js)
  constructor(rects, material, fine) {
    Object.assign(this, { rects, material, fine, place: null });
    Object.assign(this, { spots: [], uv: [], light: [], corner: [], corners: [] });
  }
  // everything that work() adds is moved to (x, y, z) and turned round an upright line
  at(x, y, z, turn, work, size = 1) {
    const before = this.place,
      c = Math.cos(turn) * size,
      s = Math.sin(turn) * size,
      m = new THREE.Matrix4().set(c, 0, s, x, 0, size, 0, y, -s, 0, c, z, 0, 0, 0, 1);
    this.place = before ? before.clone().multiply(m) : m;
    work();
    this.place = before;
    return this;
  }
  point([x, y, z], u, v, light, dx, dy, kind, phase) {
    if (this.place) {
      const e = this.place.elements;
      [x, y, z] = [0, 1, 2].map(i => e[i] * x + e[4 + i] * y + e[8 + i] * z + e[12 + i]);
    }
    this.spots.push(x, y, z);
    this.uv.push(u, v);
    this.light.push(light[0], light[1], light[2]);
    this.corner.push(dx, dy, kind, phase);
  }
  // four points against the clock, low left first. rect: the part of the sheet it shows
  quad(at, [u0, v0, u1, v1], light, kind, phase = 0, half = [0, 0]) {
    const n = this.spots.length / 3,
      [w, h] = half;
    this.point(at[0], u0, v0, light, -w, -h, kind, phase);
    this.point(at[1], u1, v0, light, w, -h, kind, phase);
    this.point(at[2], u1, v1, light, w, h, kind, phase);
    this.point(at[3], u0, v1, light, -w, h, kind, phase);
    this.corners.push(n, n + 1, n + 2, n, n + 2, n + 3);
    return this;
  }
  // half: half as wide as its glow. The bulb itself is a quarter of that
  bulb(at, half, light, kind = KIND.BULB, phase = 0) {
    return this.quad([at, at, at, at], WHOLE, light, kind, phase, [half, half]);
  }
  // a flame of a clay lamp. at: where it burns
  flame([x, y, z], half = 0.16, strong = 1) {
    return this.bulb(
      [x, y + half * 0.45, z],
      half,
      [strong, 0.5 * strong, 0.13 * strong],
      KIND.FLAME,
      hash(x * 3.1 + z),
    );
  }
  // bulbs along a line of points [x, y, z], one every so many metres, with the colours taking turns
  string(line, every, half, colours, { kind = KIND.BULB, strong = 1, wire = true } = {}) {
    let left = every / 2,
      n = 0;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]],
        long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (wire) this.line(a, b, 0.012, [0.03, 0.022, 0.014]);
      for (; left < long; left += every, n++) {
        const t = left / long,
          c = colours[n % colours.length];
        const at = a.map((v, k) => v + (b[k] - v) * t);
        this.bulb(
          at,
          half,
          c.map(v => v * strong),
          kind,
          n * 0.55,
        );
      }
      left -= long;
    }
    return this;
  }
  // a thin straight line that shines evenly, upright in the plane it lies in
  line(a, b, thick, light) {
    const flat = Math.abs(b[1] - a[1]) < 0.5 * Math.hypot(b[0] - a[0], b[2] - a[2]),
      o = flat ? [0, thick, 0] : [0, 0, thick],
      by = (p, s) => p.map((v, i) => v + o[i] * s);
    return this.quad([by(a, -1), by(b, -1), by(b, 1), by(a, 1)], WHOLE, light, KIND.PLAIN);
  }
  /*
    A neon sign, or a figure made of bulbs, high metres tall, with its middle at (x, y, z).
    way: 'front' lies along x and looks along z; 'side' stands out from the wall, to be read by those who come along
  */
  picture(
    name,
    [x, y, z],
    high,
    { way = 'front', strong = 1, kind = KIND.PICTURE, light = [1, 1, 1], back = false } = {},
  ) {
    const [u0, v0, u1, v1] = this.rects[name],
      h = high / 2,
      w = (h * (u1 - u0)) / (v1 - v0),
      rect = back ? [u1, v0, u0, v1] : [u0, v0, u1, v1];
    const at = (a, b) => (way === 'front' ? [x + a, y + b, z] : [x, y + b, z + a]);
    return this.quad(
      [at(-w, -h), at(w, -h), at(w, h), at(-w, h)],
      rect,
      light.map(v => v * strong),
      kind,
      hash(x + y),
    );
  }
  // light that lies on the ground (y is the height, x and z the middle) ...
  pool(x, y, z, wide, deep, light) {
    const at = (a, b) => [x + a * wide, y, z + b * deep];
    return this.quad([at(-1, 1), at(1, 1), at(1, -1), at(-1, -1)], WHOLE, light, KIND.HALO);
  }
  // ... or on a wall
  patch(x, y, z, wide, high, light) {
    const at = (a, b) => [x + a * wide, y + b * high, z];
    return this.quad([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], WHOLE, light, KIND.HALO);
  }
  parts() {
    if (!this.corners.length) return [];
    const g = new THREE.BufferGeometry(),
      set = (name, values, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(values, n));
    set('position', this.spots, 3);
    set('uv', this.uv, 2);
    set('aLight', this.light, 3);
    set('aSpot', this.corner, 4);
    g.setIndex(this.corners);
    return [[g, this.material]];
  }
  mesh() {
    const mesh = new THREE.Mesh(...this.parts()[0]);
    mesh.frustumCulled = false;
    return mesh;
  }
}
const WHOLE = [0, 0, 1, 1];

// the colours of the bulbs
export const WARM = [1, 0.55, 0.2],
  GOLD = [1, 0.68, 0.32],
  RED = [1, 0.1, 0.05],
  GREEN = [0.12, 1, 0.3],
  BLUE = [0.12, 0.35, 1],
  PINK = [1, 0.16, 0.5],
  AQUA = [0.1, 0.8, 1];
export const MANY = [RED, GOLD, GREEN, BLUE, PINK];
// points of a string that hangs from a to b and sags in the middle
export const swag = (a, b, sag, n) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return a.map((v, k) => v + (b[k] - v) * t - (k === 1 ? 4 * sag * t * (1 - t) : 0));
  });
