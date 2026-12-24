/*
  goods.js: everything that can be bought or won, with its price.

    TOOLS      the tools that can be made to last longer
    SUPPLIES   things that are used up
    buy()      pays, if there is enough
    openBox()  what is in a lunch box
*/
import { save } from './save.js';

export const TOOLS = [
  { id: 'magnet', name: 'Magnet', does: 'Shrimp fly to you' },
  { id: 'double', name: 'Double points', does: 'Every point counts twice' },
  { id: 'springs', name: 'Springs', does: 'Jump over almost everything' },
  { id: 'rocket', name: 'Rocket', does: 'Fly high above the road' },
  { id: 'bungee', name: 'Bungee', does: 'Bounce through the sky' },
];
// what the next step costs: from level 0 to 1, from 1 to 2 ...
export const STEPS = [200, 600, 1500, 4000, 9000];
export const lasts = (id, level) => Run.TOOLS[id](level);

export const SUPPLIES = [
  {
    id: 'carpet',
    name: 'Flying carpet',
    does: 'Takes one crash for you. Double tap while riding',
    price: 300,
  },
  { id: 'head', name: 'Head start', does: 'A big rocket right at the start', price: 400 },
  { id: 'box', name: 'Lunch box', does: 'Who knows what is in it?', price: 500 },
  { id: 'booster', name: 'Score booster', does: 'Multiplier +5 for one ride', price: 800 },
];

export function buy(price) {
  if (save.shrimp < price) return false;
  save.shrimp -= price;
  return true;
}

// ------------------------------------------------------------------ lunch boxes
// [how likely, what, how many at least, how many at most]
const BOX = [
  [40, 'shrimp', 150, 450],
  [16, 'carpet', 1, 2],
  [12, 'feather', 1, 1],
  [12, 'head', 1, 2],
  [10, 'booster', 1, 1],
  [8, 'shrimp', 800, 1200],
  [2, 'shrimp', 5000, 5000],
];
const SUPERBOX = [
  [40, 'shrimp', 900, 1800],
  [20, 'feather', 2, 4],
  [14, 'carpet', 3, 5],
  [12, 'head', 2, 4],
  [10, 'booster', 2, 3],
  [4, 'shrimp', 15000, 15000],
];
// the first boxes of a new player are always good ones
const FIRST = [
  { what: 'shrimp', many: 400 },
  { what: 'feather', many: 2 },
  { what: 'carpet', many: 3 },
];

// opens one of the player's boxes, puts what was in it into the bag and says what it was
export function openBox(kind = 'box', random = Math.random) {
  let prize = kind === 'box' && FIRST[save.opened];
  if (!prize) {
    const list = kind === 'box' ? BOX : SUPERBOX;
    let lot = random() * list.reduce((sum, row) => sum + row[0], 0);
    const [, what, least, most] = list.find(row => (lot -= row[0]) < 0) || list[0];
    const step = most > 100 ? 10 : 1; // 310 shrimp, not 313
    prize = { what, many: least + step * Math.floor((random() * (most - least + step)) / step) };
  }
  save.have[kind]--;
  save.opened++;
  give(prize);
  return prize;
}
export function give({ what, many }) {
  if (what === 'shrimp') save.shrimp += many;
  else if (what === 'feather') save.feathers += many;
  else save.have[what] += many;
}
const WORDS = {
  shrimp: ['shrimp', 'shrimp'],
  feather: ['golden feather', 'golden feathers'],
  carpet: ['flying carpet', 'flying carpets'],
  head: ['head start', 'head starts'],
  booster: ['score booster', 'score boosters'],
  box: ['lunch box', 'lunch boxes'],
  superbox: ['golden lunch box', 'golden lunch boxes'],
};
export const count = n => Math.floor(n).toLocaleString('en-US');
export const say = ({ what, many }) => `${count(many)} ${WORDS[what][many === 1 ? 0 : 1]}`;
