/*
  floating.js: what floats in the air of a place: dust, petals, rain, spray from the sea, embers or snow.

  A box of air in front of the camera is full of them. When the camera moves on, whatever falls out of the back of the
  box comes in again at its front (that is what mod() does in the shader). So a few hundred are enough for an endless
  road, and each of them stays at its own spot while we ride past it.
*/
import * as THREE from './three.module.min.js';
import { soft } from './soft.js';
import { hash, smooth } from './sums.js';

/*
  many     how many there are when a place asks for "many: 1"
  size     from, to, in metres
  moves    wind in m/s: ahead, up, to the right
  sways    how far they are blown about, in metres
  long     drawn out along their way, as seen from the bicycle: seconds
  look     0 a soft spot, 1 a petal
  solid    how much they hide
*/
const KINDS = {
  dust: { many: 1400, size: [0.014, 0.04], moves: [1.2, 0.05, 1.6], sways: 0.3, long: 0.004, solid: 0.6 },
  petals: { many: 900, size: [0.06, 0.12], moves: [0.6, -0.7, 0.9], sways: 0.5, look: 1, solid: 1 },
  rain: { many: 3600, size: [0.01, 0.018], moves: [-0.4, -8.5, 0.6], sways: 0, long: 0.035, solid: 0.5 },
  spray: {
    many: 1000,
    size: [0.016, 0.05],
    moves: [-0.6, -0.25, 2.4],
    sways: 0.35,
    long: 0.004,
    solid: 0.45,
  },
  embers: {
    many: 600,
    size: [0.02, 0.045],
    moves: [0.5, 0.75, 0.4],
    sways: 0.45,
    long: 0.003,
    solid: 1,
    shines: true,
  },
  snow: { many: 3600, size: [0.035, 0.095], moves: [-1.2, -1.15, 1.5], sways: 0.3, long: 0.004, solid: 0.95 },
};
const BOX = [27, 10, 20]; // metres: ahead, up, across
const MOST = 3600;

const NAMES = `
  #ifdef VERTEX
    attribute vec4 aSeed;
  #endif
  uniform vec3 uMoves, uDye; uniform vec4 uHow; uniform vec2 uSize; uniform float uNow, uAhead, uFast; varying float vMuch, vGlow;
  const vec3 BOX = vec3(${BOX.map(v => v.toFixed(1)).join(', ')});`;
// uHow: sways, long, look, solid
const PLACE = /* glsl */ `
  vec3 drift = uMoves * (.75 + .5 * aSeed.w) * uNow, s = aSeed.xyz * 6.283;
  drift += uHow.x * vec3(sin(uNow * 1.3 + s.x), sin(uNow * 1.7 + s.y) * .6, sin(uNow * 1.1 + s.z));
  vec3 eye = vec3(cameraPosition.x + uAhead, cameraPosition.y - 5., cameraPosition.z - BOX.z * .5);
  vec3 p = mod(aSeed.xyz * BOX + drift - eye, BOX), q = p / BOX;                    // where it is in the box, 0 to 1
  p += vec3(cameraPosition.x, eye.yz);
  float size = mix(uSize.x, uSize.y, aSeed.w * aSeed.w), away = distance(p, cameraPosition); vec2 corner = uv - .5;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  size *= 1. + .055 * away;                                                         // or those far away would be smaller than a point
  if (uHow.z > .5) {                                                                // petals turn over and over
    float a = uNow * (2. + 3. * aSeed.w) + s.x; corner = vec2(corner.x * cos(a) - corner.y * sin(a) * .7, corner.x * sin(a) + corner.y * cos(a) * .7); corner.y *= .35 + .65 * abs(sin(a * .7));
    at = p + (right * corner.x + up * corner.y) * size;
  } else {
    vec3 way = uMoves - vec3(uFast, 0., 0.); float fast = length(way); way /= max(fast, .01);
    vec3 side = normalize(cross(way, cameraPosition - p) + vec3(0., 1e-4, 0.));
    at = p + way * corner.x * (size + uHow.y * fast) + side * corner.y * size;
  }
  // softly in and out at the ends of the box, nothing right in front of the eye, nothing inside the tunnel
  vMuch = smoothstep(1.2, 4., away) * smoothstep(1., .8, q.x) * smoothstep(0., .06, q.y) * smoothstep(1., .9, q.y) * smoothstep(0., .1, q.z) * smoothstep(1., .9, q.z) * step(.02, at.y) * airOpen(p).y;
  vGlow = .6 + .4 * sin(uNow * 5. + s.y * 3.);
  if (vMuch < .01) at = vec3(0., -90., 0.);`;
const SHAPE = /* glsl */ `
  vec2 c = vUv * 2. - 1.; float r = dot(c, c), solid = (uHow.z > .5 ? smoothstep(1., .8, r + .35 * abs(c.x * c.y) * 2.) : exp(-r * 2.6) * smoothstep(1., .6, r)) * vMuch * uHow.w;`;

export class Floating {
  constructor(phone) {
    this.most = phone ? 1400 : MOST;
    this.share = phone ? 0.6 : 1; // a phone gets by with fewer
    this.now = 0;
    this.long = 0; // how far it is drawn out at walking speed, see KINDS
    this.uniforms = {
      uMoves: { value: new THREE.Vector3() },
      uDye: { value: new THREE.Color() },
      uHow: { value: new THREE.Vector4() },
      uSize: { value: new THREE.Vector2(0.01, 0.02) },
      uNow: { value: 0 },
      uAhead: { value: 0 },
      uFast: { value: 0 },
    };
    const quad = new THREE.PlaneGeometry(1, 1),
      seeds = new Float32Array(this.most * 4).map((_, i) => hash(i + 0.5));
    this.shape = new THREE.InstancedBufferGeometry();
    this.shape.index = quad.index;
    for (const name of ['position', 'uv']) this.shape.setAttribute(name, quad.attributes[name]);
    this.shape.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    const both = { names: NAMES, place: PLACE, uniforms: this.uniforms, side: THREE.DoubleSide };
    this.plain = soft({
      ...both,
      look: `${SHAPE} return vec4(uDye * (sunlight() * .45 + skylight(vec3(0., .5, 0.))), solid);`,
    });
    this.shining = soft({
      ...both,
      adds: true,
      look: `${SHAPE} return vec4(uDye * uDye * 16. * vGlow, solid);`,
    });
    this.mesh = new THREE.Mesh(this.shape, this.plain);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
  }
  // air: { kind, many, colour } of a place, or nothing
  fill(air) {
    const kind = air && KINDS[air.kind];
    this.mesh.visible = !!kind;
    if (!kind) return;
    const { uMoves, uDye, uHow, uSize } = this.uniforms;
    this.shape.instanceCount = Math.min(this.most, Math.round(kind.many * (air.many ?? 0.5) * this.share));
    this.mesh.material = kind.shines ? this.shining : this.plain;
    uMoves.value.set(...kind.moves);
    uDye.value.setRGB(...(air.colour || [1, 1, 1]));
    this.long = kind.long || 0;
    uHow.value.set(kind.sways, this.long, kind.look || 0, kind.solid);
    uSize.value.set(...kind.size);
  }
  // fast: the speed of the camera along the road. At high speed the eye cannot follow what is so close, so it is drawn out
  // to a line, as on a photo
  step(dt, fast) {
    const { uFast, uHow } = this.uniforms;
    this.now += dt;
    uFast.value += (fast - uFast.value) * Math.min(1, dt * 6);
    uHow.value.y = this.long + 0.018 * smooth(17, 36, uFast.value);
  }
  draw(ox) {
    this.uniforms.uNow.value = this.now;
    this.uniforms.uAhead.value = ox;
  }
}
