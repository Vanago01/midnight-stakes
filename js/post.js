// The picture after the scene is drawn: soft contact shadows, reflections in the floor, many frames gathered into one sharp picture, bloom and a film tone curve.
import * as THREE from 'three';
import { JIG } from './uber.js';

const TRI = new THREE.BufferGeometry(); TRI.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const VS = 'out vec2 v; void main() { v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const quad = (uniforms, fragmentShader, extra) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: VS, fragmentShader: 'precision highp float; in vec2 v; layout(location = 0) out vec4 o;\n' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const LEVELS = 6, BODIES = 10;
// where inside a point each frame is drawn: 16 places that fill it evenly
const HALTON = Array.from({ length: 16 }, (_, i) => [2, 3].map(b => { let f = 1, r = 0, n = i + 1; while (n) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r - 0.5; }));

export class Post {
  constructor(renderer, scene, camera) {
    this.r = renderer; this.scene = scene; this.camera = camera; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new THREE.Mesh(TRI); this.mesh.frustumCulled = false; this.w = this.h = 1; this.height = 800; this.targets = []; this.frame = 0; this.cutTo = true; this.was = new THREE.Matrix4(); this.eye = new THREE.Vector3(9e9, 0, 0); this.dir = new THREE.Vector3(); this.top = new THREE.Scene(); this.top.matrixAutoUpdate = false; this.seen = new WeakMap(); this.depth = { tD: { value: null }, corner: { value: new THREE.Vector2() }, scale: { value: new THREE.Vector4() }, range: { value: new THREE.Vector2() } }; const U = value => ({ value });
    // depth to darkness: how much nearby surfaces close a point in
    this.ao = quad({ tD: U(null), P: U(new THREE.Vector4()), O: U(new THREE.Vector2()), asp: U(1), turn: U(0), px: U(new THREE.Vector2()) }, `uniform highp sampler2D tD; uniform vec4 P; uniform vec2 O; uniform float asp, turn; uniform vec2 px;
      vec3 at(vec2 u) { float z = texture(tD, u).r, d = P.z * P.w / (P.w - z * (P.w - P.z)); return vec3((u * 2. - 1. + O) * P.xy * d, -d); }
      void main() {
        vec3 p = at(v); float d = -p.z; if (d > 36.) { o = vec4(1., d, 0., 1.); return; }
        vec3 l = p - at(v - vec2(px.x, 0.)), r = at(v + vec2(px.x, 0.)) - p, b = p - at(v - vec2(0., px.y)), t = at(v + vec2(0., px.y)) - p; vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
        vec2 g = mod(floor(gl_FragCoord.xy), 4.); float k = fract(mod(g.x * 5. + g.y * 7. + g.x * g.y * 3., 16.) / 16. + turn), a = k * 6.2832, R = .5, S = min(R / (d * P.y) * .5, .16), s = 0.;
        for (int i = 0; i < 9; i++) { float f = (float(i) + .4 + k * .6) / 9.; a += 2.399963; vec3 q = at(v + vec2(cos(a) / asp, sin(a)) * S * f) - p; float m = dot(q, q), c = max(0., dot(n, q) / sqrt(m + 1e-5) - .16) * max(0., 1. - m / (R * R)); s += c * (.45 + f); }
        o = vec4(clamp(1. - s * .3, 0., 1.), d, 0., 1.);
      }`);
    this.mir = quad({ tD: U(null), tC: U(null), tG: U(null), P: U(new THREE.Vector4()), O: U(new THREE.Vector2()), box: U(new THREE.Vector2()), V: U(new THREE.Matrix4()), J: U(new THREE.Matrix4()), turn: U(0) }, `uniform highp sampler2D tD; uniform sampler2D tC, tG; uniform float turn; uniform vec4 P; uniform vec2 O, box; uniform mat4 V, J;
      float far(float z) { return P.z * P.w / (P.w - z * (P.w - P.z)); } float two(vec2 a) { a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
      void main() {
        o = vec4(0.); float z = texture(tD, v).r, d = far(z); if (d > 45.) return; vec3 e = vec3((v * 2. - 1. + O) * P.xy * d, -d), w = (V * vec4(e, 1.)).xyz; vec4 g = texture(tG, vec2(w.x / box.x + .5, .5 - w.z / box.y)); if (g.r < .05 || abs(w.y - g.g * 2.55) > .035) return;
        vec3 c = V[3].xyz, r = normalize(w - c); float F = pow(1. - max(0., -r.y), 3.); r.y = -r.y; float k = fract(two(gl_FragCoord.xy * .5) * .25 + two(gl_FragCoord.xy) + turn), t = .06 + d * .01, s = .1 + d * .016; vec2 u; float hit = 0.;
        for (int i = 0; i < 22; i++) { float a = t + s * (k * .9 + .1); vec4 q = J * vec4(w + r * a, 1.); if (q.w <= .05) break; u = q.xy / q.w * .5 + .5; if (u.x < 0. || u.x > 1. || u.y > 1. || u.y < 0.) break; float b = far(textureLod(tD, u, 0.).r); if (b < q.w - .02 && b > q.w - s * 1.6 - .25) { float lo = max(.02, a - s * 1.05), hi = a; for (int j = 0; j < 5; j++) { float n = (lo + hi) * .5; vec4 y = J * vec4(w + r * n, 1.); vec2 x = y.xy / y.w * .5 + .5; if (far(textureLod(tD, x, 0.).r) < y.w - .01) { hi = n; u = x; } else lo = n; } hit = 1. - smoothstep(9., 24., a); break; } t += s; s *= 1.17; }
        if (hit <= 0.) return; vec2 f = smoothstep(vec2(0.), vec2(.09), u) * smoothstep(vec2(0.), vec2(.09), 1. - u); hit *= f.x * f.y * g.r * (.07 + .62 * F); o = vec4(min(textureLod(tC, u, 0.).rgb, vec3(6.)) * hit, hit);
      }`);
    // the steps above start 4 x 4 different ways; an even average over 4 x 4 points leaves no pattern (it sits half a point to the lower left)
    this.calm = quad({ t: U(null), px: U(new THREE.Vector2()) }, `uniform sampler2D t; uniform vec2 px; void main() { o = (texture(t, v + vec2(-1.5, -1.5) * px) + texture(t, v + vec2(.5, -1.5) * px) + texture(t, v + vec2(-1.5, .5) * px) + texture(t, v + vec2(.5, .5) * px)) * .25; }`);
    this.down = quad({ t: U(null), px: U(new THREE.Vector2()), first: U(0) }, `uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 S(float x, float y) { return texture(t, v + vec2(x, y) * px).rgb; } vec3 L(float x, float y) { vec3 c = S(x, y); return c / max(1. - max(c.r, max(c.g, c.b)), .012); } vec3 cut(vec3 c) { c = min(c, vec3(24.)); float m = max(c.r, max(c.g, c.b)), k = max(0., m - .8); k = k * k / (k + .5); return c * (k / max(m, 1e-4)) / (1. + m * .12); }
      void main() {
        if (first > .5) { vec3 a = cut(L(-1., -1.)), b = cut(L(1., -1.)), c = cut(L(-1., 1.)), d = cut(L(1., 1.)); vec4 w = 1. / (1. + vec4(dot(a, vec3(.3)), dot(b, vec3(.3)), dot(c, vec3(.3)), dot(d, vec3(.3)))); o = vec4((a * w.x + b * w.y + c * w.z + d * w.w) / dot(w, vec4(1.)), 1.); return; }
        vec3 c = S(0., 0.) * 4. + S(-1., -1.) + S(1., -1.) + S(-1., 1.) + S(1., 1.); o = vec4(c / 8., 1.);
      }`);
    this.up = quad({ t: U(null), px: U(new THREE.Vector2()), k: U(1) }, `uniform sampler2D t; uniform vec2 px; uniform float k; vec3 S(float x, float y) { return texture(t, v + vec2(x, y) * px).rgb; }
      void main() { o = vec4((S(-1., 0.) + S(1., 0.) + S(0., 1.) + S(0., -1.) + 2. * (S(-.5, .5) + S(.5, .5) + S(-.5, -.5) + S(.5, -.5))) / 12. * k, 1.); }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    // the soft shadows and the reflections in the floor, laid over the scene
    this.mixed = quad({ tC: U(null), tA: U(null), tD: U(null), tW: U(null), apx: U(new THREE.Vector2()), P: U(new THREE.Vector4()), ao: U(0), wet: U(0) }, `uniform sampler2D tC, tA, tW; uniform highp sampler2D tD; uniform vec2 apx; uniform vec4 P; uniform float ao, wet;
      void main() {
        vec3 c = texelFetch(tC, ivec2(gl_FragCoord.xy), 0).rgb; if (!(c.r >= 0. && c.g >= 0. && c.b >= 0.)) c = vec3(0.); c = min(c, vec3(80.));
        if (ao > 0.) { float z = texelFetch(tD, ivec2(gl_FragCoord.xy), 0).r, q = P.z * P.w / (P.w - z * (P.w - P.z)), s = 0., w = 0.; for (int i = 0; i < 4; i++) { vec2 t = texture(tA, v + (vec2(i & 1, i >> 1) * 2. - 1.) * apx).rg; float k = 1. / (.004 + abs(t.g - q) / q); s += t.r * k; w += k; } s /= w; float m = max(c.r, max(c.g, c.b)); c *= mix(1., s, ao * (1. - smoothstep(.7, 2.2, m)) * (1. - smoothstep(22., 34., q))); }
        if (wet > 0.) { vec4 m = texture(tW, v + apx * .5); c = c * (1. - m.a) + m.rgb; }
        o = vec4(c, 1.);
      }`);
    // Every frame the scene is drawn a fraction of a point to the side. Here those pictures are gathered into one of the full size: each new one adds
    // the points it has hit, and what was gathered before moves along with the camera and with the people who walk. What no longer fits is dropped.
    this.gather = quad({ tC: U(null), tD: U(null), tH: U(null), inS: U(new THREE.Vector2()), outS: U(new THREE.Vector2()), jit: U(new THREE.Vector2()), P: U(new THREE.Vector4()), O: U(new THREE.Vector2()), V: U(new THREE.Matrix4()), J: U(new THREE.Matrix4()), still: U(0), fresh: U(1), n: U(0), hot: U(Array.from({ length: 12 }, () => new THREE.Vector4())), m: U(0), who: U(Array.from({ length: BODIES }, () => new THREE.Vector4())), went: U(Array.from({ length: BODIES }, () => new THREE.Vector4())) }, `uniform sampler2D tC, tH; uniform highp sampler2D tD; uniform vec2 inS, outS, jit, O; uniform vec4 P; uniform mat4 V, J; uniform float still, fresh; uniform int n, m; uniform vec4 hot[12]; uniform vec4 who[${BODIES}], went[${BODIES}];
      vec3 fit(vec3 c) { return c / (1. + max(c.r, max(c.g, c.b))); } vec3 Y(vec3 c) { return vec3(dot(c, vec3(.25, .5, .25)), .5 * (c.r - c.b), dot(c, vec3(-.25, .5, -.25))); } vec3 R(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
      vec4 old(vec2 u) {
        vec2 s = u * outS, c = floor(s - .5) + .5, f = s - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, a = (c - 1.) / outS, b = (c + w2 / w) / outS, d = (c + 2.) / outS;
        vec4 r = texture(tH, vec2(b.x, a.y)) * w.x * w0.y + texture(tH, vec2(a.x, b.y)) * w0.x * w.y + texture(tH, b) * w.x * w.y + texture(tH, vec2(d.x, b.y)) * w3.x * w.y + texture(tH, vec2(b.x, d.y)) * w.x * w3.y; return max(r / (w.x * w0.y + w0.x * w.y + w.x * w.y + w3.x * w.y + w.x * w3.y), vec4(0.));
      }
      void main() {
        vec2 q = v * inS + jit; ivec2 c0 = ivec2(floor(q)), top = ivec2(inS) - 1; float K = 2.29 * (outS.x / inS.x) * (outS.x / inS.x), ws = 0., wt = 0., best = 0., z = 1.; vec3 sum = vec3(0.), wide = vec3(0.), m1 = vec3(0.), m2 = vec3(0.), lo = vec3(9.), hi = vec3(-9.);
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { ivec2 t = c0 + ivec2(i, j), s = clamp(t, ivec2(0), top); vec3 c = fit(texelFetch(tC, s, 0).rgb), y = Y(c); vec2 d = vec2(t) + .5 - q; float r = dot(d, d), w = exp(-r * K); best = max(best, w); float s2 = exp(-r * 1.9); wide += c * s2; wt += s2; w += exp(-r * 2.29) * .004; sum += c * w; ws += w; m1 += y; m2 += y * y; lo = min(lo, y); hi = max(hi, y); z = min(z, texelFetch(tD, s, 0).r); }
        vec3 now = sum / ws; wide /= wt; if (fresh > .5) { o = vec4(wide, best); return; }
        vec2 h = v; float d = P.z * P.w / (P.w - z * (P.w - P.z)); bool own = false, by = false; vec3 e = V[3].xyz, w = (V * vec4(vec3((v * 2. - 1. + O) * P.xy, -1.) * d, 1.)).xyz;
        for (int i = 0; i < m; i++) { vec3 a = w - e, c = hot[i].xyz - e, l = c - a * clamp(dot(c, a) / dot(a, a), 0., 1.); if (dot(l, l) < hot[i].w) { by = true; break; } }
        // by: somebody who walks is, or just was, in front of this point, so what was gathered here cannot be trusted
        for (int i = 0; i < n; i++) { vec2 to = who[i].xz - e.xz, at = w.xz - e.xz; float t = clamp(dot(to, at) / dot(at, at), 0., 1.), up = mix(e.y, w.y, t) - who[i].y; vec2 l = at * t - to; if (dot(l, l) < who[i].w * 1.4 + .06 && up > -.2 && up < 2.35) by = true; vec3 r = w - who[i].xyz; if (r.y > .025 && r.y < 2.15 && dot(r.xz, r.xz) < who[i].w) { float s = sin(went[i].w), c = cos(went[i].w); w = who[i].xyz - went[i].xyz + vec3(r.x * c - r.z * s, r.y, r.x * s + r.z * c); own = true; break; } }
        if (still < .5 || own) { vec4 c = J * vec4(w, 1.); h = c.xy / c.w * .5 + .5; }
        if (h.x < 0. || h.y < 0. || h.x > 1. || h.y > 1.) { o = vec4(wide, best); return; }
        float go = length((h - v) * outS), miss = 0.; vec4 H; if (go < .01) { H = texelFetch(tH, ivec2(gl_FragCoord.xy), 0); miss = fract(H.a) * 8.; H.a = floor(H.a); } else H = old(h); vec3 y = Y(H.rgb), mu = m1 / 9., sd = sqrt(max(vec3(0.), m2 / 9. - mu * mu)); float g = mix(1.6, 1.05, smoothstep(0., 3., go));
        vec3 A = max(min(lo, mu), mu - sd * g), B = min(max(hi, mu), mu + sd * g), k = clamp(y, A, B); float off = length(k - y) / (.02 + sd.x * 1.5 + mu.x * .12); float W = min(H.a, mix(26., 9., smoothstep(0., 2.5, go))) * (1. - (by ? .97 : .75) * smoothstep(by ? .08 : .15, by ? .7 : 1.4, off)); float thin = 1. - smoothstep(.6, 3.5, W); now = mix(now, wide, thin); best = max(best, .02 + .3 * thin);
        // a thin bright line is hit by some frames only: while nothing moves, it is kept until three frames in a row have missed it
        if (!by && go < .01 && y.x > B.x + .01 && miss < 2.5) { miss += 1.; k = y; W = H.a; } else miss = 0.;
        o = vec4((R(k) * W + now * best) / (W + best), min(floor(W + best + .5), 30.) + miss / 8.);
      }`);
    this.end = quad({ tC: U(null), tB: U(null), px: U(new THREE.Vector2()), bloom: U(0), sharp: U(.8), expo: U(1.2) }, `uniform sampler2D tC, tB; uniform vec2 px; uniform float bloom, sharp, expo;
      vec3 S(int x, int y) { return sqrt(max(texelFetch(tC, clamp(ivec2(gl_FragCoord.xy) + ivec2(x, y), ivec2(0), textureSize(tC, 0) - 1), 0).rgb, vec3(0.))); }
      vec3 film(vec3 c) { c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * (c * expo / .6); c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); }
      void main() {
        // sharpen as far as the neighbours allow, so that no bright or dark rims appear
        vec3 c = S(0, 0), a = S(1, 0), b = S(-1, 0), d = S(0, 1), e = S(0, -1), lo = min(min(a, b), min(d, e)), hi = max(max(a, b), max(d, e)), l = max(-min(lo, c) / (4. * hi + 1e-4), (1. - max(hi, c)) / (4. * lo - 4. - 1e-4)); float k = clamp(max(l.r, max(l.g, l.b)), -.1875, 0.) * sharp;
        c = max((c + (a + b + d + e) * k) / (1. + 4. * k), vec3(0.)); c *= c; c = c / max(1. - max(c.r, max(c.g, c.b)), .012);
        if (bloom > 0.) c += texture(tB, v).rgb * bloom;
        c = film(c); vec2 u = v - .5; c *= 1. - dot(u, u) * .34; c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, c));
        o = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., 1.);
      }`);
  }
  // seen from above, the floors that shine; w, d: their size in metres
  floor(tex, w, d) { this.shine = tex; this.mir.uniforms.tG.value = tex; this.mir.uniforms.box.value.set(w, d); }
  target(w, h, o) { const t = new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o }); this.targets.push(t); return t; }
  free() { for (const t of this.targets) { t.depthTexture?.dispose(); t.dispose(); } this.targets = []; }
  // msaa: smoothing samples, bloom and ao: strength or 0
  setup(o) { this.o = o; this.w = 0; this.cutTo = true; }
  // things that hover over the scene and must stay sharp, such as the signs over the tables: drawn last, in the full size
  over(group) { this.top.clear(); if (group) this.top.add(group); this.cutTo = true; }
  // people who move: what was gathered of them moves along
  follow(list) { this.crowd = list; }
  // the canvas has the full resolution; ratio is how finely the scene behind it is drawn
  size(w, h, out, ratio) {
    const cw = Math.round(w * out), ch = Math.round(h * out), sw = Math.max(16, Math.round(w * ratio)), sh = Math.max(16, Math.round(h * ratio)), small = this.r.extensions.has('EXT_color_buffer_float'), slim = t => { if (small) t.texture.internalFormat = 'R11F_G11F_B10F'; return t; }, format = small ? THREE.RGBFormat : THREE.RGBAFormat;
    if (this.cw !== cw || this.ch !== ch) { this.cw = cw; this.ch = ch; this.r.setPixelRatio(1); this.r.setSize(cw, ch, false); for (const t of this.past || []) t.dispose(); this.past = null; }
    if (!this.past) { this.past = [0, 1].map(() => new THREE.WebGLRenderTarget(cw, ch, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); this.cutTo = true; }
    if (sw === this.w && sh === this.h) return; this.w = sw; this.h = sh; this.height = sh; this.free(); const { msaa, bloom, ao, mirror } = this.o;
    const main = this.main = slim(this.target(sw, sh, { samples: msaa || 0, depthBuffer: true, format })); main.texture.generateMipmaps = false; main.depthTexture = new THREE.DepthTexture(sw, sh, THREE.UnsignedIntType);
    if (mirror) { this.wet = this.target(sw >> 1, sh >> 1); this.wet2 = this.target(sw >> 1, sh >> 1); } if (ao) this.dark = this.target(sw >> 1, sh >> 1, { format: THREE.RGFormat }); this.full = ao || mirror ? slim(this.target(sw, sh, { format })) : null;
    this.steps = []; if (bloom) for (let i = 1; i <= LEVELS; i++) this.steps.push(slim(this.target(sw >> i, sh >> i, { format })));
  }
  pass(m, to) { this.mesh.material = m; this.r.setRenderTarget(to); this.r.render(this.mesh, this.cam); }
  // hot: spheres [x, y, z, radius] around things that move without walking
  bodies(c) {
    const u = this.gather.uniforms, near = [], hot = this.hot || []; u.m.value = Math.min(12, hot.length); for (let i = 0; i < u.m.value; i++) { const h = hot[i]; u.hot.value[i].set(h[0], h[1], h[2], h[3] * h[3]); } for (const g of this.crowd || []) { const p = g.position, s = this.seen.get(g); if (!s) { this.seen.set(g, { x: p.x, y: p.y, z: p.z, r: g.rotation.y }); continue; } const dx = p.x - s.x, dy = p.y - s.y, dz = p.z - s.z, dr = g.rotation.y - s.r; s.x = p.x; s.y = p.y; s.z = p.z; s.r = g.rotation.y; const m = Math.abs(dx) + Math.abs(dy) + Math.abs(dz); if (g.visible && (m > 1e-4 || Math.abs(dr) > 1e-4) && m < 1) near.push([Math.hypot(p.x - c.position.x, p.z - c.position.z), p, dx, dy, dz, dr]); }
    near.sort((a, b) => a[0] - b[0]); const n = u.n.value = Math.min(BODIES, near.length); for (let i = 0; i < n; i++) { const [, p, dx, dy, dz, dr] = near[i]; u.who.value[i].set(p.x, p.y, p.z, .2); u.went.value[i].set(dx, dy, dz, dr); }
  }
  render() {
    const r = this.r, c = this.camera, { bloom, ao, mirror } = this.o, main = this.main, auto = r.autoClear, e = c.projectionMatrix.elements, N = this.frame++, [jx, jy] = HALTON[N % 16], wet = mirror && this.shine, G = this.gather.uniforms, now = this.now ||= new THREE.Matrix4(), keep = this.keep ||= [new THREE.Matrix4(), new THREE.Matrix4()];
    c.updateMatrixWorld(); now.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); G.O.value.set(e[8], e[9]); const turn = (N % 64) * .61803399 % 1, fwd = c.getWorldDirection(this.fwd ||= new THREE.Vector3()); if (this.eye.distanceTo(c.position) > 2.5 || fwd.dot(this.dir) < .6) this.cutTo = true; this.eye.copy(c.position); this.dir.copy(fwd); this.bodies(c);
    keep[0].copy(c.projectionMatrix); keep[1].copy(c.projectionMatrixInverse); e[8] -= 2 * jx / this.w; e[9] -= 2 * jy / this.h; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); JIG.value = 1 + N % 64;
    r.setRenderTarget(main); r.autoClear = true; r.render(this.scene, c); r.autoClear = false; JIG.value = 0; const need = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    const D = main.depthTexture; let lit = main; if (ao) { const u = this.ao.uniforms; u.tD.value = D; u.P.value.set(1 / e[0], 1 / e[5], c.near, c.far); u.O.value.set(e[8], e[9]); u.asp.value = this.w / this.h; u.turn.value = turn; u.px.value.set(1 / this.w, 1 / this.h); this.pass(this.ao, this.dark); }
    if (wet) { const u = this.mir.uniforms; u.tD.value = D; u.tC.value = main.texture; u.P.value.set(1 / e[0], 1 / e[5], c.near, c.far); u.O.value.set(e[8], e[9]); u.turn.value = turn; u.V.value.copy(c.matrixWorld); u.J.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.pass(this.mir, this.wet); const q = this.calm.uniforms; q.t.value = this.wet.texture; q.px.value.set(1 / this.wet.width, 1 / this.wet.height); this.pass(this.calm, this.wet2); }
    if (ao || wet) { const u = this.mixed.uniforms; u.tC.value = main.texture; u.tD.value = D; u.ao.value = ao || 0; u.tA.value = ao ? this.dark.texture : null; u.wet.value = wet ? 1 : 0; u.tW.value = wet ? this.wet2.texture : null; u.apx.value.set(2 / this.w, 2 / this.h); u.P.value.set(0, 0, c.near, c.far); this.pass(this.mixed, lit = this.full); }
    c.projectionMatrix.copy(keep[0]); c.projectionMatrixInverse.copy(keep[1]);
    const [from, to] = this.past; G.tC.value = lit.texture; G.tD.value = D; G.tH.value = from.texture; G.inS.value.set(this.w, this.h); G.outS.value.set(this.cw, this.ch); G.jit.value.set(jx, jy); G.P.value.set(1 / e[0], 1 / e[5], c.near, c.far); G.V.value.copy(c.matrixWorld); G.J.value.copy(this.was); G.fresh.value = this.cutTo ? 1 : 0; let d = 0; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(now.elements[i] - this.was.elements[i])); G.still.value = d < 1e-6 ? 1 : 0; this.pass(this.gather, to); this.past.reverse(); this.was.copy(now); this.cutTo = false;
    const S = this.steps; if (S.length) {
      const d = this.down.uniforms, u = this.up.uniforms; let from = to; for (const [i, t] of S.entries()) { d.t.value = from.texture; d.first.value = i ? 0 : 1; d.px.value.set(1 / from.width, 1 / from.height); this.pass(this.down, t); from = t; }
      for (let i = S.length - 1; i > 0; i--) { u.t.value = S[i].texture; u.px.value.set(1 / S[i].width, 1 / S[i].height); u.k.value = [0, .8, .85, .9, .95, 1][i]; this.pass(this.up, S[i - 1]); }
    }
    const f = this.end.uniforms; f.tC.value = to.texture; f.tB.value = S[0]?.texture || null; f.bloom.value = S.length ? bloom : 0; f.px.value.set(1 / this.cw, 1 / this.ch); f.expo.value = r.toneMappingExposure; this.pass(this.end, null);
    if (this.top.children.length && this.top.children[0].visible) { const u = this.depth; u.tD.value = D; u.scale.value.set(1 / this.cw, 1 / this.ch, jx / this.w, jy / this.h); u.range.value.set(c.near, c.far); u.corner.value.set(Math.min(430, innerWidth * .62) / innerWidth, 1 - 116 / innerHeight); r.setRenderTarget(null); r.render(this.top, c); }
    r.autoClear = auto; r.shadowMap.needsUpdate = need && false;
  }
}
