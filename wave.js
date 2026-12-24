/*
  wave.js: the tools that all sounds are made with.

  A sound is a long list of numbers: where the loudspeaker stands at each moment, 32000 times a second. Every
  function here writes one simple thing into such a list, on top of what is in there already:

    ring    something that was hit and rings: a clean tone that fades away
    skin    a drum: several rings at once, in the proportions of a stretched skin
    gust    air, sand, cloth: noise, of which only one range of frequencies is let through
    pluck   a plucked string
    tone    a blown, bowed or electric tone, made of overtones
    voice   a throat: pulses that are coloured by the mouth. Barks, honks and shouts

  Times are in seconds, frequencies in swings per second. `at` is where in the list a thing begins, and `fall` how
  long it takes to fade to a thousandth. Wherever something changes over time, it is given as a few points at
  equal distances: [300, 900, 500] climbs from 300 to 900 and falls to 500.
*/
export const RATE = 32000; // enough for everything up to 12000 swings, and a third cheaper than usual
const TAU = Math.PI * 2,
  FADED = Math.log(1000);

export const empty = seconds => new Float32Array(Math.ceil(seconds * RATE));

// chance that is the same every time, so that a sound can be measured once and is then known
let seed = 1;
export const shuffle = n => {
  seed = ((n * 7919) % 2147483646) + 1;
};
export const dice = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
export const about = (value, part) => value * (1 + (dice() * 2 - 1) * part); // the value, give or take this part of it

// the value at u (0 to 1) along a list of points. Frequencies go in equal steps for the ear, not in equal numbers
function along(points, u) {
  if (points.length === 1) return points[0];
  const p = Math.min(1, Math.max(0, u)) * (points.length - 1),
    i = Math.min(points.length - 2, Math.floor(p));
  return points[i] + (points[i + 1] - points[i]) * (p - i);
}
function alongPitch(points, u) {
  if (points.length === 1) return points[0];
  const p = Math.min(1, Math.max(0, u)) * (points.length - 1),
    i = Math.min(points.length - 2, Math.floor(p));
  return points[i] * Math.pow(points[i + 1] / points[i], p - i);
}

// ------------------------------------------------------------------ things that are hit
// bend: it starts this much higher (0.5 = half as high again) and settles within `settle` seconds, as a hard hit skin does
export function ring(out, { at = 0, freq, fall, level = 1, rise = 0.0008, bend = 0, settle = 0.02 }) {
  const from = Math.round(at * RATE),
    many = Math.min(out.length - from, Math.ceil(fall * 1.2 * RATE)),
    fade = Math.exp(-FADED / (fall * RATE)),
    up = 1 / Math.max(1, rise * RATE),
    step = (TAU * freq) / RATE;
  if (!bend) return steady(out, from, many, step, fade, level, up);
  const calm = Math.exp(-1 / (settle * RATE));
  let loud = level,
    high = bend,
    angle = 0,
    open = 0;
  for (let i = 0; i < many; i++) {
    if (open < 1) open = Math.min(1, open + up);
    out[from + i] += Math.sin(angle) * loud * open;
    angle += step * (1 + high);
    loud *= fade;
    high *= calm;
  }
}
// The same without a bend, and five times as fast: every value of a fading swing follows from the two before it
function steady(out, from, many, step, fade, level, up) {
  const a = 2 * Math.cos(step) * fade,
    b = fade * fade;
  let old = -Math.sin(step) / fade, // the value before the first one, which is 0
    now = 0,
    open = 0;
  for (let i = 0; i < many; i++) {
    if (open < 1) open = Math.min(1, open + up);
    out[from + i] += now * level * open;
    const next = a * now - b * old;
    old = now;
    now = next;
  }
}

// how a round skin swings: [how high, how loud, how long] compared with its deepest tone
const SKIN = [
  [1, 1, 1],
  [1.594, 0.62, 0.62],
  [2.136, 0.42, 0.45],
  [2.296, 0.3, 0.42],
  [2.653, 0.25, 0.36],
  [2.918, 0.18, 0.3],
  [3.501, 0.13, 0.25],
];
export function skin(out, { freq, fall, level = 1, parts = SKIN, ...more }) {
  for (const [high, loud, long] of parts)
    ring(out, { ...more, freq: freq * high, fall: fall * long, level: level * loud });
}

// ------------------------------------------------------------------ noise
// lets through what is near one frequency. narrow: 0.5 lets through a lot, 10 almost a tone
export class Filter {
  constructor(freq, narrow) {
    this.a = 0;
    this.b = 0;
    if (freq) this.set(freq, narrow);
  }
  set(freq, narrow = 1) {
    const g = Math.tan((Math.PI * Math.min(freq, RATE * 0.45)) / RATE);
    this.k = 1 / narrow;
    this.c = 1 / (1 + g * (g + this.k));
    this.d = g * this.c;
    this.e = g * this.d;
  }
  step(x) {
    const y = x - this.b,
      band = this.c * this.a + this.d * y,
      low = this.b + this.d * this.a + this.e * y;
    this.a = 2 * band - this.a;
    this.b = 2 * low - this.b;
    this.low = low;
    return (this.band = band * this.k);
  }
}
// path: the frequency it lets through. loud: how strong it is. Both are lists of points
export function gust(out, { at = 0, long, path, loud = [1, 0], narrow = 1, level = 1, rough = 0 }) {
  const from = Math.round(at * RATE),
    many = Math.min(out.length - from, Math.round(long * RATE)),
    filter = new Filter();
  let strong = 0,
    next = 0,
    grain = 1;
  for (let i = 0; i < many; i++) {
    if (i % 16 === 0) {
      const u = i / many;
      filter.set(alongPitch(path, u), narrow);
      next = along(loud, u) * level;
      if (rough) grain = 1 - rough + rough * dice() * 2; // rough: it crackles, 0 to 1
    }
    strong += (next * grain - strong) * 0.06;
    out[from + i] += filter.step(dice() * 2 - 1) * strong;
  }
}

// ------------------------------------------------------------------ strings
/* The trick of Karplus and Strong: a short push runs round and round in a loop that is as long as one swing of the
   string. Each time round it gets a little weaker and a little softer, just as on a real string.
     sharp  how hard the pluck is: 0 a thumb, 1 a metal pick       soft  how fast the brightness goes, 0 to 0.5
     spot   where the string is plucked: 0.5 in the middle, 0.1 close to the end, which sounds thin           */
export function pluck(
  out,
  { at = 0, freq, fall, sharp = 0.5, soft = 0.3, spot = 0.18, grit = 0.15, level = 1 },
) {
  const round = RATE / freq,
    want = round - soft,
    long = Math.floor(want - 0.3),
    rest = want - long,
    tune = (1 - rest) / (1 + rest);
  const line = new Float32Array(long),
    wide = Math.max(2, Math.round(long * (0.42 - 0.36 * sharp))),
    other = Math.max(1, Math.round(long * spot));
  for (let i = 0; i < wide; i++) {
    const push = 0.5 - 0.5 * Math.cos((TAU * (i + 0.5)) / wide) + (dice() * 2 - 1) * grit;
    line[i] += push;
    line[(i + other) % long] -= push; // the push also comes back from the near end, upside down
  }
  const keep = Math.exp((-FADED * round) / RATE / fall),
    from = Math.round(at * RATE),
    many = out.length - from,
    loud = level * Math.sqrt(long / wide) * 0.6;
  let i = 0,
    last = 0,
    x1 = 0,
    y1 = 0;
  for (let n = 0; n < many; n++) {
    const x = line[i];
    out[from + n] += x * loud;
    const y = keep * ((1 - soft) * x + soft * last),
      z = tune * (y - y1) + x1;
    last = x;
    x1 = y;
    y1 = z; // z: the same, a part of a step later
    line[i] = z;
    if (++i === long) i = 0;
  }
}

// the wood, the gourd or the skin below the strings answers at some frequencies: [[how high, how narrow, how loud], ...]
export function body(out, answers, dry = 1) {
  const filters = answers.map(([freq, narrow, loud]) => [new Filter(freq, narrow), loud]);
  for (let i = 0; i < out.length; i++) {
    const x = out[i];
    let y = x * dry;
    for (const [filter, loud] of filters) y += filter.step(x) * loud;
    out[i] = y;
  }
  return out;
}

// ------------------------------------------------------------------ tones that last
const WAVE = 1024,
  SINE = Float32Array.from({ length: WAVE }, (_, i) => Math.sin((TAU * i) / WAVE));
// one swing of a tone, added up from its overtones. strength(n, hz): how strong overtone number n is, at hz
export function swing(freq, strength) {
  const wave = new Float32Array(WAVE + 1),
    most = Math.min(64, Math.floor((RATE * 0.4) / freq));
  for (let n = 1; n <= most; n++) {
    const loud = strength(n, n * freq),
      shift = Math.round(WAVE * ((0.5 * n * n) / most));
    if (loud < 0.0004) continue; // the shift keeps the peaks low
    for (let i = 0; i < WAVE; i++) wave[i] += loud * SINE[(n * i + shift) & (WAVE - 1)];
  }
  wave[WAVE] = wave[0];
  return wave;
}
// a hill in the spectrum: instruments and throats make everything near this frequency louder
export const hill = (hz, top, wide) => 1 / (1 + ((hz - top) / wide) ** 2);

/* soft, strong: the waves for a quiet and a loud tone. shape: how loud it is, bright: how much of the strong wave there
   is, both lists of points over the whole length, or over the first `start` seconds. players: how far each one is out of
   tune, in cents (a hundredth of a semitone). shake: vibrato in cents, which only begins after a moment                     */
export function tone(
  out,
  {
    at = 0,
    long,
    freq,
    path,
    soft,
    strong = soft,
    shape = [0, 1, 1, 0],
    bright = [0],
    start = 0,
    players = [0],
    shake = 0,
    speed = 5.6,
    after = 0.22,
    level = 1,
  },
) {
  const from = Math.round(at * RATE),
    many = Math.min(out.length - from, Math.round(long * RATE)),
    step = WAVE / RATE;
  players.forEach((cents, k) => {
    let p = ((k * 0.37) % 1) * WAVE,
      pace = 0,
      loud = 0,
      mix = 0,
      wander = 0;
    const late = Math.round(k * 0.004 * RATE); // nobody starts exactly together
    for (let i = late; i < many; i++) {
      if (i % 16 === 0) {
        const t = i / RATE,
          u = start ? t / start : i / many;
        wander += (dice() - 0.5) * 1.6 - wander * 0.02; // nobody holds a tone exactly
        const swing = shake * Math.min(1, Math.max(0, (t - after) / 0.35)) * Math.sin(TAU * speed * t + k);
        pace =
          (path ? alongPitch(path, i / many) : freq) * step * Math.pow(2, (cents + wander + swing) / 1200);
        loud = (along(shape, u) * level) / Math.sqrt(players.length);
        mix = along(bright, u);
        if (start) loud *= Math.min(1, (many - i) / (0.03 * RATE));
      }
      const j = p | 0,
        f = p - j;
      out[from + i] +=
        loud *
        ((soft[j] + (soft[j + 1] - soft[j]) * f) * (1 - mix) +
          (strong[j] + (strong[j + 1] - strong[j]) * f) * mix);
      p += pace;
      if (p >= WAVE) p -= WAVE;
    }
  });
}

/* A throat. pitch: how high the voice is. mouth: [[path of a frequency, how narrow, how loud], ...], the hills that make
   an "o" an "o" and a "wow" a "wow". hoarse: how much of it is breath, 0 to 1                                               */
export function voice(
  out,
  { at = 0, long, pitch, mouth, shape = [0, 1, 0.7, 0], hoarse = 0.15, wobble = 0, level = 1 },
) {
  const from = Math.round(at * RATE),
    many = Math.min(out.length - from, Math.round(long * RATE)),
    filters = mouth.map(() => new Filter());
  const pulses = swing(Math.max(...pitch), n => 1 / Math.sqrt(n));
  let p = 0,
    pace = 0,
    loud = 0;
  for (let i = 0; i < many; i++) {
    if (i % 16 === 0) {
      const u = i / many;
      pace = ((alongPitch(pitch, u) * WAVE) / RATE) * (1 + wobble * (dice() - 0.5));
      loud = along(shape, u) * level;
      mouth.forEach(([path, narrow], k) => filters[k].set(alongPitch(path, u), narrow));
    }
    const j = p | 0,
      x = pulses[j] * (1 - hoarse) + (dice() * 2 - 1) * hoarse * 2;
    let y = 0;
    for (let k = 0; k < filters.length; k++) y += filters[k].step(x) * mouth[k][2];
    out[from + i] += y * loud;
    p += pace;
    if (p >= WAVE) p -= WAVE;
  }
}

// ------------------------------------------------------------------ finishing
// round off the peaks, as a tape or a small loudspeaker does. It makes a sound fuller
export function warm(out, much) {
  const k = 1 / Math.tanh(much);
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * much) * k;
  return out;
}
// take away what is above this frequency
export function dull(out, freq) {
  const f = new Filter(freq, 0.7);
  for (let i = 0; i < out.length; i++) {
    f.step(out[i]);
    out[i] = f.low;
  }
  return out;
}
// make a sound that can be repeated without a seam: its end is faded over its beginning
export function endless(out, overlap) {
  const n = Math.round(overlap * RATE),
    loop = out.slice(0, out.length - n);
  for (let i = 0; i < n; i++) {
    const u = ((i / n) * Math.PI) / 2;
    loop[i] = out[i] * Math.sin(u) + out[loop.length + i] * Math.cos(u);
  }
  return loop;
}
/* Make all sounds equally loud, so that the mixing desk can say how loud each should be, and means it. Loud is what the
   loudest twentieth of a second has, not counting what is too deep for a small loudspeaker. The end is faded out        */
export function even(out, fade = 0.004) {
  const wide = Math.round(0.05 * RATE),
    end = Math.min(out.length, Math.round(fade * RATE));
  let deep = 0,
    sum = 0,
    most = 1e-9;
  for (let i = 0; i < end; i++) out[out.length - 1 - i] *= i / end;
  const square = new Float32Array(out.length);
  for (let i = 0; i < out.length; i++) {
    deep += (out[i] - deep) * 0.03;
    const x = out[i] - deep;
    square[i] = x * x;
    sum += square[i];
    if (i >= wide) sum -= square[i - wide];
    if (sum > most) most = sum;
  }
  const k = 0.1 / Math.sqrt(most / wide);
  for (let i = 0; i < out.length; i++) out[i] *= k;
  return out;
}
