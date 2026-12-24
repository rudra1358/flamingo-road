/*
  instruments.js: the band. There are no sound files: every drum hit and every note is worked out here with the tools
  of wave.js, once, just before it is needed for the first time.

    DRUMS         one function for each sound. Where there are several takes, the band plays them in turn
    INSTRUMENTS   what can play a tune. Each is only worked out for a few notes, and the notes between are played a
                  little faster or slower. `make(freq)` gives one note. `stops`: a blown or bowed note ends with the
                  player, and takes this many seconds to fade; without it the note rings on by itself

  Notes are counted in semitones as on a piano: 60 is the C in the middle, 62 the D next to it, 74 the D above.
*/
import {
  about,
  body,
  dice,
  dull,
  empty,
  gust,
  hill,
  pluck,
  ring,
  shuffle,
  skin,
  swing,
  tone,
  warm,
} from './wave.js';

export const pitch = note => 440 * Math.pow(2, (note - 69) / 12);

// ------------------------------------------------------------------ drums
export const DRUMS = {
  // the big drum of dance music, kept light: the street drum below has the weight
  kick() {
    const out = empty(0.34);
    ring(out, { freq: 54, fall: 0.4, bend: 2.4, settle: 0.026 });
    ring(out, { freq: 118, fall: 0.16, bend: 1.3, settle: 0.018, level: 0.45 });
    gust(out, { long: 0.014, path: [2600], loud: [1, 0.3, 0], narrow: 0.8, level: 0.5 });
    return warm(out, 1.5);
  },
  // the dhol, a barrel drum hung round the neck. The left hand has a bent, heavy stick for the deep side ...
  dholDeep(take) {
    const out = empty(0.5);
    shuffle(20 + take);
    skin(out, { freq: about(73.4, 0.02), fall: 0.52, bend: 0.75, settle: 0.035 });
    ring(out, { freq: about(226, 0.03), fall: 0.17, bend: 0.25, level: 0.5 });
    ring(out, { freq: about(318, 0.03), fall: 0.1, level: 0.28 });
    gust(out, { long: 0.03, path: [1500, 700], loud: [1, 0.35, 0], narrow: 0.9, level: 0.9 });
    return warm(out, 1.7);
  },
  // ... and the right hand a thin cane for the high side
  dholHigh(take) {
    const out = empty(0.2);
    shuffle(30 + take);
    skin(out, { freq: about(372, 0.015), fall: 0.15, bend: 0.12, settle: 0.01, level: 0.8 });
    ring(out, { freq: about(1480, 0.02), fall: 0.07, level: 0.35 });
    gust(out, { long: 0.035, path: [3600, 2300], loud: [1, 0.3, 0], narrow: 0.9, level: 1.3 });
    return out;
  },
  // the dholak, a smaller drum played with the hands. An open ring at its edge ...
  dholakHigh(take) {
    const out = empty(0.3);
    shuffle(40 + take);
    const f = about(293.7, 0.006);
    for (const [n, loud, fall] of [
      [1, 0.55, 0.22],
      [2, 1, 0.3],
      [3, 0.5, 0.18],
      [4, 0.28, 0.12],
      [5.1, 0.14, 0.08],
    ])
      ring(out, { freq: f * n, fall, level: loud });
    gust(out, { long: 0.018, path: [2100], loud: [1, 0.2, 0], narrow: 0.8, level: 0.8 });
    return out;
  },
  // ... and the deep side, whose skin is pressed while it sounds, so that it speaks: "ghe"
  dholakDeep(take) {
    const out = empty(0.42);
    shuffle(50 + take);
    tone(out, {
      long: 0.42,
      path: [84, 92, 128, 140],
      freq: 84,
      soft: swing(90, n => [0, 1, 0.42, 0.16, 0.07, 0.03][n] || 0),
      shape: [1, 0.8, 0.42, 0.18, 0],
    });
    gust(out, { long: 0.02, path: [650, 420], loud: [1, 0.2, 0], narrow: 0.9, level: 0.9 });
    return warm(out, 1.4);
  },
  // a flat hand that stops the skin
  slap(take) {
    const out = empty(0.12);
    shuffle(60 + take);
    gust(out, { long: 0.05, path: [1250, 800], loud: [1, 0.25, 0], narrow: 1.4, level: 1.2 });
    skin(out, { freq: about(410, 0.03), fall: 0.06, level: 0.5 });
    return out;
  },
  // five people clap, never quite together
  clap(take) {
    const out = empty(0.26);
    shuffle(70 + take * 3);
    for (let i = 0; i < 5; i++) {
      const at = i ? 0.002 + dice() * 0.02 : 0,
        high = 950 + dice() * 1100;
      gust(out, {
        at,
        long: 0.022,
        path: [high * 1.25, high],
        loud: [1, 0.35, 0.1, 0],
        narrow: 1.7,
        level: 0.5 + 0.4 * dice(),
      });
    }
    gust(out, {
      at: 0.012,
      long: 0.2,
      path: [1500, 1150],
      loud: [0.6, 0.18, 0.05, 0],
      narrow: 1.1,
      level: 0.6,
    });
    return out;
  },
  shaker(take) {
    const out = empty(0.11);
    shuffle(80 + take);
    gust(out, {
      long: 0.1,
      path: take % 2 ? [4300, 5000] : [5000, 4400],
      loud: take % 2 ? [0, 0.4, 1, 0.3, 0] : [0, 1, 0.5, 0.15, 0],
      narrow: 1.5,
    });
    return dull(out, 8000);
  },
  // an egg of brass bells, as dancers wear them round their ankles
  ankle(take) {
    const out = empty(0.26);
    shuffle(90 + take);
    for (let i = 0; i < 14; i++)
      ring(out, {
        at: 0.05 * dice() ** 1.5,
        freq: 2700 + 3000 * dice(),
        fall: 0.1 + 0.12 * dice(),
        level: 0.3 + 0.5 * dice(),
      });
    return out;
  },
  // two small cymbals on a string: open, and closed
  cymbals(take) {
    const out = empty(take ? 0.12 : 0.7);
    shuffle(95);
    for (const [f, loud, fall] of [
      [2093, 0.5, 0.9],
      [2101, 0.4, 0.8],
      [3340, 0.6, 0.6],
      [3352, 0.4, 0.7],
      [4710, 0.4, 0.4],
      [5890, 0.2, 0.3],
    ])
      ring(out, { freq: f, fall: take ? 0.07 : fall, level: loud });
    return out;
  },
  // two pieces of wood in one hand
  wood(take) {
    const out = empty(0.09);
    shuffle(100 + take);
    for (const at of [0, 0.014 + 0.004 * take])
      for (const [f, loud] of [
        [1720, 1],
        [2580, 0.6],
        [3900, 0.25],
      ])
        ring(out, { at, freq: about(f, 0.02), fall: 0.035, level: loud * (at ? 0.6 : 1) });
    return out;
  },
  // the small drum of a wedding band, with wires under its skin
  snare(take) {
    const out = empty(0.2);
    shuffle(110 + take);
    skin(out, { freq: about(212, 0.02), fall: 0.13, bend: 0.2, settle: 0.01, level: 0.7 });
    gust(out, { long: 0.17, path: [3300, 2600], loud: [1, 0.4, 0.14, 0], narrow: 0.7, level: 1.1 });
    return dull(out, 7500);
  },
  hat(take) {
    const out = empty(take ? 0.05 : 0.2);
    shuffle(120);
    for (const f of [3170, 4230, 5130, 6310, 7040])
      ring(out, { freq: f, fall: take ? 0.04 : 0.2, level: 0.35 });
    gust(out, { long: take ? 0.04 : 0.18, path: [6000], loud: [1, 0.4, 0.1, 0], narrow: 1.2, level: 0.7 });
    return dull(out, 8500);
  },
  // clay pot, struck with the fingers
  pot(take) {
    const out = empty(0.2);
    shuffle(130 + take);
    const f = take % 2 ? 540 : 405;
    for (const [n, loud, fall] of [
      [1, 1, 0.14],
      [2.32, 0.5, 0.09],
      [3.9, 0.3, 0.06],
    ])
      ring(out, { freq: about(f * n, 0.01), fall, level: loud, bend: 0.06 });
    gust(out, { long: 0.012, path: [2400], loud: [1, 0], narrow: 0.9, level: 0.7 });
    return out;
  },
  // the bell of a goat in the hills
  goat(take) {
    const out = empty(0.36);
    shuffle(140 + take);
    for (const [f, loud, fall] of [
      [834, 1, 0.26],
      [1251, 0.7, 0.3],
      [2130, 0.35, 0.16],
      [3260, 0.2, 0.1],
    ])
      ring(out, { freq: about(f, 0.004) * (take ? 1.122 : 1), fall, level: loud });
    return out;
  },
  crash() {
    const out = empty(1.5);
    shuffle(150);
    for (let i = 0; i < 26; i++)
      ring(out, { freq: 900 + 6200 * dice(), fall: 0.7 + 0.9 * dice(), level: 0.16, rise: 0.004 });
    gust(out, {
      long: 1.4,
      path: [5200, 3400],
      loud: [1, 0.42, 0.2, 0.08, 0.02, 0],
      narrow: 0.7,
      level: 0.9,
    });
    return dull(out, 8000);
  },
};

// ------------------------------------------------------------------ what plays a tune
export const INSTRUMENTS = {
  // one string over a gourd, plucked with one finger. The voice of the Punjab, thin and cheeky
  tumbi: {
    notes: [62, 66, 70, 74, 78, 82],
    make(freq) {
      const out = empty(0.7);
      pluck(out, { freq, fall: 0.85, sharp: 0.9, soft: 0.16, spot: 0.13, grit: 0.1 });
      return warm(
        body(
          out,
          [
            [780, 3, 0.7],
            [1650, 3, 0.9],
            [2700, 3, 0.4],
          ],
          0.5,
        ),
        1.2,
      );
    },
  },
  // the same family, softer: gut strings, a wooden belly, played with the thumb
  guitar: {
    notes: [50, 54, 58, 62, 66, 70, 74, 78],
    make(freq) {
      const out = empty(1.3);
      pluck(out, { freq, fall: 1.7, sharp: 0.45, soft: 0.36, spot: 0.24, grit: 0.06 });
      return body(
        out,
        [
          [110, 3, 0.5],
          [215, 3, 0.6],
          [420, 3, 0.4],
          [1900, 2, 0.3],
        ],
        0.8,
      );
    },
  },
  // a hundred strings struck with two wooden spoons
  santoor: {
    notes: [62, 66, 70, 74, 78, 82, 86],
    make(freq) {
      const out = empty(1.5);
      for (const cents of [-3, 0, 4])
        pluck(out, {
          freq: freq * Math.pow(2, cents / 1200),
          fall: 1.9,
          sharp: 0.85,
          soft: 0.1,
          spot: 0.09,
          grit: 0.05,
          level: 0.6,
        });
      ring(out, { freq: 1900, fall: 0.03, level: 0.25 });
      return body(
        out,
        [
          [640, 2, 0.4],
          [1500, 2, 0.4],
        ],
        0.8,
      );
    },
  },
  // bowed strings: two players, very nasal and close to a voice
  sarangi: {
    notes: [59, 63, 67, 71, 75, 79],
    stops: 0.09,
    make(freq) {
      const out = empty(2.2),
        wave = k =>
          swing(
            freq,
            (n, hz) =>
              Math.pow(n, -k) *
              (0.25 + 1.3 * hill(hz, 540, 190) + 1.5 * hill(hz, 1250, 330) + 0.8 * hill(hz, 2700, 480)) *
              hill(hz, 0, 5200),
          );
      tone(out, {
        long: 2.2,
        freq,
        soft: wave(1.35),
        strong: wave(0.72),
        start: 0.5,
        shape: [0, 0.8, 1, 0.92, 0.9],
        bright: [0.9, 0.7, 0.55, 0.6, 0.6],
        players: [-6, 5],
        shake: 17,
        speed: 5.7,
      });
      gust(out, { long: 2.1, path: [2300], loud: [1, 0.35, 0.3, 0.3, 0], narrow: 1.2, level: 0.05 });
      return out;
    },
  },
  // reeds and a bellows
  harmonium: {
    notes: [55, 59, 63, 67, 71, 75],
    stops: 0.05,
    make(freq) {
      const out = empty(2.0),
        wave = low =>
          swing(
            freq * low,
            (n, hz) =>
              Math.pow(n, -0.62) * (0.5 + hill(hz, 700, 420) + 0.5 * hill(hz, 1900, 600)) * hill(hz, 0, 3300),
          );
      tone(out, { long: 2.0, freq, soft: wave(1), start: 0.12, shape: [0, 1], players: [-4, 5], level: 0.8 });
      tone(out, {
        long: 2.0,
        freq: freq / 2,
        soft: wave(0.5),
        start: 0.12,
        shape: [0, 0.9],
        players: [1],
        level: 0.5,
      });
      return out;
    },
  },
  // a wooden reed pipe, played at every wedding
  shehnai: {
    notes: [62, 66, 70, 74, 78, 82],
    stops: 0.05,
    make(freq) {
      const out = empty(2.0),
        wave = k =>
          swing(
            freq,
            (n, hz) =>
              Math.pow(n, -k) *
              (0.2 + 1.2 * hill(hz, 1050, 380) + 1.0 * hill(hz, 2500, 520)) *
              hill(hz, 0, 4600),
          );
      tone(out, {
        long: 2.0,
        freq,
        soft: wave(0.8),
        strong: wave(0.35),
        start: 0.35,
        shape: [0, 0.9, 1, 0.92],
        bright: [0.2, 1, 0.8, 0.75],
        players: [-3, 4],
        shake: 24,
        speed: 5.9,
      });
      return out;
    },
  },
  // the brass of a wedding band: three of them, and none too careful
  brass: {
    notes: [50, 54, 58, 62, 66, 70, 74, 78],
    stops: 0.06,
    make(freq) {
      const out = empty(1.8),
        wave = k =>
          swing(freq, (n, hz) => Math.exp(-n * k) * (0.6 + 0.9 * hill(hz, 1250, 500)) * hill(hz, 0, 5000));
      tone(out, {
        long: 1.8,
        freq,
        soft: wave(0.75),
        strong: wave(0.2),
        start: 0.4,
        shape: [0, 1, 0.82, 0.8, 0.8],
        bright: [0, 1, 0.62, 0.5, 0.48],
        players: [-9, 2, 8],
        shake: 10,
        speed: 5.2,
        after: 0.4,
      });
      return out;
    },
  },
  // a bamboo flute
  flute: {
    notes: [62, 66, 70, 74, 78, 82, 86],
    stops: 0.08,
    make(freq) {
      const out = empty(2.2),
        low = swing(freq, n => [0, 1, 0.16, 0.1, 0.03, 0.015][n] || 0),
        high = swing(freq, n => [0, 1, 0.42, 0.24, 0.09, 0.05, 0.02][n] || 0);
      tone(out, {
        long: 2.2,
        freq,
        soft: low,
        strong: high,
        start: 0.5,
        shape: [0, 0.75, 1, 0.95, 0.95],
        bright: [1, 0.7, 0.4, 0.4],
        shake: 20,
        speed: 5.0,
        after: 0.3,
      });
      gust(out, { long: 0.07, path: [freq * 2, freq * 3], loud: [0, 1, 0.2, 0], narrow: 2.5, level: 0.7 });
      gust(out, { long: 2.1, path: [freq], loud: [0, 1, 0.8, 0.8, 0], narrow: 3, level: 0.22 });
      gust(out, { long: 2.1, path: [2600], loud: [0, 1, 0.7, 0.7, 0], narrow: 0.8, level: 0.035 });
      return out;
    },
  },
  // five electric saws, slightly out of tune with each other
  saws: {
    notes: [50, 55, 59, 62, 66, 70, 74, 78],
    stops: 0.06,
    make(freq) {
      const out = empty(1.6),
        wave = top => swing(freq, (n, hz) => (1 / n) * hill(hz, 0, top));
      tone(out, {
        long: 1.6,
        freq,
        soft: wave(900),
        strong: wave(4200),
        start: 0.6,
        shape: [0.6, 1, 0.85, 0.8, 0.78],
        bright: [1, 0.62, 0.4, 0.3, 0.26],
        players: [-13, -6, 0, 7, 12],
      });
      return out;
    },
  },
  // small glass and metal bells
  bells: {
    notes: [62, 67, 72, 77, 82, 87],
    make(freq) {
      const out = empty(1.8);
      for (const [n, loud, fall] of [
        [1, 1, 1.9],
        [2.001, 0.35, 1.3],
        [2.76, 0.42, 0.8],
        [5.4, 0.2, 0.35],
        [8.93, 0.07, 0.15],
      ])
        if (freq * n < 9000) ring(out, { freq: freq * n, fall, level: loud });
      ring(out, { freq: freq * 1.003, fall: 1.7, level: 0.4 });
      return out;
    },
  },
  // four long strings over a flat bridge, on which they buzz. It lies under everything and never changes
  tanpura: {
    notes: [38, 45, 50],
    make(freq) {
      const out = empty(3.4);
      pluck(out, { freq, fall: 4.5, sharp: 0.8, soft: 0.1, spot: 0.3, grit: 0.08 });
      return out;
    },
  },
  // round and deep, but with enough above it to be heard on a phone
  bass: {
    notes: [36, 41, 46, 51],
    stops: 0.05,
    make(freq) {
      const out = empty(0.9),
        wave = parts => swing(freq, n => parts[n] || 0);
      tone(out, {
        long: 0.9,
        freq,
        soft: wave([0, 1, 0.34, 0.1, 0.04]),
        strong: wave([0, 1, 0.75, 0.5, 0.36, 0.25, 0.18, 0.12, 0.08]),
        start: 0.6,
        shape: [0.2, 1, 0.8, 0.66, 0.55, 0.45, 0.35],
        bright: [1, 0.55, 0.3, 0.18, 0.1, 0.05],
      });
      return warm(out, 1.3);
    },
  },
};
