/*
  play.js: the main program. Start reading here.

    fingers and keys  ->  the rules move the ride on  ->  the picture, the numbers, the sound
    (controls.js)         (run.js)                        (view.js, hud.js, sound.js)

  The game is always in one of these modes:

    load      a place is being built
    title     the flamingo rolls along by itself, behind the title
    race      you ride
    paused    everything stands still. "count" is the 3-2-1 after it
    fallen    the ride has ended. For a moment we watch what happens
    chance    "one more chance?"
    over      the results
    check     a robot rides, and we find out how smooth the game is on this device
*/
import { View } from './view.js';
import { Sound } from './sound.js';
import { Hud } from './hud.js';
import { Menus } from './menus.js';
import { listen } from './controls.js';
import { Check } from './check.js';
import { party } from './party.js';
import { sprite } from './icons.js';
import { petals, title } from './paint.js';
import { keep, save } from './save.js';
import { offline } from './offline.js';
import { Tally, allDone, foundLetter, missing, multiplier, newDay, nextSet, wordNow } from './missions.js';
import { count } from './goods.js';
import { PLACES } from './places/index.js';

const $ = id => document.getElementById(id);
const rest = ms => new Promise(go => setTimeout(go, ms));
const small = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;

let mode = 'load';
let rider = null; // the ride, see run.js
let view = null; // the 3D picture, see view.js. null while it is being built
let canvas = $('view');
let smooth = (save.graphics || (small ? 'smooth' : 'full')) === 'smooth'; // draw the light way, for phones
let check = null; // see check.js. null: nothing is being checked
let dirty = true; // true: the picture has to be drawn again although nothing moves

let left = 0; // time that has passed but was too short for a step of the rules
let ride = {}; // what play.js has to remember about this ride: chances used, whether it is already in the bag ...
let clock = 0; // when the present mode began

const sound = new Sound(),
  hud = new Hud(),
  tally = new Tally();

// ------------------------------------------------------------------ from mode to mode
function go(to) {
  mode = to;
  clock = performance.now();
  document.body.dataset.mode = to;
  makeRoom();
  $('hud').hidden = !['race', 'paused', 'count', 'fallen', 'check'].includes(to);
  $('pause').hidden = to !== 'race';
  dirty = true;
}
// moves the flamingo to where title and boards leave room for it
function makeRoom() {
  if (!view) return;
  const wide = innerWidth > innerHeight,
    { aside } = view;
  aside.x = aside.y = 0;
  if (menus.at === 'looks' || mode === 'chance' || mode === 'check')
    aside[wide ? 'x' : 'y'] = wide ? -0.2 : 0.22;
  else if (mode === 'title') aside[wide ? 'x' : 'y'] = wide ? 0.17 : -0.05;
}
const since = () => (performance.now() - clock) / 1000; // seconds since then
// the next visit begins with the step of pace.js that was right today
function keepPace() {
  save.pace[smooth ? 'smooth' : 'full'] = view.pace.step;
  keep();
}

function newRider() {
  const seed = (Math.random() * 4294967296) >>> 0;
  rider = new Run.Rider(seed, { calm: true, place: save.from });
  remember();
  view.reset(rider);
}
// New rides begin in the place save.from. It is missing if the player has just chosen another one, or if the graphics
// had to be built again in the middle of a ride: then only the place around the rider was built.
// The answer is false if the graphics were lost once more meanwhile. Then build() goes on from here
async function openStart() {
  const before = view;
  if (before.stages.isReady(save.from)) return true;
  menus.shut();
  await load(save.from);
  return view === before;
}
// then: what else to do once we are there
async function home(then) {
  bank();
  if (!(await openStart())) return;
  return curtain(() => {
    newRider();
    menus.last = null;
    menus.shut();
    menus.title();
    sound.hush(document.hidden);
    go('title');
    then?.();
  });
}
// The same ride turns into a race, without a cut
function start() {
  const { have } = save,
    first = !save.learnt;
  newDay();
  menus.last = null;
  menus.shut();
  menus.title(false);
  ride = { chances: 0, toBeat: save.best.score, near: save.best.far > 300, best: save.best.far > 300 };
  Object.assign(ride, { pictures: 0, seconds: 0, longest: 0 }); // how well the device keeps up, see frame()
  rider.begin({
    word: missing(),
    level: save.level,
    mult: multiplier(),
    carpets: have.carpet,
    lesson: first,
    surprise: save.rides > 1, // the first rides show the rocket, then the bungee. Later it is left to chance
  });
  view.best = save.best.far;
  hud.start();
  if (!first)
    hud.extras(
      ['head', 'booster'].filter(id => have[id]).map(id => ({ id, name: EXTRAS[id], use: () => extra(id) })),
    );
  if (document.activeElement) document.activeElement.blur();
  sound.wake();
  sound.hush(false);
  go('race');
}
async function again() {
  bank();
  if (!(await openStart())) return;
  return curtain(() => {
    newRider();
    start();
  });
}
const EXTRAS = { head: 'Head start', booster: 'Multiplier +5' };
function extra(id) {
  if (mode !== 'race' || !save.have[id] || ride[id] || rider.t > 5.5) return;
  ride[id] = true;
  save.have[id]--;
  keep();
  if (id === 'head') rider.headStart();
  else {
    rider.mult += 5;
    hud.pop('+5!');
  }
  $('extras').querySelector(`[data-use=${id}]`)?.remove();
}

function pause() {
  if (check) return endCheck();
  if (mode !== 'race' && mode !== 'count') return;
  go('paused');
  hud.hold();
  menus.paused(rider);
  sound.hush(true);
}
function resume() {
  if (mode !== 'paused') return;
  menus.shut();
  ride.counted = 3;
  go('count');
}
function countDown() {
  const n = 3 - Math.floor(since() / 0.65);
  if (n > ride.counted) return;
  ride.counted = n - 1; // a slow picture can swallow a number, so do not just count one down
  if (n > 0) {
    hud.count(n);
    sound.event(['', 'one', 'two', 'three'][n]);
  } else {
    hud.goOn();
    controls.letGo();
    remember();
    sound.hush(false);
    sound.event('go');
    go('race');
  }
}

// the ride has ended: watch it for a moment, then ask, then show what it has brought
function fallen() {
  const { over } = rider;
  if (since() < (over === 'dogs' ? 2 : 1.5)) return;
  if (!save.learnt) return tryAgain();
  const cost = 2 ** ride.chances;
  if (save.feathers < cost || rider.far < 150) return finish();
  ride.cost = cost;
  menus.chance(cost);
  go('chance');
}
// in the lesson nothing can go wrong. The same step once more, but nobody has to try more than three times
function tryAgain() {
  if (ride.waits) return;
  const row = rider.world.rows.find(q => q.say && q.end > rider.x - 1);
  if (row && (row.tries = (row.tries || 0) + 1) < 3) {
    ride.waits = true;
    curtain(() => {
      ride.waits = false;
      rider.retry();
      remember();
      view.reset(rider);
      hud.say('Once more!', '', { seconds: 1.2, hurry: true });
      go('race');
    });
    return;
  }
  if (row) row.say = '';
  rider.revive(row ? row.end + 2 : undefined);
  hud.say('Never mind!', 'Up again, and on', { hurry: true });
  go('race');
}
function revive() {
  if (mode !== 'chance') return;
  save.feathers -= ride.cost;
  keep();
  ride.chances++;
  menus.shut();
  rider.revive();
  go('race');
}
/*
  Puts what the ride has brought into the bag, but only what is new since the last time. The page can be closed at any
  moment, so this happens whenever nobody is looking, and at the end of the ride
*/
function store() {
  if (!rider || rider.world.calm || ride.banked) return;
  const { score, far, eaten, got } = rider,
    { best, have } = save,
    old = ride.stored || { eaten: 0, feathers: 0, boxes: 0 };
  tally.look(rider);
  tally.keep(rider);
  save.shrimp += eaten - old.eaten;
  save.feathers += got.feathers - old.feathers;
  have.box += got.boxes - old.boxes;
  have.carpet = rider.carpets;
  best.score = Math.max(best.score, Math.floor(score));
  best.far = Math.max(best.far, Math.floor(far));
  ride.stored = { ...got, eaten };
  keep();
}
// the ride is over
function bank() {
  if (!rider || rider.world.calm || ride.banked) return;
  const { score, far, eaten } = rider,
    before = multiplier();
  store();
  const setDone = allDone();
  if (setDone) nextSet();
  save.rides++;
  keep();
  const record = ride.toBeat > 0 && score > ride.toBeat;
  ride.banked = { score, far, eaten, record, end: rider.over, setDone, before };
}
function finish() {
  bank();
  go('over');
  menus.results(ride.banked);
  if (ride.banked.record) sound.event('record');
}

// ------------------------------------------------------------------ how smooth is it here? See check.js
async function startCheck() {
  if (!(await openStart())) return;
  const ours = view,
    now = mode;
  return curtain(() => {
    if (view !== ours || mode !== now) return; // somebody has tapped twice, or on something else as well
    check = new Check(view);
    ride = { ...ride, banked: true }; // nothing that the robot eats gets into the bag
    robot();
    view.best = 0;
    hud.start();
    menus.shut();
    menus.title(false);
    menus.checking();
    go('check');
  });
}
function robot() {
  rider = check.rider(save.from);
  remember();
  view.reset(rider);
}
// result: what came out. Without it somebody has stopped the check
async function endCheck(result) {
  check.end(!!result);
  check = null;
  keepPace();
  return home(result && (() => menus.checked(result)));
}

// ------------------------------------------------------------------ what happens during a ride
function happened(name) {
  view.event(name, rider);
  if (mode === 'check') return;
  sound.event(name, rider);
  hud.event(name, rider);
  if (name.startsWith('letter:')) {
    const prize = foundLetter();
    hud.letters();
    if (prize) {
      hud.say(
        wordNow() + '!',
        `+${count(prize.shrimp)} shrimp${prize.superbox ? ' and a golden lunch box' : ''}`,
        { seconds: 2.6, picture: 'shrimp' },
      );
      sound.event('word');
    }
    keep();
  } else if (name === 'place') {
    save.reached[rider.place] = true;
    keep();
    hud.card(PLACES[rider.place].name, rider.v);
  } else if (name === 'bump') buzz(40);
  else if (name === 'crash' || name === 'caught') {
    buzz(name === 'crash' ? [90, 40, 60] : 60);
    hud.away('lesson');
    $('extras').hidden = true;
    ride.freeze = 0.07; // the picture stands still for a blink, and one feels the blow
    view.stages.expect(save.from); // the next ride begins there
    go('fallen');
  }
}
const buzz = pattern => navigator.vibrate && navigator.vibrate(pattern);

// ten times a second: missions, the best distance, the end of the lesson
function lookAround() {
  for (const text of tally.look(rider)) {
    hud.note(text);
    sound.event('mission');
    keep();
  }
  checkSet();
  const { far } = rider;
  if (ride.near && far > save.best.far - 120) {
    ride.near = false;
    hud.say('120 m to your best', '', { hurry: true });
    sound.event('near');
  }
  if (ride.best && far > save.best.far) {
    ride.best = false;
    hud.say('New best distance!', '', { hurry: true });
    sound.event('best');
    if (view.effects.confetti) view.effects.confetti(rider);
  }
  if (!save.learnt && rider.world.lesson < 0 && !rider.world.rows.some(q => q.say && q.end > rider.x)) {
    save.learnt = true;
    keep();
    hud.say('That is all!', 'Now ride as far as you can', { seconds: 2.4 });
  }
  if (save.rides === 1 && !ride.told && far > 70 && rider.carpets) {
    ride.told = true;
    hud.say(small ? 'Tap twice' : 'Press C', 'for a flying carpet. It takes one crash for you', {
      seconds: 4,
      picture: 'carpet',
    });
  }
}
// all three missions done? During a ride the multiplier rises at once, and the next three come after it
function checkSet() {
  if (!allDone() || ride.set) return;
  const before = multiplier();
  if (mode === 'title' || mode === 'over') {
    nextSet();
    sound.event('set');
    return;
  }
  ride.set = true;
  sound.event('set');
  if (before < 30) rider.mult++;
  hud.say(
    'All three missions!',
    before < 30 ? `Multiplier ×${before + 1} for ever` : 'You won a golden lunch box',
    { seconds: 2.6 },
  );
}

// ------------------------------------------------------------------ the loop
/*
  The rules move on in steps of 1/120 s, the screen shows pictures in its own time. Sometimes two steps fit between two
  pictures, sometimes three, and the ride would judder. So we show it between its last two steps.
*/
const was = { x: 0, z: 0, h: 0 };
let shown = null;
function remember() {
  left = 0;
  for (const k in was) was[k] = rider[k];
}
function between() {
  // an object that has everything the rider has, only its place is its own
  if (!shown || Object.getPrototypeOf(shown) !== rider) shown = Object.create(rider);
  const part = left / Run.DT;
  for (const k in was) shown[k] = was[k] + (rider[k] - was[k]) * part;
  return shown;
}
function step() {
  for (const k in was) was[k] = rider[k];
  if (mode === 'check') Run.bot(rider);
  rider.step();
  while (rider.events.length) happened(rider.events.shift());
}

let last = 0, // when the last picture was drawn
  looked = 0,
  covered = 0; // so many pictures are drawn before the loading picture on top goes away
function frame(now) {
  requestAnimationFrame(frame);
  if (view && view.pace.soon(now - last)) return; // too soon, or left out on purpose (see pace.js)
  if (check && check.listens(now)) return; // the check only looks at the screen for a moment (see check.js)
  const began = performance.now(),
    gap = (now - last) / 1000; // seconds since the last picture
  let dt = Math.min(0.05, Math.max(0, gap)); // a very slow device gets a slower game, not a jumpy one
  last = now;
  if (!view || mode === 'load') return;
  if (mode === 'race' && gap < 1) {
    // for the settings, which show how smooth the ride is. (After more than a second, another app was in front)
    ride.pictures++;
    ride.seconds += gap;
    ride.longest = Math.max(ride.longest, gap);
    ride.wide = canvas.width;
    ride.high = canvas.height;
  }
  if (mode === 'count') countDown();
  if (mode === 'paused' || mode === 'count') dt = 0;
  if (ride.freeze > 0 && mode === 'fallen') {
    ride.freeze -= dt;
    dt = 0;
  }
  if (covered) {
    dirty = true;
    if (!--covered) $('load').classList.add('gone');
  }
  const hidden = small && menus.at && !$('board').className, // a big board covers the picture
    { id: place } = Run.PLACES[rider.place];
  if ((!dt || hidden) && !dirty) {
    if (dt) sound.step(rider, dt, mode, place); // the music plays on
    return;
  }
  dirty = false;

  for (left += dt; left >= Run.DT; left -= Run.DT) step();
  const seen = between();
  view.move(seen, dt, { title: 'title', race: 'race', check: 'race' }[mode] || 'over');
  view.draw(seen);
  sound.step(seen, dt, mode === 'check' ? 'title' : mode, place); // during a check we only hear the music
  if (dt && view.keepUp(gap * 1000)) keepPace();

  if (check) {
    hud.step(rider, dt);
    menus.part(check.part);
    if (rider.over) robot();
    if (check.picture(gap * 1000, performance.now() - began)) endCheck(check.result());
  } else if (mode === 'race') {
    hud.step(rider, dt);
    if ((looked += dt) > 0.1) {
      looked = 0;
      lookAround();
    }
  } else if (mode === 'fallen') fallen();
  else if (mode === 'chance' && since() > 3) finish();
  // the full graphics are too much for this device, and nobody has asked for them
  if (view.pace.weak && !smooth && !save.graphics && mode === 'title' && !menus.at)
    game.graphics('smooth', false);
}

// ------------------------------------------------------------------ fingers, keys, buttons
const game = {
  ride: () => mode === 'title' && start(),
  again,
  home,
  resume,
  revive,
  finish: () => mode === 'chance' && finish(),
  checkSet,
  changed() {
    dirty = true;
    makeRoom();
  },
  usesKeys: () => controls.usesKeys(),
  isSmooth: () => smooth,
  check: startCheck,
  stopCheck: () => check && endCheck(),
  // how smooth the last ride was, or nothing if there was none
  lastRide: () =>
    ride.seconds > 3 && {
      rate: Math.round(ride.pictures / ride.seconds),
      size: `${ride.wide} × ${ride.high}`,
      longest: Math.round(ride.longest * 1000),
    },
  sound(name) {
    sound.wake();
    sound.event(name);
  },
  volume: () => sound.set({ sound: save.sound, music: save.music }),
  celebrate: () => party($('party')),
  wear(look) {
    view.wear(look);
    dirty = true;
  },
  setOut(place) {
    save.from = place;
    keep();
    return home();
  },
  async graphics(id, chosen = true) {
    if (chosen) {
      save.graphics = id;
      keep();
    }
    if (smooth === (id === 'smooth') || mode === 'load') return menus.at && menus[menus.at]();
    smooth = !smooth;
    ride.seconds = 0; // it was measured with the other graphics
    const back = menus.at;
    menus.shut();
    await build();
    if (back) menus[back]();
  },
};
const menus = new Menus(game);
const controls = listen(() => canvas, {
  riding: () => mode === 'race',
  move: name => (EXTRAS[name] ? extra(name) : rider.press(name)),
  tap: () => game.ride(),
  stop() {
    if (check || mode === 'race' || mode === 'count') pause();
    else if (mode === 'paused') resume();
    else if (menus.at) $('board').querySelector('[data-do=shut]')?.click();
  },
  enter() {
    const main = (menus.at ? $('board') : $('title')).querySelector('.main');
    if (main && main.offsetParent) main.click();
  },
  walk: by => menus.walk(by),
});
$('pause').addEventListener('pointerdown', e => {
  e.stopPropagation();
  pause(); // at once: browsers can lose the click of a tap that follows a swipe
});
$('pause').addEventListener('click', pause);

addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    store();
  }
  sound.hush(document.hidden || mode === 'paused');
});
addEventListener('pagehide', store);
// browsers allow no sound before the first touch, and some phones only when the finger is lifted again
for (const touch of ['touchend', 'click', 'keydown']) addEventListener(touch, () => sound.wake());

// a dark curtain hides the jump to another part of the road
async function curtain(change) {
  const c = $('curtain');
  c.classList.add('on');
  await rest(130);
  change();
  await rest(30);
  c.classList.remove('on');
}

// ------------------------------------------------------------------ building the picture
const fit = () => {
  if (view) view.size(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
  makeRoom();
  dirty = true;
};
addEventListener('resize', fit);

const TIPS = [
  'Shrimp make the flamingo pinker. The pinker it is, the more every point counts.',
  'Turn into the side of a truck and you only stumble. Stumble twice, and the dogs have you.',
  'Press down while you are in the air to land at once.',
  'You can ride on the roofs of trucks and buses. Look for the ramps.',
  'A flying carpet takes one crash for you.',
  'Jump a little too early, and you still jump as soon as you land.',
];
// shows the loading picture while a place is built
async function load(place) {
  go('load');
  $('tip').textContent = save.learnt ? TIPS[(Math.random() * TIPS.length) | 0] : 'Pumping up the tyres…';
  const bar = part => ($('track').firstElementChild.style.transform = `scaleX(${part})`);
  bar(0);
  $('load').classList.remove('gone');
  await rest(60); // show it before the heavy work begins
  await view.open(place, bar);
  covered = 3;
}
/*
  Builds the 3D picture, light (phones) or full (laptops). A canvas keeps the way of drawing that it was born with,
  so changing the graphics, or getting them back after the phone took them away, needs a fresh canvas.
*/
async function build() {
  const old = view,
    riding = mode === 'paused'; // then the ride waits, and goes on when the picture is back
  view = null;
  if (old) {
    old.close();
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas = fresh;
  }
  let made;
  try {
    made = view = new View(canvas, smooth, save.pace[smooth ? 'smooth' : 'full']);
  } catch (e) {
    go('load');
    $('load').classList.remove('gone');
    $('tip').textContent =
      'This game is drawn in 3D and needs WebGL 2, which is switched off or missing here. Turning on "graphics acceleration" in the settings of the browser usually helps.';
    throw e;
  }
  // Phones take the graphics away from pages that nobody looks at. Wait until somebody looks again
  canvas.addEventListener('webglcontextlost', async () => {
    if (view !== made) return;
    check?.sleep();
    check = null;
    pause();
    if (mode !== 'paused') bank();
    while (document.hidden) await rest(300);
    if (view === made) build();
  });
  fit();
  view.wear(save.wear);
  await load(riding ? rider.place : save.from);
  if (view !== made) return;
  offline.save(smooth ? 'smooth' : 'full'); // only now: the first picture is more urgent
  if (!riding) return home();
  view.reset(rider, rider.place, rider.x - 400);
  view.best = save.best.far;
  remember();
  go('paused');
}

// ------------------------------------------------------------------ here we go
document.body.insertAdjacentHTML('afterbegin', sprite());
for (const [name, ground] of [
  ['--petals-teal', '#0e7c84'],
  ['--petals-wine', '#8f1424'],
])
  document.documentElement.style.setProperty(name, petals(ground));
document.documentElement.style.setProperty('--petals-up', petals('#8f1424', true));
$('load').querySelector('.name-box').innerHTML = title('load');
game.volume();
sound.plan(Run.PLACES[save.from].id);
newDay();
if (allDone()) nextSet(); // the page was closed before the end of that ride
// for the console of the browser: try  game.now().rider  or  game.save
window.game = { ...game, save, menus, hud, now: () => ({ mode, rider, view, ride }) };

// signs along the road are painted with these letters, so wait for them, but not for ever
const letters = ['700 60px Hind', '600 60px Khand', '400 60px Shrikhand'].map(f =>
  document.fonts.load(f).catch(() => {}),
);
await Promise.race([Promise.all(letters), rest(3000)]);
requestAnimationFrame(t => frame((last = t)));
await build();
