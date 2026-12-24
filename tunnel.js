/*
  tunnel.js: the way out of one place and into the next.

  A mountain lies across the road (ridge.js), and the road goes through it. While you are inside, nobody can see the
  world outside, so that is when stages.js swaps everything: sky, light, ground, houses, trees. Until that is done,
  the far end of the tunnel is nothing but bright light, as it would be if you came out of the dark.
*/
import * as THREE from './three.module.min.js';
import { AIR, dusty } from './air.js';
import { box, canvas, fine, Merge } from './shapes.js';
import { surface } from './kit.js';
import { hash, lerp, smooth } from './sums.js';
import { melted, poster, veil } from './phone.js';

const WIDE = 6.2,
  WALL = 3.1,
  TOP = 7.5; // half the width; where the arch begins; its highest point
const LAMPS = { every: 10, height: 6.5, side: 2.2 };
export const IN_SIGHT = 62; // so many metres before the end of the tunnel the light there begins to fade away

// the outline of the arch, from the ground on one side to the ground on the other: [z, y]
function arch(w = WIDE, wall = WALL, top = TOP, n = 22) {
  const out = [
    [-w, -0.3],
    [-w, 0.6],
    [-w, 1.9],
    [-w, wall],
  ];
  for (let i = 1; i < n; i++) {
    const a = (Math.PI * i) / n;
    out.push([-Math.cos(a) * w, wall + Math.sin(a) * (top - wall)]);
  }
  return [...out, [w, wall], [w, 1.9], [w, 0.6], [w, -0.3]];
}

export class Tunnel {
  // stack: only on phones, the pile of photographs that all places share (see phone.js)
  constructor(long, stack) {
    this.long = long;
    fine.by = stack ? 0.6 : 1;
    this.group = new THREE.Group();
    this.group.visible = false;
    const concrete = surface('concrete', { relief: 1.2 }),
      stone = dusty(surface('sandstone_blocks', { relief: 1.6 }));
    concrete.side = THREE.BackSide;
    concrete.color.set(0xcfc6b8);
    stone.color.set(0xd8cdbd);
    const tiles = new THREE.MeshPhysicalMaterial({
      map: this.tilePicture(),
      roughness: 0.28,
      clearcoat: 0.4,
      clearcoatRoughness: 0.25,
      side: THREE.BackSide,
    });
    this.group.add(this.tube(concrete, tiles));
    this.portal(stone).into(this.group);

    const bits = new Merge(),
      kerb = surface('concrete', { relief: 0.8 }),
      dark = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.6, metalness: 0.4 }),
      glow = (this.glow = new THREE.MeshBasicMaterial({ color: 0xffffff }));
    for (const s of [-1, 1]) {
      for (let x = 0; x < long; x += 10)
        bits.add(
          kerb,
          box(x, x + 9.98, -0.2, 0.3, WIDE - 4.55, 0.05).translate(0, 0, (s * (WIDE + 4.55)) / 2),
        );
      for (let x = 0; x < long; x += 6) {
        bits.add(dark, box(x, x + 6, 3.32, 3.44, 0.28, 0.02).translate(0, 0, s * (WIDE - 0.16)));
      } // a tray with cables
      for (const y of [3.49, 3.53])
        bits.add(
          dark,
          new THREE.CylinderGeometry(0.035, 0.035, long, 6, 24)
            .rotateZ(Math.PI / 2)
            .translate(long / 2, y, s * (WIDE - 0.1 - (y - 3.4))),
        );
    }
    // lamps, one on the left, the next on the right. The light they give is worked out in air.js
    for (let k = 0; k * LAMPS.every < long; k++) {
      const z = k % 2 ? LAMPS.side : -LAMPS.side,
        x = k * LAMPS.every;
      bits.add(
        dark,
        box(x - 0.75, x + 0.75, LAMPS.height + 0.03, LAMPS.height + 0.16, 0.42, 0.03).translate(0, 0, z),
        new THREE.CylinderGeometry(0.02, 0.02, 0.8, 5).translate(x, LAMPS.height + 0.5, z),
      );
      bits.add(
        glow,
        box(x - 0.68, x + 0.68, LAMPS.height - 0.02, LAMPS.height + 0.05, 0.34, 0.02).translate(0, 0, z),
      );
    }
    bits.into(this.group);
    fine.by = 1;
    if (stack) {
      const walls = melted(this.group, stack, false);
      this.group.clear();
      for (const part of [...walls.children]) {
        part.frustumCulled = false;
        this.group.add(part);
      }
    }
    this.phone = !!stack;

    // the bright end, and the light that spills in from it
    this.end = new THREE.Mesh(
      new THREE.PlaneGeometry(WIDE * 2 + 0.4, TOP + 0.6)
        .rotateY(-Math.PI / 2)
        .translate(long - 0.4, TOP / 2, 0),
      stack
        ? veil()
        : new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }),
    );
    this.end.renderOrder = 30;
    this.group.add(this.end);
    this.sign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.4, 1.25).rotateY(-Math.PI / 2).translate(-0.84, 9.72, 0),
      stack ? poster() : new THREE.MeshStandardMaterial({ roughness: 0.6 }),
    );
    this.group.add(this.sign);
    this.signs = new Map();
  }

  tube(concrete, tiles) {
    const out = arch(),
      n = out.length,
      along = Math.round(this.long / 3),
      group = new THREE.Group();
    const sheet = (from, to, material, size) => {
      const pos = [],
        uv = [],
        idx = [];
      let walk = 0;
      const reach = [0];
      for (let i = 1; i < n; i++)
        reach.push((walk += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1])));
      for (let k = 0; k <= along; k++)
        for (let i = from; i <= to; i++) {
          const x = (k / along) * this.long;
          pos.push(x, out[i][1], out[i][0]);
          uv.push(x / size[0], (material === tiles ? out[i][1] - 0.3 : reach[i]) / size[1]);
        }
      const m = to - from + 1;
      for (let k = 0; k < along; k++)
        for (let i = 0; i < m - 1; i++) {
          const a = k * m + i,
            b = a + m;
          idx.push(a, a + 1, b, a + 1, b + 1, b);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, material);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      group.add(mesh);
    };
    sheet(0, 3, tiles, [2.8, 2.8]);
    sheet(3, n - 4, concrete, [4, 4]);
    sheet(n - 4, n - 1, tiles, [2.8, 2.8]);
    // hoops of thicker concrete, every ten metres
    const outer = arch(WIDE - 0.01, WALL, TOP - 0.01).slice(3, n - 3),
      inner = arch(WIDE - 0.18, WALL, TOP - 0.2).slice(3, n - 3),
      pos = [],
      uv = [],
      idx = [];
    for (let x = 5; x < this.long; x += 10)
      for (const [front, back, x0, x1] of [
        [outer, inner, x, x],
        [inner, inner, x, x + 0.5],
        [inner, outer, x + 0.5, x + 0.5],
      ]) {
        const at = pos.length / 3;
        front.forEach((q, i) => {
          const p = back[i];
          pos.push(x0, q[1], q[0], x1, p[1], p[0]);
          uv.push(i / 4, 0, i / 4, 0.12);
        });
        for (let i = 0; i < front.length - 1; i++) {
          const a = at + i * 2;
          idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const hoops = new THREE.Mesh(g, concrete);
    hoops.frustumCulled = false;
    group.add(hoops);
    return group;
  }
  // cream tiles with a coloured band, and years of dirt on them
  tilePicture() {
    return canvas(
      512,
      512,
      (g, w) => {
        g.fillStyle = '#d9d2c0';
        g.fillRect(0, 0, w, w);
        const n = 14,
          s = w / n;
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            const l = 80 + hash(i * 17 + j) * 9,
              band = j === 2 || j === 3;
            g.fillStyle = band ? `hsl(${j === 2 ? 12 : 184} 52% ${l * 0.52}%)` : `hsl(42 24% ${l}%)`;
            g.fillRect(i * s + 1, j * s + 1, s - 2, s - 2);
            g.fillStyle = 'rgba(255,255,255,.16)';
            g.fillRect(i * s + 2, j * s + 2, s - 4, 2);
          }
        for (let i = 0; i < 90; i++) {
          const x = hash(i + 3) * w,
            l = 60 + hash(i + 9) * 300,
            a = g.createLinearGradient(0, 0, 0, l);
          a.addColorStop(0, 'rgba(50,40,30,.16)');
          a.addColorStop(1, 'rgba(50,40,30,0)');
          g.fillStyle = a;
          g.fillRect(x, 0, 2 + hash(i + 5) * 12, l);
        }
        const a = g.createLinearGradient(0, w, 0, w * 0.72);
        a.addColorStop(0, 'rgba(45,38,30,.75)');
        a.addColorStop(1, 'rgba(45,38,30,0)');
        g.fillStyle = a;
        g.fillRect(0, 0, w, w);
      },
      { repeat: [1, 1] },
    );
  }

  // the stone front: a wall with an arch in it, a ring of wedge-shaped stones, two pillars and a ledge on top
  portal(stone) {
    const m = new Merge(),
      hole = arch(WIDE - 0.02, WALL, TOP),
      s = new THREE.Shape();
    s.moveTo(-15, -1.5);
    s.lineTo(-15, 4.6);
    s.lineTo(-12, 7.6);
    s.lineTo(-10.2, 7.6);
    s.lineTo(-10.2, 11);
    s.lineTo(10.2, 11);
    s.lineTo(10.2, 7.6);
    s.lineTo(12, 7.6);
    s.lineTo(15, 4.6);
    s.lineTo(15, -1.5);
    s.lineTo(WIDE, -1.5);
    for (const [z, y] of [...hole].reverse()) s.lineTo(z, y);
    s.lineTo(-WIDE, -1.5);
    const lay = g => {
      const p = g.attributes.position,
        uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getZ(i) + p.getX(i)) / 4, p.getY(i) / 4);
      return g;
    };
    m.add(
      stone,
      lay(
        new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false })
          .rotateY(-Math.PI / 2)
          .translate(0.62, 0, 0),
      ),
    );
    for (let i = 3, k = 0; i < hole.length - 4; i++, k++) {
      // the wedge-shaped stones
      const mid = [(hole[i][0] + hole[i + 1][0]) / 2, (hole[i][1] + hole[i + 1][1]) / 2],
        out = q => {
          const d = [q[0], (q[1] - WALL * 0.6) * 1.1],
            l = Math.hypot(...d),
            big = Math.abs(mid[0]) < 0.6 ? 1.35 : k % 2 ? 0.95 : 0.82;
          return [q[0] + (d[0] / l) * big, q[1] + (d[1] / l) * big];
        },
        shrink = q => [lerp(q[0], mid[0], 0.03), lerp(q[1], mid[1], 0.03)];
      const p = [shrink(hole[i]), shrink(hole[i + 1]), out(shrink(hole[i + 1])), out(shrink(hole[i]))];
      m.add(
        stone,
        lay(
          new THREE.ExtrudeGeometry(new THREE.Shape(p.map(q => new THREE.Vector2(...q))), {
            depth: 0.22,
            bevelEnabled: true,
            bevelSize: 0.03,
            bevelThickness: 0.03,
            bevelSegments: 1,
          })
            .rotateY(-Math.PI / 2)
            .translate(-0.58, 0, 0),
        ),
      );
    }
    for (const q of [-1, 1])
      m.add(
        stone,
        lay(box(-1.05, 0.4, -1.5, 10.6, 1.5, 0.06).translate(0, 0, q * 9.2)),
        lay(box(-1.2, 0.5, 10.6, 11.7, 1.9, 0.06).translate(0, 0, q * 9.2)),
      );
    m.add(stone, lay(box(-0.95, 0.8, 11, 11.35, 21, 0.06)), lay(box(-0.72, 0.6, 11.35, 11.9, 20.4, 0.06)));
    return m;
  }

  // the name of the next place, above the arch
  nameplate(name) {
    if (!this.signs.has(name))
      this.signs.set(
        name,
        canvas(1024, 172, (g, w, h) => {
          g.fillStyle = '#1d3b35';
          g.fillRect(0, 0, w, h);
          g.strokeStyle = '#ead9ae';
          g.lineWidth = 6;
          g.strokeRect(12, 12, w - 24, h - 24);
          g.fillStyle = '#f1e3bd';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          let px = 104;
          do g.font = `700 ${px}px Hind, "Trebuchet MS", sans-serif`;
          while (g.measureText(name.toUpperCase()).width > w - 90 && (px -= 4) > 20);
          g.fillText(name.toUpperCase(), w / 2, h / 2 + 6);
        }),
      );
    return this.signs.get(name);
  }

  // where it is. hole: from run.js, or null when there is none nearby; ox: the origin of the scene
  dig(hole, ox) {
    this.group.visible = !!hole;
    this.group.position.x = hole ? hole.from - ox : 0;
    const from = hole ? hole.from - ox : 1e6,
      to = hole ? hole.to - ox : 1e6;
    AIR.uCave.value.set(from, to, WIDE + 0.3, TOP + 0.6);
  }
  // its light. camera: how far along the road the camera is; name: of the place behind it; expose: how bright the
  // picture is made. Gives back how much we are inside: 0 ... 1
  update(hole, ox, camera, name, expose) {
    if (!hole) {
      AIR.uCeilingLight.value.setRGB(0, 0, 0);
      return 0;
    }
    if (this.name !== name) {
      const { material } = this.sign,
        picture = this.nameplate(name);
      this.name = name;
      if (this.phone) material.uniforms.uMap.value = picture;
      else {
        material.map = picture;
        material.needsUpdate = true;
      }
    }
    const lit = 1 / expose;
    AIR.uCeiling.value.set(
      LAMPS.every,
      (hole.from - ox + AIR.uOrigin.value) % (LAMPS.every * 2),
      LAMPS.height,
      LAMPS.side,
    );
    AIR.uCeilingLight.value.setRGB(62 * lit, 47 * lit, 29 * lit);
    AIR.uCaveLight.value.setRGB(0.52 * lit, 0.45 * lit, 0.38 * lit);
    if (!this.phone) this.glow.color.setRGB(9 * lit, 7.4 * lit, 5.2 * lit);
    const left = hole.to - camera,
      m = this.end.material,
      much = smooth(14, IN_SIGHT, left);
    this.end.visible = much > 0;
    if (this.phone) m.uniforms.uVeil.value.set(...AIR.uHaze.value.toArray().map(v => v * 1.6), much);
    else {
      m.color.copy(AIR.uHaze.value).multiplyScalar(1.6);
      m.opacity = much;
    }
    return smooth(0, 9, camera - hole.from) * smooth(0, 9, left);
  }
}
