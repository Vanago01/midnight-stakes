// The tailor: puts modelled garments on a body. Everything one person wears, with the skin that shows,
// becomes a single shape with a single material, so a whole crowd stays cheap to draw.
import * as THREE from 'three';
import { TAU, clamp, smooth, rng } from './util.js';
import { GARMENTS, bytes, surface } from './models.js';
import { thin, GRAINS, STACKS, Stack, addGrain, lit } from './uber.js';
import { armFrame, joints } from './body.js';
import { handParts } from './anatomy.js';
import { follow, isRobe, net } from './skirt.js';

// ---------- weaves ----------
// Wool, cotton, satin, knitwear, velvet and leather are photographed surfaces. What is missing is woven here: bumps in red and green, light and dark between the threads.
const N = 512;
const canvas = f => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); f(g); return c; };
function weave(name, height, k = 3, dark = .8) {
  return addGrain(name, ...(() => {
    const h = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = height(x, y);
    const at = (x, y) => h[(y & N - 1) * N + (x & N - 1)], make = f => canvas(g => { const id = g.createImageData(N, N), d = id.data; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = f(x, y), i = (y * N + x) * 4; d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = 255; d[i + 3] = 255; } g.putImageData(id, 0, 0); });
    return [make((x, y) => { const a = (at(x - 1, y) - at(x + 1, y)) * k, b = (at(x, y - 1) - at(x, y + 1)) * k, l = Math.hypot(a, b, 1); return [128 + a / l * 127, 128 - b / l * 127]; }), make((x, y) => { const v = at(x, y); return [128 + (.5 - v) * 50, 255 * (1 - dark + dark * v)]; })];
  })());
}
const hash = (x, y) => { const n = Math.sin((x & N - 1) * 127.1 + (y & N - 1) * 311.7) * 43758.5; return n - Math.floor(n); };
const soft = (() => { const cache = new Map(); return (seed, cell) => { const k = seed + '|' + cell; if (!cache.has(k)) { const n = N / cell, r = rng(seed), g = Float32Array.from({ length: n * n }, r); cache.set(k, (x, y) => { const u = x / cell, v = y / cell, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), G = (p, q) => g[((q % n) + n) % n * n + ((p % n) + n) % n]; return (G(i, j) * (1 - s) + G(i + 1, j) * s) * (1 - t) + (G(i, j + 1) * (1 - s) + G(i + 1, j + 1) * s) * t; }); } return cache.get(k); }; })();
let KIND = null;
function kinds() {
  if (KIND) return KIND; const S = Math.sin, fuzz = soft(3, 8), g = n => surface(n, 1).userData.grain || 0;
  const twill = weave('twill', (x, y) => { const d = S((x + y) / 16 * TAU) * .5 + .5, yarn = S(y / 8 * TAU) * .5 + .5; return .22 + .55 * d + .1 * yarn * d + .14 * fuzz(x, y); }, 3.2, .75);
  const jersey = weave('jersey', (x, y) => { const u = (x % 32) / 32, m = u < .5 ? u * 2 : (1 - u) * 2, v = ((y + (1 - m) * 12) % 16) / 16; return .15 + .75 * Math.pow(S(clamp(m, .02, .98) * Math.PI), .6) * (.45 + .55 * S(v * Math.PI)) + .08 * fuzz(x, y); }, 4, .85);
  const cord = weave('cord', (x, y) => { const u = (x % 64) / 64; return Math.pow(S(u * Math.PI), .55) * (.86 + .14 * fuzz(x, y)); }, 7, .8);
  const pore = weave('pores', (x, y) => .5 + .3 * (fuzz(x, y) - .5) + .3 * (soft(21, 16)(x, y) - .5) - (hash(x >> 2, y >> 2) > .94 ? .25 : 0), 2, .3);
  return KIND = {
    wool: { grain: g('wool_n'), rep: 9, bump: .5, sheen: .5 }, cotton: { grain: g('cotton_n'), rep: 7, bump: .5, sheen: .18 }, jersey: { grain: jersey, rep: 34, bump: .5, sheen: .35 }, knit: { grain: g('knit_n'), rep: 6, bump: .9, sheen: .5 }, satin: { grain: g('satin_n'), rep: 6, bump: .6, sheen: .22 },
    denim: { grain: twill, rep: 20, bump: .8, sheen: .2 }, cord: { grain: cord, rep: 22, bump: 1, sheen: .55 }, velvet: { grain: g('velvet_n'), rep: 5, bump: .45, sheen: 1 }, leather: { grain: g('leather_n'), rep: 9, bump: .5, sheen: 0 }, hide: { grain: g('leather_n'), rep: 16, bump: .16, sheen: 0 }, skin: { grain: pore, rep: 40, bump: .16, sheen: 0 }, none: { grain: 0, rep: 0, bump: 0, sheen: 0 },
  };
}

// ---------- rolls of printed cloth ----------
// Patterned cloth lies in two stacks of pictures: colour with shine, and glow with metal. A roll is kept as long as somebody wears it.
const ROLLS = 40, A = new Stack(512, ROLLS, true), B = new Stack(256, ROLLS, true); STACKS.push(A, B);
A.add('white', () => new Uint8Array(512 * 512 * 4).fill(255)); B.add('white', () => { const u = new Uint8Array(256 * 256 * 4); for (let i = 3; i < u.length; i += 4) u[i] = 255; return u; });
const rolls = Array.from({ length: ROLLS }, (_, i) => ({ key: i ? null : 'white', users: i ? 0 : 1, t: 0 })); let tick = 0;
const read = (src, n) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, n, n); return g.getImageData(0, 0, n, n).data; };
function pack(n, rgb, alpha) { const o = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = (y * n + x) * 4, d = ((n - 1 - y) * n + x) * 4; if (rgb) { o[d] = rgb[s]; o[d + 1] = rgb[s + 1]; o[d + 2] = rgb[s + 2]; } o[d + 3] = alpha(s); } return o; }
// print: { key, make() -> { c, r?, e? } pictures, rough, metal }
function roll(print) {
  let i = rolls.findIndex(q => q.key === print.key); if (i > 0) { rolls[i].t = ++tick; return i; }
  const free = () => { let b = -1; rolls.forEach((q, k) => { if (!q.users && (b < 0 || q.t < rolls[b].t)) b = k; }); return b; }; i = free(); if (i < 0) { sweep(0); i = free(); } if (i < 0) return 0;
  Object.assign(rolls[i], { key: print.key, t: ++tick }); let w = null; const get = () => w ||= print.make(), by = v => Math.round(clamp(v, 0, 1) * 255);
  A.list[i] = () => { const p = get(), r = p.r && read(p.r, 512); return pack(512, read(p.c, 512), r ? s => r[s + 1] : () => by(print.rough)); }; B.list[i] = () => { const p = get(), r = p.r && read(p.r, 256); return pack(256, p.e && read(p.e, 256), r ? s => r[s + 2] : () => by(print.metal)); }; A.dirty.add(i); B.dirty.add(i); return i;
}

// ---------- the material ----------
export const CLOCK = { value: 0 };
// LINED is the same cloth, seen from the inside as well: for skirts.
export const [CLOTH, LINED] = [THREE.FrontSide, THREE.DoubleSide].map(side => {
  const m = new THREE.MeshStandardMaterial({ side }); m.userData.uber = true; m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uF: { value: A.tex }, uG: { value: B.tex }, uN: { value: GRAINS.tex }, fxT: CLOCK }); lit(s);
    const V = 'varying vec2 vU; varying float vAo; flat varying vec4 vTint; flat varying vec4 vSurf; flat varying vec4 vLay;\n';
    s.vertexShader = 'attribute vec4 tint; attribute vec4 surf; attribute vec4 layer;\n' + V + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvU = uv * 5e-5; vAo = tint.a; vTint = tint; vSurf = surf; vLay = floor(layer * 255. + .5);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision mediump sampler2DArray; uniform sampler2DArray uF; uniform sampler2DArray uG; uniform sampler2DArray uN; uniform float fxT;\n' + V + 'vec4 uGrain, uB;')
      .replace('#include <map_fragment>', 'vec2 cu = vU * vLay.z * .04; vec4 uA = texture(uF, vec3(cu, vLay.x)); uB = texture(uG, vec3(cu, vLay.x)); uGrain = vLay.y > .5 ? texture(uN, vec3(vU * vLay.w, vLay.y)) : vec4(.5); diffuseColor.rgb = vTint.rgb * vTint.rgb * uA.rgb * mix(1., uGrain.a * 2., .55);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurf.x * uA.a * mix(1., uGrain.b * 2., .6), .04, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y * uB.a;')
      .replace('#include <normal_fragment_maps>', `if (!(dot(normal, normal) > .25)) normal = vec3(0., 0., 1.); if (vLay.y > .5) { vec3 q0 = dFdx(vViewPosition), q1 = dFdy(vViewPosition); vec2 s0 = dFdx(vU), s1 = dFdy(vU); vec3 a = cross(q1, normal), b = cross(normal, q0); vec3 tt = a * s0.x + b * s1.x, bb = a * s0.y + b * s1.y; float dt = max(dot(tt, tt), dot(bb, bb)), sc = dt == 0. ? 0. : faceDirection * inversesqrt(dt); vec2 g = uGrain.xy * 2. - 1.; float z = sqrt(max(.05, 1. - dot(g, g))); g *= vSurf.z * 2.; normal = normalize(-(tt * sc) * g.x - (bb * sc) * g.y + normal * z); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = uB.rgb * (1.75 + .5 * sin(fxT * 1.7 + vU.y * 9. + vU.x * 5.));')
      .replace('#include <aomap_fragment>', `float fz = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.2) * vSurf.w; float fl = dot(diffuseColor.rgb, vec3(.3, .6, .1)); reflectedLight.indirectDiffuse += fz * (irradiance * RECIPROCAL_PI * .6 + reflectedLight.directDiffuse * .8) * (mix(diffuseColor.rgb, vec3(fl), .25) * 1.6 + .012); reflectedLight.directDiffuse *= 1. - .35 * vSurf.w * (1. - fz);
reflectedLight.indirectDiffuse *= vAo; reflectedLight.directDiffuse *= mix(1., vAo, .6); reflectedLight.indirectSpecular *= mix(1., vAo * vAo, .9); reflectedLight.directSpecular *= mix(1., vAo, .7);`);
  };
  m.customProgramCacheKey = () => 'cloth'; return m;
});

// ---------- a fabric ----------
// c: colour, r: roughness, m: metal, kind: how it is woven, print: a pattern, w: how many metres one picture of the pattern covers
const root = v => Math.round(Math.sqrt(clamp(v, 0, 1)) * 255), by = v => Math.round(clamp(v, 0, 1) * 255), col = new THREE.Color();
export function fabric({ c = '#ffffff', r = .8, m = 0, kind = 'none', print = null, w = .25, k = 1, bump = 1 }) { return { c, r, m, kind, print, w, k, bump }; }
const cut = (f, rollOf) => { const K = kinds()[f.kind], i = f.print ? rollOf(f.print) : 0; col.set(f.c); const on = i > 0; return { tint: on ? [255, 255, 255] : [root(col.r * f.k), root(col.g * f.k), root(col.b * f.k)], surf: on ? [255, 255, by(K.bump * f.bump), by(K.sheen)] : [by(f.kind === 'satin' && !(f.m > .2) ? Math.max(f.r, .46) : f.r), by(f.m), by(K.bump * f.bump), by(K.sheen)], layer: [i, K.grain, on ? Math.min(255, Math.round(25 / f.w)) : 0, K.rep] }; };

// ---------- garments, unpacked ----------
const G = new Map();
export const hasGarment = (sex, name) => !!GARMENTS[sex]?.g[name];
function garment(sex, name, lod) {
  const k = sex + name + lod; if (G.has(k)) return G.get(k); const S = GARMENTS[sex], L = S?.g[name]; if (!L) return null; const d = L[lod], v = new Int16Array(bytes(d.v)), pos = Float32Array.from(v, q => q * S.q);
  const o = { n: v.length / 3, pos, nor: new Int8Array(bytes(d.r)), ao: new Uint8Array(bytes(d.a)), z: new Uint8Array(bytes(d.z)), uv: new Int16Array(bytes(d.u)), j: new Uint8Array(bytes(d.j)), w: new Uint8Array(bytes(d.w)), idx: new Uint16Array(bytes(d.i)) }; G.set(k, o); return o;
}
const GIRTH = { slim: .94, regular: 1, broad: 1.09 };
// Both hands of a body, on the wrists: open, round a glass, and as fists.
const HANDS = new Map();
function hands(sex, lv) {
  const k = sex + lv; if (HANDS.has(k)) return HANDS.get(k); const h = handParts(sex, lv), J = joints(sex), n = h.pos.length / 3, P = new Float32Array(n * 6), Nn = new Float32Array(n * 6), [D, E] = [0, 1].map(() => Array.from({ length: 4 }, () => new Float32Array(n * 6))), ao = new Uint8Array(n * 2), j = new Uint8Array(n * 8), w = new Uint8Array(n * 8), idx = [];
  [1, -1].forEach((s, q) => {
    const F = armFrame(s), W = J[s > 0 ? 7 : 10], map = (a, i) => [0, 1, 2].map(e => F.u[e] * a[i] + F.v[e] * a[i + 1] + F.n[e] * a[i + 2]);
    for (let i = 0; i < n; i++) { const a = map(h.pos, i * 3), b = map(h.nor, i * 3), c = map(h.gp, i * 3), d = map(h.gn, i * 3), c2 = map(h.fp, i * 3), d2 = map(h.fn, i * 3), o = (q * n + i) * 3, t = by(smooth(-.03, .01, h.pos[i * 3 + 1])); for (let e = 0; e < 3; e++) { P[o + e] = a[e] + W[e]; Nn[o + e] = b[e]; D[q][o + e] = c[e] - a[e]; E[q][o + e] = d[e] - b[e]; D[q + 2][o + e] = c2[e] - a[e]; E[q + 2][o + e] = d2[e] - b[e]; } const v = q * n + i; ao[v] = h.ao[i] * 255; j[v * 4] = s > 0 ? 7 : 10; j[v * 4 + 1] = s > 0 ? 6 : 9; w[v * 4] = t; w[v * 4 + 1] = 255 - t; }
    const vec = i => new THREE.Vector3().fromArray(P, i * 3), c = new THREE.Vector3(); let turn = 0; for (let i = 0; i < 90; i += 3) { const a = vec(q * n + h.idx[i]), b = vec(q * n + h.idx[i + 1]).sub(a), d = vec(q * n + h.idx[i + 2]).sub(a); turn += Math.sign(c.crossVectors(b, d).dot(new THREE.Vector3().fromArray(Nn, (q * n + h.idx[i]) * 3))); }
    for (let i = 0; i < h.idx.length; i += 3) idx.push(q * n + h.idx[i], q * n + h.idx[i + (turn < 0 ? 2 : 1)], q * n + h.idx[i + (turn < 0 ? 1 : 2)]);
  });
  const o = { n: n * 2, P, N: Nn, D, E, ao, j, w, idx }; HANDS.set(k, o); return o;
}

// ---------- sewing ----------
// Points without a clear direction get the direction of the cloth around them, or the light would break there.
function mend(P, N, I) {
  let sick = null; for (let i = 0; i < N.length; i += 4) if (N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2] < 1600) (sick ||= new Map()).set(i / 4, [0, 0, 0]); if (!sick) return;
  for (let i = 0; i < I.length; i += 3) { let hit = false; for (let k = 0; k < 3; k++) if (sick.has(I[i + k])) hit = true; if (!hit) continue; const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n); if (l) for (let k = 0; k < 3; k++) { const s = sick.get(I[i + k]); if (s && !(s[0] * n[0] + s[1] * n[1] + s[2] * n[2] < 0)) for (let q = 0; q < 3; q++) s[q] += n[q] / l; } }
  for (const [i, n] of sick) { const l = Math.hypot(...n); if (l > 1e-6) for (let q = 0; q < 3; q++) N[i * 4 + q] = n[q] / l * 127; else N[i * 4 + 1] = 127; }
}
class Seam {
  constructor() { this.list = []; this.n = 0; this.ni = 0; }
  push(o) { this.list.push(o); this.n += o.n; this.ni += o.idx.length; }
  done() {
    const { n, ni } = this, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Int16Array(n * 2), tint = new Uint8Array(n * 4), surf = new Uint8Array(n * 4), layer = new Uint8Array(n * 4), si = new (this.list.some(o => o.j instanceof Uint16Array) ? Uint16Array : Uint8Array)(n * 4), sw = new Uint8Array(n * 4), idx = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, e = 0;
    for (const o of this.list) {
      pos.set(o.pos, v * 3); if (o.uv) uv.set(o.uv, v * 2); si.set(o.j, v * 4); sw.set(o.w, v * 4); const N3 = o.nor, k = N3 instanceof Int8Array ? 1 : 127;
      for (let i = 0; i < o.n; i++) { const a = (v + i) * 4, f = o.fab(i); for (let q = 0; q < 3; q++) { nor[a + q] = N3[i * 3 + q] * k; tint[a + q] = f.tint[q]; } tint[a + 3] = o.ao ? o.ao[i] : 255; for (let q = 0; q < 4; q++) { surf[a + q] = f.surf[q]; layer[a + q] = f.layer[q]; } }
      for (let i = 0; i < o.idx.length; i++) idx[e + i] = o.idx[i] + v; v += o.n; e += o.idx.length;
    }
    const g = new THREE.BufferGeometry(), add = (k, a, s, norm = true) => g.setAttribute(k, new THREE.BufferAttribute(a, s, norm)); add('position', pos, 3, false); add('normal', nor, 4); add('uv', uv, 2, false); add('tint', tint, 4); add('surf', surf, 4); add('layer', layer, 4); add('skinIndex', si, 4, false); add('skinWeight', sw, 4); g.setIndex(new THREE.BufferAttribute(idx, 1)); mend(pos, nor, idx); return g;
  }
}
const ARM = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0];
// One garment on this body: fuller or slimmer, tucked in under a jacket, without sleeves, or cut off at a height.
const SLEEK = { m: .17, f: .06 };
function fit(d, part, girth, cuts, sex) {
  let pos = d.pos, idx = d.idx, nor = d.nor; const arm = new Float32Array(d.n); for (let i = 0; i < d.n; i++) for (let q = 0; q < 4; q++) if (ARM[d.j[i * 4 + q]]) arm[i] += d.w[i * 4 + q] / 255;
  pos = pos.slice(); const thin = SLEEK[sex] * (2 - girth) ** 2; // arms of ordinary people, not of athletes
  for (let i = 0; i < d.n; i++) if (arm[i] > 0) { const a = i * 3, s = pos[a] > 0 ? 1 : -1, x = pos[a] * s - (sex === 'f' ? .15 : .17), y = pos[a + 1] - 1.412, z = pos[a + 2] + .012, t = (x - y) * Math.SQRT1_2, k = 1 - thin * arm[i] * smooth(-.02, .1, t) * smooth(.55, .36, t), c = t * Math.SQRT1_2; pos[a] = s * ((sex === 'f' ? .15 : .17) + c + (x - c) * k); pos[a + 1] = 1.412 - c + (y + c) * k; pos[a + 2] = -.012 + z * k; }
  // bare skin was measured under a sleeve: give the shoulders and upper arms their light back
  let ao = d.ao; if (ao && (part.g === 'arms' || part.g === 'chest')) { ao = ao.slice(); for (let i = 0; i < d.n; i++) { const x = Math.abs(d.pos[i * 3]) - (sex === 'f' ? .15 : .17), t = (x - d.pos[i * 3 + 1] + 1.412) * Math.SQRT1_2, k = Math.max(part.g === 'arms' ? smooth(.46, .3, t) : 0, arm[i], smooth(.05, .3, arm[i])); ao[i] = ao[i] + (Math.max(ao[i], 236) - ao[i]) * k; } }
  let j = d.j, w = d.w; if (part.g === 'arms') { j = j.slice(); w = w.slice(); const at = i => (Math.abs(d.pos[i * 3]) - (sex === 'f' ? .15 : .17) - d.pos[i * 3 + 1] + 1.412) * Math.SQRT1_2; let end = 0; for (let i = 0; i < d.n; i++) end = Math.max(end, at(i)); for (let i = 0; i < d.n; i++) { const k = smooth(end - .055, end - .008, at(i)); if (k <= 0) continue; const a = i * 4, hand = pos[i * 3] > 0 ? 7 : 10, all = [0, 1, 2, 3].map(q => [j[a + q], w[a + q] / 255 * (1 - k)]), h = all.find(q => q[0] === hand); if (h) h[1] += k; else { all.sort((p, q) => q[1] - p[1]); all[3] = [hand, k + all[3][1]]; } const sum = all.reduce((p, q) => p + q[1], 0); let rest = 255; all.forEach((q, n) => { const v = n === 3 ? rest : Math.min(rest, Math.round(q[1] / sum * 255)); rest -= v; j[a + n] = q[0]; w[a + n] = v; }); } }
  if (girth !== 1 || part.tuck) { for (let i = 0; i < d.n; i++) { const a = i * 3, y = pos[a + 1], k = 1 + (girth - 1) * smooth(1.53, 1.4, y) * smooth(.08, .5, y) * (1 - arm[i]), t = part.tuck ? part.tuck * smooth(1.5, 1.44, y) * (part.top ? smooth(part.top, part.top + .12, y) : 1) * (part.core ? Math.max(0, 1 - arm[i] * 1.6) : 1) / 127 : 0; pos[a] = (pos[a] - nor[a] * t) * k; pos[a + 1] -= nor[a + 1] * t; pos[a + 2] = (pos[a + 2] - nor[a + 2] * t) * k; } }
  if (part.bare || part.below || part.above) { const out = []; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]]; if (part.bare && arm[a] + arm[b] + arm[c] > 1.35) continue; const y = Math.min(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1]), Y = Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1]); if (part.below && y > part.below || part.above && Y < part.above) continue; out.push(a, b, c); } idx = out; }
  return { n: d.n, pos, nor, ao, uv: d.uv, j, w, idx, fab: i => cuts[d.z[i]] || cuts[0] };
}
// Pieces from ordinary geometry (heads and hair seen from far away): shade(i) gives the colour of a point.
function plain(geo, shade, surf) { const p = geo.attributes, n = p.position.count, f = { tint: null, surf, layer: [0, 0, 0, 0] }, u8 = (a, k) => { const o = new Uint8Array(n * 4); for (let i = 0; i < n * 4; i++) o[i] = a.array[i] * k + (k > 1 ? .5 : 0); return o; }, nor = new Float32Array(n * 3); for (let i = 0; i < n; i++) { nor[i * 3] = p.normal.getX(i); nor[i * 3 + 1] = p.normal.getY(i); nor[i * 3 + 2] = p.normal.getZ(i); } return { n, pos: p.position.array, nor, ao: null, uv: null, j: u8(p.skinIndex, 1), w: u8(p.skinWeight, p.skinWeight.normalized ? 1 : 255), idx: geo.index.array, fab: i => { f.tint = shade(i); return f; } }; }

// outfit: { sex, fig, skin, parts: [{ g: garment, z: { zone: fabric }, bare, tuck, below, above }], key }
// far: { head: geometry, tint(i), hair: geometry, hairCol }
const MADE = new Map(), OVER = new Set(['suit', 'tux', 'denim', 'biker']), UNDER = /^(trousers|skirt)/; let made = 0;
export const keyOf = (o, lv, far) => Math.min(1, lv) + o.key + (lv < 0 && far ? far.key : '');
export const ready = (o, lv, far) => MADE.has(keyOf(o, lv, far));
export function sew(o, lv, far = null) {
  const k = keyOf(o, lv, far); let m = MADE.get(k); if (m) { m.t = ++made; return m.g; }
  if (lv < -1) { sew(o, -1, far); const b = MADE.get(keyOf(o, -1, far)), g = thin(b.g, .075, ['layer'], 7); for (const i of b.held) rolls[i].users++; g.userData.cloth = k; MADE.set(k, { g, held: [...b.held], users: 0, t: ++made }); return g; }
  const held = [], rollOf = p => { const i = roll(p); if (i && !held.includes(i)) { held.push(i); rolls[i].users++; } return i; }, S = new Seam(), skin = cut(fabric({ c: o.skin, r: .52, kind: 'skin' }), rollOf), lod = lv < 0 ? 0 : lv === 0 ? 1 : 2, girth = GIRTH[o.fig] || 1;
  let robe = null; const over = o.parts.some(p => OVER.has(p.g)); for (let p of o.parts) { if (over && UNDER.test(p.g)) p = { ...p, tuck: .009, top: .8 }; if (lod === 0 && p.tuck > 0) p = { ...p, tuck: p.tuck * 2 + .012 }; const d = garment(o.sex, p.g, lod); if (!d) { console.warn('No garment ' + o.sex + ' ' + p.g); continue; } const cuts = { 8: skin }; for (const z in p.z) cuts[z] = cut(p.z[z], rollOf); cuts[0] ||= skin; const f = fit(d, lod === 0 && (p.g === 'tie' || p.g === 'bow') ? { ...p, tuck: -.009 } : p, girth, cuts, o.sex); if (lod > 0 && !o.still && isRobe(p.g)) { robe = net(o.sex, p.g, girth, garment); Object.assign(f, follow(robe, d, f.pos)); } S.push(f); }
  if (lv < 1 && !o.still) { const h = hands(o.sex, 0); S.push({ n: h.n, pos: h.P, nor: h.N, ao: h.ao, uv: null, j: h.j, w: h.w, idx: h.idx, fab: () => skin }); }
  if (lv < 0 && far) { S.push(plain(far.head, far.tint, [by(.55), 0, 0, 0])); if (far.hair) { const c = far.hair.attributes.color, q = new THREE.Color(far.hairCol); S.push(plain(far.hair, i => [root(q.r * c.getX(i)), root(q.g * c.getX(i)), root(q.b * c.getX(i))], [by(.6), 0, 0, by(.3)])); } }
  let g = S.done(); if (lv < 0) g = thin(g, .026, ['layer', 'surf'], 5); g.userData.cloth = k; g.userData.net = robe; MADE.set(k, m = { g, held, users: 0, t: ++made }); if (MADE.size > 460 && made % 8 === 0) sweep(140); return g;
}
export function handGeometry(sex, lv, skinCol) {
  const k = 'hands' + sex + lv + skinCol; let m = MADE.get(k); if (m) return m.g; const h = hands(sex, lv), S = new Seam(), skin = cut(fabric({ c: skinCol, r: .5, kind: 'skin' }), () => 0); S.push({ n: h.n, pos: h.P, nor: h.N, ao: h.ao, uv: null, j: h.j, w: h.w, idx: h.idx, fab: () => skin }); const g = S.done();
  g.morphAttributes.position = h.D.map(a => new THREE.BufferAttribute(a, 3)); g.morphAttributes.normal = h.E.map(a => new THREE.BufferAttribute(a, 3)); g.morphTargetsRelative = true; g.userData.cloth = k; MADE.set(k, { g, held: [], users: 0, t: ++made }); return g;
}
export function wearing(g, on) { const m = g && MADE.get(g.userData.cloth); if (m) m.users += on ? 1 : -1; }
// Let go of what nobody wears, oldest first. What was made or asked for lately always stays.
function sweep(keep) { const L = [...MADE].filter(([, m]) => m.users <= 0 && m.t < made - 120).sort((a, b) => a[1].t - b[1].t); for (const [k, m] of L.slice(0, Math.max(0, L.length - keep))) { MADE.delete(k); m.g.dispose(); for (const i of m.held) rolls[i].users--; } }

// ---------- work that can wait ----------
// Shapes for people who are coming closer are made one at a time between frames.
const LATER = new Map();
// d: how far away the person is who needs it; the nearest is served first. What nobody asks for any more is dropped.
let beat = 0; export const later = (key, f, d = 99) => { const q = LATER.get(key); if (!q) LATER.set(key, { f, d, beat }); else { q.d = d; q.beat = beat; } };
export const pending = () => LATER.size;
let running = null; // a job that is being done in steps
export function work(all) {
  const t0 = performance.now(); if (!all) beat++; let room = all ? 0 : running ? running.room : 1.5;
  do {
    if (!running) { let key = null, best = null; for (const [k, q] of LATER) { if (!all && beat - q.beat > 45) { LATER.delete(k); continue; } if (!best || q.d < best.d) { best = q; key = k; if (all) break; } } if (!best) return; LATER.delete(key); room = all ? 0 : best.d < 3 ? 5 : 1.5; const r = best.f(); if (r && r.next) { running = r; running.room = room; } else if (all) return; }
    while (running && (all || performance.now() - t0 < room)) if (running.next().done) running = null;
  } while (!all && performance.now() - t0 < room * .6);
}

// ---------- clothes on their own ----------
// The same garments without a person in them: arms down, on a hanger or a stand. turn: angle of the arms, flat: how flat they hang.
export function bake(o, lod, { turn = .72, flat = 1, width = 1 } = {}) {
  const g = sew({ ...o, still: true, key: 'still' + o.key }, lod), P = g.attributes.position, Nn = g.attributes.normal, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, J = joints(o.sex), q = new THREE.BufferGeometry(), pos = new Float32Array(P.count * 3), nor = new Int8Array(P.count * 4);
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = Nn.getX(i), ny = Nn.getY(i), nz = Nn.getZ(i), a = 0, s = 0; for (let e = 0; e < 4; e++) { const b = si[i * 4 + e]; if (b >= 5 && b <= 10) { a += sw[i * 4 + e] / 255; s = b < 8 ? 1 : -1; } }
    if (a > 0) { const c = J[s > 0 ? 5 : 8], t = -s * turn * a, C = Math.cos(t), S2 = Math.sin(t), dx = x - c[0], dy = y - c[1]; x = c[0] + dx * C - dy * S2; y = c[1] + dx * S2 + dy * C; const m = nx * C - ny * S2; ny = nx * S2 + ny * C; nx = m; }
    pos[i * 3] = x * width; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z * flat; const l = Math.hypot(nx, ny, nz / flat) || 1; nor[i * 4] = nx / l * 127; nor[i * 4 + 1] = ny / l * 127; nor[i * 4 + 2] = nz / flat / l * 127;
  }
  q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); for (const k of ['uv', 'tint', 'surf', 'layer']) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.userData.from = g; return q;
}
