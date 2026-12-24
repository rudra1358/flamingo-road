/*
  menus.js: everything in front of the picture that has buttons: the title, and the boards for shop, missions, daily
  word, places, settings, pause, "one more chance?" and the results.

  Every board is a method that writes its HTML. Buttons say what they do in the page itself: data-do="upgrade"
  data-with="magnet" calls the method "upgrade" of ACTIONS below with 'magnet'. So there is only one listener for all.

  What concerns the ride (start, go on, one more chance ...) is done by play.js; this file only asks for it: this.game.
*/
import { icon } from './icons.js';
import { badge, pair, title } from './paint.js';
import { keep, progressCode, readCode, replace, save, today, wipe } from './save.js';
import { offline } from './offline.js';
import { STEPS, SUPPLIES, TOOLS, buy, count, lasts, openBox, say } from './goods.js';
import { MOST, multiplier, newDay, skipPrice, tasks, wordNow, wordReward } from './missions.js';
import { COATS } from './bird.js';
import { PAINTS } from './bike.js';
import { PLACES } from './places/index.js';

const $ = id => document.getElementById(id);
const FINGERS = matchMedia('(pointer: coarse)').matches,
  DEVICE = FINGERS ? 'phone' : 'computer';

// ------------------------------------------------------------------ pieces of HTML that are needed again and again
const coin = (what, many) => `<span class="coin">${icon(what)}${count(many)}</span>`;
const purse = () =>
  `<div class="purse">${coin('shrimp', save.shrimp)}${coin('feather', save.feathers)}</div>`;
const button = (does, label, look = '', withWhat = '') =>
  `<button class="btn ${look}" data-do="${does}" data-with="${withWhat}">${label}</button>`;
const price = shrimp => icon('shrimp') + count(shrimp);
const row = (picture, name, text, end = '', more = '') =>
  `<li class="row"><span class="pic">${picture}</span><div><b>${name}</b><small>${text}</small>${more}</div>${end}</li>`;
const ring = (extra = '') => `<svg class="ring" viewBox="0 0 50 50"><circle cx="25" cy="25" r="22"/>
  <circle class="rest" cx="25" cy="25" r="22" pathLength="100" ${extra}/></svg>`;
const multSign = n => `<span>${icon('mult')}×${n}</span>`;
const fact = (value, text, picture = '') =>
  `<div><span>${picture}${value}</span><small>${text}</small></div>`;

const missionRows = (rider, skip) =>
  tasks(rider)
    .map(({ text, have, many, done }, i) => {
      const end = done ? icon('tick') : skip ? button('skip', icon('skip'), 'text', i) : '',
        bar = `<div class="meter"><i style="transform:scaleX(${have / many})"></i></div>`,
        far = done ? 'Done!' : many > 1 ? `${count(have)} of ${count(many)}` : 'Not yet';
      return `<li class="row ${done ? 'done' : ''}"><div><b>${text}</b><small>${far}</small>${done ? '' : bar}</div>${end}</li>`;
    })
    .join('');

// how a ride ended (the names are in run.js), with a smile
const ENDS = {
  dogs: 'Caught! They only wanted to play',
  oncoming: 'That one was coming your way',
  truck: 'Trucks are harder than flamingos',
  bus: 'You caught the bus. Sort of',
  rickshaw: 'Rickshaws never look back',
  cart: 'The cart was there first',
  jeep: 'Jeep: 1, flamingo: 0',
  taxi: 'You called a taxi?',
  ramp: 'Ramps work better from the front',
  barrier: 'Barriers are made for jumping',
  cones: 'Cones are not hats',
  heap: 'Beak first into the heap',
  crates: 'Mangoes everywhere!',
  log: 'The log did not move',
  rocks: 'Rocks do not move',
  cloth: 'Low cloth. Slide under it!',
  sign: 'Mind your head!',
  bamboo: 'Bamboo is stronger than it looks',
  net: 'Caught in a net',
  flags: 'All tangled up in flags',
};

// what the numbers of a check mean (they are from check.js)
const isSmooth = ({ rate, screen }) => rate > 0.88 * Math.min(screen, 60);
function verdict(o, smooth) {
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(o.chip))
    return 'This browser draws without the graphics chip. Switch on "graphics acceleration" in its settings, and check once more.';
  if (o.screen < 40)
    return `The screen shows only ${o.screen} pictures a second now. Perhaps the ${DEVICE} or the browser is saving power. Switch that off, and check once more.`;
  if (isSmooth(o))
    return o.late > 4 ? 'Smooth. Only now and then a picture comes late.' : 'Perfectly smooth.';
  if (!smooth) return 'The full graphics are too much here. The smooth ones are far easier to draw.';
  if (o.calm && o.rate > 22 && o.late < 13)
    return `60 pictures a second are too much for this ${DEVICE}. So the game shows only ${o.rate}, always at the same distance. That still looks calm.`;
  return `${o.rate > 40 ? 'Not quite smooth.' : 'That is slow.'} Close other apps, switch off the power saver, let the ${DEVICE} cool down, and check once more.`;
}

export class Menus {
  constructor(game) {
    this.game = game;
    this.at = ''; // the board that is open
    this.tab = 'tools';
    for (const id of ['title', 'board'])
      $(id).addEventListener('click', e => {
        const b = e.target.closest('[data-do]');
        if (!b || b.disabled) return;
        game.sound('tap');
        ACTIONS[b.dataset.do].call(this, b.dataset.with, b);
      });
    offline.changed = () => this.at === 'settings' && this.settings();
    $('board').addEventListener('input', e => {
      if (e.target.type !== 'range') return;
      save[e.target.name] = +e.target.value;
      game.volume();
      keep();
    });
  }

  // ---------------------------------------------------------------- the title
  title(show = true) {
    $('title').hidden = !show;
    if (!show) return;
    newDay();
    const tile = (id, name, news) =>
      `<button class="tile ${news ? 'news' : ''}" data-do="open" data-with="${id}">${icon(id)}${name}</button>`;
    const canUpgrade = TOOLS.some(t => save.level[t.id] < 5 && save.shrimp >= STEPS[save.level[t.id]]),
      gift = save.gift !== today();
    const best = save.best.score ? `<span>Best ${count(save.best.score)}</span>` : '';
    $('title').innerHTML = `${purse()}
      <button class="round" data-do="open" data-with="settings" aria-label="Settings">${icon('settings')}</button>
      ${title('title')}
      <p class="best">${best}${multSign(multiplier())}</p>
      <button class="btn gold main" data-do="ride">Ride</button>
      <nav>${tile('shop', 'Shop', gift || canUpgrade)}${tile('missions', 'Missions')}
        ${tile('word', 'Word', save.word.last !== today())}${tile('places', 'Places')}</nav>`;
  }

  // ---------------------------------------------------------------- boards
  // look: 'small' for a few lines, 'low' or 'down' if the flamingo has to stay in sight
  // money: what is shown beside the name, for example ['shrimp', 120]
  show(id, { name, body, foot = '', look = '', close = true, money }) {
    const board = $('board'),
      again = this.at === id, // only its contents have changed: do not jump to the top, do not pop up again
      down = again && board.querySelector('.list').scrollTop,
      focus =
        again && board.contains(document.activeElement) && this.buttons().indexOf(document.activeElement);
    this.at = id;
    board.className = look;
    board.style.animation = again ? 'none' : '';
    board.innerHTML = `<header><h2 id="board-name">${name}</h2>${money ? coin(...money) : ''}
      ${close ? `<button class="round" data-do="shut" aria-label="Close">${icon('close')}</button>` : ''}</header>
      <div class="list">${body}</div>${foot ? `<footer class="${/main/.test(foot) ? '' : 'even'}">${foot}</footer>` : ''}`;
    board.hidden = false;
    $('shade').hidden = /low|down/.test(look); // these leave the flamingo in sight
    $('title').style.visibility = look === 'low' ? 'hidden' : '';
    if (again) {
      board.querySelector('.list').scrollTop = down;
      if (focus > -1) (this.buttons()[focus] || board).focus();
    } else if (this.game.usesKeys()) (board.querySelector('.main') || this.buttons()[0]).focus();
    this.game.changed();
  }
  shut() {
    this.at = '';
    $('board').hidden = true;
    $('shade').hidden = true;
    $('title').style.visibility = '';
    this.game.changed();
  }
  // the arrow keys walk from button to button
  buttons() {
    const where = $('board').hidden ? $('title') : $('board');
    return [...where.querySelectorAll('button:not([disabled]), input, textarea')];
  }
  walk(step) {
    const all = this.buttons(),
      i = all.indexOf(document.activeElement),
      main = i < 0 && all.find(b => b.matches('.main')); // begin at the big button
    if (all.length) (main || all[(i + step + all.length) % all.length]).focus();
  }

  shop() {
    const tab = (id, name) =>
      `<button role="tab" aria-selected="${this.tab === id}" data-do="tab" data-with="${id}">${name}</button>`;
    const tabs = `<div class="tabs" role="tablist">${tab('tools', 'Tools')}${tab('supplies', 'Supplies')}${tab('looks', 'Looks')}</div>`;
    const inside = {
      tools: () => this.shopTools(),
      supplies: () => this.shopSupplies(),
      looks: () => this.shopLooks(),
    };
    const looks = this.tab === 'looks';
    this.show(looks ? 'looks' : 'shop', {
      name: 'Shop',
      body: tabs + inside[this.tab](),
      look: looks ? 'low' : '',
      money: ['shrimp', save.shrimp],
    });
  }
  shopTools() {
    return `<ul class="list-of">${TOOLS.map(({ id, name, does }) => {
      const level = save.level[id],
        now = lasts(id, level).toFixed(1).replace('.0', ''),
        full = level >= 5,
        pips = STEPS.map((_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('');
      const end = full
        ? icon('tick')
        : button('upgrade', price(STEPS[level]), save.shrimp < STEPS[level] ? 'poor' : 'gold', id);
      const longer = full
        ? ''
        : `, next: ${lasts(id, level + 1)
            .toFixed(1)
            .replace('.0', '')} s`;
      return row(
        icon(id),
        name,
        `${does}<br>Lasts ${now} s${longer}`,
        end,
        `<span class="pips">${pips}</span>`,
      );
    }).join('')}</ul>`;
  }
  shopSupplies() {
    const { have } = save,
      rows = [];
    if (save.gift !== today())
      rows.push(row(icon('box'), 'Free lunch box', 'One every day', button('gift', 'Open', 'red text')));
    for (const kind of ['superbox', 'box'])
      if (have[kind]) {
        const name = kind === 'box' ? 'Your lunch boxes' : 'Your golden lunch boxes';
        rows.push(
          row(icon(kind), name, `You have ${have[kind]}`, button('unpack', 'Open', 'red text', kind)),
        );
      }
    for (const { id, name, does, price: cost } of SUPPLIES) {
      const own = id === 'box' ? '' : `<br>You have ${have[id]}`;
      rows.push(
        row(
          icon(id),
          name,
          does + own,
          button('supply', price(cost), save.shrimp < cost ? 'poor' : 'gold', id),
        ),
      );
    }
    return `<ul class="list-of">${rows.join('')}</ul>`;
  }
  // coats for the flamingo and paints for the bicycle. A touch on the row tries it on
  shopLooks() {
    const list = (all, own, part, picture) =>
      all
        .map(({ id, name, price: cost, colour }) => {
          const has = own.includes(id),
            wears = save.wear[part] === id;
          const end = wears
            ? icon('tick')
            : has
              ? button('wear', 'Wear', 'text', `${part} ${id}`)
              : button('dress', price(cost), save.shrimp < cost ? 'poor' : 'gold', `${part} ${id} ${cost}`);
          return `<li class="row" data-do="tryOn" data-with="${part} ${id}"><span class="pic" style="background:${colour || ''}">
            ${icon(picture)}</span><div><b>${name}</b></div>${end}</li>`;
        })
        .join('');
    return `<h3>Flamingo</h3><ul class="list-of">${list(COATS, save.coats, 'bird', 'bird')}</ul>
      <h3>Bicycle</h3><ul class="list-of">${list(PAINTS, save.paints, 'bike', 'bike')}</ul>`;
  }

  missions(rider) {
    const n = multiplier(),
      next = n < MOST ? multSign(n + 1) : `<span>${icon('superbox')}</span>`;
    this.show('missions', {
      name: 'Missions',
      money: ['shrimp', save.shrimp],
      body: `<div class="mult">${multSign(n)}${icon('right', 'arrow')}${next}</div>
        <p class="center">Do all three, and every point counts ${n < MOST ? 'more for ever' : 'as before, but you win a golden lunch box'}.</p>
        <ul class="list-of">${missionRows(rider, true)}</ul>
        <p class="quiet center">${icon('skip')} skips a mission for ${count(skipPrice())} shrimp</p>`,
    });
  }

  word() {
    newDay();
    const word = wordNow(),
      { found, row: days } = save.word,
      done = found >= word.length,
      today_ = days - (done ? 1 : 0); // how many days in a row were complete before today
    const letters = [...word]
      .map((c, i) => `<span class="letter ${i < found ? 'found' : ''}">${c}</span>`)
      .join('');
    const prizes = [0, 1, 2, 3, 4]
      .map(i => {
        const { shrimp, superbox } = wordReward(i),
          look = i < today_ || (i === today_ && done) ? 'done' : i === Math.min(4, today_) ? 'now' : '';
        return `<li class="${look}"><small>Day ${i + 1}${i === 4 ? '+' : ''}</small>${icon(superbox ? 'superbox' : 'shrimp')}${count(shrimp)}</li>`;
      })
      .join('');
    this.show('word', {
      name: 'Word of the day',
      look: 'small',
      body: `<div class="center list-of">${pair()}</div><p class="word">${letters}</p>
        <p class="center">${done ? 'Well done! A new word is waiting tomorrow.' : 'The letters lie on the road. Pick them up one by one.'}</p>
        <ul class="days">${prizes}</ul><p class="quiet center">Find the word on days in a row, and the prize grows.</p>`,
    });
  }

  places() {
    const list = PLACES.map(({ name }, i) => {
      const open = save.reached[i],
        id = Run.PLACES[i].id;
      return `<button class="${open ? '' : 'shut'}" data-do="setOut" data-with="${i}" aria-pressed="${save.from === i}" ${open ? '' : 'disabled'}>
        ${badge(id)}${open ? '' : icon('lock')}<span>${name}</span>
        <small>${open ? (save.from === i ? 'Rides begin here' : 'Begin here') : 'Ride there first'}</small></button>`;
    }).join('');
    this.show('places', { name: 'Places', body: `<div class="places">${list}</div>` });
  }

  settings() {
    const slider = (name, text) =>
      `<li class="row"><span class="pic">${icon(name)}</span><div><b>${text}</b>
        <input type="range" name="${name}" min="0" max="1" step="0.05" value="${save[name]}" aria-label="${text}"></div></li>`;
    const smooth = this.game.isSmooth(),
      ride = this.game.lastRide(),
      measured = ride
        ? `<small>While riding: ${ride.rate} pictures a second (${ride.size} points), longest wait ${ride.longest} ms</small>`
        : '',
      choice = (id, text) =>
        `<button aria-selected="${smooth === (id === 'smooth')}" data-do="graphics" data-with="${id}"
          ${offline.outOfReach(id) ? 'disabled' : ''}>${text}</button>`;
    const moves = FINGERS
      ? [
          ['left', 'Swipe left or right: change lane'],
          ['up', 'Swipe up: jump'],
          ['down', 'Swipe down: slide'],
          ['hand', 'Tap twice: flying carpet'],
        ]
      : [
          ['left', '← → or A D: change lane'],
          ['up', '↑, W or space: jump'],
          ['down', '↓ or S: slide'],
          ['carpet', 'C: flying carpet'],
          ['pause', 'P: pause'],
        ];
    const check = row(
      icon('gauge'),
      `Check my ${DEVICE}`,
      'A robot rides for about 20 seconds. Then you see how smooth it is',
      button('check', 'Check', 'text'),
    );
    const full = document.fullscreenEnabled
      ? row(
          icon('whole'),
          'Whole screen',
          'More room for the road',
          button('fullscreen', document.fullscreenElement ? 'Off' : 'On', 'text'),
        )
      : '';
    this.show('settings', {
      name: 'Settings',
      body: `<ul class="list-of">${slider('sound', 'Sound')}${slider('music', 'Music')}
        <li class="row"><span class="pic">${icon('picture')}</span><div><b>Graphics</b><small>${smooth ? 'Light, for phones' : 'Everything, for fast computers'}</small>
          <div class="tabs">${choice('smooth', 'Smooth')}${choice('full', 'Full')}</div>${measured}</div></li>${check}${full}${this.withoutInternet()}</ul>
        <h3>How to play</h3><ul class="moves">${moves.map(([i, text]) => `<li>${icon(i)}${text}</li>`).join('')}</ul>
        <h3>Your progress</h3><ul class="list-of">
          ${row(icon('copy'), 'Copy my progress', 'As a code, to keep or for another device', button('copyProgress', 'Copy', 'text'))}
          ${row(icon('paste'), 'Paste my progress', 'Go on where you were on another device', button('open', 'Paste', 'text', 'paste'))}
          ${row(icon('bin'), 'Forget everything', 'Shrimp, upgrades, best rides', button('forget', 'Forget', 'text'))}</ul>
        <p class="quiet center">Photographs: public domain (CC0)</p>`,
    });
  }
  // how far it is with playing without internet, see offline.js
  withoutInternet() {
    const { state, part, prompt } = offline,
      installed = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches,
      where = /iPhone|iPad/.test(navigator.userAgent) ? 'Share' : 'the menu of your browser';
    const text = {
      saving: `Saving the game on this ${DEVICE}: ${Math.floor(part * 100)} %. Please leave it open`,
      failed: 'Not everything is saved yet. Open the game once more with internet',
      ready: installed
        ? 'Everything is saved. You can play anywhere'
        : `Everything is saved. ${prompt ? 'Now put it on your home screen' : `For an icon: ${where}, then "Add to Home Screen"`}`,
    }[state];
    if (!text) return '';
    const end = state === 'ready' ? (prompt ? button('install', 'Install', 'gold text') : icon('tick')) : '';
    return row(icon('cloud'), 'Without internet', text, end);
  }

  // the code of the progress. copied: whether the browser has already put it into the clipboard
  code(copied) {
    this.show('code', {
      name: copied ? 'Copied!' : 'Your code',
      look: 'small',
      body: `<p>${copied ? 'Send it to yourself, or keep it in your notes.' : 'Touch the code for a while, choose "Select all" and then "Copy".'}
          On the other device: Settings, "Paste my progress".</p>
        <textarea readonly rows="4" aria-label="Your code">${progressCode()}</textarea>`,
      foot: button('open', 'OK', 'gold main', 'settings'),
    });
  }
  paste(problem = '') {
    const written = this.at === 'paste' ? $('board').querySelector('textarea').value : '';
    this.show('paste', {
      name: 'Paste',
      look: 'small',
      body: `<p role="status">${problem || 'Put your code in here. It begins with FLAMINGO.'}</p>
        <textarea rows="4" aria-label="Code" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>`,
      foot: `${button('open', 'Back', '', 'settings')}${button('readCode', 'Go on', 'gold main')}`,
    });
    $('board').querySelector('textarea').value = written;
  }
  // both side by side, because the old one is gone afterwards
  compare(other) {
    const side = (name, { best, shrimp }) =>
      `<h3>${name}</h3><div class="facts">${fact(count(best.score), 'best score')}${fact(count(best.far) + ' m', 'farthest')}${fact(count(shrimp), 'in the bag', icon('shrimp'))}</div>`;
    this.other = other;
    this.show('compare', {
      name: 'Take this one?',
      look: 'small',
      body: `${side('From the code', other)}${side('Here now. This will be gone', save)}`,
      foot: `${button('open', 'No', '', 'settings')}${button('takeOver', 'Take it', 'gold main')}`,
    });
  }

  // while the robot rides, see check.js
  checking() {
    this.show('checking', {
      name: 'Checking …',
      look: 'small down',
      close: false,
      body: `<p>A robot rides for about 20 seconds. Please do not touch anything.</p>
        <div class="meter"><i style="transform:scaleX(0)"></i></div>`,
      foot: button('stopCheck', 'Stop'),
    });
    this.shown = 0;
  }
  // part: how much of the check is over, from 0 to 1. The bar moves in steps: changing the page takes time as well
  part(part) {
    const step = Math.floor(part * 40) / 40;
    if (step === this.shown) return;
    this.shown = step;
    $('board').querySelector('.meter i').style.transform = `scaleX(${step})`;
  }
  // o: what came out, see result() in check.js
  checked(o) {
    const smooth = this.game.isSmooth(),
      foot =
        button('check', 'Again') +
        (smooth || isSmooth(o)
          ? button('shut', 'OK', 'gold main')
          : button('easier', 'Go smooth', 'gold main'));
    this.show('checked', {
      name: `Your ${DEVICE}`,
      body: `<div class="rating">
          <div class="total"><span class="big">${o.rate}</span>
            <span class="quiet">pictures a second. <span>60 are perfect</span></span></div>
          <p>${verdict(o, smooth)}</p>
          <div class="facts">${fact(o.late + ' %', 'came late')}${fact(o.longest + ' ms', 'longest wait')}${fact(o.sharp + ' %', 'sharpness')}</div>
        </div>
        <p class="quiet center">${o.size} points, step ${o.step} of ${o.steps}. The code needs ${o.work} ms a picture. Screen: ${o.screen} Hz. ${o.chip.replace(/[<&]/g, '')}</p>`,
      foot,
    });
  }
  forget() {
    this.show('forget', {
      name: 'Really?',
      look: 'small',
      body: `<p>All shrimp, upgrades, missions and best rides will be gone. You cannot get them back.</p>`,
      foot: `${button('wipe', 'Forget everything', 'red')}${button('open', 'No, keep it', 'gold', 'settings')}`,
    });
  }

  paused(rider) {
    this.show('paused', {
      name: 'Paused',
      look: 'small',
      close: false,
      body: `<ul class="list-of">${missionRows(rider)}</ul>
        <div class="tabs">${this.toggle('sound', 'Sound')}${this.toggle('music', 'Music')}</div>`,
      foot: `${button('home', icon('home'), '', '')}${button('resume', 'Go on', 'gold main')}${button('again', icon('again'), '', '')}`,
    });
  }
  toggle(name, text) {
    const on = save[name] > 0;
    return `<button data-do="mute" data-with="${name}" aria-pressed="${on}">${text} ${on ? 'on' : 'off'}</button>`;
  }

  // one golden feather buys another chance, then two, then four ... Three seconds to decide
  chance(cost) {
    this.show('chance', {
      name: 'One more chance?',
      look: 'small down',
      close: false,
      money: ['feather', save.feathers],
      body: `<div class="ring-box">${ring()}${icon('feather')}</div>`,
      foot: `${button('results', 'No', '')}${button('revive', `Go on ${icon('feather')} ${cost}`, 'gold main')}`,
    });
  }

  // o: { score, far, eaten, record, end, setDone, before } from play.js
  results(o) {
    this.last = o;
    const { have } = save,
      boxes = have.box + have.superbox;
    const news = o.setDone
      ? `<div class="mult">${multSign(o.before)}${icon('right', 'arrow')}${o.before < MOST ? multSign(o.before + 1) : icon('superbox')}</div>
         <p class="center">${o.before < MOST ? 'All three missions done! Every point counts more from now on.' : 'All three missions done! You won a golden lunch box.'}</p>`
      : '';
    const open = boxes
      ? `<ul class="list-of">${row(icon(have.superbox ? 'superbox' : 'box'), boxes > 1 ? `${boxes} lunch boxes` : 'A lunch box', 'What is in it?', button('unpack', 'Open', 'red text', have.superbox ? 'superbox' : 'box'))}</ul>`
      : '';
    this.show('results', {
      name: o.record ? 'New record!' : 'Good ride!',
      close: false,
      body: `<p class="center">${ENDS[o.end] || ''}</p>
        <div class="total"><span class="big" id="total">${count(o.counted ? o.score : 0)}</span>
          <span class="quiet">${o.record ? 'Your best score ever' : `Best ${count(save.best.score)}`}</span></div>
        <div class="facts">${fact(count(o.far) + ' m', 'far')}${fact(count(o.eaten), 'eaten', icon('shrimp'))}${fact(count(save.shrimp), 'in the bag', icon('shrimp'))}</div>
        ${open}${news}<h3>${o.setDone ? 'Next missions' : 'Missions'}</h3><ul class="list-of">${missionRows()}</ul>`,
      foot: `${button('home', icon('home'), '', '')}${button('again', 'Again', 'gold main')}${button('open', icon('shop'), '', 'shop')}`,
    });
    if (!o.counted) this.countUp(o);
  }
  // the points run up in a second. Whoever cannot wait may press "Again" meanwhile
  countUp(o) {
    const began = performance.now(),
      time = Math.min(1100, 300 + o.score / 4);
    o.counted = true;
    let ticks = 0;
    const tick = () => {
      const part = Math.min(1, (performance.now() - began) / time),
        e = $('total');
      if (!e || this.at !== 'results') return;
      e.textContent = count(o.score * (1 - (1 - part) ** 2));
      if (part < 1) {
        if (ticks++ % 2 === 0) this.game.sound('count');
        setTimeout(tick, 33);
      } else if (o.record) this.game.celebrate();
    };
    setTimeout(tick, 250);
  }

  // a lunch box: it rattles, then we see what was in it. back: the board to return to
  unpack(kind, back) {
    const prize = openBox(kind);
    keep();
    this.back = back;
    this.show('opening-' + save.opened, {
      name: kind === 'box' ? 'Lunch box' : 'Golden lunch box',
      look: 'small',
      close: false,
      body: `<div class="opening">${icon(kind, 'shut')}</div>`,
      foot: ' ',
    });
    this.game.sound('lid');
    const here = this.at;
    setTimeout(() => {
      if (this.at !== here) return;
      const left = save.have.superbox ? 'superbox' : save.have.box ? 'box' : '';
      $('board').querySelector('.opening').innerHTML =
        `<div class="rays"></div>${icon(prize.what, 'prize')}<p class="big"></p>`;
      $('board').querySelector('.big').textContent = say(prize) + '!';
      $('board').querySelector('footer').innerHTML =
        (left ? button('next', 'Next one', '', left) : '') + button('backTo', 'Good!', 'gold main');
      if (this.game.usesKeys()) $('board').querySelector('.main').focus();
      this.game.sound('prize');
    }, 560);
  }
}

// ------------------------------------------------------------------ what the buttons do. "this" is the Menus object
const ACTIONS = {
  // ---- the ride: play.js does it
  ride() {
    this.game.ride();
  },
  again() {
    this.game.again();
  },
  home() {
    this.game.home();
  },
  resume() {
    this.game.resume();
  },
  revive() {
    this.game.revive();
  },
  results() {
    this.game.finish();
  },

  // ---- opening and closing
  open(id) {
    if (id === 'shop' && save.gift !== today()) this.tab = 'supplies';
    this[id]();
  },
  shut() {
    if (this.at === 'looks') this.game.wear(save.wear);
    const { last, at } = this;
    this.game.sound('shut');
    this.shut();
    if (last) this.results(last);
    else this.title();
    // who plays with the keys goes back to where the board was opened
    const from =
      { looks: 'shop', checked: 'settings', code: 'settings', paste: 'settings', compare: 'settings' }[at] ||
      at;
    if (!last && this.game.usesKeys()) $('title').querySelector(`[data-with=${from}]`)?.focus();
  },
  tab(id) {
    if (this.tab === 'looks') this.game.wear(save.wear);
    this.tab = id;
    this.shop();
  },
  next(kind) {
    this.unpack(kind, this.back);
  },
  backTo() {
    if (this.back === 'results') this.results(this.last);
    else this.shop();
  },

  // ---- buying
  upgrade(id, b) {
    if (!pay.call(this, STEPS[save.level[id]], b)) return;
    save.level[id]++;
    keep();
    this.shop();
  },
  supply(id, b) {
    if (!pay.call(this, SUPPLIES.find(s => s.id === id).price, b)) return;
    save.have[id]++;
    keep();
    if (id === 'box') this.unpack('box', 'shop');
    else this.shop();
  },
  gift() {
    save.gift = today();
    save.have.box++;
    this.unpack('box', 'shop');
  },
  unpack(kind) {
    this.unpack(kind, this.at === 'results' ? 'results' : 'shop');
  },
  tryOn(what) {
    const [part, id] = what.split(' ');
    this.game.wear({ ...save.wear, [part]: id });
  },
  wear(what) {
    const [part, id] = what.split(' ');
    save.wear[part] = id;
    keep();
    this.game.wear(save.wear);
    this.shop();
  },
  dress(what, b) {
    const [part, id, cost] = what.split(' ');
    this.game.wear({ ...save.wear, [part]: id });
    if (!pay.call(this, +cost, b)) return;
    save[part === 'bird' ? 'coats' : 'paints'].push(id);
    ACTIONS.wear.call(this, what);
  },
  skip(i, b) {
    if (!pay.call(this, skipPrice(), b)) return;
    save.ready[+i] = true;
    this.game.checkSet();
    keep();
    this.missions();
  },

  // ---- places and settings
  setOut(i) {
    this.game.setOut(+i);
  },
  graphics(id) {
    this.game.graphics(id);
  },
  easier() {
    this.settings();
    this.game.graphics('smooth');
  },
  check() {
    this.game.check();
  },
  stopCheck() {
    this.game.stopCheck();
  },
  mute(name) {
    save[name] = save[name] > 0 ? 0 : name === 'music' ? 0.7 : 1;
    this.game.volume();
    keep();
    $('board').querySelector(`[data-with=${name}]`).outerHTML = this.toggle(
      name,
      name === 'sound' ? 'Sound' : 'Music',
    );
  },
  fullscreen() {
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    change.catch(() => {}).then(() => this.at === 'settings' && this.settings());
  },
  forget() {
    this.forget();
  },
  wipe() {
    wipe();
    begin.call(this);
  },
  install() {
    offline.install();
  },
  copyProgress() {
    const copy = navigator.clipboard?.writeText(progressCode()) || Promise.reject();
    copy.then(
      () => this.code(true),
      () => this.code(false), // some browsers do not allow it inside other pages
    );
  },
  readCode() {
    const progress = readCode($('board').querySelector('textarea').value);
    if (progress) return this.compare(progress);
    this.game.sound('poor');
    this.paste('That is not a whole code. Copy it once more, from FLAMINGO to the last letter.');
  },
  takeOver() {
    const { wear } = this.other;
    if (!COATS.some(c => c.id === wear.bird)) wear.bird = 'coral';
    if (!PAINTS.some(p => p.id === wear.bike)) wear.bike = 'black';
    replace(this.other);
    begin.call(this);
  },
};
// the save is another one now: back to the title, with everything that belongs to it
function begin() {
  this.last = null;
  this.shut();
  this.game.wear(save.wear);
  this.game.setOut(save.from);
}
// pays, or shakes the button if there is not enough
function pay(cost, b) {
  if (buy(cost)) {
    this.game.sound('buy');
    return true;
  }
  this.game.sound('poor');
  b.classList.remove('shake');
  void b.offsetWidth;
  b.classList.add('shake');
  return false;
}
