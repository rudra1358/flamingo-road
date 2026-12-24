/*
  gearbungee.js: the bungee: a thick elastic cord from the bicycle to a big paper balloon that floats ahead, high up.

  run.js says how high the rider is at every moment (r.hook, bounceAt). Here the balloon takes its part in it: when the
  cord is stretched it gets ahead, when the cord is slack it is near. So the player sees the cord get long and thin, and
  short and thick.

    it comes    the cord whips down from above, and its hook snaps into the three ropes that are tied to the handlebars
                and to the saddle
    it goes     the hook lets go, and cord and balloon shoot away upwards
*/
import * as THREE from './three.module.min.js';
import { shapeOf } from './parts.js';
import { V, lathe } from './shapes.js';
import { Joints, onBike, onFork } from './skeleton.js';
import {
  BALLOON,
  CORD,
  ROPE,
  STEEL,
  balloon,
  glue,
  hang,
  hook,
  more,
  put,
  toolMaterial,
} from './toolshapes.js';
import { blink } from './gearparts.js';
import { Spring, TAU, clamp, ease, lerp, smooth, toward } from './sums.js';

const KNOTS = 12, // joints along the cord
  THICK = 0.055, // its radius when it is as long as USUAL
  USUAL = 18,
  BIG = 2.6, // how wide the balloon is
  HOOK = 0.34, // how high the hook is
  SNAP = 0.1, // seconds until it has got hold of the bicycle
  AWAY = 0.9; // seconds until everything has whipped out of sight
/*
  The whole balloon must always be in the picture. The camera looks down (camera.js), so the upper edge of the picture is
  only a little above the horizon: EDGE metres higher for every metre further away, counted from the eye of the camera.
  So the balloon goes up and down with the camera, and what changes is mostly how far ahead it is
*/
const NEAR = 14.5, // how far ahead it is at the top of the ride
  FAR = 25, // and at the bottom, when the cord is stretched
  EYE = { high: 4.35, behind: 5.1 }, // the camera, seen from the rider
  EDGE = 0.165,
  TALL = BIG * (BALLOON.foot + BALLOON.tall),
  ASIDE = 2.7; // it floats beside the rider's lane, or the cord would hide behind the neck of the bird
const JOINT = { balloon: KNOTS, hook: KNOTS + 1, ropes: KNOTS + 2 },
  HANDLE = 0.2, // the ropes are tied to the handlebars this far from the middle
  GLOW = [1, 0.5, 0.2];

export class Bungee {
  constructor() {
    this.joints = new Joints(KNOTS + 5);
    this.mesh = this.joints.mesh(glue(this.parts(), true), toolMaterial(0.02));
    this.mesh.receiveShadow = true;
    this.on = false;
    this.gone = AWAY; // seconds since it has let go
    this.t = 0; // seconds since it came
    this.time = 0;
    this.ahead = NEAR; // where the balloon is
    this.high = 0;
    this.side = new Spring(0.55, 0.8);
    this.eye = 0; // how high the camera is, without EYE.high
    this.down = false; // is the rider on his way down?
    this.since = 9; // seconds since that has changed
    this.long = NEAR; // of the cord
    this.slack = 0;
    this.shake = 0;
    this.whip = 0;
  }
  parts() {
    const size = k => new THREE.Matrix4().makeScale(k, k, k),
      sleeve = [
        [0, -0.03],
        [THICK * 0.7, -0.03],
        [THICK * 1.2, 0],
        [THICK * 1.2, 0.14],
        [THICK * 0.98, 0.15],
      ];
    return [
      { shape: cordShape(), ...CORD },
      { shape: lathe(sleeve, more(16, 8)), ...STEEL, joint: 0 }, // holds the end of the cord together
      ...put(balloon(), size(BIG)).map(part => ({ ...part, joint: JOINT.balloon })),
      ...put(hook(), size(HOOK)).map(part => ({ ...part, joint: JOINT.hook })),
      ...[0, 1, 2].map(i => ({ shape: strand(), ...ROPE, joint: JOINT.ropes + i })),
    ];
  }
  reset(r) {
    this.on = r.has.bungee > 0;
    this.gone = AWAY;
    this.t = 9;
    this.eye = r.h;
    this.side.set(aside(r));
  }
  get shown() {
    return this.on || this.gone < AWAY;
  }
  step(r, dt) {
    const there = r.has.bungee > 0;
    this.time += dt;
    if (there && !this.on) this.come(r);
    else if (!there && this.on) {
      this.on = false;
      this.gone = 0;
    }
    if (this.on) this.follow(r, dt);
    else {
      this.gone += dt;
      this.high += (6 + 34 * this.gone) * dt;
      this.ahead += 3 * dt;
    }
  }
  come(r) {
    this.on = true;
    this.t = this.since = 0;
    this.down = false;
    this.eye = r.h;
    this.ahead = NEAR + 3;
    this.high = r.h + 17; // out of the picture
    this.side.set(aside(r));
  }
  follow(r, dt) {
    this.t += dt;
    const turns = r.hook ? (r.hook.t - Run.RISE) / Run.PERIOD : 0,
      near =
        turns < 0
          ? ease(clamp(turns * (Run.PERIOD / Run.RISE) + 1, 0, 1))
          : 0.5 + 0.5 * Math.cos((turns - 0.05) * TAU); // 1 at the top, 0 at the bottom, and a little late
    this.eye = toward(this.eye, 0.8 * r.h, 6, dt); // as the camera does it
    this.ahead = toward(this.ahead, lerp(FAR, NEAR, near), 12, dt);
    this.high = toward(this.high, this.eye + EYE.high + EDGE * (this.ahead + EYE.behind) - TALL, 16, dt);
    this.side.step(aside(r), dt);
    // the cord trembles after every turn
    const down = r.vy < 0;
    this.since = down === this.down ? this.since + dt : 0;
    this.down = down;
  }

  draw(gear, pose, r) {
    const wave = Math.sin(this.time * 1.3) * 0.25;
    KNOT.set(this.ahead, this.high - r.h + wave * 0.5, this.side.x - r.z + wave);
    // the ropes meet a little way ahead, in the direction of the balloon
    onFork(pose, 0.32, 1.04, 0, RING);
    UPWARD.copy(KNOT).sub(RING).normalize();
    UPWARD.y = Math.max(UPWARD.y, 0.42);
    RING.addScaledVector(UPWARD.normalize(), 0.75);

    const come = this.on ? ease(clamp(this.t / SNAP, 0, 1)) : 1,
      go = this.on ? 0 : ease(clamp(this.gone / 0.5, 0, 1));
    this.slack = clamp((17 - this.long) / 8, 0, 1) * 0.5 + go * 1.6; // a short cord hangs through
    this.shake = 0.2 * Math.exp(-this.since * 3.2) + go * 0.5;
    this.whip = go * 0.8;
    this.drawHook(Math.max((1 - come) * 0.55, go * 0.85));
    this.drawCord();
    this.drawBalloon();
    this.drawRopes(pose, this.on ? smooth(0.3, 1, come) : 1 - clamp(this.gone / 0.12, 0, 1));
    gear.glows.round(START, 0.9, GLOW, 2.4 * gear.warning(blink(r.has.bungee)));
  }
  // from this point straight to the balloon: how far it is, and the directions along and across
  aim(from) {
    TO.copy(KNOT).sub(from);
    this.long = TO.length();
    TO.normalize();
    SIDE.crossVectors(UP, TO).normalize();
    OVER.crossVectors(TO, SIDE);
  }
  // The hook points along the beginning of the cord. The ropes lie in its bend, unless it is on its way: up is 0 at the
  // bicycle and 1 at the balloon
  drawHook(up) {
    this.aim(RING);
    ALONG.copy(TO)
      .multiplyScalar(this.long)
      .addScaledVector(UP, -Math.PI * this.slack)
      .normalize();
    START.copy(RING)
      .addScaledVector(ALONG, 0.8 * HOOK + 0.03)
      .addScaledVector(SIDE, -0.34 * HOOK);
    START.lerp(AT.copy(KNOT).setY(KNOT.y - 1.5), up);
    M.makeBasis(SIDE, ALONG, ACROSS.crossVectors(SIDE, ALONG));
    this.joints.write(JOINT.hook, M.setPosition(AT.copy(START).addScaledVector(ALONG, -0.03)));
  }
  drawCord() {
    this.aim(START);
    const thin = Math.pow(USUAL / Math.max(3, this.long), 0.75);
    for (let i = 0; i < KNOTS; i++) {
      const u = i / (KNOTS - 1);
      this.onCord(u - 0.02, AT);
      this.onCord(u + 0.02, ALONG)
        .sub(AT)
        .normalize();
      this.onCord(u, AT);
      ACROSS.crossVectors(SIDE, ALONG).normalize().multiplyScalar(thin);
      M.makeBasis(OUT.copy(SIDE).multiplyScalar(thin), ALONG, ACROSS).setPosition(AT);
      this.joints.write(i, M);
    }
  }
  // a point on the cord: u is 0 at the hook and 1 at the balloon
  onCord(u, out) {
    const { time, shake, whip } = this,
      swing = Math.sin(u * Math.PI),
      over = shake * Math.sin(time * 52) + whip * Math.sin(u * 9 + time * 30),
      aside = shake * 0.7 * Math.sin(u * TAU) * Math.sin(time * 71 + 1) + whip * Math.cos(u * 8 + time * 26);
    return out
      .copy(START)
      .addScaledVector(TO, u * this.long)
      .addScaledVector(UP, -this.slack * swing)
      .addScaledVector(OVER, over * swing)
      .addScaledVector(SIDE, aside * swing);
  }
  // it leans towards the pull of the cord, and turns slowly
  drawBalloon() {
    ALONG.copy(UP)
      .addScaledVector(TO, 0.45 * clamp((this.long - 12) / 10, 0, 1))
      .normalize();
    M.compose(KNOT, Q.setFromUnitVectors(UP, ALONG), ONE).multiply(N.makeRotationY(this.time * 0.3));
    this.joints.write(JOINT.balloon, M);
  }
  // there: 0 to 1
  drawRopes(pose, there) {
    this.drawRope(0, onFork(pose, 0.33, 1.05, HANDLE, AT), there);
    this.drawRope(1, onFork(pose, 0.33, 1.05, -HANDLE, AT), there);
    this.drawRope(2, onBike(pose, -0.16, 0.88, 0, AT), there);
  }
  // the shape is a rope 1 m long that stands up
  drawRope(which, from, there) {
    ALONG.copy(RING).sub(from).multiplyScalar(there);
    const long = Math.max(0.001, ALONG.length());
    M.compose(from, Q.setFromUnitVectors(UP, ALONG.normalize()), OUT.set(there, long, there));
    this.joints.write(JOINT.ropes + which, M);
  }
}
// how far to the side the balloon floats: to the right of the rider, but to the left of him when he is in the right lane
const aside = r => r.z * 0.3 + (r.z > 1 ? -ASIDE : ASIDE);

// The cord. A point of this shape only knows how far out it is; how far along the cord it is, is a matter of its joints.
// The woven pattern is laid out many times along it, each time with a first and a last row of points of its own
function cordShape() {
  const repeats = more(34, 26),
    steps = more(2, 1),
    round = more(8, 5),
    pos = [],
    nor = [],
    uv = [],
    idx = [],
    along = [];
  for (let k = 0; k < repeats; k++)
    for (let i = 0; i <= steps; i++)
      for (let j = 0; j <= round; j++) {
        const a = (j / round) * TAU;
        pos.push(Math.cos(a) * THICK, 0, Math.sin(a) * THICK);
        nor.push(Math.cos(a), 0, Math.sin(a));
        uv.push(j / round, i / steps);
        along.push((k + i / steps) / repeats);
        if (i && j) {
          const here = along.length - 1,
            below = here - round - 1;
          idx.push(below - 1, here, below, below - 1, here - 1, here);
        }
      }
  return hang(shapeOf(pos, uv, idx, nor), i => {
    const s = along[i] * (KNOTS - 1),
      a = Math.min(KNOTS - 2, Math.floor(s));
    return [
      [a, 1 - (s - a)],
      [a + 1, s - a],
    ];
  });
}
const strand = () => new THREE.CylinderGeometry(0.01, 0.01, 1, more(7, 4), 1, true).translate(0, 0.5, 0);

// for working things out, made once
const M = new THREE.Matrix4(),
  N = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  UP = V(0, 1, 0),
  ONE = V(1, 1, 1),
  AT = V(0, 0, 0),
  OUT = V(0, 0, 0);
const KNOT = V(0, 0, 0), // where the cord is tied to the balloon
  RING = V(0, 0, 0), // where the ropes from the bicycle meet
  UPWARD = V(0, 1, 0), // from the bicycle to the balloon
  START = V(0, 0, 0); // the lower end of the cord
const TO = V(1, 0, 0), // straight along the cord, and the two directions across it
  SIDE = V(0, 0, 1),
  OVER = V(0, 1, 0),
  ALONG = V(1, 0, 0), // the same at one point of it
  ACROSS = V(0, 1, 0);
