/*
  camera.js: where the camera is and what it looks at. All positions are relative to the rider's spot along the road;
  heights and sides are real ones.

  The rule for a game that is all about timing: the camera is calm. It follows forwards without any lag, sideways
  almost at once, and it does not go up and down with a normal jump. The rider moves, the picture does not.
  Small things on top make it part of the movement: it tilts a little into a turn, sinks with a slide and
  nods when the rider lands. The place where the back wheel touches the road is always in the picture.

  The faster the ride, the wider the view. So the sides of the road rush past, and that is what the eye takes for speed.
*/
import { clamp, ease, lerp, smooth, Spring, toward } from './sums.js';

export class Follow {
  constructor(still) {
    this.still = still;
    this.at = { x: -4.4, y: 3.7, z: 0 };
    this.to = { x: 6, y: 1, z: 0 };
    this.fov = 55;
    this.roll = 0;
    this.bend = 0;
    this.focus = 6;
    this.blurry = 0;
    this.rush = 0;
    this.fade = 0;
    this.shake = 0;
    this.reset();
  }
  reset() {
    this.z = 0;
    this.low = 0;
    this.stood = 0; // how high the rider was when the wheels last had something under them
    this.air = 0;
    this.end = 0;
    this.wide = 0;
    this.mix = null;
    this.t = 0;
    this.shake = 0;
    this.dip = new Spring(2.9, 0.61);
    this.tilt = new Spring(1.9, 0.8);
    this.sink = new Spring(3.2, 0.9);
    this.surge = new Spring(0.8, 0.75);
    this.roll = 0;
  }
  event(name, r) {
    if (name === 'land') this.dip.v -= 1.5 * clamp(r.hit / 10, 0, 2.2);
    if (name === 'crash' || name === 'caught') this.shake = 1;
    else if (name === 'bump') this.shake = 0.45;
    else if (name === 'slam') this.slam = 1;
    else if (name === 'place') this.surge.v += 12; // out of the tunnel, and faster than ever
  }

  step(r, dt, mode, aspect, pose = {}) {
    this.t += dt;
    const t = this.t,
      tall = aspect < 1,
      race = mode === 'race' ? 1 : 0;
    this.mix =
      this.mix === null ? race : race ? Math.min(1, this.mix + dt / 0.9) : mode === 'title' ? 0 : this.mix;
    const m = ease(this.mix);
    const half = 5.2 * Math.tan(((tall ? 62 : 50) * Math.PI) / 360) * aspect,
      most = 0.3 * half; // half: how much road one sees to the left and to the right of the rider, in metres
    this.z = toward(this.z, r.z * 0.75, 20, dt);
    const late = r.z * 0.75 - this.z,
      z = r.z * 0.75 - most * Math.tanh(late / most); // never so late that a wing leaves the picture on a phone
    const low = this.sink.step(pose.low || 0, dt),
      side = pose.side || 1,
      dip = this.dip.step(0, dt);
    this.roll =
      -m *
      this.tilt.step(
        ((clamp((r.vz || 0) * 0.15, -2.4, 2.4) + side * 2.2 * (pose.low || 0)) * Math.PI) / 180,
        dt,
      );
    // Over the gap between two roofs the camera stays up there. It comes down only when the rider falls below the roof,
    // and then a tenth of a second ahead, because it is always a little late
    const fly = r.flying || r.glide,
      soon = r.h + 0.11 * Math.min(0, r.vy);
    if (fly || r.h <= r.floor + 0.02) this.stood = r.h;
    const under = Math.max(r.floor, Math.min(this.stood, soon)),
      goal =
        r.has.bungee > 0
          ? 0.8 * r.h + 0.9
          : fly
            ? r.h
            : r.has.springs > 0
              ? lerp(under, Math.max(under, soon), 0.56)
              : under;
    this.low = toward(this.low, goal, fly ? 6 : 9, dt);
    // in the air the rider may run ahead of the camera, but never out of the picture: 2 m up, 0.4 m down
    this.air = toward(this.air, fly ? 1 : 0, 8, dt);
    const off = r.h - this.low,
      floor = lerp(this.low, r.h - (off > 0 ? 2 * Math.tanh(off / 2) : 0.4 * Math.tanh(off / 0.4)), this.air);
    this.wide = toward(this.wide, r.has.rocket > 0 ? 1 : 0, 5, dt);
    const quick =
        smooth(14, 36, r.v) * (1 - 0.5 * this.wide) * 10 + (this.still ? 0 : this.surge.step(0, dt) * 5),
      back = 5.1 + (tall ? 0.6 : 0) - 0.3 * low,
      up = 3.45 + (tall ? 0.5 : 0) - 0.5 * low + dip,
      pitch = (((tall ? 16.5 : 15) - 1.5 * low) * Math.PI) / 180;
    const race_ = {
      x: -back,
      y: floor + up,
      z,
      tx: -back + Math.cos(pitch) * 10,
      ty: floor + up - Math.sin(pitch) * 10,
      tz: z,
      fov: (tall ? 62 : 50) * (1 + 0.25 * this.wide) + quick + 2.5 * low,
    };
    const a = 0.75 + 0.35 * Math.sin(t * 0.13),
      show = {
        x: -3.6 * Math.cos(a),
        y: r.h + 1.25 + 0.35 * Math.sin(t * 0.17),
        z: r.z + 3.9 * Math.sin(a),
        tx: 0.1,
        ty: r.h + 0.95,
        tz: r.z,
        fov: 46 + (tall ? 20 : 0),
      };
    const o = {};
    for (const k in race_) o[k] = lerp(show[k], race_[k], m);
    // after a crash it comes closer, to see what has become of the bird
    if (r.over && pose.body) {
      this.end = Math.min(1, this.end + dt / 1.2);
      const e = ease(this.end),
        b = pose.body.at,
        g =
          r.over === 'dogs'
            ? {
                x: -4.6,
                y: r.h + 2.0,
                z: r.z + 1.2 * side,
                tx: 0.3,
                ty: r.h + 1.25,
                tz: r.z,
                fov: tall ? 62 : 50,
              }
            : {
                x: b.x - 3.4,
                y: r.h + 1.75,
                z: r.z + b.z + 1.6 * side,
                tx: b.x + 0.2,
                ty: r.h + b.y * 0.6 + 0.35,
                tz: r.z + b.z,
                fov: tall ? 58 : 44,
              };
      for (const k in g) o[k] = lerp(o[k], g[k], e);
    } else this.end = 0;
    this.shake = Math.max(0, this.shake - dt / 0.35);
    const j = this.still ? 0 : this.shake * this.shake * 0.12,
      q = n => (Math.sin(t * n) + Math.sin(t * n * 1.7 + 2)) * j;
    Object.assign(this.at, { x: o.x + q(47), y: o.y + q(53), z: o.z + q(41) });
    Object.assign(this.to, { x: o.tx, y: o.ty, z: o.tz });
    this.fov = o.fov;
    this.bend = m;
    this.focus = lerp(5, 6, m);
    this.blurry = lerp(0.8, 0.22, m);
    this.rush = this.still ? 0 : m * (clamp((r.v - 16) / 30, 0, 1) * 0.05 + 0.035 * this.wide);
  }
}
