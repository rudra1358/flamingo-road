/*
  band.js: plays what tune.js says.

  Whoever plays each note at the very moment it is due stumbles as soon as one picture takes a little longer. So the
  band looks a quarter of a second ahead: `step` hands over everything that falls into this time, together with the
  exact moment, and the browser plays it by its own, very precise clock.

    band.play('ride')      a form from tune.js, from its beginning
    band.who = 'city'      which band plays, from the next bar on
    band.heat = 2          0 to 3: how many drums join in, and how fast the music is
    band.chase = true      the dogs are close
    band.step()            once per picture
    band.stop()            fade out
    band.brake()           a hand stops the record
*/
import { INSTRUMENTS } from './instruments.js';
import { BANDS, BEATS, CHASE, CHORDS, FORMS, HOME, LOUD, PACE, PARTS, ROLL, SCALE, SWING } from './tune.js';

const AHEAD = 0.25; // so many seconds of music are always handed over in advance
const BAR = 16; // steps
const FORCE = { X: 1, x: 0.62, o: 0.3 }; // how hard something is struck
const TAKES = {
  dholDeep: 3,
  dholHigh: 4,
  dholakDeep: 3,
  dholakHigh: 3,
  clap: 3,
  snare: 3,
  shaker: 2,
  ankle: 3,
};
const UP = { 1: 0, 5: 7, 8: 12 }; // the marks of the bass, in semitones above the root of the chord
const SIDE = { below: -0.35, reply: 0.4, chords: 0.2 }; // where they stand: -1 is left, 1 is right

// ------------------------------------------------------------------ reading what is written
// "S' - - n" -> [{ at: 0, long: 3, note: 74 }, { at: 3, long: 1, note: 72 }]
export function read(line) {
  const notes = [];
  line.split(/\s+/).forEach((word, at) => {
    if (word === '-') notes[notes.length - 1].long++;
    else if (word !== '.') {
      const [, how, name, octaves] = word.match(/^([/~]?)(\w)([',]*)$/);
      let note = HOME + SCALE[name];
      for (const mark of octaves) note += mark === "'" ? 12 : -12;
      notes.push({ at, long: 1, note, slide: how === '/', shake: how === '~' });
    }
  });
  return notes;
}
// the same for anything that is struck: "X . x -" -> [{ at: 0, long: 1, mark: 'X' }, { at: 2, long: 2, mark: 'x' }]
function strokes(line) {
  const hits = [];
  line.split(/\s+/).forEach((mark, at) => {
    if (mark === '-') hits[hits.length - 1].long++;
    else if (mark !== '.') hits.push({ at, long: 1, mark });
  });
  return hits;
}
const drums = lines => lines.map(l => ({ ...l, bars: l.bars.map(strokes) }));

const parts = {};
for (const name in PARTS) {
  const part = PARTS[name],
    line = (voice, i) => {
      const lines = typeof part[voice] === 'string' ? PARTS[part[voice]][voice] : part[voice];
      return lines ? read(lines[i]) : [];
    };
  parts[name] = part.chords.map((chords, i) => ({
    chords: chords.split(' '),
    tune: line('tune', i),
    below: line('below', i),
    reply: line('reply', i),
  }));
}
const chords = {};
for (const name in CHORDS)
  chords[name] = {
    notes: CHORDS[name].notes.split(' ').map(note => read(note)[0].note),
    root: read(CHORDS[name].root)[0].note,
  };
const bands = {};
for (const name in BANDS)
  bands[name] = { ...BANDS[name], chop: strokes(BANDS[name].chop), bass: strokes(BANDS[name].bass) };
const beats = {};
for (const name in BEATS) beats[name] = drums(BEATS[name]);
const roll = drums(ROLL),
  chase = drums(CHASE);

// every sound this band can need, so that it can be worked out in advance
export function needs(who, titleOnly) {
  const { lead, below, reply, chords, beat } = BANDS[who],
    names = [],
    notes = instrument => {
      for (const note of INSTRUMENTS[instrument].notes) names.push(`note ${instrument} ${note}`);
    },
    hits = lines => {
      for (const { drum } of lines)
        for (let take = 0; take < (TAKES[drum] || 1); take++) names.push(`drum ${drum} ${take}`);
    };
  if (titleOnly) {
    hits(BEATS.evening);
    [lead, 'tanpura', 'harmonium', reply].forEach(notes);
  } else {
    hits([...ROLL, ...BEATS[beat], ...CHASE, { drum: 'crash' }]);
    [lead, 'bass', chords, reply, below].forEach(notes);
  }
  return [...new Set(names)];
}

// ------------------------------------------------------------------ playing
export class Band {
  constructor(ctx, stock, out) {
    this.ctx = ctx;
    this.stock = stock;
    this.out = out;
    this.who = 'salt';
    this.heat = 0;
    this.chase = false;
    this.form = null;
    this.sounding = []; // what has been handed over and is not over yet
  }
  // rollIn: half a bar of drums first
  play(form, { rollIn = false, wait = 0.05 } = {}) {
    this.stop(0.12);
    this.form = form;
    this.part = 0;
    this.bar = rollIn ? -1 : 0;
    this.at = rollIn ? BAR / 2 : 0;
    this.next = this.ctx.currentTime + wait;
    // all of this performance goes through one knob, so that it can fade out while the next one begins
    this.knob = this.gain(1, this.out);
    this.to = {};
    for (const voice of ['lead', 'below', 'reply', 'chords', 'bass', 'drone'])
      this.to[voice] = this.gain(LOUD[voice], this.knob, SIDE[voice]);
    this.hit = {};
    for (const mark in FORCE) this.hit[mark] = this.gain(FORCE[mark], this.knob);
    this.enter();
  }
  // from here on the band of this place plays
  enter() {
    this.now = bands[this.who];
    this.to.lead.gain.value = LOUD.lead * (this.now.loud || 1);
  }
  stop(seconds = 0.4) {
    if (!this.form) return;
    const { knob, ctx } = this;
    knob.gain.setTargetAtTime(0, ctx.currentTime, seconds / 3);
    for (const s of this.sounding)
      if (s.until > ctx.currentTime + seconds) s.source.stop(ctx.currentTime + seconds * 2);
    this.sounding = [];
    this.form = null;
  }
  brake() {
    if (!this.form) return;
    const now = this.ctx.currentTime;
    for (const { source, speed } of this.sounding) {
      source.playbackRate.cancelScheduledValues(now);
      source.playbackRate.setValueAtTime(speed, now);
      source.playbackRate.setTargetAtTime(speed * 0.2, now, 0.22);
    }
    this.stop(0.75);
  }
  // after a pause: go on with the beat where it was
  goOn() {
    this.next = Math.max(this.next || 0, this.ctx.currentTime + 0.08);
  }
  step() {
    if (!this.form) return;
    const now = this.ctx.currentTime;
    this.sounding = this.sounding.filter(s => s.until > now);
    while (this.next < now + AHEAD) {
      const pace =
        this.form === 'ride'
          ? PACE.ride + (PACE.fastest - PACE.ride) * Math.min(1, this.heat / 3)
          : PACE[this.form];
      this.long = 60 / pace / 4;
      // what is already over is left out, and the beat goes on as if nothing had happened
      if (this.next > now - 0.02) this.one(this.next + (this.at % 2 ? SWING * this.long : 0));
      this.next += this.long;
      if (++this.at === BAR) this.turnPage();
    }
  }
  turnPage() {
    const form = FORMS[this.form];
    this.at = 0;
    this.enter();
    if (++this.bar === parts[form[this.part]].length) {
      this.bar = 0;
      this.part = (this.part + 1) % form.length;
    }
  }

  // everything that happens at one step
  one(when) {
    const { at, now, bar, form, heat, long } = this,
      part = FORMS[form][this.part],
      ride = form === 'ride',
      rest = part === 'rest';
    if (bar < 0) return this.beat(roll, when, 3);

    const { tune, below, reply, chords: names } = parts[part][bar],
      last = ride && bar === parts[part].length - 1,
      chord = chords[names[at < BAR / 2 ? 0 : names.length - 1]];

    this.beat(
      ride ? beats[now.beat].filter(l => !last || !l.drum.startsWith('dhol')) : beats.evening,
      when,
      rest ? 0 : heat,
    );
    if (last) this.beat(roll, when, 3);
    if (this.chase) this.beat(chase, when, 3);
    if (ride && at === 0 && bar === 0 && part.startsWith('hook')) this.drum('crash', 'X', when);
    if (ride && at === 4 && bar === 7 && FORMS.ride[(this.part + 1) % FORMS.ride.length].startsWith('hook'))
      this.sound('noise riser 0', when, this.hit.o);

    this.voice('lead', now.lead, tune, when, now.up);
    this.voice('reply', now.reply, reply, when);
    // the second voice waits until everybody knows the tune
    if (part !== 'hook' || heat > 0.7) this.voice('below', now.below, below, when);
    if (form === 'title' && at % 4 === 0)
      this.sound(`note tanpura ${[45, 50, 50, 38][at / 4]}`, when, this.to.drone);
    if (rest) {
      if (at === 0) this.note('bass', 'bass', chord.root, when, long * 3);
      return;
    }
    // the chords and the bass. Behind the title both are calm
    const calm = form === 'title' && bands.snow;
    for (const c of (calm || now).chop)
      if (c.at === at)
        for (const note of chord.notes)
          this.note('chords', calm ? 'harmonium' : now.chords, note, when, long * c.long, c);
    for (const b of (calm || now).bass)
      if (b.at === at) this.note('bass', 'bass', chord.root + UP[b.mark], when, long * 1.7);
  }
  beat(lines, when, heat) {
    for (const { drum, heat: from, bars } of lines) {
      if (heat < from) continue;
      const line = bars[Math.max(0, this.bar) % bars.length];
      for (const h of line) if (h.at === this.at) this.drum(drum, h.mark, when);
    }
  }
  drum(name, mark, when) {
    const take = Math.floor(Math.random() * (TAKES[name] || 1));
    this.sound(`drum ${name} ${take}`, when, this.hit[mark]);
  }
  voice(to, instrument, notes, when, up = 0) {
    notes.forEach((n, i) => {
      if (n.at !== this.at) return;
      const before = n.slide && i ? notes[i - 1].note + up : 0;
      this.note(to, instrument, n.note + up, when, n.long * this.long, { shake: n.shake, before });
    });
  }

  // one note. mark: how hard; before: the note it slides up or down from
  note(to, instrument, note, when, seconds, { mark, shake, before } = {}) {
    const { notes, stops } = INSTRUMENTS[instrument];
    // the nearest one that has been worked out, and how much faster or slower it has to be played
    const near = notes.reduce((a, b) => (Math.abs(b - note) < Math.abs(a - note) ? b : a)),
      speed = 2 ** ((note - near) / 12);
    let out = this.to[to];
    const end = when + seconds;
    if (stops || mark) {
      out = this.gain(mark ? FORCE[mark] : 1, out);
      if (stops) out.gain.setTargetAtTime(0, Math.max(when + 0.03, end - stops * 0.5), stops / 3);
    }
    const source = this.sound(`note ${instrument} ${near}`, when, out, speed, stops && end + stops * 2);
    if (before) {
      source.playbackRate.setValueAtTime(speed * 2 ** ((before - note) / 12), when);
      source.playbackRate.exponentialRampToValueAtTime(speed, when + 0.09);
    }
    if (shake) {
      // up and down by a third of a semitone, six times a second, but only once the note has settled
      source.playbackRate.setValueAtTime(speed, when + 0.16);
      for (let t = 0.2, way = 1; t < seconds - 0.05; t += 0.083, way = -way)
        source.playbackRate.linearRampToValueAtTime(speed * (1 + 0.02 * way), when + t);
    }
  }
  sound(name, when, out, speed = 1, end) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.stock.get(this.ctx, name);
    source.playbackRate.value = speed;
    source.connect(out);
    source.start(when);
    const until = end || when + source.buffer.duration / speed;
    if (end) source.stop(end);
    this.sounding.push({ source, speed, until });
    return source;
  }
  gain(value, to, side) {
    const { ctx } = this,
      knob = ctx.createGain();
    knob.gain.value = value;
    if (side && ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = side;
      knob.connect(pan).connect(to);
    } else knob.connect(to);
    return knob;
  }
}
