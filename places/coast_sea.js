/*
  coast_sea.js: the beach and the open sea of the palm coast (see coast.js).

  Two numbers say what a point is:

    x   how far along the road it lies
    s   how many metres out to sea, counted from the edge of the calm water. On the beach s is negative

  The waves. A wave runs towards the shore and gets slower where the water gets shallow. journey(s) says how long it
  still has to go from s to the beach, counted in waves. So the clock plus journey(s) gives every point a number that
  says it all: 41.0 means that the top of wave 41 is here right now, 41.3 that it passed a third of a period ago.
  Every wave has a size of its own, which also changes along the beach. A big one breaks far out, a small one near the
  sand, and what it leaves behind is foam that slowly falls apart.

  The glitter. Far away a pixel holds thousands of little waves. Some of them mirror the sun into our eye, most do not.
  Drawing them one by one would flicker, and drawing the average would give a white sheet. So the water is divided into
  cells of a few pixels, and each cell flashes now and then: often where the water leans the right way, never elsewhere.

  A laptop gets a sheet of triangles of its own, with waves that really rise (sea). On phones the same sums are part of
  the shader of the ground (PHONE_SEA): the waves are only painted there, and lean without rising.
*/
import * as THREE from '../three.module.min.js';
import { patch } from '../shapes.js';
import { photo } from '../kit.js';
import { FULL, NOISE, paint } from '../sky.js';
import { LONG } from './coast_tools.js';

export const SEA = -2.6; // height of the calm sea, counted from the road
export const ROCK = { x: 452, z: -38 }; // where the lighthouse stands
const WALL = 5.6, // the stone wall. Here the sheet begins, this far to the left
  PERIOD = 6.4; // seconds from one wave to the next

// how far the edge of the calm sea is from the middle of the road, and how high the sand is. The shader has the same sums.
// (The sines fit 2, 5 and 11 times into the 760 m after which the coast begins again)
export const shoreAt = x =>
  17 + 4.2 * Math.sin(x * 0.016535 - 0.25) + 2.2 * Math.sin(x * 0.041337 + 2) + 0.9 * Math.sin(x * 0.09094);
export function sandAt(x, z) {
  const up = shoreAt(x) + z; // metres up the beach. z is negative on this side
  return up < 0 ? SEA + Math.max(up * 0.06, -3) : Math.min(SEA + up * 0.055 + Math.max(up - 7, 0) * 0.05, -1);
}
const EDGE = '17. + 4.2 * sin(x * .016535 - .25) + 2.2 * sin(x * .041337 + 2.) + .9 * sin(x * .09094)';
const SHORE = /* glsl */ `
  const float SEA = ${SEA.toFixed(2)}, PERIOD = ${PERIOD.toFixed(2)};
  float shoreAt(float x) { return ${EDGE}; }
  float sandAt(float s) { return s > 0. ? SEA + max(-s * .06, -3.) : min(SEA - s * .055 + max(-s - 7., 0.) * .05, -1.); }
`;
// for phones, where one sheet of ground is sand and water: how high it is at x and z
export const PHONE_HEIGHT = `float up = z + ${EDGE}; return clamp(${SEA.toFixed(2)} + up * .055 + max(up - 7., 0.) * .05, ${SEA.toFixed(2)}, -1.);`;

const WAVES = /* glsl */ `
  float chance(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float along(float x) { float i = floor(x), f = fract(x); return mix(chance(i), chance(i + 1.), f * f * (3. - 2. * f)); }
  float journey(float s) { return .41 * (sqrt(max(s, 0.) + 1.) - 1.); }
  // the number of the wave that is here now. Its crest is not quite straight, and it comes in at a slight angle
  float numberAt(float x, float s) { return uTime / PERIOD + journey(s) + .30 * sin(x * .023) + .16 * sin(x * .061 + 1.) + x * .0021; }
  // how high wave n is here, before it breaks
  float sizeOf(float n, float x) { return (.42 + .95 * along(x * .024 + n * 7.31)) * (.80 + .28 * sin(n * .9)); }
  // 0 while it is still a smooth swell, 1 once it has fallen over
  float brokenAt(float size, float s) { return smoothstep(.62, 1.05, size * 1.15 / (.06 * max(s, 0.) + .12)); }
  // how far up the sand wave n gets, and where its edge is "late" periods after it arrived: it rushes up and trickles back
  float reach(float n, float x) { return .8 + 4.6 * sizeOf(n, x) + .5 * sin(x * .9 + n * 2.) * along(x * .31 + n) + .22 * sin(x * 2.3 + n * 5.); }
  float edgeAt(float top, float late) { float u = late < .30 ? (.30 - late) / .30 : (late - .30) / .95; return -top * (1. - u * u); }
  // surf round the rock of the lighthouse: 1 at the rock, 0 further away
  float surfAt(vec2 p, float ragged) {
    vec2 to = vec2(mod(p.x - ${ROCK.x.toFixed(1)} + ${(LONG / 2).toFixed(1)}, ${LONG.toFixed(1)}) - ${(LONG / 2).toFixed(1)}, p.y - ${ROCK.z.toFixed(1)});
    return smoothstep(15., 8.5, length(to) + ragged * 7. + sin(uTime * .98) * .9);
  }
`;

// ------------------------------------------------------------------ laptops: the waves rise
const RISING = /* glsl */ `
  // the height of wave n at a point it passed "late" periods ago (below zero: it is still coming)
  float crest(float n, float late, float x, float s) {
    float size = sizeOf(n, x), broken = brokenAt(size, s), high = min(size * 1.05, .055 * max(s, 0.) + .05);
    float wide = late > 0. ? mix(.095, .16, broken) : mix(.095, .022, broken), e = exp(clamp(late / wide, -30., 30.));
    return high * mix(.85, 1., broken) * 4. * e / ((1. + e) * (1. + e));
  }
  float waterAt(float x, float s) {
    float n = numberAt(x, s), passed = floor(n), late = n - passed;
    return SEA + crest(passed, late, x, s) + crest(passed + 1., late - 1., x, s);
  }
  // the surface at (x, z): water, or the sand where there is none
  float surfaceAt(vec2 p) { float s = -p.y - shoreAt(p.x); return max(waterAt(p.x, s) - .04, sandAt(s) + .015); }
`;

// Two pictures that tile, painted once.
// Foam. red: how long it lasts at this spot, a net of thin walls between bubbles; green: the same, finer; blue: clouds; alpha: grain
const FOAM = /* glsl */ `
  float wallsAt(vec2 u, float N) { // how near the wall between two bubbles is: 0 on it
    vec2 p = u * N, c = floor(p), f = p - c; float a = 9., b = 9.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(i, j); float l = length(g + .12 + .76 * hash2(mod(c + g, N)) - f); if (l < a) { b = a; a = l; } else b = min(b, l); }
    return b - a;
  }
  vec4 picture(vec2 u) {
    vec2 bent = u + (vec2(tfbm(u * 8., 8.), tfbm(u * 8. + 3.3, 8.)) - .5) * .12 + (vec2(tfbm(u * 32., 32.), tfbm(u * 32. + 1.7, 32.)) - .5) * .03;
    float big = 1. - smoothstep(0., .42, wallsAt(bent, 11.)), mid = 1. - smoothstep(0., .5, wallsAt(bent + .37, 26.));
    float small = 1. - smoothstep(0., .6, wallsAt(bent + .11, 64.)), cloudy = tfbm(u * 6. + 9., 6.);
    return vec4(clamp((big * .62 + mid * .38) * .72 + (cloudy - .5) * 1.1 + .18, 0., 1.), mid * .5 + small * .5, cloudy, tfbm(u * 64. + 2., 64.));
  }`;
// Little waves, 40 of them on top of each other, most of them running towards the beach. red, green: which way the water
// leans; blue: how high it is; alpha: the square of the lean. (From that one can tell how rough the water is even where
// a pixel is too big to show the waves: the average of the squares minus the square of the average)
const RIPPLES = /* glsl */ `
  vec4 picture(vec2 u) {
    vec2 lean = vec2(0.); float high = 0.;
    for (int i = 0; i < 40; i++) {
      float k = float(i), many = 2. + 46. * pow(k / 39., 1.6), turn = 1.5708 + (hash(vec2(k, 3.)) - .5) * (1.5 + 1.6 * k / 39.);
      vec2 way = floor(vec2(cos(turn), sin(turn)) * many + .5); many = length(way);
      float at = dot(u, way) * 6.2831853 + hash(vec2(k, 9.)) * 6.283, a = .050 / pow(many, .30), e = exp(sin(at) - 1.);
      lean -= way / many * a * 2.1 * cos(at) * e; high += a * e / many;
    }
    return vec4(lean, high, dot(lean, lean));
  }`;
// painted in strips, with a rest after each one: a whole picture at once would make the ride stumble
async function picture(kit, size, shape) {
  const target = new THREE.WebGLRenderTarget(size, size, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    anisotropy: 8,
  });
  const brush = new THREE.ShaderMaterial({
    vertexShader: FULL,
    depthTest: false,
    fragmentShader: `precision highp float; varying vec2 vUv; ${NOISE} ${shape} void main() { gl_FragColor = picture(vUv); }`,
  });
  const STRIPS = 8;
  target.scissorTest = true;
  for (let i = 0; i < STRIPS; i++) {
    target.scissor.set(0, (i * size) / STRIPS, size, size / STRIPS);
    paint(kit.renderer, brush, target);
    await kit.rest();
  }
  brush.dispose();
  return target.texture;
}

// what a point looks like
const LOOK = /* glsl */ `
  uniform sampler2D uFoam, uRipples, uSand, uSandRelief;
  struct Shore {
    vec3 colour; vec2 lean; // lean: how far the surface tips along x and z
    float rough, water, mirror, uneven; // uneven: how much it leans to and fro inside one pixel
  };
  Shore here;

  // foam that is "cover" thick on average: 1 all white, 0 none. What is left of it lies in nets and strands
  float foamAt(vec2 p, float cover, float soft) {
    vec4 f = texture2D(uFoam, p / 6.5), g = texture2D(uFoam, p.yx / 2.3 + .3); float lasts = f.r * .72 + g.g * .28 + (g.a - .5) * .25;
    return smoothstep(1.02 - cover - soft, 1.02 - cover + soft, lasts) * smoothstep(0., .12, cover);
  }

  void paintShore(vec2 p, float s, float away) {
    float x = p.x, soft = mix(.05, .35, smoothstep(10., 140., away)), n0 = numberAt(x, max(s, 0.)), n = floor(n0), late = n0 - n;
    vec4 cloudy = texture2D(uFoam, p / 31.); float grain = texture2D(uFoam, p / 1.7).a;

    // sand, dry and wet
    vec3 sand = mix(texture2D(uSand, p / 3.1).rgb, texture2D(uSand, p.yx / 4.7 + .4).rgb, smoothstep(.4, .6, cloudy.b)) * vec3(1.02, .92, .80);
    vec2 bumps = (texture2D(uSandRelief, p / 3.1).xy * 2. - 1.) * 1.1 + texture2D(uRipples, p.yx / 3.7).yx * 1.3 * smoothstep(60., 10., away);
    float limit = 6.0 + 1.6 * along(x * .11) + .5 * along(x * .9) + (grain - .5) * .5, wet = smoothstep(-limit - .35, -limit + .25, s);
    // a line of weed and shells where the highest waves have been
    float weed = smoothstep(.55, .0, abs(s + limit + .35 + .3 * sin(x * .7))) * smoothstep(.50, .72, grain * .6 + cloudy.g * .55); sand *= 1. - .72 * weed;

    // the last two waves on the beach: where the edge of the water is, and how long ago it left this point
    float top0 = reach(n, x), top1 = reach(n - 1., x), edge0 = edgeAt(top0, late), edge1 = edgeAt(top1, late + 1.), edge = min(edge0, edge1);
    float up0 = clamp(1. + s / top0, 0., 1.), up1 = clamp(1. + s / top1, 0., 1.);
    float since = min(s > -top0 && late > .3 ? max(late - .30 - .95 * sqrt(up0), 0.) : 2., s > -top1 ? max(late + .70 - .95 * sqrt(up1), 0.) : 2.);
    float line = .02 + .0012 * away, film = smoothstep(edge - line, edge + line, s), shine = max(film, exp(-since * PERIOD / 2.6)) * wet;

    // water: how deep, how much foam the last wave has left, and how much the next one pushes in front of it
    float open = smoothstep(-.4, 1.2, s), deep = max(waterAt(x, s) - sandAt(s), 0.) * open + film * max(s - edge, 0.) * .012;
    float broken0 = brokenAt(sizeOf(n, x), s), broken1 = brokenAt(sizeOf(n + 1., x), s), toGo = late - 1.;
    float surf = surfAt(p, cloudy.b - .5), cover = max(broken0 * exp(-late * 3.0) * 1.05, surf * (.55 + .4 * grain)), front = broken1 * smoothstep(-.050, -.012, toGo) * 1.2;
    vec2 drift = vec2(n * 3.7, n * 1.9 + late * 1.2);
    float foam = max(foamAt(p + drift, cover * open, soft), foamAt(p + drift + 3.1, front * open, soft));
    // foam on the sand: a white line at the edge, streaks behind it, and a thin mark where the last wave turned round
    float inside = s - edge, rushing = smoothstep(.42, .10, late);
    float swash = max(exp(-pow((inside - .10) / (.09 + line), 2.)) * (.55 + .45 * rushing), smoothstep(0., .1, inside) * exp(-inside * .55) * exp(-late * 2.6));
    foam = max(foam, foamAt(p * 1.6 + drift, swash * 1.1, soft) * film * (1. - open));
    foam = max(foam, smoothstep(.05 + line, .0, abs(s + top0 - .04)) * step(.3, late) * (1. - late) * .5 * smoothstep(.35, .6, grain));

    here.water = max(open, film);
    vec3 damp = sand * mix(.44, .36, shine), murky = mix(vec3(.085, .095, .066), vec3(.008, .030, .036), smoothstep(4., 60., s));
    vec3 colour = mix(sand, damp, wet); colour = mix(colour, murky, (1. - exp(-deep * 2.2)) * here.water);
    here.colour = mix(colour, vec3(.86, .86, .84), foam);
    here.rough = mix(mix(.92, mix(.42, .10, shine), wet), .07, here.water); here.rough = mix(here.rough, .85, foam);
    here.mirror = mix(mix(.25, 1., shine) * wet, mix(1., .30, open), here.water) * (1. - foam);

    // which way it leans. Three sheets of little waves slide over each other
    float t = uTime, calm = mix(.35, 1., smoothstep(-1., 14., s)) * (.72 + .56 * cloudy.b);
    vec4 a = texture2D(uRipples, p / 9.7 + vec2(.013, .055) * t), b = texture2D(uRipples, vec2(p.x * .8 + p.y * .6, p.y * .8 - p.x * .6) / 3.9 + vec2(-.03, .11) * t);
    vec4 c = texture2D(uRipples, vec2(p.x * .9 - p.y * .43, p.y * .9 + p.x * .43) / 41. + vec2(.002, .017) * t);
    vec2 ripple = (a.xy + b.xy * .8 + c.xy * 1.1) * calm; float total = (a.a + b.a * .64 + c.a * 1.2) * calm * calm;
    here.lean = mix(mix(bumps, bumps * .06, wet), ripple * mix(.10, 1., open), here.water);
    here.uneven = max(total - dot(ripple, ripple), 0.) + .0025;
    here.lean += foam * (vec2(grain, cloudy.a) - .5) * .8;
  }
`;

// put in after three.js has worked out the light of the sun and the sky
const LIGHT = /* glsl */ `
  // the glitter. likely: how likely it is that a spot of this water mirrors the sun
  float glints(vec2 p, vec2 toSun, float away, float likely) {
    vec2 q = vec2(dot(p, toSun), dot(p, vec2(-toSun.y, toSun.x))); float level = log2(max(away, 8.) / 8.), low = floor(level), sum = 0.;
    for (int i = 0; i < 2; i++) { // two sizes of cells, one fading into the other as we come closer
      float l = low + float(i); vec2 cell = q / vec2(.030 * pow(4., l), .036 * pow(2., l)), id = floor(cell), f = fract(cell) - .5;
      vec2 dice = hash2(id + l * 17.); float clock = uTime * (1.2 + 2.2 * dice.x) + dice.y * 40., beat = fract(clock);
      float on = step(hash(id * 1.7 + floor(clock) * 3.1 + l), likely), pulse = beat * (1. - beat) * 4.;
      vec2 off = (f - (dice.yx - .5) * .4) * vec2(2.4, 2.1); sum += on * pulse * smoothstep(1., .2, dot(off, off)) * (i == 0 ? 1. - fract(level) : fract(level));
    }
    return sum;
  }
`;

// rows close together where the waves break, columns further apart: a wave is long and straight
function sheet() {
  const xs = [],
    rows = [],
    pos = [],
    index = [];
  for (let x = -16; x < 64; x += 2) xs.push(x);
  for (let step = 2, x = 64; x < 5600; step *= 1.075) xs.push((x += step));
  for (let s = -30; s < 1; s++) rows.push(s);
  for (let s = 1; s < 44; s += 0.5) rows.push(s);
  for (let step = 0.5, s = 44; s < 5600; step *= 1.15) rows.push((s += step));
  for (const s of rows) for (const x of xs) pos.push(x, 0, -s);
  const wide = xs.length;
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < wide - 1; i++) {
      const a = j * wide + i,
        b = a + wide;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shape.setIndex(index);
  return shape;
}

export async function sea(kit) {
  const u = {
    uFoam: { value: await picture(kit, 1024, FOAM) },
    uRipples: { value: null },
    uSand: { value: photo('sand_rippled_color.webp') },
    uSandRelief: { value: photo('sand_rippled_normal.webp', { data: true }) },
  };
  u.uRipples.value = await picture(kit, 512, RIPPLES);
  const material = patch(
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
    u,
    [
      ['#include <common>', `uniform float uTime; varying vec3 vShore, vUp; ${SHORE} ${WAVES} ${RISING}`],
      [
        '#include <beginnormal_vertex>',
        /* glsl */ `
        float far_ = length(position.xz), shore_ = shoreAt(position.x + uOrigin); vec2 at_ = vec2(position.x + uOrigin, min(position.z - shore_, -${WALL.toFixed(2)})), e_ = vec2(max(1., .03 * far_), 0.), f_ = vec2(0., max(.25, .01 * far_));
        objectNormal = normalize(vec3((surfaceAt(at_ - e_) - surfaceAt(at_ + e_)) / (2. * e_.x), 1., (surfaceAt(at_ - f_) - surfaceAt(at_ + f_)) / (2. * f_.y))); vUp = objectNormal;`,
      ],
      [
        '#include <begin_vertex>',
        'transformed = vec3(position.x, surfaceAt(at_), at_.y); vShore = vec3(at_, -at_.y - shore_);',
      ],
    ],
    [
      [
        '#include <common>',
        `uniform float uTime; varying vec3 vShore, vUp; ${NOISE} ${SHORE} ${WAVES} ${RISING} ${LOOK} ${LIGHT}`,
      ],
      [
        '#include <color_fragment>',
        'float away = length(vViewPosition); paintShore(vShore.xy, vShore.z, away); diffuseColor.rgb = here.colour;',
      ],
      ['#include <roughnessmap_fragment>', 'roughnessFactor = here.rough;'],
      [
        '#include <normal_fragment_maps>',
        /* glsl */ `
        vec3 upW = normalize(vUp), eyeW = normalize(cameraPosition - vAir); vec2 lean_ = upW.xz / max(upW.y, .2) + here.lean, eye2 = normalize(eyeW.xz);
        // of a rough sea seen at a flat angle we only see the sides that lean towards us. The others are hidden behind them
        float tip = dot(lean_, eye2), least = .5 * (.04 - eyeW.y), round_ = .05 + sqrt(here.uneven); lean_ += eye2 * here.water * (.5 * (tip + least + sqrt((tip - least) * (tip - least) + round_ * round_)) - tip);
        normal = normalize((viewMatrix * vec4(lean_.x, 1., lean_.y, 0.)).xyz);`,
      ],
      [
        '#include <lights_fragment_end>',
        /* glsl */ `
        {
          vec3 sun = directionalLights[0].color * airLight.x, half_ = normalize(eyeW + uSunW); vec2 need = half_.xz / half_.y - (upW.xz / max(upW.y, .2) + here.lean * .6);
          float likely = exp(-dot(need, need) / (2. * (here.uneven * 1.4 + .004))), smoothWater = here.water * (1. - smoothstep(0., .5, here.rough - .1));
          reflectedLight.directSpecular *= 1. - smoothWater;
          reflectedLight.directSpecular += sun * smoothWater * (likely * .10 + glints(vShore.xy, normalize(uSunW.xz), away, likely * .42) * 5.);
        }`,
      ],
      ['#include <fog_fragment>', 'gl_FragColor.a = 1. - .9 * here.mirror;'],
    ],
  );
  const mesh = new THREE.Mesh(sheet(), material);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.renderOrder = -1; // before the road, which also lies underneath: so that part of it is skipped
  kit.group.add(mesh);
  kit.each(() => {
    mesh.position.x = kit.AIR.uOrigin.value;
  });
}

// ------------------------------------------------------------------ phones: the same sea, painted onto the ground
// Needs the photographs SAND and NET (white veins on dark ice look just like old foam on water)
export const PHONE_SEA = /* glsl */ `
  ${SHORE} ${WAVES}
  // foam that is "cover" thick on average. net: how long it lasts at this spot
  float foamOf(float net, float cover, float soft) { return smoothstep(.95 - cover - soft, .95 - cover + soft, net) * smoothstep(0., .12, cover); }

  void paintSea(inout Ground g, vec2 p, float away) {
    float x = p.x, s = -p.y - shoreAt(x), n0 = numberAt(x, max(s, 0.)), n = floor(n0), late = n0 - n, soft = mix(.10, .35, smoothstep(20., 160., away));
    vec4 cloudy = blots(p, 4.); vec3 to = vHere - cameraPosition; vec2 toEye = -to.xz / away;
    vec2 drift = vec2(n * 3.7, n * 1.9 + late * 1.2); float net = sqrt(texture(uPhotos, vec3((p + drift) / 5.3, NET)).g) * .95 + (cloudy.a - .5) * .5;
    float limit = 6. + 1.6 * along(x * .11) + (cloudy.a - .5), wet = smoothstep(-limit - .35, -limit + .25, s), water = smoothstep(-.4, 1.2, s), foam = 0., shine = wet;
    vec3 colour = vec3(0.); vec2 lean = vec2(0.);

    if (s < 1.2) { // the sand, and the last two waves that ran up on it
      colour = spread(SAND, p, 3.1).rgb * vec3(1.02, .92, .80) * (.86 + .28 * cloudy.r); colour *= 1. - .6 * smoothstep(.6, 0., abs(s + limit + .35)) * smoothstep(.45, .7, cloudy.g);
      float top = reach(n, x), edge = min(edgeAt(top, late), edgeAt(reach(n - 1., x), late + 1.)), line = .05 + .0025 * away, inside = s - edge, film = smoothstep(-line, line, inside);
      float since = s > -top && late > .3 ? max(late - .30 - .95 * sqrt(clamp(1. + s / top, 0., 1.)), 0.) : 1.; shine = max(film, .25 + .75 * exp(-since * 2.5)) * wet;
      colour *= mix(1., mix(.46, .34, shine), wet);
      float swash = max(exp(-pow((inside - .1) / (.12 + line), 2.)) * .9, exp(-max(inside, 0.) * .5) * exp(-late * 2.6)); foam = foamOf(net, swash * 1.1, soft) * film * (1. - water);
      lean = (cloudy.rg - .5) * .02;
    }
    if (s > -.4) { // the water: dark and green where one looks into it, foam where a wave has broken
      float size0 = sizeOf(n, x), size1 = sizeOf(n + 1., x), broken0 = brokenAt(size0, s), broken1 = brokenAt(size1, s), toGo = late - 1.;
      float cover = max(broken0 * exp(-late * 3.) * 1.05, surfAt(p, cloudy.b - .5) * .85), front = broken1 * smoothstep(-.055, -.012, toGo) * 1.25;
      foam = max(foam, foamOf(net, max(cover, front) * water, soft));
      // the wave that has just passed and the one that comes: how the water leans there
      float e0 = exp(min(late / .11, 30.)), e1 = exp(toGo / mix(.095, .03, broken1)), steep = .82 / sqrt(max(s, 0.) + 1.), high = .055 * max(s, 0.) + .05;
      float rise = min(size0, high) * e0 * (1. - e0) / pow(1. + e0, 3.) / .11 + min(size1, high) * e1 * (1. - e1) / pow(1. + e1, 3.) / .095;
      vec2 a = blots(p * vec2(.55, 1.) + uTime * vec2(.10, .55), 1.1).rg + blots(p.yx * vec2(1., .6) + uTime * vec2(-.42, .2), .5).gr * .7 - .85;
      float calm = mix(.3, 1., smoothstep(-1., 14., s));
      lean = mix(lean, a * .30 * calm + vec2(0., rise * steep) + toEye * .11 * calm, water); // we mostly see the sides that lean towards us
      float deep = smoothstep(4., 60., s); colour = mix(colour, mix(vec3(.075, .095, .062), vec3(.010, .040, .046), deep), water);
    }
    // the path of the sun: likely, that a spot of this water leans just so that it mirrors the sun into our eye. It flashes now and then
    vec3 middle = normalize(uSunW - to / away); vec2 need = middle.xz / middle.y - lean * .5, sunward = normalize(uSunW.xz); float rough = mix(.004, .034, water), likely = exp(-dot(need, need) / (2. * rough)) * max(water, shine);
    if (likely > .01) {
      vec2 q = vec2(dot(to.xz, vec2(-sunward.y, sunward.x)) / dot(to.xz, sunward) * 1.9, -to.y / away * 5.2); // cells of the same size on the screen, near and far
      float glitter = texture(uNoise, q + uTime * vec2(.011, .093)).a + texture(uNoise, q * 1.37 + .4 - uTime * vec2(.017, .061)).a;
      colour += (1. - foam) * likely * vec3(5.6, 4.5, 2.6) * (.10 + 2.2 * smoothstep(1.12, 1.40, glitter + .10 * likely));
    }
    g.colour = mix(colour, vec3(.86, .86, .84), foam); g.slope = lean; g.wet = mix(shine * .9, 1., water) * (1. - foam);
  }`;
