/*
  tune.js: the music, written down. Nothing in here makes a sound; band.js plays it. Change a letter, and the tune changes.

  Every line is one bar of sixteen steps, in four groups of four. Four steps are one beat: tap your foot on each group.

    S R G m P D n    the notes of our scale, from low to high, in the names that Indian musicians give them. S is home. The scale is
                     bright, but its last note n is a little lower than you expect, and that makes it cheeky
    N                the usual, higher n. It pulls strongly up to S', so it is kept for the moment before the tune comes back
    S'  P,           ' is one octave higher, , is one octave lower
    -                the note goes on          .   silence          /G   slide into the note from the one before          ~P   let it shake
*/
export const HOME = 62; // the piano key that S stands on: D
export const SCALE = { S: 0, r: 1, R: 2, g: 3, G: 4, m: 5, M: 6, P: 7, d: 8, D: 9, n: 10, N: 11 };
export const PACE = { title: 112, ride: 114.5, fastest: 131.5, results: 113 }; // beats per minute. The ride gets up to 15 percent faster
export const SWING = 0.17; // every second step comes late by this part of a step: it dances instead of marching

// the chords, as they lie under the fingers of the harmonium player, and the note the bass takes as "1"
export const CHORDS = {
  S: { notes: 'P, S G', root: 'S,,' }, // home
  m: { notes: 'D, S m', root: 'm,,' }, // away from home, and friendly
  n: { notes: 'n, R m', root: 'n,,,' }, // the cheeky one
  P: { notes: 'P, N, R', root: 'P,,' }, // the one that wants to go home
};

// ------------------------------------------------------------------ the parts
export const PARTS = {
  // the hook: a question that stays open (bar 2) and an answer that comes home (bar 4). The drum answers in the gaps
  hook: {
    chords: ['S', 'n', 'S', 'm S', 'S', 'n', 'm', 'n S'],
    tune: [
      "P - - P  - - S' -  n - D -  P - - -",
      'm - - P  - - m -  R - - -  . . . .',
      "P - - P  - - S' -  n - D -  P - - -",
      'm - - P  - - G -  S - - -  . . . .',
      "P - - P  - - S' -  n - D -  P - - -",
      'm - - P  - - m -  R - - -  . . . .',
      "S' - - R'  - - S' -  n - D -  P - - -",
      "m - G -  R - /G -  S - - -  S' - . .",
    ],
    below: [
      'G - - G  - - P -  P - m -  G - - -',
      'R - - G  - - R -  n, - - -  . . . .',
      'G - - G  - - P -  P - m -  G - - -',
      'S - - R  - - S -  P, - - -  . . . .',
      'G - - G  - - P -  P - m -  G - - -',
      'R - - G  - - R -  n, - - -  . . . .',
      'D - - n  - - D -  m - m -  R - - -',
      'R - S -  n, - S -  P, - - -  P - . .',
    ],
    reply: [
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . n, n,  R n, . n,',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . S S  G S . S',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . n, n,  R n, . n,',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . S S  . S R G',
    ],
  },
  // the same with more notes, for the second time round
  hookAgain: {
    chords: ['S', 'n', 'S', 'm S', 'S', 'n', 'm', 'n S'],
    tune: [
      "P - - P  - D S' -  n - D -  P - - -",
      'm - - P  - - m -  R - - -  R m G R',
      "P - - P  - D S' -  n S' n D  P - - -",
      'm - - P  - - G -  S - - -  S R G m',
      "P - - P  - D S' -  n - D -  P - - -",
      'm - - P  - - m -  R - - -  R m P D',
      "S' - - R'  - - S' -  n S' n D  P - - -",
      "m - G -  R - /G -  S - - -  S' - S' -",
    ],
    below: 'hook',
    reply: 'hook',
  },
  // the second tune: long notes, more song than dance, and at the end a ladder that climbs back to the hook
  song: {
    chords: ['m', 'm', 'S', 'S', 'n', 'm', 'P', 'P'],
    tune: [
      '~D - - -  - - n -  D - P -  m - P -',
      '~D - - -  - - - -  . . m .  P . D .',
      "~S' - - -  - - R' -  S' - n -  D - n -",
      '~P - - -  - - - -  . . P .  D . n .',
      "S' - - n  - - D -  ~n - - -  - - - -",
      'D - - P  - - m -  ~D - - -  - - . .',
      'P - - P  - - P -  D - - D  - - D -',
      "N - - N  - - N -  S' - - -  /R' - - -",
    ],
    below: [
      'm - - -  - - m -  m - R -  S - R -',
      'm - - -  - - - -  . . S .  R . m .',
      'P - - -  - - P -  P - P -  G - P -',
      'G - - -  - - - -  . . G .  G . P .',
      'm - - m  - - m -  R - - -  - - - -',
      'm - - R  - - S -  m - - -  - - . .',
      'R - - R  - - R -  R - - R  - - R -',
      'P - - P  - - P -  P - - -  N - - -',
    ],
  },
  // the tune rests, and the one-stringed tumbi plays over the drum and the clapping
  rest: {
    chords: ['S', 'S', 'S', 'S', 'S', 'S', 'S', 'S'],
    reply: [
      'S . S n,  . S . P,  S . S n,  . D, . P,',
      'S . S n,  . S . R  G . R .  S . n, .',
      'S . S n,  . S . P,  S . S n,  . D, . P,',
      'S . S n,  . S . R  G . m .  P . . .',
      'P . P m  . P . D  P . m .  G . R .',
      'S . S n,  . S . R  G . R .  S . . .',
      'P . P m  . P . D  P . m .  G . R .',
      'S . S .  S . S .  S S S S  S S S S',
    ],
  },
  // behind the title: the hook at half the speed, so that everybody knows it before the ride begins
  slow: {
    chords: ['S', 'S', 'n', 'n', 'S', 'S', 'm', 'S', 'S', 'S', 'n', 'n', 'm', 'm', 'n', 'S'],
    tune: [
      "P - - -  - - P -  - - - -  S' - - -",
      'n - - -  D - - -  P - - -  - - - -',
      'm - - -  - - P -  - - - -  m - - -',
      'R - - -  - - - -  - - . .  . . . .',
      "P - - -  - - P -  - - - -  S' - - -",
      'n - - -  D - - -  P - - -  - - - -',
      'm - - -  - - P -  - - - -  G - - -',
      'S - - -  - - - -  - - . .  . . . .',
      "P - - -  - - P -  - - - -  S' - - -",
      'n - - -  D - - -  P - - -  - - - -',
      'm - - -  - - P -  - - - -  m - - -',
      'R - - -  - - - -  - - . .  . . . .',
      "S' - - -  - - R' -  - - - -  S' - - -",
      'n - - -  D - - -  P - - -  D - - -',
      'm - - -  G - - -  R - - -  /G - - -',
      'S - - -  - - - -  - - . .  . . . .',
    ],
    reply: [
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . m -  G - R -  n, - - -',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . P -  m - G -  P - - -',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . m -  G - R -  n, - - -',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . S -  R - G -  P - - -',
    ],
  },
  // after the ride: short, friendly, in no hurry
  results: {
    chords: ['S', 'm', 'n', 'S', 'S', 'm', 'n', 'S'],
    tune: [
      'P - - G  - - P -  D - P -  G - - -',
      "m - - D  - - S' -  n - D -  m - - -",
      'R - - m  - - P -  m - R -  n, - - -',
      'S - - R  - - /G -  S - - -  . . . .',
      'P - - G  - - P -  D - P -  G - - -',
      "m - - D  - - S' -  R' - S' -  D - - -",
      'n - - D  - - P -  m - R -  n, - - -',
      'S - - R  - - /G -  S - - -  . . . .',
    ],
    reply: [
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . S S  G S . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . . .  . . . .',
      '. . . .  . . . .  . . S S  G P . .',
    ],
  },
};

// ------------------------------------------------------------------ in which order the parts are played
export const FORMS = {
  title: ['slow'],
  ride: ['hook', 'hookAgain', 'song', 'hook', 'rest', 'hookAgain', 'song', 'hookAgain', 'rest'],
  results: ['results'],
};

/*
  Who plays what. Every place has its own band, and all of them know the same tune.
    lead, below, reply, chords    an instrument for each line of the parts above
    up                            the lead plays this many semitones higher
    loud                          and this much softer: a flute is heard above everything
    chop                          when the chords are struck: X loud, x normal, o hardly there, - held
    bass                          when the bass plays: 1 the root, 5 the fifth above it, 8 one octave higher
    beat                          its drums, see below
*/
const OFFBEAT = '. . x .  . . x .  . . x .  . . x .';
const BOUNCE = '1 . . 1  . . 1 .  1 . . 1  . . 5 .';
export const BANDS = {
  salt: {
    lead: 'tumbi',
    below: 'santoor',
    reply: 'sarangi',
    chords: 'harmonium',
    chop: OFFBEAT,
    bass: BOUNCE,
    beat: 'desert',
  },
  city: {
    lead: 'brass',
    below: 'shehnai',
    reply: 'tumbi',
    chords: 'harmonium',
    chop: OFFBEAT,
    bass: '1 . . .  5 . . .  1 . . .  5 . 1 .',
    beat: 'wedding',
  },
  hills: {
    lead: 'flute',
    up: 12,
    loud: 0.7,
    below: 'santoor',
    reply: 'guitar',
    chords: 'guitar',
    chop: 'x . . x  . . x .  . x . x  . . x .',
    bass: BOUNCE,
    beat: 'village',
  },
  coast: {
    lead: 'guitar',
    below: 'flute',
    reply: 'santoor',
    chords: 'guitar',
    chop: '. . x x  . . x .  . . x x  . . x .',
    bass: '1 . . 1  . . 5 .  . . 1 .  5 . . .',
    beat: 'beach',
  },
  night: {
    lead: 'saws',
    below: 'tumbi',
    reply: 'bells',
    chords: 'saws',
    chop: OFFBEAT,
    bass: '1 . 8 .  1 . 8 .  1 . 8 .  1 . 8 8',
    beat: 'dance',
  },
  snow: {
    lead: 'bells',
    below: 'sarangi',
    reply: 'santoor',
    chords: 'harmonium',
    chop: 'x - - -  - - - -  x - - -  - - - -',
    bass: '1 . . .  . . 1 .  1 . . .  . . 5 .',
    beat: 'snow',
  },
};

/*
  The drums. X loud, x normal, o hardly there. A line may have several bars, which are played in turn.
  heat: when this drum joins in. 0 is the start of a ride, 3 the highest speed
*/
const line = (drum, heat, ...bars) => ({ drum, heat, bars });
const FOUR = 'X . . .  X . . .  X . . .  X . . .',
  BACK = '. . . .  X . . .  . . . .  X . . .',
  ALL = 'x o x o  x o x o  x o x o  x o x o';
// the beat of every wedding in the north of India, as the big street drum plays it: DHA na na na na DHA DHA na
const CHAAL = [
  line('dholDeep', 0, 'X . . .  . . . .  . . x .  X . . .', 'X . . .  . . . .  . . x .  X . . o'),
  line('dholHigh', 0, 'x . x o  x . x o  X . x .  x . x o', 'x . x o  x . x .  X . x o  x o x x'),
];
export const BEATS = {
  evening: [
    line('dholakDeep', 0, 'x . . .  . . o .  . . x .  . . . .'),
    line('dholakHigh', 0, '. . o .  . o x .  . . o .  o . x .'),
    line('ankle', 0, '. . . .  x . . .  . . . .  x . . .'),
  ],
  desert: [
    ...CHAAL,
    line('clap', 0, BACK),
    line('kick', 0.4, FOUR),
    line('ankle', 0.8, OFFBEAT),
    line('shaker', 1.5, ALL),
  ],
  wedding: [
    ...CHAAL,
    line('snare', 0, '. . . .  x . . o  . . x .  x . o o', '. . . .  x . . o  . . x .  x o x x'),
    line('cymbals', 0.3, OFFBEAT),
    line('kick', 0.6, FOUR),
    line('clap', 1.2, BACK),
    line('hat', 1.8, ALL),
  ],
  village: [
    line('dholakDeep', 0, 'X . . .  . . x .  . . X .  . . . .', 'X . . .  . . x .  . . X .  . . x .'),
    line('dholakHigh', 0, 'x . x x  . x x .  x . x x  . x x .'),
    line('clap', 0, BACK),
    line('goat', 0, '. . . .  . . . .  . . . .  . . . .', '. . . .  . . . .  . . x .  . x . .'),
    line('shaker', 0.5, ALL),
    line('kick', 0.9, FOUR),
    ...CHAAL.map(l => ({ ...l, heat: 1.6 })),
  ],
  beach: [
    line('pot', 0, 'x . . x  . . x .  x . . x  . . x o'),
    line('wood', 0, 'x . . x  . . x .  . . x .  x . . .'),
    line('shaker', 0, ALL),
    line('kick', 0, 'X . . .  . . x .  X . . .  . . x .'),
    line('clap', 0.6, BACK),
    ...CHAAL.map(l => ({ ...l, heat: 1.2 })),
  ],
  dance: [
    line('kick', 0, FOUR),
    line('clap', 0, BACK),
    line('hat', 0, OFFBEAT),
    line('dholHigh', 0.4, 'x . x o  x . x o  X . x .  x . x o'),
    line('dholDeep', 1, 'X . . .  . . . .  . . x .  X . . .'),
    line('shaker', 1.5, ALL),
  ],
  snow: [
    line('dholakDeep', 0, 'X . . .  . . . .  x . . .  . . x .'),
    line('ankle', 0, OFFBEAT),
    line('slap', 0, BACK),
    line('kick', 0.5, FOUR),
    line('clap', 0.9, BACK),
    ...CHAAL.map(l => ({ ...l, heat: 1.4 })),
  ],
};
// the end of every eighth bar: the drums run ahead to the next part
export const ROLL = [
  line('dholHigh', 0, '. . . .  . . . .  o o x x  x X X X'),
  line('dholDeep', 0, '. . . .  . . . .  . . x .  x . X .'),
];
// as long as the dogs are close
export const CHASE = [
  line('dholDeep', 0, 'X . x .  X . x .  X . x .  X . x x'),
  line('wood', 0, 'x o x o  x o x o  x o x o  x o x o'),
];

// how loud everything is, compared with the lead. All sounds are made equally loud before this
export const LOUD = {
  lead: 0.95,
  below: 0.4,
  reply: 0.5,
  chords: 0.2,
  bass: 0.36,
  drone: 0.22,
  kick: 0.5,
  dholDeep: 0.6,
  dholHigh: 0.42,
  dholakDeep: 0.5,
  dholakHigh: 0.42,
  slap: 0.42,
  clap: 0.46,
  shaker: 0.2,
  ankle: 0.25,
  cymbals: 0.26,
  wood: 0.22,
  snare: 0.4,
  hat: 0.24,
  pot: 0.42,
  goat: 0.16,
  crash: 0.42,
};
