/*
  effects.js: what makes a movement feel heavy, quick or lucky: dust, drops, sparks, feathers, rings of light.

  event() answers what has just happened, step() does everything that goes on for a while (a slide, the smoke of the
  rocket). Nothing in here changes the game. How the small things look and fly is written down in puffs.js.

    puffs      dust, smoke, drops, scraps, skid marks, and the soft shade below the bird
    lights     sparks, glints and rings: they shine
    feathers   see feathers.js
    floating   what floats in the air of this place, see floating.js
*/
import * as THREE from './three.module.min.js';
import { BIKE, onBike } from './skeleton.js';
import { Feathers } from './feathers.js';
import { Floating } from './floating.js';
import { Puffs } from './puffs.js';
import { TAU, clamp, lerp } from './sums.js';

const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;

// colours of light: 1 is white paper, everything that shines is much brighter
const GOLD = [18, 11, 2.6],
  FIRE = [22, 8, 1.6],
  WHITE = [9, 9, 9],
  DRAFT = [4.5, 4.8, 5];
const TOOLS = {
  magnet: [20, 4, 3],
  double: GOLD,
  springs: [6, 12, 14],
  rocket: FIRE,
  bungee: [18, 7, 2],
  carpet: [14, 2, 4],
};
const RUBBER = [0.012, 0.012, 0.012],
  SMOKE = [0.55, 0.53, 0.52],
  CARPET = [
    [0.42, 0.02, 0.03],
    [0.05, 0.05, 0.22],
    [0.75, 0.42, 0.06],
  ],
  PARTY = [
    [0.95, 0.35, 0.02],
    [0.95, 0.65, 0.04],
    [0.85, 0.05, 0.12],
    [0.05, 0.45, 0.5],
    [0.95, 0.92, 0.85],
  ];

export class Effects {
  constructor(bird, phone) {
    this.group = new THREE.Group();
    this.much = (phone ? 0.5 : 1) * (quiet ? 0.5 : 1); // a phone gets half of everything
    this.dense = phone ? 1.15 : 0.9; // but fewer puffs have to be thicker ones
    this.puffs = new Puffs(phone ? 150 : 340);
    this.lights = new Puffs(phone ? 90 : 200, true);
    this.feathers = new Feathers(bird, phone ? 30 : 48);
    this.floating = new Floating(phone);
    this.group.add(this.puffs.mesh, this.lights.mesh, this.feathers.mesh, this.floating.mesh);
    this.ground = [0.8, 0.76, 0.7]; // the colour of the dust here
    this.wet = false;
    this.owed = {}; // parts of a puff that are still to come, see due()
    this.over = 0; // seconds since the ride ended
  }
  // another place. page: its light, see skies in sky.js
  air(place) {
    const { dust, land = {}, air } = place;
    this.ground = dust ? dust.slice(0, 3) : [0.6, 0.55, 0.48];
    this.wet = !!land.rain;
    this.floating.fill(air && quiet ? { ...air, many: air.many * 0.4 } : air);
  }
  reset() {
    this.puffs.clear();
    this.lights.clear();
    this.feathers.clear();
    this.owed = {};
    this.over = 0;
    this.pose = null;
  }

  // ---------------------------------------------------------------- what has just happened
  event(name, r) {
    if (!this.pose) return;
    const [what, which] = name.split(':');
    if (what === 'tool' || what === 'end') return this.tool(which, r, what === 'end');
    if (this['on_' + what]) this['on_' + what](r);
  }
  on_start(r) {
    this.burst('dust', 8, wheel(r, this.pose, 'back'), { ahead: -2.5, out: 0.9, up: 1.1 }, r);
  }
  on_turn(r) {
    if (!r.grounded) return;
    for (const which of ['back', 'front'])
      this.burst('dust', 3, wheel(r, this.pose, which), { ahead: r.v * 0.3, out: 0.8, up: 0.6 }, r);
  }
  on_jump(r) {
    this.circle(r, 10, 2.4, 0.8);
  }
  on_land(r) {
    const hard = clamp((r.hit - 4) / 10, 0.3, 1.2);
    this.circle(r, 14, 2 + 2.2 * hard, 0.7 + 0.6 * hard);
    if (r.hit > 10) this.plume(r, 3, 1.2);
  }
  on_slam(r) {
    this.plume(r, 3, 1.4);
  }
  on_bump(r) {
    this.burst('dust', 14, body(r, this.pose), { ahead: r.v * 0.2, out: 1.6, up: 1.2, wide: 0.4 }, r, 1.8);
    this.plume(r, 7, 2.2);
  }
  on_crash(r) {
    this.over = 1e-6;
    this.burst('dust', 24, body(r, this.pose), { ahead: 1.5, out: 2.4, up: 1.8, wide: 0.7 }, r, 2.4);
    this.burst('spark', 10, wheel(r, this.pose, 'front'), { ahead: 2, out: 2, up: 3 }, r);
  }
  on_caught(r) {
    this.over = 1e-6;
    this.burst('dust', 16, wheel(r, this.pose, 'back'), { ahead: 2, out: 1.4, up: 1, wide: 0.6 }, r, 1.8);
    this.plume(r, 6, 1.8);
  }
  on_saved(r) {
    for (let i = 0; i < 26 * this.much; i++) {
      const at = wheel(r, this.pose, i % 2 ? 'back' : 'front');
      GO.set(r.v * 0.5 + spread(3), 2 + Math.random() * 4, spread(4));
      this.puffs.add('paper', at, GO, CARPET[i % 3], { size: 1.6, floor: r.floor });
    }
    this.halo(r, TOOLS.carpet, 1.3);
    this.plume(r, 6, 2);
  }
  on_revive(r) {
    AT.set(r.x, r.floor + 0.05, r.z);
    this.lights.add('wave', AT, GO.set(1e-3, 0, 0), GOLD);
    this.plume(r, 22, 3);
  }
  on_eat(r) {
    const at = body(r, this.pose);
    at.x += 0.55;
    this.burst('glint', 3, at, { ahead: r.v * 0.85, out: 0.9, up: 1.1, wide: 0.15 }, r, 1, FIRE);
  }
  on_close(r) {
    for (let i = 0; i < 6; i++) {
      AT.set(r.x + 1 + i * 0.5, r.h + 0.4 + Math.random() * 1.3, r.z + (i % 2 ? 0.75 : -0.75));
      this.lights.add('streak', AT, GO.set(12, 0, 0), DRAFT);
    }
  }
  on_box(r) {
    this.halo(r, WHITE, 1);
  }
  on_feather(r) {
    this.halo(r, GOLD, 1.2);
  }
  on_letter(r) {
    this.halo(r, GOLD, 1.2);
  }
  on_carpet(r) {
    this.halo(r, TOOLS.carpet, 1.3);
  }
  tool(name, r, ends) {
    if (!ends) this.halo(r, TOOLS[name] || WHITE, 1.2);
    else
      this.burst(
        'glint',
        6,
        body(r, this.pose),
        { ahead: r.v * 0.8, out: 1.4, up: 0.8, wide: 0.4 },
        r,
        0.8,
        TOOLS[name] || WHITE,
      );
  }
  // confetti from both sides of the road: a new best
  confetti(r) {
    for (let i = 0; i < 180 * this.much; i++) {
      const side = i % 2 ? 1 : -1;
      AT.set(r.x + 6 + Math.random() * 12, r.floor + 0.6 + Math.random(), side * 4.6);
      GO.set(r.v * 1.6 + spread(6), 7 + Math.random() * 9, -side * (4 + Math.random() * 9));
      this.puffs.add('paper', AT, GO, PARTY[i % 5], { size: 2.4, life: 1.3 });
      if (i % 5 === 0) this.lights.add('glint', AT, GO, GOLD, { life: 2 });
    }
  }

  // ---------------------------------------------------------------- the ways to let things fly
  // many of a kind from one point. ahead, out, up: how fast; wide: from how big a spot
  burst(kind, many, at, { ahead, out, up, wide = 0.06 }, r, size = 1, dye) {
    const shine = kind === 'glint' || kind === 'spark',
      wet = this.wet && kind === 'dust' && r.floor < 0.1;
    for (let i = 0; i < Math.max(1, many * this.much); i++) {
      AT.set(at.x + spread(wide), Math.max(r.floor + 0.03, at.y + spread(wide)), at.z + spread(wide));
      GO.set(ahead * (0.5 + Math.random() * 0.6), Math.random() * up, spread(out));
      if (shine) this.lights.add(kind, AT, GO, dye || FIRE, { size, floor: r.floor });
      else this.cloud(kind, size, r.floor, wet);
    }
  }
  // one puff at AT with the speed GO. On a wet road it becomes drops and a little mist
  cloud(kind, size, floor, wet) {
    if (!wet) return this.puffs.add(kind, AT, GO, this.ground, { size, floor, solid: this.dense });
    this.puffs.add(kind, AT, GO, WATER, { size, floor, solid: 0.35 });
    for (let i = 0; i < 2; i++) {
      GO.set(GO.x * (0.6 + Math.random() * 0.8), 1 + Math.random() * 2.6, GO.z * 1.3 + spread(0.7));
      this.puffs.add('drop', AT, GO, WATER, { floor });
    }
  }
  // a ring of dust that runs outwards over the road
  circle(r, many, fast, size) {
    if (r.h - r.floor > 0.6) return;
    const n = Math.ceil(many * Math.max(0.6, this.much));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + spread(0.2);
      AT.set(r.x + Math.cos(a) * 0.6, r.floor + 0.05, r.z + Math.sin(a) * 0.25);
      GO.set(r.v * 0.55 + Math.cos(a) * fast, 0.25 + Math.random() * 0.4, Math.sin(a) * fast);
      this.cloud('dust', size, r.floor, this.wet && r.floor < 0.1);
    }
  }
  // loose feathers. ahead: how much of the rider's speed they keep
  plume(r, many, wild, ahead = 0.75) {
    GO.set(r.v * ahead, 1.2, 0);
    this.feathers.fly(Math.ceil(many * Math.max(0.7, this.much)), body(r, this.pose), GO, wild, r.floor);
  }
  // a ring of light and sparkling points around the rider, who takes them along
  halo(r, dye, size) {
    const at = body(r, this.pose);
    this.lights.add('ring', at, GO.set(r.v, 0, 0), dye, { size });
    this.burst('glint', 12, at, { ahead: r.v * 1.25, out: 2.6, up: 3, wide: 0.4 }, r, 1.1, dye);
  }

  // ---------------------------------------------------------------- what goes on for a while
  // dt: seconds since the last picture
  step(r, dt, pose, mode) {
    this.pose = pose;
    this.puffs.step(dt);
    this.lights.step(dt);
    this.feathers.step(dt);
    this.floating.step(dt, mode === 'over' ? 0 : r.v);
    this.sweep(r);
    this.shade(r);
    if (mode === 'over') this.after(r, dt);
    else {
      this.over = 0;
      this.tyres(r, dt);
      this.slide(r, dt);
      this.rocket(r, dt);
      this.wind(r, dt);
    }
  }
  // how many of something are due in this picture, if there are so many every second
  due(name, each, dt) {
    const sum = (this.owed[name] || 0) + each * dt;
    this.owed[name] = sum % 1;
    return Math.floor(sum);
  }
  // a soft dark patch below the bird, also where the sun does not shine. It fades as he gets higher
  shade(r) {
    const near = clamp(1.3 - (r.h - r.floor), 0, 1);
    if (near <= 0 || this.over) return;
    AT.set(r.x + 0.02, r.floor + 0.02, r.z);
    this.puffs.add('shade', AT, GO.set(1e-3, 0, 0), RUBBER, { solid: 0.5 * near, floor: r.floor, long: 2.6 });
  }
  tyres(r, dt) {
    if (!r.grounded || r.floor > 0.1 || r.v < 5) return;
    const n = this.due('tyres', (this.wet ? 26 : 34) * this.much * (r.v / 20), dt);
    for (let i = 0; i < n; i++) {
      const at = wheel(r, this.pose, i % 3 ? 'back' : 'front');
      AT.set(at.x - Math.random() * r.v * dt, 0.05, at.z + spread(0.05));
      GO.set(r.v * 0.35, 0.3 + Math.random() * 0.8, spread(0.5));
      if (this.wet) this.cloud('dust', 0.75, 0, true);
      else this.puffs.add('veil', AT, GO, this.ground, { floor: 0 });
    }
  }
  // a slide: both tyres scratch over the road. The back one throws up most of the dust, the foot the rest
  slide(r, dt) {
    if (!this.pose.dust || !r.grounded) {
      this.skids = 0;
      return;
    }
    const n = this.due('slide', 110 * this.much, dt);
    for (let i = 0; i < n; i++) {
      const at = wheel(r, this.pose, Math.random() < 0.7 ? 'back' : 'front');
      AT.set(at.x - Math.random() * r.v * dt, r.floor + 0.04, at.z + spread(0.12));
      GO.set(r.v * 0.5 + spread(1), 0.4 + Math.random() * 1.5, spread(1.6) - this.pose.side * 0.8);
      this.cloud('dust', 1.1, r.floor, this.wet && r.floor < 0.1);
    }
    for (let i = this.due('sparks', 40 * this.much, dt); i > 0; i--) {
      AT.set(r.x + spread(0.3), r.floor + 0.05, r.z + this.pose.side * 0.45);
      GO.set(r.v * 0.55 + spread(2), 0.5 + Math.random() * 2, spread(1.6));
      this.lights.add('spark', AT, GO, FIRE, { floor: r.floor });
    }
    this.marks(r);
  }
  // two dark lines where the tyres have scratched. One piece for every metre
  marks(r) {
    const from = this.skids || r.x;
    this.skids = from;
    if (r.x - from < 1) return;
    this.skids = r.x;
    for (const which of ['back', 'front']) {
      const at = wheel(r, this.pose, which);
      AT.set(at.x - (r.x - from) / 2, r.floor + 0.012, at.z);
      GO.set(r.v, 0, r.vz || 0);
      this.puffs.add('skid', AT, GO, RUBBER, { floor: r.floor, long: r.x - from });
    }
  }
  // At high speed one sees the wind: bright lines that fly past on both sides, never over the road
  wind(r, dt) {
    if (quiet) return;
    for (let i = this.due('wind', 70 * this.much * clamp((r.v - 18) / 16, 0, 1.4), dt); i > 0; i--) {
      const side = Math.random() < 0.5 ? -1 : 1;
      AT.set(
        r.x + 12 + Math.random() * 14,
        r.h + 0.3 + Math.random() * 4,
        side * (4.3 + Math.random() * 2.2),
      );
      this.lights.add('streak', AT, GO.set(-40, 0, 0), DRAFT, { size: 1.6 });
    }
  }
  rocket(r, dt) {
    if (!(r.has.rocket > 0)) return;
    const end = onBike(this.pose, BIKE.rack[0] - 0.62, BIKE.rack[1] + 0.05, 0, OUT);
    for (let i = this.due('smoke', (r.v / 0.36) * Math.max(0.6, this.much), dt); i > 0; i--) {
      // so many for every metre
      AT.set(
        r.x + end.x - 0.9 - Math.random() * r.v * dt,
        r.h + end.y + spread(0.05),
        r.z + end.z + spread(0.05),
      );
      GO.set(r.v * 0.45, spread(0.7), spread(0.8));
      this.puffs.add('smoke', AT, GO, SMOKE, { floor: 0, size: this.much < 1 ? 1.35 : 1 });
    }
    for (let i = this.due('fire', 60 * this.much, dt); i > 0; i--) {
      AT.set(r.x + end.x - 0.5, r.h + end.y, r.z + end.z);
      GO.set(r.v * 0.55 - Math.random() * 6, spread(2), spread(2));
      this.lights.add('spark', AT, GO, FIRE, { size: 1.5, life: 1.2 });
    }
  }
  // a cloud where something was taken off the road, so that nothing simply vanishes
  sweep(r) {
    for (const { x, z, len, top } of r.swept) {
      const n = clamp(len * 3, 5, 16) * Math.max(0.6, this.much);
      for (let i = 0; i < n; i++) {
        AT.set(x + spread(len / 2), Math.random() * top, z + spread(0.8));
        GO.set(spread(1), 0.5 + Math.random(), spread(1.6));
        this.puffs.add('dust', AT, GO, this.ground, { size: 3.2, solid: 1.4, life: 1.3 });
      }
    }
    r.swept.length = 0;
  }
  // after a crash: feathers in two waves, then stars that circle round the head
  after(r, dt) {
    const was = this.over;
    this.over += dt;
    const past = t => was < t && this.over >= t;
    if (past(0.11)) this.plume(r, 20, 3.4, 0.25);
    if (past(0.88)) this.plume(r, 6, 1.6, 0);
    if (this.over < 1.1 || r.over === 'dogs') return;
    const { at } = this.pose.head;
    for (let i = this.due('stars', 42, dt); i > 0; i--) {
      const a = this.over * 4.2 + (i % 3) * (TAU / 3) + (Math.floor(this.over * 42) % 3) * (TAU / 3);
      AT.set(
        r.x + at.x + Math.cos(a) * 0.3,
        r.h + at.y + 0.2 + 0.05 * Math.sin(a * 2),
        r.z + at.z + Math.sin(a) * 0.3,
      );
      this.lights.add('glint', AT, GO.set(1e-3, 0, 0), GOLD, { size: 0.55, life: 0.8 });
    }
  }

  // ox: where the scene begins on the road
  draw(ox) {
    this.puffs.draw(ox);
    this.lights.draw(ox);
    this.feathers.draw(ox);
    this.floating.draw(ox);
  }
}

// where a wheel touches the road, and where the body is, counted along the whole road
const wheel = (r, pose, which) => {
  onBike(pose, BIKE[which], 0.03, 0, OUT);
  return OUT.set(r.x + OUT.x, r.h + OUT.y, r.z + OUT.z);
};
const body = (r, { body: { at } }) => OUT.set(r.x + at.x, r.h + at.y, r.z + at.z);
const spread = much => lerp(-much, much, Math.random());
const WATER = [0.75, 0.78, 0.8];
// made once, used for every puff
const AT = new THREE.Vector3(),
  GO = new THREE.Vector3(),
  OUT = new THREE.Vector3();
