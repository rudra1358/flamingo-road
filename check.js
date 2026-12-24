/*
  check.js: how smooth is the game on this phone? A robot (bot.js) rides, and nobody has to do anything.

    listen   nothing is drawn for a moment. So we see how many pictures a second the screen itself can show
    search   pace.js looks for the step on which this device keeps up
    count    we write down for some seconds when every picture comes

  play.js calls listens() and picture() while the robot rides, and menus.js shows what came out.
*/
import { mean, quantile } from './sums.js';
import { rhythm } from './pace.js';

const SEED = 7, // always the same road, so that two checks can be compared
  FAR = 3000, // metres. The robot begins as if it had ridden so far already: fast, and in thick traffic
  LISTEN = 24, // so many pictures are left out while we listen
  // seconds
  SETTLED = 5, // if pace.js has stayed on one step for so long, the search is over. On the best step ...
  SETTLED_BEST = 3, // ... it is over sooner
  SEARCH = 25, // the search may take no longer than this ...
  COUNT = 8, // so long we count
  END = 40, // ... and the whole check no longer than this
  // see patience in pace.js
  EAGER = 3, // during a check it tries the step above sooner than during a ride ...
  RELAXED = 12; // ... and after it there is no hurry to try it again

export class Check {
  constructor(view) {
    this.view = view;
    this.before = view.pace;
    view.measure();
    view.pace.patience = EAGER;
    view.stages.paused = true; // the next place is not built meanwhile: that would make some pictures late
    this.step = view.pace.step;
    this.counts = false; // false: we are still searching
    this.time = 0; // seconds since the check began ...
    this.since = 0; // ... and when we came to this step, or began to count
    this.part = 0; // how much of the check is over, from 0 to 1
    this.chances = []; // when the screen could have shown a picture while we listened
    this.gaps = []; // milliseconds from picture to picture while we counted ...
    this.work = []; // ... and how long the program needed for each
    // Nobody touches the screen meanwhile, but it must not go dark. Not every browser can do or allows this
    this.awake = navigator.wakeLock?.request('screen').catch(() => {});
  }
  // a ride for the robot, without a tunnel: behind it another place would begin
  rider(place) {
    const rider = new Run.Rider(SEED, { place, far: FAR });
    rider.world.leg.to = Infinity;
    return rider;
  }
  // The screen could show a picture now. Is it left out because we are listening? The very first one is not, so that
  // the robot can be seen meanwhile
  listens(now) {
    const { chances } = this;
    if (chances.length > LISTEN) return false;
    chances.push(now);
    return chances.length > 1;
  }
  // A picture was drawn. gap: milliseconds since the one before, work: how long the program needed for it.
  // The answer is true at the end of the check
  picture(gap, work) {
    const { pace } = this.view;
    this.time += gap / 1000;
    if (pace.step !== this.step) {
      this.step = pace.step;
      this.since = this.time; // what we have counted on the other step is worth nothing now
      this.gaps = [];
      this.work = [];
    }
    const still = this.time - this.since;
    if (this.counts) {
      this.gaps.push(gap);
      this.work.push(work);
      this.part = Math.max(this.part, 0.7 + 0.3 * Math.min(1, still / COUNT));
      return still > COUNT || this.time > END;
    }
    const enough = pace.step ? SETTLED : SETTLED_BEST;
    this.part = Math.max(this.part, 0.7 * Math.min(1, Math.max(still / enough, this.time / SEARCH)));
    if (still > enough || this.time > SEARCH) {
      this.counts = true;
      this.since = this.time;
      pace.patience = Infinity; // no more tries while we count. But if it is too slow, it still goes a step down
      pace.sinceUp = 99;
    }
    return false;
  }
  // The game goes on. found: with the step that was found. Otherwise somebody has stopped the check, and everything is
  // as it was before
  end(found) {
    const { view, before } = this;
    this.sleep();
    view.stages.paused = false;
    if (found) {
      view.pace.patience = RELAXED;
      view.pace.good = 0; // while we counted, it could not try the step above. It must not do that at once now
    } else {
      view.pace = before;
      before.rest(12);
      view.adjust();
    }
  }
  // now the screen may go dark again
  sleep() {
    this.awake?.then(lock => lock?.release());
  }
  result() {
    const { gaps, work, chances } = this,
      { pace, canvas } = this.view,
      beats = chances.slice(1).map((time, i) => time - chances[i]),
      beat = quantile(beats, 0.3);
    return {
      rate: Math.round(1000 / mean(gaps)),
      late: Math.round(100 * rhythm(gaps).late), // of 100 pictures
      longest: Math.round(Math.max(...gaps)),
      sharp: Math.round(100 * pace.now.points), // 100: as sharp as it gets on this device
      size: `${canvas.width} × ${canvas.height}`,
      step: pace.step + 1,
      steps: pace.ladder.length,
      calm: pace.now.calm,
      work: quantile(work, 0.5).toFixed(1),
      // the mean, for some browsers tell the time only in whole milliseconds. Without the beats that were missed
      screen: Math.round(1000 / mean(beats.filter(time => time < beat * 1.5))),
      chip: this.view.chip(),
    };
  }
}
