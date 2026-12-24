/*
  feathers.js: loose feathers that fly off when the flamingo lands hard, stumbles or crashes. They are caught by the
  air at once, sway down like real ones and stay on the road for a while. They have the colours of the bird.
*/
import * as THREE from './three.module.min.js';
import { TAU, clamp } from './sums.js';

const SINKS = 0.75; // m/s: a feather never falls faster
const LIVES = 3.2; // seconds

export class Feathers {
  constructor(bird, many) {
    this.bird = bird;
    this.mesh = new THREE.InstancedMesh(bird.shape.feather, bird.mat.feather, many);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = false;
    this.mesh.visible = false;
    this.next = 0;
    this.all = Array.from({ length: many }, () => ({
      age: LIVES,
      at: new THREE.Vector3(),
      go: new THREE.Vector3(),
      turn: Math.random() * TAU, // which way it lies, and how fast that changes
      spin: 0,
      size: 1,
      floor: 0,
    }));
  }
  // so many of them, from the point at. go: the speed they start with, wild: how far they are thrown about
  fly(many, at, go, wild, floor = 0) {
    const { array } = this.mesh.instanceColor;
    for (let n = 0; n < many; n++) {
      const i = this.next,
        f = this.all[i];
      this.next = (i + 1) % this.all.length;
      f.age = 0;
      f.at.set(at.x + spread(0.25), at.y + spread(0.2), at.z + spread(0.2));
      f.go.set(go.x + spread(wild), go.y + Math.random() * wild, go.z + spread(wild));
      f.spin = spread(5);
      f.size = 0.8 + Math.random() * 1.1;
      f.floor = floor;
      const dark = Math.random() < 0.12 ? 1 : 0; // a few black ones from the wings
      this.bird.dye.at(0.3 + Math.random() * 0.4, dark, array, i * 3, 1.15);
    }
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.visible = true;
  }
  step(dt) {
    if (!this.mesh.visible) return;
    let alive = false;
    for (const f of this.all) {
      if (f.age >= LIVES) continue;
      alive = true;
      f.age += dt;
      const brake = Math.exp(-3.4 * dt);
      f.go.x *= brake;
      f.go.z *= brake;
      f.go.y = -SINKS + (f.go.y + SINKS) * brake;
      if (f.at.y > f.floor + 0.02) {
        f.at.addScaledVector(f.go, dt);
        f.at.x += Math.sin(f.age * 3.1 + f.turn) * 0.5 * dt;
        f.at.z += Math.cos(f.age * 3.7 + f.turn) * 0.7 * dt;
        f.turn += f.spin * dt;
      } else f.at.y = f.floor + 0.02;
    }
    this.mesh.visible = alive;
  }
  // ox: where the scene begins on the road
  draw(ox) {
    if (!this.mesh.visible) return;
    this.all.forEach((f, i) => {
      const lies = f.at.y <= f.floor + 0.021,
        rock = lies ? 0 : Math.sin(f.age * 5 + f.turn) * 0.9,
        size = f.size * clamp((LIVES - f.age) * 3, 0, 1);
      TURN.setFromEuler(EULER.set(rock, f.turn, lies ? 0 : rock * 0.6));
      M.compose(AT.set(f.at.x - ox, f.at.y, f.at.z), TURN, SIZE.setScalar(size || 1e-6));
      this.mesh.setMatrixAt(i, M);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() {
    for (const f of this.all) f.age = LIVES;
    this.mesh.visible = false;
  }
}
const spread = much => (Math.random() - 0.5) * 2 * much,
  AT = new THREE.Vector3(),
  SIZE = new THREE.Vector3(),
  TURN = new THREE.Quaternion(),
  EULER = new THREE.Euler(),
  M = new THREE.Matrix4();
