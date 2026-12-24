/*
  strip.js: one long mesh for a whole street. The old town and the city at night are made of such strips.

  A strip holds one model for every patch of the street, one after the other in a single mesh. While you ride along,
  only the piece of it that lies between near and far is drawn: a window that glides over the list of triangles.
  So a street full of small things is one single thing to draw.

  A strip is built while you still ride through the place before. So there is a pause after every patch.
*/
import * as THREE from '../three.module.min.js';
import { melt } from '../phone.js';

export const PATCH = 8; // metres. The street is laid out in patches of this length
export const ROUND = 90; // after so many patches it starts all over again
export const LONG = PATCH * ROUND; // 720 metres

export class Strip {
  /*
    make      gives an empty patch, something that has a method parts()
    shadow    [near, far] of the piece that throws shadows. It need not be the piece that one sees. Without it nothing
              is dark, and on phones all that cannot be seen is left out (see trim() in city_tools.js)
    material  only for lights: they keep their own shader on phones, too
  */
  constructor(kit, make, { near = -16, far = 160, shadow = null, material = null }) {
    Object.assign(this, { kit, near, far, shadow, material });
    this.patches = Array.from({ length: ROUND }, make);
  }
  // the patch at x, to put something into it. Positions in it count from the beginning of the street
  patch(x) {
    const k = Math.floor(x / PATCH);
    return this.patches[((k % ROUND) + ROUND) % ROUND];
  }

  async build() {
    const { stack } = this.kit,
      rest = () => this.kit.rest(),
      [low, high] = this.shadow || [this.near, this.far],
      shapes = [];
    for (const [k, model] of this.patches.entries()) {
      if (stack && !this.shadow && model.trim) {
        model.trim();
        await rest();
      }
      shapes.push(this.shapeOf(model, stack));
      this.patches[k] = null; // from here on nobody needs it, and a phone needs the room
      await rest();
    }
    // the first patches are there twice, so that the window never has to jump back in the middle
    this.lowest = Math.min(this.near, low);
    const more = Math.ceil((Math.max(this.far, high) - this.lowest) / PATCH) + 1;
    for (let k = 0; k < more; k++) shapes.push(shapes[k]);
    this.starts = [0];
    for (const [k, shape] of shapes.entries())
      this.starts.push(this.starts[k] + (shape ? shape.index.count : 0));

    const material = this.material || (stack ? stack.solid : this.own),
      mesh = (this.mesh = new THREE.Mesh(await joined(shapes, rest), material));
    mesh.frustumCulled = false;
    mesh.castShadow = !!this.shadow;
    mesh.receiveShadow = !this.material;
    mesh.onBeforeShadow = () => this.show(this.darkFirst, this.darkLast);
    mesh.onAfterShadow = () => this.show(this.first, this.last);
    this.kit.group.add(mesh);
    this.kit.sets.push(this);
  }
  shapeOf(model, stack) {
    const parts = model.parts();
    if (!parts.length) return null;
    this.own = parts[0][1];
    return stack && !this.material ? melt(parts, stack).solid : parts[0][0];
  }

  show(first, last) {
    this.mesh.geometry.setDrawRange(this.starts[first], this.starts[last] - this.starts[first]);
  }
  // the number of the patch at x, but never one that lies before "from" or beyond "to"
  number(x, from, to) {
    return Math.min(Math.max(Math.floor(x / PATCH), Math.ceil(from / PATCH)), Math.floor(to / PATCH));
  }
  // The kit calls this once per picture, just like that of kit.scatter. x: how far the rider is into this place;
  // from, to: where the place begins and ends
  update(x, from, to) {
    const home = Math.floor((x + this.lowest) / LONG) * ROUND;
    this.first = this.number(x + this.near, from, to) - home;
    this.last = this.number(x + this.far, from, to) - home;
    if (this.shadow) {
      this.darkFirst = this.number(x + this.shadow[0], from, to) - home;
      this.darkLast = this.number(x + this.shadow[1], from, to) - home;
    }
    this.mesh.position.x = home * PATCH;
    this.show(this.first, this.last);
  }
}

// All patches, one after the other in a single shape. Those of the second round stand one street length further on.
// It does the same as THREE.mergeGeometries, but with pauses in between
async function joined(shapes, rest) {
  const there = shapes.filter(Boolean),
    points = there.reduce((sum, g) => sum + g.attributes.position.count, 0),
    Numbers = points > 65535 ? Uint32Array : Uint16Array,
    index = new Numbers(there.reduce((sum, g) => sum + g.index.count, 0)),
    all = new THREE.BufferGeometry();
  for (const [name, { array, itemSize, normalized }] of Object.entries(there[0].attributes)) {
    const values = new array.constructor(points * itemSize);
    all.setAttribute(name, new THREE.BufferAttribute(values, itemSize, normalized));
  }
  const { array: places } = all.attributes.position;
  let point = 0,
    corner = 0;
  for (const [k, g] of shapes.entries()) {
    if (!g) continue;
    const next = point + g.attributes.position.count,
      corners = g.index.array;
    for (const name in all.attributes) {
      const { array, itemSize } = all.attributes[name];
      array.set(g.attributes[name].array, point * itemSize);
    }
    if (k >= ROUND) for (let i = point * 3; i < next * 3; i += 3) places[i] += LONG;
    for (let i = 0; i < corners.length; i++) index[corner + i] = corners[i] + point;
    point = next;
    corner += corners.length;
    await rest();
  }
  all.setIndex(new THREE.BufferAttribute(index, 1));
  return all;
}
