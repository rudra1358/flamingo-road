/*
  gearcarpet.js: the flying carpet. It lies under the wheels, a hand above the road, waves in the wind, and bends into
  the curves. It hangs on rows of joints, three in each row: left edge, middle and right edge.

    it comes      as a roll behind the back wheel, which runs forwards and unrolls. At the end its front tip flicks up
    it goes       after half a minute it rolls up again and stays behind ...
    saved         ... or it takes a blow for the rider, and is torn away, tumbling
*/
import * as THREE from './three.module.min.js';
import { V } from './shapes.js';
import { turned } from './skeleton.js';
import { hang, more, shaded, sheet } from './toolshapes.js';
import { Thrown, blink } from './gearparts.js';
import { Spring, clamp, ease, lerp, smooth } from './sums.js';

const LONG = 2.35,
  WIDE = 1.26,
  START = -1.12, // its back end, counted from the rider
  ROWS = 13,
  UNROLL = 0.36, // seconds
  FRINGE = 0.075,
  CLOTH = 0.018, // how thick one layer of the roll is
  CORE = 0.05, // the hole in the middle of the roll
  GOLD_LIGHT = [1, 0.6, 0.2],
  TORN = { heavy: 0.75, drag: 0.9, floor: 0.3 }; // how it falls when it has been torn away: slowly, it is light

export class Carpet {
  static joints = ROWS * 3 + 1; // the last one is for the roll
  constructor(first) {
    this.first = first;
    this.on = false;
    this.open = 0; // 0: rolled up, 1: flat
    this.t = 0; // seconds since it came, or since it began to leave
    this.time = 0;
    this.speed = 0;
    this.lean = new Spring(2.4, 0.5); // the front end turns into a curve first, the back end follows
    this.late = new Spring(1.5, 0.45);
    this.torn = new Thrown(1.3);
    this.pulse = 0;
  }
  parts() {
    return [this.cloth(), this.fringe(0), this.fringe(1), ...this.roll()];
  }
  // which joints a point hangs on. s: 0 at the back end, 1 at the front, z: -0.5 left, 0.5 right
  weave(s, z) {
    const a = clamp(s, 0, 1) * (ROWS - 1),
      b = clamp(z + 0.5, 0, 1) * 2,
      row = Math.min(ROWS - 2, Math.floor(a)),
      line = Math.min(1, Math.floor(b)),
      u = ease(a - row),
      v = ease(b - line),
      joint = this.first + row * 3 + line;
    return [
      [joint, (1 - u) * (1 - v)],
      [joint + 1, (1 - u) * v],
      [joint + 3, u * (1 - v)],
      [joint + 4, u * v],
    ];
  }
  cloth() {
    const shape = sheet(more(36, 15), more(8, 4), (i, j) => [i * LONG, 0, (j - 0.5) * WIDE], true),
      p = shape.attributes.position;
    hang(shape, i => this.weave(p.getX(i) / LONG, p.getZ(i) / WIDE));
    return { shape, rough: 0.92, spot: 'carpet' };
  }
  // the small tufts at one end of it. end: 0 the back, 1 the front
  fringe(end) {
    const many = more(26, 12),
      half = (WIDE / many) * 0.4,
      x = end * LONG,
      pos = [];
    for (let k = 0; k < many; k++) {
      const z = ((k + 0.5) / many - 0.5) * (WIDE - 0.04),
        tip = x + (end ? 1 : -1) * (FRINGE + 0.02 * (k % 3));
      // a triangle for each of its two sides
      for (const side of [-half, half]) pos.push(x, 0, z + side, x, 0, z - side, tip, -0.006, z + half * 0.3);
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    shape.computeVertexNormals();
    hang(shape, i => this.weave(end, pos[i * 3 + 2] / WIDE));
    return { shape, colour: 0xf0d9a4, rough: 0.95 };
  }
  // the part that is still rolled up: a roll with a radius of 1 m, which draw() makes as thick as it has to be
  roll() {
    const joint = this.first + ROWS * 3,
      round = more(24, 12),
      side = new THREE.CylinderGeometry(1, 1, WIDE, round, 1, true),
      { uv } = side.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), 0.55 + 0.4 * uv.getX(i));
    const parts = [{ shape: side.rotateX(Math.PI / 2), rough: 0.92, spot: 'carpet', joint }];
    for (const end of [0, 1]) {
      const layers = new THREE.RingGeometry(0.2, 1, round, 4)
        .rotateY(end * Math.PI)
        .translate(0, 0, (0.5 - end) * WIDE);
      shaded(layers, p => (Math.round(Math.hypot(p.x, p.y) * 5) % 2 ? 1 : 0.35));
      parts.push({ shape: layers, colour: 0xa8323c, rough: 0.95, joint });
    }
    return parts;
  }

  reset(r) {
    this.on = r.has.carpet > 0;
    this.open = this.on ? 1 : 0;
    this.t = 9;
    this.torn.stop();
    this.lean.set(0);
    this.late.set(0);
  }
  event(name, r) {
    if (name !== 'saved') return;
    this.on = false;
    this.open = 1;
    const side = r.z > 0 ? -1 : 1; // towards the middle of the road, where there is room
    M.makeTranslation(0.1, 0.15, 0);
    this.torn.start(r, M, FORCE.set(r.v * 0.86, 7, side * 6), AXIS.set(0.5 * side, 0.25, 1), 8.5);
  }
  get shown() {
    return this.on || this.open > 0.02 || this.torn.flying;
  }
  step(r, dt) {
    const there = r.has.carpet > 0;
    this.time += dt;
    this.t += dt;
    this.speed = r.v;
    this.pulse = blink(r.has.carpet);
    if (there && !this.on) {
      this.on = true;
      this.torn.stop();
      this.t = this.open = 0;
    } else if (!there && this.on) {
      this.on = false;
      this.t = 0;
    }
    this.torn.step(dt, TORN);
    if (this.torn.flying) return;
    this.open = this.on ? clamp(this.t / UNROLL, 0, 1) : Math.max(0, this.open - dt / 0.3);
    const turn = Math.atan2(r.vz || 0, Math.max(6, r.v));
    this.lean.step(turn, dt);
    this.late.step(turn, dt);
  }

  draw(gear, pose, r) {
    if (this.torn.flying) {
      this.torn.matrix(r, BASE).multiply(N.makeTranslation(-LONG / 2, 0, 0));
      this.drawRows(gear, 0.34);
      gear.hide(this.first + ROWS * 3);
      return;
    }
    this.place(gear, pose, r);
    this.drawRows(gear, 0);
    this.drawRoll(gear);
    const { at } = pose.bike;
    gear.glows.round(AT.set(at.x - 0.1, at.y, at.z), 2.6, GOLD_LIGHT, 1.5 * gear.warning(this.pulse));
  }
  // BASE: its back end, level with the wheels. It never leans so far that its edge would touch the road
  place(gear, pose, r) {
    FORWARD.set(1, 0, 0).applyQuaternion(pose.bike.turn);
    RIGHT.set(0, 0, 1).applyQuaternion(pose.bike.turn);
    const { at } = pose.bike,
      yaw = Math.atan2(FORWARD.z, FORWARD.x),
      pitch = Math.asin(clamp(FORWARD.y, -1, 1)),
      above = Math.max(0.04, at.y + r.h - r.floor), // the road
      most = Math.min(0.5, (above + 0.1) / (WIDE / 2)),
      roll = clamp(Math.asin(clamp(-RIGHT.y, -1, 1)), -most, most),
      behind = this.on ? 0 : this.t * (5 + 16 * this.t); // it is left behind
    turned(TURN, roll, yaw, pitch);
    BASE.compose(AT.set(at.x - behind, Math.max(at.y - 0.03, gear.floor + 0.015), at.z), TURN, ONE);
    BASE.multiply(N.makeTranslation(START, 0, 0));
  }
  // wild: how much the cloth crumples; 0 while it carries the bicycle, whose wheels must not go through it
  drawRows(gear, wild) {
    const open = this.open * LONG,
      since = this.t - UNROLL, // seconds since it lies flat
      flick = this.on && since > 0 ? 0.42 * Math.exp(-since * 5) * Math.cos(since * 17) : 0;
    for (let row = 0; row < ROWS; row++) {
      const s = (row / (ROWS - 1)) * LONG;
      if (s <= open) this.bend(s, wild, flick);
      else ROW.set(open, 0.01, 0, 0, 0, 0); // inside the roll
      for (let line = 0; line < 3; line++) {
        const side = line - 1,
          lift = side ? ROW.edge * (1 + 0.5 * Math.sin(this.time * 6.1 + s * 3.1 + side * 1.3)) : 0;
        turned(TURN, -side * lift * 2.2, ROW.yaw, ROW.pitch);
        M.copy(BASE)
          .multiply(N.compose(AT.set(ROW.x, ROW.y + lift, ROW.z), TURN, ONE))
          .multiply(N.makeTranslation(-s, 0, 0));
        gear.write(this.first + row * 3 + line, M);
      }
    }
  }
  // one row of the part that lies open. s: metres from the back end
  bend(s, wild, flick) {
    const wind = clamp(this.speed / 27, 0.4, 1.3),
      from = s + START, // from the rider
      loose = smooth(0.5, 1.15, Math.abs(from - 0.06)), // the ends wave, the middle carries the wheels
      y = this.height(s, wind, wild, flick);
    ROW.set(
      s * (1 - wild * 0.5),
      y,
      (this.lean.x - this.late.x) * Math.sign(from) * from * from * 0.55,
      Math.atan2(this.height(s + 0.03, wind, wild, flick) - y, 0.03),
      lerp(this.late.x, this.lean.x, s / LONG) * 0.9,
      0.012 + 0.035 * loose * wind + wild * 0.4,
    );
  }
  // waves run along it to the back, and its front tip is bent upwards
  height(s, wind, wild, flick) {
    const from = s + START,
      loose = smooth(0.5, 1.15, Math.abs(from - 0.06)),
      tip = smooth(0.62, 1.25, from);
    return (
      Math.sin(s * 5.2 + this.time * (7 + 9 * wind)) * (0.008 + 0.05 * loose * wind + wild) +
      wild * 0.8 * Math.sin(s * 2.1 + this.time * 9) +
      tip * tip * (0.16 + flick)
    );
  }
  drawRoll(gear) {
    const left = 1 - this.open;
    if (left <= 0) {
      gear.hide(this.first + ROWS * 3);
      return;
    }
    // what is still on the roll has to find room round its core
    const thick = Math.sqrt(CORE * CORE + (left * LONG * CLOTH) / Math.PI) * smooth(0, 0.1, left);
    M.copy(BASE)
      .multiply(N.makeTranslation(this.open * LONG, thick, 0))
      .multiply(N.makeRotationZ((-this.open * LONG) / 0.12))
      .multiply(N.makeScale(thick, thick, 1));
    gear.write(this.first + ROWS * 3, M);
  }
}
// one row of joints: where it is, and how it is turned. edge: how high its two ends are lifted
const ROW = {
  set(x, y, z, pitch, yaw, edge) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.pitch = pitch;
    this.yaw = yaw;
    this.edge = edge;
  },
};
const M = new THREE.Matrix4(),
  N = new THREE.Matrix4(),
  BASE = new THREE.Matrix4(),
  TURN = new THREE.Quaternion(),
  AT = V(0, 0, 0),
  FORWARD = V(1, 0, 0),
  RIGHT = V(0, 0, 1),
  FORCE = V(0, 0, 0),
  AXIS = V(0, 0, 1),
  ONE = V(1, 1, 1);
