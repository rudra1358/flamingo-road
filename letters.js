/*
  letters.js: letters cut out of thick boards: F L A M I N G O for the daily word, × and 2 for the coin and the flag.

  The outlines are those of the title font, written down as points, so nobody has to wait for a font to load.
  "x y x y ..." goes round the letter against the clock; the second list of A and O is the hole, which goes the other
  way round. A capital letter is about 67 units high.
*/
import * as THREE from './three.module.min.js';
import { onPhone } from './kit.js';
import { shapeOf } from './parts.js';

const OUTLINES = {
  F: [
    '-0.3 0.4 2.4 0 28.3 0 31.3 0.4 32.9 1.1 33.7 2.4 33.6 4.1 29.9 7.9 29.3 10.4 33.7 26.7 37.2 26.7 38.6 26.2 42 20.3 44.3 18.3 46.5 17.8 49.1 18.5 50.4 19.7 51.5 21.6 56.5 38.9 56.4 41.2 55.6 42.6 53.9 43.7 51.5 44 48.3 42.7 41.2 37.2 39.5 36.8 36.6 36.7 42.2 56.5 52.7 56.5 54.5 56.1 55.5 54.7 57.7 47.2 58.8 45.5 59.9 44.6 61.8 43.9 65.8 44.1 68.4 45.5 70 48.6 72.9 59.6 72.9 61.9 71.8 64.1 69.2 66 65.2 66.6 20.1 66.6 17.5 66.3 15.8 65.5 15 64.5 14.7 62.9 16.9 58.6 16.7 55.2 4 10.7 2.4 8.1 -2 4.6 -2.5 2.8 -2 1.5',
  ],
  L: [
    '-0.1 0.2 1.8 0 49.9 0 54.4 1 55.8 1.7 57.4 3.3 59.4 7.7 63 20.9 62.8 22.8 62.2 24 60.7 25.2 59.2 25.6 55.5 25.7 52.2 24.2 49.9 22.1 41.6 12.4 39 10.4 36.2 9.7 28.9 9.6 42 55.5 43.5 58.3 48.3 62.3 48.9 64.4 48 65.8 45 66.6 20.3 66.6 17.2 66.2 15.5 65.1 14.9 62.9 17 58.6 16.8 55.2 4.3 11.2 2.8 8.3 -2.1 4.3 -2.6 2.3 -1.7 0.9',
  ],
  A: [
    '-1.8 0.3 0 0 16.2 0 19.4 0.6 20.7 1.6 21.2 3.6 18.8 7.1 18.6 10.1 19.8 13.8 22.9 20.4 38.5 20.4 34.9 9.2 33.7 7.7 30.1 5.2 29.3 4.1 28.9 2.3 29.8 0.9 32.8 0 57 0 60.4 0.3 62 1.1 62.8 2.2 63.1 3.8 60.9 7.5 60.9 10.8 71.1 46.6 71.8 49.8 71.6 55.7 70.5 58.8 68.8 61.5 64.8 64.7 61.5 66.3 57.5 67.3 53 67.8 48.3 67.8 42.3 66.9 38.8 65.7 34.5 63 30.7 59 27.2 53.7 7.7 13.5 4.8 10.3 -3.2 5.4 -4.1 3.5 -3.4 1.3',
    '47.1 51.8 47 48.9 41.5 30.4 27.5 30.4 35.7 47.9 37.8 51.5 39.5 53.2 41.5 54.1 44.1 54.2 45.9 53.6',
  ],
  M: [
    '1.1 0.5 2.6 0.1 12.3 0 16.1 0.4 17.9 1.6 18.5 3.7 16.4 7.7 16.3 10.5 24 37.7 34.3 4.3 35.5 2 36.6 0.9 37.9 0.2 39.6 0 43 0.8 47 4.2 75.1 38.9 67.1 10.8 65.5 8.2 61.2 4.8 60.5 3.3 60.6 1.9 61.9 0.6 64.3 0.1 89 0.1 92.8 0.9 94 2 94.5 3.7 92.3 8.2 92.4 11.3 104.8 54.9 106.5 58.3 111.1 62 111.8 63.8 111.5 65.2 110.3 66.1 108.4 66.6 92.5 66.6 88 66.2 84.6 64.9 80.8 61.3 53.7 27.6 43.5 61.6 41.7 64.9 40 66.1 37.6 66.6 20.8 66.6 18.2 66 17 64.8 16.7 62.8 18.8 55 6.6 11.8 4.9 8.3 0.3 4.7 -0.4 2.9 -0.1 1.5',
  ],
  I: [
    '1.3 0 26 0 29.1 0.4 30.9 1.6 31.5 3.7 29.3 8 29.5 11.5 41.9 55.5 43.4 58.3 48.2 62.3 48.8 64.4 47.9 65.8 44.9 66.6 20.2 66.6 17.1 66.2 15.4 65.1 14.8 62.9 16.9 58.6 16.7 55.2 4.2 11.2 2.7 8.3 -2.1 4.4 -2.6 2.3 -1.7 0.9',
  ],
  N: [
    '0.8 0 13.4 0 16.5 0.4 18.3 1.6 18.7 2.7 18.7 3.9 16.3 7.8 16.1 10.9 24.7 41 40.4 8 43.4 3.3 46.2 0.9 49.5 -0.3 54.5 -0.1 57.8 1.4 60.2 4.3 62.3 9 75.5 55.9 77.1 58.5 81.5 62.1 82 64 81.4 65.6 78.9 66.6 66.3 66.6 63.2 66.2 61.4 65 61 63.9 61 62.7 63.4 58.8 63.6 55.8 56.5 30.7 41.9 60 40.1 63.1 38.4 65.2 36.3 66.2 34.3 66.6 18.7 66.6 16.9 66.4 15.7 65.8 14.9 64.9 14.8 62.7 17.3 56.7 4.4 11.2 2.9 8.4 -1.8 4.5 -2.3 2.6 -1.7 1',
  ],
  G: [
    '76.4 66.1 74.9 66.6 72.5 66.8 69.8 66.3 65.8 64.1 61.6 60.2 57.4 63.4 50.6 66.6 45.7 67.5 40.4 67.5 35 66.7 29.7 65 24.6 62.5 19.8 59.2 15.5 54.7 11.9 49.1 8.9 42.3 7.2 36.5 6.1 31.3 5.6 24.8 6.4 17.4 8.1 12.5 11.5 7.1 14.9 4 17.4 2.4 21.7 0.6 26.3 -0.4 32.2 -0.5 37.2 0.6 41.7 2.7 45.7 5.8 47.6 7.8 49.7 2.5 52 0.6 54.5 0 59.7 0 62.4 1.1 64.3 4.7 70.1 24.6 71.4 26.1 77.5 30 78.8 32.9 78.3 34.7 77.5 35.2 75.5 35.5 45.3 35.6 42 35 41.2 34.2 40.6 33 40.5 31.4 41.1 30 42.3 28.9 48 26.4 48.6 25.6 48.7 24.2 47.2 18.5 45.6 15.1 43.2 13.3 39.8 12.7 37.3 13.1 35.2 14.2 33.6 16.2 32.8 17.9 32.1 21 32 24.8 33.5 33.7 36.3 42.5 39 47.9 41 50.5 43 52.5 45.1 54 47.3 54.8 50.9 55 52.9 54.4 54.9 53.4 57.5 51 62.8 44.8 65.7 42.6 69.6 41.9 72.3 42.9 73.6 44.4 74.7 46.9 78.7 60.6 78.8 63.2 78 64.9',
  ],
  O: [
    '13 3.4 19.5 0.3 24.8 -0.8 33.2 -1.1 40.5 -0.2 47.4 1.9 53.8 5 59.5 9.3 64.6 14.6 68.9 20.9 72.2 28.2 74.6 36.6 75.5 43.7 75.1 50.3 74.5 52.7 72.7 56.9 70.1 60.6 66.5 63.5 59.9 66.6 54.7 67.7 46.2 68 38.8 67.1 31.9 65.1 25.6 61.9 19.9 57.7 14.8 52.5 10.6 46.2 7.4 38.9 5 30.4 4 23.2 4.4 16.6 5.8 12 6.8 10 9.4 6.3',
    '28.8 9.1 28 10.9 27.7 13.6 27.9 16.8 30.8 29.5 35.6 45.1 38.5 51.7 41.5 55.9 44.7 58 46.9 58.3 48.9 58 50.3 56.9 51.1 55.1 51.4 52.3 51.2 49 48.4 36.2 43.6 21 40.7 14.4 37.7 10.2 34.5 8 32.3 7.7 30.2 8.1',
  ],
  '×': [
    '7.9 13.2 9.8 12.5 12.1 12.5 14.1 13.2 35.2 26.7 45.7 15.9 48.2 13.8 51.2 12.5 52.9 12.5 54.7 13.2 56.2 14.6 57 16.4 57 18.2 56.3 20.4 53.9 23.6 44.8 32.9 64.6 46 65.7 47.4 66.4 49.3 66.3 51.3 65.6 53.1 64.2 54.6 62.4 55.4 60.1 55.4 58.1 54.7 36.8 41.2 23.8 54.2 20.7 55.4 18.8 55.2 17.4 54.5 15.9 53 15.3 51.6 15.1 49.5 15.7 47.5 17.5 44.9 27.2 34.9 10.2 23.9 8 22.1 6.5 20.3 5.9 18.6 5.9 16.5 6.6 14.7',
  ],
  2: [
    '6 0.4 8.2 0 46 0 50.6 0.4 56.3 1.5 59.2 2.7 61.6 4.3 63.6 6.3 65.2 8.8 66.4 11.8 67.2 16.2 67.2 19.3 66.5 22.4 65 24.8 63.4 26 61.1 25.9 54.5 20.4 52.2 19.1 49.2 18.3 43.9 17.9 15.1 17.9 15.5 19.4 16.6 21.1 17.9 22.2 20.9 23.5 28.2 25.5 54.7 31.2 61.1 33.2 66.6 36 70 39.7 71.3 42.6 71.9 45.5 71.7 49.1 70.9 51.5 68 56.3 63.3 60.5 58.6 63 51 65.5 44.3 66.4 34.1 66.4 26.9 65.4 20.8 63.5 16.1 60.9 13.8 58.6 12.2 56 11.5 53.8 11.2 51 11.4 49.1 12.3 46.5 13.9 44.5 16.2 43 20.1 42.1 24.2 42.3 26.9 42.9 30.4 44.7 33.3 47.4 34.6 49.8 35.5 54.1 35.5 57.5 39.7 57.8 41.5 57.2 42.9 56.2 43.9 54.8 44.5 53 44.3 49.4 42.4 44.6 40.7 42.6 38.8 41.1 33.1 38.2 21 34.2 14.8 31.5 10 28.6 6.3 25 4.4 22.2 2.9 19.1 1.3 12.6 1.4 6.8 2.2 4.2 3.6 2.1',
  ],
};
const TALL = 67; // units

// the points of a letter that is so many metres high, with its middle in the origin: [outline, hole, ...]
export function outlineOf(letter, high) {
  const loops = OUTLINES[letter].map(text => {
    const n = text.split(' ').map(Number);
    return Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2], n[i * 2 + 1]]);
  });
  const xs = loops[0].map(p => p[0]),
    ys = loops[0].map(p => p[1]),
    x = (Math.min(...xs) + Math.max(...xs)) / 2,
    y = (Math.min(...ys) + Math.max(...ys)) / 2,
    k = high / TALL;
  return loops.map(loop => (onPhone() ? fewer(loop) : loop).map(p => [(p[0] - x) * k, (p[1] - y) * k]));
}
// a phone gets by without the points that lie almost on the line between their neighbours
function fewer(points, much = 5) {
  const left = [...points];
  for (let i = 0; i < left.length; i++) {
    const [a, b, c] = [left.at(i - 1), left[i], left[(i + 1) % left.length]],
      triangle = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    if (triangle < much) left.splice(i--, 1);
  }
  return left;
}

/*
  A letter as { face, rim, side }, three shapes, so that each can have a colour of its own. It lies in the x-y plane and
  looks towards +z. deep: how thick the board is; rim: how wide the slanted edge round the face is. It has no back
*/
export function board(letter, { high, deep, rim }) {
  const loops = outlineOf(letter, high),
    path = loop => loop.map(p => new THREE.Vector2(...p)),
    shape = new THREE.Shape(path(loops[0]));
  shape.holes = loops.slice(1).map(hole => new THREE.Path(path(hole)));
  const top = deep / 2;
  return {
    face: new THREE.ShapeGeometry(shape).translate(0, 0, top),
    rim: THREE.mergeGeometries(loops.map(p => wall(p, [0, top], [rim, top - rim * 0.7]))),
    side: THREE.mergeGeometries(loops.map(p => wall(p, [rim, top - rim * 0.7], [rim, -top]))),
  };
}
// a wall that follows an outline. It starts so many metres outside of it (out) at the depth z, and ends at out2 and z2
function wall(points, [out, z], [out2, z2]) {
  const n = points.length,
    pos = [],
    nor = [],
    uv = [],
    idx = [],
    away = i => {
      const [a, b] = [points[(i + n) % n], points[(i + 1) % n]],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / long, (a[0] - b[0]) / long]; // the way out of the letter, across this edge
    },
    slope = Math.hypot(z - z2, out2 - out);
  for (let i = 0; i < n; i++) {
    const before = away(i - 1),
      after = away(i),
      even = before[0] * after[0] + before[1] * after[1], // 1: straight on, 0: a square corner
      half = Math.max(0.45, Math.sqrt(Math.max(0, (1 + even) / 2))),
      mean = [before[0] + after[0], before[1] + after[1]].map(v => v / 2 / half / half);
    for (const face of even > 0.6 ? [mean, mean] : [before, after])
      for (const [far, deep] of [
        [out, z],
        [out2, z2],
      ]) {
        pos.push(points[i][0] + mean[0] * far, points[i][1] + mean[1] * far, deep);
        nor.push((face[0] * (z - z2)) / slope, (face[1] * (z - z2)) / slope, (out2 - out) / slope);
        uv.push(0, 0);
      }
    const a = i * 4 + 2, // the second pair of this corner, and the first pair of the next one
      b = ((i + 1) % n) * 4;
    idx.push(a, a + 1, b + 1, a, b + 1, b);
  }
  return shapeOf(pos, uv, idx, nor);
}
