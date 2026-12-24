/*
  plainer.js: less work for phones. A truck 100 metres away is as big as a fingernail, but the graphics chip would
  still have to walk through all of its 4,000 triangles.

  So every model gets three lists of triangles: one for near, one for further away and one for far away. In the two
  shorter ones all points inside the same little cube have become one point, and triangles that shrank to a line are
  left out. The points themselves stay where they are, only the list becomes shorter.

  Some pieces of a model would vanish that way, or lose their shape: a pole is thinner than a cube. Such a piece gets
  smaller cubes, and if those do not help either, it stays as it is.
*/
const CUBES = [0.075, 0.15, 0.3]; // how wide a little cube is, in metres
const LISTS = [
  { from: 45, cube: 1 }, // from 45 metres on, cubes of 15 cm
  { from: 110, cube: 2 },
];
const SHADOW = 14; // metres. Further away than this, a shadow is thrown by the second list

// Give a melted model (see phone.js) its two shorter lists. They are put behind the full one.
// rest() is a short pause, because this is a lot of work
export async function makePlainer(model, rest) {
  const parts = [];
  model.traverse(part => part.isMesh && parts.push(part));
  for (const { geometry } of parts) {
    const { solid } = geometry.userData, // up to here everything is thick enough to throw a shadow
      full = geometry.index.array,
      glow = geometry.attributes.aSurf,
      all = Array.from(full),
      lists = [{ start: 0, solid, count: all.length }],
      { of, long } = pieces(geometry),
      ways = [];
    await rest();
    for (const cube of CUBES) {
      ways.push(shrink(geometry, of, long.length, cube));
      await rest();
    }
    for (const { cube } of LISTS) {
      // the biggest cubes that every piece can stand
      const way = long.map((_, k) => ways.slice(0, cube + 1).findLast(w => w.loss[k] < 0.5)),
        start = all.length;
      let thick = 0;
      for (let i = 0; i < full.length; i += 3) {
        const k = of[full[i]],
          w = way[k];
        // shrunk to a line, or a piece as small as a screw. But lamps are seen from far away
        if (w ? w.gone[i / 3] : long[k] < CUBES[cube] * 2 && glow.getY(full[i]) < 0.1) continue;
        for (let j = i; j < i + 3; j++) all.push(w ? w.stands[full[j]] : full[j]);
        if (i < solid) thick += 3;
      }
      lists.push({ start, solid: thick, count: all.length - start });
      await rest();
    }
    geometry.setIndex(all);
    geometry.userData.lists = lists;
  }
}

// Just before a part is drawn, it picks the list that fits its distance. copy: a copy of a model that has such lists
export function pickLists(copy) {
  copy.traverse(part => {
    const { geometry } = part,
      lists = geometry && geometry.userData.lists;
    if (!lists) return;
    const away = camera => part.matrixWorld.elements[12] - camera.position.x;
    part.onBeforeRender = (renderer, scene, camera) => {
      const { start, count } = lists[1 + LISTS.findLastIndex(({ from }) => away(camera) > from)];
      geometry.setDrawRange(start, count);
    };
    part.onBeforeShadow = (renderer, object, camera) => {
      const { start, solid } = lists[away(camera) > SHADOW ? 1 : 0];
      geometry.setDrawRange(start, solid);
    };
  });
}

/*
  What happens to a shape when all points in a cube become one?
    stands   for every point, which one stands for it: one near it that faces the same way and wears the same paint
    gone     for every triangle, whether it shrinks to a line
    loss     for every piece, how much of its skin goes with them, from 0 to 1
*/
function shrink({ attributes: { position, aFace, uv, aSurf }, index: { array: list } }, of, many, cube) {
  const home = cubes(position, cube, 1024),
    chosen = new Map(),
    stands = new Int32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const way =
        13 + Math.round(aFace.getX(i)) * 9 + Math.round(aFace.getY(i)) * 3 + Math.round(aFace.getZ(i)),
      paint =
        Math.round(aSurf.getW(i) * 255) * 64 + Math.round(uv.getX(i) * 7) * 8 + Math.round(uv.getY(i) * 7),
      key = home[i] * 1048576 + paint * 27 + way;
    if (!chosen.has(key)) chosen.set(key, i);
    stands[i] = chosen.get(key);
  }
  const gone = new Uint8Array(list.length / 3),
    skin = new Float32Array(many),
    loss = new Float32Array(many);
  for (let i = 0; i < list.length; i += 3) {
    const [a, b, c] = [list[i], list[i + 1], list[i + 2]],
      size = area(position.array, a * 3, b * 3, c * 3);
    skin[of[a]] += size;
    if (home[a] !== home[b] && home[b] !== home[c] && home[a] !== home[c]) continue;
    gone[i / 3] = 1;
    loss[of[a]] += size;
  }
  return { stands, gone, loss: loss.map((lost, k) => lost / (skin[k] || 1)) };
}

// Which triangles hang together? of: the number of the piece that a point belongs to; long: how long each piece is
function pieces({ attributes: { position }, index }) {
  const numbers = new Map(),
    spot = Array.from(cubes(position, 0.001, 131072), k => {
      if (!numbers.has(k)) numbers.set(k, numbers.size);
      return numbers.get(k);
    }),
    next = Int32Array.from(numbers.keys(), (_, i) => i), // from every spot an arrow to another one of the same piece
    end = k => {
      while (next[k] !== k) k = next[k] = next[next[k]];
      return k;
    };
  for (let i = 0; i < index.count; i += 3)
    for (const j of [1, 2]) next[end(spot[index.getX(i + j)])] = end(spot[index.getX(i)]);
  const of = spot.map(end),
    low = new Float32Array(next.length * 3).fill(Infinity),
    high = new Float32Array(next.length * 3).fill(-Infinity);
  for (let i = 0; i < position.count * 3; i++) {
    const k = of[Math.floor(i / 3)] * 3 + (i % 3);
    low[k] = Math.min(low[k], position.array[i]);
    high[k] = Math.max(high[k], position.array[i]);
  }
  const long = Array.from(next, (_, k) =>
    Math.hypot(...[0, 1, 2].map(j => high[k * 3 + j] - low[k * 3 + j])),
  );
  return { of, long };
}

// For every point the number of the little cube it lies in. size: how wide a cube is, many: how many there are in a row
function cubes({ array, count }, size, many) {
  const out = new Float64Array(count),
    at = i => Math.round(array[i] / size) + many / 2;
  for (let i = 0; i < count; i++) out[i] = (at(i * 3) * many + at(i * 3 + 1)) * many + at(i * 3 + 2);
  return out;
}
// how big is the triangle with these three corners?
function area(p, a, b, c) {
  const ux = p[b] - p[a],
    uy = p[b + 1] - p[a + 1],
    uz = p[b + 2] - p[a + 2],
    vx = p[c] - p[a],
    vy = p[c + 1] - p[a + 1],
    vz = p[c + 2] - p[a + 2];
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
}
