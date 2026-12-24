/*
  light.js: the sun (at night the moon) and its shadows.

  Shadows work like this: before each picture the scene is drawn once as the sun sees it. What the sun cannot see
  lies in the shade. One such picture has to cover the whole road, 60 x 48 m, so each of its dots is as big as a coin:
  good enough for trucks and trees, but a bicycle would lose its spokes. Therefore a laptop draws two of them:

    wide   everything except the rider
    near   the rider alone, only 3.4 m wide and very sharp

  air.js puts the two together. Only the wide one gives light; the other one is there for its shadow picture.
  A phone draws the same two, but much smaller, and the wide one is cut to fit the road in front of us.
*/
import * as THREE from './three.module.min.js';
import { sunlight } from './sky.js';
import { LOOK, SUN, sunshine } from './phone.js';
import { V } from './shapes.js';

const lamp = (power, size, box) => {
  const light = new THREE.DirectionalLight(0xffffff, power);
  light.castShadow = true;
  light.shadow.mapSize.setScalar(size);
  Object.assign(light.shadow.camera, box);
  return light;
};

export class Light {
  constructor(renderer, scene, rider) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    this.wide = lamp(1, 4096, { left: -30, right: 30, top: 24, bottom: -24, near: 1, far: 160 });
    Object.assign(this.wide.shadow, { bias: -0.0005, normalBias: 0.03, radius: 2 });
    this.near = lamp(0, 2048, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 1, far: 90 });
    Object.assign(this.near.shadow, { bias: -0.00006, normalBias: 0.0085, radius: 1.6 });
    scene.add(this.wide, this.wide.target, this.near, this.near.target);

    this.sun = new THREE.Vector3(0, 1, 0); // the direction it shines from
    this.share(renderer.shadowMap, rider);
  }
  // three.js would draw everything into both pictures. This way each one gets only its own part
  share(shadowMap, rider) {
    const draw = shadowMap.render;
    shadowMap.render = (lights, scene, camera) => {
      const shown = rider.visible;
      for (const light of lights) {
        const near = light === this.near;
        rider.visible = shown && near;
        draw.call(shadowMap, [light], near ? rider : scene, camera);
      }
      rider.visible = shown;
    };
  }

  // the light of a place. look: the field "sky" of the place, with everything that was left out filled in
  shine(look, sun) {
    this.sun = sun;
    const colour = look.moon || sunlight(sun.y, look.dusty);
    this.wide.color.setRGB(...colour);
    this.wide.intensity = SUN * (look.power ?? 1);
    sunshine(look, colour);
  }
  // the shadow pictures go along with the rider at (x, h, z). The wide one moves in steps, or its edges would crawl
  follow(x, h, z) {
    this.aim(this.wide, Math.round((x + 17) * 4) / 4, 0, 0, 75);
    this.aim(this.near, x + 0.05, h + 0.95, z, 60);
  }
  aim(light, x, y, z, away) {
    light.target.position.set(x, y, z);
    light.position.copy(this.sun).multiplyScalar(away).add(light.target.position);
    light.target.updateMatrixWorld();
  }
}

/*
  The same two lights for phones, with small pictures: 1024 points for the road and 512 for the rider. The light itself
  is worked out in phone.js; here the lights only say where the shadows are.
*/
export class PhoneLight extends Light {
  constructor(renderer, scene, rider) {
    super(renderer, scene, rider);
    this.picture(this.wide, 1024, LOOK.uShadow, LOOK.uShade);
    this.picture(this.near, 512, LOOK.uClose, LOOK.uCloseAt);
    Object.assign(this.wide.shadow, { bias: -0.0012 });
    Object.assign(this.near.shadow, { bias: -0.0002 });
  }
  // three.js would make this picture itself, but later than we need it
  picture({ shadow }, size, uPicture, uWhere) {
    const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    depth.format = THREE.DepthFormat;
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    shadow.map = new THREE.WebGLRenderTarget(size, size);
    shadow.map.depthTexture = depth;
    shadow.mapSize.setScalar(size);
    uPicture.value = depth;
    uWhere.value = shadow.matrix;
  }
  shine(look, sun) {
    super.shine(look, sun);
    this.fit();
  }
  // the smallest picture that holds the road from 21 m behind to 30 m ahead of its middle, and things up to 3 m high
  fit() {
    const f = this.sun.clone().negate(),
      right = V(0, 1, 0).cross(f).negate().normalize(),
      up = right.clone().cross(f).normalize(),
      a = [],
      b = [];
    for (const x of [-21, 30])
      for (const y of [0, 3])
        for (const z of [-8, 8]) {
          const p = V(x, y, z);
          a.push(p.dot(right));
          b.push(p.dot(up));
        }
    const { camera, mapSize } = this.wide.shadow;
    Object.assign(camera, {
      left: Math.min(...a),
      right: Math.max(...a),
      bottom: Math.min(...b),
      top: Math.max(...b),
    });
    camera.updateProjectionMatrix();
    this.dot = {
      right,
      up,
      wide: (camera.right - camera.left) / mapSize.x,
      high: (camera.top - camera.bottom) / mapSize.y,
    };
  }
  // The wide one moves on by whole dots of its picture, or the edges of all shadows would crawl.
  // x: the rider in the scene; h: his height; far: how far along the road he is
  follow(x, h, z, far) {
    const { right, up, wide, high } = this.dot,
      a = (far + 16) * right.x,
      b = (far + 16) * up.x,
      at = V(x + 16, 0, 0);
    at.addScaledVector(right, Math.round(a / wide) * wide - a).addScaledVector(
      up,
      Math.round(b / high) * high - b,
    );
    this.aim(this.wide, at.x, at.y, at.z, 75);
    this.aim(this.near, x + 0.05, h + 0.95, z, 60);
  }
}
