/*
  lens.js: what happens to the picture after it has been drawn.

    shade      contact shadows: corners and gaps, where little light gets in, turn darker
    mirror     wet ground mirrors what stands on it. Each wet pixel sends out a ray and looks what it meets in the picture
    glow       very bright things shine over their edges
    blur       things out of focus; and at high speed the edges of the picture smear
    film       the wide range of brightness is pressed into what a screen can show, the way film does it
*/
import * as THREE from './three.module.min.js';
import { FULL, NOISE, paint } from './sky.js';

const v2 = () => ({ value: new THREE.Vector2() }),
  none = () => ({ value: null });
const pass = (fragmentShader, uniforms, more) =>
  new THREE.ShaderMaterial({
    vertexShader: FULL,
    fragmentShader: 'varying vec2 vUv; ' + fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...more,
  });

// from a pixel to where that point is in front of the camera
const PLACE = /* glsl */ `
  uniform sampler2D depth; uniform float near, far; uniform vec2 lens, e;
  float deep(vec2 q) { float z = texture2D(depth, q).r; return near * far / (far - z * (far - near)); }
  vec3 at(vec2 q) { q = (floor(q / e) + .5) * e; float d = deep(q); return vec3((q * 2. - 1.) * lens * d, -d); }
`;
const places = () => ({ depth: none(), near: { value: 0.1 }, far: { value: 6000 }, lens: v2(), e: v2() });

const DOWN = /* glsl */ `
  uniform sampler2D a; uniform vec2 e; uniform float first;
  vec3 s(vec2 o) { vec3 c = texture2D(a, vUv + o * e).rgb; return first > .5 ? min(c, vec3(180.)) : c; }
  void main() {
    vec3 c = s(vec2(0.)) * 4. + (s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) * 2. + s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., -2.)) + s(vec2(0., 2.));
    gl_FragColor = vec4(c / 16., 1.);
  }`;
const UP = /* glsl */ `
  uniform sampler2D a; uniform vec2 e;
  void main() { vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture2D(a, vUv + vec2(x, y) * e).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(c / 16. * .9, 1.); }`;

const SHADE = /* glsl */ `${PLACE} ${NOISE}
  // this picture is half size, so its pixels lie on the corners of the depth pixels: step to a centre first
  void main() {
    vec2 vUv = (floor(gl_FragCoord.xy) * 2. + .5) * e; vec3 p = at(vUv); if (-p.z > 90.) { gl_FragColor = vec4(1.); return; }
    vec3 a = at(vUv + vec2(e.x, 0.)) - p, b = p - at(vUv - vec2(e.x, 0.)), c = at(vUv + vec2(0., e.y)) - p, d = p - at(vUv - vec2(0., e.y));
    vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
    float R = .55, s = 0., turn = hash(gl_FragCoord.xy) * 6.283;
    for (int i = 0; i < 12; i++) {
      float r = (float(i) + .5) / 12., w = turn + float(i) * 2.4; vec2 q = vUv + vec2(cos(w), sin(w)) * r * min(R / -p.z, .5) / lens * .5;
      vec3 v = at(q) - p; float l = dot(v, v); s += max(0., dot(v, n) - .012 * -p.z * .12 - .012) / (l + .012) * smoothstep(R * R, 0., l) * .22;
    }
    gl_FragColor = vec4(vec3(clamp(1. - s * .95, 0., 1.)), 1.);
  }`;

const MIRROR = /* glsl */ `${PLACE} uniform sampler2D a; uniform vec3 up; uniform float time, height; ${NOISE}
  void main() {
    vec2 vUv = (floor(gl_FragCoord.xy) * 2. + .5) * e; float wet = (1. - texture2D(a, vUv).a) / .9; gl_FragColor = vec4(0.);
    if (wet < .03) return; vec3 p = at(vUv); float away = -p.z; if (away > 460. || (away < 40. && dot(p, up) + height > .45)) return;
    vec2 j = hash2(gl_FragCoord.xy + fract(time) * 91.) - .5; vec3 n = normalize(up + vec3(j.x * .035, j.y * .02, 0.) * (1.35 - wet)), eye = normalize(p), ray = reflect(eye, n);
    float step_ = .10 + away * .012, along = step_ * (.5 + hash(gl_FragCoord.xy + 5.)), last = 0.; bool hit = false; vec2 q;
    for (int i = 0; i < 30; i++) {
      vec3 s = p + ray * along; if (s.z > -.2) break; q = (s.xy / (-s.z * lens)) * .5 + .5; if (q.x < 0. || q.x > 1. || q.y > 1. || q.y < 0.) break;
      float d = deep(q), behind = -s.z - d; if (behind > 0. && behind < .35 + step_ * 2.4) { hit = true; break; }
      last = along; along += step_; step_ *= 1.17;
    }
    if (!hit) return;
    for (int i = 0; i < 5; i++) { float mid = (last + along) * .5; vec3 s = p + ray * mid; q = (s.xy / (-s.z * lens)) * .5 + .5; if (-s.z > deep(q)) along = mid; else last = mid; }
    float f = .03 + .97 * pow(1. - max(dot(-eye, up), 0.), 5.), edge = smoothstep(0., .08, q.x) * smoothstep(1., .92, q.x) * smoothstep(1., .90, q.y);
    // a wet road is never quite flat: it draws every light out into a soft upright stripe. And a lamp must not be
    // so bright that it loses its colour
    vec3 seen = vec3(0.);
    for (float i = -3.; i < 4.; i++) {
      vec3 c = texture2D(a, q + vec2(fract(i * .5) * 5. - 1.25, i * 4.) * e).rgb;
      seen += c * min(1., 2.6 / max(c.r, max(c.g, c.b))) / 7.;
    }
    gl_FragColor = vec4(seen, clamp(f * 1.45, 0., .92) * smoothstep(.03, .5, wet) * edge * smoothstep(460., 380., away));
  }`;

const LAST = /* glsl */ `
  uniform sampler2D a, half_, wide, far_, depth, shade, mirror; uniform float rush, wet, expose, near, far, focus, time, blurry, warmth, fade; uniform vec2 aim, size; uniform vec3 tint; ${NOISE}
  vec3 film(vec3 c) {
    c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
    return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.);
  }
  void main() {
    float z = texture2D(depth, vUv).r, d = near * far / (far - z * (far - near)); vec3 c = min(texture2D(a, vUv).rgb, vec3(300.)); vec2 e = 1. / size;
    if (wet > 0.) { vec4 m = (texture2D(mirror, vUv + e * vec2(-1.5, -.5)) + texture2D(mirror, vUv + e * vec2(.5, -1.5)) + texture2D(mirror, vUv + e * vec2(1.5, .5)) + texture2D(mirror, vUv + e * vec2(-.5, 1.5))) * .25; if (m.a > .001) c = mix(c, m.rgb, m.a); }
    float coc = clamp(abs(1. / focus - 1. / d) * focus * .62 - .16, 0., .6) * blurry; if (z > .99999) coc = blurry * .30;
    if (coc > .02) { vec3 h = vec3(0.); for (int i = 0; i < 8; i++) { float t = float(i) * .7854 + .4; h += texture2D(half_, vUv + vec2(cos(t), sin(t)) * e * (2. + 5. * coc)).rgb; } c = mix(c, h / 8., smoothstep(.02, .65, coc)); }
    // speed: the edges of the picture smear away from the point we ride towards. Near things only, and never the flamingo
    vec2 to = vUv - aim; float pull = rush * smoothstep(.16, .80, length(to)) * smoothstep(60., 12., d) * smoothstep(.9, 2.6, abs(d - focus));
    if (pull > .001) { float j = hash(gl_FragCoord.xy + 3.); vec3 m = c; for (int i = 1; i < 7; i++) m += texture2D(a, vUv - to * pull * (float(i) - j) / 7.).rgb; c = m / 7.; }
    vec2 h2 = 1.5 * e; float ao = (texture2D(shade, vUv + h2 * vec2(-1., -1.)).r + texture2D(shade, vUv + h2 * vec2(1., -1.)).r + texture2D(shade, vUv + h2 * vec2(-1., 1.)).r + texture2D(shade, vUv + h2 * vec2(1., 1.)).r) * .25;
    c *= mix(1., ao, abs(d - focus) < 1.3 ? .6 : .85);
    c += texture2D(wide, vUv).rgb * .022 + texture2D(far_, vUv).rgb * .010; vec2 q = vUv - .5; c *= 1. - dot(q, q) * .42;
    c = film(c * expose * tint); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, warmth);
    c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); c = mix(c, vec3(1.), fade);
    c += (hash(gl_FragCoord.xy + fract(time) * 517.) - .5) * .018; gl_FragColor = vec4(c, 1.);
  }`;

export class Lens {
  constructor(renderer) {
    this.r = renderer;
    this.down = pass(DOWN, { a: none(), e: v2(), first: { value: 0 } });
    this.up = pass(UP, { a: none(), e: v2() }, { blending: THREE.AdditiveBlending, transparent: true });
    this.shade = pass(SHADE, places());
    this.mirror = pass(MIRROR, {
      ...places(),
      a: none(),
      up: { value: new THREE.Vector3() },
      height: { value: 4 },
      time: { value: 0 },
    });
    const u = {
      rush: 0,
      wet: 0,
      expose: 1,
      near: 0.1,
      far: 6000,
      focus: 6,
      time: 0,
      blurry: 1,
      warmth: 1.13,
      fade: 0,
    };
    for (const k in u) u[k] = { value: u[k] };
    this.last = pass(LAST, {
      ...u,
      a: none(),
      half_: none(),
      wide: none(),
      far_: none(),
      depth: none(),
      shade: none(),
      mirror: none(),
      aim: { value: new THREE.Vector2(0.5, 0.55) },
      size: v2(),
      tint: { value: new THREE.Color(1, 1, 1) },
    });
  }
  size(w, h, samples) {
    for (const t of [this.full, this.dim, this.wet, ...(this.chain || [])])
      if (t) {
        if (t.depthTexture) t.depthTexture.dispose();
        t.dispose();
      }
    const target = (o = {}) =>
        new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o }),
      half = () => {
        w = Math.max(2, w >> 1);
        h = Math.max(2, h >> 1);
      };
    this.full = target({
      depthBuffer: true,
      samples,
      depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType),
    });
    half();
    this.dim = target({ type: THREE.UnsignedByteType });
    this.wet = target();
    this.chain = [target()];
    for (let i = 1; i < 7; i++) {
      half();
      this.chain.push(target());
    }
  }
  // how: { expose, focus, time, blurry, rush, aim, wet, warmth, tint, fade }
  render(scene, camera, how) {
    const { r, down, up, last, full, chain } = this;
    r.setRenderTarget(full);
    r.render(scene, camera);
    let src = full;
    chain.forEach((t, i) => {
      down.uniforms.a.value = src.texture;
      down.uniforms.e.value.set(1 / src.width, 1 / src.height);
      down.uniforms.first.value = i ? 0 : 1;
      paint(r, down, t);
      src = t;
    });
    r.autoClear = false;
    for (let i = chain.length - 1; i > 1; i--) {
      up.uniforms.a.value = chain[i].texture;
      up.uniforms.e.value.set(1 / chain[i].width, 1 / chain[i].height);
      paint(r, up, chain[i - 1]);
    }
    r.autoClear = true;
    const t = Math.tan((camera.fov * Math.PI) / 360);
    for (const { uniforms: k } of [this.shade, this.mirror]) {
      k.depth.value = full.depthTexture;
      k.near.value = camera.near;
      k.far.value = camera.far;
      k.lens.value.set(t * camera.aspect, t);
      k.e.value.set(1 / full.width, 1 / full.height);
    }
    paint(r, this.shade, this.dim);
    if (how.wet > 0) {
      const k = this.mirror.uniforms;
      k.a.value = full.texture;
      k.time.value = how.time;
      k.height.value = camera.position.y;
      k.up.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
      paint(r, this.mirror, this.wet);
    }
    const u = last.uniforms;
    u.a.value = full.texture;
    u.half_.value = chain[0].texture;
    u.wide.value = chain[1].texture;
    u.far_.value = chain[2].texture;
    u.shade.value = this.dim.texture;
    u.mirror.value = this.wet.texture;
    u.depth.value = full.depthTexture;
    u.near.value = camera.near;
    u.far.value = camera.far;
    u.size.value.set(full.width, full.height);
    u.aim.value.copy(how.aim);
    u.tint.value.setRGB(...(how.tint || [1, 1, 1]));
    for (const k of ['expose', 'focus', 'time', 'blurry', 'rush', 'wet']) u[k].value = how[k];
    u.warmth.value = how.warmth || 1.13;
    u.fade.value = how.fade || 0;
    paint(r, last, null);
  }
}
