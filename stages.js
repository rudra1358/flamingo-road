/*
  stages.js: the places, ready to be looked at. One stage is one place: its sky, its ground, and all that stands
  beside its road.

    prepare()  builds a place. This takes a few seconds, so it happens while you still ride through the place
               before, in small steps after each picture. That is why there is "await this.rest()" everywhere, or
               "await this.picture()" after everything that gives the graphics chip some work.
               A place that has been built before only gets back the far picture of its mountain (see ridge.js)
    enter()    shows another place. This happens inside the tunnel, where nobody can see it
    tunnel()   finds the next tunnel, and swaps the places in it
*/
import * as THREE from './three.module.min.js';
import { AIR } from './air.js';
import { Kit, photosReady } from './kit.js';
import { Stack, usePainter } from './phone.js';
import { PLACES } from './places/index.js';
import { MIRRORED, Ridge } from './ridge.js';
import { NOTHING, heights } from './road.js';
import { IN_SIGHT } from './tunnel.js';
import { clamp, lerp } from './sums.js';

export const HOP = 8; // see view.js
const ALWAYS = -1e4; // "begins far behind us": there is no tunnel at our back

export class Stages {
  constructor(view) {
    this.view = view;
    this.all = new Map(); // number of the place => its stage
    this.now = null; // the stage we are riding through
    this.visits = 0; // counts them, to know which place has not been seen for a long time
    this.jobs = []; // who is waiting for the next picture
    this.gap = 16; // milliseconds from one picture to the next, at the moment
    this.began = 0; // when the last step began ...
    this.tired = 0; // ... and how many pictures are to be drawn before the next one
    this.paused = false; // true: build nothing, because check.js measures how fast the device is
    this.tiny = new THREE.WebGLRenderTarget(4, 4);
    if (view.phone) usePainter(view.r);
    // The graphics may have been built before, on another canvas. No water may mirror a picture from there
    MIRRORED.uniforms.uMountain.value = null;
    MIRRORED.uniforms.uSolid.value = 0;
    this.reset();
  }
  reset() {
    this.next = null;
    this.swapped = null;
    this.wait = 3;
  }

  // a place that is needed now, behind the loading picture. tell(part) reports how far it is, from 0 to 1
  async open(i, tell = () => {}) {
    this.hurry = (part, place) => place === i && tell(part);
    // It may have been begun during a ride. Then it is waiting for the next picture, and now there are none
    while (this.jobs.length) this.go(this.jobs.shift());
    try {
      await this.prepare(i);
    } finally {
      this.hurry = null;
    }
    this.enter(i, ALWAYS);
  }
  // a pause between two steps. After quick steps it is no pause at all: a fifth of the time from one picture to the
  // next is for building. While the game is still loading there are no pictures to wait for, but the bar has to move
  rest() {
    const enough = this.hurry ? 25 : clamp(this.gap / 5, 1.5, 5);
    if (performance.now() - this.began < enough) return Promise.resolve();
    return this.picture();
  }
  // wait until the next picture has been drawn. After a long step, a few pictures in a row are drawn in peace
  picture() {
    this.tired = Math.min(6, Math.floor((performance.now() - this.began) / (this.gap / 2)));
    return new Promise(go => {
      if (this.hurry) setTimeout(() => this.go(go));
      else this.jobs.push(go);
    });
  }
  go(job) {
    this.began = performance.now();
    job();
  }
  work() {
    if (this.paused || this.tired-- > 0) return;
    if (this.jobs.length) this.go(this.jobs.shift());
  }
  // once per picture, on the title and during the race. One place at a time
  step(dt) {
    this.gap = lerp(this.gap, dt * 1000, 0.1);
    this.wait -= dt;
    if (this.wait > 0 || this.next === null || this.paused || this.building) return;
    this.prepare(this.next);
  }
  // is something being built at the moment?
  get building() {
    if (this.paused) return false;
    if (this.jobs.length) return true;
    for (const stage of this.all.values()) if (!stage.ready) return true;
    return false;
  }

  // ---------------------------------------------------------------- building a place
  prepare(i) {
    if (!this.all.has(i)) {
      const { r, scene, phone } = this.view,
        place = PLACES[i],
        stack = phone ? new Stack() : null; // stack: the photographs of this place
      const kit = new Kit(place, { stack, renderer: r, resting: () => this.rest() }),
        stage = { i, place, kit, stack, ready: false, visit: 0 };
      this.all.set(i, stage);
      kit.group.visible = false;
      scene.add(kit.group);
      stage.done = this.build(stage, part => this.hurry && this.hurry(part, i));
    }
    const stage = this.all.get(i);
    if (stage.ready && !stage.ridge.wanted) stage.ridge.first(() => this.picture());
    return stage.done;
  }
  async build(stage, tell) {
    const { sky, road, things, always, phone } = this.view,
      { place, kit, stack } = stage;
    sky.start(place.id, place.sky);
    stage.ground = road.material(place, stack);
    await this.rest();
    stage.ridge = new Ridge(kit, place.id, heights(place, { ...NOTHING, ...place.land }));
    await stage.ridge.build();
    await place.build(kit);
    tell(0.35);
    const models = await things.prepare(stage.i, () => this.rest(), stack);
    tell(0.5);
    if (!this.now) models.push(...always);

    const meshes = [this.groundOf(stage)];
    kit.group.traverse(o => {
      if (o.material) meshes.push(o);
    });
    if (phone) {
      const wait = () => this.picture();
      if (!this.now) await Promise.all([this.view.stack.load(wait), road.ready]);
      await stack.load(wait);
      tell(0.75);
    } else {
      await photosReady();
      tell(0.65);
      await this.load([...meshes, ...models], place.land.uniforms);
      tell(0.75);
    }
    await stage.ridge.first(() => this.picture());

    while (sky.work()) await this.picture(); // the sky is painted strip by strip
    await sky.light(place.id);
    await this.picture();
    tell(0.85);
    await this.warmUp(meshes, kit.group);
    await this.warmUp(models);
    stage.ready = true;
    tell(1);
  }
  groundOf(stage) {
    const ground = new THREE.Mesh(this.view.road.mesh.geometry, stage.ground);
    ground.receiveShadow = true;
    ground.frustumCulled = false;
    return ground;
  }
  // give the graphics chip all pictures these things need, one after the other
  async load(things, uniforms = {}) {
    const pictures = new Set(),
      look = material => {
        for (const k in material) if (material[k] && material[k].isTexture) pictures.add(material[k]);
      };
    for (const thing of things)
      thing.traverse(o => {
        if (o.material) [].concat(o.material).forEach(look);
      });
    for (const u of Object.values(uniforms)) if (u.value && u.value.isTexture) pictures.add(u.value);
    for (const picture of pictures)
      if (picture.image) {
        this.view.r.initTexture(picture);
        await this.picture();
      }
  }
  // The graphics chip translates a shader and fetches a shape only when they are drawn for the first time, and that
  // takes long enough to see the game stutter. So everything is drawn once before it is needed, where nobody sees it
  async warmUp(things, group) {
    const { r, camera, scene } = this.view;
    for (const thing of things) await r.compileAsync(thing, camera, scene);
    for (const thing of things) {
      this.drawOnce(thing, group);
      await this.picture();
    }
  }
  drawOnce(thing, group) {
    const { r, camera, scene } = this.view,
      before = new Map(),
      outside = [],
      parent = thing.parent;
    const show = (o, on) => {
      if (!before.has(o)) before.set(o, o.visible);
      o.visible = on;
    };
    for (const o of scene.children) if (!o.isLight) show(o, false);
    if (group) show(group, true);
    if (parent && parent !== scene) for (const o of parent.children) show(o, false);
    if (!parent) scene.add(thing);
    show(thing, true);
    thing.traverse(o => {
      if (o.frustumCulled) {
        outside.push(o);
        o.frustumCulled = false;
      }
    }); // also draw what lies outside the picture
    if (this.view.phone) {
      r.setScissor(0, 0, 1, 1);
      r.setScissorTest(true);
      r.render(scene, camera);
      r.setScissorTest(false);
    } // one point in a corner of the screen: shaders for elsewhere would not be the same ones
    else {
      r.setRenderTarget(this.tiny);
      r.render(scene, camera);
      r.setRenderTarget(null);
    }
    for (const o of outside) o.frustumCulled = true;
    if (!parent) scene.remove(thing);
    for (const [o, on] of before) o.visible = on;
  }

  // ---------------------------------------------------------------- going from one place to the next
  isReady(i) {
    return this.all.has(i) && this.all.get(i).ready;
  }
  // place i is going to be needed soon
  expect(i) {
    if (this.isReady(i)) this.prepare(i);
  }
  // from: where along the road the place begins
  enter(i, from = ALWAYS) {
    const stage = this.all.get(i),
      { place, kit } = stage,
      { sky, road, light, effects } = this.view,
      page = sky.show(place.id);
    if (this.now) this.now.kit.group.visible = false;
    this.now = stage;
    // Only this place and the one after it keep the pictures of their mountains. This one needs all of them now
    for (const other of this.all.values())
      if (other.ready && other !== stage && other.i !== (i + 1) % PLACES.length) other.ridge.forget();
    stage.ridge.load(() => this.picture());
    stage.ridge.arrive();
    stage.visit = ++this.visits;
    kit.group.visible = true;
    road.mesh.material = stage.ground;
    this.from = from;
    this.base = from === ALWAYS ? 0 : Math.floor(from / HOP) * HOP;
    light.shine(page.look, page.sun);

    AIR.uFog.value.set(...place.fog);
    AIR.uDust.value.set(...(place.dust || [1, 1, 1, 0]));
    const lamps = place.lamps;
    AIR.uStreetLight.value.setRGB(...(lamps ? lamps.colour : [0, 0, 0]));
    if (lamps) AIR.uStreet.value.set(lamps.every, lamps.first || 0, lamps.height, lamps.side);
    effects.air(place, page);
  }
  // The next tunnel: the one around the camera or ahead of it. The places are swapped as soon as the camera is well
  // inside and the next place is ready. If a slow device has not finished it when the end of the tunnel comes in sight
  // (see tunnel.js), the tunnel leads to another place that is ready. On the title there is no tunnel, but the place
  // after this one can be built already. Then a phone has less to do during the ride
  tunnel(world, camera) {
    this.eye = camera;
    const last = world.leg,
      hole = world.holes.find(h => camera < h.to + 6) || (last.to < 1e8 ? this.after(last) : null);
    let ahead = hole && this.swapped !== hole.from;
    if (ahead && camera > hole.from + 6) {
      const ready = this.isReady(hole.place);
      if (ready || camera > hole.to - IN_SIGHT) {
        if (!ready) world.detour(hole, this.longAgo());
        this.swapped = hole.from;
        this.enter(hole.place, hole.to);
        this.wait = 2;
        ahead = false;
      } else for (let i = 0; i < 4; i++) this.work(); // hurry up. In here a small stutter hardly shows
    }
    this.next = ahead ? hole.place : world.calm ? (this.now.i + 1) % PLACES.length : null;
    this.to = ahead ? hole.from : last.place === this.now.i ? last.to : Infinity; // where this place ends
    return hole;
  }
  // the number of the finished place that nobody has seen for the longest time
  longAgo() {
    let { now: best } = this;
    for (const stage of this.all.values()) if (stage.ready && stage.visit < best.visit) best = stage;
    return best.i;
  }
  // run.js has not dug the tunnel yet, but it says where the next one is going to be
  after(leg) {
    return Object.assign((this.coming = this.coming || {}), {
      from: leg.to,
      to: leg.to + Run.TUNNEL,
      place: leg.next,
    });
  }
  // everything beside the road moves on. x: where the rider is; ox: where the scene begins
  update(x, ox, time, dt) {
    const { kit, ridge } = this.now;
    kit.group.position.x = this.base - ox;
    kit.update(x - this.base, this.from - this.base, this.to - this.base, time, dt);
    ridge.stand(this.to - this.base, this.eye - this.base, dt);
  }
}
