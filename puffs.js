/*
  puffs.js: many small things that fly for a moment: dust, smoke, drops, sparks, scraps of paper, rings of light.

  Each of them gets a place, a speed and a kind when it is born. After that nobody touches it again: the graphics chip
  works out where it is at any time. So hundreds of them cost next to nothing, and there are always equally many: a new
  one takes the place of the oldest.
*/
import * as THREE from './three.module.min.js';
import { canvas } from './shapes.js';
import { soft } from './soft.js';
import { TAU, lerp } from './sums.js';

// the small pictures, side by side on one sheet
const CELL = { cloud: 0, cloud2: 1, cloud3: 2, drop: 3, paper: 4, star: 5, ring: 6, mark: 7 };
const ACROSS = 4,
  DOWN = 2;
/*
  What the kinds do:
    cell      which picture
    drag      how hard the air brakes it
    fall      how fast it falls, in m/s2. Less than 0: it rises
    long      drawn out along its way: metres for every m/s
    size      from, to, in metres
    grow      so many times bigger at the end
    life      from, to, in seconds
    solid     how much of what is behind it can still be seen: 0 all, 1 nothing
    flat      lies on the road
*/
export const KINDS = {
  dust: { cell: 'cloud', drag: 4.5, fall: -1.4, size: [0.18, 0.38], grow: 3, life: [0.4, 0.85], solid: 0.85 },
  // so thin that nobody sees single clouds, only that the air behind the tyres is not quite clear
  veil: { cell: 'cloud', drag: 3, fall: -0.4, size: [0.12, 0.24], grow: 4, life: [0.3, 0.7], solid: 0.2 },
  smoke: { cell: 'cloud', drag: 2.4, fall: -1.2, size: [0.34, 0.6], grow: 3, life: [0.6, 1.1], solid: 0.62 },
  drop: {
    cell: 'drop',
    drag: 0.4,
    fall: 9.8,
    long: 0.016,
    size: [0.012, 0.03],
    life: [0.3, 0.6],
    solid: 0.75,
  },
  paper: { cell: 'paper', drag: 2.6, fall: 4, size: [0.05, 0.1], life: [1.2, 2.4], solid: 1, tumbles: 9 },
  skid: {
    cell: 'mark',
    drag: 1000,
    long: 0,
    size: [0.045, 0.045],
    life: [0.9, 0.9],
    solid: 0.55,
    flat: true,
  },
  shade: { cell: 'drop', drag: 1000, long: 0, size: [0.8, 0.8], life: [0.1, 0.1], solid: 0.5, flat: true },
  // these shine, so they need Puffs(…, true)
  spark: {
    cell: 'drop',
    drag: 0.8,
    fall: 9.8,
    long: 0.014,
    size: [0.012, 0.02],
    life: [0.25, 0.6],
    solid: 1,
  },
  glint: { cell: 'star', drag: 3, fall: 1, size: [0.1, 0.22], life: [0.25, 0.5], solid: 1, tumbles: 0 },
  streak: { cell: 'drop', drag: 0.1, long: 0.09, size: [0.02, 0.04], life: [0.2, 0.35], solid: 0.5 },
  ring: { cell: 'ring', drag: 0.1, size: [0.8, 0.8], grow: 3, life: [0.36, 0.36], solid: 0.22 },
  wave: { cell: 'ring', drag: 0.1, size: [1.5, 1.5], grow: 12, life: [0.7, 0.7], solid: 0.6, flat: true },
};
const LONG_MARK = 1; // metres: how long one piece of a skid mark is drawn

const some = ([from, to]) => lerp(from, to, Math.random());

function sheet() {
  const N = 128;
  return canvas(N * ACROSS, N * DOWN, pen => {
    const cell = (i, draw) => {
      pen.save();
      pen.translate((i % ACROSS) * N, Math.floor(i / ACROSS) * N);
      pen.beginPath();
      pen.rect(0, 0, N, N);
      pen.clip();
      draw();
      pen.restore();
    };
    // a soft white spot
    const spot = (x, y, r, solid) => {
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${solid})`);
      g.addColorStop(0.5, `rgba(255,255,255,${solid * 0.45})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      pen.fillStyle = g;
      pen.fillRect(0, 0, N, N);
    };
    // clouds of dust: uneven, with thin edges
    for (const c of [CELL.cloud, CELL.cloud2, CELL.cloud3])
      cell(c, () => {
        for (let i = 0; i < 34; i++) {
          const a = i * 2.4 + c,
            far = Math.sqrt(i / 34) * N * 0.32;
          const r = N * (0.17 - 0.1 * (i / 34)) * (0.7 + 0.6 * Math.abs(Math.sin(i * 7.7 + c * 3)));
          spot(N / 2 + Math.cos(a) * far, N / 2 + Math.sin(a) * far * 0.86, r, 0.34);
        }
      });
    cell(CELL.drop, () => [0.5, 0.3].forEach(k => spot(N / 2, N / 2, N * k, 0.75)));
    cell(CELL.paper, () => {
      pen.fillStyle = '#fff';
      pen.fillRect(N * 0.14, N * 0.22, N * 0.72, N * 0.56);
    });
    cell(CELL.star, () => {
      spot(N / 2, N / 2, N * 0.24, 1);
      for (const [w, h] of [
        [0.5, 0.035],
        [0.035, 0.5],
      ]) {
        const g = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        pen.save();
        pen.translate(N / 2, N / 2);
        pen.scale(N * w, N * h);
        pen.fillStyle = g;
        pen.fillRect(-1, -1, 2, 2);
        pen.restore();
      }
    });
    cell(CELL.ring, () => {
      for (let i = 0; i < 8; i++) {
        pen.strokeStyle = `rgba(255,255,255,${0.04 + i * 0.07})`;
        pen.lineWidth = N * (0.075 - i * 0.01);
        pen.beginPath();
        pen.arc(N / 2, N / 2, N * (0.42 + i * 0.005), 0, TAU);
        pen.stroke();
      }
    });
    cell(CELL.mark, () => {
      for (let y = 0; y < N; y += 2) {
        const edge = Math.min(1, Math.sin((y / N) * Math.PI) * 2.2);
        pen.fillStyle = `rgba(255,255,255,${edge * (0.6 + 0.4 * Math.sin(y * 1.7) ** 2)})`;
        pen.fillRect(0, y, N, 2);
      }
    });
  });
}
let shared; // both kinds of Puffs use the same sheet

const PLACE = /* glsl */ `
  float t = uNow - aFrom.w, age = t / aGo.w, drag = aHow.x, slow = exp(-drag * t), way = (1. - slow) / drag, size = aLook.x * mix(1., aLook.y, 1. - (1. - age) * (1. - age));
  vec3 p = vec3(aFrom.x - uAhead, aFrom.yz) + aGo.xyz * way, speed = aGo.xyz * slow; vec2 corner = uv - .5;
  p.y -= aHow.y / drag * (t - way); speed.y -= aHow.y / drag * (1. - slow);
  if (p.y < aLook.w) p.y = aLook.w + (aLook.w - p.y) * .3;                       // it bounces a little
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vRise = 1.;
  if (aMore.x > .5) {                                                             // flat on the road, along its way
    vec3 along = normalize(vec3(aGo.x, 0., aGo.z) + vec3(1e-4, 0., 0.)), side = vec3(-along.z, 0., along.x);
    at = p + along * corner.x * size * aMore.z + side * corner.y * size;
  } else if (aHow.z > 0.) {                                                       // drawn out along its way
    float fast = length(speed); vec3 along = speed / max(fast, .01), side = normalize(cross(along, cameraPosition - p));
    at = p + along * corner.x * (size + aHow.z * fast) + side * corner.y * size;
  } else {
    float a = aLook.z * (1. + age), c = cos(a), s = sin(a); corner = vec2(corner.x * c - corner.y * s, (corner.x * s + corner.y * c));
    corner.y *= aMore.y > 0. ? cos(t * aMore.y + aLook.z) : 1.;                   // paper tumbles
    at = p + (right * corner.x + up * corner.y) * size;
    vRise = aHow.w < 2.5 ? (at.y - aLook.w) * 9. : 1.;                            // dust does not end in a sharp line where it meets the road
  }
  if (age < 0. || age > 1.) at = vec3(0., -90., 0.);                              // not there: all four corners in one point
  vCell = (vec2(mod(aHow.w, ${ACROSS}.), floor(aHow.w / ${ACROSS}.)) + mix(vec2(.02), vec2(.98), uv)) / vec2(${ACROSS}., ${DOWN}.); vCell.y = 1. - vCell.y;
  vDye = vec4(aDye.rgb, aDye.a * min(t * 40., 1.) * (1. - age) * (aMore.x > .5 ? 1.6 : 1.));
  vSide = vec2(dot(uSunW, right), dot(uSunW, up));`;

export class Puffs {
  // shine: they add their light to what is behind them
  constructor(many, shine = false) {
    shared ||= sheet();
    this.many = many;
    this.now = 0; // seconds since the start
    this.next = 0;
    this.fresh = false;
    this.uniforms = { uShapes: { value: shared }, uNow: { value: 0 }, uAhead: { value: 0 } };
    const shape = new THREE.InstancedBufferGeometry(),
      quad = new THREE.PlaneGeometry(1, 1);
    shape.index = quad.index;
    for (const name of ['position', 'uv']) shape.setAttribute(name, quad.attributes[name]);
    shape.instanceCount = many;
    this.data = {};
    for (const name of ['aFrom', 'aGo', 'aHow', 'aLook', 'aMore', 'aDye']) {
      const list = new THREE.InstancedBufferAttribute(new Float32Array(many * 4), 4);
      list.setUsage(THREE.DynamicDrawUsage);
      shape.setAttribute(name, (this.data[name] = list));
    }
    this.data.aFrom.array.fill(-1e6);
    this.data.aGo.array.fill(1);
    this.mesh = new THREE.Mesh(shape, this.material(shine));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = shine ? 6 : 5;
  }
  material(shine) {
    return soft({
      adds: shine,
      side: THREE.DoubleSide,
      uniforms: this.uniforms,
      names: `
        #ifdef VERTEX
          attribute vec4 aFrom, aGo, aHow, aLook, aMore, aDye;
        #endif
        uniform sampler2D uShapes; uniform float uNow, uAhead; varying vec2 vCell, vSide; varying vec4 vDye; varying float vRise;`,
      place: PLACE,
      look: shine
        ? `return vec4(vDye.rgb * texture2D(uShapes, vCell).a, vDye.a);`
        : `
          float solid = texture2D(uShapes, vCell).a * vDye.a * clamp(vRise, 0., 1.);
          vec3 light = sunlight() * (.42 + .3 * dot(vUv * 2. - 1., vSide)) + skylight(vec3(0., .4, 0.));
          return vec4(vDye.rgb * light, solid);`,
    });
  }

  // One more. at, go: where it starts and how fast (THREE.Vector3; at.x is counted along the whole road), dye: its colour
  // [red, green, blue]. more: size and solid times so much, floor: how high the road is there
  add(name, at, go, dye, { size = 1, solid = 1, life = 1, floor = 0, long = 1 } = {}) {
    const kind = KINDS[name],
      i = this.next * 4,
      { aFrom, aGo, aHow, aLook, aMore, aDye } = this.data,
      cell = CELL[kind.cell] + (kind.cell === 'cloud' ? Math.floor(Math.random() * 3) : 0);
    this.next = (this.next + 1) % this.many;
    put(aFrom, i, at.x, at.y, at.z, this.now);
    put(aGo, i, go.x, go.y, go.z, some(kind.life) * life);
    put(aHow, i, kind.drag, kind.fall || 0, kind.long || 0, cell);
    put(
      aLook,
      i,
      some(kind.size) * size,
      kind.grow || 1,
      kind.tumbles === 0 ? 0 : Math.random() * TAU,
      floor,
    );
    put(
      aMore,
      i,
      kind.flat ? 1 : 0,
      kind.tumbles || 0,
      name === 'skid' ? (long * LONG_MARK) / 0.045 : long,
      0,
    );
    put(aDye, i, dye[0], dye[1], dye[2], kind.solid * solid);
    this.fresh = true;
  }
  step(dt) {
    this.now += dt;
  }
  // ox: where the scene begins on the road
  draw(ox) {
    this.uniforms.uNow.value = this.now;
    this.uniforms.uAhead.value = ox;
    if (!this.fresh) return;
    this.fresh = false;
    for (const name in this.data) this.data[name].needsUpdate = true;
  }
  clear() {
    this.data.aFrom.array.fill(-1e6);
    this.fresh = true;
  }
}
const put = ({ array }, i, a, b, c, d) => {
  array[i] = a;
  array[i + 1] = b;
  array[i + 2] = c;
  array[i + 3] = d;
};
