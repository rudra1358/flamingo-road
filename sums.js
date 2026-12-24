/*
  sums.js: small sums that are needed everywhere.
*/
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t); // 0 to 1, slow at both ends
export const smooth = (a, b, x) => ease(clamp((x - a) / (b - a), 0, 1)); // 0 below a, 1 above b
export const TAU = Math.PI * 2;
export const mean = list => list.reduce((sum, v) => sum + v, 0) / list.length;
// the number that so big a part of the list is smaller than. 0.5: the one in the middle
export const quantile = (list, part) => [...list].sort((a, b) => a - b)[Math.floor(list.length * part)];

// a number between 0 and 1 that looks random, but is always the same for the same n
export function hash(n) {
  let t = (Math.floor(n * 4096) + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// move a value towards a goal: fast when far away, slower when near. The same at any frame rate
export const toward = (now, goal, speed, dt) => goal + (now - goal) * Math.exp(-speed * dt);

// a weight on a spring: it lags behind, overshoots a little and settles. This is what makes things feel alive.
//   hz: how many times a second it would swing;  calm: 1 = no overshoot, 0.3 = wobbly
export class Spring {
  constructor(hz, calm, at = 0) {
    this.w = hz * TAU;
    this.calm = calm;
    this.x = at;
    this.v = 0;
  }
  step(goal, dt) {
    const n = Math.max(1, Math.ceil(dt / 0.006)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (this.w * this.w * (goal - this.x) - 2 * this.calm * this.w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  set(x) {
    this.x = x;
    this.v = 0;
    return x;
  }
}
