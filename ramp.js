/*
  ramp.js: the way up onto the roofs. Thick planks on a frame of steel, 7 m long and rising evenly to 3 m, with yellow
  arrows painted across them that everybody understands from far away.
*/
import * as THREE from './three.module.min.js';
import { rod } from './shapes.js';
import { onPhone, sides } from './kit.js';
import { dice } from './parts.js';
import { AMBER, Body, Sheet, bar, lens, pair, stick } from './bodywork.js';
import { bolt, chips, points, rect } from './paintwork.js';
import { lerp, smooth } from './sums.js';

const LONG = 7,
  HIGH = 3,
  HALF = 1.1, // half its width
  SLOPE = Math.atan2(HIGH, LONG),
  WAY = Math.hypot(LONG, HIGH), // metres to ride
  PIECE = WAY / 2, // the painted piece of the deck is used twice
  PLANKS = 15; // in each of them

const AREAS = {
  deck: { x: 0, y: 0, px: 266, left: 0, right: PIECE, bottom: -HALF, top: HALF },
  under: { x: 0, y: 700, px: 100, left: 0, right: 1, bottom: 0, top: 1 }, // the dark lower side of the planks
};
const WOOD = ['#6f5c47', '#7d6a54', '#63523f', '#8a7862', '#584a3a'];
// planks across the ramp, seen from above. The arrow lies on them; tyres have worn it away in two tracks
function paintDeck(g) {
  const r = dice(31),
    each = PIECE / PLANKS;
  for (let i = 0; i < PLANKS; i++) {
    const x = i * each;
    rect(g, x, -HALF, x + each, HALF, i === 9 ? '#a58c69' : WOOD[Math.floor(r(0, WOOD.length))]);
  }
  for (const x of [0.15, PIECE / 2 + 0.15]) {
    g.beginPath();
    for (const [a, b] of points('0 -0.92, 0.55 -0.92, 1.42 0, 0.55 0.92, 0 0.92, 0.87 0')) g.lineTo(x + a, b);
    g.closePath();
    g.fillStyle = '#f0b414';
    g.fill();
  }
  for (let i = 0; i < PLANKS; i++) {
    const x = i * each;
    for (let k = 0; k < 30; k++) {
      const at = x + each * r(),
        from = r(-HALF, HALF * 0.8);
      g.strokeStyle = `rgba(${r() < 0.7 ? '28,18,10' : '225,205,170'},${r(0.05, 0.22)})`;
      g.lineWidth = r(0.001, 0.006);
      g.beginPath();
      g.moveTo(at, from);
      g.bezierCurveTo(at + 0.006, from + 0.2, at - 0.006, from + 0.4, at, from + r(0.2, 0.9));
      g.stroke();
    }
    chips(g, r, x + 0.01, -0.85, x + 0.01, 0.85, 16, 0.03);
    for (const s of [-1, 1])
      rect(g, x + 0.02, s * 0.45 - 0.17, x + each - 0.02, s * 0.45 + 0.17, `rgba(48,38,30,${r(0.1, 0.42)})`);
    rect(g, x - 0.007, -HALF, x + 0.007, HALF, '#0a0806');
    rect(g, x + 0.007, -HALF, x + 0.016, HALF, 'rgba(255,240,215,.3)');
    for (const s of [-1, 1]) for (const d of [0.06, 0.19]) bolt(g, x + d, s * 0.98, 0.013, 0);
  }
}

// from metres along the slope and metres above it to metres along the road and height
const tilt = shape => shape.rotateZ(SLOPE);
export function ramp() {
  const sheet = new Sheet('ramp', 1024, AREAS, {
      deck: paintDeck,
      under: g => rect(g, 0, 0, 1, 1, '#2e241b'),
    }),
    // hardly any dust: everybody has to see the arrows
    body = new Body(sheet, p => lerp(0.45, 1, smooth(-0.9, 0, p.y - (p.x * HIGH) / LONG)), 0.1);
  deck(body, sheet);
  const steel = { colour: 0x2f6f63, rough: 0.45 },
    yellow = { colour: 0xe8ab12, rough: 0.4 },
    n = sides(8),
    under = x => (x * HIGH) / LONG - 0.16;
  // two long beams carry the planks, posts and struts carry the beams
  body.plain(steel, ...pair(0.35, WAY - 0.02, -0.2, -0.05, 0.86, 0.96).map(tilt));
  body.plain(yellow, ...pair(0.05, WAY - 0.03, -0.05, 0.055, HALF, HALF + 0.05).map(tilt));
  const posts = onPhone() ? [3.4, 6.85] : [1.9, 3.5, 5.2, 6.85];
  for (const x of posts) {
    body.plain(steel, ...pair(x - 0.05, x + 0.05, 0, under(x), 0.86, 0.96));
    body.plain(
      steel,
      bar(x - 0.04, x + 0.04, 0.12, 0.2, -0.9, 0.9),
      bar(x - 0.09, x + 0.09, 0, 0.03, -1.02, 1.02),
    );
  }
  for (let i = 1; i < posts.length; i++)
    for (const s of [-1, 1])
      body.plain(
        steel,
        rod([posts[i - 1], 0.12, s * 0.91], [posts[i], under(posts[i]) - 0.05, s * 0.91], 0.028, 0.028, n),
      );
  body.plain(
    steel,
    stick([6.85, 0.2, -0.88], [6.85, 2.6, 0.88], 0.028),
    stick([6.85, 0.2, 0.88], [6.85, 2.6, -0.88], 0.028),
  );
  // the lip at its foot, and lamps along the edges for the night
  body.plain(yellow, tilt(bar(0, 0.3, -0.03, 0.012, -HALF, HALF)));
  for (const d of [0.4, 2.7, 5.0, 7.3])
    for (const s of [-1, 1]) body.lamp(AMBER, tilt(lens(d, 0.05, s * (HALF + 0.025), 0.035, -1)));
  return body.done();
}
// the planks, each one a little higher or further out than the next. Phones get one flat piece instead of fifteen
function deck(body, sheet) {
  const r = dice(4),
    each = PIECE / PLANKS;
  for (let half = 0; half < 2; half++) {
    const from = half * PIECE;
    if (onPhone()) {
      body.parts.push([
        lying(bar(0, PIECE, -0.05, 0, -HALF, HALF), sheet, from),
        { rough: 0.8, shade: body.shade },
      ]);
      continue;
    }
    for (let i = 0; i < PLANKS; i++) {
      const up = r(-0.008, 0.003),
        more = r(-0.02, 0.02),
        plank = bar(
          i * each + 0.006,
          (i + 1) * each - 0.006,
          -0.05 + up,
          up,
          -HALF + 0.02 + more,
          HALF - 0.02 + more,
          0.008,
        );
      body.parts.push([lying(plank, sheet, from), { rough: 0.8, shade: body.shade }]);
    }
  }
}
// give a plank its piece of the picture, and put it where it belongs on the slope
function lying(plank, sheet, from) {
  const p = plank.attributes.position,
    uv = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
  for (let i = 0; i < p.count; i++)
    uv.setXY(
      i,
      ...(p.getY(i) < -0.03 ? sheet.at('under', 0.5, 0.5) : sheet.at('deck', p.getX(i), -p.getZ(i))),
    );
  plank.setAttribute('uv', uv);
  return tilt(plank.translate(from, 0, 0));
}
