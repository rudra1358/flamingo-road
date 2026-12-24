/*
  dogrun.js: where the two dogs run, and what they are up to.

    Trail     where the rider was a moment ago, and where he jumped and ducked. The dogs do the same at the same spots
    wayRound  the best way round a truck
    Runner    one of the two: it chases the rider, and after the ride it goes to the bicycle and plays

  How a dog moves its legs is in dogmoves.js. x counts along the road and z to the right, both in metres, as for the rider.
*/
import { MANY } from './dogskin.js';
import { V } from './shapes.js';
import { Dog } from './dogmoves.js';
import { TAU, clamp, hash, lerp, smooth, toward } from './sums.js';

export const FROM = 7, // from this far behind the rider they come
  SIDE = [0.52, -0.52]; // one runs on the right of his track, one on the left
const NEAR = [0.95, 1.2], // metres behind him while they chase him
  GONE = 8.5, // here nobody sees them any more
  SWING = 19; // how quickly a dog changes lanes

// the same angle, but at most half a turn to either side
export const shortest = turn => turn - TAU * Math.round(turn / TAU);

// ------------------------------------------------------------------ what the rider did
const MARKS = 96,
  STEP = 0.12; // metres from one mark to the next
export class Trail {
  constructor() {
    const mark = () => ({ x: 0, z: 0, h: 0, vy: 0, duck: 0 });
    this.marks = Array.from({ length: MARKS }, mark); // a ring: the newest one takes the place of the oldest
    this.last = 0;
    this.found = mark();
  }
  clear(r) {
    for (const mark of this.marks) this.write(mark, r, -1e6);
  }
  write(mark, r, x) {
    const below = r.floor > 0.05 || r.flying || r.glide; // up there the dogs cannot do what he does
    mark.x = x;
    mark.z = r.z;
    mark.h = below ? 0 : r.h;
    mark.vy = below ? 0 : r.vy;
    mark.duck = r.duck;
  }
  add(r) {
    const { x } = this.marks[this.last];
    if (r.x < x) this.clear(r); // he was put back a little, as in the lesson
    if (r.x - x < STEP) return;
    this.last = (this.last + 1) % MARKS;
    this.write(this.marks[this.last], r, r.x);
  }
  // how it was at the spot x
  at(x) {
    let after = this.marks[this.last],
      before = after;
    for (let i = 1; i < MARKS && before.x > x; i++) {
      after = before;
      before = this.marks[(this.last - i + MARKS) % MARKS];
    }
    const k = after.x > before.x ? clamp((x - before.x) / (after.x - before.x), 0, 1) : 0;
    for (const key in this.found) this.found[key] = lerp(before[key], after[key], k);
    return this.found;
  }
}

// ------------------------------------------------------------------ what stands in the way
const WIDE = 1.42, // so far a dog has to stay away from the middle of a lane with a truck in it
  AWAY = 0.8, // and so far behind the truck
  EDGE = 4.35, // at the edge of the road nothing ever stands
  TRACKS = [-EDGE, -Run.LANE, 0, Run.LANE, EDGE];
const solid = thing => (thing.is === 'block' || thing.is === 'car' || thing.is === 'ramp') && !thing.gone;

// How much free road there is ahead of x at z. The rider goes up a ramp, a dog has to get out of its way in time: it
// sees ramps nearer than they are, by 0.4 seconds
function freeRoad(r, z, x) {
  let free = 25;
  for (const thing of r.world.things) {
    if (!solid(thing) || Math.abs(thing.lane * Run.LANE - z) > WIDE) continue;
    const from = Run.at(thing, r.x) - AWAY,
      early = thing.is === 'ramp' ? 0.4 * r.v : 0;
    if (from + thing.len > x - 1.7) free = Math.min(free, Math.max(0, from - x - early));
  }
  return free;
}
// the best way for a dog at (x, z): one of the lanes, or the edge of the road
function wayRound(r, z, x) {
  let best = -1e9,
    track = 0;
  for (const to of TRACKS) {
    const good = freeRoad(r, to, x) - 3 * Math.abs(to - z);
    if (good > best) {
      best = good;
      track = to;
    }
  }
  return track;
}

// ------------------------------------------------------------------ one of the two
export class Runner {
  // i: 0 the tan one, 1 the black and white one
  constructor(joints, i) {
    this.i = i;
    this.dog = new Dog(joints, i * MANY, i === 1);
    this.shown = false;
    this.away = false; // it does not run after the rider, but goes where it likes
    this.gap = FROM; // metres behind the rider ...
    this.speed = 0; // ... and how quickly that gets less
    this.x = this.z = this.h = this.yaw = 0;
    this.vx = this.vz = 0; // its speed on the road
    this.nextBark = 0; // seconds
    this.spot = 0; // dance: at which of its places it is, and how many seconds it has been there
    this.stay = 0;
    this.jump = -1; // 0 to 1 in a jump on the spot
  }
  // it appears here
  show(x, z, speed) {
    this.x = x;
    this.z = z;
    this.vx = speed;
    this.yaw = this.vz = this.h = 0;
    this.jump = -1;
    this.dog.put(x, z);
    this.shown = true;
  }
  hide() {
    if (this.shown) this.dog.vanish();
    this.shown = this.away = false;
    this.spot = this.stay = 0;
  }
  // crouch, rear and nose: see want in dogmoves.js. wag: how much it wags its tail. pant: 1 with its tongue out
  be(crouch, rear, nose, wag, pant) {
    const { dog } = this;
    dog.want.crouch = crouch;
    dog.want.rear = rear;
    dog.want.nose = nose;
    dog.wag = wag;
    dog.pant = pant;
  }
  lookAt(x, y, z) {
    const { dog } = this,
      ahead = dog.ahead(x, z),
      aside = dog.aside(x, z);
    dog.eyes.yaw = clamp(Math.atan2(aside, ahead), -1.1, 1.1);
    dog.eyes.pitch = clamp(Math.atan2(y - 0.66 - this.h, Math.hypot(ahead, aside)), -0.4, 0.75) * 0.7;
  }

  // ---------------------------------------------------------------- the chase
  chase(r, trail, t, dt) {
    const hunts = r.hunt > 0,
      above = r.floor > 0.5 || r.flying || r.h > 2.4; // he is on a roof, or he flies
    if (!this.shown && !(hunts && this.appear(r, trail))) return;
    if (this.away) {
      this.away = false; // the ride goes on after a crash, from where it is now
      this.gap = r.x - this.x;
      this.speed = 0;
    }
    const wish = hunts ? clamp((this.gap - this.goal(r, t, above)) * 7, -6, 9.5) : -4.5;
    this.speed = toward(this.speed, wish, 12, dt);
    const x = r.x - this.gap + this.speed * dt,
      free = this.sideways(r, trail, x, above, dt);
    this.gap = r.x - Math.min(x, free);
    if (this.gap > GONE) {
      this.hide(); // it was left behind, or stands behind a truck. It will try again
      return;
    }
    this.be(this.leap(r, trail, r.x - this.gap, above), 0, 0, 0.12, 1);
    this.dog.want.run = 1;
    this.lookAt(r.x + 0.2, r.h + 1.1, r.z);
    this.moveTo(r.x - this.gap, dt);
    this.nextBark -= dt;
    if (this.nextBark < 0) {
      this.dog.bark();
      this.nextBark = 1 + 1.1 * hash(Math.floor(t * 3) + this.i * 9.7);
    }
  }
  appear(r, trail) {
    this.gap = FROM + this.i * 0.5;
    const x = r.x - this.gap,
      { z } = trail.at(x);
    if (freeRoad(r, z, x) < 1) return false;
    this.show(x, z + SIDE[this.i], r.v);
    this.speed = 9;
    this.nextBark = 0.25 + this.i * 0.35;
    return true;
  }
  // how far behind the rider it wants to be
  goal(r, t, above) {
    const { i } = this;
    if (above) return i * 1.3 - 1.25 * r.h; // ahead of him, where they see him and he sees them
    const swap = 0.17 * Math.sin(t * 1.3 + i * Math.PI), // sometimes one is in front, sometimes the other
      crosses = 0.5 * smooth(0.45, 0.15, Math.abs(this.z - r.z)), // right behind his wheel it keeps more distance
      behind = i * smooth(3.3, 4.1, Math.abs(this.z)); // at the edge of the road there is room for one only
    return NEAR[i] + swap + crosses + behind;
  }
  // To where the rider was 0.07 seconds ago, or round whatever stands there. Gives back how far ahead it may run
  sideways(r, trail, x, above, dt) {
    const { i } = this,
      track = above ? r.z : trail.at(x + Math.max(r.v, 5) * 0.07).z,
      look = above ? 3 + r.v * 0.45 : 0.6 + r.v * 0.06; // on his own track nothing can be in the way, but a ramp
    let to = track + SIDE[i];
    if (freeRoad(r, track, x) < look) {
      const other = wayRound(r, this.z, x);
      to = Math.abs(other) === EDGE ? other : other + SIDE[i];
    }
    // it swings over like something with weight: a spring without any wobble
    this.vz += (SWING * SWING * (to - this.z) - 2 * SWING * this.vz) * Math.min(dt, 0.02);
    this.z += this.vz * dt;
    // whatever happens, never through a truck: it stops behind it, and stays beside it until it is past
    let free = 1e9;
    for (const thing of r.world.things) {
      const from = Run.at(thing, r.x) - AWAY,
        lane = thing.lane * Run.LANE;
      if (!solid(thing) || Math.abs(this.z - lane) >= WIDE || x < from || this.x > from + thing.len + 1.3)
        continue;
      if (this.x <= from) free = Math.min(free, from);
      else this.z = lane + Math.sign(this.z - lane || 1) * WIDE;
    }
    return free;
  }
  // Jumps where he jumped, and over everything that is low. Gives back 1 where it has to duck
  leap(r, trail, x, above) {
    const mark = trail.at(x);
    let h = 0,
      flight = -1, // 0 to 1 from take-off to landing
      duck = !above && mark.duck > 0 && mark.h < 0.3 ? 1 : 0;
    if (mark.h > 0.04) {
      h = 1.5 * Math.tanh(0.4 * mark.h); // not as high as he does
      flight = clamp(0.5 - mark.vy / (2 * Math.sqrt(mark.vy * mark.vy + 2 * Run.G * mark.h)), 0, 1);
    }
    for (const thing of r.world.things) {
      if (thing.gone || Math.abs(thing.lane * Run.LANE - this.z) > 1.3) continue;
      const past = x - Run.at(thing, r.x) - thing.len / 2;
      if (thing.is === 'high' && Math.abs(past) < 1.5) duck = 1;
      if (thing.is !== 'low') continue;
      const q = past / Math.max(1.7, r.v * 0.27), // -1 to 1 during the jump over it
        high = 1.2 * (1 - q * q);
      if (high > h) {
        h = high;
        flight = (q + 1) / 2;
      }
    }
    this.h = h;
    this.dog.flight = flight;
    return duck;
  }
  moveTo(x, dt) {
    this.vx = (x - this.x) / dt;
    this.x = x;
    this.yaw = toward(this.yaw, Math.atan2(this.vz, Math.max(this.vx, 3)), 22, dt);
    this.dog.step(this.x, this.h, this.z, this.yaw, dt);
  }

  // ---------------------------------------------------------------- without a hurry
  // behind the title: ahead of the bicycle and to its left, where the camera sees them past the front wheel
  trotAlong(r, t, dt) {
    const { i, dog } = this,
      x = r.x + 4.3 + i * 0.95 + 0.25 * Math.sin(t * 0.6 + i * 2),
      z = r.z - 1.9 - i * 0.75 + 0.12 * Math.sin(t * 0.8 + i * 3);
    if (!this.shown) this.show(x, z, 7);
    this.away = true;
    this.vz = (z - this.z) / dt;
    this.z = z;
    this.h = 0;
    this.be(0, 0, 0, 0.35, 1);
    dog.flight = -1;
    dog.want.run = 0;
    // now and then it looks over to the flamingo
    if ((t + i * 2.3) % 6 < 1.7) this.lookAt(r.x, 1.6, r.z);
    else dog.eyes.yaw = dog.eyes.pitch = 0;
    this.moveTo(x, dt);
  }
  // walks or runs to a place { x, z, yaw }, most metres a second at most. Gives back how far it still is
  goTo(place, most, dt) {
    const dx = place.x - this.x,
      dz = place.z - this.z,
      far = Math.hypot(dx, dz),
      k = far > 0.001 ? Math.min(most, far * 5.5) / far : 0;
    this.away = true;
    this.vx = toward(this.vx, dx * k, 11, dt);
    this.vz = toward(this.vz, dz * k, 11, dt);
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    // it looks where it goes, and at the end it turns as the place says
    const pace = Math.hypot(this.vx, this.vz),
      way = pace > 1.1 && far > 0.35 ? Math.atan2(this.vz, this.vx) : place.yaw;
    this.yaw += clamp(shortest(way - this.yaw) * 9, -9, 9) * dt;
    this.dog.want.run = smooth(4.5, 6.5, pace);
    return far;
  }
  // stays where goTo has taken it. high: how high it jumps, if it jumps
  rest(high, dt) {
    const u = this.jump;
    if (u >= 0) this.jump = u + dt / 0.36 > 1 ? -1 : u + dt / 0.36;
    this.h = u < 0 ? 0 : high * 4 * u * (1 - u);
    this.dog.flight = u;
    this.dog.step(this.x, this.h, this.z, this.yaw, dt);
  }

  // in one long jump over whatever lies on the road between from and to
  leapOver(from, to, z, dt) {
    const u = (this.x - from) / (to - from);
    this.goTo(FAR.set(to + 3, 0, z), 9, dt);
    this.be(0, 0, 0, 0.3, 1);
    this.h = u > 0 ? 4.6 * u * (1 - u) : 0;
    this.dog.flight = u > 0 ? u : -1;
    this.dog.step(this.x, this.h, this.z, this.yaw, dt);
  }
  // caught: it takes the sack in its teeth and pulls, shakes its head and leans back. place: { x, z, yaw, nose, nod }
  pull(place, most, t, dt) {
    const { nose, eyes } = this.dog,
      bites = this.goTo(place, most, dt) < 0.35 ? 1 : 0,
      jerk = Math.max(0, Math.sin(t * 9)) ** 2 * smooth(0, 0.6, Math.sin(t * 1.7) + 0.5);
    this.be(0.6 * bites * jerk, 0, bites, 0.8, 1 - bites);
    nose.copy(place.nose);
    nose.x += 0.02 * Math.sin(t * 23) * jerk;
    nose.z += 0.035 * Math.sin(t * 19) * (0.3 + jerk);
    this.dog.noseNod = place.nod;
    eyes.yaw = eyes.pitch = 0;
    this.rest(0, dt);
  }
  // the other one jumps around the flamingo, barks and wags. places: its way, one after the other
  dance(places, bird, most, dt) {
    const there = this.goTo(places[this.spot % places.length], most, dt) < 0.4;
    this.stay = there ? this.stay + dt : 0;
    if (this.stay > 1.5) {
      this.spot++;
      this.stay = 0;
    }
    const beat = this.stay % 0.75; // two jumps at every place
    if (there && this.jump < 0 && beat < dt * 1.5 && this.stay < 1.2) {
      this.jump = 0;
      this.dog.bark();
    }
    this.be(0, there && beat > 0.1 && beat < 0.55 ? 0.8 : 0, 0, 1, 1);
    this.lookAt(bird.x, bird.y, bird.z);
    this.rest(0.24, dt);
  }
  // after a crash: is he all right? It sniffs at something and looks at him, by turns
  sniff(place, bird, t, dt) {
    const { dog } = this,
      there = this.goTo(place, 9, dt) < 0.3,
      sniffs = there && (t + this.i * 1.4) % 4.2 < 2.5 ? 1 : 0;
    this.be(0, 0, sniffs, there ? 0.9 : 0.4, 1 - sniffs);
    dog.nose.copy(place.nose);
    dog.nose.x += 0.05 * Math.sin(t * 2.1);
    dog.nose.y += 0.03 * Math.sin(t * 1.7) + 0.006 * Math.sin(t * 27);
    dog.noseNod = place.nod;
    this.lookAt(bird.x, bird.y, bird.z);
    this.rest(0, dt);
  }
}
const FAR = V(0, 0, 0); // a place ahead, made once
