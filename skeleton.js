/*
  skeleton.js: what the movement (motion.js), the bird, the bicycle and the tools have to agree on: a few sizes, and
  the pose, a list of where every joint is at one moment. motion.js fills it in. The others only draw it.

  Where:  counted from the spot on the road below the rider. x ahead, y up, z to the right. In metres.
  Turns:  roll  + leans to the right      yaw    + turns to the right
          pitch + lifts the front         steer  + turns the front wheel to the right      In radians.
*/
import * as THREE from './three.module.min.js';
import { V } from './shapes.js';

// the bicycle when it stands straight: its wheels touch the road at x = back and x = front
export const BIKE = {
  back: -0.47,
  front: 0.59,
  wheel: 0.34, // the hubs, and the radius of the wheels
  pedals: [-0.03, 0.29],
  crank: 0.165,
  tread: 0.138, // the axle of the pedals, how long the cranks are, how far out the feet are
  saddle: [-0.255, 0.955],
  grip: [0.274, 1.058, 0.281], // where the end of a wing lies on the handlebars (the right one; the left one has -z)
  steering: { through: [0.395, 0.865], along: [-0.318, 0.948] }, // the line the front fork turns about
  rack: [-0.535, 0.775], // the middle of the carrier, where the rocket goes
};
// the bones of the flamingo. hip, shoulder and chest are counted from the middle of the body, along the body
export const BIRD = {
  sits: [-0.21, 1.185],
  leans: 0.3, // the middle of the body when riding calmly, and how much it is pitched up
  neck: 0.82,
  points: 27,
  nape: [-0.026, -0.01], // length of the neck, points along it, and where it meets the head (seen from the head)
  thigh: 0.46,
  shin: 0.505,
  sole: 0.028, // sole: how far the joint of the foot is above the pedal or the road
  arm: 0.215,
  fore: 0.265,
  hand: 0.31, // the wing has three bones, like every bird's: shoulder - elbow - wrist - end of the hand
  hip: [0.03, -0.13, 0.052],
  shoulder: [0.14, 0.055, 0.091],
  chest: [0.235, 0.075, 0],
  elbow: [-0.2, -0.07, 0.034],
  wrist: [0.06, -0.105, 0.062], // of the folded wing, counted from the shoulder: a flat Z along the flank
};

export function newPose() {
  const part = more => ({ at: V(0, 0, 0), turn: new THREE.Quaternion(), ...more });
  return {
    bike: part({ steer: 0, crank: 0, wheels: [0, 0], sink: 0 }), // crank 0: the right pedal is at the top. wheels: how far the back and the front one have turned. sink: how far the tyres are pressed in
    body: part(), // the middle of the body; its own x axis runs along the back, towards the neck
    neck: Array.from({ length: BIRD.points }, () => V(0, 0, 0)), // a curve from the chest to the nape
    head: part({ beak: 0, shut: 0 }), // the middle of the skull; its own x axis is where it looks. beak: 0 closed, 1 open. shut: the eyes
    legs: [0, 1].map(() => ({
      hip: V(0, 0, 0),
      knee: V(0, 0, 0),
      foot: V(0, 0, 0),
      turn: new THREE.Quaternion(),
    })), // right, left. foot: the joint above it. turn: of the foot
    wings: [0, 1].map(() => ({
      shoulder: V(0, 0, 0),
      elbow: V(0, 0, 0),
      wrist: V(0, 0, 0),
      hand: V(0, 0, 0),
      open: 0,
      up: 0,
    })), // right, left. open: 0 folded, with the hand on the handlebars, 1 spread. up: the beat, -1 down, 1 up
    tail: { pitch: 0, yaw: 0, fan: 0 }, // fan: 0 closed, 1 spread to brake
    wind: 0, // how hard the air pulls at the feathers: 0 still, 1 fast
    loose: false, // true: nobody is on the saddle (after a crash)
  };
}

/*
  A skeleton for a shape that bends, or that has parts which turn: every point of it hangs on one or two joints
  (skinIndex, skinWeight), and each joint is a matrix. That way a whole bird is one thing to draw instead of thirty.
  three.js would work the matrices out from a tree of bones. We know them already, so they are only written down.
*/
export class Joints {
  constructor(many) {
    const bones = Array.from({ length: many }, () => new THREE.Bone());
    this.skeleton = new THREE.Skeleton(
      bones,
      bones.map(() => new THREE.Matrix4()),
    );
    this.skeleton.update = () => {
      if (this.skeleton.boneTexture) this.skeleton.boneTexture.needsUpdate = true;
    };
  }
  write(joint, matrix) {
    matrix.toArray(this.skeleton.boneMatrices, joint * 16);
  }
  // a mesh that hangs on these joints
  mesh(shape, material) {
    const mesh = new THREE.SkinnedMesh(shape, material);
    mesh.bindMode = THREE.DetachedBindMode; // the joints are counted from the group the mesh is in
    mesh.bind(this.skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false; // three.js does not know where the joints have taken it
    return mesh;
  }
}

// roll, yaw and pitch as one turn
const E = new THREE.Euler();
export const turned = (q, roll, yaw, pitch) => q.setFromEuler(E.set(roll, -yaw, pitch, 'YZX'));

// where a point of the bicycle is. (x, y, z) is where it would be if the bicycle stood straight
export const onBike = (pose, x, y, z, out = V(0, 0, 0)) =>
  out.set(x, y, z).applyQuaternion(pose.bike.turn).add(pose.bike.at);
// the same for everything that turns with the handlebars
const P0 = V(BIKE.steering.through[0], BIKE.steering.through[1], 0),
  AX = V(BIKE.steering.along[0], BIKE.steering.along[1], 0).normalize();
export const onFork = (pose, x, y, z, out = V(0, 0, 0)) => {
  out.set(x, y, z).sub(P0).applyAxisAngle(AX, -pose.bike.steer).add(P0);
  return onBike(pose, out.x, out.y, out.z, out);
};
// the same for a point of the body
export const onBody = (pose, x, y, z, out = V(0, 0, 0)) =>
  out.set(x, y, z).applyQuaternion(pose.body.turn).add(pose.body.at);
