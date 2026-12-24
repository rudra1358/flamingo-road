/*
  snow_rock.js: bare rock with snow on everything that is not too steep.

    freshSnow    the material for all snow that lies on things
    snowyRock    colours a shape: rock where it is steep, snow where it is flat
*/
import * as THREE from '../three.module.min.js';
import { photo, shared } from '../kit.js';
import { patch } from '../shapes.js';
import { smooth } from '../sums.js';

// Fresh snow, the same everywhere. The photograph was taken in the shade, so it is made brighter and warmer
export const freshSnow = () =>
  shared('fresh snow', () => {
    const snow = new THREE.MeshStandardMaterial({ map: photo('snow_color.webp'), roughness: 0.92 });
    snow.color.setRGB(1.24, 1.07, 0.98);
    return snow;
  });

/*
  from, to: how far up a face has to look for the first and for the last bit of rock to be covered (1: straight up)
  size: metres that the photograph of the rock covers. Gives back parts, [[shape, material], ...]
*/
export function snowyRock(kit, g, { from = 0.6, to = 0.76, size = 16 } = {}) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    uv = new Float32Array(p.count * 2),
    covered = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      ragged = 0.13 * Math.sin(x * 1.3 + z * 0.8) + 0.1 * Math.sin(x * 0.5 - y);
    covered[i] = smooth(from, to, n.getY(i) + ragged);
    uv.set([(x + z * 0.6) / size, (y + z * 0.3) / size], i * 2);
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return kit.phone ? inTwoParts(g, covered) : [[g, mixedRock(g, covered)]];
}
// laptops: every point decides. Snow stays where the photograph is bright, on ledges, and not in the dark cracks
function mixedRock(g, covered) {
  g.setAttribute('aSnow', new THREE.BufferAttribute(covered, 1));
  return patch(
    new THREE.MeshStandardMaterial({ map: photo('rock_grey_color.webp'), roughness: 0.95 }),
    {},
    [
      ['#include <common>', 'attribute float aSnow; varying float vSnow;'],
      ['#include <begin_vertex>', 'vSnow = aSnow;'],
    ],
    [
      ['#include <common>', 'varying float vSnow;'],
      [
        '#include <map_fragment>',
        `{ float wide = texture2D(map, vMapUv * .23 + .4).g, snow = smoothstep(.40, .54, vSnow * .8 + (diffuseColor.g - .27) * 1.1 + (wide - .27) * 1.3 + .06);
          diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.78, .84, .95), vec3(.88, .91, .95), snow); }`,
      ],
    ],
  );
}
// phones: every triangle is one or the other. A steep one is never snow, even if two of its corners are on flat ground
function inTwoParts(g, covered) {
  const rock = [],
    snow = [],
    at = g.attributes.position,
    face = new THREE.Triangle(),
    up = new THREE.Vector3();
  for (let i = 0; i < g.index.count; i += 3) {
    const corner = [0, 1, 2].map(k => g.index.getX(i + k));
    face.setFromAttributeAndIndices(at, ...corner).getNormal(up);
    const white = Math.abs(up.y) > 0.75 && corner.reduce((sum, c) => sum + covered[c], 0) > 1.26;
    (white ? snow : rock).push(...corner);
  }
  const stone = new THREE.MeshStandardMaterial({
    map: photo('rock_grey_color.webp'),
    color: 0xc0c4d0,
    roughness: 0.95,
  });
  return [
    [g.clone().setIndex(rock), stone],
    [g.clone().setIndex(snow), freshSnow()],
  ];
}
