/*
  glows.js: everything about the tools that is made of light: the glow behind a thing to pick up, the flame of the
  rocket and its light on the road, the rings that run towards the magnet.

  They are flat pictures that add their light to what is behind them, all drawn in one go. Nobody owns a fixed one:
  before every picture start() clears the list, everybody adds what is needed, and done() hands it to the graphics chip.
*/
import * as THREE from './three.module.min.js';
import { onPhone } from './kit.js';
import { soft } from './soft.js';

const ROUND = 0, // a soft round glow that always faces the camera
  FLAME = 1, // a tongue of fire
  RING = 2, // a ring of light, flat, wherever its matrix puts it
  POOL = 3; // light that lies on the road
/*
  On phones light is added when the picture has got its final colours already, not before. Simply added, a weak light
  would burn a white hole into a bright road. So there it is laid over the picture like a second slide on the same
  screen: the brighter a spot is already, the less is added
*/
const SCREEN = {
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneMinusDstColorFactor,
  blendDst: THREE.OneFactor,
};

const material = () =>
  soft({
    adds: true,
    side: THREE.DoubleSide,
    ...(onPhone() && SCREEN),
    names: `
      #ifdef VERTEX
        attribute vec4 aLight;
      #endif
      varying vec4 vLight; varying float vAlong;          // vLight: red, green, blue, and what it is. vAlong: how much we look along the flame`,
    place: `
      vLight = aLight; vAlong = 0.;
      mat4 it = modelMatrix * instanceMatrix; vec3 middle = it[3].xyz, back = normalize(cameraPosition - middle);
      if (aLight.w < .5) at = middle + (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * (uv.x - .5) + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * (uv.y - .5)) * length(it[0].xyz);
      else if (aLight.w < 1.5) {                           // it starts in the middle, runs along x, and turns its broad side to us
        vec3 along = it[0].xyz; vAlong = abs(dot(normalize(along), back));
        at = middle + along * uv.x + normalize(cross(along, back)) * (uv.y - .5) * length(it[1].xyz);
      }`,
    look: `
      vec2 p = vUv * 2. - 1.; float r = length(p);
      if (vLight.w < .5) {
        float rays = .8 + .2 * sin(atan(p.y, p.x) * 7. + uTime * .9) * sin(atan(p.y, p.x) * 4. - uTime * .6);
        return vec4(vLight.rgb * (exp(-r * r * 5.) * rays + .35 * exp(-r * r * 26.)) * smoothstep(1., .7, r), 1.);
      }
      if (vLight.w > 2.5) return vec4(vLight.rgb * exp(-r * r * 4.) * smoothstep(1., .6, r), 1.);
      if (vLight.w > 1.5) return vec4(vLight.rgb * (smoothstep(.80, .92, r) * smoothstep(1., .93, r) + .2 * smoothstep(.3, .9, r) * smoothstep(1., .9, r)), 1.);
      // the flame. Three waves that run along it at different speeds make it lick and flicker
      float t = vUv.x, run = uTime * 17.;
      float lick = sin(t * 9. - run) * .5 + sin(t * 17. - run * 1.7 + 2.) * .3 + sin(t * 31. - run * 2.6 + p.y * 3.) * .2;
      float wide = mix(.34, .62, smoothstep(0., .22, t)) * pow(max(1. - t, 0.), .62) * (1. + .22 * lick * t);
      float across = abs(p.y + lick * .16 * t) / max(wide, .001);
      float fire = smoothstep(1., .25, across) * smoothstep(1., .55, t + .12 * lick);
      float heart = smoothstep(.62, .05, across) * smoothstep(.62 + .1 * lick, .05, t);
      vec3 hot = mix(vec3(8., 1.2, .08), vec3(14., 5.2, .6), smoothstep(.75, .1, across * (.5 + t)));
      return vec4((hot * fire + vec3(26., 20., 12.) * heart) * vLight.rgb * (1. - .45 * vAlong), 1.);`,
  });

export class Glows {
  constructor(most) {
    const shape = new THREE.PlaneGeometry(1, 1);
    this.light = new Float32Array(most * 4);
    shape.setAttribute(
      'aLight',
      new THREE.InstancedBufferAttribute(this.light, 4).setUsage(THREE.DynamicDrawUsage),
    );
    this.mesh = new THREE.InstancedMesh(shape, material(), most);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.most = most;
    this.many = 0;
  }
  start() {
    this.many = 0;
  }
  done() {
    this.mesh.count = this.many;
    this.mesh.visible = this.many > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.geometry.attributes.aLight.needsUpdate = true;
  }
  add(what, matrix, colour, much) {
    if (this.many === this.most || much <= 0) return;
    const at = this.many * 4;
    for (let i = 0; i < 3; i++) this.light[at + i] = colour[i] * much;
    this.light[at + 3] = what;
    this.mesh.setMatrixAt(this.many++, matrix);
  }
  // colour: red, green, blue, as light: sunlit white is about 6
  round(at, size, colour, much) {
    this.add(ROUND, M.makeScale(size, size, size).setPosition(at), colour, much);
  }
  flame(from, along, wide, much) {
    M.set(along.x, 0, 0, from.x, along.y, wide, 0, from.y, along.z, 0, 1, from.z, 0, 0, 0, 1);
    this.add(FLAME, M, WHITE, much);
  }
  ring(matrix, colour, much) {
    this.add(RING, matrix, colour, much);
  }
  // long: along the road, wide: across it
  pool(x, y, z, long, wide, colour, much) {
    M.makeRotationX(-Math.PI / 2)
      .scale(SIZE.set(long, wide, 1))
      .setPosition(x, y, z);
    this.add(POOL, M, colour, much);
  }
}
const M = new THREE.Matrix4(),
  SIZE = new THREE.Vector3(),
  WHITE = [1, 1, 1];
