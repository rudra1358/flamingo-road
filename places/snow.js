/*
  snow.js: the high pass. A road over the mountains at four thousand metres, on the morning after a night of snow.

    snow_land.js     the shape of the land, and what stands where
    snow_walls.js    the walls of snow that the ploughs have left
    snow_peaks.js    the mountains (snow_heights.js belongs to it)
    snow_rock.js     rock with snow on it
    snow_trees.js    conifers, bare trees, boulders, marker poles
    snow_flags.js    prayer flags, on poles and across the road
    snow_houses.js   the white shrine, and the monastery on its rock
    snow_wayside.js  tea hut, road signs, a truck under snow, yaks

  This file has the light, the ground, and the order in which everything is built. salt.js explains the fields.
*/
import * as THREE from '../three.module.min.js';
import { photo } from '../kit.js';
import { flags } from './snow_flags.js';
import { monastery, shrine } from './snow_houses.js';
import { HEIGHT, height } from './snow_land.js';
import { DRIFTS, SUN, chart, peaks } from './snow_peaks.js';
import { trees } from './snow_trees.js';
import { walls } from './snow_walls.js';
import { hut, signs, truck, yaks } from './snow_wayside.js';

// ------------------------------------------------------------------ the ground
// the lake in the valley: how much of this point is lake (x), and how much of its ice the wind has swept bare (y)
const LAKE = /* glsl */ `
  vec2 lakeAt(vec2 p) {
    float q = mod(p.x, 960.), oval = length(vec2((q - 380.) / 250., (p.y - 285.) / 105.)) + (blots(p, 60.).g - .5) * .5;
    return vec2(smoothstep(1., .985, oval), smoothstep(.42, .60, blots(p * vec2(.5, 1.), 26.).b * .7 + blots(p, 7.).r * .3) * smoothstep(1., .86, oval));
  }`;
const LAND = /* glsl */ `
  uniform sampler2D uDrift, uIce; ${LAKE}
  // one sparkling grain in every little square, bright only when it happens to throw the sun at us
  float sparkle(vec2 p, float away) {
    float wide = .0062 * away; wide = exp2(floor(log2(wide))); vec2 c = floor(p / wide), f = fract(p / wide) - .5, r = hash2(c + 3.7), at = (r - .5) * .6;
    vec3 h = normalize(normalize(cameraPosition - vAir) + uSunW); float turn = dot(h.xz, (hash2(c + 11.) - .5) * 420.) + r.x * 40.;
    return smoothstep(.22, .05, length(f - at)) * smoothstep(.975, 1., sin(turn)) * smoothstep(34., 12., away);
  }
  void paintLand(inout Ground g, vec2 p, float away, vec3 up) {
    vec4 a = texture2D(uDrift, p / 12.), b = texture2D(uDrift, TURN * p / 47. + .3), c = texture2D(uDrift, p / 190.);
    vec2 tip = a.gb * smoothstep(70., 12., away) + b.gb * .8 + c.gb * .6;
    float lit = mix(1., a.a, smoothstep(50., 10., away) * .8) * mix(1., b.a, .7);
    g.colour = vec3(.90, .92, .95) * mix(vec3(.56, .70, .92), vec3(1.), lit); g.rough = .92; g.slope = -tip; g.open = 1.;
    vec2 lake = lakeAt(p); vec3 ice = mix(vec3(.030, .085, .115), vec3(.10, .22, .27), texture2D(uIce, p / 34.).g * 1.4);
    g.colour = mix(g.colour, ice, lake.x * lake.y); g.rough = mix(g.rough, .16, lake.x * lake.y); g.slope *= 1. - lake.x * .85;
    g.colour += sparkle(p, away) * 14. * (1. - lake.x);
    // crumbs and grit that the plough has thrown to the side
    float side = smoothstep(5.9, 4.9, abs(p.y) + (blots(p, 1.1).r - .5) * .8); g.colour *= mix(vec3(1.), vec3(.74, .76, .80), side * (.4 + .6 * blots(p + 5., .5).g));
  }`;
const PHONE_LAND = /* glsl */ `
  ${LAKE}
  void paintLand(inout Ground g, vec2 p, float away, vec3 up) {
    vec3 near = texture(uPhotos, vec3(p / 12., DRIFT)).rgb, wide = texture(uPhotos, vec3(TURN * p / 47. + .3, DRIFT)).rgb, far = texture(uPhotos, vec3(p / 190., DRIFT)).rgb;
    vec3 land = mix(near, wide, smoothstep(8., 60., away) * .75) * (.50 + .64 * far); g.colour = land * mix(vec3(.90, .97, 1.10), vec3(1.10, 1.10, 1.08), smoothstep(.45, .8, wide.r));
    vec2 lake = lakeAt(p); vec3 ice = mix(vec3(.030, .085, .115), vec3(.10, .22, .27), texture(uPhotos, vec3(p / 34., ICE)).g * 1.4);
    g.colour = mix(g.colour, ice, lake.x * lake.y); g.wet = lake.x * lake.y * .4;
    float side = smoothstep(5.9, 4.9, abs(p.y) + (blots(p, 1.1).r - .5) * .8); g.colour *= mix(vec3(1.), vec3(.74, .76, .80), side * (.4 + .6 * blots(p + 5., .5).g));
  }`;

/*
  The road. Cleared tarmac is damp and nearly black, darker still where the wheels run. In the hollows of the road the
  water of yesterday is ice. And low over it, thin snow blows across in snakes, from the right to the left
*/
const ROAD = /* glsl */ `
  { float lane = abs(abs(mod(p.y + 1.25, 2.5) - 1.25) - .72), run = exp(-lane * lane * 16.), ice = smoothstep(.1, .9, t.wet) * smoothstep(.40, .60, blots(p + 17., 2.2).g), paint = smoothstep(.30, .42, t.colour.g);
    t.colour *= mix(vec3(.60, .66, .76) * (1. - .30 * run), vec3(1.), paint);
    t.colour = mix(t.colour, vec3(.15, .20, .25) * (.6 + .8 * blots(p, .8).r), ice * .55 * (1. - .7 * paint)); t.wet = ice * .4;
    float over = p.x * .34 + p.y * .94, past = p.x * .94 - p.y * .34, bend = blots(vec2(over * .5 + uTime * 1.2, past), 3.).g;
    float snake = blots(vec2(over * .16 + uTime * 1.1, past * 2.4 + bend * 3.4), .9).r, gust = blots(vec2(over * .5 + uTime * 2.2, past * .6), 6.).b;
    float drift = smoothstep(.60, .90, snake) * smoothstep(.48, .74, gust) * smoothstep(75., 12., away) * open_ ; t.colour = mix(t.colour, vec3(.86, .90, .96), drift * .46); t.wet *= 1. - drift; }`;

export const snow = {
  id: 'snow',
  name: 'The high pass',
  sky: {
    sun: SUN,
    dusty: 0.2,
    cover: 0.1,
    wisps: 0.35,
    ground: [0.8, 0.87, 0.97],
    expose: 0.3,
    power: 1.05,
    fill: 0.85,
  },
  fog: [0.00006, 1.2e-8, 0, 1],
  dust: [0.9, 0.93, 0.97, 1],
  air: { kind: 'snow', many: 0.35 },
  land: {
    blown: [0.86, 0.9, 0.96, 0.8],
    lines: [0.72, 0.71, 0.66],
    edges: [0.78, 0.5, 0.06],
    shoulder: [4.8, 6.4],
    wet: false,
    glsl: LAND,
    road:
      ROAD.replace('open_', 'airOpen(vAir).y') + ' t.rough = mix(t.rough, .3, smoothstep(.02, .3, t.wet));',
    phone: {
      photos: { DRIFT: 'snow_drifts.webp', ICE: 'ice_color.webp' },
      glsl: PHONE_LAND,
      road: ROAD.replace('open_', 'open.y'),
    },
    uniforms: { uDrift: { value: null }, uIce: { value: null } }, // filled in by build()
    height,
    heightGLSL: HEIGHT,
  },
  async build(kit) {
    if (!kit.phone) {
      const u = this.land.uniforms;
      u.uIce.value = photo('ice_color.webp');
      u.uDrift.value = await chart(kit, {
        size: [1024, 1024],
        metres: [12, 12],
        sun: new THREE.Vector3(...SUN),
        shape: DRIFTS,
        tile: true,
      });
    }
    for (const part of [walls, peaks, trees, flags, shrine, monastery, hut, signs, truck, yaks]) {
      await part(kit);
      await kit.rest();
    }
  },
};
