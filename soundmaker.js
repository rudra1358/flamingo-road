/*
  soundmaker.js: works out the sounds, beside the game.

  A browser does one thing after the other: while it works something out, the picture stands still. A "worker" is a way
  around that. It is a second program that runs at the same time, on another core of the processor. It cannot see the
  page. All it can do is to get messages and to send some back.

  stock.js sends a list of names, and gets the finished sounds, one by one.
*/
import { makeSound } from './stock.js';

onmessage = ({ data: names }) => {
  for (const name of names) {
    const sound = makeSound(name);
    postMessage({ name, sound }, [sound.buffer]); // [...]: this is handed over, not copied
  }
};
