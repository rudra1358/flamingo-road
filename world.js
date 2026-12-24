/*
  world.js: lays out the road ahead.

  The road is made of patterns: one obstacle, a convoy with a ramp, a slalom, trucks that come towards you ... Each
  pattern is a method of World: it gets the place where it begins, puts things down, and gives back where it ends.
  more() picks the next one by lot. The further you get, the more often it picks the hard ones, and the less room it
  leaves between them.

  Every pattern has a "way through": a list of lanes to be in and moves to make (this.rows). That is how we know
  that the road can always be ridden, however hard it gets. The robot in bot.js rides along it.
*/
{
  const {
    lerp,
    at,
    speedAt,
    hardAt,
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
    START,
    JUMP,
    G,
  } = Run;

  // from: first allowed after this many metres; often: how likely, h is how hard it is now; room: metres it may need
  const PATTERNS = {
    single: { from: 0, often: h => 3.2 - 2.2 * h, room: 14 },
    feast: { from: 130, often: h => 0.9 - 0.5 * h, room: 110 },
    convoy: { from: 220, often: h => 1.6 + 0.2 * h, room: 100 },
    oncoming: { from: 340, often: h => 0.8 + 1.3 * h, room: 24 },
    corridor: { from: 640, often: h => 1.0 + 1.2 * h, room: 125 },
    walls: { from: 640, often: h => 0.9 + 1.1 * h, room: 70 },
    roofs: { from: 650, often: h => 0.5 + 0.8 * h, room: 130 },
    slalom: { from: 750, often: h => 0.7 + 1.2 * h, room: 150 },
    traffic: { from: 900, often: h => 0.4 + 0.9 * h, room: 24 },
    rush: { from: 1300, often: h => 1.4 * h, room: 150 },
    weave: { from: 1800, often: h => 1.4 * h, room: 150 },
  };

  class World {
    constructor(seed, o = {}) {
      this.seed = seed >>> 0;
      this.id = 0;
      this.things = [];
      this.shrimp = [];
      this.rows = [];
      this.holes = [];
      this.way = 0; // the lane the way through is in
      this.free = [0, 0, 0]; // per lane: up to here nothing may stand still, something drives there
      this.ends = [-99, -99, -99]; // per lane: where the last thing ends
      this.level = o.level || {};
      this.word = o.word || '';
      this.calm = !!o.calm;
      this.start(o.x0 || 0, o);
    }
    // the road becomes a race from here on
    start(from, o = {}) {
      this.x0 = from - (o.far || 0); // how hard the road is depends on where the ride began. far: see run.js
      this.x = from + 46;
      this.free.fill(from);
      this.last = '';
      this.busy = 0;
      this.keep = null;
      this.v = START;
      this.hard = 0;
      const place = o.place !== undefined ? o.place : this.leg ? this.leg.place : 0;
      this.leg = this.stretch(place, from, this.calm ? Infinity : from + 520);
      this.tool = from + 200;
      this.given = o.surprise ? 2 : 0;
      this.box = from + 420 + 400 * this.rand();
      this.feather = from + 900 + 1600 * this.rand();
      this.letter = from + 130;
      this.lesson = o.lesson ? 0 : -1;
    }
    // a piece of the road between two tunnels: which place it is, and which one comes after it
    stretch(place, from, to) {
      return { place, next: (place + 1) % PLACES.length, from, to };
    }
    rand() {
      this.seed = (this.seed + 0x6d2b79f5) >>> 0;
      let t = this.seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    one(list) {
      return list[Math.floor(this.rand() * list.length)];
    }

    // ---- putting things down
    put(kind, lane, x, more) {
      const k = KINDS[kind] || { is: 'pick', len: 0.6, top: 1 };
      const t = {
        id: this.id++,
        kind,
        is: k.is,
        lane,
        x,
        len: k.len,
        top: k.top,
        row: this.x,
        place: this.inside ? -1 : this.leg.place,
        look: Math.floor(this.rand() * 1e6),
        ...more,
      };
      this.things.push(t);
      this.ends[lane + 1] = Math.max(this.ends[lane + 1], x + t.len);
      return t;
    }
    some(is, lane, x, more) {
      return this.put(this.one((this.inside ? INSIDE : PLACES[this.leg.place])[is]), lane, x, more);
    }
    feed(x, z, y) {
      this.shrimp.push({ x, z, y, id: this.id++ });
    }
    // metres from shrimp to shrimp
    get every() {
      return 1.1 + this.v * 0.055;
    }
    line(lane, from, to, y = () => 0.8) {
      for (let q = from; q <= to; q += this.every) this.feed(q, lane * LANE, y(q));
    }
    // shrimp along the curve of a jump
    arc(lane, mid, base = 0) {
      const top = (JUMP * JUMP) / 2 / G,
        long = ((2 * JUMP) / G) * this.v; // height and length of a jump at this speed
      for (let i = -3; i <= 3; i++) {
        const u = i / 7.4;
        this.feed(mid + u * long, lane * LANE, base + 0.78 + top * (1 - 4 * u * u));
      }
    }
    // one step of the way through. soft: missing it costs shrimp, not the ride
    go(x, end, lane, act = null, soft = false) {
      this.way = lane;
      const q = { x, end, lane, act, soft };
      this.rows.push(q);
      return q;
    }
    lane(change = false) {
      return this.one(LANES.filter(l => Math.abs(l - this.way) <= 1 && !(change && l === this.way)));
    }

    // something in a lane that is not the way through
    shut(l, x) {
      if (this.free[l + 1] > x) return x;
      const k = this.rand(),
        h = this.hard;
      if (k < 0.34 + 0.18 * h) {
        const t = this.some('block', l, x);
        return x + t.len;
      }
      if (k < 0.54 + 0.12 * h) {
        const t = this.some('car', l, x);
        return x + t.len;
      }
      if (k < 0.82 + 0.1 * h) {
        const t = this.some(this.rand() < 0.5 ? 'low' : 'high', l, x);
        return x + t.len;
      }
      return x;
    }
    // something you jump over or slide under, in the way through
    hurdle(lane, x, is = this.rand() < 0.52 ? 'low' : 'high') {
      const t = this.some(is, lane, x);
      if (is === 'low') this.arc(lane, x + t.len / 2);
      else this.line(lane, x - 4, x + 4, () => 0.62);
      return t;
    }

    // ---- patterns: each starts at x and returns where it ends
    single(x) {
      const way = this.lane(),
        can = this.free[way + 1] <= x;
      let end = x + 1.5,
        act = null;
      if (can && this.rand() < 0.58 + 0.25 * this.hard) {
        const t = this.hurdle(way, x);
        act = t.is === 'low' ? 'jump' : 'duck';
        end = x + t.len;
      } else this.line(way, x - 5, x + 7);
      for (const l of LANES) if (l !== way) end = Math.max(end, this.shut(l, x));
      this.go(x, end, way, act);
      return end;
    }
    // nothing to dodge: a snake of shrimp from lane to lane
    feast(x) {
      const turns = 2 + Math.floor(this.rand() * 2),
        long = this.v * 0.75,
        bend = this.v * 0.24;
      let l = this.way;
      for (let i = 0; i < turns; i++) {
        this.line(l, x, x + long);
        this.go(x, x + long, l, null, true);
        x += long + 1;
        if (i === turns - 1) break;
        const to = this.lane(true);
        for (let u = 0.2; u < 1; u += this.every / bend)
          this.feed(x + u * bend, LANE * lerp(l, to, u * u * (3 - 2 * u)), 0.8);
        this.way = l = to;
        x += bend + 1;
      }
      return x;
    }
    // all three lanes shut: you have to jump or slide
    walls(x) {
      if (Math.max(...this.free) > x) return this.single(x);
      const n = 1 + (this.rand() < this.hard * 1.4 ? 1 : 0) + (this.rand() < this.hard - 0.3 ? 1 : 0),
        way = this.lane();
      let end = x;
      for (let i = 0; i < n; i++) {
        const same = this.rand() < 0.55,
          is = this.rand() < 0.5 ? 'low' : 'high';
        let mine;
        for (const l of LANES) {
          const k = same ? is : this.rand() < 0.5 ? 'low' : 'high';
          if (l === way) mine = this.hurdle(l, x, k);
          else this.some(k, l, x);
        }
        end = x + 1.5;
        this.go(x, end, way, mine.is === 'low' ? 'jump' : 'duck');
        if (i < n - 1) x += this.v * lerp(1.5, 0.66, this.hard) + 1.5;
      }
      return end;
    }
    // a row of parked trucks or buses. Between some of them you may have to leap
    trucks(l, x, n, leaps = false) {
      const list = [];
      for (let i = 0; i < n; i++) {
        const t = this.some('block', l, x);
        list.push(t);
        x += t.len;
        if (i < n - 1) {
          const leap =
            leaps && !(i && list[i - 1].leap) && this.rand() < 0.5 * this.hard + 0.1 ? this.v * 0.24 : 0.5;
          t.leap = leap > 1;
          x += leap;
        }
      }
      return list;
    }
    // a ramp, and trucks to ride along on
    climb(l, x, n) {
      this.put('ramp', l, x);
      const list = this.trucks(l, x + RAMP, n, true),
        end = list[n - 1].x + list[n - 1].len;
      let from = x,
        act = 'ramp';
      this.line(l, x + 1.5, x + RAMP - 0.5, q => 0.8 + (ROOF * (q - x)) / RAMP);
      list.forEach((t, i) => {
        if (i < n - 1 && !t.leap) return;
        const e = t.x + t.len;
        this.line(l, Math.max(from, x + RAMP) + 1.5, e - 2.5, () => ROOF + 0.8);
        this.go(from, e, l, act);
        act = null;
        if (t.leap) {
          const next = list[i + 1].x;
          this.arc(l, (e + next) / 2, ROOF);
          this.go(e, next, l, 'jump');
          from = next;
        }
      });
      this.fall = this.v * 0.48;
      return end;
    }
    convoy(x) {
      const n = 2 + Math.floor(this.rand() * (2 + 1.5 * this.hard)),
        up = this.lane(),
        rest = LANES.filter(l => l !== up);
      if (this.free[up + 1] > x) return this.single(x);
      const end = this.climb(up, x, n);
      let last = end;
      for (const l of rest) {
        if (this.free[l + 1] > x) continue;
        const k = this.rand();
        if (k < 0.4) {
          const t = this.trucks(l, x + this.rand() * 5, Math.max(1, n - 1));
          last = Math.max(last, t[t.length - 1].x + t[t.length - 1].len);
        } else if (k < 0.85)
          for (let q = x + 2; q < end - 3; q += this.v * lerp(1.35, 0.8, this.hard) + 2) this.hurdle(l, q);
      }
      return last;
    }
    // walls of trucks to the left and right, and things to clear in between
    corridor(x) {
      if (Math.max(...this.free) > x) return this.single(x);
      const way = this.lane(),
        beats = 2 + Math.floor(this.rand() * (1.6 + 1.6 * this.hard)),
        step = this.v * lerp(1.55, 0.68, this.hard) + 1;
      let q = x + 3;
      for (let i = 0; i < beats; i++) {
        const t = this.hurdle(way, q);
        this.go(q, q + t.len, way, t.is === 'low' ? 'jump' : 'duck');
        q += step;
      }
      const end = q - step + 3;
      let last = end;
      for (const l of LANES)
        if (l !== way) {
          let p = x;
          if (this.rand() < 0.35) {
            this.put('ramp', l, p);
            p += RAMP;
            this.line(l, p + 1, p + 14, () => ROOF + 0.8);
          }
          while (p < end) {
            const t = this.some('block', l, p);
            p += t.len + 0.5;
          }
          last = Math.max(last, p - 0.5);
        }
      this.go(end, last, way);
      return last;
    }
    // up a ramp, and then over the roofs from lane to lane
    roofs(x) {
      if (Math.max(...this.free) > x) return this.convoy(x);
      const hops = 1 + (this.rand() < 0.35 + this.hard * 0.5 ? 1 : 0),
        over = Math.max(8, this.v * 0.26 + 3),
        many = this.v > 20 ? 3 : 2;
      let l = this.lane(),
        from = x,
        act = 'ramp';
      this.put('ramp', l, x);
      this.line(l, x + 1.5, x + RAMP - 0.5, q => 0.8 + (ROOF * (q - x)) / RAMP);
      const row = (lane, q) => {
        const last = this.trucks(lane, q, many).pop();
        return last.x + last.len;
      };
      let end = row(l, x + RAMP);
      for (let i = 0; i < hops; i++) {
        const to = this.one(LANES.filter(k => Math.abs(k - l) === 1)),
          s = Math.max(end - over, this.ends[to + 1] + 0.5); // not into the trucks of the hop before
        this.line(l, Math.max(from, x + RAMP) + 1.5, s, () => ROOF + 0.8);
        this.go(from, s + 1, l, act, i > 0);
        act = null;
        end = row(to, s);
        from = s + 1;
        l = to;
      }
      this.line(l, from + this.v * 0.3 + 2, end - 2, () => ROOF + 0.8);
      this.go(from, end, l, null, true);
      this.fall = this.v * 0.48;
      return end;
    }
    // one gap after the other, each in another lane
    slalom(x) {
      if (Math.max(...this.free) > x) return this.single(x);
      const n = 3 + Math.floor(this.rand() * (1 + 2.5 * this.hard));
      let end = x;
      for (let i = 0; i < n; i++) {
        const way = this.lane(true);
        end = x + 2;
        for (const l of LANES)
          if (l !== way) {
            const t = this.some(this.rand() < 0.45 ? 'block' : 'car', l, x);
            end = Math.max(end, x + t.len);
          }
        this.line(way, x - 1, end);
        this.go(x, end, way);
        if (i < n - 1) x = end + this.v * lerp(1.3, 0.46, this.hard);
      }
      return end;
    }
    // one small thing right after the other, and each asks for another move than the one before
    rush(x) {
      if (Math.max(...this.free) > x) return this.single(x);
      const n = 3 + Math.floor(this.rand() * (1 + 3 * this.hard));
      let act = null,
        end = x;
      for (let i = 0; i < n; i++) {
        act = this.one(['jump', 'duck', 'turn'].filter(a => a !== act));
        const way = act === 'turn' ? this.lane(true) : this.way;
        end = x + 1.5;
        if (act === 'turn') this.line(way, x - 2, x + 3);
        else this.hurdle(way, x, act === 'jump' ? 'low' : 'high');
        for (const l of LANES)
          if (l !== way) {
            const t = this.some(this.one(['car', 'low', 'high']), l, x);
            end = Math.max(end, x + t.len);
          }
        this.go(x, end, way, act === 'turn' ? null : act);
        if (i < n - 1) x = end + this.v * lerp(1, 0.6, this.hard);
      }
      return end;
    }
    // trucks coming towards us in two lanes at once. Behind them the next two, and there another lane is free
    weave(x) {
      if (Math.max(...this.free) > x) return this.oncoming(x);
      const n = 2 + Math.floor(this.rand() * (1 + 2 * this.hard));
      let end = x;
      for (let i = 0; i < n; i++) {
        const way = this.lane(i > 0);
        end = x + 6;
        for (const l of LANES) if (l !== way) this.meet(l, x);
        this.line(way, x - 5, x + 5);
        this.go(x, end, way);
        if (i < n - 1) x = end + this.v * lerp(1.3, 0.75, this.hard);
      }
      return end;
    }
    // a truck that comes towards us, and passes us at x
    meet(lane, x) {
      this.some('block', lane, x, { meet: x, drive: -0.55 - 0.15 * this.hard });
      this.free[lane + 1] = x + 95;
    }
    // trucks coming towards us
    oncoming(x) {
      const way = this.lane(),
        others = LANES.filter(l => l !== way && this.free[l + 1] <= x);
      let end = x + 6;
      if (!others.length) return this.single(x);
      const lead = this.one(others),
        both = others.length > 1 && this.rand() < this.hard;
      for (const l of others)
        if (l === lead || both) {
          const m = x + (l === lead ? 0 : this.v * 0.4 * this.rand());
          this.meet(l, m);
          end = Math.max(end, m + 6);
        } else end = Math.max(end, this.shut(l, x));
      let act = null;
      if (this.free[way + 1] <= x && this.rand() < 0.2 + 0.6 * this.hard)
        act = this.hurdle(way, x + 1).is === 'low' ? 'jump' : 'duck';
      else this.line(way, x - 6, x + 6);
      this.go(x + (act ? 1 : 0), end, way, act);
      return end;
    }
    // slower traffic going our way. 90 m more must be free there: a truck that comes towards us has to be past it first
    traffic(x) {
      const way = this.lane(),
        can = LANES.filter(l => l !== way && this.free[l + 1] <= x - 90 && this.ends[l + 1] < x - 46);
      if (!can.length) return this.single(x);
      let end = x + 5;
      for (const l of LANES) {
        if (l === way) continue;
        if (can.includes(l)) {
          const t = this.some(this.rand() < 0.35 ? 'block' : 'car', l, x, { meet: x, drive: 0.35 });
          this.free[l + 1] = x + t.len + 22;
          end = Math.max(end, x + t.len * 1.6 + 2);
        } else end = Math.max(end, this.shut(l, x));
      }
      this.line(way, x - 6, end);
      this.go(x, end, way);
      return end;
    }

    // ---- things to pick up, between the patterns
    // where a flight of so many seconds ends
    reach(time, push, x = this.x, v = this.v) {
      for (; time > 0; time -= 1 / 30) {
        v += (speedAt(x - this.x0) * push - v) / 16;
        x += v / 30;
      }
      return x;
    }
    lands(tool) {
      return this.reach(TOOLS[tool](this.level[tool] || 0), PUSH[tool]);
    }
    extras(x) {
      const drop = (kind, more, room = 0.7) => {
        const l = this.lane();
        if (this.free[l + 1] > x + 2) return false;
        this.put(kind, l, x, { y: 1.0, ...more });
        this.go(x, x + 1, l, null, true);
        this.x = x + this.v * room + 4;
        return true;
      };
      if (x > this.tool) {
        const list = Object.keys(TOOLS).filter(
          k =>
            k !== 'carpet' &&
            k !== this.had &&
            ((k !== 'rocket' && k !== 'bungee') || this.lands(k) + this.v * 3 < this.leg.to - 20),
        );
        const first = ['rocket', 'bungee'][this.given];
        const k = first && list.includes(first) ? first : this.one(list);
        if (!drop(k, { tool: k }, 1.3)) return false;
        this.given++;
        this.had = k;
        this.tool = x + this.v * (16 + 10 * this.rand()); // the next one in 16 to 26 seconds, however fast we are
        if (k === 'rocket' || k === 'bungee') {
          const land = this.lands(k);
          this.keep = [land - 12, land + speedAt(land - this.x0) * 2.4];
        }
        return true;
      }
      // One letter at a time: which one is next is known only when this one has been picked up or missed
      if (this.word && x > this.letter && !this.things.some(t => t.letter && !t.gone)) {
        if (!drop('letter', { letter: this.word[0] })) return false;
        this.letter = x + 230 + 160 * this.rand();
        return true;
      }
      if (x > this.box) {
        if (!drop('box')) return false;
        this.box = x + 650 + 500 * this.rand();
        return true;
      }
      if (x > this.feather) {
        if (!drop('feather')) return false;
        this.feather = x + 1900 + 1800 * this.rand();
        return true;
      }
      return false;
    }
    // out of one place and into the next. In here only small things: the ceiling is low
    tunnel() {
      const from = this.leg.to,
        to = from + TUNNEL,
        place = this.leg.next;
      this.holes.push({ from, to, place, id: this.id++ });
      this.inside = true;
      let x = Math.max(from + 26, this.x);
      const step = () => this.v * lerp(1.5, 0.8, this.hard) + 2;
      for (; x < to - 18; x += step()) {
        this.x = x;
        const way = this.lane(),
          can = this.free[way + 1] <= x;
        let act = null;
        if (can && this.rand() < 0.6) act = this.hurdle(way, x).is === 'low' ? 'jump' : 'duck';
        else this.line(way, x - 5, x + 6);
        for (const l of LANES)
          if (l !== way && this.free[l + 1] <= x && this.rand() < 0.55 + 0.3 * this.hard)
            this.some(this.rand() < 0.3 ? 'car' : this.rand() < 0.5 ? 'low' : 'high', l, x);
        this.go(x, x + 2.6, way, act);
      }
      this.inside = false;
      this.leg = this.stretch(place, to, to + Math.max(LEG, this.v * STAY));
      this.x = Math.max(x - step(), to) + this.v * 1.2;
    }
    // A slow phone has not finished painting the next place (see stages.js). So this tunnel leads somewhere else, and the
    // place that was missed comes after that
    detour(hole, place) {
      if (this.leg.from === hole.to) Object.assign(this.leg, { place, next: hole.place });
      hole.place = place;
    }
    // the first ride ever: one move at a time, with time to read
    teach(x) {
      const n = this.lesson++;
      let end = x + 2;
      this.fall = 0;
      if (n === 0) {
        const t = this.some('block', 0, x);
        for (const l of [-1, 1]) this.line(l, x - 2, x + 10);
        this.go(x, x + t.len, 1).say = 'turn';
        end = x + t.len;
      } else if (n === 1) {
        for (const l of LANES) this.hurdle(l, x, 'low');
        this.go(x, x + 1.5, this.way, 'jump').say = 'up';
      } else if (n === 2) {
        for (const l of LANES) this.hurdle(l, x, 'high');
        this.go(x, x + 1.5, this.way, 'duck').say = 'down';
      } else {
        end = this.climb(0, x, 2);
        this.lesson = -1;
        this.rows[this.rows.length - 1].say = 'ramp';
      }
      this.x = end + this.v * 1.9 + (this.fall || 0);
      return true;
    }

    more() {
      const far = this.x - this.x0,
        x = this.x;
      this.v = speedAt(far);
      this.hard = hardAt(far);
      this.fall = 0;
      if (this.lesson >= 0) return this.teach(x);
      if (this.leg.to - x < this.v) return this.tunnel();
      // where a flight comes down
      if (this.keep && x > this.keep[0]) {
        this.x = Math.max(x, this.keep[1]);
        this.keep = null;
        return;
      }
      if (this.extras(x)) return;
      const room = Math.min(this.leg.to, this.keep ? this.keep[0] : Infinity) - x;
      const list = Object.entries(PATTERNS).filter(
        ([k, p]) => far >= p.from && p.room < room && k !== this.last && !(k === 'feast' && this.busy < 3),
      );
      let name = 'single';
      if (this.busy > 7 && PATTERNS.feast.room < room) name = 'feast';
      else if (list.length) {
        let q = this.rand() * list.reduce((s, [, p]) => s + p.often(this.hard), 0);
        name = list[list.length - 1][0];
        for (const [k, p] of list) {
          q -= p.often(this.hard);
          if (q < 0) {
            name = k;
            break;
          }
        }
      } else if (room < PATTERNS.single.room) {
        this.x = Math.max(x + 1, x + room);
        return;
      }
      this.last = name === 'single' ? '' : name;
      this.busy = name === 'feast' ? 0 : this.busy + 1;
      const end = this[name](x);
      this.x =
        end + this.fall + this.v * lerp(1.8, 0.45, Math.pow(this.hard, 0.75)) * (0.92 + 0.3 * this.rand());
      if (name !== 'feast' && this.x - end - this.fall > 20 && this.rand() < 0.4)
        this.line(this.way, end + this.fall + 5, this.x - 8);
    }
    ahead(x) {
      if (!this.calm) while (this.x < x + 330) this.more();
      if ((this.tick = (this.tick || 0) + 1) % 24) return; // tidy up what is behind us, five times a second
      this.things = this.things.filter(t => at(t, x) + t.len > x - 16 && !t.gone);
      this.shrimp = this.shrimp.filter(s => s.x > x - 8 && !s.gone);
      while (this.rows.length > 2 && this.rows[1].end < x - 30) this.rows.shift();
      while (this.holes.length && this.holes[0].to < x - 60) this.holes.shift();
    }
  }

  Object.assign(Run, { World, PATTERNS });
}
