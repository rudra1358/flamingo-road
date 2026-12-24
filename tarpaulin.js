/*
  tarpaulin.js: the load of a truck under its cover: a skin of cloth, pulled down by ropes, with bulges where the goods
  push from below. Its top is flat enough to ride on, 3 m above the road.

  The skin is stretched over ribs that lie across the truck, one behind the other. Every rib runs from the lower edge on
  the right over the top to the lower edge on the left. At both ends of the truck the cloth hangs down as well.
*/
import * as THREE from './three.module.min.js';
import { V, canvas } from './shapes.js';
import { onPhone, photo, shared } from './kit.js';
import { bumps, dice, join, mesh, pipe, sprinkled } from './parts.js';
import { shell } from './bodywork.js';
import { rect } from './paintwork.js';
import { TAU, lerp, smooth } from './sums.js';

const TOP = 3,
  HALF = 1.162, // half its width
  FROM = 0.03, // it reaches from here ...
  TO = 7.36, // ... to here
  CAB = 5.6, // from here on it lies over the cab
  ROPES = [0.42, 1.3, 2.18, 3.06, 3.94, 4.82, 5.7, 6.58], // here they cross its edge
  FALL = [0.04, 0.12, 0.3, 0.6], // the ends hang down in these steps, over the upper edge of the tail board
  TILE = 2.2; // metres of cloth in one picture

// the height of its lower edge
const hem = x => (x < CAB ? 2.3 : 2.46);
// how strongly a rope pulls at the edge: 1 right below it, 0 between two of them
const pulled = x => ROPES.reduce((sum, rope) => sum + Math.exp(-(((x - rope) / 0.09) ** 2)), 0);
// how far the goods push the cloth out. x: along the truck, s: along the rib
const bulge = (x, s) =>
  0.045 * (bumps(x * 1.7, s * 1.7, 1) - 0.5) +
  0.026 * (bumps(x * 4.6, s * 4.6, 2) - 0.5) +
  0.014 * (bumps(x * 9, s * 9, 3) - 0.5);

// ------------------------------------------------------------------ the shape
// a rib that nobody pulls at: [distance from the middle, 0 at the lower edge to 1 on top]
function straightRib() {
  const flat = onPhone() ? 6 : 16, // pieces across the top
    right = [
      [HALF, 0],
      [HALF, 0.35],
      [HALF - 0.005, 0.72],
      [HALF - 0.035, 0.9],
      [HALF - 0.12, 0.985],
    ],
    top = [];
  for (let i = 1; i < flat; i++) top.push([(HALF - 0.12) * (1 - (2 * i) / flat), 1]);
  return [...right, ...top, ...right.reverse().map(([z, k]) => [-z, k])];
}
function ribAt(x, straight) {
  const pull = pulled(x);
  return straight.map(([z, k]) => {
    const side = Math.sign(z),
      out = bulge(x, z + side * (1 - k) * 0.7);
    if (k === 1) return [x, TOP - 0.012 + out, z];
    const low = hem(x) + 0.05 * pull + 0.05 * (bumps(x * 2.1, z) - 0.5),
      slack = 0.02 - 0.05 * pull * (1 - k * 0.6);
    return [x, lerp(low, TOP - 0.012, k) - 0.02 * (1 - k), z + side * (out + slack)];
  });
}
// the last rib at an end has sunk down to the height y and moved out to x. way: 1 in front, -1 behind
function fallenRib(rib, x, y, way) {
  return rib.map(([, high, z]) => {
    if (high <= y) return [x + way * 0.02, high, z];
    const out = 0.012 + bulge(y * 3 + 7, z) - 0.03 * pulled((z + 1.2) * 1.9);
    return [x + way * out, y, z * 0.992];
  });
}
export function tarpaulin(colour) {
  const straight = straightRib(),
    many = onPhone() ? 16 : 40,
    rows = [],
    first = FROM + 0.1, // the edges at both ends are round
    last = TO - 0.1,
    bow = down => (down < 0.1 ? 0.03 : 0);
  for (const down of [...FALL].reverse())
    rows.push(fallenRib(ribAt(first, straight), FROM + bow(down), TOP - down, -1));
  for (let i = 0; i <= many; i++) rows.push(ribAt(lerp(first, last, i / many), straight));
  for (const down of FALL) rows.push(fallenRib(ribAt(last, straight), TO - bow(down), TOP - down, 1));
  const shape = shell(rows, 1.1),
    shade = p => 1 - 0.38 * smooth(2.7, 2.3, p.y);
  spread(shape);
  return mesh(join([[shape, { colour, rough: 0.8, shade }]]), cloth());
}
// lay the picture over the edges without a break
function spread(shape) {
  const p = shape.attributes.position,
    n = shape.attributes.normal,
    uv = shape.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const down = TOP - p.getY(i),
      atEnd = Math.abs(n.getX(i)) > 0.75,
      x = p.getX(i) - (atEnd ? down : 0),
      z = p.getZ(i) + (atEnd ? 0 : Math.sign(p.getZ(i)) * down);
    uv.setXY(i, x / TILE, z / TILE);
  }
}
/*
  Seen from the air, a rope is thinner than one point of the picture. If one side of it were bright and the other dark,
  it would break up into dashes that flicker. So on top of the load the light falls on it as on the cloth below it.
*/
function litFromAbove(rope) {
  const { position, normal } = rope.attributes,
    round = onPhone() ? 0 : 0.35, // how much of its roundness is left: on laptops one sees it from close by
    way = V(0, 0, 0);
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < TOP - 0.05) continue;
    way.fromBufferAttribute(normal, i).multiplyScalar(round);
    way.y += 1 - round;
    way.normalize();
    normal.setXYZ(i, way.x, way.y, way.z);
  }
  return rope;
}
// the ropes run from hook to hook, crosswise over the top. At the tail they end at the edge of the cloth
export function ropes() {
  const list = [],
    side = HALF + 0.01,
    rope = (...line) => list.push(litFromAbove(pipe(line, 0.012, onPhone() ? 3 : 5, false)));
  ROPES.forEach((x, i) => {
    const next = ROPES[i + 1] ?? x;
    for (const s of [-1, 1]) {
      const over = [next, TOP + 0.004, -s * (side - 0.11)];
      rope(
        [x, hem(x) - 0.12, s * side],
        [x, 2.86, s * (side - 0.005)],
        [x, TOP + 0.004, s * (side - 0.11)],
        over,
      );
    }
  });
  for (const z of [-0.72, 0, 0.72]) rope([0, 2.41, z], [-0.002, 2.9, z], [0.13, TOP + 0.008, z]);
  return list;
}

// ------------------------------------------------------------------ the cloth
const cloth = () =>
  shared('tarpaulin', () => {
    const material = new THREE.MeshStandardMaterial({
      map: clothPicture(),
      vertexColors: true,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    if (!onPhone()) {
      material.normalMap = photo('rock_grey_normal.webp', { data: true }); // creased like paper
      material.normalScale.set(0.22, 0.22);
    }
    return sprinkled(material, 0.35);
  });
const SIZE = 512;
/*
  White cloth: faint lines in a square pattern from the time when it lay folded, soft waves, creases, a seam and stains.
  The colour comes from the shape.
*/
function clothPicture() {
  const draw = g => {
    const r = dice(3),
      any = () => r(0, SIZE);
    rect(g, 0, 0, SIZE, SIZE, '#dadada');
    for (let i = 0; i < 36; i++)
      crease(g, any(), any(), r(90, 260), r(0, TAU), r(-50, 50), r(12, 34), r(0.03, 0.07));
    for (let i = 0; i < 4; i++)
      for (const turn of [0, TAU / 4])
        crease(g, i * 128 + r(20, 40), i * 128 + r(20, 40), SIZE, turn, r(-9, 9), 5, 0.1);
    for (let i = 0; i < 40; i++)
      crease(g, any(), any(), r(20, 110), r(0, TAU), r(-20, 20), r(2, 5), r(0.05, 0.13));
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '90,76,56' : '235,232,222'},${r(0.03, 0.12)})`;
      g.beginPath();
      g.ellipse(r(40, SIZE - 40), r(40, SIZE - 40), r(8, 40), r(8, 30), r(0, 3), 0, TAU);
      g.fill();
    }
    // the seam: a shadow, a bright hem, stitches
    rect(g, 0, 120, SIZE, 122.5, 'rgba(20,20,18,.30)');
    rect(g, 0, 123, SIZE, 130, 'rgba(255,255,255,.22)');
    for (let x = 2; x < SIZE; x += 9) rect(g, x, 126, x + 5, 127.5, 'rgba(20,20,18,.35)');
  };
  return canvas(SIZE, SIZE, draw, { repeat: [1, 1] });
}
// a crease has a dark and a light side. It is drawn nine times, so that the picture can be repeated without an edge
function crease(g, x, y, long, turn, bow, wide, strength) {
  const to = [x + Math.cos(turn) * long, y + Math.sin(turn) * long],
    bend = [(x + to[0]) / 2 - Math.sin(turn) * bow, (y + to[1]) / 2 + Math.cos(turn) * bow];
  g.lineWidth = wide;
  for (const [side, colour] of [
    [wide * 0.6, '20,20,18'],
    [-wide * 0.6, '255,255,255'],
  ]) {
    g.strokeStyle = `rgba(${colour},${strength})`;
    for (const ox of [0, SIZE, -SIZE])
      for (const oy of [0, SIZE, -SIZE]) {
        const [dx, dy] = [ox + side, oy + side];
        g.beginPath();
        g.moveTo(x + dx, y + dy);
        g.quadraticCurveTo(bend[0] + dx, bend[1] + dy, to[0] + dx, to[1] + dy);
        g.stroke();
      }
  }
}
