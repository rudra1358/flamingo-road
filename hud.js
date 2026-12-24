/*
  hud.js: what one sees while riding: points, shrimp, metres, the tools that are on, and all kinds of short messages.

    step()   once per picture: shows the numbers of the ride
    event()  something has happened (the names are in run.js)

  Messages must never hide the road ahead. So everything that is said in words comes on one small board above the
  horizon, one message after the other:

    say()    a tool, a warning, a record      note()     a mission is done, or a lunch box or a feather found
    card()   the name of a new place          letters()  the word of the day

  A single word of praise, pop(), appears below the points. Only the lesson of the first ride, teach(), and the 3-2-1
  after a pause, count(), have a place of their own.

  Changing words on the page costs a phone as much time as many trucks. So a number is written only when it is a
  different one, and not more than twelve times a second.
*/
import { icon } from './icons.js';
import { count } from './goods.js';
import { save } from './save.js';
import { wordNow } from './missions.js';

const $ = id => document.getElementById(id);
const PRAISE = ['Vaah! વાહ!', 'Jordaar! જોરદાર!', 'Saras! સરસ!', 'Mast! મસ્ત!'];
// said when a tool is picked up for the first time ever
const MEET = {
  magnet: ['Magnet!', 'Shrimp fly to you'],
  double: ['Double points!', 'Everything counts twice'],
  springs: ['Springs!', 'Jump over almost everything'],
  rocket: ['Rocket!', 'Fly left and right to catch the shrimp'],
  bungee: ['Bungee!', 'Hold on, and steer left and right'],
};
const SHORT = {
  magnet: 'Magnet',
  double: 'Double!',
  springs: 'Springs!',
  rocket: 'Rocket!',
  bungee: 'Bungee!',
};

// the moves of the first ride: words, picture for fingers, keys
const LESSON = {
  turn: {
    touch: 'Swipe to the side',
    keys: 'Change lane',
    move: 'sway',
    arrow: 'right',
    key: ['left', 'right'],
  },
  up: { touch: 'Swipe up to jump', keys: 'Jump', move: 'go-up', arrow: 'up', key: ['up'] },
  down: { touch: 'Swipe down to slide', keys: 'Slide', move: 'go-down', arrow: 'down', key: ['down'] },
  ramp: { touch: 'Ride up the ramp!', keys: 'Ride up the ramp!', arrow: 'up', key: [] },
};

// Starts an animation again from its beginning. Asking for the width in between makes the browser notice the change
function play(element, name = 'on') {
  element.classList.remove(name);
  void element.offsetWidth;
  element.classList.add(name);
}

export class Hud {
  constructor() {
    this.touch = matchMedia('(pointer: coarse)').matches;
    this.shown = {};
    this.bars = {};
    this.timers = {};
    this.waiting = []; // the messages for the board. The first one is on it now
    $('times').querySelector('.flower').innerHTML = icon('mult');
    $('eaten').querySelector('.pic').innerHTML = icon('shrimp');
    $('pause').innerHTML = icon('pause');
  }
  // a new ride begins
  start() {
    this.shown = {};
    this.wait = 0;
    this.taught = null;
    this.streak = 0;
    this.waiting = [];
    for (const id of ['note', 'pop', 'lesson', 'count']) this.away(id);
    for (const id in this.bars) this.bars[id].remove();
    this.bars = {};
    $('extras').textContent = '';
    $('extras').hidden = true;
  }
  // write something, but only if it is not there already
  put(element, text) {
    if (this.shown[element.id || element.parentNode.id] === text) return false;
    this.shown[element.id || element.parentNode.id] = text;
    element.textContent = text;
    return true;
  }
  after(seconds, name, what) {
    clearTimeout(this.timers[name]);
    this.timers[name] = setTimeout(what, seconds * 1000);
  }
  away(id) {
    clearTimeout(this.timers[id]);
    $(id).classList.remove('on');
  }

  step(rider, dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.08;
    this.put($('score'), count(rider.score));
    this.put($('far'), count(rider.far) + ' m');
    this.put($('eaten').firstElementChild, count(rider.eaten));
    if (this.put($('times').lastElementChild, '×' + rider.times)) play($('times'), 'pop');
    const pink = Math.round(((rider.pink - 0.35) / 0.65) * 30) / 30;
    if (this.shown.pink !== pink)
      $('pink').firstElementChild.style.transform = `scaleX(${(this.shown.pink = pink)})`;
    if (this.shown.carpets !== rider.carpets) {
      this.shown.carpets = rider.carpets;
      $('carpets').innerHTML = rider.carpets ? icon('carpet') + rider.carpets : '';
    }
    for (const id in rider.has) this.bar(id, rider.has[id], rider.most[id]);
    this.teach(rider);
    if (rider.t > 5) $('extras').hidden = true; // seconds of the ride: a pause uses up none of them
  }
  // a tool with the time it still lasts
  bar(id, left, most) {
    let li = this.bars[id];
    if (left > 0 && !li) {
      li = this.bars[id] = document.createElement('li');
      li.innerHTML = `<svg class="ring" viewBox="0 0 50 50"><circle class="back" cx="25" cy="25" r="20"/>
        <circle class="rest" cx="25" cy="25" r="20" pathLength="100"/></svg>${icon(id)}`;
      $('bars').append(li);
    } else if (!(left > 0) && li) {
      li.remove();
      delete this.bars[id];
      return;
    }
    if (!li) return;
    li.querySelector('.rest').style.strokeDashoffset = Math.round(100 - (100 * left) / most);
    li.classList.toggle('last', left < 2);
  }

  // ---------------------------------------------------------------- messages
  // hurry: what is only true at this moment does not wait behind the others, and it is not said again if another
  // message hurries past it
  tell(html, seconds, hurry = false) {
    if (hurry && this.waiting[0]?.[2]) this.waiting.shift();
    this.waiting[hurry ? 'unshift' : 'push']([html, seconds, hurry]);
    if (hurry || this.waiting.length === 1) this.next();
  }
  next() {
    const [html, seconds] = this.waiting[0];
    $('note').innerHTML = html;
    play($('note'));
    this.after(seconds, 'note', () => {
      this.away('note');
      this.waiting.shift();
      if (this.waiting.length) this.after(0.25, 'note', () => this.next());
    });
  }
  // The game is paused, and the board waits with it. What was on it is said again when the ride goes on
  hold() {
    for (const id of ['note', 'count']) this.away(id);
  }
  goOn() {
    this.away('count');
    if (this.waiting.length) this.next();
  }
  say(text, small = '', { seconds = 2, picture = '', hurry = false } = {}) {
    this.tell(
      `${picture && icon(picture)}<p><b>${text}</b>${small && `<small>${small}</small>`}</p>`,
      seconds,
      hurry,
    );
  }
  note(text, picture = 'tick') {
    this.tell(`${icon(picture)}<p>${text}</p>`, 2.4);
  }
  // a new place, and how fast we are by now
  card(name, speed) {
    this.tell(`<p><small>Faster! ${Math.round(speed * 3.6)} km/h</small><b>${name}</b></p>`, 1.8);
  }
  pop(text) {
    $('pop').textContent = text;
    play($('pop'));
    this.after(0.9, 'pop', () => this.away('pop'));
  }
  count(n) {
    $('count').textContent = n;
    play($('count'));
  }
  // the daily word, with the letters found so far
  letters() {
    const have = save.word.found,
      letters = [...wordNow()].map((c, i) => {
        const kind = i < have ? (i === have - 1 ? 'found fresh' : 'found') : '';
        return `<span class="letter ${kind}">${c}</span>`;
      });
    this.tell(letters.join(''), 2);
  }
  event(name, rider) {
    const [what, id] = name.split(':');
    if (name === 'crash' || name === 'caught') this.taught = null; // no praise for this step
    if (what === 'tool' && !save.met.includes(id)) {
      save.met += id + ' ';
      this.say(...MEET[id], { seconds: 2.4, picture: id });
    } else if (what === 'tool') this.pop(SHORT[id]);
    else if (name === 'close')
      this.pop(this.streak++ % 3 ? 'Close call!' : PRAISE[(Math.random() * PRAISE.length) | 0]);
    else if (name === 'saved')
      this.say('Phew!', 'The carpet took it for you', { picture: 'carpet', hurry: true });
    else if (name === 'box') this.note('A lunch box! Open it after the ride', 'box');
    else if (name === 'feather') this.note('A golden feather!', 'feather');
    else if (name === 'bump' && rider.hunt > 0 && !this.warned) {
      this.warned = true;
      this.say('Careful!', 'Stumble again, and the dogs have you', { seconds: 3, hurry: true });
    }
  }

  // ---------------------------------------------------------------- the first ride: one move at a time
  // Rows of the road that carry a word of the lesson (see teach in world.js) show it from two seconds before
  teach(rider) {
    const row = rider.world.rows.find(q => q.say && q.end > rider.x);
    if (this.taught && this.taught !== row) {
      this.away('lesson');
      if (!rider.over) this.pop(PRAISE[this.streak++ % PRAISE.length]);
      this.taught = null;
    }
    if (!row || this.taught || row.x - rider.x > rider.v * 2.1) return;
    this.taught = row;
    const { touch, keys, move, arrow, key } = LESSON[row.say],
      e = $('lesson');
    e.style.setProperty('--way', move);
    if (this.touch)
      e.innerHTML = `<div class="move">${icon(arrow, 'arrow')}${move ? icon('hand', 'hand') : ''}</div><p>${touch}</p>`;
    else {
      const caps = key.map(k => `<span class="key">${icon(k)}</span>`).join('');
      e.innerHTML = `<div class="move ${key.length > 1 ? 'two' : ''}">${caps}</div><p>${keys}</p>`;
    }
    e.classList.add('on');
  }

  // ---------------------------------------------------------------- the first five seconds: a head start, more points
  // offers: [{ id, name, use() }]
  extras(offers) {
    const box = $('extras');
    box.textContent = '';
    box.hidden = !offers.length;
    for (const { id, name, use } of offers) {
      const b = document.createElement('button');
      b.innerHTML = `${icon(id)}<span>${name}</span><i></i>`;
      b.addEventListener('pointerdown', e => {
        e.stopPropagation();
        b.remove();
        use();
      });
      b.tabIndex = -1; // the keys belong to the bicycle now. H and B do the same (play.js)
      b.dataset.use = id;
      box.append(b);
    }
  }
}
