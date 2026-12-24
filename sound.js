/*
  sound.js: everything you hear. There are no sound files: noises.js and instruments.js work out every sound, stock.js
  keeps them, band.js plays the music. This file decides what is heard when, and mixes it.

    plan()   which sounds will be needed, the first ones first
    wake()   at the first touch or key: browsers do not allow any sound before that
    event()  something has happened. What it sounds like is written in the table HEARD
    step()   once per picture: tyres, wind and dogs follow the ride, and the band plays on
    hush()   the game is paused, or nobody looks at the page

  The way of the sound:

    band             ->  music knob  ->  tunnel  ->  height  ->  room for noises  ->  world
    noises, loops    ->  sound knob  ->  world, and in a tunnel an echo as well
    buttons          ->  sound knob  ->  straight on, so that they can be heard in the pause

    world, buttons   ->  compressor (evens out loud and quiet)  ->  limiter (never too loud)  ->  loudspeaker
*/
import { Band, needs } from './band.js';
import { LOOPS, NOISES, TAKES } from './noises.js';
import { Stock } from './stock.js';

// shrimp eaten one after another climb up the scale (in semitones), and then go up and down at its top
const CLIMB = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16, 17, 19, 21, 19, 17, 16, 14, 12, 14, 16, 17, 19],
  TOP = 12; // from this place in the list on it goes round
const MOST = 28; // so many noises at the same time are enough
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/*
  What happens, and how it sounds. s is the Sound, r the rider.
    loud    1 is as loud as the tune          loose   the pitch differs by up to this part every time, so that nothing
    high    2 is an octave higher                     ever sounds twice the same
    side    -1 left, 1 right                  wait    seconds
*/
const HEARD = {
  // --------------------------------------------------------------- riding
  start(s) {
    s.band.play('ride', { rollIn: true, wait: 0.3 });
    s.play('bigBark', { loud: 0.8, side: -0.3 });
    s.play('bark', { loud: 0.7, side: 0.35, wait: 0.25 });
    s.play('bell', { loud: 0.7, wait: 0.42 });
    s.play('honk', { loud: 0.8, wait: 0.7 });
  },
  turn: (s, r) => s.play('turn', { loud: 0.5, loose: 0.08, side: r.lane * 0.35 }),
  edge: s => s.play('turn', { loud: 0.35, high: 0.7, loose: 0.05 }),
  jump(s, r) {
    s.play('jump', { loud: 0.6, loose: 0.05 });
    if (r.has.springs > 0) s.play('springs', { loud: 0.5, loose: 0.04 });
  },
  slide: s => s.play('slide', { loud: 0.55, loose: 0.05 }),
  slam(s) {
    s.heavy = true;
    s.play('turn', { loud: 0.5, high: 0.7 });
  },
  land(s) {
    if (s.heavy) {
      s.play('slam', { loud: 1, loose: 0.05 });
      s.play('slide', { loud: 0.4, wait: 0.04 });
    } else s.play('land', { loud: 0.65, loose: 0.08 });
    s.heavy = false;
  },
  close(s) {
    s.play('near', { loud: 1, loose: 0.08 });
    s.play('bell', { loud: 0.45, wait: 0.12 });
  },

  // --------------------------------------------------------------- shrimp and tools
  eat(s) {
    const { now } = s;
    if (now - s.ate < 0.045) return;
    s.streak = now - s.ate < 0.6 ? s.streak + 1 : 0;
    s.ate = now;
    const n = s.streak < TOP ? s.streak : TOP + ((s.streak - TOP) % (CLIMB.length - TOP));
    s.play('eat', { loud: n < TOP ? 0.42 : 0.3, high: 2 ** (CLIMB[n] / 12) });
  },
  'tool:magnet': s => s.tool('magnet'),
  'tool:double': s => s.tool('double'),
  'tool:springs': s => s.tool('springs'),
  'tool:rocket': s => s.tool('rocket', 1.1),
  'tool:bungee': s => s.tool('bungee', 1),
  carpet: s => s.tool('carpet'),
  end: s => s.play('toolGone', { loud: 0.6 }),
  box: s => s.play('box', { loud: 0.8 }),
  feather: s => s.play('feather', { loud: 1 }),
  letter: s => s.play('letter', { loud: 0.9 }),
  place(s) {
    s.play('near', { loud: 0.9, high: 0.75 });
    s.play('good', { loud: 0.7 });
    s.play('honk', { loud: 0.6, wait: 0.35 });
  },

  // --------------------------------------------------------------- trouble
  bump(s) {
    s.play('bump', { loud: 1.2, loose: 0.06 });
    s.play('honk', { loud: 0.9, high: 1.18, wait: 0.06 });
    s.play('growl', { loud: 0.6, wait: 0.2 });
    s.bark = 0.35;
    s.room(0.5, 0.35);
  },
  saved(s) {
    s.play('saved', { loud: 1.2 });
    s.room(0.45, 0.5);
  },
  crash(s) {
    s.band.brake();
    s.play('crash', { loud: 1.4 });
    s.play('honk', { loud: 0.9, high: 0.8, wait: 0.12 });
    s.play('bark', { loud: 0.45, side: 0.3, wait: 1.0 });
  },
  caught(s) {
    s.band.brake();
    s.play('honk', { loud: 1, high: 1.2 });
    [0.15, 0.5, 0.95, 1.4].forEach((wait, i) =>
      s.play(i % 2 ? 'bark' : 'bigBark', { loud: 1, loose: 0.05, side: i % 2 ? 0.4 : -0.4, wait }),
    );
  },
  revive(s) {
    s.band.play('ride', { rollIn: true, wait: 0.1 });
    s.play('revive', { loud: 1 });
  },

  // --------------------------------------------------------------- the page
  tap: s => s.play('tap', { loud: 0.7 }),
  open: s => s.play('open', { loud: 0.6 }),
  shut: s => s.play('shut', { loud: 0.6 }),
  buy: s => s.play('buy', { loud: 0.9 }),
  poor: s => s.play('poor', { loud: 0.7 }),
  count: s => s.play('count', { loud: 0.35, loose: 0.02 }),
  three: s => s.play('mark', { loud: 0.9 }),
  two: s => s.play('mark', { loud: 0.9 }),
  one: s => s.play('mark', { loud: 0.9 }),
  go: s => s.play('go', { loud: 1 }),
  lid: s => s.play('lid', { loud: 0.9 }),
  prize: s => s.play('good', { loud: 1 }),
  mission: s => s.play('good', { loud: 0.9 }),
  near: s => [0, 0.16].forEach(wait => s.play('mark', { loud: 0.7, wait })),
  best: s => s.cheer(),
  set: s => s.cheer(),
  word: s => s.cheer(),
  record: s => s.cheer(),
};

export class Sound {
  constructor() {
    this.level = { sound: 1, music: 0.7 };
    this.stock = new Stock();
    this.loops = {};
    this.quiet = false;
    this.pictures = 0;
    this.streak = 0;
    this.ate = -9;
    this.busy = []; // when each of the noises that can be heard now will be over
    this.bark = 0.8; // seconds until the next bark
    this.ticks = {}; // how often a tool has ticked: it does in its last two seconds
    this.honked = new WeakSet(); // trucks that have used their horn
  }

  // ---------------------------------------------------------------- the mixing desk
  // ctx: a test can hand in one that calculates instead of playing
  wake(ctx) {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && !this.quiet) this.ctx.resume().catch(() => {});
      return;
    }
    if (this.broken) return;
    this.safely(() => {
      const c = (this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()),
        end = this.limiter(),
        filter = (type, frequency) => {
          const f = c.createBiquadFilter();
          f.type = type;
          f.frequency.value = frequency;
          return f;
        };
      this.world = this.knob(this.quiet ? 0 : 1, end);
      this.buttons = this.knob(this.level.sound ** 2, end);
      this.noises = this.knob(this.level.sound ** 2, this.world);

      this.space = this.knob(1, this.world); // the music makes room for noises
      this.height = filter('highpass', 20);
      this.tunnel = filter('lowpass', 15000);
      const light = filter('highshelf', 4200);
      light.gain.value = 5;
      this.music = this.knob(this.level.music ** 2, light);
      light.connect(this.tunnel).connect(this.height).connect(this.space);

      // the echo: a fifth of a second later the same again, duller and softer, and again, and again
      const later = c.createDelay(0.5),
        walls = filter('lowpass', 1700);
      later.delayTime.value = 0.19;
      this.echo = this.knob(0, later);
      this.noises.connect(this.echo);
      later.connect(walls).connect(this.knob(0.42, later));
      walls.connect(this.world);

      this.band = new Band(c, this.stock, this.music);
      if (this.place) this.band.who = this.place;
      if (!ctx) c.resume().catch(() => {});
    });
  }
  limiter() {
    const c = this.ctx,
      press = c.createDynamicsCompressor(),
      top = c.createWaveShaper(),
      curve = new Float32Array(1025);
    press.threshold.value = -16;
    press.knee.value = 10;
    press.ratio.value = 3;
    press.attack.value = 0.004;
    press.release.value = 0.18;
    // straight in the middle and ever flatter towards the ends: nothing gets louder than 0.89
    for (let i = 0; i < 1025; i++) curve[i] = 0.89 * Math.tanh((i / 512 - 1) * 1.35);
    top.curve = curve;
    press.connect(top).connect(c.destination);
    return press;
  }
  knob(value, to) {
    const g = this.ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  }
  // turns a knob softly. Only when it matters: sixty orders a second make some phones stutter
  turn(param, to, soft = 0.05) {
    if (Math.abs((param.goal ?? param.value) - to) <= Math.abs(to) * 0.03) return;
    param.goal = to;
    param.setTargetAtTime(to, this.ctx.currentTime, soft);
  }
  // no trouble with the sound may ever stop the game
  safely(todo) {
    try {
      return todo();
    } catch (e) {
      console.warn('The game goes on without sound:', e);
      this.ctx = null;
      this.broken = true;
    }
  }

  // ---------------------------------------------------------------- orders from outside
  set(level) {
    Object.assign(this.level, level);
    if (!this.ctx) return;
    this.turn(this.noises.gain, this.level.sound ** 2);
    this.turn(this.buttons.gain, this.level.sound ** 2);
    this.turn(this.music.gain, this.level.music ** 2);
  }
  hush(on) {
    this.quiet = on;
    if (!this.ctx) return;
    this.turn(this.world.gain, on ? 0 : 1, 0.04);
    clearTimeout(this.sleep);
    if (on) this.rest(document.hidden ? 250 : 3000);
    else {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      this.band.goOn();
    }
  }
  // the loudspeaker is not needed for a while. Switching it off saves the battery
  rest(ms) {
    clearTimeout(this.sleep);
    this.sleep = setTimeout(() => this.ctx && this.ctx.suspend().catch(() => {}), ms);
  }
  event(name, rider) {
    if (!this.ctx) return;
    if (this.quiet) {
      if (rider || document.hidden) return;
      this.ctx.resume().catch(() => {});
      this.rest(3000);
    }
    const heard = HEARD[name] || HEARD[name.split(':')[0]];
    this.out = rider ? this.noises : this.buttons;
    if (heard) this.safely(() => heard(this, rider));
  }
  step(rider, dt, mode, place) {
    // Without a helper (see stock.js) every third picture has to wait for a sound, in a ride only for one
    if (++this.pictures % 3 === 0) this.stock.work(mode === 'race' ? 0 : 3);
    if (this.ctx && !this.quiet) this.safely(() => this.follow(rider, dt, mode, place));
  }
  // in which order the sounds will be needed
  plan(place) {
    const { stock } = this,
      takes = name => Array.from({ length: TAKES[name] || 1 }, (_, i) => `noise ${name} ${i}`),
      soon = 'tap open shut bigBark bark bell honk turn jump land slide slam eat near bump'.split(' ');
    this.place = place;
    if (this.band) this.band.who = place;
    stock.want(soon.flatMap(takes));
    stock.want(needs(place, true));
    stock.want(['tyres', 'wind', 'chain', 'pant'].map(name => 'loop ' + name));
    stock.want(needs(place));
    stock.want(Object.keys(NOISES).flatMap(takes));
    stock.want(Object.keys(LOOPS).map(name => 'loop ' + name));
    const all = Run.PLACES.map(p => p.id),
      here = all.indexOf(place);
    for (let i = 1; i < all.length; i++) stock.want(needs(all[(here + i) % all.length]));
  }

  // ---------------------------------------------------------------- once per picture
  get now() {
    return this.ctx.currentTime;
  }
  follow(r, dt, mode, place) {
    const { band, now } = this,
      race = mode === 'race',
      rides = race || mode === 'title',
      fast = Run.haste(r.v),
      inside = rides && r.world.holes.some(h => r.x > h.from && r.x < h.to),
      down = rides && r.h <= r.floor + 0.03,
      roof = down && r.on === 'roof',
      snow = down && !roof && !inside && place === 'snow';

    // the band. Each part of the game has its own form
    band.who = place;
    band.heat = fast * 3;
    band.chase = race && r.hunt > 0 && r.far > 40;
    if (mode !== this.mode) {
      this.mode = mode;
      const form = mode === 'title' ? 'title' : mode === 'over' ? 'results' : null;
      if (form) band.play(form);
    }
    if (this.level.music > 0) band.step();
    this.turn(this.tunnel.frequency, inside ? 1100 : 15000, 0.12);
    this.turn(this.height.frequency, race && r.has.bungee > 0 ? 20 + clamp(r.h / 11) * 420 : 20, 0.08);
    this.turn(this.echo.gain, inside ? 0.5 : 0, 0.1);

    // what goes on and on
    this.aim('tyres', down && !roof && !snow ? 0.1 + 0.16 * fast : 0, 0.75 + 0.5 * fast);
    this.aim('snow', snow ? 0.22 + 0.12 * fast : 0, 0.8 + 0.4 * fast);
    this.aim('roof', roof ? 0.35 : 0, 0.8 + 0.4 * fast);
    this.aim('chain', down && race ? 0.05 : 0, 0.8 + 0.5 * fast);
    this.aim('wind', rides ? 0.05 + 0.2 * fast + (r.flying ? 0.1 : 0) : 0, 0.8 + 0.5 * fast);
    this.aim('fire', race && r.has.rocket > 0 ? 0.22 : 0);
    this.aim('hum', race && r.has.magnet > 0 ? 0.09 : 0);
    this.aim('pant', band.chase ? 0.3 * clamp(r.hunt) : 0);

    if (race) this.dangers(r, dt);
    else if (mode === 'chance' && Math.floor(now * 2) !== Math.floor((now - dt) * 2))
      this.play('tick', { loud: 0.5 });
  }
  dangers(r, dt) {
    const { ticks } = this;
    this.out = this.noises;
    // the dogs bark as long as they are close
    if (r.hunt > 0 && !r.flying && (this.bark -= dt) < 0) {
      const big = Math.random() < 0.5;
      this.bark = 0.5 + Math.random() * 0.9;
      this.play(big ? 'bigBark' : 'bark', {
        loud: 0.25 + 0.4 * clamp(r.hunt / 3),
        loose: 0.07,
        side: big ? -0.4 : 0.4,
      });
    }
    // a tool that will soon be over ticks three times
    for (const tool of ['magnet', 'double', 'springs', 'carpet']) {
      const n = r.has[tool] > 0 ? Math.ceil(r.has[tool] / 0.65) : 9;
      if (n < 4 && n < ticks[tool]) this.play('tick', { loud: 0.45 });
      ticks[tool] = n;
    }
    // the lowest point of the bungee: the cord groans
    if (r.has.bungee > 0 && this.falls && r.vy >= 0) this.play('creak', { loud: 0.7, loose: 0.08 });
    this.falls = r.vy < 0;
    // whatever comes towards us sounds its horn once, about two seconds before it passes
    for (const t of r.world.things) {
      if (!(t.drive < 0) || this.honked.has(t)) continue;
      const soon = (Run.at(t, r.x) - r.x) / (r.v * (1 - t.drive));
      if (soon > 1.9 || soon < 0.6) continue;
      this.honked.add(t);
      const mine = t.lane === r.lane;
      if (mine || Math.random() < 0.6)
        this.play('horn', { loud: mine ? 0.75 : 0.45, high: 1.05, side: (t.lane - r.lane) * 0.3 });
    }
  }

  // ---------------------------------------------------------------- playing
  play(name, { loud = 1, high = 1, loose = 0, side = 0, wait = 0 } = {}) {
    const c = this.ctx,
      takes = TAKES[name] || 1,
      source = c.createBufferSource();
    this.busy = this.busy.filter(end => end > c.currentTime);
    if (this.busy.length >= MOST) return;
    source.buffer = this.stock.get(c, `noise ${name} ${Math.floor(Math.random() * takes)}`);
    source.playbackRate.value = high * (1 + (Math.random() * 2 - 1) * loose);
    let to = this.out;
    if (side && c.createStereoPanner) {
      to = c.createStereoPanner();
      to.pan.value = side;
      to.connect(this.out);
    }
    source.connect(this.knob(loud, to));
    source.start(c.currentTime + wait);
    this.busy.push(c.currentTime + wait + source.buffer.duration / high);
  }
  // a sound without an end: how loud and how fast it is at this moment. It only runs while it can be heard
  aim(name, loud, speed = 1) {
    let loop = this.loops[name];
    if (!loop) {
      if (!loud) return;
      const source = this.ctx.createBufferSource();
      source.buffer = this.stock.get(this.ctx, 'loop ' + name);
      source.loop = true;
      source.playbackRate.value = speed;
      loop = this.loops[name] = { source, knob: this.knob(0, this.noises) };
      source.connect(loop.knob);
      source.start(0, Math.random());
    }
    this.turn(loop.knob.gain, loud, loud ? 0.06 : 0.1);
    this.turn(loop.source.playbackRate, speed, 0.1);
    if (loud) loop.ends = 0;
    else if (!loop.ends) loop.ends = this.now + 1;
    else if (this.now > loop.ends) {
      loop.source.stop();
      loop.knob.disconnect();
      delete this.loops[name];
    }
  }
  // the music steps back for a moment. part: how loud it still is
  room(part, seconds) {
    const { gain } = this.space;
    gain.cancelScheduledValues(this.now);
    gain.setTargetAtTime(part, this.now, 0.02);
    gain.setTargetAtTime(1, this.now + seconds, 0.2);
  }
  tool(name, loud = 0.6) {
    this.play('tool', { loud: 0.6 });
    this.play(name, { loud, wait: 0.06 });
    this.room(0.55, 0.5);
  }
  cheer() {
    this.play('great', { loud: 1.1 });
    this.play('honk', { loud: 0.7, wait: 0.5 });
    this.room(0.5, 0.9);
  }
}
