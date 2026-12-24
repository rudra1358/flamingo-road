/*
  gearrocket.js: the rocket on the carrier of the bicycle. It lies where the sack was, tied down with rope. Its flame is
  made of light (see glows.js), and lights up the road and the back of the bird. In the last second it coughs, then the
  empty tube drops off and stays behind.
*/
import * as THREE from './three.module.min.js';
import { V } from './shapes.js';
import { BIKE, onBike, onBody } from './skeleton.js';
import { ROCKET, ROPE, put, rocket, ropeLoop } from './toolshapes.js';
import { Arrival, Thrown } from './gearparts.js';
import { clamp, smooth, toward } from './sums.js';

const END = V(BIKE.rack[0] - 0.435, BIKE.rack[1] + 0.1, 0), // where the fire comes out
  COUGHS = [1.2, 0.8, 0.45], // seconds before the end. motion.js lets the bicycle jerk at the same moments
  HEAD_START = 3, // r.push is higher than this only with the big rocket of a head start
  FALL = { heavy: 1.7, drag: 0.4, floor: 0.09 }, // how the empty tube falls
  FIRE = [1, 0.5, 0.16],
  GLOW = [1, 0.42, 0.1];

// where the smoke begins, seen from the rider's spot on the road
export const nozzle = (pose, out) => onBike(pose, END.x - 0.03, END.y, 0, out);

export class Rocket {
  static joints = 1;
  constructor(first) {
    this.first = first;
    this.stay = new Arrival(4, 0.5);
    this.tube = new Thrown(1.3); // the empty tube
    this.on = false;
    this.age = 0; // seconds since it was lit
    this.fire = 0;
    this.time = 0;
    this.big = 1;
  }
  parts() {
    // its stick is on the left, because the pole of the flag stands on the right
    const parts = put(rocket(0.2), M.makeRotationX(Math.PI));
    // two ropes, round the tube and the carrier below it
    for (const x of [0.17, 0.4])
      parts.push({ shape: ropeLoop(ROCKET.thick + 0.015, 0.1).translate(x, -0.008, 0), ...ROPE });
    return put(parts, M.makeTranslation(END.x, END.y, 0)).map(part => ({ ...part, joint: this.first }));
  }
  reset(r) {
    this.on = r.has.rocket > 0;
    this.stay.at(this.on);
    this.tube.stop();
    this.fire = 0;
    this.age = this.on ? 1 : 0;
  }
  step(r, dt, pose) {
    const left = r.has.rocket;
    this.time += dt;
    if (left > 0 && !this.on) {
      this.on = true;
      this.age = 0;
      this.tube.stop();
    } else if (left <= 0 && this.on) this.drop(r, pose);
    this.age += dt;
    if (this.on) this.stay.step(left, dt);
    this.tube.step(dt, FALL);

    // how strong the fire is: a burst at first, then steady; it gets weaker, and coughs
    let fire = this.on ? smooth(0.05, 0.14, this.age) * (1 + 0.7 * Math.exp(-this.age * 4)) : 0;
    if (left < COUGHS[0]) {
      fire *= 0.75;
      for (const cough of COUGHS)
        fire *= 1 - 0.92 * smooth(0, 0.03, cough - left) * smooth(0.2, 0.1, cough - left);
    }
    this.fire = toward(this.fire, fire, 45, dt);
    this.big = toward(this.big, r.push > HEAD_START ? 2 : 1, 6, dt);
  }
  // it has burnt out: the rope lets go
  drop(r, pose) {
    this.on = false;
    this.stay.at(false);
    onBike(pose, 0, 0, 0, AT);
    M.compose(AT, pose.bike.turn, ONE);
    const side = r.z > 0 ? -1 : 1; // towards the middle of the road
    // it turns about its own middle from now on
    M.multiply(N.makeTranslation(END.x + ROCKET.long / 2, END.y, 0));
    this.tube.start(r, M, SPEED.set(r.v * 0.8, 0.4, side * 2.2), AXIS.set(0.3 * side, 0.4, 1), 7);
  }
  get shown() {
    return this.stay.shown || this.tube.flying;
  }
  draw(gear, pose, r) {
    if (this.tube.flying) {
      this.tube.matrix(r, M).multiply(N.makeTranslation(-END.x - ROCKET.long / 2, -END.y, 0));
      gear.write(this.first, M);
      return;
    }
    // it lands on the carrier from above, and shivers while it burns
    const k = clamp(this.stay.size, 0, 1.08),
      shiver = gear.still ? 0 : 0.004 * this.fire * Math.sin(this.time * 170);
    M.copy(gear.frame)
      .multiply(N.makeTranslation(BIKE.rack[0], END.y + (1 - k) * 0.5 + shiver, shiver))
      .multiply(N.makeScale(k, k, k))
      .multiply(N.makeTranslation(-BIKE.rack[0], -END.y, 0));
    gear.write(this.first, M);
    onBike(pose, END.x + ROCKET.long / 2, END.y, 0, AT);
    gear.glows.round(AT, 0.9, GLOW, 2 * gear.warning(this.stay.pulse));
    if (this.fire > 0.02) this.drawFire(gear, pose, r.h - r.floor);
  }
  // the flame, and what it lights up. high: how high above the road
  drawFire({ glows, floor, still }, pose, high) {
    const { fire, big, time } = this,
      flicker = still
        ? 1
        : 0.9 + 0.1 * Math.sin(time * 61) * Math.sin(time * 47 + 1) + 0.05 * Math.sin(time * 113),
      bright = fire * flicker,
      long = 1.45 * big * (0.35 + 0.65 * fire) * flicker,
      from = nozzle(pose, FROM),
      along = onBike(pose, END.x - 1, END.y - 0.05, 0, ALONG)
        .sub(from)
        .setLength(long);
    glows.flame(from, along, (0.5 + 0.12 * big) * (0.5 + 0.5 * fire), Math.min(1.2, fire));
    glows.round(from, 0.75 + 0.3 * big, FIRE, 4 * bright);
    glows.round(AT.copy(along).multiplyScalar(0.45).add(from), 1.7 * big, GLOW, 1.3 * bright);
    glows.round(onBody(pose, -0.3, 0.04, 0, AT), 0.6, GLOW, 0.7 * bright); // on the back of the bird
    glows.pool(-1.5, floor + 0.03, 0, 6 * big, 4.2, GLOW, 2.6 * bright * smooth(6, 0.3, high));
  }
}
const M = new THREE.Matrix4(),
  N = new THREE.Matrix4(),
  AT = V(0, 0, 0),
  FROM = V(0, 0, 0),
  ALONG = V(0, 0, 0),
  SPEED = V(0, 0, 0),
  AXIS = V(0, 0, 1),
  ONE = V(1, 1, 1);
