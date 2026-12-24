/*
  coast_tools.js: small tools for building the palm coast (see coast.js). The pavilion of the salt desert uses them too.

    spots    things that have a fixed place on the map, sorted for kit.scatter
    dress    lays a photograph over a shape in its real size, and gives every corner a colour
    grimy    a shade for dress(): dirty at the foot, spotted all over
    slab     a flat piece with four corners, cut into small squares so that it can be shaded
    glue     many dressed shapes become one
*/
import * as THREE from '../three.module.min.js';
import { V } from '../shapes.js';
import { bumps } from '../parts.js';
import { smooth } from '../sums.js';

export const LONG = 760; // metres. After that the coast begins again. (Fast riders get that far, see STAY in run.js)

/*
  list: [{ x, z, turn, ... }], see "where" in kit.js. The land is cut into patches of "every" metres, and each thing goes
  into the patch it stands on. So only the things nearby are drawn, not the whole coast
*/
export function spots(list, every = 20) {
  const patches = Array.from({ length: LONG / every }, () => []);
  for (const spot of list) {
    const x = ((spot.x % LONG) + LONG) % LONG,
      k = Math.floor(x / every);
    patches[k].push({ ...spot, x: x - k * every });
  }
  return {
    every,
    per: Math.max(...patches.map(p => p.length)),
    where: (k, dice, i) => patches[((k % patches.length) + patches.length) % patches.length][i] || null,
  };
}

const P = V(0, 0, 0),
  N = V(0, 0, 0),
  C = new THREE.Color();
// size: how many metres the photograph shows. shade(p, n): how much light is left at the point p of the shape, which faces n.
// The photograph is laid on from the side that the surface faces most
export function dress(shape, colour, { size = 2, shade = () => 1, keep = false } = {}) {
  const g = shape.index ? shape.toNonIndexed() : shape,
    { position, normal } = g.attributes,
    uv = [],
    colours = [];
  for (const name of Object.keys(g.attributes))
    if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
  for (let i = 0; i < position.count; i++) {
    P.fromBufferAttribute(position, i);
    N.fromBufferAttribute(normal, i);
    const x = Math.abs(N.x),
      y = Math.abs(N.y),
      z = Math.abs(N.z);
    if (y > x && y > z) uv.push(P.x / size, P.z / size);
    else if (x > z) uv.push(P.z / size, P.y / size);
    else uv.push(P.x / size, P.y / size);
    const k = shade(P, N);
    C.set(colour).multiplyScalar(k);
    colours.push(C.r, C.g, C.b);
  }
  if (!keep) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); // keep: it has a picture of its own
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return g;
}
export const glue = list => THREE.mergeGeometries(list);

// foot: where the ground is. Rain splashes dirt onto the lowest half metre, and nothing is evenly clean
export const grimy =
  (foot = 0, much = 0.45) =>
  p =>
    (1 - much * smooth(foot + 0.8, foot, p.y)) *
    (0.84 + 0.26 * bumps(p.x * 0.9 + p.z, p.y * 1.4 + p.z * 0.6));

// corners a, b, c, d: [x, y, z], against the clock when seen from the front. a to b is its lower edge
export function slab(a, b, c, d, wide = 1, high = 1) {
  const g = new THREE.PlaneGeometry(1, 1, wide, high),
    p = g.attributes.position,
    [A, B, D, E] = [a, b, c, d].map(q => V(...q)),
    low = V(0, 0, 0),
    top = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5,
      v = p.getY(i) + 0.5;
    low.lerpVectors(A, B, u);
    top.lerpVectors(E, D, u);
    low.lerp(top, v);
    p.setXYZ(i, low.x, low.y, low.z);
  }
  g.computeVertexNormals();
  return g;
}
