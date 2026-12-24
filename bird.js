/*
  bird.js: the flamingo.

  motion.js decides how it moves. It hands over a pose: where every joint is at this moment (see skeleton.js). Here the
  bird is put together so that it follows that pose:

    skin       one smooth shape for body, neck, head, bill, legs and arms. It hangs on 45 joints. Each joint is a matrix,
               and the graphics chip moves every point of the skin with the one or two joints it hangs on ("skinning")
    feathers   laid over it: about a thousand small ones, a cape of long loose ones, the tail
    wings      their feathers get a new place for every picture (wings.js)

  Shapes are in birdparts.js, colours and materials in plumage.js. A phone gets the same bird with fewer triangles, no
  layers of down, and only three things to draw.
*/
import * as THREE from './three.module.min.js';
import { V } from './shapes.js';
import { BIRD, Joints } from './skeleton.js';
import { recolour } from './phone.js';
import {
  JOINT,
  JOINTS,
  NECKS,
  TAIL_ROOT,
  bodyFeathers,
  cape,
  featherShape,
  foldedEnds,
  lay,
  ribbons,
  skin,
  tailFeathers,
} from './birdparts.js';
import {
  Dye,
  LAYERS,
  bare,
  down,
  feathers,
  flatFeathers,
  flightFeather,
  longFeather,
  smallFeather,
} from './plumage.js';
import { setWings, wingFeathers } from './wings.js';
import { clamp, hash, smooth } from './sums.js';
export { COATS } from './plumage.js';

const STEP = BIRD.neck / NECKS, // from one joint of the neck to the next
  JAW = V(0.03, -0.016, 0), // the hinge of the bill
  ONE = V(1, 1, 1);
// how the neck leaves the body when nothing pulls at it
const NECK_ROOT = (() => {
  const up = V(0.8, 0.6, 0),
    right = V(0, 0, 1);
  return new THREE.Matrix4().makeBasis(up.clone().cross(right), up, right).setPosition(...BIRD.chest);
})();

export class Bird {
  constructor(phone = false) {
    this.phone = phone;
    this.group = new THREE.Group();
    this.dye = new Dye();
    this.coat = 'coral';
    this.pink = -1; // the pinkness its colours were mixed for
    this.wind = { value: new THREE.Vector2() }; // for the shaders: how hard the tips shake, and how far they lift
    this.twist = 0;
    this.gulp = 9; // seconds since it swallowed a shrimp
    this.joints = new Joints(JOINTS);
    this.wing = wingFeathers(phone);
    if (phone) this.light();
    else this.full();
    // one loose feather, 9 cm long, for those that fly off (effects.js)
    this.shape = {
      feather: featherShape(2, 4, 0.25, 0.22)
        .rotateZ(-Math.PI / 2)
        .scale(0.09, 0.034, 0.034),
    };
    this.mat = {
      feather: new THREE.MeshStandardMaterial({
        map: smallFeather(),
        side: THREE.DoubleSide,
        alphaTest: 0.42,
        roughness: 0.8,
      }),
    };
    this.wear(this.coat);
  }

  // ---------------------------------------------------------------- putting it together
  hang(shape, material) {
    return this.add(this.joints.mesh(shape, material), this.group);
  }
  add(mesh, to) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false; // it is always in the picture
    to.add(mesh);
    return mesh;
  }

  full() {
    const { dye, wind } = this,
      shapes = skin(false),
      fur = this.hang(shapes.down, down(dye));
    shapes.down.instanceCount = LAYERS;
    fur.onBeforeShadow = () => (shapes.down.instanceCount = 1);
    fur.onAfterShadow = () => (shapes.down.instanceCount = LAYERS);
    this.painted = [{ mesh: this.hang(shapes.bare, bare()), data: shapes.bare.userData }];

    this.body = new THREE.Group();
    this.tail = new THREE.Group();
    this.fold = new THREE.Group();
    this.tail.matrixAutoUpdate = this.fold.matrixAutoUpdate = false;
    this.group.add(this.body);
    this.body.add(this.tail, this.fold);
    const loose = { glow: 1.3, tremble: 0.0055, cut: 0.35 },
      long = longFeather();
    this.lying(bodyFeathers(), featherShape(2, 4, 0.1, 0.22), feathers(smallFeather(), dye, wind), this.body);
    const cloak = this.add(new THREE.Mesh(ribbons(cape(), 9), feathers(long, dye, wind, loose)), this.body);
    cloak.castShadow = false; // it lies so close to the back that its shadow would only make smudges
    this.add(new THREE.Mesh(ribbons(foldedEnds(), 9), cloak.material), this.fold);
    const firm = feathers(flightFeather(), dye, wind, { tremble: 0.025 });
    this.lying(tailFeathers(), featherShape(2, 4, 0.1, 0.06), firm, this.tail);
    this.wings = this.lying(this.wing.concat(this.wing), featherShape(2, 6, 0.09, 0.05), firm, this.group);
    this.wings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  // many single feathers, drawn in one go. Those with a place stay there
  lying(list, shape, material, to) {
    const mesh = new THREE.InstancedMesh(shape, material, list.length),
      kind = new Float32Array(list.length * 3);
    list.forEach((f, i) => {
      if (f.dir) lay(mesh.instanceMatrix.array, i * 16, f.at, f.dir, f.up, f.wide, f.long);
      kind.set([f.tone, f.dark || 0, f.own], i * 3);
    });
    shape.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 3));
    return this.add(mesh, to);
  }

  // for phones: the skin, all long feathers that lie on it, and the wings
  light() {
    const card = (map, more) =>
      new THREE.MeshStandardMaterial({
        map,
        side: THREE.DoubleSide,
        alphaTest: 0.35,
        roughness: 0.9,
        ...more,
      });
    const { all } = skin(true),
      flat = new THREE.MeshStandardMaterial({ map: flatFeathers(), vertexColors: true });
    const plumes = this.longOnes(),
      hair = card(longFeather(), { vertexColors: true });
    hair.userData.wind = 0.012;
    this.painted = [
      { mesh: this.hang(all, flat), data: all.userData },
      { mesh: this.hang(plumes, hair), data: plumes.userData },
    ];
    this.painted[1].mesh.castShadow = false;
    this.wings = this.add(
      new THREE.InstancedMesh(featherShape(2, 3, 0.09, 0.05), card(flightFeather()), this.wing.length * 2),
      this.group,
    );
    this.wings.setColorAt(0, new THREE.Color());
  }
  longOnes() {
    const tail = [];
    for (let i = 0; i < 9; i++) {
      const f = i / 4 - 1;
      tail.push({ x: f, long: 0.17 - 0.04 * f * f, tone: 0.44 + (i % 3) * 0.08 });
      if (i % 2) tail.push({ x: f * 1.3, long: 0.12, tone: 0.36, ahead: 0.035 }); // shorter ones over their roots
    }
    // three groups of feathers, each on its own joint
    const shapes = [
        [ribbons(cape(0.6), 5), JOINT.body],
        [ribbons(foldedEnds(1.4), 5), JOINT.fold],
        [fan(tail), JOINT.tail],
      ],
      g = THREE.mergeGeometries(shapes.map(s => s[0])),
      n = g.attributes.position.count,
      joint = new Uint16Array(n * 4),
      much = new Float32Array(n * 4);
    let k = 0;
    for (const [shape, j] of shapes)
      for (let i = 0; i < shape.attributes.position.count; i++, k++) {
        joint[k * 4] = j;
        much[k * 4] = 1;
      }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(joint, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(much, 4));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const { aKind, uv } = g.attributes,
      tone = new Float32Array(n),
      dark = new Float32Array(n),
      light = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const along = uv.getY(i);
      tone[i] = aKind.getX(i) + (along - 0.6) * 0.16;
      dark[i] = aKind.getY(i);
      light[i] = (0.95 + 0.1 * aKind.getZ(i)) * (0.98 + 0.3 * smooth(0, 0.6, along)); // darker at the root
    }
    g.deleteAttribute('aKind');
    g.userData = { tone, dark, light };
    return g;
  }

  // ---------------------------------------------------------------- colours
  wear(id) {
    this.coat = id;
    this.pink = -1;
  }
  // pink: 0 to 1. The shaders of a laptop mix the colours of the feathers themselves. Everything else is painted here
  colours(pink) {
    this.pink = pink;
    const { dye } = this;
    dye.mix(this.coat, pink);
    for (const { mesh, data } of this.painted) {
      const { tone, dark, light, leg, plain } = data,
        n = tone.length,
        paint =
          (this.paint ||= new Float32Array(JOINTS * 300)).length < n * 3
            ? (this.paint = new Float32Array(n * 3))
            : this.paint;
      for (let i = 0; i < n; i++) {
        if (tone[i] >= 0) dye.at(tone[i], dark ? dark[i] : 0, paint, i * 3, light ? light[i] : 1.2);
        else for (let k = 0; k < 3; k++) paint[i * 3 + k] = plain[i * 3 + k] * (leg[i] ? dye.leg[k] : 1);
      }
      recolour(mesh, paint.subarray(0, n * 3));
    }
    if (!this.phone) return;
    const colour = this.wings.instanceColor;
    this.wing.forEach((f, i) => {
      dye.at(f.tone, f.dark, colour.array, i * 3, 1.25);
      dye.at(f.tone, f.dark, colour.array, (i + this.wing.length) * 3, 1.25);
    });
    colour.needsUpdate = true;
  }

  // ---------------------------------------------------------------- moving
  event(name) {
    if (name === 'eat' && this.gulp > 0.35) this.gulp = 0;
  }
  set(pose, r, time) {
    const pink = clamp(Math.max(r.pink ?? 1, pose.blush || 0), 0, 1); // 0.35 at the start of a ride, 1 after many shrimp
    if (this.pink < 0 || Math.abs(pink - this.pink) > 0.025) this.colours(pink);
    this.gulp += clamp(time - (this.time || time), 0, 0.1);
    this.time = time;
    this.wind.value.set(pose.wind, clamp(-r.vy * 0.0016, 0, 0.016));

    const { body, head, tail, wings } = pose;
    MB.compose(body.at, body.turn, ONE);
    this.write(JOINT.body, MB);
    this.write(JOINT.root, M.multiplyMatrices(MB, NECK_ROOT));
    this.setHead(head, time);
    RIGHT.set(0, 0, 1).applyQuaternion(body.turn);
    AHEAD.set(1, 0, 0).applyQuaternion(body.turn);
    ABOVE.set(0, 1, 0).applyQuaternion(body.turn);
    this.setNeck(pose);
    pose.legs.forEach(({ hip, knee, foot, turn }, i) => {
      const [thigh, shin, toes] = JOINT.leg[i];
      this.bone(thigh, hip, knee, BIRD.thigh, RIGHT, AHEAD);
      this.bone(shin, knee, foot, BIRD.shin, RIGHT, AHEAD);
      this.write(toes, M.compose(foot, turn, ONE));
    });
    wings.forEach(({ shoulder, elbow, wrist, hand, open }, i) => {
      const [upper, fore, end] = JOINT.wing[i];
      this.bone(upper, shoulder, elbow, BIRD.arm, ABOVE, RIGHT);
      this.bone(fore, elbow, wrist, BIRD.fore, ABOVE, RIGHT);
      this.bone(end, wrist, hand, BIRD.hand, ABOVE, RIGHT, 1 - 0.5 * open);
    });
    setWings(this.wing, pose, this.wings.instanceMatrix.array);
    this.wings.instanceMatrix.needsUpdate = true;

    // the tail turns at its root and spreads; the ends of the folded wings vanish into the body as the wings open
    TAIL.compose(
      TAIL_ROOT,
      Q.setFromEuler(EULER.set(0, -tail.yaw, -tail.pitch)),
      SCALE.set(1, 1, 1 + 1.6 * tail.fan),
    );
    const fold = smooth(0.42, 0.18, Math.max(wings[0].open, wings[1].open));
    FOLD.makeScale(fold, fold, fold);
    if (this.phone) {
      this.write(JOINT.tail, M.multiplyMatrices(MB, TAIL));
      this.write(JOINT.fold, M.multiplyMatrices(MB, FOLD));
    } else {
      this.body.position.copy(body.at);
      this.body.quaternion.copy(body.turn);
      this.tail.matrix.copy(TAIL);
      this.fold.matrix.copy(FOLD);
      this.fold.visible = fold > 0.01;
    }
  }
  setHead(head, time) {
    MH.compose(head.at, head.turn, ONE);
    this.write(JOINT.head, MH);
    // the lower half of the bill turns about its hinge
    M.makeRotationZ(-0.36 * head.beak).setPosition(JAW);
    this.write(JOINT.jaw, M.premultiply(MH).multiply(BACK.makeTranslation(-JAW.x, -JAW.y, -JAW.z)));
    // it blinks every few seconds. While the eyes are open the lids are pulled in, below the skin
    const n = Math.floor(time / 5.3),
      into = time - n * 5.3 - hash(n) * 4.6,
      shut = head.shut || (into > 0 && into < 0.13);
    const s = shut ? 1 : 0.7;
    this.write(JOINT.lids, M.makeScale(s, s, s).premultiply(MH));
  }
  setNeck({ neck, head }) {
    // A frame for every joint: Y along the neck, Z to its right. Z is carried on from joint to joint without turning
    side.copy(RIGHT);
    for (let i = 0; i < NECKS; i++) {
      const y = ALONG[i].subVectors(neck[i + 1], neck[i]);
      LENGTH[i] = y.length() || 1e-3;
      y.divideScalar(LENGTH[i]);
      side.addScaledVector(y, -side.dot(y)).normalize();
      SIDE[i].copy(side);
    }
    // The head may look somewhere else, even back. Then the neck twists, more and more towards the head
    const last = ALONG[NECKS - 1];
    other.set(0, 0, 1).applyQuaternion(head.turn);
    let twist = Math.atan2(across.crossVectors(side, other).dot(last), side.dot(other));
    while (twist - this.twist > Math.PI) twist -= 2 * Math.PI;
    while (twist - this.twist < -Math.PI) twist += 2 * Math.PI;
    if (Math.abs(twist) > 4) twist -= Math.sign(twist) * 2 * Math.PI;
    this.twist = twist;

    for (let i = 0; i < NECKS; i++) {
      const u = i / (NECKS - 1),
        a = twist * smooth(0.1, 1, u),
        y = ALONG[i],
        k = LENGTH[i] / STEP,
        // a shrimp on its way down
        lump = 1 + 0.42 * Math.exp(-(((1 - this.gulp / 0.55 - u) / 0.07) ** 2));
      across.crossVectors(y, SIDE[i]);
      side.copy(SIDE[i]).multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a));
      across.crossVectors(y, side).multiplyScalar(lump);
      side.multiplyScalar(lump);
      at.copy(neck[i]).addScaledVector(y, -k * i * STEP); // in the shape, this joint is i steps up
      this.write(JOINT.neck + i, M.makeBasis(across, other.copy(y).multiplyScalar(k), side).setPosition(at));
    }
  }
  // A bone from a to b. In the shape it lies along y and is "long" long. side: where its z points, as well as possible;
  // spare: another direction, for when the bone itself points that way
  bone(joint, a, b, long, side, spare, thick = 1) {
    along.subVectors(b, a);
    const l = along.length() || 1e-3;
    along.divideScalar(l);
    const z = Math.abs(along.dot(side)) > 0.93 ? spare : side;
    other.copy(z).addScaledVector(along, -z.dot(along)).normalize();
    across.crossVectors(along, other).multiplyScalar(thick);
    M.makeBasis(across, along.multiplyScalar(l / long), other.multiplyScalar(thick)).setPosition(a);
    this.write(joint, M);
  }
  write(joint, matrix) {
    this.joints.write(joint, matrix);
  }
}

// feathers of the tail side by side, for phones. Counted from its root, like tailFeathers()
function fan(list) {
  const ribbon = [];
  for (const { x, long, tone, ahead = 0 } of list) {
    const g = new THREE.PlaneGeometry(0.036, long, 2, 1).translate(0, long / 2, 0);
    g.rotateX(-Math.PI / 2 - 0.2)
      .rotateY(Math.PI / 2 + x * 0.17)
      .translate(ahead - 0.01, 0.018 + ahead * 0.6 - 0.012 * Math.abs(x), x * 0.026);
    const n = g.attributes.position.count,
      kind = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) kind.set([tone, 0, hash(x * 9 + 3)], i * 3);
    g.setAttribute('aKind', new THREE.BufferAttribute(kind, 3));
    g.setAttribute('aLoose', new THREE.BufferAttribute(new Float32Array(n), 1));
    ribbon.push(g);
  }
  return THREE.mergeGeometries(ribbon);
}

// made once, used for every picture
const M = new THREE.Matrix4(),
  MB = new THREE.Matrix4(),
  MH = new THREE.Matrix4(),
  BACK = new THREE.Matrix4(),
  TAIL = new THREE.Matrix4(),
  FOLD = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  EULER = new THREE.Euler(),
  SCALE = V(1, 1, 1),
  RIGHT = V(0, 0, 1),
  AHEAD = V(1, 0, 0),
  ABOVE = V(0, 1, 0),
  ALONG = Array.from({ length: NECKS }, () => V(0, 0, 0)),
  SIDE = Array.from({ length: NECKS }, () => V(0, 0, 0)),
  LENGTH = new Float32Array(NECKS),
  side = V(0, 0, 0),
  across = V(0, 0, 0),
  along = V(0, 0, 0),
  other = V(0, 0, 0),
  at = V(0, 0, 0);
