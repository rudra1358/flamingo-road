/*
  view.js: takes the state of the game from run.js and makes a picture of it.

    open()   loads the first place
    event()  tells everybody that something has happened: a jump, a shrimp, a crash
    move()   everything soft moves on: the body, the camera, the dust
    draw()   puts everything where it belongs and draws one picture

  Everything is drawn relative to an origin that hops along the road in steps of 8 m. Graphics chips get shaky
  with big numbers, and this road never ends.

  There are two ways to draw the same world. A laptop gets the full one: sky.js, road.js, light.js and lens.js.
  On phones their places are taken by Heaven (phone.js), PhoneRoad (phoneroad.js) and PhoneLight (light.js), and
  the finished picture is not gone over again.
*/
import * as THREE from './three.module.min.js';
import { AIR, bent } from './air.js';
import { forPhone } from './kit.js';
import { Sky } from './sky.js';
import { Light, PhoneLight } from './light.js';
import { Stages, HOP } from './stages.js';
import { Road } from './road.js';
import { PhoneRoad } from './phoneroad.js';
import { Heaven, LOOK, Stack, lighten } from './phone.js';
import { Tunnel } from './tunnel.js';
import { Lens } from './lens.js';
import { Follow } from './camera.js';
import { Motion } from './motion.js';
import { Bird } from './bird.js';
import { Bike } from './bike.js';
import { Gear } from './gear.js';
import { Dogs } from './dogs.js';
import { Things } from './things.js';
import { Marks } from './marks.js';
import { Effects } from './effects.js';
import { Pace } from './pace.js';
import { PLACES } from './places/index.js';
import { V } from './shapes.js';
import { clamp, lerp, toward } from './sums.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class View {
  // phone: draw everything the light way. begin: see measure()
  constructor(canvas, phone = false, begin) {
    this.canvas = canvas;
    this.phone = phone;
    forPhone(phone);
    this.measure(begin);
    // alpha: false = nothing behind the picture shines through. three.js would ask for a see-through canvas, which costs time
    const context =
      canvas.getContext('webgl2', {
        alpha: false,
        antialias: phone,
        stencil: false,
        powerPreference: 'high-performance',
      }) || undefined;
    const r = (this.r = new THREE.WebGLRenderer({ canvas, context, antialias: phone, stencil: false }));
    r.toneMapping = THREE.NoToneMapping; // lens.js and phone.js do both of these themselves
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    // Asking the graphics chip for mistakes in the shaders makes the picture wait. So only on one's own computer
    r.debug.checkShaderErrors = /^(localhost|127\..*|)$/.test(location.hostname);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.2, 6000);
    this.stages = new Stages(this);
    const stack = (this.stack = phone ? new Stack() : null); // the photographs that every place needs

    // the world
    this.sky = phone ? new Heaven(this.scene) : new Sky(r, this.scene);
    this.road = phone ? new PhoneRoad(r) : new Road(r);
    this.tunnel = new Tunnel(Run.TUNNEL, stack);
    this.things = new Things(stack);
    this.marks = new Marks();
    // the rider and those behind it
    this.bird = new Bird(phone);
    this.bike = new Bike(phone);
    this.gear = new Gear(phone);
    this.rider = new THREE.Group();
    this.rider.add(this.bird.group, this.bike.group, this.gear.group);
    this.dogs = new Dogs(phone);
    this.effects = new Effects(this.bird, phone);
    if (phone)
      for (const part of [
        this.rider,
        this.dogs.group,
        this.things.shrimp.group,
        this.marks.group,
        this.effects.group,
      ])
        lighten(part, stack);
    // how it moves, how it is lit and seen
    this.motion = new Motion();
    this.follow = new Follow(still);
    this.light = new (phone ? PhoneLight : Light)(r, this.scene, this.rider);
    this.lens = phone ? null : new Lens(r);

    // needed in every place
    this.always = [
      this.rider,
      this.dogs.group,
      this.effects.group,
      this.tunnel.group,
      this.things.shrimp.group,
      this.marks.group,
    ];
    this.scene.add(
      this.road.mesh,
      this.tunnel.group,
      this.rider,
      this.dogs.group,
      this.things.group,
      this.marks.group,
      this.effects.group,
    );

    this.time = 0;
    this.dark = 1;
    this.glare = 0;
    this.best = 0; // where the banner "your best" stands
    this.aside = { x: 0, y: 0 }; // moves the rider out of the middle, to the right and up, in parts of the picture:
    this.shift = { x: 0, y: 0 }; // where the title or a board needs the room. It gets there softly
  }

  // ---------------------------------------------------------------- what the page calls
  open(place, tell) {
    return this.stages.open(place, tell);
  }
  // a new ride, or the same one somewhere else. i: the place, from: where it begins
  reset(r, i = r.world.leg.place, from = r.x0 - 400) {
    for (const part of [this.motion, this.follow, this.effects, this.dogs, this.gear, this.stages])
      part.reset(r);
    if (this.stages.isReady(i)) this.stages.enter(i, from < 0 ? undefined : from);
  }
  // something has happened (all names are in run.js). Whoever wants to know about it has a method "event"
  event(name, r) {
    for (const part of [this.motion, this.follow, this.bird, this.bike, this.gear, this.dogs, this.effects])
      if (part.event) part.event(name, r);
  }
  // what the flamingo and the bicycle look like: the ids of a coat (bird.js) and of a paint (bike.js)
  wear({ bird, bike }) {
    if (bird) this.bird.wear(bird);
    if (bike) this.bike.wear(bike);
  }
  size(width, height, dpr) {
    if (width) {
      this.W = width;
      this.H = height;
      this.dpr = dpr;
    }
    if (!this.W) return;
    // How many points are drawn for each point of the page, at best? On a phone nobody sees more than 1.7. A tablet
    // has four times as many points as a phone, but it is not four times as fast
    const best = this.phone ? 1.7 * Math.min(1, Math.sqrt(7.5e5 / (this.W * this.H))) : Infinity,
      k = Math.min(this.dpr, best) * this.quality;
    this.r.setPixelRatio(1);
    this.r.setSize(Math.max(2, Math.round(this.W * k)), Math.max(2, Math.round(this.H * k)), false);
    if (this.lens) this.lens.size(this.canvas.width, this.canvas.height, 4);
    this.camera.aspect = this.W / this.H;
    this.stale = false;
    this.pace.rest(12);
  }
  close() {
    this.r.dispose();
    if (!this.r.getContext().isContextLost()) this.r.forceContextLoss();
  }
  // mode: 'title', 'race' or 'over'. dt: seconds since the last picture
  move(r, dt, mode) {
    this.time += dt;
    this.pose = this.motion.step(r, dt, mode);
    // the title and the shop show the coat in its full colour. A ride begins pale, and shrimp bring the colour back
    this.pose.blush = toward(this.pose.blush ?? 1, mode === 'title' ? 1 : 0, 2.2, dt);
    this.follow.step(r, dt, mode, this.W / this.H, this.pose);
    this.effects.step(r, dt, this.pose, mode);
    this.dogs.step(r, dt, mode, this.pose);
    this.gear.step(r, dt, this.pose);
    if (mode !== 'over') this.stages.step(dt);
  }

  // ---------------------------------------------------------------- one picture
  // shot: another camera, for tests: { at: [x, y, z], to: [x, y, z], fov }, counted from the rider's spot on the road
  draw(r, shot) {
    if (!this.W || !this.stages.now) return;
    if (this.stale) this.size();
    const began = performance.now(),
      dt = clamp((began - (this.drawn || began)) / 1000, 0, 0.1),
      time = still ? 0 : this.time;
    this.drawn = began;
    const ox = Math.floor(r.x / HOP) * HOP, // the origin
      x = r.x - ox, // the rider in the scene
      eye = r.x + this.follow.at.x, // the camera on the road
      hole = this.stages.tunnel(r.world, eye);

    AIR.uOrigin.value = ox - this.stages.base;
    AIR.uTime.value = time;
    this.tunnel.dig(hole, ox);
    this.look(x, shot, dt);
    this.wind(r.x, shot);
    this.place(r, x, ox, time, dt);
    this.light.follow(x, r.h, r.z, r.x);
    this.shoot(x, time, shot, this.adapt(hole, ox, eye, dt));

    this.stages.work();
  }
  // the camera
  look(x, shot, dt) {
    const { camera, shift, aside, W, H } = this,
      { at, to, fov, roll } = this.follow;
    for (const k in shift) shift[k] = toward(shift[k], aside[k], 6, dt);
    if (shot || Math.abs(shift.x) + Math.abs(shift.y) < 0.001) camera.view = null;
    else camera.setViewOffset(W, H, -shift.x * W, shift.y * H, W, H);
    camera.fov = shot ? shot.fov || 40 : fov;
    if (shot) {
      camera.position.set(x + shot.at[0], shot.at[1], shot.at[2]);
      camera.lookAt(x + shot.to[0], shot.to[1], shot.to[2]);
    } else {
      camera.position.set(x + at.x, at.y, at.z);
      camera.lookAt(x + to.x, to.y, to.z);
      if (roll) camera.rotateZ(roll);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  // the road winds left and right and dips away, slowly, and only while racing
  wind(x, shot) {
    const much = shot ? 0 : this.follow.bend,
      s = x * 0.0021,
      side = Math.sin(s) * 0.9 + Math.sin(s * 0.37 + 1) * 0.7,
      dip = 4 + 2.2 * Math.sin(s * 0.61 + 2);
    AIR.uBend.value.x = still ? 0 : much * side * 1e-3;
    AIR.uBend.value.y = -much * dip * 1e-4;
  }
  // everybody takes the place that run.js says
  place(r, x, ox, time, dt) {
    this.stages.update(r.x, ox, time, dt);
    this.rider.position.set(x, r.h, r.z);
    this.bird.set(this.pose, r, time);
    this.bike.set(this.pose, r, time);
    this.gear.draw(this.pose, r, time, this.bird, this.bike);
    this.things.update(r, ox, time);
    this.marks.update(r, ox, time, this.best);
    this.dogs.draw(r, ox, time);
    this.effects.draw(ox, time, this.camera, this);
  }
  // like an eye: in the dark tunnel it slowly gets used to the dark, and outside everything is too bright for a moment.
  // Gives back how bright the picture has to be
  adapt(hole, ox, eye, dt) {
    const base = this.stages.now.place.sky.expose || 0.4,
      deep = this.tunnel.update(hole, ox, eye, hole ? PLACES[hole.place].name : '', base * this.dark); // 0 outside, 1 deep in the tunnel
    this.dark = lerp(1, 1.7, deep);
    this.glare = toward(this.glare, deep, 2.6, dt);
    return base * this.dark * (1 + Math.max(0, this.glare - deep) * 1.2);
  }
  shoot(x, time, shot, expose) {
    const { camera, follow } = this,
      { land, tint = [1, 1, 1], warmth } = this.stages.now.place;
    if (this.phone) {
      LOOK.uExpose.value.setRGB(...tint.map(v => v * expose));
      LOOK.uWarm.value = warmth || 1.13;
      LOOK.uFade.value = follow.fade || 0;
      LOOK.uGleam.value = 3.6 / expose;
      this.r.render(this.scene, camera);
      return;
    }
    // the point the road leads to: the blur of speed streams away from it
    const aim = bent(AIM.set(x + 260, 1.4, follow.at.z), camera, OUT).applyMatrix4(camera.projectionMatrix);
    this.lens.render(this.scene, camera, {
      expose,
      time,
      tint,
      warmth,
      fade: follow.fade,
      focus: shot
        ? Math.hypot(shot.at[0] - shot.to[0], shot.at[1] - shot.to[1], shot.at[2] - shot.to[2])
        : follow.focus,
      blurry: shot ? 0.2 : follow.blurry,
      rush: shot ? 0 : follow.rush,
      wet: land.rain || (land.wet ? 1 : 0),
      aim: { x: clamp(aim.x * 0.5 + 0.5, 0, 1), y: clamp(aim.y * 0.5 + 0.5, 0, 1) },
    });
  }

  // ---------------------------------------------------------------- not too much for this device
  // find out how fast it is. begin: the step of pace.js to begin with
  measure(begin) {
    this.pace = new Pace(this.phone, begin);
    this.adjust();
  }
  // after a picture. gap: milliseconds since the one before. True if the next one will be easier or harder to draw
  keepUp(gap) {
    const changed = this.pace.drawn(gap, this.stages.building);
    if (changed) this.adjust();
    return changed;
  }
  adjust() {
    this.quality = this.pace.now.points;
    this.stale = true; // the new size is set just before the next picture, or the one on the screen would vanish
  }
  // The name of the graphics chip. Many browsers wrap it up in more than anybody wants to know, for example
  // "ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU (0x000025A2) Direct3D11 vs_5_0 ps_5_0, D3D11)"
  chip() {
    const gl = this.r.getContext(),
      more = gl.getExtension('WEBGL_debug_renderer_info'),
      name = gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '',
      inside = /^ANGLE \([^,]+, (.+?)( \(0x| Direct3D|, )/.exec(name);
    return inside ? inside[1] : name;
  }
}
const AIM = V(0, 0, 0),
  OUT = V(0, 0, 0);
