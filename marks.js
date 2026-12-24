/*
  marks.js: how far you have come. A milestone stands beside the road every 100 metres, and a gate of marigolds stands
  where your best ride ended.

  Three stones are enough for the whole road: as soon as one is behind us it moves on to the next free place ahead and
  gets a new number. The numbers are small pictures of their own, just in front of the stone, so that only they have to
  be painted again.
*/
import * as THREE from './three.module.min.js';
import { AIR } from './air.js';
import { onPhone, sway } from './kit.js';
import { bend, dice, grime, group, join, mesh, pipe, scratches, sprinkled } from './parts.js';
import { box, canvas, outline, panel } from './shapes.js';
import { soft } from './soft.js';
import { TAU, clamp, lerp } from './sums.js';

const EVERY = 100, // metres from one stone to the next
  ASIDE = -5.6, // on the left shoulder, behind the guard stones
  BEHIND = 9; // metres. So far behind the rider a stone is out of the picture
const WIDE = 1.08,
  HIGH = 1.68,
  THICK = 0.3,
  DEEP = 0.7; // so far it goes down into the ground, which is not equally high in every place
const POLE = 5.4, // the poles of the gate stand this far from the middle of the road
  ROPE = 7.3, // and hold the garland up here
  SAG = 0.75;

const gujarati = n => String(n).replace(/\d/g, d => String.fromCharCode(0x0ae6 + Number(d)));

// ------------------------------------------------------------------ writing
/*
  A small picture that can be painted again. draw(g, w, h): g is what you draw with.
  It takes part in the light of the place, but gets no shadows
*/
function writing(w, h, shape) {
  const picture = canvas(w, h, () => {}),
    g = picture.image.getContext('2d');
  const material = soft({
    names: 'uniform sampler2D uPicture;',
    look: `vec4 c = texture2D(uPicture, vUv); vec3 to = vec3(-1., 0., 0.);
      return vec4(c.rgb * (sunlight() * max(dot(to, uSunW), 0.) * .3183 + skylight(to)), c.a);`,
    uniforms: { uPicture: { value: picture } },
    polygonOffset: true, // it lies flat on something, and must win against it from far away too
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  const text = new THREE.Mesh(shape, material);
  text.paint = draw => {
    g.clearRect(0, 0, w, h);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    draw(g, w, h);
    picture.needsUpdate = true;
  };
  return text;
}

// ------------------------------------------------------------------ the stone
// whitewash, a yellow top, mud from the last rain. The picture reaches from the top down to the buried end
function paintStone(g, w, h) {
  const r = dice(31),
    high = y => h * (1 - (y + DEEP) / (HIGH + DEEP)), // where in the picture something y metres above the road is
    line = high(1.08);
  g.fillStyle = '#e9e4d6';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#e0a312';
  g.fillRect(0, 0, w, line);
  g.fillStyle = '#1d1b19';
  g.fillRect(0, line, w, h * 0.014);
  g.textAlign = 'center';
  g.font = '600 30px Khand, "Trebuchet MS", sans-serif';
  g.fillText('FLAMINGO', w / 2, line - 56);
  g.fillText('ROAD', w / 2, line - 26);
  const mud = g.createLinearGradient(0, high(0.42), 0, high(-0.15));
  mud.addColorStop(0, 'rgba(126,92,58,0)');
  mud.addColorStop(1, 'rgba(112,80,50,.75)');
  g.fillStyle = mud;
  g.fillRect(0, high(0.42), w, h);
  grime(g, w, h, r, 70, '96,82,60', 0.12);
  // rain has washed dark lines down from the round top
  for (let i = 0; i < 26; i++) {
    const x = r(0, w),
      long = r(0.1, 0.45) * h;
    const run = g.createLinearGradient(0, h * 0.08, 0, h * 0.08 + long);
    run.addColorStop(0, `rgba(52,46,38,${r(0.08, 0.3)})`);
    run.addColorStop(1, 'rgba(52,46,38,0)');
    g.fillStyle = run;
    g.fillRect(x, h * 0.02, r(2, 7), long + h * 0.06);
  }
  // chips, where the concrete shows
  for (let i = 0; i < 16; i++) {
    g.fillStyle = r() < 0.5 ? '#8f887b' : '#a39b8b';
    g.beginPath();
    g.ellipse(r() < 0.5 ? r(0, 26) : w - r(0, 26), r(0, h), r(2, 9), r(2, 7), r(0, 3), 0, TAU);
    g.fill();
  }
  scratches(g, w, h, r, 18, '80,72,60', 26);
}
function stoneShape() {
  const half = WIDE / 2,
    round = onPhone() ? 12 : 20,
    points = [
      [-half, -DEEP],
      [half, -DEEP],
    ];
  for (let i = 0; i <= round; i++) {
    const a = (i / round) * Math.PI;
    points.push([Math.cos(a) * half, HIGH - half + Math.sin(a) * half]);
  }
  const shape = outline(points, THICK, 0.035),
    at = shape.attributes.position,
    uv = shape.attributes.uv;
  for (let i = 0; i < at.count; i++)
    uv.setXY(
      i,
      clamp(at.getX(i) / WIDE + 0.5, 0.01, 0.99),
      clamp((at.getY(i) + DEEP) / (HIGH + DEEP), 0.005, 0.995),
    );
  return shape.rotateY(-Math.PI / 2);
}

// ------------------------------------------------------------------ the gate
const SAFFRON = 0xf08a12,
  YELLOW = 0xf6bd16,
  PINK = 0xc22a5e,
  LEAF = 0x3f6b1f;
// a marigold: a ball whose points stand out in turn, like ruffled petals
function marigold(x, y, z, size, turn) {
  const round = onPhone() ? 6 : 10,
    g = new THREE.SphereGeometry(size, round, onPhone() ? 4 : 7),
    at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const k = (i % (round + 1)) % round,
      out = 1 + ((k + Math.floor(i / (round + 1))) % 2 ? 0.1 : -0.1);
    at.setXYZ(i, at.getX(i) * out, at.getY(i) * out * 0.86, at.getZ(i) * out);
  }
  return g.rotateX(turn).translate(x, y, z);
}
// a leaf of the mango tree hangs from the rope: they bring luck
const mangoLeaf = (y, z, lean) =>
  bend(new THREE.PlaneGeometry(0.1, 0.42, 2, 3), p => {
    const down = 0.21 - p.y;
    p.x *= Math.sin(clamp(down / 0.42, 0.04, 1) * Math.PI) ** 0.7;
    p.z = Math.abs(p.x) * 0.5;
  })
    .translate(0, -0.21, 0)
    .rotateY(-Math.PI / 2)
    .rotateX(lean)
    .translate(-0.02, y, z);

// how high the garland hangs at z
const hangs = z => ROPE - SAG * (1 - (z / POLE) ** 2);

function gateShape() {
  const parts = [],
    r = dice(77),
    size = 0.095;
  for (const side of [-1, 1]) {
    const z = side * POLE;
    // a pole, wound with cloth in two colours
    for (let i = 0; i < 12; i++) {
      const y = i ? i * 0.64 - 0.2 : -DEEP;
      parts.push([
        pipe(
          [
            [0, y, z],
            [0, (i + 1) * 0.64 - 0.2, z],
          ],
          0.062,
          onPhone() ? 5 : 10,
          false,
        ),
        { colour: i % 2 ? 0xf4ead6 : SAFFRON, rough: 0.9 },
      ]);
    }
    parts.push([marigold(0, ROPE + 0.24, z, 0.17, 0), { colour: SAFFRON, rough: 0.95 }]);
    // and a pennant on top, which the wind plays with
    parts.push([pennant(z), { colour: PINK, rough: 0.9 }]);
  }
  // the garland, and what hangs from it
  const many = Math.round((POLE * 2 * 1.02) / (size * 1.75));
  for (let i = 1; i < many; i++) {
    const z = lerp(-POLE, POLE, i / many),
      y = hangs(z),
      colour = Math.floor(i / 3) % 2 ? YELLOW : SAFFRON;
    parts.push([marigold(r(-0.02, 0.02), y, z, size * r(0.9, 1.1), r(0, 3)), { colour, rough: 0.95 }]);
    if (i % 3 === 0) parts.push([mangoLeaf(y - 0.03, z, r(-0.2, 0.2)), { colour: LEAF, rough: 0.55 }]);
    if (i % 12 === 6 && Math.abs(z) > 1.8)
      // in front of the board they would hide the writing
      for (let k = 1; k <= 5; k++)
        parts.push([
          marigold(0, y - k * size * 1.7, z, size * (k === 5 ? 1.25 : 0.95), k),
          { colour: k === 5 ? PINK : colour, rough: 0.95 },
        ]);
  }
  // the board, on two strings
  const top = hangs(0) - 0.42;
  parts.push([box(0, 0.05, top - 0.86, top, 3.1, 0.015), { colour: 0x6d1524, rough: 0.6 }]);
  for (const z of [-1.3, 1.3])
    parts.push([
      pipe(
        [
          [0.02, top - 0.02, z],
          [0.02, hangs(z), z],
        ],
        0.012,
        4,
        false,
      ),
      { colour: 0x8a6a3c, rough: 1 },
    ]);
  return loose(join(parts));
}
const pennant = z =>
  bend(new THREE.PlaneGeometry(1.1, 0.56, 6, 1), p => (p.y *= clamp(0.5 - p.x / 1.1, 0.02, 1)))
    .translate(0.6, ROPE + 0.02, 0)
    .rotateY(Math.PI / 2 - 0.5)
    .translate(0, 0, z);
// how much the wind may move every point: aLoose. The poles stand still, the ends of the pennants fly
function loose(shape) {
  const at = shape.attributes.position,
    much = new Float32Array(at.count);
  for (let i = 0; i < at.count; i++) {
    const away = POLE - Math.abs(at.getZ(i)),
      y = at.getY(i);
    much[i] =
      away > 0.1
        ? 0.5 * clamp(away, 0, 1) + 0.5 * clamp(hangs(at.getZ(i)) - y, 0, 0.6)
        : clamp(Math.hypot(at.getX(i), away) - 0.07, 0, 1.2) * 1.6;
  }
  shape.setAttribute('aLoose', new THREE.BufferAttribute(much, 1));
  return shape;
}

// ------------------------------------------------------------------
export class Marks {
  constructor() {
    const shape = stoneShape(),
      chalk = sprinkled(
        new THREE.MeshStandardMaterial({ map: canvas(256, 564, paintStone), roughness: 0.9 }),
        0.6,
      ),
      front = panel(WIDE * 0.9, WIDE * 0.675, -THICK / 2 - 0.004, HIGH * 0.36, 0, -Math.PI / 2);
    this.stones = [0, 1, 2].map(() => {
      const stone = group(mesh(shape, chalk), writing(256, 192, front));
      stone.rotation.y = 0.16; // turned a little towards the road
      stone.visible = false;
      stone.number = 0;
      return stone;
    });
    const cloth = sway(
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
      0.1,
      true,
    );
    this.board = writing(512, 142, panel(3, 0.76 * 1.05, -0.006, hangs(0) - 0.85, 0, -Math.PI / 2));
    const flowers = mesh(gateShape(), sprinkled(cloth, 0.2));
    flowers.castShadow = !onPhone(); // thousands of tiny triangles for a thin line on the road
    this.gate = group(flowers, this.board);
    this.gate.visible = false;
    this.best = 0; // what is written on the board
    this.group = group(...this.stones, this.gate);
    // the letters for our numbers are only fetched when somebody asks for them
    document.fonts?.load('80px Shrikhand', gujarati(1234567890)).then(
      () => this.stones.forEach(s => (s.number = 0)),
      () => {},
    );
  }

  // r: the rider. ox: where the scene begins on the road. best: metres of the best ride so far, 0: none
  update(r, ox, time, best) {
    const began = r.x - r.far - ox, // where in the scene this ride began
      next = Math.max(1, Math.ceil((r.far - BEHIND) / EVERY)),
      quiet = r.world.calm;
    for (let i = 0; i < 3; i++) {
      const stone = this.stones[i],
        number = next + ((i - (next % 3) + 3) % 3),
        x = began + number * EVERY;
      stone.visible = !quiet && outside(x);
      if (!stone.visible) continue;
      stone.position.set(x, 0, ASIDE);
      stone.children[1].visible = number * EVERY - r.far < 120; // further away nobody can read it
      if (stone.number !== number) this.number(stone, number);
    }
    const x = began + best;
    this.gate.visible = !quiet && best > EVERY && best - r.far > -BEHIND && best - r.far < 320 && outside(x);
    if (!this.gate.visible) return;
    this.gate.position.x = x;
    if (this.best !== best) this.record(best);
  }
  number(stone, number) {
    stone.number = number;
    const metres = number * EVERY;
    stone.children[1].paint((g, w, h) => {
      g.fillStyle = '#191512';
      g.font = `${metres < 1000 ? 104 : 86}px Shrikhand, sans-serif`;
      g.fillText(gujarati(metres), w / 2, h * 0.38, w * 0.98);
      g.font = '600 62px Khand, "Trebuchet MS", sans-serif';
      g.fillText(metres + ' m', w / 2, h * 0.82);
    });
  }
  record(best) {
    this.best = best;
    this.board.paint((g, w, h) => {
      g.fillStyle = '#8d1b30';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#f2b632';
      g.lineWidth = 7;
      g.strokeRect(9, 9, w - 18, h - 18);
      g.fillStyle = '#ffd23e';
      g.font = '76px Shrikhand, "Trebuchet MS", sans-serif';
      g.fillText('Your best', w * 0.36, h * 0.52, w * 0.6);
      g.fillStyle = '#fff4dc';
      g.font = '600 72px Khand, "Trebuchet MS", sans-serif';
      g.fillText(Math.floor(best) + ' m', w * 0.82, h * 0.56, w * 0.27);
    });
  }
}
// nothing stands in the tunnel, whose walls are closer
const outside = x => x < AIR.uCave.value.x - 3 || x > AIR.uCave.value.y + 3;
