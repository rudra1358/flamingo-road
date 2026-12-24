/*
  gear.js: the tools at the bicycle while they work. Each kind has a file of its own:

    gearsmall.js    the magnet at the handlebars, the flag for double points, the springs under the hubs
    gearrocket.js   the rocket on the carrier, and its fire
    gearcarpet.js   the flying carpet
    gearbungee.js   the cord, its hook, and the balloon it hangs from

  A tool has the methods parts() (what it is made of), reset(), event(), step() (time goes on) and draw() (put
  everything in its place). run.js says which tools are on: r.has[name] is how many seconds each of them has left.

  All tools but the bungee are one shape that hangs on joints, like the bicycle. So they are drawn in one go, no matter
  how many are on. Whatever is not there is shrunk to nothing. The light they give is in glows.js.
*/
import * as THREE from './three.module.min.js';
import { V } from './shapes.js';
import { BIKE, Joints } from './skeleton.js';
import { glue, toolMaterial } from './toolshapes.js';
import { Glows } from './glows.js';
import { Flag, Magnet, Springs } from './gearsmall.js';
import { Rocket, nozzle } from './gearrocket.js';
import { Carpet } from './gearcarpet.js';
import { Bungee } from './gearbungee.js';

export { nozzle };

export class Gear {
  constructor() {
    this.group = new THREE.Group();
    let first = 0;
    this.tools = [Magnet, Flag, Springs, Rocket, Carpet].map(Tool => {
      const tool = new Tool(first);
      tool.many = Tool.joints;
      first += Tool.joints;
      return tool;
    });
    this.joints = new Joints(first);
    this.solid = this.joints.mesh(
      glue(
        this.tools.flatMap(tool => tool.parts()),
        true,
      ),
      toolMaterial(),
    );
    this.solid.castShadow = this.solid.receiveShadow = true;
    this.bungee = new Bungee();
    this.glows = new Glows(24);
    this.group.add(this.solid, this.bungee.mesh, this.glows.mesh);

    // where the bicycle is, for the tools that are fixed to it
    this.frame = new THREE.Matrix4();
    this.fork = new THREE.Matrix4(); // what turns with the handlebars
    this.floor = 0; // the height of the road, seen from the rider
    this.still = false; // the player has asked for less movement
  }
  reset(r) {
    for (const tool of [...this.tools, this.bungee]) tool.reset(r);
  }
  event(name, r) {
    for (const tool of this.tools) if (tool.event) tool.event(name, r);
  }
  step(r, dt, pose) {
    for (const tool of this.tools) tool.step(r, dt, pose);
    this.bungee.step(r, dt);
  }
  draw(pose, r, time) {
    this.still = time === 0;
    this.place(pose, r);
    this.glows.start();
    let any = false;
    for (const tool of this.tools) {
      const shown = tool.shown ?? tool.stay.shown;
      if (shown) tool.draw(this, pose, r);
      else for (let i = 0; i < tool.many; i++) this.hide(tool.first + i);
      any ||= shown;
    }
    this.solid.visible = any;
    this.bungee.mesh.visible = this.bungee.shown;
    if (this.bungee.shown) this.bungee.draw(this, pose, r);
    this.glows.done();
  }
  place({ bike }, r) {
    this.frame.compose(bike.at, bike.turn, ONE);
    this.fork
      .copy(this.frame)
      .multiply(M.makeTranslation(PIVOT.x, PIVOT.y, 0))
      .multiply(M.makeRotationAxis(AXIS, -bike.steer))
      .multiply(M.makeTranslation(-PIVOT.x, -PIVOT.y, 0));
    this.floor = r.floor - r.h;
  }
  // how strongly a tool glows while its time runs out. pulse: 0 to 1. A steady glow for those who do not want flashes
  warning(pulse) {
    if (!this.still) return pulse;
    return pulse > 0 ? 0.5 : 0;
  }
  write(joint, matrix) {
    this.joints.write(joint, matrix);
  }
  hide(joint) {
    this.joints.write(joint, NOTHING);
  }
}
const [px, py] = BIKE.steering.through,
  PIVOT = V(px, py, 0),
  AXIS = V(...BIKE.steering.along, 0).normalize(),
  ONE = V(1, 1, 1),
  M = new THREE.Matrix4(),
  NOTHING = new THREE.Matrix4().makeScale(0, 0, 0);
