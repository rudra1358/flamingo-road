/*
  things.js: puts a model wherever run.js says there is something: obstacles, vehicles, things to pick up, shrimp.

  Building a model takes a while, so every kind is built once in a few looks, before it is needed. For each
  thing on the road a copy is taken off the shelf, and it goes back there when the rider has passed it.
*/
import * as THREE from './three.module.min.js';
import { VEHICLES } from './vehicles.js';
import { toPaint } from './bodywork.js';
import { HURDLES } from './hurdles.js';
import { PICKUPS, Shrimp } from './pickups.js';
import { melted } from './phone.js';
import { makePlainer, pickLists } from './plainer.js';
import { fine } from './shapes.js';

const MODELS = { ...VEHICLES, ...HURDLES, ...PICKUPS };
const SEEN = 330, // metres. Things further away are not drawn
  SEEN_ON_PHONES = 240;

export class Things {
  // stack: only on phones, see phone.js
  constructor(stack) {
    this.stack = stack;
    this.seen = stack ? SEEN_ON_PHONES : SEEN;
    this.group = new THREE.Group();
    this.masters = new Map(); // 'truck1' => the model that all copies are made of
    this.shelf = new Map(); // 'truck1' => copies that nobody needs at the moment
    // A thing on the road (see world.js) => its copy. Not its number: every new road counts from 0 again
    this.used = new Map();
    this.picture = 0; // counts the pictures, to find out what has gone
    this.shrimp = new Shrimp();
    this.group.add(this.shrimp.group);
  }

  // builds everything that can turn up in place i and in the tunnel after it. Gives back what was not there before.
  // rest() is a short pause, so that the game does not stutter while this goes on. stack: only on phones, see phone.js
  async prepare(i, rest, stack) {
    const kinds = new Set([...Object.keys(PICKUPS), 'ramp']);
    for (const place of [Run.PLACES[i], Run.INSIDE])
      for (const list of [place.low, place.high, place.block, place.car])
        list.forEach(kind => kinds.add(kind));
    const fresh = [];
    for (const kind of kinds) {
      for (let look = 0; look < (MODELS[kind].looks || 1); look++) {
        if (this.masters.has(kind + look)) continue;
        let model = this.build(kind, look, stack);
        await rest();
        while (toPaint.length) {
          toPaint.shift()();
          await rest();
        }
        if (stack) {
          model = melted(model, stack);
          await rest();
          await makePlainer(model, rest);
        }
        this.masters.set(kind + look, model);
        fresh.push(model);
      }
    }
    return fresh;
  }

  // a copy of a model, from the shelf if there is one. Copies share their shapes and materials
  take(kind, look) {
    const key = kind + look;
    if (!this.shelf.has(key)) this.shelf.set(key, []);
    const shelf = this.shelf.get(key);
    if (shelf.length) return shelf.pop();
    if (!this.masters.has(key)) this.masters.set(key, this.hurry(kind, look));
    const copy = this.masters.get(key).clone(),
      wheels = [];
    copy.traverse(part => {
      if (part.name === 'wheel') wheels.push(part);
    });
    if (this.stack) pickLists(copy);
    Object.assign(copy.userData, { shelf, wheels, seen: 0 });
    this.group.add(copy);
    return copy;
  }

  // It is needed now and has not been built. On a phone there is no time to load its photographs: plain colours then
  hurry(kind, look) {
    const white = { layer: 0, x: 0.5, y: 0.5, w: 0, h: 0 };
    const model = this.build(kind, look, this.stack);
    while (toPaint.length) toPaint.shift()();
    return this.stack ? melted(model, { ...this.stack, spot: () => white }) : model;
  }
  build(kind, look, stack) {
    fine.by = stack && HURDLES[kind] ? 0.6 : 1;
    const model = MODELS[kind].build(look);
    fine.by = 1;
    return model;
  }

  // ox: where on the road the scene begins (see view.js)
  update(rider, ox, time) {
    this.picture++;
    for (const thing of rider.world.things) {
      const x = Run.at(thing, rider.x),
        kind = thing.tool || thing.kind,
        model = MODELS[kind];
      if (thing.gone || !model || x - rider.x > this.seen) continue;
      let copy = this.used.get(thing);
      if (!copy) {
        const look = kind === 'letter' ? 'FLAMINGO'.indexOf(thing.letter) : thing.look % (model.looks || 1);
        if (x - rider.x > 90 && !this.masters.has(kind + look)) continue; // still being built, and far away
        copy = this.take(kind, look);
        copy.visible = true;
        this.used.set(thing, copy);
      }
      copy.userData.seen = this.picture;
      this.put(copy, thing, x - ox, x);
      if (model.move) model.move(copy, time, thing, rider);
    }
    for (const [thing, copy] of this.used) {
      if (copy.userData.seen === this.picture) continue;
      copy.visible = false;
      copy.userData.shelf.push(copy);
      this.used.delete(thing);
    }
    this.shrimp.update(rider, ox, time);
  }
  // things that come towards us are turned round, so their back end is at x
  put(copy, thing, sx, x) {
    const coming = thing.drive < 0;
    copy.position.set(sx + (coming ? thing.len : 0), thing.y || 0, thing.lane * Run.LANE);
    copy.rotation.y = coming ? Math.PI : 0;
    if (thing.drive)
      for (const wheel of copy.userData.wheels)
        wheel.rotation.z = (-x * Math.sign(thing.drive)) / (wheel.userData.r || 0.45);
  }
}
