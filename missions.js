/*
  missions.js: the missions, and the word of the day.

  There are always three missions at a time. When all three are done, the multiplier goes up by one for ever, and
  after the ride the next three begin.

    SETS        the table of all missions
    tasks()     the three of now, and how far the player is
    Tally       watches a ride and says which missions have just been done
    wordNow()   the word that can be found today, letter by letter
*/
import { dayNumber, save, today } from './save.js';
import { count } from './goods.js';

export const MOST = 30; // the highest multiplier

// What a mission can ask for: how to read it from a ride (r.did is explained in run.js), and how to say it
const DEEDS = {
  shrimp: [r => r.eaten, n => `Eat ${n} shrimp`],
  score: [r => r.score, n => `Score ${n} points`],
  far: [r => r.far, n => `Ride ${n} m`],
  turn: [r => r.did.turn, n => `Change lane ${n} times`],
  jump: [r => r.did.jump, n => `Jump ${n} times`],
  slide: [r => r.did.slide, n => `Slide ${n} times`],
  slam: [r => r.did.slam, n => `Press down in the air ${n} times`],
  over: [r => r.did.over, n => `Jump over ${n} things`],
  under: [r => r.did.under, n => `Slide under ${n} things`],
  roof: [r => r.did.roof, n => `Ride ${n} m on roofs`],
  fly: [r => r.did.fly, n => `Fly ${n} m`],
  close: [r => r.did.close, n => `Dodge at the last moment ${n} times`],
  bump: [r => r.did.bump, n => `Bump into ${n} things`],
  tools: [r => r.did.tools, n => `Use ${n} tools`],
  magnet: [r => r.did.magnet, n => `Pick up ${n} magnets`],
  springs: [r => r.did.springs, n => `Pick up springs ${n} times`],
  double: [r => r.did.double, n => `Pick up double points ${n} times`],
  rocket: [r => r.did.rocket, n => `Fly the rocket ${n} times`],
  bungee: [r => r.did.bungee, n => `Do ${n} bungee jumps`],
  carpet: [r => r.did.carpet, n => `Roll out ${n} carpets`],
  tunnel: [r => r.did.place, n => (n === '1' ? 'Ride through a tunnel' : `Ride through ${n} tunnels`)],
  box: [r => r.got.boxes, n => (n === '1' ? 'Find a lunch box' : `Find ${n} lunch boxes`)],
  dogs: [r => (r.over === 'dogs' ? 1 : 0), () => 'Let the dogs catch you'],
  pink: [r => (r.pinkness > 3 ? 1 : 0), () => 'Eat until you are as pink as can be'],
  // these two start again at every stumble, or at every shrimp
  clean: [r => r.did.clean, n => `Ride ${n} m without a bump`],
  hungry: [r => r.did.hungry, n => `Ride ${n} m without eating`],
};
const ALWAYS_ONE = ['dogs', 'pink', 'clean', 'hungry']; // these can only be done in one ride

// Every line is one set of three: [what, how many]. With "one" it has to be done in one ride, otherwise it adds up
const one = 'one';
const SETS = [
  [
    ['shrimp', 40],
    ['jump', 8],
    ['far', 250, one],
  ],
  [
    ['tools', 2],
    ['slide', 10],
    ['score', 1000, one],
  ],
  [
    ['turn', 40],
    ['roof', 40],
    ['shrimp', 60, one],
  ],
  [
    ['rocket', 2],
    ['under', 10],
    ['clean', 300],
  ],
  [
    ['close', 2],
    ['box', 1],
    ['score', 2500, one],
  ],
  [
    ['bungee', 2],
    ['jump', 8, one],
    ['dogs', 1],
  ],
  [
    ['shrimp', 500],
    ['over', 20],
    ['tunnel', 1, one],
  ],
  [
    ['carpet', 2],
    ['hungry', 100],
    ['tools', 3, one],
  ],
  [
    ['fly', 1500],
    ['slam', 8],
    ['score', 5000, one],
  ],
  [
    ['springs', 3],
    ['roof', 80, one],
    ['far', 4000],
  ],
  [
    ['shrimp', 200, one],
    ['turn', 200],
    ['box', 3],
  ],
  [
    ['clean', 800],
    ['under', 40],
    ['magnet', 4],
  ],
  [
    ['close', 2, one],
    ['bump', 5],
    ['score', 8000, one],
  ],
  [
    ['tunnel', 2, one],
    ['jump', 80],
    ['double', 4],
  ],
  [
    ['pink', 1],
    ['fly', 350, one],
    ['slide', 80],
  ],
  [
    ['hungry', 160],
    ['roof', 500],
    ['far', 1400, one],
  ],
  [
    ['bungee', 6],
    ['shrimp', 300, one],
    ['score', 14000, one],
  ],
  [
    ['over', 11, one],
    ['carpet', 4],
    ['close', 12],
  ],
  [
    ['tools', 4, one],
    ['clean', 1200],
    ['slam', 40],
  ],
  [
    ['rocket', 8],
    ['under', 10, one],
    ['score', 20000, one],
  ],
  [
    ['shrimp', 2500],
    ['far', 2000, one],
    ['box', 6],
  ],
  [
    ['roof', 180, one],
    ['jump', 18, one],
    ['tunnel', 12],
  ],
  [
    ['hungry', 220],
    ['fly', 550, one],
    ['score', 32000, one],
  ],
  [
    ['close', 5, one],
    ['turn', 700],
    ['springs', 8],
  ],
  [
    ['clean', 1600],
    ['shrimp', 350, one],
    ['bungee', 10],
  ],
  [
    ['score', 45000, one],
    ['under', 120],
    ['tools', 5, one],
  ],
  [
    ['far', 2400, one],
    ['pink', 1],
    ['roof', 2000],
  ],
  [
    ['tunnel', 3, one],
    ['over', 18, one],
    ['shrimp', 5000],
  ],
  [
    ['score', 70000, one],
    ['clean', 2100],
    ['close', 40],
  ],
];
// After the last line the player has the highest multiplier. From then on these come round and round, always a little
// harder, and each set brings a golden lunch box
const EXTRA = [
  [
    ['shrimp', 1500],
    ['score', 40000, one],
    ['jump', 150],
  ],
  [
    ['far', 8000],
    ['close', 20],
    ['tools', 5, one],
  ],
  [
    ['roof', 1200],
    ['clean', 1500],
    ['fly', 5000],
  ],
  [
    ['slide', 200],
    ['shrimp', 280, one],
    ['tunnel', 10],
  ],
];
const round = n => (n > 200 ? Math.round(n / 50) * 50 : Math.round(n));
function lineNow() {
  if (save.set < SETS.length) return SETS[save.set];
  const n = save.set - SETS.length,
    harder = 1 + 0.15 * Math.floor(n / EXTRA.length);
  return EXTRA[n % EXTRA.length].map(([what, many, how]) => [
    what,
    round(many * (how ? Math.min(2, harder) : harder)),
    how,
  ]);
}
export const multiplier = () => Math.min(MOST, save.set + 1);
export const skipPrice = () => Math.min(3000, 300 + 100 * save.set);

// the three missions of now: { text, have, many, done }. have: how much of it is done, with the ride of now
export function tasks(rider) {
  return lineNow().map(([what, many, how], i) => {
    const single = how === one && !ALWAYS_ONE.includes(what),
      done = save.ready[i],
      now = rider ? DEEDS[what][0](rider) - (rider.kept ? rider.kept[i] : 0) : 0,
      have = done ? many : Math.min(many, save.tally[i] + now);
    return {
      text: DEEDS[what][1](count(many)) + (single ? ' in one ride' : ''),
      have: Math.floor(have),
      many,
      done,
    };
  });
}

export class Tally {
  // Call it now and then during the ride. Gives back the texts of the missions that have just been done.
  look(rider) {
    const fresh = [];
    tasks(rider).forEach((task, i) => {
      if (task.done || task.have < task.many) return;
      save.ready[i] = true;
      fresh.push(task.text);
    });
    return fresh;
  }
  // Remember what adds up over several rides. Only what is new since the last time, so this may happen at any moment.
  // rider.kept: how much of this ride is remembered already
  keep(rider) {
    rider.kept ||= [0, 0, 0];
    lineNow().forEach(([what, , how], i) => {
      if (how || ALWAYS_ONE.includes(what)) return;
      const now = DEEDS[what][0](rider);
      save.tally[i] += now - rider.kept[i];
      rider.kept[i] = now;
    });
  }
}
export const allDone = () => save.ready.every(Boolean);
// on to the next three. Gives back true if the multiplier has gone up
export function nextSet() {
  const before = multiplier();
  save.set++;
  save.ready.fill(false);
  save.tally.fill(0);
  if (multiplier() > before) return true;
  save.have.superbox++;
  return false;
}

// ------------------------------------------------------------------ the word of the day
// Only letters that are in FLAMINGO, because only these lie on the road
const WORDS = ['MANGO', 'FLAG', 'LAGOON', 'MOON', 'GOAL', 'FLAMINGO', 'LION', 'FOAM', 'GOLF', 'FILM'];
const REWARDS = [500, 750, 1050, 1500]; // shrimp on the first day, the second day in a row ...

export const wordNow = () => WORDS[dayNumber(today()) % WORDS.length];
// a new day: a new word. And if yesterday's word was not finished, counting the days begins again
export function newDay() {
  const day = today(),
    { word } = save;
  if (word.day === day) return;
  if (dayNumber(day) - dayNumber(word.last) !== 1) word.row = 0;
  word.day = day;
  word.found = 0;
}
export const missing = () => wordNow().slice(save.word.found);
export const wordReward = (row = save.word.row) => ({
  shrimp: REWARDS[Math.min(row, REWARDS.length - 1)],
  superbox: row >= REWARDS.length,
});
// a letter was picked up. Gives back the reward if it was the last one
export function foundLetter() {
  const { word } = save;
  word.found++;
  if (word.found < wordNow().length) return null;
  const prize = wordReward();
  save.shrimp += prize.shrimp;
  if (prize.superbox) save.have.superbox++;
  word.row++;
  word.last = word.day;
  return prize;
}
