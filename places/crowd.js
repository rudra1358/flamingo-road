/*
  crowd.js: many copies of one thing, each with a place of its own that changes all the time: gulls, boats on the water,
  the legs of camels. (Things that stand still are for kit.scatter.)
*/
import * as THREE from '../three.module.min.js';
import { melt } from '../phone.js';

/*
  parts    [[shape, material], ...]. On a phone they become one or two shapes, see phone.js
  tints    a colour [r, g, b] for each copy, or nothing
  Gives back put(i, matrix): copy i stands there from now on. put.show(yes) hides all of them, or shows them again
*/
export function crowd(kit, parts, many, { shadow = false, tints } = {}) {
  const pieces = kit.stack
    ? Object.entries(melt(parts, kit.stack))
        .filter(([, shape]) => shape)
        .map(([name, shape]) => [shape, kit.stack[name]])
    : parts;
  const colours = tints && new THREE.InstancedBufferAttribute(new Float32Array(tints.flat()), 3);
  const meshes = pieces.map(([shape, material]) => {
    const m = new THREE.InstancedMesh(shape, material, many);
    m.frustumCulled = false;
    m.castShadow = shadow;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (colours) m.instanceColor = colours;
    kit.group.add(m);
    return m;
  });
  const put = (i, matrix) => {
    for (const m of meshes) {
      m.setMatrixAt(i, matrix);
      m.instanceMatrix.needsUpdate = true;
    }
  };
  put.show = yes => {
    for (const m of meshes) m.visible = yes;
  };
  return put;
}
