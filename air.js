/*
  air.js: what everything in the world has in common.

    the road winds    the whole picture is bent, more and more the further away it is. The rules in run.js
                      never notice: for them the road is always straight
    haze              far things fade into the colour of the air
    the tunnel        neither the sun nor the sky reach in there
    lamps             street lamps at night, lamps on the ceiling of the tunnel
    dust              salt, sand or snow that lies on top of things (only on materials made dusty)

  three.js builds its shaders from small pieces of text, THREE.ShaderChunk. We change a few of these pieces
  once, and from then on every material has all of this, without having to ask for it.
*/
import * as THREE from './three.module.min.js';

const colour = () => ({ value: new THREE.Color(0, 0, 0) });
const four = (...v) => ({ value: new THREE.Vector4(...v) });

// the numbers behind it. view.js changes them while you ride, and all materials see the change at once
export const AIR = {
  uOrigin: { value: 0 }, // the scene's x = 0 is this far along the road
  uTime: { value: 0 },
  uBend: { value: new THREE.Vector3(0, 0, 2.5e-5) }, // to the side, down, and how soon it levels out
  uSunW: { value: new THREE.Vector3(0, 1, 0) }, // the direction of the sun
  uHaze: colour(),
  uGlow: colour(), // the air away from the sun, and towards it
  uFog: four(0, 0, 0, 1), // thickness, thickness that grows with distance, ground mist, its height
  uCave: four(1e6, 1e6, 6.2, 8.5), // the tunnel: from, to, half its width, its height
  uCaveLight: colour(), // light that bounces around in the tunnel
  uStreet: four(30, 0, 7.5, 5.2),
  uStreetLight: colour(), // lamps: every so many metres, first one, height, how far to the side
  uCeiling: four(10, 0, 6.4, 2.2),
  uCeilingLight: colour(),
  uDust: four(1, 1, 1, 0), // what lies on things here: its colour, and how much of it
};

export const PIECES = /* glsl */ `
  uniform vec3 uBend, uSunW, uHaze, uGlow, uCaveLight, uStreetLight, uCeilingLight;
  uniform vec4 uFog, uCave, uStreet, uCeiling, uDust; uniform float uOrigin;
  varying vec3 vAir;                                   // where in the scene this point is, before the bending
  varying vec3 vOwn;                                   // where on its own object it is

  // how much light gets here from outside: x from the sun, y from the sky. 1 in the open, 0 deep in the tunnel
  vec2 airOpen(vec3 p) {
    if (abs(p.z) > uCave.z || p.y > uCave.w) return vec2(1.);
    float deep = min(p.x - uCave.x, uCave.y - p.x);
    return vec2(smoothstep(1.5, -.5, deep), exp(-max(deep, 0.) * .15));
  }
  // the colour of something, seen through all the air in between
  vec3 airHaze(vec3 c, vec3 p) {
    vec3 ray = p - cameraPosition; float away = length(ray), a = min(cameraPosition.x, p.x), b = max(cameraPosition.x, p.x);
    float open = away * (1. - max(0., min(b, uCave.y) - max(a, uCave.x)) / max(b - a, .001));     // only the air outside the tunnel counts
    float mist = uFog.z * exp(-max(p.y + 1., 0.) / uFog.w);
    float f = 1. - exp(-open * (uFog.x + mist) - open * open * uFog.y);
    return mix(min(c, vec3(300.)), mix(uHaze, uGlow, pow(max(dot(ray / max(away, .001), uSunW), 0.), 5.)), f);
  }
  float airSpeck(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float airNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0, 1);
    return mix(mix(mix(airSpeck(i), airSpeck(i + e.yxx), f.x), mix(airSpeck(i + e.xyx), airSpeck(i + e.yyx), f.x), f.y),
               mix(mix(airSpeck(i + e.xxy), airSpeck(i + e.yxy), f.x), mix(airSpeck(i + e.xyy), airSpeck(i + e.yyy), f.x), f.y), f.z); }
`;
// the bending itself: this far away, move the point this much
export const BENT =
  'float bendFar = max(-mvPosition.z, 0.); mvPosition.xy += uBend.xy * (bendFar * bendFar / (1. + bendFar * bendFar * uBend.z));';

const LAMPS = /* glsl */ `
  #ifdef RE_Direct
  {
    bool inside = airLight.y < .995; vec4 row = inside ? uCeiling : uStreet; vec3 shine = inside ? uCeilingLight : uStreetLight;
    if (shine.r + shine.g > 0.) {                      // only the two nearest lamps matter
      float along = vAir.x + uOrigin - row.y, k = floor(along / row.x + .5), next = along > k * row.x ? 1. : -1.;
      #ifdef STANDARD
        PhysicalMaterial lit = material; lit.roughness = max(lit.roughness, .24);   // a lamp is a panel, not a point: its mirror image is soft
      #else
        #define lit material
      #endif
      for (int i = 0; i < 2; i++) {
        float n = k + float(i) * next; vec3 to = vec3(n * row.x - along, row.z - vAir.y, (mod(n, 2.) < .5 ? -row.w : row.w) - vAir.z);
        float d = length(to); IncidentLight lamp; lamp.visible = true;
        lamp.color = shine * smoothstep(.05, .55, to.y / d) * smoothstep(38., 14., d) / (d * d + 2.);
        lamp.direction = normalize((viewMatrix * vec4(to, 0.)).xyz);
        RE_Direct(lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, lit, reflectedLight);
      }
    }
  }
  #endif
`;
const DUST = /* glsl */ `
  #ifdef DUSTY
  { float up = dot(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)), n = airNoise(vOwn * 5.) * .6 + airNoise(vOwn * 23.) * .4;
    float lies = uDust.a * max(smoothstep(.45, .95, up + (n - .5) * .8), smoothstep(.95, .05, vAir.y + (n - .5) * .9) * .55);
    diffuseColor.rgb = mix(diffuseColor.rgb, uDust.rgb * (.8 + .4 * n), lies);
    #ifdef STANDARD
      roughnessFactor = mix(roughnessFactor, .95, lies);
    #endif
  }
  #endif
`;

// put new text into one of the pieces, and make sure the place for it was really there
function change(piece, find, put) {
  const text = THREE.ShaderChunk[piece];
  if (!text.includes(find))
    throw new Error('air.js: three.js has changed, cannot find "' + find + '" in ' + piece);
  THREE.ShaderChunk[piece] = text.replace(find, put);
}
change('common', '#define PI 3.14', PIECES + '\n#define PI 3.14');
change(
  'project_vertex',
  'mvPosition = modelViewMatrix * mvPosition;',
  'vOwn = transformed; vAir = (modelMatrix * mvPosition).xyz; mvPosition = modelViewMatrix * mvPosition; ' +
    BENT,
);
change('normal_fragment_maps', '#ifdef USE_NORMALMAP_OBJECTSPACE', '#ifdef USE_NORMALMAP_OBJECTSPACE');
THREE.ShaderChunk.normal_fragment_maps += DUST;
change(
  'lights_fragment_begin',
  'IncidentLight directLight;',
  'IncidentLight directLight; vec2 airLight = airOpen(vAir);',
);
change(
  'lights_fragment_begin',
  'getDirectionalLightInfo( directionalLight, directLight );',
  'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= airLight.x;',
);
// There is one sun but there are two shadow pictures: [0] is 60 m wide and has everything but the rider in it, [1] is 3.4 m
// wide and has only the rider, so sharp that every spoke shows (see light.js). The second light itself does not shine
const SHADOW = n =>
  `getShadow( directionalShadowMap[ ${n} ], directionalLightShadows[ ${n} ].shadowMapSize, 1., directionalLightShadows[ ${n} ].shadowBias, directionalLightShadows[ ${n} ].shadowRadius, vDirectionalShadowCoord[ ${n} ] )`;
change(
  'lights_fragment_begin',
  'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;',
  `
    #if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
      if (receiveShadow && directLight.visible) {
        directLight.color *= ${SHADOW(0)};
        vec3 small = vDirectionalShadowCoord[1].xyz / vDirectionalShadowCoord[1].w; vec2 rim = abs(small.xy - .5);
        float covers = smoothstep(.5, .45, max(rim.x, rim.y)) * step(small.z, 1.) * step(0., small.z);
        if (covers > 0.) directLight.color *= mix(1., ${SHADOW(1)}, covers);
      }
    #endif`,
);
{
  // leave out the light of the second one: working that out for every pixel would cost time and give nothing
  const text = THREE.ShaderChunk.lights_fragment_begin,
    at = text.indexOf('directionalLight = directionalLights[ i ];'),
    call =
      'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
    i = text.indexOf(call, at);
  if (at < 0 || i < 0) throw new Error('air.js: three.js has changed, cannot find the sun');
  THREE.ShaderChunk.lights_fragment_begin =
    text.slice(0, i) + '\n#if UNROLLED_LOOP_INDEX == 0\n' + call + '\n#endif\n' + text.slice(i + call.length);
}
change(
  'lights_fragment_begin',
  '#if defined( RE_IndirectDiffuse )',
  LAMPS + '\n#if defined( RE_IndirectDiffuse )',
);
change(
  'lights_fragment_maps',
  'irradiance += getIBLIrradiance( geometryNormal );',
  'irradiance += getIBLIrradiance( geometryNormal ) * airLight.y + uCaveLight * (1. - airLight.y);',
);
change(
  'lights_fragment_maps',
  'radiance += iblRadiance;',
  'radiance += iblRadiance * airLight.y + uCaveLight * .22 * (1. - airLight.y);',
);
change(
  'lights_fragment_maps',
  'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );',
  'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * airLight.y + uCaveLight * .22 * (1. - airLight.y);',
);
THREE.ShaderChunk.fog_fragment = 'gl_FragColor.rgb = airHaze(gl_FragColor.rgb, vAir);';
// sprites (flat pictures that always face you) have a shader of their own
THREE.ShaderLib.sprite.vertexShader = THREE.ShaderLib.sprite.vertexShader.replace(
  'gl_Position = projectionMatrix * mvPosition;',
  'vOwn = position; vAir = modelMatrix[3].xyz; ' + BENT + ' gl_Position = projectionMatrix * mvPosition;',
);

// give a shader the numbers from above. The pass that draws shadows must not be bent: shadows are looked up in the straight world
export function breathe(shader) {
  Object.assign(shader.uniforms, AIR);
}
THREE.Material.prototype.onBeforeCompile = function (shader) {
  if (!this.isMeshDepthMaterial && !this.isMeshDistanceMaterial) breathe(shader);
};

// let the dust, sand or snow of the place lie on this material
export function dusty(material) {
  material.defines = { ...material.defines, DUSTY: '' };
  return material;
}

// the same bending in plain numbers: where a point of the scene ends up for this camera
export function bent(point, camera, out) {
  const b = AIR.uBend.value;
  out.copy(point).applyMatrix4(camera.matrixWorldInverse);
  const far = Math.max(-out.z, 0),
    q = (far * far) / (1 + far * far * b.z);
  out.x += b.x * q;
  out.y += b.y * q;
  return out;
}
