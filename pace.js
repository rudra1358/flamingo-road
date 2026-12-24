/*
  pace.js: keeps the ride smooth, however slow the phone or the computer is.

  Most screens show 60 pictures a second. If drawing one takes longer than the 16 thousandths of a second in between,
  it comes late, and the ride judders. So we watch how much time passes from one picture to the next. If too many come
  late, we go down a ladder: on every step fewer points are drawn. If all of them have come in time for a while, we try
  the step above again.

  The lowest steps of a phone are calm: pictures are left out on purpose, and only 30 a second are drawn. At equal
  distances they look smoother than 45 that come now early, now late. Each of them has twice the time, so the calm steps
  begin with more points again.

  Sometimes fewer points do not help at all: the screen itself shows only 30 or 50 pictures a second, or it is the
  processor that needs so long. Then a blurred picture would be for nothing, so we go back and accept it as it is.
*/
import { clamp, quantile } from './sums.js';

/*
  The ladders, the best step first
    points   how many points of the picture are drawn, across and up. 1 is the sharpest this device gets, see size() in
             view.js
    calm     only 30 pictures a second
*/
const step = (points, calm = false) => ({ points, calm }),
  PHONE = [
    step(1),
    step(0.88),
    step(0.76),
    step(0.66),
    step(0.56),
    step(0.47),
    step(0.76, true),
    step(0.66, true),
    step(0.56, true),
    step(0.47, true),
  ],
  LAPTOP = [1, 0.85, 0.72, 0.61, 0.52, 0.44, 0.37].map(points => step(points));
// the step to begin with, counted from 0: with the smooth graphics (phones) and with the full ones (laptops)
export const BEGIN = { smooth: 2, full: 0 };

// milliseconds
const SOON = 9.5, // a phone draws no picture sooner than this after the one before. Many phones show 120 a second:
  // that is twice the work, which makes them hot and slow, and hardly anybody sees a difference
  SOON_CALM = 26, // the same on a calm step. The next chance is after 33, whether the screen shows 60, 90 or 120. (If it
  // shows 75, it is after 27, and if it shows 50, after 40)
  SLOW = 18.5, // too slow: so much from one picture to the next on average. That is 54 a second ...
  SLOW_CALM = 36, // ... and on a calm step 28
  IN_TIME = 19, // a picture that comes after this or sooner is never late, however fast the screen is
  HICCUP = 60; // one long wait says little about the next picture. So it counts as no more than this
const PATIENCE = 6; // so many times in a row everything has to be fine, before we try the step above

/*
  How regularly did the pictures come? gaps: the milliseconds from each one to the next
    usual   so long it takes if everything goes well: only one picture in ten came sooner
    late    which part of the pictures came much later than usual, from 0 to 1
    mean    so long it took on average
*/
export function rhythm(gaps) {
  const usual = quantile(gaps, 0.1),
    most = Math.max(HICCUP, usual * 2);
  return {
    usual,
    late: gaps.filter(gap => gap > Math.max(usual * 1.4, IN_TIME)).length / gaps.length,
    mean: gaps.reduce((sum, gap) => sum + Math.min(gap, most), 0) / gaps.length,
  };
}

export class Pace {
  // begin: the step to begin with
  constructor(phone, begin = phone ? BEGIN.smooth : BEGIN.full) {
    this.phone = phone;
    this.ladder = phone ? PHONE : LAPTOP;
    this.step = clamp(Math.floor(begin), 0, this.ladder.length - 1);
    this.good = 0; // so many times in a row everything was fine
    this.patience = PATIENCE; // it grows whenever such a try fails
    this.sinceUp = 99; // so many times we have judged since we tried it
    this.from = null; // since this step it has not become better: { step, mean, late }, see rhythm()
    this.accepted = 0; // fewer points do not help, so we accept a mean of so many milliseconds. 0: no need to
    this.quickest = Infinity; // the smallest usual so far, see rhythm()
    this.struggles = 0; // so many times in a row it was much too slow, and there is nothing left to try
    this.wasLong = false; // true: the last picture took more than a second
    this.rest();
  }
  // Is this device too weak? Then play.js changes to the smooth graphics. Once may be chance, so we wait for the second time
  get weak() {
    return this.struggles > 1;
  }
  get now() {
    return this.ladder[this.step];
  }
  // forget what was measured. After a change the next pictures are not counted: they come late for other reasons
  rest(pictures = 0) {
    this.gaps = [];
    this.passed = 0;
    this.leftOut = 0; // pictures left out on purpose
    this.skip = pictures;
  }
  // Is it too soon for another picture? gap: milliseconds since the last one
  soon(gap) {
    const soon = this.phone && gap < (this.now.calm ? SOON_CALM : SOON);
    if (soon) this.leftOut++;
    return soon;
  }
  // gap: milliseconds from the last picture to this one. building: the next place is being built, and that makes some
  // pictures late whatever we do. The answer is true if we have gone to another step
  drawn(gap, building) {
    const long = gap > 1000;
    if (long && !this.wasLong) this.rest(12); // the player has looked at something else. Twice in a row: it is so slow
    this.wasLong = long;
    if (this.skip > 0)
      this.skip -= gap > 200 ? 6 : 1; // a very slow device would need seconds for all of them
    else {
      this.gaps.push(gap);
      this.passed += gap;
    }
    if (this.gaps.length < 4 || (this.gaps.length < 60 && this.passed < 1200)) return false;
    const step = this.judge(building),
      changed = step !== this.step;
    this.step = step;
    this.rest(changed ? 12 : 0);
    return changed;
  }
  // About once a second: how was it? The answer is the step to go on with
  judge(building) {
    const { now, step, from } = this,
      { usual, late, mean } = rhythm(this.gaps),
      lowest = this.ladder.length - 1,
      even = late < 0.04,
      onPurpose = now.calm && this.leftOut > this.gaps.length / 3, // it is us who wait. Then it may take a bit longer
      slow = onPurpose ? Math.max(SLOW_CALM, usual * 1.08) : now.calm ? SLOW_CALM : SLOW;
    // Fast again? Or quicker than ever before? Then the screen itself shows more pictures now, because a power saver was
    // switched off. So we can be strict again
    if ((even && mean < SLOW) || usual < this.quickest * 0.7) this.accepted = 0;
    // (It is forgotten slowly, for this may happen twice. And on a calm step we wait on purpose, so that does not count)
    if (!now.calm) this.quickest = Math.min(usual, this.quickest * 1.005);
    const tooSlow = mean > Math.max(this.accepted, slow) * (building ? 1.4 : 1),
      uneven = !this.accepted && late > (building ? 0.35 : 0.12);
    // Much too slow, and nothing left to try? (33 and even is no struggle: then the screen shows only 30 a second)
    const hopeless =
      usual > 90 || (step === lowest && mean > 25) || (this.accepted && mean > (even ? 45 : 25));
    this.struggles = hopeless ? this.struggles + 1 : 0;
    this.sinceUp++;
    if (this.sinceUp === 30) this.patience = PATIENCE; // the last step up was right
    if (tooSlow || uneven) {
      this.good = 0;
      if (this.sinceUp < 30) {
        // we went up not long ago, and it was too much. Back again, and the next time we wait longer
        this.patience = Math.min(200, this.patience * 2);
        this.sinceUp = 99;
        return Math.min(lowest, step + 1);
      }
      if (!from || mean < from.mean * 0.9 || late < from.late - 0.1) this.from = { step, mean, late };
      else if (!now.calm && step > from.step + 1 && (!this.phone || even || mean < SLOW)) {
        // Two steps down, and it has not helped. (A phone that is too slow and uneven goes on down: calm steps do help)
        this.accepted = Math.max(SLOW, from.mean) * 1.15;
        this.from = null;
        return from.step;
      }
      return Math.min(lowest, step + (now.calm || mean < 28 ? 1 : mean < 45 ? 2 : 3));
    }
    if (even) this.from = null;
    // Would the step above be too much? From the calm steps to the others it is, if we did not have to wait on purpose:
    // then the device can do no more than 30 a second
    const more = !now.calm || this.ladder[step - 1].calm || onPurpose;
    this.good = even && more && !building ? this.good + 1 : 0;
    if (this.good < this.patience || !step) return step;
    this.good = this.sinceUp = 0;
    return step - 1;
  }
}
