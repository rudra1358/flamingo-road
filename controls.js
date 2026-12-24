/*
  controls.js: fingers and keys.

  A swipe counts as soon as the finger has travelled 14 points, long before it leaves the glass. That is what makes the
  game feel quick. One stroke is one move, however long it is: a big flick must not jump over two lanes. But the
  finger may turn round and make another move without being lifted, or rest for a moment and then go on.
*/
const NEAR = 14; // points until a swipe counts
const TURN = 32; // points until a second move in another direction counts, in the same stroke
const REST = 110; // milliseconds without moving, then the next move may be the same one again
const TWICE = 320; // milliseconds between the two taps of a double tap

const KEYS = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  Space: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  KeyC: 'carpet',
  ShiftLeft: 'carpet',
  ShiftRight: 'carpet',
  KeyH: 'head',
  KeyB: 'booster',
};

// surface: where swipes count (the picture)
// move(name): left, right, up, down, carpet, head or booster      riding(): true while moves make sense
// tap(): one short touch      stop(): pause, or go on      enter(): the big button      walk(step): to the next button
export function listen(surface, { move, riding, tap, stop, enter, walk }) {
  const hands = new Map();
  let tapped = -1e9,
    keys = false; // was the last thing we heard a key?

  addEventListener(
    'pointerdown',
    e => {
      keys = false;
      if (e.target !== surface()) return;
      e.preventDefault();
      const { clientX: x, clientY: y, timeStamp: at } = e;
      hands.set(e.pointerId, { fromX: x, fromY: y, x, y, at, began: at, did: '' });
    },
    { passive: false },
  );
  addEventListener('pointermove', e => {
    const h = hands.get(e.pointerId);
    if (!h) return;
    // When a picture takes long, the browser hands over several steps of the finger at once. Look at every one of them
    const steps = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const s of steps.length ? steps : [e]) follow(h, s.clientX, s.clientY, s.timeStamp);
  });
  // the finger h is now here
  function follow(h, x, y, at) {
    const step = Math.max(Math.abs(x - h.x), Math.abs(y - h.y));
    // after a rest it starts slowly. A long step after a long time is only a hiccup of the phone
    if (at - h.at > REST && step < NEAR) Object.assign(h, { did: '', fromX: h.x, fromY: h.y });
    Object.assign(h, { x, y, at });
    const dx = x - h.fromX,
      dy = y - h.fromY,
      long = Math.max(Math.abs(dx), Math.abs(dy)),
      short = Math.min(Math.abs(dx), Math.abs(dy));
    // too short, or so slanted that we wait a little to see where it goes
    if (long < (h.did ? TURN : NEAR) || (long < short * 1.4 && long < NEAR * 2)) return;
    const name = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    if (name !== h.did && riding()) move(name);
    Object.assign(h, { did: name, moved: true, fromX: x, fromY: y });
  }
  addEventListener('pointerup', e => {
    const h = hands.get(e.pointerId);
    hands.delete(e.pointerId);
    if (!h || h.moved || e.timeStamp - h.began > 400) return;
    if (riding()) {
      if (e.timeStamp - tapped < TWICE) move('carpet');
      tapped = e.timeStamp;
    } else tap();
  });
  addEventListener('pointercancel', e => hands.delete(e.pointerId));
  // the page itself must not move under the finger
  addEventListener('touchmove', e => riding() && e.cancelable && e.preventDefault(), { passive: false });
  addEventListener('contextmenu', e => e.target === surface() && e.preventDefault());

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.tagName === 'TEXTAREA' && e.code !== 'Escape') return; // somebody is writing
    keys = true;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat) stop();
      return;
    }
    const name = KEYS[e.code];
    if (riding()) {
      if (!name) return;
      e.preventDefault();
      if (!e.repeat) move(name);
      return;
    }
    // in front of a board or the title the arrows walk from button to button
    const inside = document.activeElement,
      slides = inside && inside.tagName === 'INPUT' && (name === 'left' || name === 'right');
    if (e.code.startsWith('Arrow') && !slides) {
      e.preventDefault();
      walk(name === 'left' || name === 'up' ? -1 : 1);
    } else if (
      (e.code === 'Enter' || e.code === 'Space') &&
      !e.repeat &&
      !(inside && inside.tagName === 'BUTTON')
    ) {
      e.preventDefault();
      enter();
    }
  });
  return { usesKeys: () => keys, letGo: () => hands.clear() };
}
