/*
  save.js: what the game remembers between two visits: shrimp, upgrades, missions, the best ride ...

  It is all in one object, save. Change it, then call keep(). The browser stores it as text under one name. Some
  browsers do not allow that (private windows, pages inside other pages). Then it lasts as long as the page is open.
*/
import { BEGIN } from './pace.js';

const NAME = 'flamingo-road';

// what a new player starts with
const fresh = () => ({
  shrimp: 0, // the money of the game
  feathers: 1, // golden feathers buy another chance after a crash
  best: { score: 0, far: 0 },
  rides: 0,
  learnt: false, // true after the lesson of the first ride
  level: { magnet: 0, double: 0, springs: 0, rocket: 0, bungee: 0 }, // upgrades, 0 to 5
  have: { carpet: 3, head: 1, booster: 1, box: 0, superbox: 0 },
  opened: 0, // lunch boxes opened so far
  met: '', // the tools that have been explained already
  set: 0, // how many times all three missions were done. The multiplier is one more
  tally: [0, 0, 0], // how far each of the three missions is ...
  ready: [false, false, false], // ... and which of them are done
  word: { day: '', found: 0, row: 0, last: '' }, // the daily word: letters found, days in a row, last day it was complete
  gift: '', // the last day the free lunch box was taken
  coats: ['coral'],
  paints: ['black'],
  wear: { bird: 'coral', bike: 'black' },
  reached: [true, false, false, false, false, false], // the six places
  from: 0, // the place where a ride begins
  sound: 1,
  music: 0.7,
  graphics: '', // 'smooth' or 'full' if the player has chosen, otherwise the game decides
  pace: { ...BEGIN }, // the last step of pace.js, with the smooth graphics and with the full ones
});

// Takes from an old save only what is of the right kind. So a broken one, or one from an older version of the game,
// can never break this one
function tidy(old, model) {
  if (Array.isArray(model)) {
    if (!Array.isArray(old)) return model;
    const good = old.filter(v => typeof v === typeof model[0] && tidy(v, model[0]) === v);
    return typeof model[0] === 'string'
      ? [...new Set([...model, ...good])]
      : model.map((v, i) => tidy(old[i], v));
  }
  if (typeof model === 'object') {
    const out = {};
    for (const k in model) out[k] = tidy(old && typeof old === 'object' ? old[k] : undefined, model[k]);
    return out;
  }
  if (typeof model === 'number') return Number.isFinite(old) && old >= 0 ? old : model;
  // only plain words: a progress code can come from somebody else, and these words get into the page
  if (typeof old === 'string' && !/^[\w -]{0,200}$/.test(old)) return model;
  return typeof old === typeof model ? old : model;
}

function read(name) {
  try {
    return JSON.parse(localStorage.getItem(name));
  } catch (e) {
    return null;
  }
}

function load() {
  const old = read(NAME),
    out = tidy(old, fresh());
  if (!old) {
    // the first version of this game kept only the best ride
    const best = read(NAME + '-best');
    if (best) out.best = tidy(best, out.best);
  }
  return inRange(out);
}
function inRange(out) {
  for (const k in out.level) out.level[k] = Math.min(5, Math.floor(out.level[k]));
  out.from = out.reached[out.from] ? out.from : 0;
  out.sound = Math.min(1, out.sound);
  out.music = Math.min(1, out.music);
  return out;
}

export const save = load();

export function keep() {
  try {
    localStorage.setItem(NAME, JSON.stringify(save));
  } catch (e) {
    /* then it is remembered only until the page is closed */
  }
}
// what belongs to the device and not to the player
const ofDevice = ({ sound, music, graphics, pace }) => ({ sound, music, graphics, pace });
// start again from zero
export const wipe = () => replace(fresh());
// put another progress in the place of this one
export function replace(progress) {
  Object.assign(save, progress, ofDevice(save));
  keep();
}

/*
  The progress as a code that one can send to another device: FLAMINGO-<check number>-<the save, written in base64>.
  Base64 writes any text with letters and digits only, so no chat program changes anything in it. The check number tells
  us whether a piece is missing. It is no protection against cheating.
*/
export function progressCode() {
  const own = { ...save };
  for (const k in ofDevice(save)) delete own[k];
  const text = btoa(JSON.stringify(own));
  return `FLAMINGO-${checkNumber(text)}-${text}`;
}
// the progress in this code, or null if it is not a whole code
export function readCode(code) {
  const [, number, text] = code.replace(/\s/g, '').match(/FLAMINGO-(\w+)-([\w+/]+=*)/) || [];
  if (!text || checkNumber(text) !== number) return null;
  try {
    return inRange(tidy(JSON.parse(atob(text)), fresh()));
  } catch (e) {
    return null;
  }
}
function checkNumber(text) {
  let n = 7;
  for (const letter of text) n = (n * 31 + letter.charCodeAt(0)) >>> 0;
  return n.toString(36);
}

// days as text, 2026-01-31, in the time of the place where the player is
export function today(date = new Date()) {
  const two = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
// the same days as numbers, so that one can count from one to the other
export const dayNumber = day => Math.round(Date.parse(day + 'T00:00:00Z') / 864e5) || 0;
