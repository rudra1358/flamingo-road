/*
  dogs.js: the two street dogs that chase the flamingo. They only want the sack on the carrier, and to play.

    dogrun.js    where they run, and what they are up to
    dogmoves.js  how a dog moves: gallop, trot, jump, wag
    dogskin.js   the shape of a dog, with its joints
    dogcoat.js   the two of them as things to draw. dogpaint.js: their colours

  In here is what view.js calls, the places where the dogs go after a crash, and the dark patches below them.
  Both dogs are one single thing to draw, and are hidden while nobody can see them.
*/
import * as THREE from './three.module.min.js';
import { BIKE, Joints, onBike } from './skeleton.js';
import { soft } from './soft.js';
import { V } from './shapes.js';
import { MANY } from './dogskin.js';
import { coats } from './dogcoat.js';
import { FROM, Runner, SIDE, Trail, shortest } from './dogrun.js';
import { clamp } from './sums.js';

// After a crash the camera looks at the flamingo from here: metres behind him and to the side, as in camera.js
const EYE = { back: 3.4, aside: 1.6 };
// a place for a dog: where it stands, where it looks, where it puts the tip of its nose, and how far it looks down there
const place = () => ({ x: 0, z: 0, yaw: 0, nose: V(0, 0, 0), nod: 0 });
// So far from its nose it stands. way: the direction from the nose to the dog
function standAt(place, way, far) {
  place.x = place.nose.x + Math.cos(way) * far;
  place.z = place.nose.z + Math.sin(way) * far;
  place.yaw = way + Math.PI;
}
// The way of the dancing dog round the bicycle and the flamingo: x ahead of the rider, z to the side without the sack
const ROUND = [
  [-0.5, -1.2],
  [1.05, -0.9],
  [1.15, 0.5],
  [1.05, -0.9],
];

export class Dogs {
  constructor(phone) {
    this.group = new THREE.Group();
    this.group.visible = false;
    this.joints = new Joints(MANY * 2);
    this.shade = patches();
    this.group.add(...coats(this.joints, phone), this.shade);
    this.runners = [new Runner(this.joints, 0), new Runner(this.joints, 1)];
    this.dogs = this.runners.map(runner => runner.dog);
    Object.assign(this.dogs[0].style, { lift: 1.05, curl: 0.62, run: 0.55 }); // the tan one carries its tail in a ring
    Object.assign(this.dogs[1].style, { lift: 0.75, curl: 0.2, run: 0.15 });
    this.trail = new Trail();
    this.time = 0;
    this.over = 0; // seconds since the ride ended
    this.bird = V(0, 0, 0); // where its head is
    this.places = [place(), place()]; // where the tan one goes, and where the other one goes
    this.round = ROUND.map(place); // the way of the one that dances
    this.puller = 0; // the one that pulls at the sack
    this.hurdle = 0; // the low thing he fell over ends here. 0: it was something high
  }
  reset(r) {
    this.trail.clear(r);
    this.over = 0;
    for (const runner of this.runners) runner.hide();
  }
  event(name, r) {
    if (name === 'bump') this.runners.forEach((q, i) => (q.nextBark = Math.min(q.nextBark, 0.1 + i * 0.3)));
    if (name === 'crash' || name === 'caught') this.over = 0;
    if (name === 'crash') {
      const low = r.world.things.find(
        t => t.is === 'low' && Math.abs(Run.at(t, r.x) - r.x) < 3 && Math.abs(t.lane * Run.LANE - r.z) < 1.3,
      );
      this.hurdle = low ? Run.at(low, r.x) + low.len : 0;
    }
  }

  // pose: see skeleton.js. It says where the bicycle lies after a crash
  step(r, dt, mode, pose) {
    if (!(dt > 0)) return;
    this.time += dt;
    if (r.over) {
      this.over += dt;
      if (pose) this.findPlaces(r, pose);
      this.play(r, dt);
    } else {
      this.trail.add(r);
      for (const runner of this.runners)
        if (r.world.calm) runner.trotAlong(r, this.time, dt);
        else runner.chase(r, this.trail, this.time, dt);
      // in the chase they are always half a stride out of step
      if (!r.world.calm) this.dogs[1].cycle = (this.dogs[0].cycle + 0.5) % 1;
    }
    this.group.visible = this.runners[0].shown || this.runners[1].shown;
  }

  // ---------------------------------------------------------------- after a crash
  // where the bicycle and the bird are, and where that leaves room for a dog. The camera has to see them there
  findPlaces(r, pose) {
    this.bird.copy(pose.head.at).add(P.set(r.x, r.h, r.z));
    if (r.over === 'dogs') this.atSack(r, pose);
    else if (this.hurdle) this.atBird(r, pose);
    else this.atBicycle(r, pose);
  }
  // One pulls at the sack, a little beside it, so that the camera sees it from the side. The other one gets a way round him
  atSack(r, pose) {
    onRoad(r, pose, -0.62, 0.8, P);
    const side = P.z < r.z ? -1 : 1,
      sack = this.places[side > 0 ? 0 : 1];
    sack.nose.copy(P);
    sack.nod = 0.12;
    standAt(sack, Math.PI - side * 0.75, 0.55);
    for (let i = 0; i < ROUND.length; i++) {
      const to = this.round[i];
      to.x = r.x + ROUND[i][0];
      to.z = r.z + ROUND[i][1] * side;
      to.yaw = Math.atan2(r.z - to.z, r.x + 0.1 - to.x);
    }
    this.puller = side > 0 ? 0 : 1;
  }
  // One sniffs at the saddle, the other one at the hind wheel, as near to the camera as the bicycle leaves room
  atBicycle(r, pose) {
    const { at } = pose.body,
      eyeX = r.x + at.x - EYE.back,
      eyeZ = r.z + at.z + EYE.aside * (pose.side || 1);
    onRoad(r, pose, -0.2, 0.34, P);
    onRoad(r, pose, -0.2, 0.98, SEAT);
    onRoad(r, pose, BIKE.back, BIKE.wheel, HUB);
    const up = Math.atan2(SEAT.z - P.z, SEAT.x - P.x), // where the top of the bicycle points,
      back = Math.atan2(HUB.z - P.z, HUB.x - P.x), // and where its hind end points
      right = SEAT.z > r.z ? 0 : 1, // the dog on this side takes the saddle
      saddle = this.places[right],
      wheel = this.places[1 - right],
      way = back + clamp(shortest(Math.atan2(eyeZ - HUB.z, eyeX - HUB.x) - back), -0.8, 0.8);
    saddle.nose.copy(SEAT);
    standAt(saddle, up + clamp(shortest(Math.atan2(eyeZ - SEAT.z, eyeX - SEAT.x) - up), -0.9, 0.9), 0.62);
    wheel.nose.copy(HUB).add(P.set(Math.cos(way) * BIKE.wheel, 0, Math.sin(way) * BIKE.wheel));
    standAt(wheel, way, 0.6);
    saddle.nod = wheel.nod = -0.62;
  }
  // He flew over his bicycle and sits on the road ahead of it. They stand beyond him, one on each side, and look at him
  atBird(r, pose) {
    const { at } = pose.body,
      way = Math.atan2(-EYE.aside * (pose.side || 1), EYE.back), // from the camera to him
      ahead = Math.cos(way),
      aside = Math.sin(way);
    for (let i = 0; i < 2; i++) {
      const { nose } = this.places[i],
        side = Math.sign(SIDE[i]);
      nose.set(at.x + ahead - 0.45 * side * aside, 0.42, at.z + aside + 0.45 * side * ahead);
      nose.add(P.set(r.x, 0, r.z));
      standAt(this.places[i], way + 0.3 * side, 0.6);
      this.places[i].nod = -0.1;
    }
  }
  play(r, dt) {
    const caught = r.over === 'dogs',
      { hurdle, places } = this;
    for (const runner of this.runners) {
      const { i } = runner;
      if (!runner.shown) {
        if (!caught && this.over < 1 + i * 0.3) continue;
        runner.show(r.x - FROM, r.z + SIDE[i], 9);
      }
      if (caught && i === this.puller) runner.pull(places[i], 7 + r.v, this.time, dt);
      else if (caught) runner.dance(this.round, this.bird, 6 + r.v, dt);
      else if (hurdle && runner.x < hurdle + 0.75)
        runner.leapOver(r.x - 1.25, hurdle + 0.75, r.z + 1.6 * SIDE[i], dt);
      else runner.sniff(places[i], this.bird, this.time, dt);
    }
  }

  // ---------------------------------------------------------------- drawing
  draw(r, ox) {
    if (!this.group.visible) return;
    let n = 0;
    for (const { dog, shown } of this.runners) {
      if (shown) dog.place(ox);
      // a dark patch below the trunk, and a small one below every paw. They fade when the dog jumps
      const dark = shown ? 0.62 : 0;
      this.darken(n++, dog.x - ox, dog.z, dog.yaw, 1.15, 0.62, dark * Math.exp(-dog.h * 2.2));
      for (const paw of dog.paws) {
        dog.toRoad(SPOT, paw.at.x - 0.02, paw.at.z);
        const high = Math.max(0, dog.h + paw.at.y - 0.016);
        this.darken(n++, SPOT.x - ox, SPOT.z, dog.yaw, 0.2, 0.15, dark * Math.exp(-high * 14));
      }
    }
    this.shade.geometry.attributes.aMuch.needsUpdate = this.shade.instanceMatrix.needsUpdate = true;
  }
  darken(n, x, z, yaw, long, wide, much) {
    TURN.setFromAxisAngle(UP, -yaw);
    M.compose(P.set(x, 0.012, z), TURN, SIZE.set(long, 1, wide)).toArray(
      this.shade.instanceMatrix.array,
      n * 16,
    );
    this.shade.geometry.attributes.aMuch.array[n] = much;
  }
}

// a point of the bicycle, as a point on the road, but not below it
function onRoad(r, pose, x, y, out) {
  onBike(pose, x, y, 0, out);
  return out.set(out.x + r.x, Math.max(0.13, out.y + r.h), out.z + r.z);
}

const PATCHES = 10; // for each dog one below its trunk and four below its paws
function patches() {
  const shape = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    much = new THREE.InstancedBufferAttribute(new Float32Array(PATCHES), 1);
  shape.setAttribute('aMuch', much.setUsage(THREE.DynamicDrawUsage));
  const material = soft({
      names: `
        #ifdef VERTEX
          attribute float aMuch;
        #endif
        varying float vMuch;`,
      place: 'vMuch = aMuch;',
      look: 'float r = length(vUv * 2. - 1.); return vec4(0., 0., 0., vMuch * smoothstep(1., .1, r));',
    }),
    mesh = new THREE.InstancedMesh(shape, material, PATCHES);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

// made once, used for every picture
const UP = V(0, 1, 0),
  P = V(0, 0, 0),
  SEAT = V(0, 0, 0),
  HUB = V(0, 0, 0),
  SIZE = V(1, 1, 1),
  SPOT = { x: 0, z: 0 },
  M = new THREE.Matrix4(),
  TURN = new THREE.Quaternion();
