/*
  snow_flags.js: strings of small prayer flags, always in the same order: blue, white, red, green, yellow, for sky, air,
  fire, water and earth. They hang between poles beside the road and right across it, and flap in the wind.
*/
import * as THREE from '../three.module.min.js';
import { shared, sway } from '../kit.js';
import { V, canvas, rod, tube } from '../shapes.js';
import { hash } from '../sums.js';
import { place } from './snow_land.js';

const COLOURS = ['#1f56b8', '#eef0ee', '#c8202c', '#1d8a4c', '#f0b414'];

// all five in one picture. Printed from a wood block, washed out, and frayed at the lower edge
const picture = () =>
  canvas(640, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    COLOURS.forEach((colour, n) => {
      const x = n * 128 + 6,
        wide = 116;
      g.fillStyle = colour;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + wide, 0);
      for (let i = 0; i <= 14; i++) g.lineTo(x + wide * (1 - i / 14), h - 4 - 16 * hash(n * 20 + i));
      g.fill();
      g.strokeStyle = g.fillStyle = n === 1 ? 'rgba(40,40,60,.6)' : 'rgba(12,12,30,.42)';
      g.lineWidth = 3;
      g.strokeRect(x + 12, 16, wide - 24, h - 52);
      for (let row = 0; row < 7; row++)
        for (let i = 0; i < 9; i++)
          if ((row < 2 || row > 4 || i < 2 || i > 6) && hash(n * 99 + row * 9 + i) > 0.2)
            g.fillRect(x + 19 + i * 9, 24 + row * 11, 6, 6);
      g.beginPath();
      g.ellipse(x + wide / 2, 62, 15, 12, 0, 0, 7);
      g.fill();
    });
  });

// all of them share the same materials
const cloth = () =>
  shared('prayer flags', () => {
    const material = new THREE.MeshStandardMaterial({
      map: picture(),
      side: THREE.DoubleSide,
      alphaTest: 0.4,
      roughness: 0.85,
    });
    material.color.setRGB(1.15, 1.15, 1.15); // thin cloth lets some light through
    return sway(material, 0.2, true);
  });
const cord = () =>
  shared('cord', () => {
    const material = new THREE.MeshStandardMaterial({ color: 0x3a3330, roughness: 0.9 });
    material.userData.thin = true;
    return material;
  });
const wood = () =>
  shared('flag pole', () => new THREE.MeshStandardMaterial({ color: 0x6b5a4a, roughness: 0.9 }));

/*
  One string of flags from one point to another: [[cord, material], [flags, material]].
  sag: how far it hangs down in the middle; size: how high a flag is
*/
export function stringOfFlags(kit, from, to, { sag = 0.8, size = 0.5, seed = 1 } = {}) {
  const A = V(...from),
    B = V(...to),
    long = A.distanceTo(B),
    n = Math.floor(long / (size * 0.95)),
    at = t =>
      A.clone()
        .lerp(B, t)
        .add(V(0, -4 * sag * t * (1 - t), 0)),
    side = B.clone()
      .sub(A)
      .setY(0)
      .normalize()
      .cross(V(0, 1, 0)),
    [across, down] = kit.phone ? [1, 1] : [2, 3],
    list = [];
  for (let i = 0; i < n; i++) {
    const a = at((i + 0.08) / n),
      b = at((i + 0.92) / n),
      flag = new THREE.PlaneGeometry(1, 1, across, down),
      p = flag.attributes.position,
      uv = flag.attributes.uv,
      loose = [],
      blown = 0.15 + 0.5 * hash(seed * 31 + i),
      high = size * (0.94 + 0.12 * hash(seed * 17 + i));
    for (let k = 0; k < p.count; k++) {
      const t = p.getX(k) + 0.5,
        low = 0.5 - p.getY(k),
        q = a.clone().lerp(b, t);
      q.y -= low * high * (1 - 0.22 * blown);
      q.addScaledVector(side, high * low * low * blown + 0.05 * low * Math.sin(t * 5 + i));
      p.setXYZ(k, q.x, q.y, q.z);
      uv.setX(k, ((i % 5) + 0.05 + 0.9 * uv.getX(k)) / 5);
      loose.push(low * (0.6 + 0.4 * t));
    }
    flag.setAttribute('aLoose', new THREE.Float32BufferAttribute(loose, 1));
    flag.computeVertexNormals();
    list.push(flag);
  }
  const line = [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(t => at(t).toArray());
  return [
    [tube(line, 0.012, kit.phone ? 8 : 20, 3), cord()],
    [THREE.mergeGeometries(list), cloth()],
  ];
}

// Parts of the same material become one part. All of them need the same attributes for that
export function gather(parts) {
  const bags = new Map();
  for (const [shape, material] of parts) bags.set(material, [...(bags.get(material) || []), shape]);
  return [...bags].map(([material, list]) => {
    const corners = list.some(g => !g.index);
    list = list.map(g => {
      if (corners && g.index) g = g.toNonIndexed();
      if (!material.vertexColors) g.deleteAttribute('color');
      return g;
    });
    return [list.length > 1 ? THREE.mergeGeometries(list) : list[0], material];
  });
}

// a bare pole with a tuft of cloth at its top
function pole(kit, x, z, high) {
  return [rod([x, -1.2, z], [x, high, z], 0.075, 0.045, kit.sides(10)), wood()];
}

export async function flags(kit) {
  // right across the road, two strings that cross. Nothing hangs lower than 7 m
  const over = [
    pole(kit, 0, -6.1, 8.9),
    pole(kit, 0, 6.1, 8.9),
    pole(kit, 5, -6.1, 8.7),
    ...stringOfFlags(kit, [0, 8.8, -6.1], [0, 8.8, 6.1], { sag: 0.9, size: 0.6, seed: 1 }),
    ...stringOfFlags(kit, [5, 8.6, -6.1], [0.1, 8.6, 6.1], { sag: 0.75, size: 0.55, seed: 2 }),
  ];
  place(
    kit,
    [186, 342, 404, 566, 780].map(x => ({ x, z: 0, fixed: true })),
    { parts: gather(over), near: 8, far: kit.phone ? 240 : 330 },
  );
  await kit.rest();

  // along the edge on the right, from pole to pole down the hill
  const beside = [
    pole(kit, 0, 0, 4.6),
    pole(kit, 9, 0.6, 4.4),
    ...stringOfFlags(kit, [0, 4.5, 0], [9, 4.3, 0.6], { sag: 1, size: 0.46, seed: 3 }),
    ...stringOfFlags(kit, [9, 4.3, 0.6], [18, 0.4, 3], { sag: 0.5, size: 0.46, seed: 4 }),
    ...stringOfFlags(kit, [0, 4.5, 0], [-8, 0.2, 2.6], { sag: 0.5, size: 0.46, seed: 5 }),
  ];
  place(
    kit,
    [84, 206, 500, 548, 640, 720].map(x => ({ x, z: 6.6, y: -0.1 })),
    { parts: gather(beside), far: kit.phone ? 170 : 260 },
  );
}
