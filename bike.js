/*
  bike.js: the bicycle. Its shapes are in bikeparts.js; here they get their colours, are glued together, and move.

  The whole bicycle is one shape that hangs on nine joints (frame, fork, two wheels, cranks, pedals, load, flap). So it
  is drawn in one go, and still everything turns. motion.js says where the bicycle is and how far everything has turned.

  Drawn apart are only:
    spokes     while the wheels turn slowly. When they turn fast, no eye can follow them: they melt into a shimmer
    shimmer    that, and the dark spot where a tyre touches the road
    light      headlamp and tail lamp, at night and in the tunnel
*/
import * as THREE from './three.module.min.js';
import { AIR } from './air.js';
import { onPhone } from './kit.js';
import { CRANK, HUBS, JOINT, JOINTS, LINE, SPOTS, parts, spokes } from './bikeparts.js';
import { grime, sprinkled } from './parts.js';
import { recolour } from './phone.js';
import { V, canvas } from './shapes.js';
import { NOISE } from './sky.js';
import { soft } from './soft.js';
import { BIKE, Joints } from './skeleton.js';
import { TAU, clamp, hash, smooth } from './sums.js';

// what one can buy. bands: the colours of the paint; the tubes are painted in bands of five centimetres, one after the
// other. line: the thin lines. colour: the button in the shop
const plain = (paint, line) => ({ colour: paint, bands: [paint], line });
export const PAINTS = [
  { id: 'black', name: 'Classic black', price: 0, ...plain('#0b0b0d', '#c79a45') },
  { id: 'green', name: 'Parrot green', price: 800, ...plain('#1b8a43', '#f0d489') },
  { id: 'blue', name: 'Sky blue', price: 1500, ...plain('#2f86cf', '#f4ead2') },
  {
    id: 'art',
    name: 'Truck art',
    price: 3000,
    colour: '#d6266a',
    bands: ['#c2201c', '#f29a16', '#1c7d3f', '#d6266a', '#1f55a8', '#f1e3c0'],
    line: '#f6c945',
  },
];

// ------------------------------------------------------------------ the picture: everything that is not one plain colour
function picture(size) {
  return canvas(size, size, (g, w) => {
    let n = 0;
    const r = (a = 0, b = 1) => a + (b - a) * hash(++n * 3.7);
    // work(w, h) draws on this piece of the picture only
    const on = (name, work) => {
      const [x, y, W, H] = SPOTS[name].map(v => v * w);
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.rect(0, 0, W, H);
      g.clip();
      work(W, H);
      g.restore();
    };
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, w);
    on('tread', (W, H) => {
      g.fillStyle = '#8b8b8b'; // the grooves lie in the dark
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffffff';
      for (let row = 0; row < 7; row++)
        for (const k of [0, 1])
          g.fillRect(((k + (row % 2) / 2) * W) / 2 - W * 0.17, (row * H) / 7, W * 0.36, H / 9);
    });
    on('leather', (W, H) => {
      for (let i = 0; i < 2600; i++) {
        g.strokeStyle = r() < 0.5 ? `rgba(70,40,25,${r(0.05, 0.3)})` : `rgba(255,240,220,${r(0.05, 0.3)})`;
        g.lineWidth = w / 900;
        g.beginPath();
        g.arc(r(0, W), r(0, H), (r(1, 4) * w) / 1024, r(0, 6), r(2, 8));
        g.stroke();
      }
    });
    on('jute', (W, H) => {
      const step = w / 220;
      g.fillStyle = '#a08d70';
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < W / step; i++) {
        g.fillStyle = i % 2 ? 'rgba(60,48,32,.26)' : 'rgba(210,198,172,.24)';
        g.fillRect(i * step, 0, step / 2, H);
        g.fillRect(0, i * step, W, step / 2);
      }
      g.fillStyle = 'rgba(40,70,120,.7)';
      g.font = `700 ${H * 0.2}px sans-serif`;
      g.fillText('RICE 25', W * 0.1, H * 0.58);
    });
    on('flap', (W, H) => flower(g, W, H, r));
  });
}
// the flap at the end of the rear mudguard, painted by hand: the player looks at it all the time
function flower(g, W, H, r) {
  g.fillStyle = '#15141a';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#e0b030';
  g.lineWidth = W * 0.035;
  g.strokeRect(W * 0.06, H * 0.05, W * 0.88, H * 0.9);
  const petals = (many, away, long, wide, colour) => {
    g.fillStyle = colour;
    for (let i = 0; i < many; i++) {
      const a = (i / many) * TAU;
      g.beginPath();
      g.ellipse(
        W / 2 + Math.cos(a) * away * W,
        H * 0.37 + Math.sin(a) * away * W,
        long * W,
        wide * W,
        a,
        0,
        TAU,
      );
      g.fill();
    }
  };
  petals(10, 0.2, 0.13, 0.065, '#e2392b');
  petals(8, 0.11, 0.09, 0.045, '#f7a2b8');
  petals(1, 0, 0.07, 0.07, '#f5cf3f');
  g.fillStyle = '#f4ecd8';
  g.textAlign = 'center';
  g.font = `800 ${W * 0.27}px sans-serif`;
  g.fillText('SLOW', W / 2, H * 0.86, W * 0.74);
  grime(g, W, H, r, 260, '150,120,85', 0.22);
}

// ------------------------------------------------------------------ one shape out of many parts
// all parts in one, each point hanging on the joint of its part. What decides the paint is kept in userData
function glue(list) {
  const shapes = list.map(({ shape }) => (shape.index ? shape.toNonIndexed() : shape)),
    count = shapes.reduce((n, g) => n + g.attributes.position.count, 0),
    room = size => new Float32Array(count * size),
    pos = room(3),
    nor = room(3),
    uv = room(2),
    colours = room(3),
    finish = room(2),
    wear = room(3),
    weight = room(4),
    joints = new Uint16Array(count * 4),
    dyes = new Int8Array(count).fill(-1), // -1: not painted
    c = new THREE.Color();
  let n = 0;
  list.forEach((part, k) => {
    const { colour = 0xffffff, rough, metal = 0, coat = 0, dust = 0.25, rust = 0, dye = -1, joint } = part,
      g = shapes[k].attributes;
    c.set(colour);
    placeOnPicture(g.uv, part, uv, n);
    for (let i = 0; i < g.position.count; i++, n++) {
      pos.set([g.position.getX(i), g.position.getY(i), g.position.getZ(i)], n * 3);
      nor.set([g.normal.getX(i), g.normal.getY(i), g.normal.getZ(i)], n * 3);
      colours.set([c.r, c.g, c.b], n * 3);
      finish.set([rough, metal], n * 2);
      wear.set([coat, dust, rust], n * 3);
      dyes[n] = dye;
      joints[n * 4] = joint;
      weight[n * 4] = 1;
    }
  });
  const g = new THREE.BufferGeometry(),
    give = (name, array, size) => g.setAttribute(name, new THREE.BufferAttribute(array, size));
  give('position', pos, 3);
  give('normal', nor, 3);
  give('uv', uv, 2);
  give('color', colours, 3);
  give('aFinish', finish, 2);
  if (!onPhone()) give('aWear', wear, 3);
  give('skinIndex', joints, 4);
  give('skinWeight', weight, 4);
  g.userData = { dyes, colours: colours.slice() };
  return g;
}
// which piece of the picture a part shows. often: a pattern that is repeated so many times round a wheel
function placeOnPicture(from, { spot = 'white', often = 0 }, to, start) {
  const [x, y, w, h] = SPOTS[spot];
  for (let i = 0; i < from.count; i++) {
    let u = from.getX(i);
    if (often) {
      const first = i - (i % 3); // every triangle begins again at the left edge of the pattern
      u =
        u * often -
        Math.floor(Math.min(from.getX(first), from.getX(first + 1), from.getX(first + 2)) * often + 0.01);
    }
    to[(start + i) * 2] = x + clamp(u, 0, 1) * w;
    to[(start + i) * 2 + 1] = 1 - (y + (1 - clamp(from.getY(i), 0, 1)) * h);
  }
}

// ------------------------------------------------------------------ materials
// Every point brings along how rough it is and whether it is metal (aFinish), and how much enamel, dust and rust there
// is (aWear). Dust lies on top and low down, rust sits in small spots
function enamel() {
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    map: picture(onPhone() ? 512 : 1024),
    clearcoat: 1,
    clearcoatRoughness: 0.14,
  });
  return sprinkled(
    material,
    0.18,
    {},
    [
      [
        '#include <common>',
        'attribute vec2 aFinish; attribute vec3 aWear; varying vec2 vFinish; varying vec3 vWear, vSpot, vTop;',
      ],
      ['#include <begin_vertex>', 'vFinish = aFinish; vWear = aWear; vSpot = position; vTop = normal;'],
    ],
    [
      ['#include <common>', `varying vec2 vFinish; varying vec3 vWear, vSpot, vTop; ${NOISE}`],
      [
        '#include <color_fragment>',
        `float n1 = noise3(vSpot * 22.), n2 = noise3(vSpot * 75. + 7.), n3 = noise3(vSpot * 210.);
         float dust = (smoothstep(.15, .95, normalize(vTop).y) * (.35 + .5 * n1) + smoothstep(.16, -.30, vSpot.y) * (.3 + .5 * n2)) * (.7 + .6 * n3) * vWear.y;
         float rust = smoothstep(.74, .80, n1 * .25 + n2 * .50 + n3 * .32) * vWear.z, worn = max(dust, rust);
         diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.115, .040, .014), vec3(.30, .125, .045), n3), rust);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .265, .185), min(dust, .85));`,
      ],
      ['#include <roughnessmap_fragment>', 'roughnessFactor = mix(vFinish.x + (n2 - .5) * .12, .95, worn);'],
      ['#include <metalnessmap_fragment>', 'metalnessFactor = vFinish.y * (1. - worn);'],
      ['#include <lights_physical_fragment>', 'material.clearcoat *= vWear.x * (1. - worn);'],
    ],
  );
}

// 0: a wheel that turns fast. 1: the dark spot under a tyre. aMuch: how clearly it is seen
function shimmer() {
  return soft({
    side: THREE.DoubleSide,
    names: `
      #ifdef VERTEX
        attribute float aWhat, aMuch;
      #endif
      varying float vWhat, vMuch;`,
    place: 'vWhat = aWhat; vMuch = aMuch;',
    look: `
      vec2 p = vUv * 2. - 1.; float r = length(p);
      if (vWhat > .5) return vec4(0., 0., 0., vMuch * .62 * smoothstep(1., .15, r));
      float a = atan(p.y, p.x), streaks = .75 + .25 * sin(a * 18. + uTime * 7.) * sin(a * 5. - uTime * 4.);
      float rim = smoothstep(1., .97, r) * smoothstep(.07, .10, r), reflector = smoothstep(.13, .05, abs(r - .69));
      vec3 light = sunlight() * .18 + skylight(vec3(0., .3, sign(p.x) * .2));
      vec3 colour = mix(vec3(.62, .62, .60), vec3(.95, .32, .05), reflector * .75);
      return vec4(colour * light, vMuch * rim * streaks * (mix(.34, .09, sqrt(r)) + .20 * reflector));`,
  });
}
// 0: light on the road, 1: the headlamp, 2: the tail lamp. The lamps are round glows that always face the camera
function light() {
  return soft({
    adds: true,
    names: `
      #ifdef VERTEX
        attribute float aWhat;
      #endif
      varying float vWhat, vSeen; uniform float uLit;      // vSeen: how much we look into the lamp, 1: straight into it`,
    uniforms: { uLit: { value: 0 } },
    place: `
      vWhat = aWhat;
      if (aWhat > .5) {
        mat4 lamp = modelMatrix * instanceMatrix; vec3 middle = lamp[3].xyz;
        vSeen = dot(normalize(cameraPosition - middle), normalize(lamp[0].xyz)) * (aWhat < 1.5 ? 1. : -1.);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        at = middle + (right * (uv.x - .5) + up * (uv.y - .5)) * (aWhat < 1.5 ? .55 : .34);
      }`,
    look: `
      vec2 p = vUv * 2. - 1.; float r = length(p);
      if (vWhat > .5) {
        float glow = exp(-r * r * 9.) * smoothstep(1., .5, r) * (.10 + .55 * smoothstep(-.3, 1., vSeen));
        float core = smoothstep(.2, .06, r) * smoothstep(-.1, .35, vSeen);
        return vec4((vWhat < 1.5 ? vec3(9., 7.4, 5.) : vec3(7., .35, .12)) * (glow + core * 2.) * uLit, 1.);
      }
      float across = p.y / mix(.3, 1., vUv.x), far = smoothstep(0., .2, vUv.x) * pow(1. - vUv.x, 1.7);
      return vec4(vec3(1., .82, .55) * .8 * uLit * far * exp(-across * across * 3.5) * smoothstep(1., .7, abs(p.y)), 1.);`,
  });
}
// flat pictures, many in one go. what: one number for each
function sheets(what, material, extra = {}) {
  const shape = new THREE.PlaneGeometry(1, 1);
  shape.setAttribute('aWhat', new THREE.InstancedBufferAttribute(Float32Array.from(what), 1));
  for (const [name, array] of Object.entries(extra))
    shape.setAttribute(name, new THREE.InstancedBufferAttribute(array, 1).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.InstancedMesh(shape, material, what.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

// ------------------------------------------------------------------ the bicycle
const FAST = 14; // radians a second. Above that the spokes melt
const P = BIKE.steering.through,
  PIVOT = V(P[0] - BIKE.back, P[1] - BIKE.wheel, 0), // a point of the line the fork turns about
  AXIS = V(...BIKE.steering.along, 0).normalize();

export class Bike {
  constructor(phone = false) {
    this.group = new THREE.Group();
    this.joints = new Joints(JOINTS);
    const material = enamel();
    this.body = this.joints.mesh(glue(parts(!phone)), material);
    this.spokes = this.joints.mesh(glue(spokes(!phone)), material);
    for (const mesh of [this.body, this.spokes]) mesh.castShadow = mesh.receiveShadow = true;
    if (phone) this.spokes.castShadow = false;
    this.dyes = this.body.geometry.userData;
    this.much = new Float32Array(4);
    this.shimmer = sheets([0, 0, 1, 1], shimmer(), { aMuch: this.much });
    this.light = sheets([0, 1, 2], light());
    this.light.visible = false;
    this.group.add(this.body, this.spokes, this.shimmer, this.light);
    this.turning = 0; // how fast the back wheel turns
    this.jolt = 9; // seconds since the last landing
    this.lit = 0;
    this.wear('black');
  }
  // another paint, at once
  wear(id) {
    const { bands, line } = PAINTS.find(p => p.id === id) || PAINTS[0],
      { dyes, colours } = this.dyes,
      paint = bands.map(c => new THREE.Color(c)),
      gold = new THREE.Color(line);
    for (let i = 0; i < dyes.length; i++) {
      if (dyes[i] < 0) continue;
      const c = dyes[i] === LINE ? gold : paint[dyes[i] % paint.length];
      colours.set([c.r, c.g, c.b], i * 3);
    }
    recolour(this.body, colours);
  }
  event(name) {
    if (name === 'land' || name === 'slam') this.jolt = 0;
  }

  set(pose, r, time) {
    const { bike } = pose,
      dt = clamp(time - (this.time ?? time), 0, 0.1);
    this.time = time;
    this.jolt += dt;
    if (dt > 0) {
      const now = Math.abs(bike.wheels[0] - (this.was ?? bike.wheels[0])) / dt;
      this.turning += (now - this.turning) * Math.min(1, dt * 12);
    }
    this.was = bike.wheels[0];

    WHOLE.compose(bike.at, bike.turn, ONE);
    FRAME.copy(WHOLE).multiply(M.makeTranslation(BIKE.back, BIKE.wheel, 0));
    this.move(JOINT.frame, FRAME);
    this.move(JOINT.back, FRAME, M.makeRotationZ(-bike.wheels[0]));
    // the fork turns about its own slanting line
    FORK.copy(FRAME)
      .multiply(M.makeTranslation(PIVOT.x, PIVOT.y, 0))
      .multiply(M.makeRotationAxis(AXIS, -bike.steer))
      .multiply(M.makeTranslation(-PIVOT.x, -PIVOT.y, 0));
    this.move(JOINT.fork, FORK);
    this.move(
      JOINT.front,
      FORK,
      M.makeRotationZ(-bike.wheels[1]).setPosition(HUBS.front[0], HUBS.front[1], 0),
    );
    const [x, y] = HUBS.bracket;
    this.move(JOINT.cranks, FRAME, M.makeRotationZ(-bike.crank).setPosition(x, y, 0));
    // the pedals stay level, more or less
    for (const [joint, side] of [
      [JOINT.right, 1],
      [JOINT.left, -1],
    ]) {
      const a = bike.crank + (side > 0 ? 0 : Math.PI);
      M.makeRotationZ(-0.14 * Math.cos(a)).setPosition(
        x + Math.sin(a) * CRANK,
        y + Math.cos(a) * CRANK,
        side * BIKE.tread,
      );
      this.move(joint, FRAME, M);
    }
    // the sack makes room for the rocket
    const there = r.has?.rocket > 0 ? 0 : 1;
    this.move(JOINT.load, FRAME, M.makeScale(there, there, there));
    // the flap hangs in the wind, and jumps when the bicycle lands
    const swing =
      -0.06 - 0.014 * Math.min(r.v || 0, 30) + 0.7 * Math.exp(-this.jolt * 5) * Math.sin(this.jolt * 22);
    this.move(JOINT.flap, FRAME, M.makeRotationZ(swing).setPosition(HUBS.flap[0], HUBS.flap[1], 0));

    this.spokes.visible = this.turning < FAST;
    this.drawShimmer(pose, r);
    this.drawLight(r, dt);
  }
  move(joint, from, own) {
    this.joints.write(joint, own ? OUT.multiplyMatrices(from, own) : from);
  }
  drawShimmer(pose, r) {
    const blur = smooth(FAST * 0.6, FAST * 1.1, this.turning),
      wheel = M.makeScale(0.585, 0.585, 1);
    this.shimmer.setMatrixAt(0, OUT.multiplyMatrices(FRAME, wheel));
    this.shimmer.setMatrixAt(
      1,
      OUT.copy(FORK)
        .multiply(BACK.makeTranslation(HUBS.front[0], 0, 0))
        .multiply(wheel),
    );
    this.much[0] = this.much[1] = blur;
    // dark spots on the road, as long as the wheel is near it and the bicycle stands
    [BIKE.back, BIKE.front].forEach((x, i) => {
      AT.set(x, 0, 0).applyQuaternion(pose.bike.turn).add(pose.bike.at);
      UP.set(0, 1, 0).applyQuaternion(pose.bike.turn);
      const floor = (r.floor || 0) - r.h;
      this.much[2 + i] = smooth(0.12, 0.0, AT.y - floor) * smooth(0.55, 0.9, UP.y);
      M.makeRotationX(-Math.PI / 2)
        .scale(SCALE.set(0.3, 0.085, 1))
        .setPosition(AT.x, floor + 0.012, AT.z);
      this.shimmer.setMatrixAt(2 + i, M);
    });
    this.shimmer.instanceMatrix.needsUpdate = true;
    this.shimmer.geometry.attributes.aMuch.needsUpdate = true;
  }
  // the lamps burn at night, and inside the tunnel
  drawLight(r, dt) {
    const x = this.group.parent ? this.group.parent.position.x : 0,
      cave = AIR.uCave.value,
      dark = AIR.uStreetLight.value.x > 0 || (x > cave.x && x < cave.y) ? 1 : 0;
    this.lit += (dark - this.lit) * Math.min(1, dt * 4);
    this.light.visible = this.lit > 0.01;
    if (!this.light.visible) return;
    this.light.material.uniforms.uLit.value = this.lit;
    const floor = (r.floor || 0) - r.h;
    M.makeRotationX(-Math.PI / 2)
      .scale(SCALE.set(17, 5, 1))
      .setPosition(10, floor + 0.03, 0);
    this.light.setMatrixAt(0, M);
    this.light.setMatrixAt(1, OUT.multiplyMatrices(FORK, M.makeTranslation(1.03, 0.5, 0)));
    this.light.setMatrixAt(2, OUT.multiplyMatrices(FRAME, M.makeTranslation(-0.402, 0.122, 0)));
    this.light.instanceMatrix.needsUpdate = true;
  }
}

// made once, used for every picture
const ONE = V(1, 1, 1),
  WHOLE = new THREE.Matrix4(),
  FRAME = new THREE.Matrix4(),
  FORK = new THREE.Matrix4(),
  BACK = new THREE.Matrix4(),
  OUT = new THREE.Matrix4(),
  M = new THREE.Matrix4(),
  AT = V(0, 0, 0),
  UP = V(0, 1, 0),
  SCALE = V(1, 1, 1);
