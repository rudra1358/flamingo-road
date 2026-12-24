/*
  stock.js: the store room. Every sound is worked out once and then kept.

  Working out all of them takes a phone a few seconds, and the picture would stand still for so long. So a helper does
  it beside the game (soundmaker.js), in the order in which they will be needed. Where helpers are not allowed they are
  done here, a few thousandths of a second after each picture (`work`). What is asked for and is not there yet is worked
  out on the spot.

  A sound is asked for by its kind, its name and a number:

    noise eat 1          the second take of a noise
    loop tyres           a sound without beginning and end
    drum dholDeep 0      the first take of a drum
    note guitar 62       one note of an instrument (62 is a D)
*/
import { DRUMS, INSTRUMENTS, pitch } from './instruments.js';
import { LOOPS, NOISES } from './noises.js';
import { LOUD } from './tune.js';
import { even, RATE } from './wave.js';

const MAKE = {
  noise: (name, take) => even(NOISES[name](take), 0.02),
  loop: name => even(LOOPS[name](), 0),
  note: (name, note) => even(INSTRUMENTS[name].make(pitch(note)), 0.03),
  // the drums get their loudness here already, so that a hit needs no volume knob of its own
  drum(name, take) {
    const out = even(DRUMS[name](take));
    for (let i = 0; i < out.length; i++) out[i] *= LOUD[name];
    return out;
  },
};

export function makeSound(name) {
  const [kind, which, number] = name.split(' ');
  return MAKE[kind](which, +number || 0);
}

export class Stock {
  constructor() {
    this.done = new Map(); // name => sound
    this.missing = new Set(); // names, in the order in which they will be needed
    this.helper = this.hire();
  }
  hire() {
    // A page that is locked into a frame may only start a helper that it has written itself. So this one is a single
    // line that fetches the real one. SOUNDMAKER: all of it, when the whole game is one file
    const file = new URL('soundmaker.js', document.baseURI).href,
      code = self.SOUNDMAKER || `import ${JSON.stringify(file)};`;
    try {
      const helper = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), {
        type: 'module',
      });
      helper.onmessage = ({ data: { name, sound } }) => this.store(name, sound);
      helper.onerror = () => (this.helper = null);
      return helper;
    } catch {
      return null;
    }
  }
  // these will be needed, in this order
  want(names) {
    const fresh = names.filter(name => !this.done.has(name) && !this.missing.has(name));
    for (const name of fresh) this.missing.add(name);
    if (this.helper) this.helper.postMessage(fresh);
  }
  store(name, sound) {
    if (!this.done.has(name)) this.done.set(name, sound);
    this.missing.delete(name);
    if (this.missing.size || !this.helper) return;
    this.helper.terminate(); // all done
    this.helper = null;
  }
  // without a helper: spend about this many thousandths of a second. Always does at least one
  work(ms) {
    if (this.helper) return;
    const end = performance.now() + ms;
    for (const name of this.missing) {
      this.make(name);
      if (performance.now() > end) return;
    }
  }
  make(name) {
    if (!this.done.has(name)) this.store(name, makeSound(name));
  }
  // the finished sound, in the form in which the browser can play it
  get(ctx, name) {
    this.make(name);
    let sound = this.done.get(name);
    if (sound instanceof Float32Array) {
      const buffer = ctx.createBuffer(1, sound.length, RATE);
      buffer.getChannelData(0).set(sound);
      this.done.set(name, (sound = buffer));
    }
    return sound;
  }
}
