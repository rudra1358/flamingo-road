/*
  dogmoves.js: how a dog moves.

  dogrun.js tells a dog where it is and what it is up to. This file works out where every joint is at that moment:

    1. holds    gallop, trot, leap, crouch ...: each one is a small function that says how the body is held, in a
                few numbers (see HOLD). They are mixed with each other, so that every change is soft
    2. paws     a paw that has come down stays exactly where it is on the road until it is lifted again. Then it
                swings to the place where its next step begins
    3. joints   the trunk is bent, and then the legs are folded so that they reach from hips and shoulders to the paws

  Angles are in radians. pitch + lifts the front, yaw + turns to the right, roll + leans to the right.
  x is ahead, y up, z to the right of the dog, counted from the spot on the road below the middle of its trunk.
*/
import * as THREE from './three.module.min.js';
import { V } from './shapes.js';
import { turned } from './skeleton.js';
import { BONE, BONES, JOINTS, TAIL } from './dogskin.js';
import { Spring, TAU, clamp, ease, lerp, smooth, toward } from './sums.js';

const REST = Object.fromEntries(Object.entries(JOINTS).map(([name, at]) => [name, V(...at)]));
const long = (a, b) => REST[a].distanceTo(REST[b]);
const frac = v => v - Math.floor(v);

// ------------------------------------------------------------------ how the body is held
const MIDDLE = V(-0.005, 0.479, 0); // the middle of the trunk
const HOLD = {
  high: MIDDLE.y, // of the middle of the trunk
  pitch: 0,
  roll: 0,
  arch: 0, // the back: + round like a cat's, - hollow
  bend: 0, // + the head and the tail both come round to the right
  headX: 0.368, // where the head meets the neck
  headY: 0.655,
  headZ: 0,
  nod: 0, // the head has its own directions. They do not depend on the trunk: a running dog keeps its head level
  look: 0,
  tilt: 0,
  jaw: 0.2, // 0 shut, 1 wide open
  ears: 0, // 0 up, 1 laid back
  flap: 0, // the tips of the ears, + backwards
  lift: 0.6, // the tail at its root: 0 straight back, 1.57 straight up ...
  curl: 0.4, // ... how much every one of its bones turns further,
  sway: 0, // and to the side
  wide: 1, // how far apart the paws are
};
const KEYS = Object.keys(HOLD),
  OTHER = { ...HOLD };
// Mixes one of the functions below into m. p: its own time. k: how much of it, 0 to 1
function mix(m, hold, p, k) {
  if (k < 0.001) return;
  Object.assign(OTHER, m);
  hold(OTHER, p);
  for (const key of KEYS) m[key] += (OTHER[key] - m[key]) * k;
}

/*
  One round of the gallop, p from 0 to 1:
    0.00   the first hind paw comes down, then the second
    0.20   all paws are in the air, the dog is stretched out
    0.43   the first front paw, then the second
    0.67   in the air again, all four paws gathered under the belly
*/
function gallop(m, p) {
  const c = (n, at) => Math.cos(TAU * n * (p - at)); // a wave with n tops, the first one at "at"
  m.high = 0.446 + 0.02 * c(2, 0.31);
  m.pitch = 0.015 + 0.095 * c(1, 0.27);
  m.arch = 0.14 + 0.4 * c(1, 0.89) + 0.07 * c(2, 0.9);
  m.headX = 0.392 + 0.022 * c(1, 0.36);
  m.headY = 0.588 + 0.016 * c(1, 0.3);
  m.nod = 0.02 - 0.05 * c(1, 0.3);
  m.ears = 0.75 + 0.12 * c(2, 0.45);
  m.flap = 0.35 * c(2, 0.12);
  m.lift = 0.55 + 0.3 * c(1, 0.62);
  m.curl = 0.12 + 0.13 * c(1, 0.86);
  m.sway = 0.1 * c(1, 0.1);
  m.wide = 0.72;
}
// two paws at a time, one in front and the hind one across from it: at 0 and at 0.5
function trot(m, p) {
  const c = (n, at) => Math.cos(TAU * n * (p - at));
  m.high = 0.474 + 0.013 * c(2, 0.36);
  m.pitch = 0.02 + 0.012 * c(2, 0.2);
  m.roll = 0.035 * c(1, 0.1);
  m.bend = 0.06 * c(1, 0.15);
  m.headX = 0.376;
  m.headY = 0.668 + 0.01 * c(2, 0.45);
  m.nod = 0.03 + 0.03 * c(2, 0.3);
  m.ears = 0.12 + 0.06 * c(2, 0.4);
  m.flap = 0.16 * c(2, 0.15);
  m.wide = 0.85;
}
// over something. u: 0 taking off, 1 landing
function leap(m, u) {
  m.high = 0.47;
  m.pitch = 0.36 * Math.cos(Math.PI * u);
  m.arch = -0.12 + 0.34 * Math.sin(Math.PI * u) ** 2;
  m.headX = 0.406;
  m.headY = 0.648 + 0.05 * Math.cos(Math.PI * u);
  m.nod = 0.12 * Math.cos(Math.PI * u) - 0.03;
  m.ears = 0.85 - 0.75 * u;
  m.flap = 0.4 - 0.9 * u;
  m.lift = lerp(0.2, 1.35, u);
  m.curl = lerp(0.05, 0.2, u);
}
// close to the road, under something
function crouch(m) {
  m.high -= 0.085;
  m.headX += 0.045;
  m.headY -= 0.17;
  m.nod -= 0.04;
  m.ears = 1;
  m.lift = 0.1;
}

// ------------------------------------------------------------------ paws
/*
  How a paw swings through the air. [when, x, y, fold]: when from 0 (lifted) to 1 (down again); x and y from the spot
  where it is when the dog stands; fold: how far the wrist or the heel is bent (+ the paw trails behind)
*/
const SWING = {
  gallop: [
    path(
      [0, -0.33, 0, 0.1],
      [0.11, -0.43, 0.07, 0.75],
      [0.27, -0.35, 0.17, 1.65],
      [0.46, -0.12, 0.2, 1.7],
      [0.64, 0.14, 0.215, 0.9],
      [0.8, 0.36, 0.2, 0.1],
      [0.92, 0.38, 0.09, -0.1],
      [1, 0.28, 0, 0],
    ),
    path(
      [0, -0.37, 0, 0.1],
      [0.11, -0.5, 0.08, 0.45],
      [0.24, -0.5, 0.19, 0.8],
      [0.42, -0.24, 0.24, 0.55],
      [0.6, 0.06, 0.17, -0.25],
      [0.78, 0.33, 0.11, -0.35],
      [0.92, 0.38, 0.06, -0.15],
      [1, 0.3, 0, 0],
    ),
  ],
  trot: [
    path(
      [0, -0.2, 0, 0.1],
      [0.2, -0.24, 0.07, 0.9],
      [0.45, -0.07, 0.13, 1.3],
      [0.7, 0.14, 0.12, 0.5],
      [0.88, 0.24, 0.05, -0.05],
      [1, 0.2, 0, 0],
    ),
    path(
      [0, -0.22, 0, 0.1],
      [0.2, -0.26, 0.07, 0.5],
      [0.45, -0.08, 0.11, 0.35],
      [0.7, 0.13, 0.08, -0.2],
      [0.88, 0.23, 0.035, -0.12],
      [1, 0.19, 0, 0],
    ),
  ],
  leap: [
    path(
      [0, 0.06, 0.2, 1.5],
      [0.25, 0.0, 0.22, 2.0],
      [0.5, 0.1, 0.21, 1.5],
      [0.8, 0.3, 0.12, 0.2],
      [1, 0.3, 0, 0],
    ),
    path(
      [0, -0.46, 0.02, 0.4],
      [0.25, -0.44, 0.14, 0.9],
      [0.5, -0.2, 0.2, 0.7],
      [0.8, 0.02, 0.17, -0.1],
      [1, 0.16, 0.12, -0.2],
    ),
  ],
};
// a soft curve through a few points
function path(...points) {
  const slope = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)],
      b = points[Math.min(points.length - 1, i + 1)];
    return p.map((v, k) => (b[k] - a[k]) / (b[0] - a[0]));
  });
  return (u, out) => {
    let i = 0;
    while (i < points.length - 2 && u > points[i + 1][0]) i++;
    const a = points[i],
      b = points[i + 1],
      l = b[0] - a[0],
      t = clamp((u - a[0]) / l, 0, 1),
      t2 = t * t,
      t3 = t2 * t;
    for (let k = 1; k < 4; k++)
      out[k - 1] =
        a[k] * (2 * t3 - 3 * t2 + 1) +
        b[k] * (3 * t2 - 2 * t3) +
        slope[i][k] * l * (t3 - 2 * t2 + t) +
        slope[i + 1][k] * l * (t3 - t2);
    return out;
  };
}
// front right, front left, hind right, hind left: when each one comes down in a round
const LAND = { gallop: [0.43, 0.55, 0.08, 0], trot: [0.5, 0, 0, 0.5] };
// how far the body travels over a paw while it carries, in metres: front, hind
const REACH = { gallop: [0.6, 0.6], trot: [0.4, 0.41] };
const AHEAD = 0.5; // this part of it before the paw is below the hip, the rest behind

// where a paw is in its swing, between trot (run = 0) and gallop (run = 1). small: how big the steps of the trot are
function swingAt(hind, u, run, small) {
  SWING.trot[hind](u, TROT);
  SWING.gallop[hind](u, NOW);
  for (let k = 0; k < 3; k++) NOW[k] = lerp(TROT[k] * small, NOW[k], run);
  return NOW;
}
const TROT = [0, 0, 0],
  NOW = [0, 0, 0],
  LEAP = [0, 0, 0];

class Paw {
  constructor(i, home) {
    this.i = i;
    this.hind = i > 1 ? 1 : 0;
    this.side = i % 2 ? -1 : 1;
    this.home = home; // where it is when the dog stands
    this.at = V(0, 0, 0); // where it is, seen from the dog
    this.fold = 0; // how far the wrist or the heel is bent
    this.down = true; // it is on the road,
    this.x = this.z = 0; // exactly here
    this.load = 1; // the same, but softly: 1 it carries, 0 it swings
    this.due = true; // it is its turn to carry
    this.fromX = this.fromZ = 0; // where it was lifted: metres ahead of its home, and to the right of the dog
  }
}

// ------------------------------------------------------------------ one dog
export class Dog {
  // joints: see skeleton.js. first: the number of this dog's first bone in there. mirror: it leads with the other side
  constructor(joints, first, mirror) {
    this.joints = joints;
    this.first = first;
    this.paws = ['toeR', 'toeL', 'clawR', 'clawL'].map((name, i) => new Paw(i, REST[name]));
    this.order = mirror ? [1, 0, 3, 2] : [0, 1, 2, 3];
    this.hold = { ...HOLD };
    // what it is up to, each from 0 to 1. dogrun.js sets the goals, and they are reached softly. run: gallop, not trot
    this.want = { run: 1, crouch: 0, rear: 0, nose: 0 };
    this.is = { run: 1, crouch: 0, rear: 0, nose: 0, air: 0 };
    this.nose = V(0, 0, 0); // want.nose: the tip of its nose goes here (on the road, like x and z)
    this.noseNod = -0.7; // and this is how far it looks down there
    this.flight = -1; // 0 to 1 while it leaps over something
    this.flown = 0; // the last of these numbers
    this.style = { lift: 0.6, curl: 0.45, run: 0.5 }; // how it carries its tail. run: how much of that is left in a gallop
    this.wag = 0; // how much the tail wags
    this.barks = 9; // seconds since it barked
    this.pant = 1;
    this.eyes = { yaw: 0, pitch: 0 }; // where it looks
    this.cycle = 0; // 0 to 1, how far it is in one round of its steps
    this.time = 0;
    this.turn = new Spring(3, 0.9);
    this.gaze = new Spring(2.2, 0.8);
    this.gazeUp = new Spring(2.2, 0.8);
    this.put(0, 0, 0);
  }
  // here it is, standing still. x, z: on the road, h: how high in the air, v: its speed, spin: how quickly it turns
  put(x, z, yaw = 0) {
    Object.assign(this, { x, z, yaw, h: 0, v: 0, spin: 0 });
    for (const paw of this.paws) {
      paw.down = true;
      paw.at.copy(paw.home);
      this.toRoad(paw, paw.home.x, paw.home.z);
    }
  }
  bark() {
    this.barks = 0;
  }
  // out of sight: every bone shrinks to nothing
  vanish() {
    SCENE.makeScale(0, 0, 0);
    for (let bone = 0; bone < RESTED.length; bone++) this.joints.write(this.first + bone, SCENE);
  }

  // from the dog to the road, and back. behind: seen from where the dog was so many metres ago
  toRoad(out, x, z, behind = 0) {
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    out.x = this.x + c * (x - behind) - s * z;
    out.z = this.z + s * (x - behind) + c * z;
  }
  ahead(x, z) {
    return Math.cos(this.yaw) * (x - this.x) + Math.sin(this.yaw) * (z - this.z);
  }
  aside(x, z) {
    return -Math.sin(this.yaw) * (x - this.x) + Math.cos(this.yaw) * (z - this.z);
  }

  // time goes on. x, z: where it is now; h: how high it is in the air; yaw: where it runs to
  step(x, h, z, yaw, dt) {
    const { is, want } = this,
      flies = this.flight >= 0;
    this.time += dt;
    this.barks += dt;
    this.v = ((x - this.x) * Math.cos(yaw) + (z - this.z) * Math.sin(yaw)) / dt;
    this.spin = toward(this.spin, (yaw - this.yaw) / dt, 14, dt);
    this.x = x;
    this.z = z;
    this.h = h;
    this.yaw = yaw;
    is.run = toward(is.run, want.run, 9, dt);
    is.crouch = toward(is.crouch, want.crouch, 14, dt);
    is.rear = toward(is.rear, want.rear, 13, dt);
    is.nose = toward(is.nose, want.nose, 7, dt);
    is.air = toward(is.air, flies ? 1 : 0, flies ? 26 : 16, dt);
    if (flies) this.flown = this.flight;
    this.turn.step(this.spin, dt);
    this.gaze.step(this.eyes.yaw, dt);
    this.gazeUp.step(this.eyes.pitch, dt);
    this.stride(dt);
  }

  // ---------------------------------------------------------------- paws
  stride(dt) {
    const { run } = this.is,
      speed = Math.abs(this.v),
      // seconds for one round. A gallop: 0.38 at 14 m/s, 0.3 at twice that speed. A trot is slower the slower it goes
      gallops = clamp(0.38 * (13.75 / Math.max(speed, 1)) ** 0.35, 0.27, 0.44),
      time = lerp(lerp(0.5, 0.37, clamp(speed / 7, 0, 1)), gallops, run);
    if (this.flight < 0) this.cycle = frac(this.cycle + dt / time);
    for (const paw of this.paws) {
      const i = this.order[paw.i],
        begins = lerp(LAND.trot[i], LAND.gallop[i], run),
        reach = lerp(REACH.trot[paw.hind], REACH.gallop[paw.hind], run),
        duty = clamp(reach / (Math.max(speed, 0.4) * time), 0.05, 0.62), // the part of the round in which it carries
        q = frac(this.cycle - begins), // how far this paw is in its own round
        ahead = this.v * duty * time * AHEAD; // so far ahead of its home it comes down
      this.touch(paw, q < duty, ahead, this.v * q * time);
      paw.load = toward(paw.load, paw.down ? 1 : 0, 40, dt);
      if (paw.down) {
        paw.at.set(this.ahead(paw.x, paw.z), paw.home.y - this.h, this.aside(paw.x, paw.z));
        paw.fold = 0;
      } else this.swing(paw, clamp((q - duty) / (1 - duty), 0, 1), ahead);
    }
  }
  // Puts a paw down on the road, or lifts it. due: it is its turn to carry. since: metres that the dog has run since then
  touch(paw, due, ahead, since) {
    const { home } = paw,
      busy = this.flight >= 0 || this.is.rear > 0.3,
      carries = due && this.flight < 0 && (paw.hind || this.is.rear <= 0.3);
    if (carries && !paw.down) {
      paw.down = true;
      this.toRoad(paw, home.x + ahead, home.z * this.hold.wide, since);
    } else if (!carries && paw.down) {
      const x = this.ahead(paw.x, paw.z) - home.x,
        z = this.aside(paw.x, paw.z);
      // a dog that stands lifts a paw only when it is in the wrong place, one after the other
      if (busy || Math.abs(this.v) > 0.35 || (paw.due && Math.hypot(x, z - home.z) > 0.05)) {
        paw.down = false;
        paw.fromX = x;
        paw.fromZ = z;
      }
    }
    paw.due = due;
  }
  // A paw in the air. u: 0 just lifted, 1 down again. ahead: so far ahead of its home it will come down
  swing(paw, u, ahead) {
    const { hind, home, at } = paw,
      { run, air } = this.is,
      small = lerp(clamp(Math.abs(this.v) / 3, 0.35, 1), 1, run), // slow steps are low ones
      first = swingAt(hind, 0, run, small)[0],
      last = swingAt(hind, 1, run, small)[0],
      now = swingAt(hind, u, run, small),
      // these curves were drawn for one speed. Their ends are bent to where the paw came from, and to where it has to go
      x = now[0] + (paw.fromX - first) * (1 - ease(Math.min(1, u * 1.6))) + (ahead - last) * ease(u),
      leap = SWING.leap[hind](this.flown, LEAP);
    at.x = home.x + lerp(x, leap[0], air);
    at.y = home.y + lerp(now[1], leap[1], air);
    at.z = lerp(paw.fromZ, home.z * this.hold.wide, ease(Math.min(1, u * 1.4)));
    paw.fold = lerp(now[2], leap[2], air);
  }

  // ---------------------------------------------------------------- the whole body
  // how the body is held right now
  holds() {
    const m = this.hold,
      { style, is, time } = this;
    Object.assign(m, HOLD);
    m.lift = style.lift;
    m.curl = style.curl;
    // standing: it breathes, and shifts its weight
    m.high += 0.003 * Math.sin(time * 9) * this.pant;
    m.roll = 0.015 * Math.sin(time * 1.3);
    mix(m, trot, this.cycle, smooth(0.3, 1.5, Math.abs(this.v)));
    mix(m, gallop, this.cycle, is.run);
    m.lift += style.lift * style.run * is.run;
    m.curl += style.curl * style.run * is.run;
    mix(m, crouch, 0, is.crouch);
    mix(m, leap, this.flown, is.air);
    this.manners(m);
    return m;
  }
  // what comes on top of that: turning, looking, wagging, begging and barking
  manners(m) {
    const { time, turn, barks } = this,
      { rear } = this.is;
    // it leans into a turn, bends round it and looks ahead of it
    m.roll += clamp(turn.x * this.v * 0.012, -0.35, 0.35);
    m.bend += clamp(turn.x * 0.07, -0.4, 0.4);
    m.look += clamp(turn.x * 0.05, -0.4, 0.4) + this.gaze.x;
    m.nod += this.gazeUp.x;
    // wagging goes right through the body
    const wag = Math.sin(time * TAU * 3.1) * this.wag;
    m.sway += 0.75 * wag;
    m.bend += 0.09 * wag;
    // the front goes up, to bark or to beg
    m.pitch += 0.55 * rear;
    m.high += 0.075 * rear;
    m.headX -= 0.13 * rear;
    m.headY += 0.24 * rear;
    // two short barks
    const yap = Math.max(bump(barks, 0.02, 0.16), 0.85 * bump(barks, 0.24, 0.38));
    m.jaw = Math.max(m.jaw + this.pant * (0.18 + 0.06 * Math.sin(time * 21)), 1.05 * yap);
    m.nod += 0.2 * yap;
    m.headX += 0.02 * yap;
    m.headY += 0.012 * yap;
  }

  // writes every bone into the skeleton. ox: the scene begins this far along the road
  place(ox) {
    const m = this.holds();
    turned(Q, 0, this.yaw, 0);
    HOME.compose(P.set(this.x - ox, this.h, this.z), Q, ONE);
    turned(Q, m.roll, 0, m.pitch);
    BELLY.compose(P.set(MIDDLE.x, m.high, 0), Q, ONE).multiply(M.makeTranslation(-MIDDLE.x, -MIDDLE.y, 0));
    hinge(CHEST, BELLY, REST.ribs, 0, m.bend * 0.5, -0.42 * m.arch);
    hinge(RUMP, BELLY, REST.loin, 0, -m.bend * 0.5, 0.58 * m.arch);
    this.write(BONE.belly, BELLY);
    this.write(BONE.chest, CHEST);
    this.write(BONE.rump, RUMP);
    for (const paw of this.paws) {
      RIGHT.set(0, 0, 1).transformDirection(paw.hind ? RUMP : CHEST);
      if (paw.hind) this.hindLeg(paw);
      else this.frontLeg(paw);
    }
    RIGHT.set(0, 0, 1).transformDirection(CHEST);
    this.headAndNeck(m);
    this.mouth(m);
    this.ear(m, 1);
    this.ear(m, -1);
    this.tail(m);
  }

  /*
    A front leg hangs on the shoulder blade, and that is not fixed to the ribs with any joint: it slides over them. So
    first the blade swings with the paw, then the leg folds between shoulder and paw.
  */
  frontLeg(paw) {
    const s = paw.side > 0 ? 'R' : 'L',
      { at } = paw,
      rear = this.is.rear;
    if (rear > 0.01 && !paw.down) {
      // both front paws dangle before the chest
      P.set(0.29, 0.17 + 0.03 * Math.sin(this.time * 17 + paw.i * 2), paw.home.z * 0.8).applyMatrix4(CHEST);
      at.lerp(P, rear);
      paw.fold = lerp(paw.fold, 1.1, rear);
    }
    const top = P.copy(REST['bladeTop' + s]).applyMatrix4(CHEST),
      swings = -(Math.atan2(top.x - at.x, top.y - at.y) + 0.138); // + the paw is ahead
    hinge(M, CHEST, REST['bladeTop' + s], 0, 0, clamp(swings * 0.36, -0.36, 0.42));
    // it rises while it carries: from above one sees the blades go up and down in turn
    M.elements[13] += 0.014 * paw.load - 0.006;
    M.elements[12] += clamp(swings * 0.02, -0.018, 0.018);
    this.write(BONE['blade' + s], M);
    const shoulder = S.copy(REST['shoulder' + s]).applyMatrix4(M);
    this.pawBelow(paw, shoulder, FRONT);
    fold(E, shoulder, W, FRONT.upper, FRONT.lower, -1, paw.side * 0.1);
    this.limb(BONE['arm' + s], shoulder, E);
    this.limb(BONE['fore' + s], E, W);
    this.limb(BONE['palm' + s], W, K);
    this.limb(BONE['paw' + s], K, at);
  }
  hindLeg(paw) {
    const s = paw.side > 0 ? 'R' : 'L',
      hip = S.copy(REST['hip' + s]).applyMatrix4(RUMP);
    this.pawBelow(paw, hip, HIND);
    fold(E, hip, W, HIND.upper, HIND.lower, 1, paw.side * 0.2);
    this.limb(BONE['thigh' + s], hip, E);
    this.limb(BONE['shin' + s], E, W);
    this.limb(BONE['foot' + s], W, K);
    this.limb(BONE['toes' + s], K, paw.at);
  }
  // From the tips of the toes upwards: K, the joint above the toes, and W, the wrist or the heel. top: shoulder or hip
  pawBelow(paw, top, leg) {
    const { at, load } = paw,
      lean = Math.atan2(top.x - at.x, top.y - at.y), // how far the leg leans ahead,
      tilt = leg.rest + leg.follow * lean + paw.fold, // and how far the part between K and W does
      heel = 0.9 * smooth(0.3, 0.85, lean), // at the end of a step the paw rolls off over the toes
      hangs = Math.PI / 2 + tilt - 0.9 + 0.35 * smooth(0, 1.2, paw.fold),
      slope = lerp(hangs, 0.43 + heel, load); // of the toes
    K.set(at.x - Math.cos(slope) * leg.toes, at.y + Math.sin(slope) * leg.toes, at.z);
    W.set(K.x + Math.sin(tilt) * leg.palm, K.y + Math.cos(tilt) * leg.palm, K.z);
    // too far for the leg? Then all of it stretches into one line
    const most = (leg.upper + leg.lower) * 0.995,
      far = W.distanceTo(top);
    if (far <= most) return;
    P.subVectors(top, K).setLength(leg.palm).add(K);
    W.lerp(P, clamp((far - most) / Math.max(far - P.distanceTo(top), 1e-4), 0, 1));
    W.sub(K).setLength(leg.palm).add(K);
    if (W.distanceTo(top) > most) W.sub(top).setLength(most).add(top);
  }

  headAndNeck(m) {
    const root = N.copy(REST.neck).applyMatrix4(CHEST),
      { nose: down } = this.is;
    turned(Q, m.tilt, m.look, m.nod);
    P.set(m.headX, m.headY, m.headZ + m.bend * 0.12);
    if (down > 0.001) {
      // the tip of the nose is where it has to be, so the head is one head's length away from there
      const x = this.ahead(this.nose.x, this.nose.z),
        z = this.aside(this.nose.x, this.nose.z);
      turned(Q2, 0, Math.atan2(z - root.z, Math.max(0.1, x - root.x)), this.noseNod);
      T.copy(REST.snout).sub(REST.skull).multiply(HEADS).applyQuaternion(Q2);
      T.set(x - T.x, this.nose.y - this.h - T.y, z - T.z);
      P.lerp(T, down);
      Q.slerp(Q2, down);
    }
    // the neck is only so long
    const most = (NECK.low + NECK.high) * 0.985;
    if (P.distanceTo(root) > most) P.sub(root).setLength(most).add(root);
    HEAD.compose(P, Q, HEADS).multiply(M.makeTranslation(-REST.skull.x, -REST.skull.y, 0));
    this.write(BONE.head, HEAD);
    fold(T, root, P, NECK.low, NECK.high, 1, 0);
    this.limb(BONE.neckLow, root, T);
    RIGHT.set(0, 0, 1).applyQuaternion(Q);
    this.limb(BONE.neckHigh, T, P);
  }
  mouth(m) {
    // the jaw was drawn open
    hinge(M, HEAD, REST.hinge, 0, 0, 0.3 - 0.52 * m.jaw);
    this.write(BONE.jaw, M);
    const out = smooth(0.15, 0.4, m.jaw);
    hinge(M2, M, REST.tongue, 0, 0, 0.12 * out - 0.1);
    this.write(BONE.tongue, M2);
    hinge(M, M2, REST.tongueBend, 0, 0.25 * out, lerp(1.1, 0.25 * Math.sin(this.time * 21), out));
    this.write(BONE.tongueTip, M);
  }
  // side: 1 right, -1 left
  ear(m, side) {
    const s = side > 0 ? 'R' : 'L',
      back = m.ears + 0.05 * Math.sin(this.time * 2.3 + side),
      droop = side < 0 ? -0.35 : 0; // the tip of the left one hangs over
    hinge(M, HEAD, REST['earRoot' + s], side * (0.12 + 0.5 * back), side * 0.45 * back, 1.05 * back);
    this.write(BONE['earLow' + s], M);
    hinge(M2, M, REST['earBend' + s], 0, 0, m.flap + droop);
    this.write(BONE['earHigh' + s], M2);
  }
  tail(m) {
    let from = RUMP;
    for (let i = 0; i < TAIL; i++) {
      const to = i % 2 ? M2 : M,
        late = Math.cos(i * 0.5) * 0.5; // the tip comes after the root
      hinge(to, from, REST['tail' + i], 0, i ? m.sway * 0.28 * late : m.sway * 0.6, -(i ? m.curl : m.lift));
      this.write(BONE['tail' + i], to);
      from = to;
    }
  }

  // ---------------------------------------------------------------- bones
  // A bone from a to b, seen from the dog. RIGHT: where its right side points, as well as possible
  limb(bone, a, b) {
    const rest = RESTED[bone];
    X.subVectors(b, a);
    const l = X.length() || 1e-4;
    X.divideScalar(l);
    Z.copy(RIGHT).addScaledVector(X, -RIGHT.dot(X)).normalize();
    Y.crossVectors(Z, X);
    LIMB.makeBasis(X.multiplyScalar(l / rest.long), Y, Z).setPosition(a);
    this.write(bone, LIMB.multiply(rest.back));
  }
  write(bone, matrix) {
    this.joints.write(this.first + bone, SCENE.multiplyMatrices(HOME, matrix));
  }
}

const bump = (t, a, b) => (t > a && t < b ? Math.sin((Math.PI * (t - a)) / (b - a)) : 0);

// a part that turns about a joint of the part it hangs on
function hinge(out, from, joint, roll, yaw, pitch) {
  turned(QH, roll, yaw, pitch);
  LOCAL.compose(joint, QH, ONE).multiply(BACK.makeTranslation(-joint.x, -joint.y, -joint.z));
  return out.multiplyMatrices(from, LOCAL);
}
// two bones, l1 and l2 long, from a to b: where the joint between them is. way: 1 like a knee, it points ahead (and upwards
// when the paw is far ahead), -1 like an elbow, it points back. aside: how much of that goes to the side
function fold(out, a, b, l1, l2, way, aside) {
  X.subVectors(b, a);
  const d = clamp(X.length(), Math.abs(l1 - l2) + 0.004, l1 + l2 - 0.0005),
    along = (d * d + l1 * l1 - l2 * l2) / (2 * d),
    off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  X.normalize();
  Z.set(-X.y * way, X.x * way, aside);
  Z.addScaledVector(X, -Z.dot(X)).normalize();
  return out.copy(a).addScaledVector(X, along).addScaledVector(Z, off);
}

// The bones of a front leg and of a hind leg. rest: how the part above the toes leans when the dog stands. follow: how much
// of the leaning of the whole leg it takes over
const FRONT = {
    upper: long('shoulderR', 'elbowR'),
    lower: long('elbowR', 'wristR'),
    palm: long('wristR', 'knuckleR'),
    toes: long('knuckleR', 'toeR'),
    rest: -0.24,
    follow: 0.76,
  },
  HIND = {
    upper: long('hipR', 'kneeR'),
    lower: long('kneeR', 'hockR'),
    palm: long('hockR', 'ballR'),
    toes: long('ballR', 'clawR'),
    rest: -0.14,
    follow: 0.92,
  },
  NECK = { low: long('neck', 'throat'), high: long('throat', 'skull') };
// every bone at rest: how long it is, and the way back from where it is to the middle of the world
const RESTED = Object.values(BONES).map(([from, to]) => {
  const a = REST[from],
    x = REST[to].clone().sub(a),
    l = x.length();
  x.divideScalar(l);
  const z = V(0, 0, 1).addScaledVector(x, -x.z).normalize(),
    y = z.clone().cross(x);
  return { long: l, back: new THREE.Matrix4().makeBasis(x, y, z).setPosition(a).invert() };
});

// made once, used for every picture
const [HOME, BELLY, CHEST, RUMP, HEAD, M, M2, LOCAL, BACK, LIMB, SCENE] = Array.from(
    { length: 11 },
    () => new THREE.Matrix4(),
  ),
  [P, S, E, W, K, T, N, X, Y, Z, RIGHT] = Array.from({ length: 11 }, () => V(0, 0, 0)),
  ONE = V(1, 1, 1),
  HEADS = V(1.12, 1.12, 1.12), // young dogs have big heads
  Q = new THREE.Quaternion(),
  Q2 = new THREE.Quaternion(),
  QH = new THREE.Quaternion();
