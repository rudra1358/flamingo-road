/*
  motion.js: the body language. run.js only knows where the rider is. Everything that makes it look alive is worked
  out here: how the bicycle leans and steers, how the hips, the shoulders, the neck and the head follow, what the
  wings and the legs do. No graphics in here: the result is the pose that skeleton.js describes.

  Signs: roll + = the top leans right, yaw + = the nose turns right, pitch + = nose up, steer + = front wheel to the right.

  Three kinds of movement:
    springs   followers with a weight of their own. Every change of speed pushes them: that gives lag, overshoot and settling
    tracks    drawn curves, for poses that have to read well: slide, take-off, landing. The first picture already moves
    kicks     a push on a spring at the very moment a key is taken, so that the next picture shows it
*/
import * as THREE from './three.module.min.js';
import { BIKE, BIRD, newPose, turned } from './skeleton.js';
import { clamp, lerp, ease as soft, TAU } from './sums.js';

const D = Math.PI / 180,
  ease = t => soft(clamp(t, 0, 1)),
  REAR = BIKE.back,
  FRONT = BIKE.front,
  R = BIKE.wheel,
  NECK = BIRD.neck,
  G = Run.G,
  LANE = Run.LANE;
const ALL = new THREE.Quaternion(),
  AXIS = (([x, y]) => [x / Math.hypot(x, y), y / Math.hypot(x, y)])(BIKE.steering.along);
let STEP = 1 / 240; // the length of one small step; step() sets it

// hz: how often a second it would swing, calm: 1 no overshoot, 0.4 lively. most: as far as it can go
class Spring {
  constructor(hz, calm, most = 1e9, at = 0) {
    const w = hz * TAU;
    this.k = w * w;
    this.c = 2 * calm * w;
    this.most = most;
    this.set(at);
  }
  set(x) {
    this.x = x;
    this.v = 0;
    this.g = x;
  }
  to(goal, push = 0) {
    this.v += (this.k * (goal - this.x) - this.c * this.v) * STEP + push;
    this.x += this.v * STEP;
    if (Math.abs(this.x) > this.most) {
      this.x = Math.sign(this.x) * this.most;
      if (this.v * this.x > 0) this.v *= -0.1;
    }
    return this.x;
  }
  chase(goal, know) {
    const gv = (goal - this.g) / STEP;
    this.g = goal;
    this.v += (this.k * (goal - this.x) + this.c * (gv * know - this.v)) * STEP;
    this.x += this.v * STEP;
    return this.x;
  } // know: how much of the goal's own speed it takes over
}
// a smooth curve through [ms, value] keys that never goes past a key. It leaves the first key at full speed
function track(...keys) {
  const n = keys.length,
    X = keys.map(k => k[0]),
    Y = keys.map(k => k[1]),
    d = [],
    m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d[i] = (Y[i + 1] - Y[i]) / (X[i + 1] - X[i]);
  m[0] = 1.6 * d[0];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return t => {
    if (t <= X[0]) return Y[0];
    if (t >= X[n - 1]) return Y[n - 1];
    let i = 0;
    while (t > X[i + 1]) i++;
    const h = X[i + 1] - X[i],
      u = (t - X[i]) / h,
      u2 = u * u,
      u3 = u2 * u;
    return (
      Y[i] * (2 * u3 - 3 * u2 + 1) +
      Y[i + 1] * (3 * u2 - 2 * u3) +
      h * (m[i] * (u3 - 2 * u2 + u) + m[i + 1] * (u3 - u2))
    );
  };
}

// ------------------------------------------------------------------ the slide, for leaning to the right. down: ms since the key
const DOWN = {
  roll: track([0, 0], [33, 16], [67, 36], [100, 52], [140, 62], [200, 58]),
  yaw: track([0, 0], [50, 10], [110, 27], [180, 34], [470, 30]),
  slip: track([0, 0], [50, -0.12], [110, -0.36], [170, -0.5], [470, -0.46]),
  steer: track([0, 0], [35, 12], [110, -24], [180, -28], [470, -22]),
  low: track([0, 0], [100, 1]),
  foot: track([0, 0], [60, 0.5], [120, 1]),
  body: track([0, 0], [60, -0.06], [140, -0.09], [470, -0.07]),
};
// and up again: ms since it began to rise; how much of the pose is left. Below 0 it swings past the middle
const UP = {
  roll: track([0, 1], [70, 0.59], [130, 0.07], [180, -0.12], [250, 0.05], [320, 0]),
  yaw: track([0, 1], [80, 0.42], [150, -0.12], [240, 0]),
  slip: track([0, 1], [90, 0.36], [165, 0]),
  steer: track([0, 1], [80, -0.27], [165, 0]),
  low: track([0, 1], [125, 0]),
  foot: track([0, 1], [130, 0]),
  body: track([0, -0.07], [95, 0.06], [210, 0]),
};
const SLAM = track([0, 0], [17, -8], [50, -18], [90, -20]); // nose down. The rest of a slam is the beginning of the slide, played in the air
// a jump. T: ms since take-off; L: ms left until it lands. In between it holds, however long it flies
const T = {
  pitch: track([0, 0], [17, 7], [33, 13], [67, 21], [110, 21], [200, 13], [330, 2], [420, 0]),
  open: track([0, 0], [40, 0.5], [80, 1]),
  raise: track([0, 0.3], [70, 1.05], [210, -0.45], [340, 0.2], [480, 0.15]),
  body: track([0, 0], [40, -0.02], [110, 0.055], [240, -0.05], [400, -0.075]),
};
const L = {
  pitch: track([0, 7], [80, 5], [170, 1], [260, 0]),
  open: track([0, 0], [32, 0], [96, 0.45], [190, 1]),
  raise: track([0, 0.35], [190, 0.62], [260, 0.3]),
  body: track([0, 0.05], [80, 0.055], [220, -0.02], [300, -0.06]),
};
// one swing of the bungee, by its phase: 0 and 1 at the top, 0.5 at the bottom
const SWING = {
  pitch: track([0, 0], [0.25, -20], [0.42, -13], [0.5, 4], [0.58, 19], [0.75, 17], [1, 0]),
  body: track([0, 0.07], [0.3, 0.03], [0.44, -0.05], [0.5, -0.13], [0.62, -0.04], [0.78, 0], [1, 0.07]),
  head: track([0, 0.02], [0.35, 0.06], [0.5, -0.3], [0.6, -0.1], [0.7, 0.05], [1, 0.02]),
  raise: track([0, 0.2], [0.25, 0.95], [0.44, 0.85], [0.53, -0.6], [0.66, -0.45], [0.85, 0], [1, 0.2]),
  open: track([0, 1], [0.3, 0.9], [0.5, 0.4], [0.6, 0.3], [0.8, 0.8], [1, 1]),
};

export class Motion {
  constructor() {
    this.now = newPose();
    this.whole = null;
    this.reset();
  }
  // a new ride
  reset(r) {
    const S = (hz, calm, most, at) => new Spring(hz, calm, most, at);
    Object.assign(this, {
      alpha: 0,
      wheel: [0, 1],
      sprint: 0,
      rock: 1,
      pedal: 1,
      time: 0,
      vz: 0,
      vy: 0,
      side: -1,
      slide: null,
      slam: null,
      leap: null,
      drop: 0,
      landT: 9,
      bumpT: 9,
      bumpD: 0,
      tripT: 9,
      toolT: 9,
      glideT: 9,
      turnT: 9,
      turnD: 1,
      fly: 0,
      away: 0,
      edgeT: 0,
      jumps: 0,
      trick: null,
      last: '',
      dead: null,
      glance: 0,
      launch: 9,
      lowS: 0,
      ease0: 0,
      wind: 0.3,
      kick: 0,
    });
    this.quiet = !!(r && r.world.calm);
    if (r && !this.quiet && r.t < 0.2) this.launch = 0; // a ride that begins without the title
    this.S = {
      steer: S(11, 0.85),
      knee: S(4.5, 0.7),
      round: S(4.8, 0.73, 0.14),
      yaw: S(8.1, 0.8),
      roll: S(5.3, 0.44),
      pitch: S(9.5, 0.75),
      bz: S(4.2, 0.49, 0.12),
      by: S(3.6, 0.46, 0.14),
      broll: S(3.6, 0.59),
      byaw: S(4.2, 0.72),
      bpitch: S(3.3, 0.66),
      bx: S(2.75, 0.75, 0.2),
      hz: S(2.2, 0.47, 0.36),
      hy: S(2.3, 0.48, 0.34),
      hx: S(2.0, 0.63, 0.3),
      look: S(7.5, 0.9),
      lookY: S(3.6, 0.8),
      hroll: S(2.75, 0.58),
      sink: S(8.1, 0.45, 0.035),
      openL: S(4.8, 0.83),
      openR: S(4.8, 0.83),
      raiseL: S(3.3, 0.54),
      raiseR: S(3.3, 0.54),
      tipL: S(5.5, 0.5),
      tipR: S(5.5, 0.5),
      fan: S(3.0, 0.7),
      tail: S(2.6, 0.37, 0.6),
      tailY: S(2.6, 0.37, 0.6),
      hover: S(2.2, 0.55),
      crolL: S(3.0, 0.5),
    };
  }

  // ---------------------------------------------------------------- something happens: kicks
  event(e, r) {
    const s = this.S,
      d = Math.sign(r.lane * LANE - r.z) || 1;
    if (e === 'turn') {
      s.roll.v += d * 260 * D;
      s.yaw.v += d * 420 * D;
      s.look.v += d * 700 * D;
      s.steer.v += d * 1100 * D;
      this.turnT = 0;
      this.turnD = d;
    } else if (e === 'edge') {
      this.S.hz.v += 1.2 * (r.lane || 1);
      this.S.roll.v += 90 * D * (r.lane || 1);
    } else if (e === 'jump') {
      this.leap = { t: 0 };
      s.by.v -= 1.5;
      if (this.slide && !this.slide.up) this.slide.up = 1e-6;
      this.slam = null;
      this.pickTrick(r);
    } else if (e === 'slide') this.lie(r, 0);
    else if (e === 'slam') {
      this.side = this.pick(r);
      this.slam = { t: 0, from: s.pitch.x };
      this.leap = this.trick = null;
      s.by.v += 1.6;
    } else if (e === 'land') {
      const hard = clamp(r.hit / 10, 0, 2.2) * (this.glideT < 5 ? 0.6 : 1);
      this.landT = 0;
      s.by.v -= 3.6 * hard;
      s.hy.v -= 4.6 * hard;
      s.sink.v += 1.7 * hard;
      s.tail.v -= 14 * hard;
      s.bpitch.v -= 3.5 * hard;
      if (this.slam) this.lie(r, Math.min(0.085, this.slam.t * 0.95));
      this.slam = this.leap = this.trick = null;
      this.hard = hard;
    } else if (e === 'bump') {
      if (r.back) {
        this.bumpT = 0;
        this.bumpD = Math.sign(r.vz || this.vz) || this.turnD;
        s.hz.v += this.bumpD * 5.2;
      } else {
        this.tripT = 0;
        s.hy.v -= 3;
        s.hx.v += 3.2;
      }
    } else if (e === 'tool:rocket') {
      this.toolT = 0;
      s.pitch.v += 230 * D;
      s.bx.v -= 2.4;
      s.hx.v -= 5.5;
      s.hy.v -= 3;
      this.leap = this.slam = this.slide = this.trick = null;
    } else if (e === 'tool:bungee') {
      this.toolT = 0;
      s.by.v -= 2.6;
      s.hy.v -= 5;
      this.leap = this.slam = this.slide = this.trick = null;
    } else if (e === 'end:rocket' || e === 'end:bungee') this.glideT = 0;
    else if (e === 'carpet') {
      s.by.v -= 1.2;
      this.toolT = 0;
    } else if (e === 'saved') {
      this.leap = { t: 0 };
      s.hy.v -= 5;
    } else if (e === 'start' && !r.flying) this.launch = 0;
    else if (e === 'crash' || e === 'caught')
      this.dead = { t: 0, kind: r.over, side: Math.random() < 0.5 ? -1 : 1, v: r.v };
    else if (e === 'revive') {
      this.reset(r);
      this.launch = 9;
      this.leap = { t: 0 };
    }
  }
  pick(r) {
    const to = r.lane * LANE - r.z;
    if (Math.abs(to) > 0.3) return Math.sign(to);
    return r.lane > 0 ? -1 : r.lane < 0 ? 1 : -this.side;
  } // lean where you are going, else into the road, else change sides
  lie(r, t) {
    if (this.slide && !this.slide.up) return;
    if (!this.slam) this.side = this.pick(r);
    this.slide = { t, up: 0 };
    this.leap = null;
  }
  pickTrick(r) {
    this.trick = null;
    const long = (r.vy + Math.sqrt(Math.max(0, r.vy * r.vy + 2 * G * (r.h - r.floor)))) / G;
    this.jumps++;
    if (this.ask) this.trick = { name: this.ask, long, side: this.jumps % 2 ? 1 : -1 };
    else if (long > 0.72 && r.t > 8 && this.jumps % 3 === 0) {
      const can = ['whip', 'star', 'bars']
        .concat(long > 0.95 ? ['flip', 'flip'] : [])
        .filter(k => k !== this.last);
      this.last = can[Math.floor(Math.random() * can.length)];
      this.trick = { name: this.last, long, side: Math.random() < 0.5 ? -1 : 1 };
    }
  }

  // called once for every picture. mode: 'title', 'race' or 'over'
  step(r, dt) {
    if (!(dt > 0)) return this.now;
    const n = Math.max(1, Math.round(dt * 240)),
      vz = r.vz || 0;
    STEP = dt / n;
    if (this.quiet && !r.world.calm && !r.flying) this.launch = 0;
    this.quiet = !!r.world.calm;
    this.dvz = (vz - this.vz) / n;
    this.dvy = r.vy === 0 && this.vy < 0 ? 0 : (r.vy - this.vy) / n;
    this.vz = vz;
    this.vy = r.vy;
    for (let i = 0; i < n; i++) this.tick(r);
    return this.place(r);
  }
  tick(r) {
    const s = this.S,
      dt = STEP,
      v = r.v,
      has = r.has,
      rocket = has.rocket > 0,
      bungee = has.bungee > 0,
      flying = rocket || bungee,
      carpet = has.carpet > 0 && !flying,
      quiet = !!r.world.calm,
      fast = Run.haste(v), // 0 at the start, 1 at the highest speed
      gap = r.lane * LANE - r.z;
    this.ease0 += ((quiet ? 1 : 0) - this.ease0) * 8 * dt;
    const calm = this.ease0;
    for (const k of ['time', 'landT', 'bumpT', 'tripT', 'toolT', 'glideT', 'turnT', 'launch']) this[k] += dt;
    if (this.dead) {
      this.die(r);
      return;
    }
    const air = !flying && r.h > r.floor + 0.03,
      bt = this.bumpT,
      tt = this.tripT,
      sd = this.side;
    // ---- the slide goes down by the time since the key, and up by the time that is left
    let q = null;
    if (this.slide) {
      const o = this.slide;
      o.t += dt;
      if (!o.up && r.duck < 0.11) o.up = 1e-6;
      if (o.up) o.up += dt * (r.vy > 0 ? 2.2 : 1);
      const a = o.t * 1000,
        b = o.up * 1000;
      if (b > 330) this.slide = null;
      else
        q = {
          roll: DOWN.roll(a) * UP.roll(b),
          yaw: DOWN.yaw(a) * UP.yaw(b),
          slip: DOWN.slip(a) * UP.slip(b),
          steer: DOWN.steer(a) * UP.steer(b),
          low: DOWN.low(a) * UP.low(b),
          foot: DOWN.foot(a) * UP.foot(b),
          body: o.up ? UP.body(b) : DOWN.body(a),
        };
    }
    const lying = q && this.slide && !this.slide.up;
    if (this.slam) this.slam.t += dt;
    const sm = this.slam ? this.slam.t * 1000 : 0;
    if (this.slam && !q) {
      const a = Math.min(85, sm * 0.95);
      q = {
        roll: DOWN.roll(a),
        yaw: DOWN.yaw(a),
        slip: DOWN.slip(a),
        steer: DOWN.steer(a),
        low: DOWN.low(a),
        foot: DOWN.foot(a),
        body: 0,
      };
    }
    this.lowS += ((q ? q.low : 0) - this.lowS) * (1 - Math.exp(-dt / 0.014));
    const low = (this.low = this.lowS);
    this.dusty = lying && !air ? 1 : 0;
    // ---- the flight clock: ms since take-off and ms left
    if (this.leap) this.leap.t += dt;
    this.drop = air && !this.leap && !this.slam ? this.drop + dt : 0;
    const up = this.leap ? this.leap.t * 1000 : 0,
      left = air
        ? 1000 *
          (r.glide
            ? (r.h - r.floor) / 9
            : (r.vy + Math.sqrt(Math.max(0, r.vy * r.vy + 2 * G * (r.h - r.floor)))) / G)
        : 0;
    this.fly += ((flying ? 1 : 0) - this.fly) * 6 * dt;
    const soar = rocket ? ease((this.toolT - 0.3) / 0.35) * ease((has.rocket - 0.9) / 0.3) : 0;
    // ---- pedalling
    const busy = Math.min(1, Math.abs(gap) / 1.6),
      free = !air && !lying && !flying && !carpet,
      push = this.launch < 1.1 ? 1 : 0;
    this.sprint += ((free ? (quiet ? 0 : push ? 1 : 0.25 + 0.75 * fast) : 0.6) - this.sprint) * 5 * dt;
    this.pedal += ((free ? 1 - 0.65 * busy : 0) - this.pedal) * 16 * dt;
    this.rock += ((free ? 1 - 0.8 * busy : 0) - this.rock) * 12 * dt;
    const f = quiet
      ? 0.75 * ease(Math.sin(this.time * 0.9) * 2 + 0.6)
      : push
        ? lerp(1.35, 1.75, this.launch)
        : lerp(1.15, 2.0, fast);
    this.alpha += TAU * f * this.pedal * dt;
    if (!free) {
      const goal = lying || this.slam ? (sd > 0 ? 0.1 : Math.PI + 0.1) : Math.PI / 2,
        off = goal - this.alpha;
      this.alpha += (off - TAU * Math.round(off / TAU)) * 14 * dt;
    }
    const a = this.alpha,
      sn = Math.sin(a - 10 * D),
      k = this.rock,
      sp = this.sprint,
      rock = -(lerp(4, 9, sp) + (push ? 5 * ease((1.1 - this.launch) / 0.4) : 0)) * D * sn * k;
    // ---- sideways: the drawn path has round corners, the nose turns in, the bicycle leans, the wheel steers what the nose does
    this.dz = s.round.to(0, -0.3 * this.dvz);
    const y0 = s.yaw.x,
      vz = r.vz || 0,
      pace = v / (r.push || 1),
      soon = vz * gap > 0 ? ease(Math.abs(gap / vz) / Math.min(0.095, 1.1 / Math.abs(vz))) : vz ? 1 : 0;
    s.yaw.to(clamp((air || flying ? 0.42 : 0.7) * Math.atan2(vz, pace) * soon, -32 * D, 32 * D));
    const turn = (s.yaw.x - y0) / dt;
    s.roll.to(clamp(gap * 14, -34, 34) * D);
    let wob = 0,
      shim = 0;
    if (bt < 0.9) {
      wob = -this.bumpD * 41 * D * Math.sin(TAU * 3.3 * bt) * Math.exp(-bt / 0.17);
      shim = -this.bumpD * 20 * D * Math.sin(TAU * 6.5 * bt) * Math.exp(-bt / 0.2);
    }
    if (tt < 1) {
      wob += 9 * D * Math.sin(TAU * 2.6 * tt) * Math.exp(-tt / 0.35);
      shim += 16 * D * Math.sin(TAU * 6 * tt) * Math.exp(-tt / 0.3);
    }
    const swerve = calm * Math.sin(this.time * 1.2);
    this.roll = rock + s.roll.x * (carpet ? 0.6 : 1) + wob + swerve * 5 * D;
    this.yaw = s.yaw.x + calm * Math.cos(this.time * 1.2) * 3 * D;
    this.steer =
      s.steer.to(
        clamp(Math.atan((1.06 * turn) / Math.max(v, 8)), -30 * D, 30 * D) *
          (carpet ? 0.3 : air || flying ? 0.7 : 1),
      ) +
      rock * 0.35 +
      shim +
      (carpet ? 9 * D * Math.sin(this.time * 13) * Math.sin(this.time * 1.7) : 0) +
      swerve * 4 * D;
    this.slip = 0;
    this.lift = 0;
    this.whole = null;
    // ---- nose up and down
    if (flying) {
      const path = Math.atan2(r.vy, v),
        sput = rocket
          ? [1.2, 0.8, 0.45].reduce((m, t) => {
              const e = t - has.rocket;
              return e > 0 ? m - 7 * D * Math.exp(-e / 0.07) : m;
            }, 0)
          : 0;
      s.pitch.to(
        bungee
          ? this.swing(r, 'pitch') * D
          : 0.8 * path + 6 * D * ease((this.toolT - 0.7) / 0.5) + 1.5 * D * Math.sin(this.time * 2.2) + sput,
      );
    } else if (air) {
      const w = ease((300 - left) / 200);
      let p;
      if (this.leap) p = lerp(T.pitch(up), L.pitch(left), w) * D;
      else if (this.slam) p = lerp(this.slam.from, SLAM(sm) * D, ease(sm / 40));
      else if (r.glide) p = lerp(-5, 8, ease((420 - left) / 260)) * D;
      else p = lerp(-lerp(0, 11, ease(this.drop / 0.16)), 5, ease((230 - left) / 170)) * D;
      if (tt < 0.5) p = -16 * D * Math.sin(Math.min(1, tt / 0.24) * Math.PI) + 4 * D * ease(tt / 0.24);
      if (this.leap || this.slam) {
        s.pitch.v = ((p - s.pitch.x) / dt) * 0.2;
        s.pitch.x = p;
      } else s.pitch.to(p);
    } else {
      // both wheels feel the ground. Over an edge the front wheel falls, it does not snap down
      const hr = this.ground(r, REAR);
      let hf = this.ground(r, FRONT);
      this.edgeT = hr - hf > 0.45 ? this.edgeT + dt : 0;
      if (this.edgeT) hf = hr - 0.5 * G * this.edgeT * this.edgeT;
      const on = Math.atan2(hf - hr, FRONT - REAR);
      if (this.edgeT) s.pitch.x = on;
      else {
        s.pitch.to(on);
        this.lift += hr + ((hf - hr) * -REAR) / (FRONT - REAR) - r.h;
      }
    }
    this.pitch = s.pitch.x + (push ? 9 * D * Math.sin(clamp(this.launch / 0.34, 0, 1) * Math.PI) : 0);
    if (push) this.lift += 0.47 * Math.sin(9 * D * Math.sin(clamp(this.launch / 0.34, 0, 1) * Math.PI));
    if (this.leap) this.lift += 0.47 * Math.sin(Math.max(0, this.pitch)) * clamp(1 - up / 260, 0, 1) * 0.55;
    s.hover.to(carpet ? 0.36 + 0.03 * Math.sin(this.time * 2.8) : 0);
    this.lift += s.hover.x;
    this.steer = clamp(this.steer, -38 * D, 38 * D);
    if (q) {
      this.roll = this.roll * (1 - 0.7 * q.low) + sd * q.roll * D;
      this.yaw += sd * q.yaw * D;
      this.slip = sd * q.slip;
      this.steer = this.steer * (1 - q.low) + sd * q.steer * D + 3 * D * Math.sin(this.time * 70) * q.low;
    }
    // ---- the body: the bicycle moves first, the hips follow, then the shoulders
    s.sink.to(0);
    const by = s.by.to(0, -0.16 * clamp(this.dvy, -3, 3)),
      bz = s.bz.to(0, -0.18 * this.dvz);
    const stand = lerp(0, 0.055, sp),
      fwd = lerp(0, 0.11, sp),
      bob = lerp(0.01, 0.026, sp) * Math.cos(2 * (a - 15 * D)) * k,
      surge = lerp(0.008, 0.016, sp) * Math.cos(2 * (a - 60 * D)) * k,
      hopY =
        this.leap && air
          ? lerp(T.body(up), L.body(left), ease((300 - left) / 200))
          : this.drop
            ? 0.05 * ease(this.drop / 0.2)
            : 0;
    s.bx.to(fwd * (1 - soar) + surge - 0.06 * low + 0.02 * soar - (carpet ? 0.05 : 0) - 0.04 * calm);
    const lean = s.roll.x + wob;
    this.body = {
      x: 0.26 + s.bx.x,
      y:
        0.845 +
        stand +
        bob +
        by +
        hopY +
        (q ? q.body : 0) +
        0.05 * soar +
        (bungee ? this.swing(r, 'body') : 0) +
        (carpet ? 0.03 + 0.012 * Math.sin(this.time * 5.6) : 0),
      z:
        bz +
        (rock ? -Math.sin(rock) * 1.185 * 0.72 : 0) +
        lerp(0.01, 0.026, sp) * sn * k -
        Math.sin(lean) * 1.185 * 0.18 -
        sd * 0.05 * low,
    };
    const bodyRoll = s.broll.to(
        0.55 * lean + lerp(1.5, 4, sp) * D * sn * k + (q ? sd * q.roll * D * 0.84 : 0),
      ),
      bodyYaw = s.byaw.to(clamp(gap * 5, -12, 12) * D - lerp(1.5, 4, sp) * D * sn * k);
    s.bpitch.to(
      lerp(12, -4, sp) * D +
        7 * D * calm +
        (air ? this.pitch * 0.45 + (this.leap ? 6 * D : 0) : this.pitch * (flying ? 0.55 : 0.35)) -
        10 * D * low -
        8 * D * soar,
    );
    this.bodyR = { roll: bodyRoll, yaw: bodyYaw, pitch: s.bpitch.x + 1.5 * D * Math.sin(2 * a) * k };
    // ---- the head: still in space, thrust forwards in steps, dragged behind by every push
    const u = (((a / Math.PI + 0.15) % 1) + 1) % 1,
      P = lerp(0.1, 0.06, fast) * k,
      th = P * ((u < 0.62 ? 1 - u / 0.62 : ease((u - 0.62) / 0.38)) - 0.5);
    s.hz.to(0, -0.42 * this.dvz);
    s.hy.to(0, -0.4 * clamp(this.dvy, -3, 3));
    s.hx.to(0);
    // looking round: where we are going, or over the shoulder for the dogs, or at the rocket that has begun to cough
    const back =
      !flying && !air && !low && busy < 0.05 && this.turnT > 0.5 && r.hunt > 0 && !quiet && r.t % 1.7 < 0.42
        ? 1
        : rocket && has.rocket < 1.2 && has.rocket > 0.78
          ? 1
          : 0;
    this.glance += (back - this.glance) * 16 * dt;
    s.look.to(clamp(gap * 13, -30, 30) * D);
    s.hroll.to(0.25 * lean + s.hz.x * 0.5);
    s.lookY.to(
      (air
        ? -8 * D - clamp(r.vy, -9, 9) * 1.2 * D
        : bungee
          ? -clamp(r.vy, -10, 10) * 2.2 * D - 12 * D
          : rocket
            ? -6 * D * soar
            : 0) -
        5 * D,
    );
    this.headGoal = {
      up: [
        (lerp(0.17, 0.52, sp) - 0.05 * calm - 0.32 * this.glance) * NECK,
        (lerp(0.74, 0.57, sp) + 0.08 * calm) * NECK + (bungee ? this.swing(r, 'head') : 0),
      ],
      th,
      low,
      stretch: soar,
    };
    this.head = {
      yaw:
        s.look.x * 0.85 +
        bodyYaw * 0.3 -
        (q ? sd * q.yaw * D * 0.7 * low : 0) +
        this.glance * 2.5 * this.turnD,
      pitch: s.lookY.x + th * 0.9,
      roll: s.hroll.x * (1 - low) + bodyRoll * 0.35 * low,
      open:
        bt < 0.3 ||
        tt < 0.3 ||
        (rocket && (this.toolT < 0.5 || has.rocket < 1.2)) ||
        this.trick ||
        (bungee && this.toolT < 0.9)
          ? 1
          : 0,
      shut: bt < 0.12 || this.landT < 0.07,
    };
    // ---- wings: on the bars; one beat in a jump; a parachute in a fall; for balance on the carpet
    let o = 0,
      raise = 0,
      tip = 0;
    if (this.leap && air) {
      o = Math.min(T.open(up), L.open(left));
      raise = lerp(T.raise(up), L.raise(left), ease((260 - left) / 120));
    } else if (air && !low) {
      o = ease(this.drop / 0.14) * (r.glide ? 1 : ease((left - 30) / 90));
      raise = r.glide
        ? lerp(
            0.35 + 0.06 * Math.sin(this.time * 7),
            0.45 + 0.55 * Math.sin(this.time * 31),
            ease((380 - left) / 150),
          )
        : 0.45 + 0.12 * Math.sin(this.time * 9);
      if (r.glide) o *= ease((left - 30) / 90);
    } else if (rocket) {
      o = soar;
      const c = this.toolT;
      raise =
        c < 1.15
          ? 0.25 + 0.75 * Math.sin(TAU * 2.6 * (c - 0.3)) * ease((c - 0.3) / 0.1) * ease((1.15 - c) / 0.2)
          : 0.2 + 0.09 * Math.sin(TAU * 0.55 * c);
      tip = -s.roll.x * 0.55;
    } else if (bungee) {
      o = this.swing(r, 'open');
      raise = this.swing(r, 'raise');
    } else if (carpet) {
      o = 0.8 * ease(this.toolT / 0.25);
      raise = 0.22 + 0.05 * Math.sin(this.time * 5.6);
      tip = -s.roll.x * 1.1;
    }
    const flick = clamp(Math.abs(r.vz || 0) / 20, 0, 1) * 0.1;
    s.openL.to(
      o + flick * (gap < 0 ? 0 : 1) + (bt < 0.45 && this.bumpD > 0 ? 0.75 : 0) + (tt < 0.4 ? 0.6 : 0),
    );
    s.openR.to(
      o + flick * (gap > 0 ? 0 : 1) + (bt < 0.45 && this.bumpD < 0 ? 0.75 : 0) + (tt < 0.4 ? 0.6 : 0),
    );
    const sh = bt < 0.45 || tt < 0.4 ? 0.5 : 0;
    s.raiseL.to(raise + sh + tip);
    s.raiseR.to(raise + sh - tip);
    this.wings = [
      { open: clamp(s.openR.x, 0, 1), up: s.raiseR.x, tip: s.tipR.to(s.raiseR.x), rise: s.raiseR.v },
      { open: clamp(s.openL.x, 0, 1), up: s.raiseL.x, tip: s.tipL.to(s.raiseL.x), rise: s.raiseL.v },
    ];
    // ---- legs: on the pedals, one out on the road in a slide, both trailing behind on the rocket
    this.foot = [q && sd > 0 ? q.foot : 0, q && sd < 0 ? q.foot : 0];
    {
      const o = s.knee.to(clamp(gap, -1, 1) * 0.1);
      this.kneeOut = [Math.max(0, o), Math.max(0, -o)];
    }
    s.tail.to(0);
    s.tailY.to(-bodyYaw * 1.2 - s.bz.x * 2.5 + Math.sin(a + 1) * 0.1 * k);
    s.fan.to(
      low * 0.8 +
        (r.glide ? 0.5 : 0) +
        (air && left < 240 && !this.slam ? 0.9 : 0) +
        (this.leap && up < 220 ? 0.6 : 0) +
        (bt < 0.45 || tt < 0.4 ? 0.8 : 0),
    );
    this.tail = { pitch: s.tail.x * 0.06 + 0.05 * Math.cos(2 * a) * k, yaw: s.tailY.x, fan: s.fan.x };
    this.wind += (clamp(Math.hypot(v, r.vy, vz) / 30, 0.1, 1.3) - this.wind) * 5 * dt;
    for (let i = 0; i < 2; i++)
      this.wheel[i] += ((air || flying ? v * 0.98 : carpet ? 0 : v * (lying && !i ? 0.15 : 1)) * dt) / R;
    this.sink = s.sink.x;
    if (this.trick && air) this.show(up, left);
    this.carpet =
      carpet || s.hover.x > 0.02
        ? { y: s.hover.x - 0.03, roll: s.crolL.to(s.roll.x * 0.95), yaw: this.yaw * 1.1 }
        : null;
  }
  ground(r, dx) {
    let y = 0;
    for (const t of r.world.things) {
      if (
        (t.is !== 'block' && t.is !== 'car' && t.is !== 'ramp') ||
        t.gone ||
        Math.abs(r.z - t.lane * LANE) > 1.3
      )
        continue;
      const d = r.x + dx - Run.at(t, r.x);
      if (d < 0 || d > t.len + 0.55) continue;
      const top = t.is === 'ramp' ? Run.ROOF * clamp(d / t.len, 0, 1) : t.top;
      if (r.h >= top - 0.6 && top > y) y = top;
    }
    return y;
  }
  swing(r, what) {
    const t = r.hook ? r.hook.t : 0,
      n = (t - Run.RISE) / Run.PERIOD;
    if (n < 0) {
      const e = t / Run.RISE;
      return {
        pitch: 26 * Math.sin(Math.PI * Math.min(1, e * 1.1)) * (1 - e * 0.3),
        body: -0.12 * Math.sin(Math.PI * Math.min(1, e * 1.6)) + 0.07 * ease(e * 2 - 1),
        head: -0.22 * Math.sin(Math.PI * Math.min(1, e * 1.7)),
        raise: lerp(-0.7, 0.2, ease(e)),
        open: lerp(0, 1, ease(e * 1.6 - 0.5)),
      }[what];
    }
    return SWING[what](n - Math.floor(n));
  }
  // a small trick between take-off and landing. on: 0 to 1 and back
  show(up, left) {
    const t = this.trick,
      n = t.name,
      w = clamp((up - 90) / Math.max(1, t.long * 1000 - 200), 0, 1),
      on = Math.sin(Math.PI * w) ** 0.8 * (left > 80 ? 1 : 0),
      sd = t.side;
    if (n === 'whip') {
      this.roll += sd * 38 * D * on;
      this.yaw += sd * 30 * D * on;
      this.steer -= sd * 26 * D * on;
      this.body.z -= sd * 0.1 * on;
      this.bodyR.roll -= sd * 14 * D * on;
      this.head.roll -= sd * 6 * D * on;
      this.head.yaw -= sd * 14 * D * on;
    } else if (n === 'star') {
      this.kick = on;
      this.body.y += 0.05 * on;
      this.bodyR.pitch += 14 * D * on;
    } else if (n === 'bars') this.steer += sd * TAU * ease((w - 0.18) / 0.42);
    else if (n === 'flip')
      this.whole = { pitch: TAU * ease((up - 90) / Math.max(1, t.long * 1000 - 190)), y: 0.95 };
    this.kick = n === 'star' ? on : 0;
  }

  // ---------------------------------------------------------------- the end of the ride, drawn by hand: it has to be funny and clear, not correct
  die(r) {
    const o = this.dead,
      dt = STEP;
    o.t += dt;
    const t = o.t * 1000,
      sd = o.side,
      s = this.S;
    if (!o.P) {
      o.P = this.last3 || [-0.14, 1.19, 0];
      o.pitch = this.bodyR.pitch;
      o.bike = [this.roll, this.pitch, this.yaw, this.steer];
      o.low = r.world.things.some(
        q => q.is === 'low' && Math.abs(Run.at(q, r.x) - r.x) < 3 && Math.abs(q.lane * LANE - r.z) < 1.3,
      );
      o.head = this.head3 || [0.4, 1.9, 0];
    }
    const X = o.kind === 'dogs' ? DOGS : o.low ? FLIP : WALL,
      was = 1 - ease(t / 120),
      P = o.P;
    this.low = 0;
    this.carpet = null;
    this.trick = null;
    this.whole = null;
    this.slip = 0;
    this.sink = s.sink.to(0, t < 5 ? 1.2 : 0);
    this.pitch = o.bike[1] * was + X.bikePitch(t) * D;
    this.roll = o.bike[0] * was + sd * X.bikeRoll(t) * D;
    this.yaw = o.bike[2] * was + sd * X.bikeYaw(t) * D;
    this.steer = o.bike[3] * was + sd * X.steer(t) * D;
    const c = Math.cos(this.pitch),
      n = Math.sin(this.pitch),
      hx = FRONT,
      hy = R;
    this.shiftX = X.bikeX(t) + hx - (hx * c - hy * n);
    this.lift = Math.max(0, hy - (hx * n + hy * c)) + X.bikeY(t);
    for (let i = 0; i < 2; i++) this.wheel[i] += ((i ? 0 : o.v * Math.exp(-o.t / 0.5)) * dt) / R;
    const flail = X === FLIP ? ease((620 - t) / 100) : X === DOGS ? ease((t - 60) / 80) : 0,
      paddle = X === DOGS ? 0.11 * ease((t - 250) / 200) : 0,
      daze = ease((t - X.sits) / 250);
    this.bodyAt = [
      lerp(X.x(t), P[0], was),
      lerp(X.y(t), P[1], ease(1 - t / 60)),
      lerp(sd * -X.z(t), P[2], was),
    ];
    this.bodyR = {
      roll: sd * X.roll(t) * D,
      yaw: sd * X.yaw(t) * D,
      pitch: lerp(X.pitch(t) * D, o.pitch, ease(1 - t / 60)),
    };
    const w = this.time * TAU * 1.5;
    this.headAt = [
      X.hx(t) + 0.06 * daze * Math.cos(w),
      X.hy(t) + 0.02 * daze * Math.sin(w * 2),
      sd * -X.hz(t) + 0.08 * daze * Math.sin(w),
    ];
    this.head = {
      yaw: sd * X.look(t) * D + 0.5 * daze * Math.sin(w + 1),
      pitch: X.headPitch(t) * D,
      roll: sd * X.headRoll(t) * D + 0.25 * daze * Math.sin(w),
      open: t < X.sits + 500 ? 1 : 0,
      shut: (t > 100 && t < X.sits) || (t > X.sits + 700 && t % 1300 < 120),
    };
    const beat = TAU * (X === DOGS ? 7 : 9),
      up = X.raise(t) + flail * 0.7 * Math.sin(this.time * beat);
    this.wings = [1, -1].map(g => ({
      open: X.open(t),
      up: up + 0.05 * g,
      tip: X.raise(t) + flail * 0.7 * Math.sin(this.time * beat - 0.9),
      rise: flail * 9 * Math.cos(this.time * beat),
    }));
    this.footAt = [1, -1].map(g => [
      this.bodyAt[0] + X.fx(t) + g * paddle * Math.sin(this.time * TAU * 2.6),
      Math.max(0.03, this.bodyAt[1] + X.fy(t)),
      this.bodyAt[2] + g * X.fz(t),
    ]);
    this.kneeOut = [0.05, 0.05];
    this.tail = { pitch: 0, yaw: 0, fan: X === DOGS ? 1 : 0.3 };
    this.wind *= Math.exp(-3 * dt);
  }

  // ---------------------------------------------------------------- from numbers to places
  place(r) {
    const s = this.S,
      dead = !!this.dead,
      sd = this.side,
      cr = Math.cos(this.roll),
      sr = Math.sin(this.roll),
      cp = Math.cos(this.pitch),
      sp = Math.sin(this.pitch),
      dx = dead ? this.shiftX || 0 : 0,
      dz = dead ? 0 : this.dz || 0;
    // bike: where a point of the bicycle is; it is given as if the bicycle stood straight. fork: the same for what turns with the handlebars
    const bike = (x, y, z) => {
      const y1 = y * cr - z * sr,
        z1 = y * sr + z * cr;
      return [x * cp - y1 * sp + dx, x * sp + y1 * cp + this.lift - this.sink, z1 + this.slip + dz];
    };
    const [qx, qy] = BIKE.steering.through,
      [ax, ay] = AXIS,
      cs = Math.cos(this.steer),
      ss = -Math.sin(this.steer);
    const fork = (x, y, z) => {
      const u = x - qx,
        v = y - qy,
        l = u * ax + v * ay,
        ux = u - l * ax,
        uy = v - l * ay;
      return bike(
        qx + l * ax + ux * cs + ay * z * ss,
        qy + l * ay + uy * cs - ax * z * ss,
        z * cs + (ax * uy - ay * ux) * ss,
      );
    };
    // the body has its own axes. turn: a direction, at: a point
    const b = this.body,
      q = this.bodyR,
      C = dead ? this.bodyAt : bike(b.x + REAR, b.y + R, 0);
    if (!dead) {
      C[2] += b.z;
      C[1] += this.sink * 0.5;
    }
    const cy = Math.cos(q.yaw),
      sy = Math.sin(q.yaw),
      cz = Math.cos(q.pitch),
      sz = Math.sin(q.pitch),
      cx = Math.cos(q.roll),
      sx = Math.sin(q.roll);
    const turn = (x, y, z) => {
        const y1 = y * cx - z * sx,
          z1 = y * sx + z * cx,
          x2 = x * cz - y1 * sz;
        return [x2 * cy - z1 * sy, x * sz + y1 * cz, x2 * sy + z1 * cy];
      },
      at = (x, y, z) => {
        const w = turn(x, y, z);
        return [C[0] + w[0], C[1] + w[1], C[2] + w[2]];
      };

    // the legs are only so long: when a foot is on the lower pedal the hips come down to it, and no bone is ever stretched
    const long = (BIRD.thigh + BIRD.shin) * 0.985,
      pedals = [0, 1].map(i => {
        const a = this.alpha + i * Math.PI;
        return bike(
          BIKE.pedals[0] + Math.sin(a) * BIKE.crank,
          BIKE.pedals[1] + Math.cos(a) * BIKE.crank + BIRD.sole,
          (i ? -1 : 1) * BIKE.tread,
        );
      });
    if (!dead) {
      let drop = 0;
      pedals.forEach((f, i) => {
        const h = at(BIRD.hip[0], BIRD.hip[1], (i ? -1 : 1) * BIRD.hip[2]),
          x = f[0] - h[0],
          z = f[2] - h[2],
          more = h[1] - f[1] - Math.sqrt(Math.max(0, long * long - x * x - z * z));
        drop += ((1 - Math.max(this.foot[i], this.kick || 0)) * Math.log(1 + Math.exp(more * 160))) / 160;
      });
      C[1] -= drop;
    }

    // neck and head. The head starts from where the neck would begin if the bicycle did not rock or bounce: that keeps it still
    const n0 = at(...BIRD.chest),
      g = this.headGoal;
    let hx,
      hy,
      hz,
      low = 0;
    if (dead) [hx, hy, hz] = this.headAt;
    else {
      const lean = s.roll.x,
        high = r.h > r.floor + 0.03 || this.fly > 0.5,
        base = [
          BIRD.sits[0] + s.bx.x + 0.235,
          BIRD.sits[1] + 0.055 * this.sprint + 0.13 + this.lift + s.by.x * 0.35,
          C[2] * 0.55 + n0[2] * 0.15,
        ];
      const { stretch } = g;
      low = g.low;
      hx = base[0] + (n0[0] - base[0]) * 0.55 + g.up[0] + g.th + s.hx.x;
      hy = base[1] + g.up[1] + s.hy.x + (n0[1] - base[1]) * (high ? 0.6 : 0.5);
      hz = base[2] + s.hz.x + Math.sin(lean) * 0.3 + 0.13 * this.glance * this.turnD;
      const go = (x, y, z, w) => {
        hx = lerp(hx, x, w);
        hy = lerp(hy, y, w);
        hz = lerp(hz, z, w);
      };
      if (low > 0)
        go(
          n0[0] + 0.82 * NECK,
          Math.max(0.5, n0[1] + 0.05) + 0.02 * Math.sin(this.time * 60),
          n0[2] - sd * 0.24 * NECK,
          ease(low),
        );
      if (stretch > 0) {
        const e = Math.atan2(r.vy, r.v) * 0.6 + 0.62 + 0.03 * Math.sin(this.time * 7);
        go(
          n0[0] + 0.9 * NECK * Math.cos(e) + s.hx.x * 0.4,
          n0[1] + 0.9 * NECK * Math.sin(e) + s.hy.x * 0.6,
          n0[2] + s.hz.x + Math.sin(lean) * 0.25,
          stretch,
        );
      }
    }
    const h = this.head,
      nx = BIRD.nape[0] * Math.cos(h.pitch) - BIRD.nape[1] * Math.sin(h.pitch),
      nape = [
        nx * Math.cos(h.yaw),
        BIRD.nape[0] * Math.sin(h.pitch) + BIRD.nape[1] * Math.cos(h.pitch),
        nx * Math.sin(h.yaw),
      ];
    let e = [hx + nape[0] - n0[0], hy + nape[1] - n0[1], hz + nape[2] - n0[2]];
    const far = Math.hypot(...e) / NECK,
      fit = far > 0.84 ? (0.84 + 0.115 * Math.tanh((far - 0.84) / 0.115)) / far : far < 0.44 ? 0.44 / far : 1;
    e = e.map((v, k) => n0[k] + v * fit);
    [hx, hy, hz] = e.map((v, k) => v - nape[k]);
    const neck = curve(
      n0,
      e,
      q.pitch + lerp(0.42, 0.2, low),
      h.pitch + lerp(0.4, 0.12, low) + 1.9 * (dead ? 0 : this.glance),
      Math.sin(q.roll) * lerp(0.75, 0.3, low) * NECK,
      Math.sin(h.roll) * 0.4 * NECK,
      this,
    );

    const legs = [0, 1].map(i => {
      const g = i ? -1 : 1,
        hip = at(BIRD.hip[0], BIRD.hip[1], g * BIRD.hip[2]);
      let foot = pedals[i],
        tip = this.pitch + 0.16 * Math.cos(this.alpha + i * Math.PI - 2.6),
        out = 0;
      const move = (to, w, tipTo, hop = 0) => {
        foot = [
          lerp(foot[0], to[0], w),
          lerp(foot[1], to[1], w) + hop * Math.sin(Math.PI * w),
          lerp(foot[2], to[2], w),
        ];
        tip = lerp(tip, tipTo, w);
        out = Math.max(out, w);
      };
      if (dead) move(this.footAt[i], ease(this.dead.t / 0.09), 0.6);
      else {
        if (this.foot[i] > 0) move([0.36, BIRD.sole + 0.007, C[2] + g * 0.34], this.foot[i], 0.25, 0.1);
        if (this.kick > 0) move(bike(-0.13, 0.46, g * 0.52), ease(this.kick), 0.3);
      }
      const d = foot.map((v, k) => v - hip[k]),
        m = Math.hypot(...d);
      if (m > long) foot = hip.map((v, k) => v + (d[k] * long) / m);
      return {
        hip,
        foot,
        tip,
        on: 1 - out,
        knee: joint(hip, foot, BIRD.thigh, BIRD.shin, [
          -0.9,
          0.15,
          g * (0.2 + this.kneeOut[i] * 7 + out * 0.5),
        ]),
      };
    });

    const wings = [0, 1].map(i => {
      const g = i ? -1 : 1,
        w = this.wings[i],
        [x, y, z] = BIRD.shoulder,
        S = at(x, y, g * z),
        lies = p => at(x + p[0], y + p[1], g * (z + p[2]));
      let E = lies(BIRD.elbow),
        W = lies(BIRD.wrist),
        H;
      if (dead)
        H = lies([BIRD.wrist[0] - BIRD.hand * 0.99, BIRD.wrist[1] + 0.04, BIRD.wrist[2] - 0.01]); // after a crash: folded, along the flank
      else {
        // folded, the hand on the handlebars: the wrist gives way
        H = fork(BIKE.grip[0], BIKE.grip[1], g * BIKE.grip[2]);
        const pull = (p, c, len) => {
            const d = p.map((v, k) => v - c[k]),
              m = Math.hypot(...d) || 1;
            return c.map((v, k) => v + (d[k] * len) / m);
          },
          reach = (BIRD.arm + BIRD.fore) * 0.99;
        for (let n = 0; n < 4; n++) {
          W = pull(W, H, BIRD.hand);
          const m = Math.hypot(W[0] - S[0], W[1] - S[1], W[2] - S[2]);
          if (m > reach) W = pull(W, S, reach);
          else if (m < 0.09) W = pull(W, S, 0.09);
        }
        E = joint(S, W, BIRD.arm, BIRD.fore, turn(BIRD.elbow[0], BIRD.elbow[1], g * BIRD.elbow[2]));
      }
      // spread: every bone turns from where it lies to where it points in the open wing. The hand comes a little later than the arm, and folds back on the way up
      const o = ease((w.open - 0.12) / 0.88),
        up = w.up,
        tip = w.tip,
        rise = clamp(w.rise / 9, 0, 1),
        D3 = [
          [-0.22, up, 0],
          [0.3, up + 0.08, 0],
          [-0.12 - 0.8 * rise, tip + 0.04, 0],
        ].map(([fwd, a]) => {
          const v = turn(fwd, Math.sin(a), g * Math.cos(a)),
            m = Math.hypot(...v);
          return v.map(k => k / m);
        });
      const bone = (from, a, b, len, to) => {
        const d = a.map((v, k) => b[k] - v),
          m = Math.hypot(...d) || 1,
          w = d.map((v, k) => (v / m) * (1 - o) + to[k] * o),
          n = Math.hypot(...w) || 1;
        return from.map((v, k) => v + (w[k] / n) * len);
      };
      const E1 = bone(S, S, E, BIRD.arm, D3[0]),
        W1 = bone(E1, E, W, BIRD.fore, D3[1]),
        H1 = bone(W1, W, H, BIRD.hand, D3[2]);
      return { S, E: E1, W: W1, H: H1, open: w.open < 0.12 ? 0 : w.open, up };
    });
    if (!dead) {
      this.last3 = [...C];
      this.head3 = [hx, hy, hz];
    }

    // all of this was worked out as if the rider went straight ahead. Now the whole rider turns: to the side, and over in a somersault
    const P = this.now,
      w = this.whole,
      flip = w ? w.pitch : 0,
      mid = w ? w.y : 0,
      c1 = Math.cos(flip),
      s1 = Math.sin(flip),
      yaw = dead ? 0 : this.yaw,
      c2 = Math.cos(yaw),
      s2 = Math.sin(yaw);
    const put = (v, p) => {
        const x = p[0],
          y = p[1] - mid,
          x1 = x * c1 - y * s1;
        return v.set(x1 * c2 - p[2] * s2, x * s1 + y * c1 + mid, x1 * s2 + p[2] * c2);
      },
      all = turned(ALL, 0, yaw, flip),
      way = (o, roll, yaw, pitch) => turned(o, roll, yaw, pitch).premultiply(all);
    put(P.bike.at, [dx, this.lift - this.sink, this.slip + dz]);
    way(P.bike.turn, this.roll, dead ? this.yaw : 0, this.pitch);
    P.bike.steer = this.steer;
    P.bike.crank = this.alpha;
    P.bike.wheels[0] = this.wheel[0];
    P.bike.wheels[1] = this.wheel[1];
    P.bike.sink = this.sink;
    put(P.body.at, C);
    way(P.body.turn, q.roll, q.yaw, q.pitch);
    P.neck.forEach((v, i) => put(v, [neck[i * 3], neck[i * 3 + 1], neck[i * 3 + 2]]));
    put(P.head.at, [hx, hy, hz]);
    way(P.head.turn, h.roll, h.yaw, h.pitch);
    P.head.beak = h.open;
    P.head.shut = h.shut ? 1 : 0;
    legs.forEach((l, i) => {
      const o = P.legs[i];
      put(o.hip, l.hip);
      put(o.knee, l.knee);
      put(o.foot, l.foot);
      way(o.turn, l.on * this.roll, 0, l.tip);
    });
    wings.forEach((l, i) => {
      const o = P.wings[i];
      put(o.shoulder, l.S);
      put(o.elbow, l.E);
      put(o.wrist, l.W);
      put(o.hand, l.H);
      o.open = l.open;
      o.up = clamp(l.up / 0.95, -1, 1.2);
    });
    P.tail.pitch = this.tail.pitch;
    P.tail.yaw = this.tail.yaw;
    P.tail.fan = clamp(this.tail.fan, 0, 1);
    P.wind = this.wind;
    P.loose = dead;
    P.low = this.low;
    P.side = this.dead ? this.dead.side : this.side; // after a crash: where the bicycle falls. The camera stands on that side
    P.dust = this.dusty || 0;
    P.carpet = this.carpet;
    return P; // low: 1 in a slide. dust: 1 while the tyres scratch over the road. carpet: where the flying carpet is, or null
  }
}

// into something as high as a wall: the bicycle stops, the bird goes on and sticks to it, slides down and sits there. ms since the hit
const WALL = {
  sits: 1050,
  bikePitch: track([0, 0], [60, -14], [190, -46], [320, -40], [520, -6], [570, 0], [630, -3], [700, 0]),
  bikeX: track([0, 0], [40, -0.09], [200, -0.16], [520, -0.36], [900, -0.42]),
  bikeY: () => 0,
  bikeRoll: track([0, 0], [450, 3], [650, 18], [830, 58], [900, 73], [960, 67], [1030, 72]),
  bikeYaw: track([0, 0], [60, 6], [300, 16], [900, 28]),
  steer: track([0, 0], [50, 22], [200, 38], [900, 50]),
  x: track([0, 0], [55, 0.36], [110, 0.63], [500, 0.63], [880, 0.6], [1050, 0.22], [1200, 0.12]),
  y: track(
    [0, 1.2],
    [55, 1.44],
    [110, 1.56],
    [300, 1.54],
    [500, 1.44],
    [720, 0.98],
    [880, 0.44],
    [930, 0.31],
    [1000, 0.36],
    [1070, 0.3],
  ),
  z: track([0, 0], [110, 0.02], [500, 0.04], [1000, 0.34]),
  pitch: track([0, 0], [55, 34], [110, 80], [500, 82], [880, 88], [1050, 46], [1200, 32]),
  roll: track([0, 0], [110, 4], [500, 9], [900, 14], [1100, 0]),
  yaw: track([0, 0], [900, 0], [1200, -18]),
  hx: track([0, 0.4], [70, 0.8], [500, 0.8], [880, 0.78], [1050, 0.42], [1250, 0.36]),
  hy: track(
    [0, 1.9],
    [70, 2.1],
    [120, 2.24],
    [300, 2.24],
    [520, 2.12],
    [760, 1.55],
    [900, 0.95],
    [980, 0.8],
    [1100, 1.02],
    [1250, 1.06],
  ),
  hz: track([0, 0], [120, -0.16], [500, -0.22], [900, -0.1], [1100, 0.3]),
  look: track([0, 0], [100, 62], [900, 60], [1100, -10]),
  headPitch: track([0, 0], [100, 10], [900, 0], [1100, -14]),
  headRoll: track([0, 0], [120, 24], [900, 30], [1100, 8]),
  open: track([0, 0.1], [90, 1], [900, 1], [1050, 0.7], [1500, 0.25], [1900, 0]),
  raise: track(
    [0, 0.3],
    [110, 0.28],
    [480, 0.34],
    [800, 1.15],
    [900, 1.2],
    [1050, -0.35],
    [1200, -0.25],
    [1900, -0.2],
  ),
  fx: track([0, 0.1], [90, 0.16], [900, 0.16], [1080, 0.62]),
  fy: track([0, -0.6], [100, -0.62], [480, -0.6], [820, 0.1], [900, 0.05], [1080, -0.26]),
  fz: track([0, 0.14], [100, 0.46], [880, 0.4], [1080, 0.22]),
};
// over something low: the front wheel sticks, the bird goes over the handlebars, once round, and sits down hard
const FLIP = {
  sits: 900,
  bikePitch: track([0, 0], [70, -20], [200, -58], [300, -66], [470, -30], [600, 0], [660, -5], [730, 0]),
  bikeX: track([0, 0], [60, -0.02], [600, -0.1]),
  bikeY: () => 0,
  bikeRoll: track([0, 0], [500, 3], [700, 22], [880, 60], [950, 73], [1010, 67], [1080, 72]),
  bikeYaw: track([0, 0], [300, 12], [900, 34]),
  steer: track([0, 0], [50, 24], [200, 40], [900, 55]),
  x: track([0, 0], [100, 0.46], [620, 3.15], [760, 3.6], [1000, 3.95], [1150, 4.0]),
  y: track(
    [0, 1.2],
    [90, 1.5],
    [200, 1.86],
    [290, 1.95],
    [400, 1.76],
    [520, 1.18],
    [620, 0.36],
    [690, 0.52],
    [780, 0.31],
    [850, 0.36],
    [920, 0.31],
  ),
  z: track([0, 0], [600, 0.1]),
  pitch: track([0, 0], [100, -34], [620, -338], [700, -318], [820, -330]),
  roll: track([0, 0], [600, 0], [700, 9], [900, 0]),
  yaw: () => 0,
  hx: track(
    [0, 0.4],
    [80, 0.95],
    [150, 1.32],
    [250, 1.62],
    [350, 1.82],
    [450, 1.96],
    [540, 2.5],
    [620, 3.35],
    [700, 3.92],
    [800, 3.82],
    [1000, 4.15],
  ),
  hy: track(
    [0, 1.9],
    [80, 1.62],
    [150, 1.42],
    [250, 1.3],
    [350, 1.42],
    [450, 1.62],
    [540, 1.62],
    [620, 1.1],
    [700, 0.8],
    [800, 1.02],
    [1000, 1.08],
  ),
  hz: track([0, 0], [1000, 0]),
  look: () => 0,
  headPitch: track([0, 0], [100, -40], [600, -330], [700, -400], [850, -370]),
  headRoll: () => 0,
  open: track([0, 0.1], [80, 0.9], [640, 1], [1000, 0.6], [1500, 0]),
  raise: track([0, 0.3], [600, 0.5], [660, 1.1], [800, -0.3], [1500, -0.2]),
  fx: track([0, 0.1], [120, -0.45], [260, 0.05], [380, 0.5], [500, 0.25], [620, 0.55], [1000, 0.6]),
  fy: track([0, -0.6], [120, 0.1], [260, 0.62], [380, 0.25], [500, -0.45], [620, -0.2], [1000, -0.27]),
  fz: track([0, 0.14], [120, 0.26], [620, 0.3], [1000, 0.2]),
};

// caught by the dogs: the bicycle skids to a stop broadside and falls over, the bird flutters up out of their reach and complains
const DOGS = {
  sits: 1e9,
  bikePitch: track([0, 0], [80, -5], [300, -2], [520, 0]),
  bikeX: () => 0,
  bikeY: () => 0,
  bikeRoll: track(
    [0, 0],
    [100, 14],
    [250, 24],
    [420, 16],
    [560, 20],
    [760, 62],
    [830, 74],
    [890, 68],
    [950, 73],
  ),
  bikeYaw: track([0, 0], [60, 18], [160, 58], [300, 78], [600, 82]),
  steer: track([0, 0], [60, -14], [200, -30], [600, -10], [900, 35]),
  x: track([0, -0.2], [120, -0.08], [300, 0.12], [500, 0.22], [1400, 0.26]),
  y: track(
    [0, 1.2],
    [70, 1.14],
    [180, 1.36],
    [330, 1.76],
    [520, 1.98],
    [760, 2.03],
    [1200, 1.97],
    [2000, 2.0],
  ),
  z: () => 0,
  pitch: track([0, 0], [80, 8], [250, 36], [500, 46], [900, 40]),
  roll: () => 0,
  yaw: track([0, 0], [500, 22], [1200, -18], [2200, 14]),
  hx: track([0, 0.4], [150, 0.36], [400, 0.66], [800, 0.72]),
  hy: track([0, 1.9], [80, 1.84], [200, 2.12], [400, 2.38], [800, 2.46]),
  hz: track([0, 0], [500, 0.12], [1200, -0.14], [2200, 0.12]),
  look: track([0, 0], [500, 30], [900, -34], [1400, 30], [2000, -26]),
  headPitch: track([0, 0], [250, -18], [500, -40]),
  headRoll: () => 0,
  open: track([0, 0.1], [90, 0.8], [160, 1]),
  raise: track([0, 0.3], [150, 0.45], [500, 0.36]),
  fx: track([0, 0.1], [200, 0.05], [500, 0.02]),
  fy: track([0, -0.6], [200, -0.84], [500, -0.92]),
  fz: track([0, 0.14], [300, 0.1]),
};

// two bones from a to b in space; pole: the way the joint points
function joint(a, b, l1, l2, pole) {
  let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    D0 = Math.hypot(...d) || 1e-6,
    far = clamp(D0, Math.abs(l1 - l2) + 0.002, l1 + l2 - 0.002),
    u = (far * far + l1 * l1 - l2 * l2) / (2 * far),
    h = Math.sqrt(Math.max(0, l1 * l1 - u * u));
  d = d.map(v => v / D0);
  if (D0 > far) u *= D0 / far;
  const along = pole[0] * d[0] + pole[1] * d[1] + pole[2] * d[2],
    w = pole.map((v, i) => v - along * d[i]),
    m = Math.hypot(...w) || 1;
  return a.map((v, i) => v + d[i] * u + (w[i] / m) * h);
}
// a neck of fixed length without kinks: its direction turns smoothly from a0 to a1, and two waves are added so that it ends at the head
const N = BIRD.points - 1,
  PTS = new Float64Array((N + 1) * 3);
function curve(p, q, a0, a1, side0, side1, keep) {
  const X = q[0] - p[0],
    Y = q[1] - p[1],
    dz = q[2] - p[2],
    pts = PTS,
    slack = ease((1 - Math.hypot(X, Y, dz) / NECK) / 0.28),
    len = Math.sqrt(Math.max(0.2 * NECK * NECK, NECK * NECK - dz * dz * 1.2)) * (keep.nL || 1);
  let A = keep.nA ?? 1.25,
    B = keep.nB ?? 0.5,
    long = 0;
  const tight = 1 - slack,
    way = Math.atan2(Y, X);
  a0 = lerp(a0, way, tight * 0.85);
  a1 = lerp(a1, way, tight * 0.85); // stretched out it gets straight
  const run = put => {
    let x = 0,
      y = 0,
      jxa = 0,
      jya = 0,
      jxb = 0,
      jyb = 0;
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N,
        s1 = Math.sin(Math.PI * u),
        s2 = Math.sin(TAU * u),
        th = a0 + (a1 - a0) * u + A * s1 + B * s2,
        c = (Math.cos(th) * len) / N,
        s = (Math.sin(th) * len) / N;
      x += c;
      y += s;
      jxa -= s * s1;
      jya += c * s1;
      jxb -= s * s2;
      jyb += c * s2;
      if (put) {
        pts[(i + 1) * 3] = p[0] + x;
        pts[(i + 1) * 3 + 1] = p[1] + y;
      }
    }
    return [x, y, jxa, jya, jxb, jyb];
  };
  const A0 = A,
    B0 = B,
    W = 0.0006 * NECK * NECK;
  for (let n = 0; n < 8; n++) {
    // smallest miss, but stay near the last shape and near a natural one
    const [x, y, a, b, c, d] = run(false),
      ex = X - x,
      ey = Y - y,
      m = a * a + b * b + W,
      o = a * c + b * d,
      p2 = c * c + d * d + W,
      g1 = a * ex + b * ey - W * (A - 1.25 * slack),
      g2 = c * ex + d * ey - W * (B - 0.5 * slack),
      det = m * p2 - o * o;
    A = clamp(A + (g1 * p2 - g2 * o) / det, A0 - 0.6, A0 + 0.6);
    B = clamp(B + (g2 * m - g1 * o) / det, B0 - 0.6, B0 + 0.6);
  }
  keep.nA = A = clamp(A, -1, 3);
  keep.nB = B = clamp(B, -1.8, 1.8);
  const e = run(true),
    ex = X - e[0],
    ey = Y - e[1];
  pts[0] = p[0];
  pts[1] = p[1];
  for (let i = 0; i <= N; i++) {
    const u = i / N,
      h1 = 3 * u * u - 2 * u * u * u,
      m0 = (u * u * u - 2 * u * u + u) * slack,
      m1 = (u * u * u - u * u) * slack,
      k = i * 3;
    pts[k] += ex * h1;
    pts[k + 1] += ey * h1;
    pts[k + 2] = p[2] + dz * h1 + side0 * m0 + side1 * m1;
    if (i) long += Math.hypot(pts[k] - pts[k - 3], pts[k + 1] - pts[k - 2], pts[k + 2] - pts[k - 1]);
  }
  keep.nL = clamp((keep.nL || 1) * Math.pow(NECK / long, 0.5), 0.88, 1.08);
  return pts; // bending to the side makes it longer: next time it gets less
}
