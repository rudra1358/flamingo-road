/*
  noises.js: every sound that is not music. Like the instruments, they are worked out here with the tools of wave.js.

    NOISES   name: a function that makes one take of the sound. Things you hear again and again have several takes
    TAKES    how many (one, if it is not listed)
    LOOPS    sounds that go on without a seam: tyres, wind, the rocket ...

  Whatever has a clear pitch is tuned to D, the home of the music, so that nothing in the game is ever out of tune.
*/
import {
  about,
  body,
  dice,
  dull,
  empty,
  endless,
  gust,
  hill,
  pluck,
  ring,
  shuffle,
  skin,
  swing,
  tone,
  voice,
  warm,
} from './wave.js';

const D3 = 146.83,
  D4 = 293.66,
  D5 = 587.33;
const up = (freq, semitones) => freq * 2 ** (semitones / 12);

// small loose parts of a bicycle: chain case, mudguard, bell
function rattle(out, at, long, many, loud) {
  for (let i = 0; i < many; i++) {
    const when = at + long * dice() ** 1.6;
    ring(out, {
      at: when,
      freq: 900 + 2600 * dice(),
      fall: 0.03 + 0.06 * dice(),
      level: loud * (0.4 + 0.6 * dice()),
    });
  }
}
// one stroke on the bell. A bicycle bell is a flat bowl: its overtones do not fit together, and that is why it cuts through
function bowl(out, at, loud) {
  for (const [freq, level, fall] of [
    [2349, 1, 0.9],
    [2361, 0.6, 0.8],
    [3790, 0.5, 0.5],
    [5480, 0.22, 0.25],
  ])
    ring(out, { at, freq, fall, level: level * loud });
}
// something made of steel tubes falls on the road
function clang(out, at, freq, loud) {
  for (const [n, level, fall] of [
    [1, 1, 0.24],
    [2.76, 0.7, 0.2],
    [5.4, 0.4, 0.12],
    [8.9, 0.2, 0.07],
  ])
    ring(out, { at, freq: freq * n, fall, level: level * loud });
  gust(out, { at, long: 0.04, path: [2400, 1200], loud: [1, 0.3, 0], narrow: 0.8, level: loud * 1.2 });
}
// notes: semitones above D5, one after the other
function chime(
  out,
  notes,
  gap,
  {
    fall = 0.7,
    level = 0.7,
    parts = [
      [1, 1, 1],
      [2, 0.32, 0.6],
      [3.01, 0.14, 0.4],
    ],
  } = {},
) {
  notes.forEach((note, i) => {
    for (const [n, loud, long] of parts)
      ring(out, { at: i * gap, freq: up(D5, note) * n, fall: fall * long, level: level * loud, rise: 0.002 });
  });
  return out;
}
// the throat of a dog. size: 1 a small one, 0.6 a big one
function bark(out, at, size, loud = 1) {
  const f = about(430 * size, 0.08),
    m = 0.75 + 0.25 * size;
  voice(out, {
    at,
    long: 0.17,
    pitch: [f * 0.75, f * 1.15, f * 0.62],
    mouth: [
      [[480 * m, 1050 * m, 620 * m], 2.6, 1],
      [[1350 * m, 1750 * m, 1250 * m], 3.4, 0.8],
      [[2700 * m], 3, 0.35],
    ],
    shape: [0, 1, 0.75, 0.2, 0],
    hoarse: 0.42,
    wobble: 0.3,
    level: loud,
  });
}
// the flamingo. A flamingo honks like a goose with a cold
function honk(out, at, high, long, loud = 1) {
  voice(out, {
    at,
    long,
    pitch: [330 * high, 455 * high, 420 * high, 300 * high],
    mouth: [
      [[700, 980, 820], 4, 1],
      [[1750, 2150, 1800], 5, 0.9],
      [[3000], 4, 0.3],
    ],
    shape: [0, 1, 0.9, 0.7, 0],
    hoarse: 0.16,
    wobble: 0.1,
    level: loud,
  });
}

export const TAKES = {
  turn: 3,
  eat: 2,
  bark: 4,
  bigBark: 4,
  honk: 3,
  land: 2,
  jump: 2,
  creak: 2,
  horn: 3,
  tap: 2,
};

export const NOISES = {
  // -------------------------------------------------------------- riding
  turn(take) {
    const out = empty(0.2);
    shuffle(200 + take);
    gust(out, { long: 0.19, path: [600, 1700 + 200 * take, 800], loud: [0, 1, 0.45, 0], narrow: 1.1 });
    return out;
  },
  // air under the wings: a rush upwards and three flaps
  jump(take) {
    const out = empty(0.4);
    shuffle(210 + take);
    gust(out, { long: 0.3, path: [420, 1300, 1900], loud: [0, 1, 0.5, 0], narrow: 1.2, level: 0.8 });
    for (const at of [0.05, 0.15, 0.25])
      gust(out, { at, long: 0.1, path: [620, 300], loud: [0, 1, 0.3, 0], narrow: 1, level: 1.3 });
    return out;
  },
  land(take) {
    const out = empty(0.3);
    shuffle(220 + take);
    skin(out, { freq: 84, fall: 0.2, bend: 0.8, settle: 0.02 });
    gust(out, { long: 0.09, path: [1100, 500], loud: [1, 0.4, 0], narrow: 0.8, level: 1.1 });
    rattle(out, 0.01, 0.16, 7, 0.16);
    return warm(out, 1.3);
  },
  slam() {
    const out = empty(0.5);
    shuffle(230);
    skin(out, { freq: 62, fall: 0.36, bend: 1.4, settle: 0.03 });
    ring(out, { freq: 152, fall: 0.2, bend: 0.7, level: 0.7 });
    gust(out, { long: 0.22, path: [1900, 420], loud: [1, 0.35, 0.1, 0], narrow: 0.7, level: 1.6 });
    rattle(out, 0.02, 0.3, 12, 0.2);
    return warm(out, 1.5);
  },
  // the tyres scratch over the tar, 0.66 seconds long, like the slide itself
  slide() {
    const out = empty(0.7);
    shuffle(240);
    gust(out, {
      long: 0.68,
      path: [800, 1500, 1250, 900],
      loud: [0, 1, 0.75, 0.6, 0],
      narrow: 1.3,
      rough: 0.5,
    });
    gust(out, { long: 0.6, path: [2600, 3100, 2500], loud: [0, 0.7, 0.4, 0], narrow: 5, level: 0.4 });
    return out;
  },
  bell() {
    const out = empty(1.3);
    // the little hammers inside strike the bowl again and again while the thumb moves
    for (let i = 0; i < 5; i++) bowl(out, i * 0.036, 0.6 + 0.1 * i);
    for (let i = 0; i < 6; i++) bowl(out, 0.27 + i * 0.036, 0.6 + 0.1 * i);
    return out;
  },
  honk(take) {
    const out = empty(0.5);
    shuffle(250 + take);
    if (take === 2) honk(out, 0, 0.94, 0.12, 0.8);
    honk(out, take === 2 ? 0.15 : 0, [1, 1.12, 1.06][take], [0.28, 0.2, 0.3][take]);
    return out;
  },
  // three air horns of an Indian truck, each with a little tune of its own
  horn(take) {
    const [notes, step] = [
        [[0, 4, 7, 4, 7], 0.13],
        [[7, 0, 7, 0, 7], 0.12],
        [[0, 0, 5, 7], 0.17],
      ][take],
      out = empty(notes.length * step + 0.35);
    shuffle(260 + take);
    notes.forEach((n, i) => {
      const last = i === notes.length - 1,
        freq = up(D4, n),
        wave = swing(
          freq,
          (k, hz) => (1 / k) * (0.3 + hill(hz, 900, 500) + 0.6 * hill(hz, 2200, 600)) * hill(hz, 0, 4200),
        );
      tone(out, {
        at: i * step,
        long: last ? step + 0.3 : step * 0.9,
        freq,
        soft: wave,
        shape: [0, 1, 0.95, 0.9, 0],
        players: [-7, 6],
      });
    });
    return out;
  },

  // -------------------------------------------------------------- shrimp and tools
  // a shell cracks, and something rings: this is the sound you hear most of all, so it is short and clean
  eat(take) {
    const out = empty(0.24);
    shuffle(300 + take);
    ring(out, { freq: D5, fall: 0.17, level: 1, rise: 0.001 });
    ring(out, { freq: D5 * 2.005, fall: 0.11, level: 0.42 });
    ring(out, { freq: D5 * 3.98, fall: 0.05, level: 0.16 });
    gust(out, { long: 0.03, path: [3100, 2300], loud: [1, 0.5, 0], narrow: 0.9, level: 0.55, rough: 0.8 });
    return out;
  },
  tool() {
    return chime(empty(1.1), [0, 4, 7, 12, 16], 0.062, { fall: 0.6 });
  },
  toolGone() {
    return chime(empty(0.8), [7, 4, 0], 0.085, { fall: 0.4, level: 0.6 });
  },
  tick() {
    const out = empty(0.09);
    ring(out, { freq: 1175, fall: 0.05 });
    ring(out, { freq: 2350, fall: 0.03, level: 0.4 });
    return out;
  },
  magnet() {
    const out = empty(1.1),
      wave = swing(D3, n => (n % 2 ? 1 / n : 0.3 / n) * hill(n * D3, 0, 1500));
    tone(out, {
      long: 1,
      path: [D3 / 2, D3, D3 * 1.5, D3 * 2],
      freq: D3,
      soft: wave,
      shape: [0, 0.7, 1, 0.5, 0],
      players: [-10, 0, 10],
      shake: 30,
      speed: 11,
      after: 0,
    });
    return chime(out, [0, 7, 12], 0.08, { level: 0.35 });
  },
  springs() {
    const out = empty(0.9),
      wave = swing(D3, n => [0, 1, 0.5, 0.35, 0.2, 0.1][n] || 0);
    // a steel spring swings up and down faster than one can count: boinnng
    const path = [];
    for (let i = 0; i < 22; i++) path.push(220 * (1 + 0.55 * Math.cos(i * 1.35) * Math.exp(-i / 9)) + i * 5);
    tone(out, {
      long: 0.85,
      path,
      freq: 220,
      soft: wave,
      shape: [0, 1, 0.8, 0.55, 0.35, 0.2, 0],
      players: [0],
    });
    for (const f of [1420, 2210, 3650]) ring(out, { freq: f, fall: 0.35, level: 0.12 });
    return chime(out, [0, 7, 12], 0.08, { level: 0.35 });
  },
  // the fuse hisses, the powder catches fire
  rocket() {
    const out = empty(1.5);
    shuffle(310);
    gust(out, {
      long: 0.42,
      path: [3400, 4200],
      loud: [0, 0.5, 0.7, 1, 0],
      narrow: 1.2,
      level: 0.8,
      rough: 0.9,
    });
    gust(out, {
      at: 0.36,
      long: 1.1,
      path: [260, 900, 1500],
      loud: [0, 1, 0.7, 0.3, 0],
      narrow: 0.6,
      level: 2.2,
      rough: 0.35,
    });
    skin(out, { at: 0.36, freq: 58, fall: 0.5, bend: 1.6, settle: 0.05, level: 1.4 });
    return warm(out, 1.4);
  },
  bungee() {
    const out = empty(1.1);
    pluck(out, { freq: D3 / 2, fall: 1.1, sharp: 0.7, soft: 0.2, level: 1.2 });
    const wave = swing(D3, n => [0, 1, 0.6, 0.3, 0.2, 0.1][n] || 0);
    tone(out, {
      long: 0.8,
      path: [D3 / 2, D3 * 1.4, D3 * 2.4, D3 * 3],
      freq: D3,
      soft: wave,
      shape: [0, 0.9, 0.7, 0.4, 0],
      shake: 60,
      speed: 14,
      after: 0,
    });
    return warm(out, 1.3);
  },
  // the cord is stretched to its limit
  creak(take) {
    const out = empty(0.6);
    shuffle(320 + take);
    gust(out, {
      long: 0.55,
      path: [330, 470, 420, 560],
      loud: [0, 1, 0.8, 0.5, 0],
      narrow: 9,
      level: 3,
      rough: 1,
    });
    return body(out, [[900, 3, 0.4]], 0.9);
  },
  double() {
    const out = empty(1.4);
    for (const note of [0, 4, 7, 12]) chime(out, [note], 0, { fall: 1.1, level: 0.42 });
    for (const at of [0.12, 0.24]) ring(out, { at, freq: up(D5, 24), fall: 0.4, level: 0.35 });
    return out;
  },
  carpet() {
    const out = empty(1.5);
    shuffle(330);
    for (let i = 0; i < 18; i++)
      ring(out, {
        at: i * 0.045,
        freq: up(D5, [0, 4, 7, 9, 12, 16, 19, 21, 24][(i * 4) % 9]),
        fall: 0.5,
        level: 0.24 + 0.1 * dice(),
        rise: 0.004,
      });
    gust(out, { long: 0.7, path: [500, 1500, 900], loud: [0, 1, 0.5, 0], narrow: 1, level: 0.6 });
    return out;
  },
  // three steel boxes on top of each other, with clips
  box() {
    const out = empty(0.8);
    for (const [at, f] of [
      [0, 1310],
      [0.06, 1660],
      [0.13, 1970],
    ])
      for (const [n, l, d] of [
        [1, 1, 0.22],
        [2.4, 0.5, 0.15],
        [4.1, 0.25, 0.08],
      ])
        ring(out, { at, freq: f * n, fall: d, level: l * 0.5 });
    return chime(out, [0, 7], 0.1, { level: 0.4 });
  },
  feather() {
    const out = empty(1.3);
    shuffle(340);
    gust(out, { long: 0.6, path: [900, 2600], loud: [0, 1, 0.4, 0], narrow: 1, level: 0.4 });
    return chime(out, [7, 12, 16, 19, 24], 0.075, { fall: 0.8, level: 0.6 });
  },
  letter() {
    const out = empty(0.7);
    for (const [f, l] of [
      [1720, 1],
      [2580, 0.6],
    ])
      ring(out, { freq: f, fall: 0.04, level: l * 0.7 });
    return chime(out, [7, 14], 0.09, { fall: 0.5 });
  },

  // -------------------------------------------------------------- dogs, blows, the end
  bark(take) {
    const out = empty(take % 2 ? 0.42 : 0.2);
    shuffle(400 + take);
    bark(out, 0, 1);
    if (take % 2) bark(out, 0.21, 1.04, 0.85);
    return out;
  },
  bigBark(take) {
    const out = empty(take % 2 ? 0.5 : 0.24);
    shuffle(410 + take);
    bark(out, 0, 0.62);
    if (take % 2) bark(out, 0.26, 0.6, 0.9);
    return out;
  },
  growl() {
    const out = empty(1.1);
    shuffle(420);
    voice(out, {
      long: 1.05,
      pitch: [92, 105, 88],
      mouth: [
        [[420, 620, 480], 2.5, 1],
        [[1200], 3, 0.6],
        [[2300], 3, 0.25],
      ],
      shape: [0, 0.8, 1, 0.7, 0],
      hoarse: 0.55,
      wobble: 0.7,
    });
    return out;
  },
  bump() {
    const out = empty(0.7);
    shuffle(430);
    skin(out, { freq: 96, fall: 0.28, bend: 1, settle: 0.02 });
    clang(out, 0.01, 310, 0.6);
    rattle(out, 0.04, 0.4, 14, 0.25);
    return warm(out, 1.4);
  },
  // a bicycle falls over: frame, basket, spokes, and at last the bell. The back wheel goes on ticking for a while
  crash() {
    const out = empty(2.3);
    shuffle(440);
    skin(out, { freq: 66, fall: 0.5, bend: 1.5, settle: 0.03, level: 1.5 });
    for (const [at, f, l] of [
      [0, 290, 1.2],
      [0.09, 420, 0.8],
      [0.21, 335, 0.9],
      [0.34, 520, 0.6],
      [0.5, 380, 0.55],
    ])
      clang(out, at, about(f, 0.05), l);
    gust(out, {
      long: 0.7,
      path: [2200, 700],
      loud: [1, 0.6, 0.35, 0.15, 0],
      narrow: 0.6,
      level: 1.3,
      rough: 0.5,
    });
    rattle(out, 0.05, 0.8, 34, 0.28);
    bowl(out, 0.62, 0.55);
    for (let at = 0.85, gap = 0.045; at < 2.2; at += gap *= 1.13)
      ring(out, { at, freq: about(2900, 0.03), fall: 0.018, level: 0.22 });
    return warm(out, 1.6);
  },
  // cloth tears
  saved() {
    const out = empty(0.9);
    shuffle(450);
    gust(out, {
      long: 0.42,
      path: [1500, 2600, 3600],
      loud: [0, 1, 0.9, 1, 0],
      narrow: 0.9,
      level: 1.6,
      rough: 1,
    });
    skin(out, { freq: 90, fall: 0.25, bend: 1, level: 0.8 });
    return chime(out, [7, 0], 0.16, { level: 0.4 });
  },
  revive() {
    const out = empty(1.5);
    shuffle(460);
    gust(out, { long: 0.7, path: [300, 2400], loud: [0, 0.6, 1, 0], narrow: 0.9, level: 0.7 });
    return chime(out, [0, 4, 7, 12, 16, 19], 0.07, { fall: 0.9 });
  },
  // the air rushes past much too closely
  near() {
    const out = empty(0.36);
    shuffle(470);
    gust(out, { long: 0.34, path: [900, 1500, 600], loud: [0, 0.6, 1, 0.2, 0], narrow: 1.3 });
    return out;
  },
  // before a big moment: everything rises
  riser() {
    const out = empty(1.7);
    shuffle(480);
    gust(out, { long: 1.65, path: [400, 900, 3200], loud: [0, 0.25, 0.6, 1, 0], narrow: 1.4 });
    return out;
  },

  // -------------------------------------------------------------- menus
  tap(take) {
    const out = empty(0.08);
    for (const [f, l] of [
      [880 + 60 * take, 1],
      [1320, 0.5],
      [2640, 0.2],
    ])
      ring(out, { freq: f, fall: 0.045, level: l });
    return out;
  },
  open() {
    const out = empty(0.2);
    shuffle(500);
    gust(out, { long: 0.15, path: [700, 1500], loud: [0, 1, 0], narrow: 1.2, level: 0.8 });
    return chime(out, [0, 7], 0.045, { fall: 0.12, level: 0.5 });
  },
  shut() {
    const out = empty(0.2);
    shuffle(501);
    gust(out, { long: 0.15, path: [1500, 600], loud: [0, 1, 0], narrow: 1.2, level: 0.8 });
    return chime(out, [7, 0], 0.045, { fall: 0.12, level: 0.5 });
  },
  buy() {
    const out = empty(0.9);
    shuffle(502);
    for (let i = 0; i < 7; i++)
      for (const [n, l] of [
        [1, 1],
        [1.51, 0.7],
        [2.6, 0.3],
      ])
        ring(out, { at: i * 0.045, freq: about(2500, 0.08) * n * 0.9, fall: 0.16, level: l * 0.25 });
    return chime(out, [7, 12, 16], 0.08, { level: 0.6 });
  },
  poor() {
    const out = empty(0.4),
      wave = swing(D3, n => (n % 2 ? 1 / n : 0) * hill(n * D3, 0, 1600));
    for (const [at, f] of [
      [0, D3 * 1.189],
      [0.13, D3],
    ])
      tone(out, { at, long: 0.14, freq: f, soft: wave, shape: [0, 1, 0.8, 0] });
    return out;
  },
  count() {
    const out = empty(0.05);
    ring(out, { freq: up(D5, 12), fall: 0.03 });
    return out;
  },
  mark() {
    return chime(empty(0.4), [0], 0, { fall: 0.3 });
  },
  go() {
    return chime(empty(0.9), [12], 0, {
      fall: 0.7,
      parts: [
        [1, 1, 1],
        [2, 0.5, 0.7],
        [1.5, 0.5, 0.8],
        [3, 0.2, 0.4],
      ],
    });
  },
  // a steel lid lifts, light comes out
  lid() {
    const out = empty(1.6);
    shuffle(503);
    gust(out, { long: 0.4, path: [700, 1100, 900], loud: [0, 1, 0.6, 0], narrow: 8, level: 1.6, rough: 0.9 });
    for (let i = 0; i < 14; i++)
      ring(out, {
        at: 0.3 + i * 0.05,
        freq: up(D5, [0, 4, 7, 12, 16, 19, 24][i % 7]),
        fall: 0.5,
        level: 0.2 + 0.02 * i,
        rise: 0.003,
      });
    return out;
  },
  good() {
    return chime(empty(1.2), [0, 7, 12], 0.09, { fall: 0.8 });
  },
  great() {
    return chime(empty(1.9), [0, 4, 7, 12, 7, 12, 16], 0.105, { fall: 1.1 });
  },
};

// long: seconds without the seam. Each loop is a little longer first, and its end is laid over its beginning.
// top: nothing above this frequency
const loop =
  (long, seed, fill, top = 7000) =>
  () => {
    const out = empty(long + 0.4);
    shuffle(seed);
    fill(out, long + 0.4);
    return endless(dull(out, top), 0.4);
  };
export const LOOPS = {
  tyres: loop(1.9, 600, (out, long) => {
    gust(out, { long, path: [520], loud: [1], narrow: 0.6 });
    gust(out, { long, path: [1700], loud: [1], narrow: 1, level: 0.5, rough: 0.7 });
  }),
  // the freewheel ticks whenever the feet rest, chain and carrier rattle a little
  chain: loop(1.6, 610, (out, long) => {
    for (let at = 0; at < long - 0.05; at += 0.05)
      ring(out, { at, freq: about(2500, 0.05), fall: 0.014, level: 0.5 });
    rattle(out, 0, long - 0.1, 30, 0.35);
  }),
  // on the roof of a truck: hollow sheet metal
  roof: loop(1.8, 620, (out, long) => {
    gust(out, { long, path: [210], loud: [1], narrow: 1.6, level: 2, rough: 0.6 });
    for (let i = 0; i < 26; i++)
      skin(out, { at: dice() * (long - 0.2), freq: about(176, 0.2), fall: 0.16, level: 0.3 + 0.4 * dice() });
  }),
  snow: loop(1.7, 630, (out, long) => {
    gust(out, { long, path: [1300], loud: [1], narrow: 0.8, rough: 1 });
    for (let i = 0; i < 70; i++)
      gust(out, {
        at: dice() * (long - 0.05),
        long: 0.035,
        path: [about(1500, 0.4)],
        loud: [0, 1, 0],
        narrow: 2,
        level: 1.4,
      });
  }),
  wind: loop(2.6, 640, (out, long) => {
    gust(out, { long, path: [480, 760, 560, 880, 480], loud: [0.7, 1, 0.8, 1, 0.7], narrow: 1.5 });
  }),
  fire: loop(
    1.6,
    650,
    (out, long) => {
      gust(out, { long, path: [240], loud: [1], narrow: 0.6, level: 2, rough: 0.6 });
      gust(out, { long, path: [2300], loud: [1], narrow: 0.8, level: 0.5, rough: 0.9 });
    },
    5200,
  ),
  hum: loop(1.2, 660, (out, long) => {
    const wave = swing(D3 / 2, (n, hz) => (1 / n) * (0.4 + hill(hz, 440, 200)) * hill(hz, 0, 1400));
    tone(out, { long, freq: D3 / 2, soft: wave, shape: [1, 0.6, 1, 0.6, 1, 0.6, 1], players: [-12, 0, 13] });
  }),
  // two dogs out of breath: out, in, out, in
  pant: loop(1.44, 670, (out, long) => {
    for (let at = 0, i = 0; at < long - 0.14; at += 0.12, i++)
      gust(out, {
        at,
        long: 0.115,
        path: i % 2 ? [1500, 1900] : [1000, 760],
        loud: [0, 1, 0.5, 0],
        narrow: 1.6,
        level: i % 2 ? 0.6 : 1,
      });
  }),
};
