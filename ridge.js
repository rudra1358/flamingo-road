/*
  ridge.js: the mountain at the end of every place, which the road goes through. The gate and the tunnel itself are in
  tunnel.js.

  A real mountain has millions of stones and bushes, and nobody can draw them all sixty times a second. But we always
  come towards it on the same road. So a finished picture of it is enough, with sun and shadow already in it: what an
  eye sees that stands on the road before the gate.

  On a flat board this would look like a stage set, because nothing in it would move when we do. So the picture lies on
  a sheet that is bent like the mountain itself. Think of a straight line from that eye through every point of the
  picture. reliefs.js knows how far away the rock is on 160 x 25 of these lines, and there we put the corners of the
  sheet. From the spot where the eye stood nobody could tell that the sheet is bent, because every corner has only moved
  along its own line. But as we ride on, near slopes move past the far ones, just as real ones do. What the eye could
  not see, behind a crest, is missing. There the picture gets stretched, but we stay so close to the lines of that eye
  that it hardly shows.

  The nearer we come, the bigger the dots of the picture get, until it looks blurry. So several eyes stood on the road,
  one behind the other, and every mountain has three pictures, that of the coast even five. On the way from one eye to
  the next we change over to the next picture.

  It is cheap because all the hard work, millions of stones in light and shade, was done once, long before the game
  began. What is left is a mesh of 8,000 triangles, and one look into one picture for every point on the screen. Close
  by, five more looks add the grain of the rock, and while we change over there are two such meshes.
*/
import * as THREE from './three.module.min.js';
import { photo } from './kit.js';
import { fetched, unpacked } from './phone.js';
import { RELIEFS } from './reliefs.js';
import { soft } from './soft.js';
import { clamp, lerp, smooth } from './sums.js';

const DEGREE = Math.PI / 180,
  FAR = RELIEFS.salt.eyes[0], // the first eye stood on the same spot before every mountain
  WIDE = 72 * DEGREE, // all pictures reach so far to the left and to the right
  // Changing over to the next picture. It begins to show when we are 1.44 times as far from the gate as its eye was.
  // At 1.19 times it covers the one before completely, and only then that one fades away behind it. So the sky never
  // shines through the mountain
  SHOWS = 1.44,
  COVERS = 1.19,
  ALONE = 1.12,
  COMES = 1.2, // seconds until a mountain has faded in, if it was not there from the beginning ...
  GOES = 0.5, // ... and until it has faded away
  // The gate is a hole in the mountain. So many metres to both sides of the road the sheet does not reach the ground,
  // but ends behind the wall of the gate: so many metres behind its front, and so high above the road
  GATE = 10,
  WALL = 1,
  EDGE = 9.3,
  ROOT = 6, // elsewhere it goes on so many metres into the ground, or one could look under it
  ROCK = 'rock_grey_color.webp',
  RED_ROCK = 'rock_red_color.webp'; // on the coast

// the direction in which column u of a picture lies, u from 0 to 1. even: how evenly they are spread, see reliefs.js
const direction = (u, even) => {
  const t = 2 * u - 1;
  return WIDE * (even * t + (1 - even) * t * t * t);
};
// a list of numbers that was packed into text (see reliefs.js)
const unpack = (text, step) => {
  const bytes = Uint8Array.from(atob(text), c => c.charCodeAt(0));
  return Float32Array.from(new Int16Array(bytes.buffer), v => v * step);
};

/*
  The bent sheet. Its rows, from below: the root in the ground, the foot, everything up to the skyline, and a strip
  above that, as far away as the skyline, for the trees that stand on it.
  upright: see middles(), rest: waits for the next picture of the game if this has taken too long already
*/
async function bend(eye, { columns, rows }, upright, rest) {
  const [foot, sky, top] = ['foot', 'sky', 'top'].map(k => unpack(eye[k], 0.01 * DEGREE)),
    away = unpack(eye.away, 0.05),
    pos = [],
    uv = [],
    turned = [], // how far the sheet turns to the side: 0 = it faces us, 1 = it runs along the road
    far = []; // how far away every corner is
  const turn = i => direction(i / (columns - 1), eye.even),
    above = i => Math.abs(eye.x * Math.tan(turn(i))) < GATE;
  const all = Array.from({ length: columns }, (_, i) => ({
    u: i / (columns - 1),
    x: Math.cos(turn(i)),
    z: Math.sin(turn(i)),
    root: above(i) ? 0 : ROOT,
    // Above the gate no point may be nearer or lower than the edge behind the wall. The first columns beside the gate
    // have to stay behind the wall too, because from there the sheet climbs to that edge
    least: above(i - 1) || above(i) || above(i + 1) ? WALL - eye.x : 0,
    lowest: above(i) ? Math.atan(((EDGE - eye.y) / (WALL - eye.x)) * Math.cos(turn(i))) : -1,
  }));
  for (let j = -1; j <= rows + 1; j++) {
    const row = clamp(j, 0, rows);
    all.forEach(({ u, x, z, root, least, lowest }, i) => {
      const up = j > rows ? top[i] : Math.max(lowest, lerp(foot[i], sky[i], row / rows)),
        r = Math.max(away[row * columns + i], least / x);
      pos.push(eye.x + r * x, eye.y + r * Math.tan(up) - (j < 0 ? root : 0), r * z);
      uv.push(u, (eye.high * DEGREE - up) / ((eye.high - eye.low) * DEGREE));
      far.push(r);
    });
    for (let i = 0; i < columns; i++) {
      const [a, b] = [Math.max(0, i - 1), Math.min(columns - 1, i + 1)].map(n => ((j + 1) * columns + n) * 3),
        [x, z] = [Math.abs(pos[b] - pos[a]), Math.abs(pos[b + 2] - pos[a + 2])];
      turned.push(x / (x + z));
    }
    await rest();
  }
  // Two triangles for every four neighbours. The far ones come first: the edge of the picture is soft, and what
  // lies behind a soft edge has to be there already when it is drawn
  const fours = [];
  for (let n = 0; n < (rows + 2) * columns; n++) if ((n + 1) % columns) fours.push(n);
  fours.sort((a, b) => far[b] - far[a]);
  await rest();
  const index = [];
  for (const a of fours) {
    const [b, c, d] = [a + 1, a + columns, a + columns + 1];
    // cut along the diagonal that is less steep, so that crests do not look like saws
    if (Math.abs(far[a] - far[d]) < Math.abs(far[b] - far[c])) index.push(a, b, d, a, d, c);
    else index.push(a, b, c, b, d, c);
  }
  await rest();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('turned', new THREE.Float32BufferAttribute(turned, 1));
  if (upright) g.setAttribute('middle', new THREE.Float32BufferAttribute(middles(eye, all, far), 3));
  g.setIndex(index);
  return g;
}
/*
  In the snow, firs are painted on slopes that run away from us. There the top of a fir lies on a farther spot of the
  sheet than its foot. The eye cannot tell, but from any other spot the whole forest would lean over like in a storm. So
  the columns of the sheet are kept upright: the shader (see PLACE) moves every corner to the side, until we see it in
  the same direction as the middle of its column.
  This gives back three numbers for every corner: x and z of that middle, and how much the corner has to obey. What is
  far away from the eye stays where it is, because there nobody can see single firs
*/
function middles(eye, all, far) {
  const obeys = far.map(r => 1 - smooth(110, 220, r)),
    columns = all.length,
    middle = all.map(({ x, z }, i) => {
      let much = 0,
        sum = 0;
      for (let n = i; n < far.length; n += columns) {
        much += obeys[n] + 1e-6;
        sum += (obeys[n] + 1e-6) / far[n];
      }
      return [eye.x + (x * much) / sum, (z * much) / sum];
    });
  return far.flatMap((_, n) => [...middle[n % columns], obeys[n]]);
}

/*
  The picture, and close by the rock. Rock is laid on from two sides, from the front and from the side of the road, and
  where the sheet turns from one to the other the two are mixed. It only makes the picture a little darker here and
  brighter there, so it is divided by its own average, the smallest of its mipmaps.
  Snow has no stones: everything as bright and blue as that stays as it is.
  On the coast a wall of red rock runs right beside the road (RED). It gets another photo, with layers and deep cracks,
  and that one works harder. The bushes on the wall are greener than red, so they stay as they are.
  Where the sheet comes out of the ground it begins softly, or the two would meet in a line as sharp as a knife. But
  only where we look down on that spot. If we look up, there is no more ground behind the sheet, and the sky would shine
  through. Right behind the gate it is always solid: the picture has a hole there that is a little bigger than the gate.
*/
const NAMES = /* glsl */ `
  uniform sampler2D uPicture; uniform float uBright, uShown, uBlurry, uClose; // uClose: is any of it that near
  varying vec4 vFrom, vMix; // vMix: how much from the side, how near, how solid, how close to the gate
  #ifdef PILE
    uniform sampler2DArray uPhotos; uniform float uRock;
    #define ROCK(p) texture(uPhotos, vec3(p, uRock)).g
    #define EVEN textureLod(uPhotos, vec3(.5, .5, uRock), 20.).g
  #else
    uniform sampler2D uRock;
    #define ROCK(p) texture(uRock, p).g
    #define EVEN textureLod(uRock, vec2(.5), 20.).g
  #endif`;
const PLACE = /* glsl */ `
  #ifdef UPRIGHT
    float ahead = at.x - cameraPosition.x; vec2 d = vec2(ahead, ahead + middle.x - position.x); // corner, middle
    if (min(d.x, d.y) > 4.) {
      vec2 bent = uBend.x * d * d / (1. + d * d * uBend.z); // the road turns, and everything with it (see air.js)
      float z = cameraPosition.z + (middle.y - cameraPosition.z + bent.y) * d.x / d.y - bent.x;
      at.z = mix(at.z, z, middle.z * smoothstep(.35, .15, abs(z - at.z) / d.x)); // but never very far
    }
  #endif
  vFrom = vec4(position.z, position.y + .7 * position.x, position.x, position.y + .7 * abs(position.z));
  vMix.x = smoothstep(.35, .65, turned);
  vMix.y = smoothstep(uBlurry, uBlurry / 4., distance(at, cameraPosition));
  float slope = (at.y - cameraPosition.y) / distance(at.xz, cameraPosition.xz);
  vMix.z = max((at.y - heightAt(at.x + uOrigin, at.z)) / 1.5, 1. + slope * 40.);
  vMix.w = float(abs(position.z) < 12. && position.y > 5. && position.y < 14.);`;
const PAINT = /* glsl */ `
  vec4 c = texture2D(uPicture, vUv);
  c.a = max(c.a * clamp(vMix.z, 0., 1.), vMix.w);
  if (c.a < .02) discard;
  if (uClose > 0.) {
  #ifdef RED
    vec3 around = textureLod(uPicture, vUv, 3.).rgb;
    float grain = ROCK(vFrom.zw / 19.) * ROCK(vFrom.zw / 8.) / (EVEN * EVEN),
      red = smoothstep(.85, 1.15, around.r / max(around.g, 1e-4));
    c.rgb *= mix(1., min(1.2 * pow(grain, 1.4), 3.), vMix.y * vMix.x * red);
  #else
    float wide = mix(ROCK(vFrom.xy / 19.), ROCK(vFrom.zw / 19.), vMix.x),
      fine = mix(ROCK(vFrom.xy / 5.), ROCK(vFrom.zw / 5.), vMix.x), even = EVEN,
      snow = smoothstep(1.05, 2.8, c.b * uBright);
    c.rgb *= mix(1., wide * fine / (even * even), vMix.y * (1. - snow));
  #endif
  }
  return vec4(c.rgb * uBright, c.a * uShown);`;

/*
  Standing water mirrors the mountain: road.js and phoneroad.js ask for every wet point what its mirrored ray meets.
  To find that out quickly, the mountain is taken for a round wall, 300 m around the spot where the far eye stood. The
  ripples on the water hide the difference. They also blur the mirror image (1.5 mipmaps), and part of the water always
  tips up to the sky (so .7 and not 1).
*/
export const MIRRORED = {
  // uGate: where the gate is, uShine: how bright a white point of the picture is, uSolid: 0 = no mountain in sight
  uniforms: { uMountain: { value: null }, uGate: { value: 0 }, uShine: { value: 0 }, uSolid: { value: 0 } },
  glsl: /* glsl */ `
  uniform sampler2D uMountain; uniform float uGate, uShine, uSolid;
  // the ray starts at p and goes in direction r. The alpha is 0 where it misses the mountain
  vec4 mountainAt(vec3 p, vec3 r) {
    vec2 from = p.xz - vec2(uGate - 260., 0.), way = normalize(r.xz);
    float back = dot(from, way), s = back * back - dot(from, from) + 9e4;
    if (uSolid <= 0. || s < 0.) return vec4(0.);
    float far = sqrt(s) - back, high = p.y + far * r.y / length(r.xz);
    vec2 to = from + way * far;
    // the column with this direction: the reverse of direction() above, but only for even = 0.5 as in all far pictures
    float t = 1.1547 * sinh(asinh(2.5981 * atan(to.y, to.x) / ${(WIDE / 2).toFixed(4)}) / 3.);
    float up = atan(high - 9., 300.);
    float row = (${(FAR.high * DEGREE).toFixed(4)} - up) / ${((FAR.high - FAR.low) * DEGREE).toFixed(4)};
    vec4 c = textureLod(uMountain, vec2(.5 + .5 * t, row), 1.5);
    return vec4(airHaze(c.rgb * uShine, vec3(uGate - 260. + to.x, high, to.y)), .7 * uSolid * c.a * step(abs(t), 1.));
  }`,
};

// One picture on its sheet. kit: the workshop of the place that ends at this mountain, id: the name of that place,
// number: which of its eyes, from 0, land: the piece of shader that knows how high the land is there (see road.js)
class Sheet {
  constructor(kit, id, number, land) {
    const { stack } = kit,
      relief = RELIEFS[id],
      eye = relief.eyes[number];
    Object.assign(this, { kit, number, relief, eye });
    this.upright = id === 'snow' && number > 0;
    const red = id === 'coast',
      rock = red ? RED_ROCK : ROCK;
    this.name = `${stack ? 'small/' : ''}ridge_${id}_${eye.name}.webp`;
    if (!number) this.send(); // the others are needed much later
    this.there = false; // true: the graphics chip has its picture
    this.picture = new THREE.Texture();
    this.picture.colorSpace = THREE.SRGBColorSpace;
    this.picture.flipY = false;
    this.picture.anisotropy = stack ? 2 : 8;
    this.rock = stack ? null : photo(rock);
    this.shown = { value: 1 };
    this.close = { value: 0 };
    const uniforms = {
      uPicture: { value: this.picture },
      uBright: { value: relief.bright },
      uShown: this.shown,
      uBlurry: { value: eye.blurry },
      uClose: this.close,
      uRock: { value: stack ? stack.photo(rock) : this.rock },
    };
    if (stack) uniforms.uPhotos = { value: stack.texture };
    const corners = `attribute float turned; ${this.upright ? 'attribute vec3 middle;' : ''}`;
    this.material = soft({
      names: `${NAMES}\n#ifdef VERTEX\n${corners} ${land}\n#endif`,
      place: PLACE,
      look: PAINT,
      uniforms,
      defines: { ...(stack && { PILE: '' }), ...(red && { RED: '' }), ...(this.upright && { UPRIGHT: '' }) },
      side: THREE.DoubleSide,
      depthWrite: true, // unlike smoke it hides what is behind it
    });
  }
  async build() {
    const { eye, relief } = this,
      shape = await bend(eye, relief, this.upright, () => this.kit.rest());
    this.mesh = new THREE.Mesh(shape, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = this.number - 12; // before smoke, mist and everything else one can see through
    this.kit.group.add(this.mesh);
    // The grain of the rock is only worked out when some corner is closer to us than "blurry". That begins so many
    // metres before the gate (we ride up to 5 m beside the middle of the road)
    this.grain = -Infinity;
    for (let at = shape.attributes.position, i = 0; i < at.count; i++) {
      const beside = Math.max(0, Math.abs(at.getZ(i)) - 5);
      if (beside < eye.blurry)
        this.grain = Math.max(this.grain, Math.sqrt(eye.blurry ** 2 - beside ** 2) - at.getX(i));
    }
  }
  // ask for the file. What to do if it does not come is up to bring()
  send() {
    this.file = fetched(this.name);
    this.file.catch(() => {});
  }
  // gets the picture, unless it is there or on its way already
  load(rest) {
    if (!this.there) this.job ||= this.bring(rest).finally(() => (this.job = null));
    return this.job;
  }
  async bring(rest) {
    if (!this.file) this.send();
    let image;
    try {
      image = await unpacked(await this.file);
    } catch {
      this.file = null; // so it is asked for again the next time
      if (this.number) return; // the sheet before this one stays, it only looks blurry in the end
      image = greyPicture(); // better a grey mountain than none
    }
    this.picture.image = image;
    this.picture.needsUpdate = true;
    this.kit.renderer.initTexture(this.picture);
    this.there = true;
    await rest();
    if (this.rock) {
      this.kit.renderer.initTexture(this.rock);
      await rest();
    }
    if (image.close) image.close(); // the graphics chip has a copy of it now
    this.picture.image = null;
  }
  forget() {
    if (this.there) this.picture.dispose();
    this.there = false;
  }
  // to: where the gate is, left: how many metres the camera is before it, shown: how solid the mountain is, from 0 to 1
  stand(to, left, shown) {
    this.mesh.visible = shown > 0;
    this.mesh.position.x = to;
    this.shown.value = shown;
    this.close.value = left < this.grain ? 1 : 0;
  }
}

export class Ridge {
  constructor(kit, id, land) {
    this.kit = kit;
    this.sheets = RELIEFS[id].eyes.map((_, number) => new Sheet(kit, id, number, land));
    this.arrive();
  }
  async build() {
    for (const sheet of this.sheets) await sheet.build();
  }
  /*
    Unpacked, the pictures of one mountain take up to 32 MB on a phone and 83 MB on a laptop. So only the place we ride
    through has all of them: load() gives them to the graphics chip, and forget() throws them away. The next place has the
    far one, because with that one alone we already see the whole mountain. first() loads only this one.
    rest: waits for the next picture of the game
  */
  first(rest) {
    return this.load(rest, 1);
  }
  async load(rest, many = this.sheets.length) {
    this.wanted = true;
    for (const sheet of this.sheets.slice(0, many)) {
      await sheet.load(rest);
      if (!this.wanted) return sheet.forget(); // in the meantime nobody needs it any more
    }
  }
  forget() {
    this.wanted = false;
    for (const sheet of this.sheets) sheet.forget();
  }
  // we have just come to this place: its mountain stands there from the beginning
  arrive() {
    this.much = 1; // how solid it is, from 0 to 1
    this.at = null; // where it stands
  }
  /*
    to: where the place ends, camera: where the camera is, both in metres along the road, dt: seconds since the last
    picture of the game.
    A mountain must never pop up while we look. If its picture comes late, it fades in. And a head start puts the end of
    the place half a kilometre further away (see run.js): then it fades away where it was, and comes back at the new
    spot
  */
  stand(to, camera, dt) {
    this.at ??= to;
    const { sheets } = this,
      [far] = sheets;
    if (!far.there || to === Infinity) this.much = 0;
    else this.much = clamp(this.much + (to === this.at ? dt / COMES : -dt / GOES), 0, 1);
    if (!this.much) this.at = to;

    const left = this.at - camera,
      // Behind the gate the walls of the tunnel hide it, but parts of it stand beyond the other end of the tunnel
      here = left > -2 ? this.much : 0,
      times = sheet => left / -sheet.eye.x; // how many times as far from the gate as its eye was
    let next = null; // the sheet that we change over to
    for (const sheet of [...sheets].reverse()) {
      const comes = sheet === far ? 1 : sheet.there ? smooth(SHOWS, COVERS, times(sheet)) : 0,
        stays = next ? smooth(ALONE, COVERS, times(next)) : 1;
      sheet.stand(this.at, left, here * comes * stays);
      // while both are there, this one must not hide those parts of the next one that lie a little behind it
      sheet.material.depthWrite = !(next && next.mesh.visible);
      if (sheet.there) next = sheet;
    }
    const { uMountain, uGate, uShine, uSolid } = MIRRORED.uniforms;
    uSolid.value = here;
    uShine.value = far.relief.bright;
    uMountain.value = here ? far.picture : null;
    if (here) uGate.value = this.kit.group.position.x + this.at;
  }
}
function greyPicture() {
  const c = document.createElement('canvas');
  c.width = c.height = 4;
  const pen = c.getContext('2d');
  pen.fillStyle = '#77716a';
  pen.fillRect(0, 0, 4, 4);
  return c;
}
