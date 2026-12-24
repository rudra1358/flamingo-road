/*
  gearsmall.js: the three small tools at the bicycle: the magnet at the handlebars, the gold flag at the carrier, and
  the springs under the hubs. gear.js explains how a tool works.
*/
import * as THREE from './three.module.min.js';
import { pipe, rounded } from './parts.js';
import { V, rod } from './shapes.js';
import { BIKE, onBike } from './skeleton.js';
import { GOLD, STEEL, coil, hang, magnet, more, put, sheet } from './toolshapes.js';
import { Arrival } from './gearparts.js';
import { Spring, clamp, lerp, smooth, toward } from './sums.js';

const M = new THREE.Matrix4(),
  N = new THREE.Matrix4(),
  AT = V(0, 0, 0);
const RUBBER = { colour: 0x1a1918, rough: 0.9 };

// ------------------------------------------------------------------ the magnet
const RED_LIGHT = [1, 0.12, 0.06],
  RING_LIGHT = [1, 0.42, 0.3];
const ROOT = V(0.365, 0.965, 0), // where its arm is clamped on: about this point it folds and trembles
  MIDDLE = V(0.8, 1.3, 0),
  LEAN = 0.9, // how far its open end is tipped forwards
  WIDE = 0.38,
  FOLDED = 0.6; // how far it is folded down to make room for the ropes of the bungee

export class Magnet {
  static joints = 1;
  constructor(first) {
    this.first = first;
    this.stay = new Arrival(3.2, 0.42);
    this.pull = 0; // it trembles more while it pulls something in
    this.fold = 0;
    this.time = 0;
  }
  parts() {
    const joint = this.first,
      arm = [
        [0.345, 0.965, 0],
        [0.47, 0.985, 0],
        [0.56, 1.06, 0],
        [0.645, 1.16, 0],
      ];
    M.makeTranslation(MIDDLE.x, MIDDLE.y, 0)
      .multiply(N.makeRotationZ(-LEAN))
      .multiply(N.makeRotationY(Math.PI / 2))
      .multiply(N.makeScale(WIDE, WIDE, WIDE));
    return [
      ...put(magnet(), M),
      { shape: pipe(rounded(arm, 0.08, 3), 0.013, more(8, 5)), ...STEEL },
      { shape: rod([0.365, 0.965, -0.035], [0.365, 0.965, 0.035], 0.026, 0.026, more(12, 6)), ...STEEL },
      {
        shape: rod([0.655, 1.172, -0.05], [0.655, 1.172, 0.05], 0.022, 0.022, more(12, 6)),
        ...STEEL,
        rough: 0.35,
      },
    ].map(part => ({ ...part, joint }));
  }
  reset(r) {
    this.stay.at(r.has.magnet > 0);
  }
  step(r, dt) {
    this.stay.step(r.has.magnet, dt);
    if (!this.stay.shown) return;
    this.time += dt;
    let near = 0;
    for (const s of r.world.shrimp) if (!s.gone && s.x - r.x < 15 && s.x > r.x) near++;
    this.pull = toward(this.pull, near ? 1 : 0.35, 8, dt);
    this.fold = toward(this.fold, r.has.bungee > 0 ? FOLDED : 0, 9, dt);
  }
  draw(gear) {
    const { size } = this.stay,
      pulse = gear.warning(this.stay.pulse),
      t = this.time,
      shake = gear.still ? 0 : 0.022 * this.pull;
    // folded down when it arrives, and never quite still
    const pitch = (1 - size) * -1.3 - this.fold + shake * Math.sin(t * 151) + 0.5 * shake * Math.sin(t * 97),
      yaw = shake * Math.sin(t * 127 + 1),
      k = clamp(size, 0, 1.15) * (1 - 0.1 * pulse);
    M.copy(gear.fork)
      .multiply(N.makeTranslation(ROOT.x, ROOT.y, 0))
      .multiply(N.makeRotationZ(pitch))
      .multiply(N.makeRotationY(yaw))
      .multiply(N.makeScale(k, k, k))
      .multiply(N.makeTranslation(-ROOT.x, -ROOT.y, 0));
    gear.write(this.first, M);
    // rings of light run into its open end
    for (let i = 0; i < 3; i++) {
      const u = (t * 1.5 + i / 3) % 1,
        far = lerp(1.3, 0.2, u * u),
        wide = lerp(0.7, 0.27, u);
      N.makeTranslation(MIDDLE.x + Math.sin(LEAN) * far, MIDDLE.y + Math.cos(LEAN) * far, 0)
        .multiply(RING.makeRotationZ(-LEAN))
        .multiply(RING.makeRotationX(Math.PI / 2))
        .multiply(RING.makeScale(wide, wide, wide));
      gear.glows.ring(
        RING.copy(M).multiply(N),
        RING_LIGHT,
        2 * k * smooth(0, 0.3, u) * smooth(1, 0.8, u) * this.pull,
      );
    }
    gear.glows.round(AT.copy(MIDDLE).applyMatrix4(M), 0.9, RED_LIGHT, 2.6 * pulse);
  }
}
const RING = new THREE.Matrix4();

// ------------------------------------------------------------------ the flag for double points
const FOOT = V(-0.745, 0.772, 0.118), // beside the back corner of the carrier, clear of the rocket
  POLE = 1.1,
  FLAG = { wide: 0.3, long: 0.37, pieces: 4 },
  GOLD_LIGHT = [1, 0.62, 0.12];

export class Flag {
  static joints = 2 + FLAG.pieces + 1; // the pole at its foot and at its tip, and the cloth
  constructor(first) {
    this.first = first;
    this.stay = new Arrival(2.6, 0.4);
    this.back = new Spring(2.1, 0.3); // the tip of the whip pole swings: to the back and to the side
    this.side = new Spring(2.1, 0.3);
    this.time = 0;
    this.blow = 0;
  }
  parts() {
    const { first } = this,
      tip = first + 1,
      top = FOOT.y + POLE,
      half = FLAG.wide / 2 + 0.012;
    return [
      this.pole(),
      {
        shape: rod(
          [FOOT.x, FOOT.y - 0.03, FOOT.z],
          [FOOT.x, FOOT.y + 0.03, FOOT.z],
          0.014,
          0.014,
          more(10, 6),
        ),
        ...STEEL,
        joint: first,
      },
      {
        shape: rod([FOOT.x, FOOT.y, 0.066], FOOT.toArray(), 0.008, 0.008, more(8, 4)),
        ...STEEL,
        joint: first,
      },
      // the short bar that the cloth hangs from, and a gold ball on top
      {
        shape: rod([FOOT.x, top, FOOT.z - half], [FOOT.x, top, FOOT.z + half], 0.0055, 0.0055, more(8, 4)),
        ...STEEL,
        joint: tip,
      },
      {
        shape: new THREE.SphereGeometry(0.017, more(12, 6), more(8, 4)).translate(FOOT.x, top + 0.02, FOOT.z),
        ...GOLD,
        joint: tip,
      },
      this.cloth(),
    ];
  }
  // a whip pole: it bends more and more towards its tip
  pole() {
    const pieces = more(8, 5),
      steps = Array.from({ length: pieces + 1 }, (_, i) => i / pieces),
      shape = pipe(
        steps.map(t => [FOOT.x, FOOT.y - 0.04 + (POLE + 0.06) * t, FOOT.z]),
        steps.map(t => lerp(0.0075, 0.0035, t)),
        more(8, 4),
      ),
      { position } = shape.attributes;
    hang(shape, i => {
      const bend = Math.pow(clamp((position.getY(i) - FOOT.y) / POLE, 0, 1), 2);
      return [
        [this.first, 1 - bend],
        [this.first + 1, bend],
      ];
    });
    return { shape, colour: 0xe9e2d2, rough: 0.4, coat: 0.5 };
  }
  // it is wide at the bar and narrow at its lower end, and hangs on a row of joints down its middle
  cloth() {
    const { wide, long, pieces } = FLAG,
      shape = sheet(
        more(12, 5),
        more(4, 2),
        (i, j) => [0, -long * (1 - i), (j - 0.5) * wide * lerp(0.2, 1, i)],
        true,
      ),
      { position, uv } = shape.attributes;
    // the picture is a rectangle, so it is cut to the shape of the flag. The writing can be read from both sides
    for (let i = 0; i < uv.count; i++) {
      const side = i < uv.count / 2 ? 1 : -1;
      uv.setXY(i, (side * position.getZ(i)) / wide + 0.5, 1 + position.getY(i) / long);
    }
    hang(shape, i => {
      const s = clamp((-position.getY(i) / long) * pieces, 0, pieces - 1e-6),
        k = Math.floor(s);
      return [
        [this.first + 2 + k, 1 - (s - k)],
        [this.first + 3 + k, s - k],
      ];
    });
    return { shape, rough: 0.6, coat: 0.25, spot: 'flag' };
  }
  reset(r) {
    this.stay.at(r.has.double > 0);
    this.back.set(0.1);
    this.side.set(0.16);
  }
  event(name) {
    if (name === 'land') this.back.v -= 1.6;
    if (name === 'tool:double') this.back.v += 5;
  }
  step(r, dt, pose) {
    this.stay.step(r.has.double, dt);
    if (!this.stay.shown) return;
    this.time += dt;
    this.blow = clamp(pose.wind, 0, 1.3);
    this.back.step(0.07 + 0.17 * this.blow, dt);
    this.side.step(0.17 - 0.02 * (r.vz || 0), dt);
  }
  draw(gear) {
    const { size } = this.stay,
      pulse = gear.warning(this.stay.pulse),
      { first, blow, time } = this,
      k = clamp(size, 0, 1.1),
      back = this.back.x + (1 - k) * 1.2, // it whips up from behind
      side = this.side.x,
      drop = Math.min(0.5, (back * back + side * side) / (2 * POLE));
    M.copy(gear.frame)
      .multiply(N.makeTranslation(FOOT.x, FOOT.y, FOOT.z))
      .multiply(N.makeScale(k, k, k));
    gear.write(first, BASE.copy(M).multiply(N.makeTranslation(-FOOT.x, -FOOT.y, -FOOT.z)));
    TIP.copy(M)
      .multiply(N.makeTranslation(-back, POLE - drop, side))
      .multiply(N.makeRotationX((side / POLE) * 1.3));
    gear.write(first + 1, BASE.copy(TIP).multiply(N.makeTranslation(-FOOT.x, -FOOT.y - POLE, -FOOT.z)));
    // the cloth: blown to the back, and a wave runs down it
    const { long, pieces } = FLAG,
      shrink = 1 - 0.12 * pulse;
    let x = 0,
      y = 0;
    for (let i = 0; i <= pieces; i++) {
      const wave = Math.sin(time * (9 + 9 * blow) - i * 1.25) * (0.06 + 0.13 * i) * (0.4 + 0.6 * blow),
        angle = -(0.12 + 0.75 * blow + wave);
      BASE.copy(TIP)
        .multiply(N.makeTranslation(x, y, 0))
        .multiply(N.makeRotationZ(angle))
        .multiply(N.makeRotationY(0.16 * Math.sin(time * 7 - i * 0.8)))
        .multiply(N.makeScale(shrink, shrink, shrink))
        .multiply(N.makeTranslation(0, (long * i) / pieces, 0));
      gear.write(first + 2 + i, BASE);
      x += (Math.sin(angle) * long * shrink) / pieces;
      y -= (Math.cos(angle) * long * shrink) / pieces;
    }
    gear.glows.round(AT.set(x / 2, y / 2, 0).applyMatrix4(TIP), 0.75, GOLD_LIGHT, 2.4 * pulse);
  }
}
const BASE = new THREE.Matrix4(),
  TIP = new THREE.Matrix4();

// ------------------------------------------------------------------ the springs
const REST = 0.28, // how long they are on the road: the feet hang just above it
  LONGEST = 0.62, // and in the air
  FLAT = 0.09, // and pressed together
  OUT = 0.135, // how far beside the middle of the wheel they are
  HUB = BIKE.wheel, // how high the hubs are
  WHEELS = [BIKE.back, BIKE.front],
  SKY_LIGHT = [0.35, 0.75, 1];

export class Springs {
  static joints = 4; // for either wheel: the hub, and the feet
  constructor(first) {
    this.first = first;
    this.stay = new Arrival(3.6, 0.45);
    this.long = WHEELS.map(() => new Spring(4.6, 0.2, REST));
  }
  parts() {
    return WHEELS.flatMap((x, wheel) => [-OUT, OUT].flatMap(z => this.one(x, z, this.first + wheel * 2)));
  }
  // one spring: it hangs on the joint of the hub, and its foot on the next one
  one(x, z, hub) {
    const low = HUB - REST,
      foot = hub + 1,
      round = more(14, 8),
      steel = coil({
        turns: 5,
        radius: 0.048,
        wire: 0.0098,
        low: low + 0.012,
        high: HUB - 0.022,
        round: more(12, 7),
        sides: more(6, 4),
      }),
      up = steel.attributes.uv,
      disc = (radius, thick, y) =>
        new THREE.CylinderGeometry(radius, radius, thick, round).translate(x, y + thick / 2, z),
      bolt = z + Math.sign(z) * 0.022;
    hang(steel, i => [
      [hub, up.getY(i)],
      [foot, 1 - up.getY(i)],
    ]);
    return [
      { shape: steel.translate(x, 0, z), ...STEEL },
      { shape: disc(0.062, 0.013, HUB - 0.024), ...STEEL, joint: hub },
      { shape: disc(0.058, 0.012, low), ...STEEL, joint: foot },
      { shape: disc(0.062, 0.013, low - 0.013), ...RUBBER, joint: foot },
      {
        shape: rod([x, HUB - 0.004, z * 0.5], [x, HUB - 0.004, bolt], 0.013, 0.013, more(10, 5)),
        ...STEEL,
        joint: hub,
      },
    ];
  }
  reset(r) {
    this.stay.at(r.has.springs > 0);
    for (const spring of this.long) spring.set(REST);
  }
  event(name, r) {
    if (name === 'jump') for (const spring of this.long) spring.v += 9;
    if (name === 'land') for (const spring of this.long) spring.v -= Math.min(9, 0.75 * r.hit);
  }
  step(r, dt, pose) {
    this.stay.step(r.has.springs, dt);
    if (!this.stay.shown) return;
    const above = r.h - r.floor,
      inAir = above > 0.05 && !r.flying && !pose.carpet,
      shut = Math.max(pose.low || 0, 0); // folded up while the bicycle lies on its side
    for (let i = 0; i < 2; i++) {
      const spring = this.long[i],
        rattle = 0.012 * Math.sin(r.x * (5.1 + i));
      spring.step(lerp(inAir ? LONGEST : REST + rattle, FLAT, shut), dt);
      // no foot goes through the road
      const room = Math.max(FLAT, onBike(pose, WHEELS[i], HUB, 0, AT).y + above - 0.025);
      if (spring.x > room) {
        spring.x = room;
        spring.v = Math.min(spring.v, 0);
      }
      if (spring.x < FLAT) {
        spring.x = FLAT;
        spring.v = Math.abs(spring.v) * 0.4;
      }
    }
  }
  draw(gear) {
    const pulse = gear.warning(this.stay.pulse),
      k = clamp(this.stay.size, 0, 1.1) * (1 - 0.12 * pulse);
    for (let i = 0; i < 2; i++) {
      const x = WHEELS[i],
        joint = this.first + i * 2;
      M.copy(i ? gear.fork : gear.frame)
        .multiply(N.makeTranslation(x, HUB, 0))
        .multiply(N.makeScale(k, k, 0.4 + 0.6 * k))
        .multiply(N.makeTranslation(-x, -HUB, 0));
      gear.write(joint, M);
      gear.write(joint + 1, M.multiply(N.makeTranslation(0, REST - this.long[i].x, 0)));
      gear.glows.round(AT.set(x, HUB - REST / 2, 0).applyMatrix4(M), 0.8, SKY_LIGHT, 2 * pulse);
    }
  }
}
