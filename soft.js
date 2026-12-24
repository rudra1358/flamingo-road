/*
  soft.js: the material for everything one can see through: dust, smoke, flames, splashes, glowing things.

  You write two small pieces of shader and get a material that works on laptops and on phones:

    names   what both pieces need: uniforms, attributes ("attribute" only inside #ifdef VERTEX), varyings
    place   may change "at", where this point is in the scene. It starts out as where the mesh puts it
    look    the body of a function that returns a vec4: the light that comes from this point (sunlit white is
            about 6, a lamp 30) and how solid it is, from 0 to 1
    adds    true for flames and glows: they add their light to what is behind them

  Ready to use in both: uTime, vUv, uOrigin, uSunW (direction of the sun), sunlight(), and skylight(n), the light of the
  sky on something that faces n. In the tunnel both of them fade, and its own light comes instead. Haze, the bend of the
  road and the colours of film are added at the end.
*/
import * as THREE from './three.module.min.js';
import { BENT, PIECES } from './air.js';
import { onPhone } from './kit.js';
import { GLSL, LOOK } from './phone.js';

const SKYLIGHT = /* glsl */ `
  uniform vec3 uSunlight, uAll, uAlong, uUp, uAcross; uniform float uTime;
  varying vec2 vUv, vOpen; varying vec4 vHaze;         // vOpen: how much sun and sky gets here
  vec3 sunlight() { return uSunlight * vOpen.x; }
  vec3 skylight(vec3 n) { return (uAll + uAlong * n.x + uUp * n.y + uAcross * n.z) * vOpen.y + uCaveLight * .3183 * (1. - vOpen.y); }`;

export function soft({ names = '', place = '', look, uniforms = {}, adds = false, ...more }) {
  const phone = onPhone(),
    haze = adds ? 'c.rgb *= 1. - vHaze.a;' : 'c.rgb = mix(c.rgb, vHaze.rgb, vHaze.a);';
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: adds ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { ...LOOK, ...uniforms },
    vertexShader: /* glsl */ `
      #define VERTEX
      precision highp float; ${PIECES} ${GLSL.HAZE} ${SKYLIGHT} ${names}
      void main() {
        vUv = uv; vec4 here = vec4(position, 1.);
        #ifdef USE_INSTANCING
          here = instanceMatrix * here;
        #endif
        vec3 at = (modelMatrix * here).xyz; ${place}
        vOpen = airOpen(at);
        vHaze = hazeAt(at); vec4 mvPosition = viewMatrix * vec4(at, 1.); ${BENT}
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; ${PIECES} ${SKYLIGHT} ${names} ${phone ? GLSL.FILM : ''}
      vec4 look() { ${look} }
      void main() {
        vec4 c = look(); if (c.a < .004) discard; ${haze}
        gl_FragColor = vec4(${phone ? 'film(c.rgb)' : 'min(c.rgb, vec3(300.))'}, clamp(c.a, 0., 1.));
      }`,
    ...more,
  });
}
