/*
  phone.js: the same world with far less work for the graphics chip.

  On a laptop everything is made of photographs, relief and shine, and the finished picture is gone over thirty
  more times (lens.js). A phone can draw everything only once. So there:

    Stack    all photographs lie on top of each other in one pile of pictures, 512 x 512 points each
    melt     a truck is made of twenty parts in twelve materials. Melted together it is one thing to draw: every
             corner remembers which picture of the pile it shows, its colour, how shiny it is, and if it glows
    SOLID    one small shader draws all of it: sun, shadow, light from the sky, lamps, haze, colours of film
    Heaven   the sky is a picture that was painted beforehand, and its light is four colours

  Trucks, houses and trees are built by the same code as on a laptop. Only here they are melted afterwards.
*/
import * as THREE from './three.module.min.js';
import { AIR, BENT, PIECES } from './air.js';
import { SKIES } from './skies.js';

const SIZE = 512; // points along each side of a picture in the pile
const colour = () => ({ value: new THREE.Color(0, 0, 0) });

// what all shaders in here share. view.js, light.js and Heaven change it; everything sees the change at once
export const LOOK = {
  ...AIR,
  uShadow: { value: null }, // the scene as the sun sees it ...
  uShade: { value: new THREE.Matrix4() }, // ... and how to find a point of the scene in there
  uClose: { value: null }, // the same for the rider alone
  uCloseAt: { value: new THREE.Matrix4() },
  uSunlight: colour(),
  uAll: colour(), // light from the whole sky, whichever way a thing faces ...
  uAlong: colour(), // ... and how much more of it on the side that faces ahead,
  uUp: colour(), // up,
  uAcross: colour(), // or to the right
  uSky: { value: null },
  uExpose: colour(), // how bright the picture is, and its tint
  uWarm: { value: 1.13 }, // how strong the colours are
  uFade: { value: 0 }, // 1: everything white
  uGleam: { value: 1 }, // how bright lamps and shining signs are
};

// ------------------------------------------------------------------ pieces of shader
// the wide range of brightness is pressed into what a screen can show, the way film does it
const FILM = /* glsl */ `
  uniform highp vec3 uExpose; uniform float uWarm, uFade;
  vec3 film(vec3 c) {
    c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * (c * uExpose);
    c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
    c = clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.);
    c = clamp(mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, uWarm), 0., 1.);
    return mix(1.055 * pow(c, vec3(.41667)) - .055, vec3(1.), uFade);
  }`;
// what a shiny thing mirrors. The picture of the sky has the colours of film in it, so they are turned back into light
const MIRROR = /* glsl */ `
  uniform highp sampler2D uSky; uniform highp vec3 uHaze;
  vec3 skyAt(highp vec3 d, float blur) {
    highp vec2 at = vec2(atan(d.z, d.x) / 6.2831853, sqrt(asin(clamp(d.y, .0006, 1.)) / 1.5707963));
    highp vec3 y = min(textureLod(uSky, at, blur).rgb, vec3(.985)); y *= y * (.75 + .25 * y);
    highp vec3 b = .4329510 * y - .0245786; y = (b + sqrt(b * b + 4. * (1. - .983729 * y) * (.238081 * y + .00009))) / (2. * (1. - .983729 * y));
    return mix(uHaze * .75, y / uExpose, smoothstep(-.04, .03, d.y));
  }`;
// sun and sky
const LIGHT = /* glsl */ `
  uniform highp sampler2DShadow uShadow, uClose; uniform highp vec3 uSunW; uniform vec3 uSunlight, uAll, uAlong, uUp, uAcross;
  varying highp vec3 vShade, vClose;
  bool within(highp vec3 p) { highp vec2 rim = abs(p.xy - .5); return max(rim.x, rim.y) < .5 && p.z < 1.; }
  float shade() { return (within(vShade) ? texture(uShadow, vShade) : 1.) * (within(vClose) ? texture(uClose, vClose) : 1.); }
  vec3 skylight(vec3 n) { return uAll + uAlong * n.x + uUp * n.y + uAcross * n.z; }`;
// the two nearest lamps: along the street at night, or on the ceiling of the tunnel
const LAMPS = /* glsl */ `
  vec3 lamps(vec3 p, vec3 n, float open) {
    bool inside = open < .995; vec4 row = inside ? uCeiling : uStreet; vec3 shine = inside ? uCeilingLight : uStreetLight, sum = vec3(0.);
    if (shine.r + shine.g <= 0.) return sum;
    float along = p.x + uOrigin - row.y, k = floor(along / row.x + .5), next = along > k * row.x ? 1. : -1.;
    for (int i = 0; i < 2; i++) {
      float m = k + float(i) * next; vec3 to = vec3(m * row.x - along, row.z - p.y, (mod(m, 2.) < .5 ? -row.w : row.w) - p.z); float d = length(to);
      sum += shine * smoothstep(.05, .55, to.y / d) * smoothstep(38., 14., d) / (d * d + 2.) * max(dot(n, to) / d, 0.);
    }
    return sum * .3183;
  }`;
// how much haze lies in front of a point: its colour, and how much of it (alpha)
const HAZE = /* glsl */ `
  vec4 hazeAt(vec3 p) {
    vec3 ray = p - cameraPosition; float away = length(ray), a = min(cameraPosition.x, p.x), b = max(cameraPosition.x, p.x);
    float open = away * (1. - max(0., min(b, uCave.y) - max(a, uCave.x)) / max(b - a, .001)), mist = uFog.z * exp(-max(p.y + 1., 0.) / uFog.w);
    return vec4(mix(uHaze, uGlow, pow(max(dot(ray / max(away, .001), uSunW), 0.), 5.)), 1. - exp(-open * (uFog.x + mist) - open * open * uFog.y));
  }`;

// Colours are stored as square roots, which is finer for the dark ones. They may be brighter than white, for photographs
// that are too dark: up to the square of this number
const BRIGHTEST = 1.6;

const SOLID_VERTEX = /* glsl */ `
  uniform float uTime; uniform mat4 uShade, uCloseAt; ${PIECES} ${LAMPS} ${HAZE}
  attribute vec4 aFace, aTint, aSurf;
  varying vec2 vUv; flat varying float vLayer;
  varying vec3 vNormal, vEye, vLamp, vShade, vClose;                 // vEye: from here to the camera. vLamp: light that is not from outside
  varying vec4 vTint, vSurf, vHaze; varying vec2 vOpen;      // vSurf: metal, glow, dust. vOpen: how much sun and sky gets here
  #include <skinning_pars_vertex>
  void main() {
    vec3 transformed = position, n = aFace.xyz;
    #ifdef USE_SKINNING
      #include <skinbase_vertex>
      #include <skinning_vertex>
      n = (mat3(boneMatX) * skinWeight.x + mat3(boneMatY) * skinWeight.y + mat3(boneMatZ) * skinWeight.z + mat3(boneMatW) * skinWeight.w) * n;
    #endif
    vec4 at = vec4(transformed, 1.); vTint = vec4(aTint.rgb * aTint.rgb * ${(BRIGHTEST * BRIGHTEST).toFixed(2)}, aTint.a);
    #ifdef USE_INSTANCING
      at = instanceMatrix * at; n = mat3(instanceMatrix) * n;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vTint.rgb *= instanceColor;
    #endif
    at = modelMatrix * at; n = normalize(mat3(modelMatrix) * n);
    if (aSurf.z > 0.) {                                      // leaves and cloth move in the wind
      vec2 q = vec2(at.x + uOrigin, at.z); float much = aSurf.z * .5 * (.55 + .45 * sin(uTime * .7 + q.x * .07 + q.y * .05));
      at.xyz += much * vec3(.6 * sin(uTime * 1.9 + q.x * .31 + q.y * .5) + .3 * sin(uTime * 5.3 + q.x * 1.7 + at.y), .25 * sin(uTime * 4.1 + q.x * 2. + q.y), .4 * sin(uTime * 1.4 + q.x * .21) + .35 * sin(uTime * 6.1 + q.y * 1.9 + at.y * .7));
    }
    vUv = uv; vLayer = floor(aSurf.w * 255. + .5); vNormal = n; vEye = cameraPosition - at.xyz; vOpen = airOpen(at.xyz);
    float lies = aFace.w * uDust.a * max(smoothstep(.5, .95, n.y), smoothstep(.95, .05, at.y) * .5);        // dust or snow lies on top, and near the road
    vSurf = vec4(aSurf.xy, lies, 0.); vLamp = lamps(at.xyz, n, vOpen.y) + uCaveLight * .3183 * (1. - vOpen.y);
    vHaze = hazeAt(at.xyz); vShade = (uShade * vec4(at.xyz + n * .05, 1.)).xyz; vClose = (uCloseAt * vec4(at.xyz + n * .012, 1.)).xyz;
    vec4 mvPosition = viewMatrix * at; ${BENT}
    gl_Position = projectionMatrix * mvPosition;
  }`;

const SOLID_FRAGMENT = /* glsl */ `
  precision mediump float; precision mediump int; precision mediump sampler2DArray;
  uniform sampler2DArray uPhotos; uniform highp vec4 uDust; uniform float uGleam;
  varying highp vec2 vUv; flat varying highp float vLayer; varying highp vec3 vNormal, vEye, vLamp; varying highp vec4 vTint, vSurf, vHaze; varying highp vec2 vOpen;
  ${LIGHT} ${FILM} ${MIRROR}
  void main() {
    highp vec2 at = vUv; float solid = 1.;
    #ifdef CUT                                               // the pictures repeat: right above its tips a tuft of grass would show its lower end once more. So stay away from the edges, by one point of the screen
      highp vec2 a = dFdx(vUv), b = dFdy(vUv); highp float grain = max(dot(a, a), dot(b, b)), rim = min(sqrt(grain), .2);
      at = mix(vUv, clamp(vUv, rim, 1. - rim), step(-rim, vUv) * step(vUv, vec2(1. + rim)));
    #endif
    vec4 photo = texture(uPhotos, vec3(at, vLayer));
    #ifdef CUT                                               // leaves: only where the photograph has some. From afar they would thin out, so they are made a little fatter there
      solid = photo.a * (1. + .125 * max(0., log2(grain * ${(SIZE * SIZE).toFixed(1)})));
      solid = clamp((solid - .45) / max(fwidth(solid), .001) + .5, 0., 1.); if (solid < .02) discard;
    #endif
    vec3 own = mix(photo.rgb * vTint.rgb, uDust.rgb * (.75 + .5 * photo.g), vSurf.z), n = normalize(vNormal);
    float face = dot(n, uSunW), sun = max(face, 0.), shine = vTint.a, metal = vSurf.x;
    #ifdef CUT                                               // leaves are thin: with the sun behind them they glow
      sun = (sun + max(-face * .33 + .22, 0.)) * vOpen.x * shade();
    #else
      sun *= sun > 0. && vOpen.x > 0. ? vOpen.x * shade() : 0.;                      // no need to look for shadows where no sun gets to
    #endif
    vec3 c = own * (uSunlight * sun + skylight(n) * vOpen.y + vLamp) * (1. - metal * (.3 + .7 * shine));
    if (shine > .3) {                                        // it mirrors the sky, and the sun leaves a bright spot
      highp vec3 e = normalize(vEye), r = reflect(-e, n); float f = 1. - max(dot(n, e), 0.); f *= f; f *= f;
      vec3 how = mix(vec3(.04 + .5 * f) * shine, own, metal);
      c += how * (skyAt(r, 6. - 5. * shine) * vOpen.y + uSunlight * sun * 9. * shine * pow(max(dot(r, uSunW), 0.), 12. + 240. * shine * shine * shine));
    }
    c += own * vSurf.y * uGleam;
    gl_FragColor = vec4(film(mix(min(c, vec3(60.)), vHaze.rgb, vHaze.a)), solid);
  }`;

// ------------------------------------------------------------------ the pile of photographs
let painter = null; // the renderer. stages.js sets it whenever the graphics are built
export const usePainter = renderer => (painter = renderer);

export class Stack {
  constructor() {
    this.spots = new Map(); // picture => where it is: { layer, x, y, w, h }
    this.layers = [null]; // what each layer shows. The first one is plain white
    this.sheet = null; // small painted pictures share a layer
    this.texture = new THREE.ExternalTexture();
    const material = more =>
      new THREE.ShaderMaterial({
        vertexShader: SOLID_VERTEX,
        fragmentShader: SOLID_FRAGMENT,
        uniforms: { ...LOOK, uPhotos: { value: this.texture } },
        toneMapped: false,
        ...more,
      });
    this.solid = material({});
    this.cut = material({ defines: { CUT: '' }, side: THREE.DoubleSide, alphaToCoverage: true });
    // the shadow of a leaf has its shape too
    this.shadow = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uPhotos: { value: this.texture } },
      vertexShader: /* glsl */ `attribute vec4 aSurf; varying vec3 vAt; void main() { vAt = vec3(uv, floor(aSurf.w * 255. + .5)); vec4 at = vec4(position, 1.);
        #ifdef USE_INSTANCING
          at = instanceMatrix * at;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * at; }`,
      fragmentShader:
        'precision mediump sampler2DArray; uniform sampler2DArray uPhotos; varying vec3 vAt; void main() { if (texture(uPhotos, vAt).a < .4) discard; gl_FragColor = vec4(1.); }',
    });
  }
  // the number of the layer that shows this picture, a file from pictures/small/
  photo(file) {
    const known = this.layers.indexOf(file);
    return known > 0 ? known : this.layers.push(file) - 1;
  }
  // where a picture lies. tiles: it is laid out again and again, so it needs a layer of its own; cut: it has holes
  spot(texture, tiles, cut) {
    if (!texture) return { layer: 0, x: 0.5, y: 0.5, w: 0, h: 0 };
    const file = texture.userData.file;
    if (file) return { layer: this.photo(file), x: 0, y: 0, w: 1, h: 1 };
    if (this.spots.has(texture)) return this.spots.get(texture);
    const im = cut ? backed(texture.image) : texture.image,
      k = Math.min(1, SIZE / im.width, SIZE / im.height),
      w = Math.round(im.width * k),
      h = Math.round(im.height * k);
    let spot;
    if (tiles || w * h > SIZE * SIZE * 0.4)
      spot = { layer: this.layers.push(im) - 1, x: 0, y: 0, w: 1, h: 1 };
    else spot = this.squeeze(im, w, h);
    this.spots.set(texture, spot);
    return spot;
  }
  // put a small picture beside the others on a shared layer
  squeeze(im, w, h, rim = 4) {
    let s = this.sheet;
    const W = w + 2 * rim,
      H = h + 2 * rim;
    if (s && s.x + W > SIZE) {
      s.x = 0;
      s.y += s.row;
      s.row = 0;
    }
    if (!s || s.y + H > SIZE) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIZE;
      s = this.sheet = {
        canvas,
        pen: canvas.getContext('2d'),
        layer: this.layers.push(canvas) - 1,
        x: 0,
        y: 0,
        row: 0,
      };
    }
    const x = s.x + rim,
      y = s.y + rim;
    s.pen.drawImage(im, s.x, s.y, W, H); // a little bigger underneath, so that no neighbour shines through at the edge
    s.pen.clearRect(x, y, w, h);
    s.pen.drawImage(im, x, y, w, h);
    s.x += W;
    s.row = Math.max(s.row, H);
    return { layer: s.layer, x: x / SIZE, y: y / SIZE, w: w / SIZE, h: h / SIZE };
  }
  // give all pictures to the graphics chip, one after the other. Nothing may be added after that
  async load(rest) {
    const files = await Promise.all(
      this.layers.map(q => (typeof q === 'string' ? smallPicture(q).catch(() => null) : q)),
    );
    const gl = painter.getContext(),
      { state } = painter,
      pile = gl.createTexture(),
      pen = document.createElement('canvas').getContext('2d', { willReadFrequently: false });
    pen.canvas.width = pen.canvas.height = SIZE;
    const bind = () => {
      state.bindTexture(gl.TEXTURE_2D_ARRAY, pile);
      state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    };
    bind();
    const set = (name, value) => gl.texParameteri(gl.TEXTURE_2D_ARRAY, name, value);
    set(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    set(gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    set(gl.TEXTURE_WRAP_S, gl.REPEAT);
    set(gl.TEXTURE_WRAP_T, gl.REPEAT);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 2);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.SRGB8_ALPHA8, SIZE, SIZE, files.length);
    for (let i = 0; i < files.length; i++) {
      let im = files[i];
      if (!im || im.width !== SIZE || im.height !== SIZE) {
        pen.clearRect(0, 0, SIZE, SIZE);
        pen.fillStyle = i ? '#888' : '#fff';
        if (im) pen.drawImage(im, 0, 0, SIZE, SIZE);
        else pen.fillRect(0, 0, SIZE, SIZE);
        im = pen.canvas;
      }
      bind();
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, SIZE, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, im);
      if (rest) await rest();
    }
    bind();
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    this.texture.sourceTexture = pile;
    this.pile = pile;
    this.count = files.length;
    this.layers = this.layers.map(q => (typeof q === 'string' ? q : null)); // the painted ones are on the chip now
    this.sheet = null;
  }
  dispose() {
    if (this.pile) painter.getContext().deleteTexture(this.pile);
    this.solid.dispose();
    this.cut.dispose();
    this.shadow.dispose();
  }
}

/*
  Where a picture is transparent it is also black. A leaf would get a dark rim from that, because the graphics chip
  mixes neighbouring points. So behind every cut-out lies a copy of it: spread out, and so faint that nobody sees it.
*/
function backed(im) {
  const N = 64,
    small = document.createElement('canvas'),
    all = document.createElement('canvas');
  small.width = small.height = N;
  all.width = im.width;
  all.height = im.height;
  const s = small.getContext('2d', { willReadFrequently: true }),
    pen = all.getContext('2d');
  s.imageSmoothingQuality = 'high';
  s.drawImage(im, 0, 0, N, N);
  const dots = s.getImageData(0, 0, N, N),
    d = dots.data,
    mean = [0, 0, 0, 1e-6];
  for (let i = 0; i < d.length; i += 4) {
    for (let k = 0; k < 3; k++) mean[k] += d[i + k] * d[i + 3];
    mean[3] += d[i + 3];
  }
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 24) for (let k = 0; k < 3; k++) d[i + k] = mean[k] / mean[3];
    d[i + 3] = 255;
  }
  s.putImageData(dots, 0, 0);
  pen.globalAlpha = 0.06;
  pen.drawImage(small, 0, 0, all.width, all.height);
  pen.globalAlpha = 1;
  pen.drawImage(im, 0, 0);
  return all;
}

// ------------------------------------------------------------------ pictures from files
const loaded = {};
// One of our own pictures, ready to use. It stays in memory, because most of them are needed again and again
export const picture = (path, flip = false) =>
  (loaded[path] ||= fetched(path).then(file => unpacked(file, flip)));
/*
  The file with a picture. It lies in the folder pictures/, or inside the page when the whole game is one file.
  Fetching it first and then showing the copy also works where a page is locked into a frame
*/
export async function fetched(path) {
  const file = await fetch((self.PICTURES || {})[path] || 'pictures/' + path);
  if (!file.ok) throw new Error(`pictures/${path}: ${file.status}`);
  return file.blob();
}
/*
  Unpacking a big picture takes a phone a tenth of a second. createImageBitmap does it in the background, in just the
  way the graphics chip wants it. But older iPhones do not know the three wishes. Which ones a browser knows shows when
  it looks them up (see below).
  flip: upside down, because three.js counts the rows of a picture from below
*/
export async function unpacked(file, flip = false) {
  if (wishes === 3)
    return createImageBitmap(file, {
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
      ...(flip && { imageOrientation: 'flipY' }),
    });
  const im = new Image();
  im.src = URL.createObjectURL(file);
  await im.decode().finally(() => URL.revokeObjectURL(im.src)); // or the browser keeps the file for ever
  return im;
}
let wishes = 0;
const known = () => void wishes++;
try {
  createImageBitmap(new ImageData(1, 1), {
    get premultiplyAlpha() {
      return known();
    },
    get colorSpaceConversion() {
      return known();
    },
    get imageOrientation() {
      return known();
    },
  }).catch(() => {});
} catch {
  // it has never heard of any of this
}
export const smallPicture = file => picture('small/' + file);

// ------------------------------------------------------------------ many parts, one thing to draw
/*
  what: a model (group of meshes) or a list of parts, [[shape, material], ...].
  Gives back { solid, cut }: one shape for everything solid and one for leaves and other cut-outs, or null.

    position, uv   as always
    aFace          which way it faces, and how much dust may lie on it
    aTint          red, green, blue (see BRIGHTEST), and shine
    aSurf          metal, glow, how loose it hangs in the wind, and the layer of the pile
*/
export function melt(what, stack) {
  const list = [];
  if (Array.isArray(what)) for (const [shape, material] of what) list.push([shape, material, null]);
  else {
    what.updateMatrixWorld(true);
    const home = what.matrixWorld.clone().invert();
    what.traverse(o => {
      if (o.isMesh && o.visible) list.push([o.geometry, o.material, home.clone().multiply(o.matrixWorld)]);
    });
  }
  return {
    solid: pour(
      list.filter(q => !isCut(q[1])),
      stack,
    ),
    cut: pour(
      list.filter(q => isCut(q[1])),
      stack,
    ),
  };
}
const isCut = m => m.alphaTest > 0 || m.userData.cut || (m.transparent && !!m.map);
const byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
const stored = colour => byte(Math.sqrt(colour) / BRIGHTEST);
function pour(list, stack) {
  if (!list.length) return null;
  const thin = m => (m.userData.thin ? 1 : 0); // thin parts come last, so that the shadow can leave them out
  list.sort((a, b) => thin(a[1]) - thin(b[1]));
  let count = 0;
  for (const [g, m] of list)
    count += g.attributes.position.count * (m.side === THREE.DoubleSide && !m.alphaTest ? 2 : 1);
  const pos = new Float32Array(count * 3),
    uv = new Float32Array(count * 2),
    face = new Int8Array(count * 4),
    tint = new Uint8Array(count * 4),
    surf = new Uint8Array(count * 4),
    index = [],
    v = new THREE.Vector3(),
    N = new THREE.Matrix3();
  let n = 0,
    solid = 0;
  for (const [g, m, M] of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const A = g.attributes,
      map = m.map || m.emissiveMap,
      rep = map ? map.repeat : null,
      from = map ? map.offset : null,
      tiles = !!map && (map.wrapS === THREE.RepeatWrapping || map.wrapT === THREE.RepeatWrapping),
      spot = stack.spot(map, tiles, isCut(m)),
      own = m.vertexColors && A.color,
      glow = m.isMeshBasicMaterial
        ? 1
        : m.emissive
          ? Math.min(1, Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * m.emissiveIntensity)
          : 0,
      hue = glow > 0.5 && m.emissive ? m.emissive : m.color,
      shine =
        m.userData.shine ??
        Math.max(m.roughnessMap ? 0.15 : 1 - (m.roughness ?? 1), (m.clearcoat || 0) * 0.85),
      dust = m.defines && 'DUSTY' in m.defines ? 127 * (m.userData.dust ?? 1) : 0,
      wind = m.userData.wind || 0,
      total = A.position.count,
      sides = m.side === THREE.DoubleSide && !m.alphaTest ? [1, -1] : m.side === THREE.BackSide ? [-1] : [1];
    if (M) N.getNormalMatrix(M);
    const mirrored = !!M && M.determinant() < 0;
    for (const side of sides) {
      for (let i = 0; i < total; i++) {
        const k = n + i;
        v.fromBufferAttribute(A.position, i);
        if (M) v.applyMatrix4(M);
        v.toArray(pos, k * 3);
        v.fromBufferAttribute(A.normal, i);
        if (M) v.applyMatrix3(N);
        v.normalize()
          .multiplyScalar(127 * side)
          .toArray(face, k * 4);
        face[k * 4 + 3] = dust;
        let a = A.uv ? A.uv.getX(i) : 0,
          b = A.uv ? A.uv.getY(i) : 0;
        if (rep) {
          a = a * rep.x + from.x;
          b = b * rep.y + from.y;
        }
        uv[k * 2] = spot.x + a * spot.w;
        uv[k * 2 + 1] = spot.y + (1 - b) * spot.h; // in a file the first row is the top one
        tint[k * 4] = stored(hue.r * (own ? A.color.getX(i) : 1));
        tint[k * 4 + 1] = stored(hue.g * (own ? A.color.getY(i) : 1));
        tint[k * 4 + 2] = stored(hue.b * (own ? A.color.getZ(i) : 1));
        tint[k * 4 + 3] = byte(A.aFinish ? 1 - A.aFinish.getX(i) : shine); // aFinish: roughness and metal, point by point
        surf[k * 4] = byte(A.aFinish ? A.aFinish.getY(i) : m.metalness || 0);
        surf[k * 4 + 1] = byte(glow);
        surf[k * 4 + 2] = wind
          ? byte(
              Math.min(
                1,
                wind * 2 * (A.aLoose ? A.aLoose.getX(i) : Math.min(6, Math.max(0, A.position.getY(i)))),
              ),
            )
          : 0;
        surf[k * 4 + 3] = spot.layer;
      }
      // seen from behind, the corners of a triangle come in the opposite order
      const [second, third] = side < 0 !== mirrored ? [2, 1] : [1, 2],
        c = g.index ? g.index.count : total,
        corner = g.index ? i => n + g.index.getX(i) : i => n + i;
      for (let i = 0; i < c; i += 3) index.push(corner(i), corner(i + second), corner(i + third));
      n += total;
    }
    if (!thin(m)) solid = index.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aFace', new THREE.BufferAttribute(face, 4, true));
  g.setAttribute('aTint', new THREE.BufferAttribute(tint, 4, true));
  g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 4, true));
  const first = list[0][0];
  if (list.length === 1 && first.attributes.skinIndex && n === first.attributes.position.count) {
    g.setAttribute('skinIndex', first.attributes.skinIndex); // it bends with its bones
    g.setAttribute('skinWeight', first.attributes.skinWeight);
  }
  g.setIndex(index);
  g.computeBoundingSphere();
  g.userData.solid = solid;
  return g;
}
// a model as one or two meshes, ready to be put on the road
export function melted(model, stack, shadow = true) {
  const { solid, cut } = melt(model, stack),
    group = new THREE.Group();
  for (const [shape, material] of [
    [solid, stack.solid],
    [cut, stack.cut],
  ]) {
    if (!shape) continue;
    const mesh = new THREE.Mesh(shape, material);
    mesh.castShadow = shadow;
    if (material === stack.cut) mesh.customDepthMaterial = stack.shadow;
    if (shape.userData.solid < shape.index.count) skipThin(mesh);
    group.add(mesh);
  }
  return group;
}
export function skipThin(mesh) {
  const { geometry } = mesh;
  mesh.onBeforeShadow = () => geometry.setDrawRange(0, geometry.userData.solid);
  mesh.onAfterShadow = () => geometry.setDrawRange(0, Infinity);
}

// ------------------------------------------------------------------ the sky, and the light from it
export class Heaven {
  constructor(scene) {
    this.pages = new Map();
    this.uniforms = { uSky: LOOK.uSky, uFade: LOOK.uFade };
    const COLS = 48,
      ROWS = 26,
      pos = [],
      uv = [],
      idx = []; // a dome whose rows lie as closely together as the rows of the picture: tight at the horizon
    for (let j = -1; j <= ROWS; j++)
      for (let i = 0; i <= COLS; i++) {
        const v = Math.max(0, j / ROWS),
          up = j < 0 ? -0.25 : (v * v * Math.PI) / 2,
          a = (i / COLS) * Math.PI * 2;
        pos.push(Math.cos(a) * Math.cos(up) * 10, Math.sin(up) * 10, Math.sin(a) * Math.cos(up) * 10);
        uv.push(i / COLS, Math.max(0.0016, v));
      }
    for (let j = 0; j <= ROWS; j++)
      for (let i = 0; i < COLS; i++) {
        const a = j * (COLS + 1) + i,
          b = a + COLS + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.dome = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
        uniforms: this.uniforms,
        vertexShader:
          'varying vec2 vUv; void main() { vUv = uv; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
        fragmentShader:
          'varying vec2 vUv; uniform sampler2D uSky; uniform float uFade; void main() { gl_FragColor = vec4(mix(texture2D(uSky, vUv).rgb, vec3(1.), uFade), 1.); }',
      }),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 10;
    scene.add(this.dome);
  }
  // the picture of a sky, on its way. look: the field "sky" of the place
  start(id, look) {
    if (this.pages.has(id)) return this.pages.get(id);
    const t = new THREE.Texture(),
      page = {
        id,
        look,
        texture: t,
        sun: new THREE.Vector3(...look.sun).normalize(),
        light: SKIES[id] || SKIES.salt,
      };
    t.wrapS = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    page.done = picture(`skies/${id}.webp`, true)
      .catch(() => plainSky(page.light))
      .then(im => {
        t.image = im;
        t.flipY = !im.close; // a picture that was unpacked in the background can be closed. It is upside down already
        t.needsUpdate = true;
        painter.initTexture(t);
      });
    this.pages.set(id, page);
    return page;
  }
  work() {
    return false; // nothing to paint: see sky.js
  }
  light(id) {
    return this.pages.get(id).done;
  }
  // from now on we are under this sky
  show(id) {
    const page = this.pages.get(id),
      { haze, glow } = page.look,
      { air } = page.light;
    LOOK.uSky.value = page.texture;
    AIR.uSunW.value.copy(page.sun);
    AIR.uHaze.value.setRGB(...(haze || air[0]));
    AIR.uGlow.value.setRGB(...(glow || air[1]));
    skylight(id, page.look);
    return page;
  }
}
// how much light the sky of this place throws on things
export function skylight(id, look) {
  const { all, sides } = SKIES[id] || SKIES.salt,
    k = (look.fill ?? 1) / Math.PI;
  [LOOK.uAll, LOOK.uAlong, LOOK.uUp, LOOK.uAcross].forEach((u, i) => {
    const rgb = i ? sides[i - 1] : all;
    u.value.setRGB(rgb[0] * k, rgb[1] * k, rgb[2] * k);
  });
}
// how bright the sun is there
export const sunshine = (look, colour) =>
  LOOK.uSunlight.value.setRGB(...colour.map(v => (v * SUN * (look.power ?? 1)) / Math.PI));
export const SUN = 21;
// if the picture does not arrive, better a plain sky than a black one
function plainSky({ air, all }) {
  const c = document.createElement('canvas'),
    pen = c.getContext('2d'),
    down = pen.createLinearGradient(0, 64, 0, 0),
    css = rgb => `rgb(${rgb.map(v => Math.round(255 * Math.pow(Math.min(1, v * 0.36), 0.45))).join()})`;
  c.width = 4;
  c.height = 64;
  down.addColorStop(0, css(air[0]));
  down.addColorStop(1, css(all.map(v => v * 0.16)));
  pen.fillStyle = down;
  pen.fillRect(0, 0, 4, 64);
  return c;
}

export const GLSL = { FILM, MIRROR, LIGHT, LAMPS, HAZE };

// ------------------------------------------------------------------ a few things that are not melted
const FLAT_VERTEX = /* glsl */ `${PIECES} ${HAZE} varying vec2 vUv; varying vec4 vHaze; varying vec3 vNormal;
  void main() { vec4 at = modelMatrix * vec4(position, 1.); vUv = uv; vNormal = normalize(mat3(modelMatrix) * normal); vHaze = hazeAt(at.xyz); vec4 mvPosition = viewMatrix * at; ${BENT} gl_Position = projectionMatrix * mvPosition; }`;
// a flat picture that changes while we ride: the name above the tunnel
export const poster = () =>
  new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: { ...LOOK, uMap: { value: null } },
    vertexShader: FLAT_VERTEX,
    fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying vec4 vHaze; varying vec3 vNormal; ${LIGHT.replace(/varying[^]*?(?=vec3 skylight)/, '')} ${FILM}
      void main() { vec3 n = normalize(vNormal), c = texture2D(uMap, vUv).rgb * (uSunlight * max(dot(n, uSunW), 0.) + skylight(n)); gl_FragColor = vec4(film(mix(c, vHaze.rgb, vHaze.a)), 1.); }`,
  });
// a glow that lies over everything behind it: the bright end of the tunnel. uVeil: its colour, and how much of it
export const veil = () =>
  new THREE.ShaderMaterial({
    toneMapped: false,
    transparent: true,
    depthWrite: false,
    uniforms: { ...LOOK, uVeil: { value: new THREE.Vector4() } },
    vertexShader: FLAT_VERTEX,
    fragmentShader: `uniform highp vec4 uVeil; ${FILM} void main() { gl_FragColor = vec4(film(uVeil.rgb), uVeil.a); }`,
  });

/*
  For things with moving parts, like the bicycle: every part stays a mesh of its own, so that it can go on
  moving, but it is drawn with the small shader. Meshes with a shader of their own are left alone.
*/
export function lighten(root, stack) {
  const meshes = [];
  root.traverse(o => {
    if (o.isMesh && !o.material.isShaderMaterial) meshes.push(o);
  });
  for (const mesh of meshes) {
    const { solid, cut } = melt([[mesh.geometry, mesh.material]], stack);
    mesh.geometry = solid || cut;
    mesh.material = solid ? stack.solid : stack.cut;
    if (cut) mesh.customDepthMaterial = stack.shadow;
    if (mesh.geometry.userData.solid < mesh.geometry.index.count) skipThin(mesh);
  }
}
/*
  New colours for a shape that has a colour of its own at every corner: another coat for the bird, another paint for
  the bicycle. colours: red, green, blue for each corner, as light (not as on a screen)
*/
export function recolour({ geometry }, colours) {
  const { color, aTint } = geometry.attributes;
  if (color) {
    color.array.set(colours);
    color.needsUpdate = true;
  }
  if (aTint) {
    for (let i = 0; i < aTint.count; i++)
      for (let k = 0; k < 3; k++) aTint.array[i * 4 + k] = stored(colours[i * 3 + k]);
    aTint.needsUpdate = true;
  }
}
