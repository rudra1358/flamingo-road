/*
  kit.js: the workshop. What the files in places/ need to build a place:

    shared     something that is made only once, however many models use it
    photo      a photograph from the folder pictures/
    surface    a material made of photographs: colour, relief and how rough it is
    sides      how many sides a round thing gets: fewer on phones
    scatter    one thing, many times beside the road: trees, stones, houses, lamps. Always the same ones in the same
               spot, chosen by the number of the patch of land, and re-used as you ride on
    loop       one very long thing that repeats, like a mountain range (see far.js)
    sway       leaves and cloth that move in the wind
    rest       a short pause. A place is built while you are still riding through the one before it, so every piece
               of heavy work has to be followed by a rest, or the picture would stutter

  All lengths along the road are counted from where the place begins (more or less: see base in stages.js).
*/
import * as THREE from './three.module.min.js';
import { AIR } from './air.js';
import { V, patch } from './shapes.js';
import { hash } from './sums.js';
import { melt, melted } from './phone.js';

// ------------------------------------------------------------------ made once, used by many
// name => photograph, painted picture or material. Phones get simpler ones than laptops, so all of them are made anew
// after the player has changed the graphics
const made = new Map();
export function shared(name, make) {
  if (!made.has(name)) made.set(name, make());
  return made.get(name);
}
let phone = false; // draw the light way
export function forPhone(on) {
  if (on !== phone) made.clear();
  phone = on;
}
export const onPhone = () => phone;
// how many sides a round thing gets, or into how many pieces a curve is cut. A phone gets by with fewer
export const sides = n => (phone ? Math.max(4, Math.round(n * 0.42)) : n);

// ------------------------------------------------------------------ photographs
const waiting = new Set();
// data: true for a picture that is not a colour (relief, roughness)
export const photo = (name, { data = false, repeat = [1, 1] } = {}) =>
  shared(`photo ${name} ${repeat}`, () => photograph(name, data, repeat));
function photograph(name, data, repeat) {
  const t = new THREE.Texture();
  t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  t.name = name;
  t.userData.file = name;
  if (phone) return t; // phone.js has a smaller one of each
  const img = new Image();
  img.src = (window.PICTURES && window.PICTURES[name]) || new URL('pictures/' + name, document.baseURI).href;
  const job = img
    .decode()
    .then(() => {
      t.image = img;
      t.needsUpdate = true;
    })
    .catch(() => {
      console.warn('no picture', name);
      const c = document.createElement('canvas');
      c.width = c.height = 4;
      const g = c.getContext('2d');
      g.fillStyle = data ? '#8080ff' : '#888';
      g.fillRect(0, 0, 4, 4);
      t.image = c;
      t.needsUpdate = true;
    })
    .finally(() => waiting.delete(job));
  waiting.add(job);
  return t;
}
export const photosReady = async () => {
  while (waiting.size) await Promise.all([...waiting]);
};

// name: the photographs name_color, name_normal and name_rough. Use has to say which of the last two there are
export function surface(
  name,
  { has = 'normal rough', repeat = [1, 1], relief = 1, ...more } = {},
  Kind = THREE.MeshStandardMaterial,
) {
  const o = { map: photo(name + '_color.webp', { repeat }), roughness: 0.85, ...more };
  if (has.includes('normal')) {
    o.normalMap = photo(name + '_normal.webp', { data: true, repeat });
    o.normalScale = new THREE.Vector2(relief, relief);
  }
  if (has.includes('rough')) {
    o.roughnessMap = photo(name + '_rough.webp', { data: true, repeat });
    o.roughness = 1;
  }
  return new Kind(o);
}

// ------------------------------------------------------------------ wind
// amount: metres that a point one metre above the root moves. Give the shape an attribute aLoose (0 fixed, 1 free)
// to say which parts move; without it, everything moves more the higher up it is
const WIND = /* glsl */ `
  { vec3 at_ = (modelMatrix * vec4(0., 0., 0., 1.)).xyz;
    #ifdef USE_INSTANCING
      at_ = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
    #endif
    at_.x += uOrigin; float loose_ = LOOSE; vec3 q_ = transformed * 2.1 + at_;
    float gust_ = .55 + .45 * sin(uTime * .7 + at_.x * .07 + at_.z * .05);
    transformed.x += loose_ * AMOUNT * gust_ * (.6 * sin(uTime * 1.9 + at_.x * .31 + at_.z * .5) + .30 * sin(uTime * 5.3 + q_.x * 1.7 + q_.y));
    transformed.z += loose_ * AMOUNT * gust_ * (.4 * sin(uTime * 1.4 + at_.x * .21) + .35 * sin(uTime * 6.1 + q_.z * 1.9 + q_.y * .7));
    transformed.y += loose_ * AMOUNT * .25 * gust_ * sin(uTime * 4.1 + q_.x + q_.z); }`;
export function sway(material, amount, marked = false, more = [[], []]) {
  material.userData.wind = amount; // for phone.js, which has its own shader
  return patch(
    material,
    {},
    [
      ['#include <common>', 'uniform float uTime;' + (marked ? ' attribute float aLoose;' : '')],
      [
        '#include <begin_vertex>',
        WIND.replaceAll('LOOSE', marked ? 'aLoose' : 'clamp(position.y, 0., 6.)').replaceAll(
          'AMOUNT',
          amount.toFixed(4),
        ),
      ],
      ...more[0],
    ],
    more[1],
  );
}

// ------------------------------------------------------------------ many things beside the road
/*
  every    metres per patch of land              near, far   which part of the road ahead of you it covers
  per      how many things in one patch          seed        gives each kind of thing its own dice
  where    (k, dice, i) => where thing i of patch k stands: { x, z, y, size, turn, lean, tint }, or null for none
             x counts from the start of the patch; y is added to the height of the land; dice(n) is a number from 0 to 1,
             always the same for the same patch, thing and n; size: a number or [x, y, z]; turn, lean: in radians
  parts    [[shape, material], ...]              shadow      does it throw a shadow
  clear    so many metres before the gate there are none. Tall things would look out of the slope of the mountain
*/
export class Scatter {
  constructor(
    kit,
    {
      parts,
      every,
      per = 1,
      near = -14,
      far = 260,
      clear = 0,
      seed = 1,
      where,
      shadow = true,
      tinted = false,
    },
  ) {
    Object.assign(this, { kit, every, per, near, far, clear, seed, where });
    this.patches = Math.ceil((far - near) / every) + 1;
    const most = this.patches * per;
    // where every thing of the patches in view stands. The patches take turns: number 40 goes where number 0 was
    this.spots = Array.from({ length: most }, () => ({
      there: false,
      matrix: new THREE.Matrix4(),
      tint: null,
    }));
    this.holds = new Array(this.patches).fill(null);
    // what the graphics chip gets: only the things that are there, the nearest first. All parts share it
    this.matrices = new THREE.InstancedBufferAttribute(new Float32Array(most * 16), 16);
    this.tints = tinted ? new THREE.InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3) : null;
    this.count = 0;
    this.nearby = 0;
    const { stack } = kit;
    if (stack) {
      const { solid, cut } = melt(parts, stack);
      parts = [
        [solid, stack.solid],
        [cut, stack.cut],
      ].filter(p => p[0]);
    } // a phone: one or two things to draw instead of many
    this.meshes = parts.map(([shape, material]) => {
      const m = new THREE.InstancedMesh(shape, material, 1);
      if (stack && material === stack.cut) m.customDepthMaterial = stack.shadow;
      m.instanceMatrix = this.matrices;
      if (tinted) m.instanceColor = this.tints;
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.frustumCulled = false;
      // far away nobody can see shadows, so only the nearest things are drawn into the shadow picture
      const { solid = Infinity } = shape.userData; // and nothing that is thinner than a point of that picture (see phone.js)
      m.onBeforeShadow = () => {
        m.count = this.nearby;
        shape.setDrawRange(0, solid);
      };
      m.onAfterShadow = () => {
        m.count = this.count;
        shape.setDrawRange(0, Infinity);
      };
      return m;
    });
  }
  // x: how far the rider is into this place; from, to: where the place begins and ends
  update(x, from, to) {
    const first = Math.floor((x + this.near) / this.every),
      key = from + ':' + to;
    if (this.key === key && this.first === first) return;
    if (this.key !== key) this.holds.fill(null);
    this.key = key;
    this.first = first;
    for (let k = first; k < first + this.patches; k++) {
      const slot = this.slot(k);
      if (this.holds[slot] === k) continue;
      this.holds[slot] = k;
      for (let i = 0; i < this.per; i++) this.set(this.spots[slot * this.per + i], k, i, from, to);
    }
    this.pack(first, x + (this.kit.phone ? SHADED_ON_PHONES : SHADED));
  }
  slot(k) {
    return ((k % this.patches) + this.patches) % this.patches;
  }
  // thing i of patch k
  set(spot, k, i, from, to) {
    const dice = n => hash(k * 37.31 + i * 7.77 + n * 131.7 + this.seed * 1009.3),
      o = this.where(k, dice, i),
      x = o ? k * this.every + (o.x || 0) : 0;
    spot.there = !!o && x >= from && x <= to - this.clear;
    if (!spot.there) return;
    const s = o.size === undefined ? 1 : o.size;
    AT.set(x, (o.fixed ? 0 : this.kit.height(x, o.z)) + (o.y || 0), o.z);
    Q.setFromEuler(E.set(o.lean || 0, o.turn || 0, o.tip || 0, 'YXZ'));
    if (s.length) S.set(...s);
    else S.setScalar(s);
    spot.matrix.compose(AT, Q, S);
    spot.tint = o.tint || null;
  }
  // write down one after the other what is there. Up to the distance "shaded" it throws a shadow
  pack(first, shaded) {
    let n = 0;
    this.nearby = 0;
    for (let k = first; k < first + this.patches; k++) {
      const slot = this.slot(k) * this.per;
      for (let i = 0; i < this.per; i++) {
        const spot = this.spots[slot + i];
        if (!spot.there) continue;
        spot.matrix.toArray(this.matrices.array, n * 16);
        if (this.tints) {
          const t = spot.tint || WHITE;
          this.tints.setXYZ(n, t[0], t[1], t[2]);
        }
        n++;
      }
      if (k * this.every < shaded) this.nearby = n;
    }
    this.count = n;
    this.matrices.needsUpdate = true;
    if (this.tints) this.tints.needsUpdate = true;
    for (const m of this.meshes) {
      m.count = n;
      m.visible = n > 0;
    }
  }
}
const SHADED = 85, // metres ahead of the rider up to which things throw a shadow
  SHADED_ON_PHONES = 48; // the shadow picture of phones ends there (see light.js)
const WHITE = [1, 1, 1],
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  S = V(1, 1, 1),
  AT = V(0, 0, 0);

// ------------------------------------------------------------------ the workshop of one place
export class Kit {
  // stack: only on phones, the pile of photographs of this place (see phone.js)
  constructor(place, { stack = null, renderer, resting } = {}) {
    this.place = place;
    this.stack = stack;
    this.phone = !!stack;
    this.renderer = renderer;
    this.group = new THREE.Group();
    this.sets = [];
    this.jobs = [];
    this.resting = resting;
    this.AIR = AIR;
  }
  photo(name, o) {
    return photo(name, o);
  }
  surface(name, o, Kind) {
    return surface(name, o, Kind);
  }
  sides(n) {
    return sides(n);
  }
  height(x, z) {
    return this.place.heightAt(x, z);
  }
  // the parts are drawn many times
  scatter(o) {
    const s = new Scatter(this, o);
    this.sets.push(s);
    this.group.add(...s.meshes);
    return s;
  }
  // something very long that never ends, like a mountain range. The object reaches from x = 0 to x = long, and its
  // two ends must fit together. It is shown twice, one copy behind the other, and they leapfrog as you ride
  loop(object, long) {
    if (this.stack) object = melted(object, this.stack, false);
    const twice = [object, object.clone()];
    this.group.add(...twice);
    this.jobs.push(x => {
      const k = Math.floor((x - long * 0.12) / long);
      twice.forEach((o, i) => {
        o.position.x = (k + i) * long;
      });
    });
    return twice;
  }
  // something of your own that has to move: work(x, time, seconds since the last picture)
  each(work) {
    this.jobs.push(work);
  }
  rest() {
    return this.resting ? this.resting() : Promise.resolve();
  }
  update(x, from, to, time, dt) {
    for (const s of this.sets) s.update(x, from, to);
    for (const j of this.jobs) j(x, time, dt);
  }
}
