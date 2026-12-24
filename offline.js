/*
  offline.js: the page's side of playing without internet. The work itself is done by sw.js, a service worker.

  offline.state says how far it is:

    ''         not possible or not needed: in the Android app, inside another page, on your own computer, or in a very old browser
    'saving'   the files are being saved on the device. offline.part goes from 0 to 1
    'ready'    everything is saved. The game starts without internet
    'failed'   something is missing. It goes on when there is internet again, or at the next visit
*/
// While you change the code on your own computer, saved copies would only be in the way. To try it there all the same,
// open the page with ?offline at the end of its address
const wanted = location.protocol === 'https:' || location.search === '?offline';
// the Android app has all files inside, see android/
const inApp = location.hostname === 'appassets.androidplatform.net';
const possible = wanted && !inApp && 'serviceWorker' in navigator && window.top === window;

export const offline = {
  state: '',
  part: 0,
  set: '', // which graphics are saved: 'smooth' or 'full'
  prompt: null, // Chrome gives us this if the game can be installed with a button
  changed() {}, // the menus put in here what has to happen then

  // set: the graphics that are in use now
  async save(set) {
    if (!possible) return;
    this.wish = set;
    try {
      const worker = await navigator.serviceWorker.register('sw.js?set=' + set, { updateViaCache: 'none' });
      this.look(worker, set);
      worker.addEventListener('updatefound', () => this.look(worker, set));
    } catch (e) {
      // without internet nothing new can be saved, but perhaps everything is already there
      const old = await navigator.serviceWorker.getRegistration();
      this.now(old && has(old.active, set) ? 'ready' : 'failed', set);
    }
  },
  look(worker, set) {
    const fresh = worker.installing;
    if (has(worker.active, set) || has(worker.waiting, set)) this.now('ready', set);
    if (!fresh) return;
    if (this.state !== 'ready' || this.set !== set) this.now('saving', set);
    fresh.addEventListener('statechange', () => {
      if (fresh.state === 'installed') this.now('ready', set);
      else if (fresh.state === 'redundant' && this.state === 'saving') this.now('failed', set);
    });
  },
  now(state, set) {
    if (set !== this.wish) return; // the player has changed the graphics meanwhile
    Object.assign(this, { state, set });
    this.changed();
  },
  // true: these graphics cannot be loaded now
  outOfReach(set) {
    const saved = this.state === 'ready' && (this.set === 'full' || this.set === set);
    return !!this.state && !navigator.onLine && !saved;
  },
  async install() {
    const { prompt } = this;
    this.prompt = null; // it can be used only once
    await prompt.prompt();
    this.changed();
  },
};
// the full set has all files, so it is good for both
const has = (worker, set) => !!worker && new RegExp(`set=(full|${set})$`).test(worker.scriptURL);

if (possible) {
  navigator.serviceWorker.addEventListener('message', e => {
    offline.part = e.data.saved;
    if (offline.state === 'saving') offline.changed();
  });
  addEventListener('online', () => offline.state === 'failed' && offline.save(offline.wish));
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); // no banner of the browser over the game. The button is in the settings
    offline.prompt = e;
    offline.changed();
  });
  // asks the browser not to delete the saves when the device runs out of space
  if (matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches)
    navigator.storage?.persist?.().catch(() => {});
}
