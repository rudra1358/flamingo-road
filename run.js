/*
  run.js: the rules of the game. What the flamingo can do, how fast it rides, what it hits, eats and picks up.

  There are no graphics in here, so a computer can play the game thousands of times and tell us whether it is
  fair, and whether it really gets harder.

    x  forwards, in metres        h  height of the wheels above the road
    z  sideways, in metres        three lanes, 2.5 m apart: -1, 0 and 1

  Three files belong together. They are plain scripts: everything they make is in one object, Run.

    run.js     the numbers, everything that can stand on the road, and the Rider. 120 times a second, his method
               step() moves the flamingo on a little. Start reading there
    world.js   lays out the road ahead, one pattern at a time, and makes sure that there is always a way through
    bot.js     a robot that rides along this way through. It tests the road
*/
const Run = (() => {
  // ------------------------------------------------------------------ numbers
  const DT = 1 / 120; // the rules move on in steps of this many seconds
  const LANE = 2.5; // metres from one lane to the next
  const LANES = [-1, 0, 1];
  const SIDE = 2.5 / 3.75; // changing lane always happens at this angle: 2.5 m across for 3.75 m of road
  const G = 27.5; // gravity ...
  const JUMP = 11; // ... and take-off speed: every jump is 2.2 m high and takes 0.8 s
  const SLIDE = 0.66; // how long a slide lasts, in seconds
  const ROOF = 3; // height of trucks and buses. You can ride on their roofs
  const RAMP = 7; // length of the ramps that lead up there
  const LEG = 760; // metres from one tunnel to the next ...
  const STAY = 32; // ... or, if you are fast, about as far as you ride in so many seconds
  const TUNNEL = 120; // the length of a tunnel
  const HUNT = 5; // seconds the dogs stay close after a stumble
  const START = 13.75; // speed at the start, in m/s ...
  const TOP = 38; // ... and the speed one gets closer and closer to: 137 km/h
  const FLY = 10.5; // how high the rocket flies
  const HIGH = 11; // top ...
  const LOW = 3.6; // ... and bottom of the bungee
  const RISE = 0.8; // seconds up to its top ...
  const PERIOD = 1.7; // ... and seconds for every bounce after that

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  // The further you get, the faster and the harder. Both grow quickly at first and then ever more slowly, but they never
  // stop. After "soon" metres they have come 63 % of the way (1 - 1/e)
  const grown = (far, soon) => 1 - Math.exp(-Math.max(0, far) / soon);
  const speedAt = far => START + (TOP - START) * grown(far, 2200);
  const hardAt = far => grown(far, 1500); // 0 easy ... 1 hardest
  const haste = v => clamp((v - START) / (TOP - START), 0, 1); // 0 at the start, 1 at the highest speed

  // ------------------------------------------------------------------ what can stand on the road
  // is: low = jump over it, high = slide under it, block and car = go round it, or ride on top
  const KINDS = {
    barrier: { is: 'low', len: 0.5, top: 0.95 },
    cones: { is: 'low', len: 0.6, top: 0.85 },
    heap: { is: 'low', len: 1.5, top: 0.8 },
    crates: { is: 'low', len: 0.9, top: 0.9 },
    log: { is: 'low', len: 0.8, top: 0.75 },
    rocks: { is: 'low', len: 1.3, top: 0.8 },
    cloth: { is: 'high', len: 0.3, top: 2.4 },
    sign: { is: 'high', len: 0.3, top: 2.4 },
    bamboo: { is: 'high', len: 0.3, top: 2.4 },
    net: { is: 'high', len: 0.3, top: 2.4 },
    flags: { is: 'high', len: 0.3, top: 2.4 },
    truck: { is: 'block', len: 7.6, top: ROOF },
    bus: { is: 'block', len: 9.4, top: ROOF },
    rickshaw: { is: 'car', len: 2.6, top: 1.8 },
    cart: { is: 'car', len: 2.4, top: 1.5 },
    jeep: { is: 'car', len: 3.8, top: 1.8 },
    taxi: { is: 'car', len: 3.9, top: 1.5 },
    ramp: { is: 'ramp', len: RAMP, top: ROOF },
  };
  // where you ride, and what you meet there
  const PLACES = [
    { id: 'salt', low: ['barrier', 'heap'], high: ['cloth'], block: ['truck'], car: ['rickshaw'] },
    {
      id: 'city',
      low: ['crates', 'barrier'],
      high: ['cloth', 'sign'],
      block: ['bus', 'truck'],
      car: ['rickshaw', 'cart'],
    },
    {
      id: 'hills',
      low: ['log', 'rocks'],
      high: ['bamboo'],
      block: ['truck', 'bus'],
      car: ['jeep', 'rickshaw'],
    },
    {
      id: 'coast',
      low: ['crates', 'log'],
      high: ['net'],
      block: ['truck', 'bus'],
      car: ['cart', 'rickshaw'],
    },
    {
      id: 'night',
      low: ['barrier', 'cones'],
      high: ['sign'],
      block: ['bus', 'truck'],
      car: ['taxi', 'rickshaw'],
    },
    { id: 'snow', low: ['heap', 'rocks'], high: ['flags'], block: ['truck', 'bus'], car: ['jeep'] },
  ];
  const INSIDE = {
    id: 'tunnel',
    low: ['barrier', 'cones'],
    high: ['sign'],
    block: ['truck'],
    car: ['rickshaw'],
  };

  // the tools: how long each one lasts, in seconds, at upgrade level 0 to 5
  const TOOLS = {
    magnet: n => 10 + 2.5 * n,
    double: n => 10 + 2.5 * n,
    springs: n => 10 + 2.5 * n,
    rocket: n => 6.5 + 0.9 * n,
    bungee: n => RISE + PERIOD * (3 + Math.floor((n + 1) / 2)),
    carpet: () => 30,
  };
  // how much faster you go: on the rocket, on the bungee, with a head start
  const PUSH = { rocket: 1.8, bungee: 1.12, head: 4.2 };
  // the bungee: whipped up to the top, then down and up again, a little lower each time
  function bounceAt(t, from) {
    if (t < RISE) return from + (HIGH - from) * Math.pow(Math.sin(((t / RISE) * Math.PI) / 2), 1.25);
    const n = (t - RISE) / PERIOD,
      top = HIGH - 0.45 * Math.floor(n + 0.5);
    return LOW + (top - LOW) * Math.pow((1 + Math.cos(n * 2 * Math.PI)) / 2, 0.85);
  }

  // where a thing is when the rider is at x. Things that drive are timed to meet the rider at one point:
  // drive -0.55 to -0.7 comes towards us at half to two thirds of our speed, 0.35 drives ahead of us at a third of it
  const at = (t, x) => (t.drive ? t.meet - t.drive * (t.meet - x) : t.x);

  // ------------------------------------------------------------------ the rider
  class Rider {
    // seed: the same number always gives the same road.
    // o: place 0-5, level { magnet: 0-5, ... }, word (letters to collect), mult (multiplier), carpets (how many he owns),
    //    calm (rolls along by himself, behind the title), lesson (the first ride: one move at a time),
    //    far (metres. It is as fast and hard from the beginning as if he had ridden so far already)
    constructor(seed, o = {}) {
      this.world = new Run.World(seed, o);
      this.place = this.world.leg.place; // which of the six places he is in
      this.t = 0; // seconds since the start

      // where he is, and how fast
      this.x = o.x0 || 0;
      this.x0 = this.x - (o.far || 0); // where the ride began. With o.far: where it would have begun
      this.v = o.calm ? 7 : speedAt(this.far);
      this.push = 1; // how much faster than normal: rocket, bungee, head start

      // sideways
      this.z = 0;
      this.vz = 0;
      this.lane = 0; // the lane he is in, or on the way to
      this.from = 0; // the lane he comes from
      this.back = false; // true: bumped into something, on the way back

      // up and down
      this.h = 0;
      this.vy = 0;
      this.floor = 0; // height of what is below the wheels: 0 on the road, 3 on a roof
      this.slope = 0; // how steeply it rises: only on a ramp
      this.on = 'road'; // 'road', 'ramp' or 'roof'
      this.hit = 0; // how hard the last landing was, in m/s
      this.since = 0; // seconds since he left the ground
      this.queued = 0; // seconds for which a jump that was asked for too early is remembered
      this.duck = 0; // seconds left of the slide
      this.slam = false; // true: pressed down in the air, on the way to the road
      this.glide = false; // true: sailing down after a flight

      // tools: seconds left, and how many there were at the beginning
      this.has = { magnet: 0, double: 0, springs: 0, rocket: 0, bungee: 0, carpet: 0 };
      this.most = { ...this.has };
      this.carpets = o.carpets || 0;
      this.hook = null; // the bungee: { t: seconds since it caught him, from: height at which it did }
      this.swept = []; // what a flight or a revival has cleared off the road, for the dust

      // points
      this.score = 0;
      this.mult = o.mult || 1;
      this.eaten = 0; // shrimp
      this.pink = 0.35; // shrimp make a flamingo pink: 0.35 pale, 1 deep pink
      this.got = { boxes: 0, feathers: 0, letters: [] };
      // counted for the missions. clean: metres since the last stumble; hungry: metres since the last shrimp
      this.did = {};
      const deeds =
        'turn jump slide slam over under roof fly close bump place clean hungry saved ' +
        'tools magnet double springs rocket bungee carpet';
      for (const deed of deeds.split(' ')) this.did[deed] = 0;

      // trouble
      this.hunt = o.calm ? 0 : 4; // seconds the dogs stay close. A second stumble in that time, and they have him
      this.shock = 0; // seconds he is shaken after a stumble
      this.safe = 0; // seconds in which nothing can hurt him
      this.over = null; // how the ride ended: 'dogs', 'oncoming', or what he hit
      this.events = []; // what has just happened, for the picture and the sound. They empty this list
      this.world.ahead(this.x);
    }
    // from the title straight into the race, without a cut
    begin(o = {}) {
      const w = this.world;
      w.calm = false;
      w.level = o.level || {};
      w.word = o.word || '';
      this.x0 = this.x;
      this.mult = o.mult || 1;
      this.carpets = o.carpets || 0;
      this.score = 0;
      this.t = 0;
      this.hunt = 4;
      w.start(this.x, o);
      this.events.push('start');
    }
    // the head start: ten seconds on a big rocket. Only in the first seconds of a ride, before the first tunnel is dug
    headStart() {
      const w = this.world,
        time = 10,
        land = w.reach(time, PUSH.head, this.x, this.v);
      w.leg.to = Math.max(w.leg.to, land + 400);
      w.keep = [land - 12, land + speedAt(land - this.x0) * 2.4];
      for (const k of ['tool', 'letter', 'box']) w[k] = Math.max(w[k], land + 90);
      this.take('rocket', time, PUSH.head);
    }
    get far() {
      return this.x - this.x0;
    }
    get flying() {
      return this.has.rocket > 0 || this.has.bungee > 0;
    }
    get grounded() {
      return this.h <= this.floor + 0.03 && this.vy <= 0;
    }
    // 0 to 4, from pale to coral
    get pinkness() {
      return Math.min(4, Math.floor((this.pink - 0.35) / 0.1624));
    }
    get times() {
      return (this.mult + this.pinkness) * (this.has.double > 0 ? 2 : 1);
    }

    press(key) {
      if (this.over) return;
      if (key === 'left' || key === 'right') {
        const to = clamp(this.lane + (key === 'left' ? -1 : 1), -1, 1);
        if (to === this.lane) {
          this.events.push('edge');
          return;
        }
        this.from = this.lane;
        this.lane = to;
        this.back = false;
        this.did.turn++;
        this.events.push('turn');
        // pressing too early still counts: you jump as soon as you land
      } else if (key === 'up') this.queued = this.vy < 0 ? 1 : 0.16;
      else if (key === 'down' && !this.flying) {
        if (this.h > this.floor + 0.05) {
          this.vy = Math.min(this.vy, -Math.max(14, 9 * Math.sqrt(this.h - this.floor)));
          this.glide = false;
          this.slam = true;
          this.did.slam++;
          this.events.push('slam');
        } else this.events.push('slide');
        this.duck = SLIDE;
        this.did.slide++;
      } else if (key === 'carpet' && this.has.carpet <= 0 && this.carpets > 0 && !this.flying) {
        this.carpets--;
        this.has.carpet = this.most.carpet = TOOLS.carpet();
        this.did.carpet++;
        this.events.push('carpet');
      }
    }
    // changing lane starts at once and goes in a straight line, with no slow beginning or end. That is what makes it feel
    // direct. Because the angle is always the same, it gets quicker as you do. The softness is all in the body (motion.js)
    sideways() {
      const d = this.lane * LANE - this.z,
        most = (this.back ? 5 : (SIDE * this.v) / this.push) * DT,
        go = clamp(d, -most, most);
      this.z += go;
      this.vz = go / DT;
      if (!go) this.back = false;
    }
    // the highest thing under the wheels
    ground() {
      let y = 0,
        m = 0,
        on = 'road';
      for (const t of this.world.things) {
        if (
          (t.is !== 'block' && t.is !== 'car' && t.is !== 'ramp') ||
          t.gone ||
          Math.abs(this.z - t.lane * LANE) > 1.3
        )
          continue;
        const d = this.x - at(t, this.x);
        if (d < -0.1 || d > t.len + 0.55) continue;
        const top = t.is === 'ramp' ? ROOF * clamp(d / t.len, 0, 1) : t.top;
        if (this.h >= top - 0.5 && top > y) {
          y = top;
          m = t.is === 'ramp' ? ROOF / t.len : 0;
          on = t.is === 'ramp' ? 'ramp' : 'roof';
        }
      }
      this.slope = m;
      this.on = on;
      return y;
    }
    upDown() {
      const y = (this.floor = this.ground()),
        jump = () => {
          this.vy = JUMP * (this.has.springs > 0 ? 1.42 : 1) + (this.slope ? 1.5 : 0);
          this.duck = 0;
          this.queued = 0;
          this.since = 9;
          this.slam = false;
          this.did.jump++;
          this.events.push('jump');
        };
      if (this.has.rocket > 0) {
        this.vy += (clamp((FLY - this.h) * 2.6, -12, 17) - this.vy) * 8 * DT;
        this.h += this.vy * DT;
      } else if (this.has.bungee > 0) {
        this.hook.t += DT;
        const h = bounceAt(this.hook.t, this.hook.from);
        this.vy = (h - this.h) / DT;
        this.h = h;
      } else if (this.h > y + 0.02 || this.vy > 0) {
        this.since += DT;
        // a moment too late counts as well
        if (this.queued > 0 && this.since < 0.15 && this.vy <= 0) {
          jump();
          return;
        }
        if (this.glide) this.vy += (-9 - this.vy) * 3 * DT;
        else this.vy -= G * DT;
        this.h += this.vy * DT;
        // a ramp rises faster than you jump: it carries you
        if (this.slope && this.h < y) this.h = y;
        if (this.h <= y + 0.02 && this.vy <= 0) this.land(y);
      } else {
        this.h = y;
        this.vy = 0;
        this.since = 0;
        if (this.queued > 0) jump();
      }
    }
    land(y) {
      this.hit = -this.vy;
      this.h = y;
      this.vy = 0;
      this.glide = false;
      this.since = 0;
      if (this.hit > 4) this.events.push('land');
      // slammed down: slide on from here
      if (this.slam) this.duck = Math.max(this.duck, SLIDE * 0.75);
      this.slam = false;
    }
    // pick up a tool
    take(tool, time, push = PUSH[tool]) {
      const w = this.world;
      time = time || TOOLS[tool](w.level[tool] || 0);
      this.has[tool] = this.most[tool] = time;
      this.did.tools++;
      this.did[tool]++;
      this.events.push('tool:' + tool);
      if (tool !== 'rocket' && tool !== 'bungee') return;
      const other = tool === 'rocket' ? 'bungee' : 'rocket';
      this.has[other] = 0;
      this.push = push;
      this.duck = 0;
      this.queued = 0;
      this.glide = false;
      this.hook = { t: 0, from: this.h };
      // shrimp in the sky, all along the flight that starts now
      let x = this.x,
        v = this.v,
        l = this.lane,
        to = l,
        bend = 1,
        next = 0.75,
        turn = 1.4;
      for (let t = 0; t < time - 0.15; t += DT) {
        v += (speedAt(x - this.x0) * push - v) * 2 * DT;
        x += v * DT;
        bend = Math.min(1, bend + DT / 0.3);
        if (t > turn) {
          turn = t + 0.9 + w.rand() * 1.1;
          l = to;
          to = w.one(LANES.filter(q => Math.abs(q - l) === 1));
          bend = 0;
        }
        if (t > next) {
          next += 2.6 / v;
          w.feed(
            x + 0.6,
            LANE * lerp(l, to, bend * bend * (3 - 2 * bend)),
            (tool === 'rocket' ? FLY : bounceAt(t, this.h)) + 0.8,
          );
        }
      }
    }
    tools() {
      const w = this.world,
        has = this.has;
      for (const k in has) {
        if (has[k] <= 0) continue;
        has[k] = Math.max(0, has[k] - DT);
        if (has[k]) continue;
        this.events.push('end:' + k);
        if (k !== 'rocket' && k !== 'bungee') continue;
        // glide down to an empty road
        this.glide = true;
        this.push = 1;
        this.vy = Math.min(this.vy, 3);
        this.hook = null;
        this.sweep(this.x + 2, this.x + this.v * 2.3);
      }
      if (this.has.magnet > 0)
        for (const s of w.shrimp)
          if (s.x - this.x < 15 && s.x > this.x - 1) {
            const k = Math.min(1, 10 * DT);
            s.x += (this.x + 0.7 - s.x) * k + this.v * DT;
            s.z += (this.z - s.z) * k;
            s.y += (this.h + 0.9 - s.y) * k;
          }
    }
    // take away everything on the road from a to b (whole patterns, so that no ramp is left without its trucks)
    sweep(a, b) {
      const w = this.world,
        rows = new Set();
      for (const t of w.things) {
        if (t.is === 'pick') continue;
        const q = at(t, this.x);
        if ((q + t.len > a && q < b) || (t.drive && t.meet > a - 5 && t.meet < b)) rows.add(t.row);
      }
      w.things = w.things.filter(t => {
        if (t.is === 'pick' || !rows.has(t.row)) return true;
        const q = at(t, this.x);
        if (q + t.len < this.x - 3) return true;
        this.swept.push({ x: q + t.len / 2, z: t.lane * LANE, len: t.len, top: t.top, kind: t.kind });
        return false;
      });
      for (const q of w.rows) if ((q.end > a && q.x < b) || rows.has(q.x)) q.act = null;
    }
    bump(before) {
      this.did.bump++;
      this.did.clean = 0;
      this.shock = 0.7;
      this.events.push('bump');
      const caught = this.hunt > 0 && this.far > 60 && this.has.carpet <= 0;
      // back to the old lane, or a hop over what we tripped on
      if (before !== undefined) {
        this.lane = this.from;
        this.z = before;
        this.back = true;
      } else {
        this.vy = 6.5;
        this.h += 0.02;
        this.duck = 0;
      }
      if (this.has.carpet > 0) return;
      this.pink = Math.max(0.35, this.pink - 0.17);
      if (caught) {
        this.over = 'dogs';
        this.events.push('caught');
      } else this.hunt = HUNT;
    }
    crash(t) {
      if (this.has.carpet > 0) {
        this.has.carpet = 0;
        this.did.saved++;
        this.sweep(this.x - 2, this.x + this.v * 2 + 14);
        this.safe = 1.05;
        this.vy = 8;
        this.h += 0.02;
        this.events.push('saved');
        return;
      }
      this.over = t.drive && t.drive < 0 ? 'oncoming' : t.kind;
      this.events.push('crash');
    }
    // in the lesson: the step that went wrong once more, from a little before it. Gives back whether there is one
    retry() {
      const row = this.world.rows.find(q => q.say && q.end > this.x - 1);
      if (!row) return false;
      const lane = Math.round(clamp(this.z / LANE, -1, 1));
      Object.assign(this, { x: row.x - 24, z: lane * LANE, lane, h: 0, v: START, back: false, over: null });
      for (const k of ['vy', 'duck', 'queued', 'shock', 'safe', 'hunt']) this[k] = 0;
      return true;
    }
    // a golden feather: up again, and on. to: how far the road is cleared
    revive(to = this.x + this.v * 2.6 + 20) {
      this.over = null;
      this.sweep(this.x - 3, to);
      this.safe = 1.6;
      this.shock = 0;
      this.duck = 0;
      this.vy = 9;
      this.h = 0.03;
      this.v *= 0.7;
      this.hunt = 0;
      this.lane = Math.round(clamp(this.z / LANE, -1, 1));
      this.back = true;
      this.glide = false;
      this.events.push('revive');
    }
    // what does he run into? before: how far to the side he was one step ago
    touch(before) {
      const front = this.x + 0.85; // the front wheel ...
      const back = this.x - 0.45; // ... and the back wheel
      for (const t of this.world.things) {
        if (t.gone) continue;
        const a = at(t, this.x); // where it begins ...
        const off = Math.abs(this.z - t.lane * LANE); // ... and how far beside its middle he is
        if (t.is === 'pick') {
          if (Math.abs(a - this.x - 0.5) <= 0.9 && off <= 1.1 && this.h <= 2) this.pickUp(t);
          continue;
        }
        if (this.flying || this.safe > 0 || (t.is === 'low' && t.done)) continue;
        if (back > a + t.len) this.gotAway(t);
        else if (front <= a) {
          if (off <= 1.25 && a - front < this.v * 0.16) t.near = this.t; // about to hit it
        } else if (this.scrapes(t, front - a, off, before)) {
          this.bump(before);
          return;
        } else if (off <= 1.25 && !this.clears(t, a)) {
          this.hits(t, front - a, before);
          return;
        }
      }
    }
    pickUp(t) {
      t.gone = true;
      if (t.tool) this.take(t.tool);
      else if (t.kind === 'letter') {
        this.got.letters.push(t.letter);
        this.world.word = this.world.word.slice(1);
        this.events.push('letter:' + t.letter);
      } else {
        this.got[t.kind === 'box' ? 'boxes' : 'feathers']++;
        this.events.push(t.kind);
      }
    }
    // he was about to hit it, and changed lane in the last third of a second: points for courage
    gotAway(t) {
      if (!t.near || t.told || t.is === 'low' || t.is === 'high' || this.t - t.near >= 0.32) return;
      t.told = true;
      this.did.close++;
      this.score += 25 * this.times;
      this.events.push('close');
    }
    // turning into the lane of a truck that is right beside him: the shoulder touches it before the wheels do.
    // deep: how far the front wheel is past its beginning
    scrapes(t, deep, off, before) {
      if (t.is !== 'block' && t.is !== 'car') return false;
      if (off > 1.86 || deep <= 0.5 || this.h >= t.top - 0.5) return false;
      const mid = t.lane * LANE;
      return (
        this.lane === t.lane && !this.back && this.vz * (mid - this.z) > 0 && Math.abs(before - mid) > 1.6
      );
    }
    // is he high enough, or low enough, to get past?
    clears(t, a) {
      if (t.is === 'ramp') return this.h >= ROOF * clamp((this.x - a) / t.len, 0, 1) - 0.5;
      if (t.is !== 'low' && t.is !== 'high') return this.h >= t.top - 0.5; // he rides on top of it
      const under = this.duck > 0 && this.h < 0.35;
      const clear = t.is === 'low' ? this.h >= t.top - 0.25 : under || this.h > t.top - 0.15;
      if (clear && !t.done) {
        t.done = true;
        if (t.is === 'low') this.did.over++;
        else if (this.h < 1) this.did.under++;
      }
      return clear;
    }
    // from the side it is only a bump, unless it is coming towards us. Nearly over it is only a trip
    hits(t, deep, before) {
      const aside = Math.abs(before - t.lane * LANE) > 1.25;
      if (aside && !(t.drive < 0 && deep < 0.5)) this.bump(before);
      else if (t.is === 'low' && this.h > 0.22) {
        t.done = true;
        this.bump();
      } else this.crash(t);
    }
    eat() {
      for (const s of this.world.shrimp)
        if (
          !s.gone &&
          Math.abs(s.x - this.x - 0.6) < 0.8 &&
          Math.abs(s.z - this.z) < 1.0 &&
          Math.abs(s.y - this.h - 0.8) < 1.15
        ) {
          s.gone = true;
          this.eaten++;
          this.did.hungry = 0;
          this.pink = Math.min(1, this.pink + 0.0032);
          this.events.push('eat');
        }
    }
    // the ride is over. If the dogs have got him, the bicycle skids to a stop. Whoever was in the air falls down
    stop() {
      if (this.over === 'dogs') {
        this.v *= Math.exp(-5 * DT);
        this.x += this.v * DT;
      }
      if (this.h > this.floor) {
        this.vy = Math.min(0, this.vy) - G * DT;
        this.h = Math.max(this.floor, this.h + this.vy * DT);
      }
    }
    step() {
      if (this.over) {
        this.stop();
        return;
      }
      const w = this.world,
        before = this.z;
      this.t += DT;
      for (const k of ['duck', 'queued', 'shock', 'safe', 'hunt']) this[k] = Math.max(0, this[k] - DT);
      const want = w.calm ? 7 : speedAt(this.far) * this.push,
        go = this.v * DT;
      this.v += (want - this.v) * (want > this.v ? 2 : 4) * DT;
      this.x += go;
      w.ahead(this.x);
      this.sideways();
      this.upDown();
      this.tools();
      this.touch(before);
      if (this.over) return;
      this.eat();
      this.score += go * this.times;
      const d = this.did;
      d.clean += go;
      d.hungry += go;
      if (this.on === 'roof' && this.grounded) d.roof += go;
      if (this.flying) d.fly += go;
      const hole = w.holes[0];
      if (hole && !hole.told && this.x > hole.to - 12) {
        hole.told = true;
        this.place = hole.place;
        d.place++;
        this.events.push('place');
      }
    }
  }

  return {
    Rider,
    clamp,
    lerp,
    at,
    speedAt,
    hardAt,
    haste,
    bounceAt,
    KINDS,
    PLACES,
    INSIDE,
    TOOLS,
    PUSH,
    LANE,
    LANES,
    ROOF,
    RAMP,
    TUNNEL,
    LEG,
    STAY,
    SLIDE,
    SIDE,
    HUNT,
    FLY,
    HIGH,
    LOW,
    RISE,
    PERIOD,
    START,
    TOP,
    DT,
    JUMP,
    G,
  };
})();

// for the tests, which run without a browser
if (typeof module !== 'undefined') {
  globalThis.Run = Run;
  require('./world.js');
  require('./bot.js');
  module.exports = Run;
}
