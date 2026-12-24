/*
  gearparts.js: what the tools at the bicycle have in common: how they arrive and leave, how they blink at the end, and
  how something flies on by itself when it has come loose.
*/
import * as THREE from './three.module.min.js';
import { V } from './shapes.js';
import { Spring, clamp } from './sums.js';

// While its time runs out, a tool pulses faster and faster. left: seconds. Gives back 0 to 1
const WARN = 2;
export function blink(left) {
  if (left <= 0 || left >= WARN) return 0;
  const t = WARN - left;
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * t * (1.6 + 0.7 * t));
}

// Is a tool there? size goes from 0 to 1 when it arrives, a little too far at first, and back when it leaves
export class Arrival {
  constructor(hz = 3.4, calm = 0.55) {
    this.spring = new Spring(hz, calm);
    this.size = 0;
    this.pulse = 0;
    this.shown = false;
  }
  at(there) {
    this.size = this.spring.set(there ? 1 : 0);
    this.shown = there;
  }
  step(left, dt) {
    this.size = Math.max(0, this.spring.step(left > 0 ? 1 : 0, dt));
    this.shown = left > 0 || this.size > 0.03;
    this.pulse = blink(left);
  }
}

// Something that has come loose. From then on it moves through the world by itself, not with the rider
export class Thrown {
  constructor(lasts) {
    this.lasts = lasts; // seconds until it is out of sight
    this.t = Infinity;
    this.at = V(0, 0, 0); // where it is in the world ...
    this.speed = V(0, 0, 0);
    this.axis = V(0, 0, 1); // ... and the line it tumbles about
    this.spin = 0;
    this.turn = new THREE.Quaternion();
  }
  get flying() {
    return this.t < this.lasts;
  }
  stop() {
    this.t = Infinity;
  }
  // matrix: where it is at this moment, seen from the rider
  start(r, matrix, speed, axis, spin) {
    this.t = 0;
    matrix.decompose(this.at, this.turn, SIZE);
    this.at.add(HERE.set(r.x, r.h, r.z));
    this.speed.copy(speed);
    this.axis.copy(axis).normalize();
    this.spin = spin;
  }
  // heavy: how much of gravity it feels. drag: how quickly the air slows it down. floor: it cannot fall any deeper
  step(dt, { heavy = 1, drag = 0, floor = 0 }) {
    if (!this.flying) return;
    this.t += dt;
    this.speed.multiplyScalar(Math.exp(-drag * dt));
    this.speed.y -= 9.8 * heavy * dt;
    this.at.addScaledVector(this.speed, dt);
    if (this.at.y < floor) {
      this.at.y = floor;
      this.speed.y = Math.abs(this.speed.y) * 0.3;
      this.spin *= 0.6;
    }
    this.turn.premultiply(Q.setFromAxisAngle(this.axis, this.spin * dt));
  }
  // where it is, seen from the rider. It gets small just before it is gone
  matrix(r, out, size = 1) {
    const k = size * clamp((this.lasts - this.t) / 0.25, 0, 1);
    return out.compose(HERE.set(r.x, r.h, r.z).negate().add(this.at), this.turn, SIZE.set(k, k, k));
  }
}
const HERE = V(0, 0, 0),
  SIZE = V(1, 1, 1),
  Q = new THREE.Quaternion();
