// One shared material for everything solid in the casino. Colour, shine, glow and the photographed
// surface are stored per vertex, so a whole chair, wall or slot machine is a single draw call.
import * as THREE from 'three';

// Textures are read a little sharper than one frame alone would allow: many frames are gathered into the picture (post.js).
THREE.ShaderChunk.map_fragment = THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, -.6 )');
export const JIG = { value: 0 }; // which of 64 patterns thin edges use in this frame; 0: a picture drawn only once
const HDR = 8, D_LAYERS = 20, N_LAYERS = 26;
const flat = (w, f) => { const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d', { willReadFrequently: true }); f(g, w); return c; };

// A stack of equally sized pictures in one texture. Pictures can be added at any time.
export class Stack {
  constructor(size, layers, srgb) {
    const t = this.tex = new THREE.DataArrayTexture(null, size, size, layers); this.size = size; this.layers = layers; this.list = []; this.at = new Map(); this.dirty = new Set();
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.source.dataReady = false; t.needsUpdate = true;
  }
  add(key, make) { // make() gives a picture or raw pixels, bottom row first
    if (this.at.has(key)) return this.at.get(key); const i = this.list.length; if (i >= this.layers) { console.warn('No room for another surface'); return 0; }
    this.list.push(make); this.at.set(key, i); this.dirty.add(i); return i;
  }
  flush(r) {
    if (!this.dirty.size) return; r.initTexture(this.tex); const gl = r.getContext(), T = gl.TEXTURE_2D_ARRAY, n = this.size, id = r.properties.get(this.tex).__webglTexture; if (!id) return; r.state.bindTexture(T, id);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    for (const i of this.dirty) { const p = this.list[i](); if (p.length) { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage3D(T, 0, 0, 0, i, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); } else { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage3D(T, 0, 0, 0, i, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, p.width === n && p.height === n ? p : flat(n, g => { g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, n, n); })); } }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(T); this.dirty.clear();
  }
  again() { this.list.forEach((_, i) => this.dirty.add(i)); this.tex.needsUpdate = true; this.tex.source.dataReady = false; }
}
export const COLOURS = new Stack(1024, D_LAYERS, true), GRAINS = new Stack(512, N_LAYERS, false), STACKS = [COLOURS, GRAINS]; // other files may add theirs
COLOURS.add('white', () => flat(1024, (g, n) => { g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); }));
GRAINS.add('flat', () => new Uint8Array(512 * 512 * 4).fill(128));

// A grain: the bumps, the shine and the light and dark of a real surface, packed into one picture.
export function addGrain(name, bump, look) {
  return GRAINS.add(name, (() => { let out = null; return () => {
    if (out) return out; const n = 512, get = im => flat(n, g => g.drawImage(im, 0, 0, n, n)).getContext('2d').getImageData(0, 0, n, n).data, a = get(bump), b = look && get(look), o = out = new Uint8Array(n * n * 4); let mr = 0, ml = 0;
    if (b) { for (let i = 0; i < b.length; i += 4) { mr += b[i]; ml += b[i + 1]; } mr /= n * n; ml /= n * n; } const cl = v => v < 0 ? 0 : v > 255 ? 255 : v;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = (y * n + x) * 4, d = ((n - 1 - y) * n + x) * 4; o[d] = a[s]; o[d + 1] = a[s + 1]; o[d + 2] = b ? cl(b[s] * 128 / mr) : 128; o[d + 3] = b ? cl(b[s + 1] * 128 / ml) : 128; }
    return o; }; })());
}
export function flushUber(r) { for (const s of STACKS) s.flush(r); }
export function restoreUber() { for (const s of STACKS) s.again(); }

// Light baked for the floor you are on: the pools under the lamps, seen from above.
const dim = (() => { const t = new THREE.DataTexture(new Uint8Array([40, 34, 30, 255]), 1, 1); t.needsUpdate = true; return t; })();
export const LIGHT = { pool: { value: dim }, box: { value: new THREE.Vector4(80, 60, 1, 9) } };
export function setLight(tex, w, d, k = 1, h = 9) { LIGHT.pool.value = tex || dim; LIGHT.box.value.set(w, d, k, h); }
const POOL = `
uniform sampler2D poolMap; uniform vec4 poolBox; varying vec3 vWorld;
vec3 poolLight(vec3 n) { vec2 p = vWorld.xz + n.xz * .45; vec3 l = texture2D(poolMap, vec2(p.x / poolBox.x + .5, .5 - p.y / poolBox.y)).rgb; float h = clamp(vWorld.y / poolBox.w, 0., 1.); return l * poolBox.z * (.62 + .38 * n.y) * (1. - .55 * h); }`;
// Let any standard material pick up the same light.
export function lit(s, vary = true) {
  s.uniforms.poolMap = LIGHT.pool; s.uniforms.poolBox = LIGHT.box;
  s.vertexShader = 'varying vec3 vWorld;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvWorld = (modelMatrix * wq).xyz; }');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + POOL).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance += poolLight(inverseTransformDirection(normal, viewMatrix));');
}

const VERT = `
attribute vec4 tint; attribute vec4 surf; attribute vec4 glow; attribute vec4 layer;
varying vec2 vU; varying float vAo; flat varying vec4 vTint; flat varying vec4 vSurf; flat varying vec4 vGlow; flat varying vec4 vLay;
`, FRAG = `
precision mediump sampler2DArray; uniform sampler2DArray uD; uniform sampler2DArray uN;
varying vec2 vU; varying float vAo; flat varying vec4 vTint; flat varying vec4 vSurf; flat varying vec4 vGlow; flat varying vec4 vLay;
vec4 uGrain;
`;
function make(side, plain) {
  const m = new THREE.MeshStandardMaterial({ side }); m.userData.uber = true; if (side === THREE.DoubleSide) m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = s => {
    s.uniforms.uD = { value: COLOURS.tex }; s.uniforms.uN = { value: GRAINS.tex }; lit(s);
    s.vertexShader = VERT + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvU = uv; vAo = tint.a; vTint = tint; vSurf = surf; vGlow = glow; vLay = floor(layer * 255. + .5);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG)
      .replace('#include <map_fragment>', `vec4 uTex = texture(uD, vec3(vU, vLay.x), -.6); uGrain = ${plain ? 'vec4(.5)' : 'texture(uN, vec3(vU * vLay.z * .1, vLay.y), -.3)'}; diffuseColor.rgb = vTint.rgb * vTint.rgb * uTex.rgb * mix(1., uGrain.a * 2., vLay.w * .01);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurf.x * mix(1., uGrain.b * 2., .8), .03, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <normal_fragment_maps>', plain ? '' : `if (vLay.y > .5) { vec3 q0 = dFdx(vViewPosition), q1 = dFdy(vViewPosition); vec2 s0 = dFdx(vU), s1 = dFdy(vU); vec3 a = cross(q1, normal), b = cross(normal, q0); vec3 tt = a * s0.x + b * s1.x, bb = a * s0.y + b * s1.y; float dt = max(dot(tt, tt), dot(bb, bb)), sc = dt == 0. ? 0. : faceDirection * inversesqrt(dt); vec2 g = uGrain.xy * 2. - 1.; float z = sqrt(max(.05, 1. - dot(g, g))); g *= vSurf.z * 2.; normal = normalize(-(tt * sc) * g.x - (bb * sc) * g.y + normal * z); }`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = vGlow.rgb * vGlow.rgb * ${HDR}. * mix(vec3(1.), uTex.rgb, vGlow.a) * mix(1., uGrain.a * 2., vLay.w * .01);`)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance *= vSurf.w * 2.; iblIrradiance *= mix(1., vSurf.w * 2., .5);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vAo; reflectedLight.directDiffuse *= mix(1., vAo, .6); reflectedLight.indirectSpecular *= mix(1., vAo, .85);');
  };
  m.customProgramCacheKey = () => plain ? 'uberplain' : 'uber'; return m;
}
export const UBER = { solid: make(THREE.FrontSide), both: make(THREE.DoubleSide) };
// Repeated objects use a twin of the material: one material for both kinds would be looked up again at every change between them.
const TWIN = new Map([[UBER.solid, make(THREE.FrontSide)], [UBER.both, make(THREE.DoubleSide)]]); export const twin = m => TWIN.get(m) || m;
const PLAIN = new Map([[UBER.solid, make(THREE.FrontSide, true)], [UBER.both, make(THREE.DoubleSide, true)]]); export const plainer = m => PLAIN.get(m) || m;
// The fixed parts of a floor are one long list of pieces that a single command draws.
const joined = side => { const m = make(side), f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', '').replace('#include <batching_vertex>', 'mat4 batchingMatrix = mat4(1.);'); }; m.customProgramCacheKey = () => 'uberjoined'; return m; };
export const JOINED = new Map([[UBER.solid, joined(THREE.FrontSide)], [UBER.both, joined(THREE.DoubleSide)]]);

// What a material becomes, or null when it has to stay a material of its own (glass, printed felts, signs).
const SPECS = new WeakMap(), root = v => Math.round(Math.sqrt(Math.min(1, Math.max(0, v))) * 255), by = v => Math.round(Math.min(1, Math.max(0, v)) * 255);
export function specOf(m) { let s = SPECS.get(m); if (s === undefined) SPECS.set(m, s = read(m)); return s; }
function read(m) {
  if (m.userData.uber || m.transparent || m.alphaTest || m.userData.own || m.isShaderMaterial || m.lightMap || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshBasicMaterial) || m.isMeshPhysicalMaterial) return null;
  const map = m.map, nm = m.normalMap, rep = t => t.wrapS === THREE.RepeatWrapping; if ((map && !rep(map)) || (nm && nm.userData.grain === undefined) || (m.emissiveMap && m.emissiveMap.source !== map?.source)) return null;
  const c = m.color, basic = m.isMeshBasicMaterial, e = basic ? c : m.emissive || { r: 0, g: 0, b: 0 }, ei = basic ? 1 : m.emissiveIntensity ?? 1, enc = v => Math.round(Math.sqrt(Math.min(1, v * ei / HDR)) * 255), at = map || nm;
  if (basic && map) return null; const over = Math.max(1, c.r, c.g, c.b), grain = nm ? nm.userData.grain : m.userData.grain ? GRAINS.at.get(m.userData.grain) || 0 : 0, kn = nm && map ? nm.repeat.x / map.repeat.x : m.userData.grainScale || 1;
  return { both: m.side !== THREE.FrontSide, cast: m.userData.cast !== false, u: at?.repeat.x ?? 1, v: at?.repeat.y ?? 1,
    tint: basic ? [0, 0, 0] : [root(c.r / over), root(c.g / over), root(c.b / over)], surf: basic ? [255, 0, 0, 0] : [by(m.roughness ?? 1), by(m.metalness ?? 0), by((m.normalScale && nm ? m.normalScale.x : m.userData.bump || 0) / 2), by((m.envMapIntensity ?? (m.isMeshLambertMaterial ? 0.35 : 1)) / 2)],
    glow: [enc(e.r), enc(e.g), enc(e.b), m.emissiveMap ? 255 : 0], layer: [map ? COLOURS.add(map.source, () => map.image) : 0, grain, Math.min(255, Math.round(kn * 10)), m.userData.weave ?? (grain && !map ? 60 : 0)] };
}

const v = new THREE.Vector3(), n3 = new THREE.Matrix3(), ONE = new THREE.Matrix4();
// Join pieces { g, m: matrix, mat } into one geometry carrying its materials with it.
// A rough copy for long distances: corners in the same small box, facing the same way and of the same stuff, become one.
export function thin(g, cell, keep = ['layer', 'surf'], shades = 0) {
  const A = g.attributes, P = A.position.array, N = A.normal, n = A.position.count, src = g.index.array, own = new Int32Array(n), boxes = new Map(), K = keep.map(k => A[k]).filter(Boolean), tint = shades ? A.tint : null;
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N.getX(i), b = N.getY(i), c = N.getZ(i), u = Math.abs(a), v = Math.abs(b), w = Math.abs(c); let k = Math.round(x / cell) + ',' + Math.round(y / cell) + ',' + Math.round(z / cell) + (u > v && u > w ? a > 0 ? 'a' : 'b' : v > w ? b > 0 ? 'c' : 'd' : c > 0 ? 'e' : 'f');
    for (const q of K) { const s = q.itemSize, o = i * s; for (let j = 0; j < s; j++) k += q.array[o + j] + '.'; } if (tint) for (let j = 0; j < 3; j++) k += tint.array[i * 4 + j] >> shades;
    let m = boxes.get(k); if (!m) boxes.set(k, m = { x: 0, y: 0, z: 0, n: 0, i: -1, d: 1e9 }); m.x += x; m.y += y; m.z += z; m.n++; own[i] = 0; m.l = (m.l || []); m.l.push(i);
  }
  for (const m of boxes.values()) { const x = m.x / m.n, y = m.y / m.n, z = m.z / m.n; for (const i of m.l) { const d = (P[i * 3] - x) ** 2 + (P[i * 3 + 1] - y) ** 2 + (P[i * 3 + 2] - z) ** 2; if (d < m.d) { m.d = d; m.i = i; } } for (const i of m.l) own[i] = m.i; }
  const seen = new Set(), at = new Int32Array(n).fill(-1), from = [], out = []; for (let i = 0; i < src.length; i += 3) { const a = own[src[i]], b = own[src[i + 1]], c = own[src[i + 2]]; if (a === b || b === c || a === c) continue; const lo = Math.min(a, b, c), k = (a === lo ? [a, b, c] : b === lo ? [b, c, a] : [c, a, b]).join(); if (seen.has(k)) continue; seen.add(k); for (const v of [a, b, c]) { if (at[v] < 0) { at[v] = from.length; from.push(v); } out.push(at[v]); } }
  const o = new THREE.BufferGeometry(); for (const k in A) { const q = A[k], s = q.itemSize, r = new q.array.constructor(from.length * s); from.forEach((v, i) => { for (let j = 0; j < s; j++) r[i * s + j] = q.array[v * s + j]; }); o.setAttribute(k, new THREE.BufferAttribute(r, s, q.normalized)); } o.setIndex(new THREE.BufferAttribute(from.length > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1)); return o;
}
export function crude(list, cell) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  let size = 1024; while (size < nv * 2) size *= 2; const slot = new Int32Array(size).fill(-1), keys = new Float64Array(size), sum = new Float32Array(nv * 3), many = new Uint32Array(nv), own = new Int32Array(nv), idx = new Uint32Array(ni); let made = 0, vo = 0, io = 0;
  for (const g of list) {
    const P = g.attributes.position, n = P.count; for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.round(x / cell) + 8192, b = Math.round(y / cell) + 1024, c = Math.round(z / cell) + 8192, key = (a * 16384 + c) * 2048 + b; let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & (size - 1);
      while (slot[h] >= 0 && keys[h] !== key) h = (h + 1) & (size - 1); let s = slot[h]; if (s < 0) { s = slot[h] = made++; keys[h] = key; } own[vo + i] = s; sum[s * 3] += x; sum[s * 3 + 1] += y; sum[s * 3 + 2] += z; many[s]++;
    }
    const ix = g.index?.array, m = ix ? ix.length : n; for (let i = 0; i < m; i += 3) { const a = own[vo + (ix ? ix[i] : i)], b = own[vo + (ix ? ix[i + 1] : i + 1)], c = own[vo + (ix ? ix[i + 2] : i + 2)]; if (a !== b && b !== c && a !== c) { idx[io] = a; idx[io + 1] = b; idx[io + 2] = c; io += 3; } } vo += n;
  }
  // the same triangle twice is drawn once
  const seen = new Set(); let k = 0; for (let i = 0; i < io; i += 3) { let a = idx[i], b = idx[i + 1], c = idx[i + 2]; if (b < a && b < c) [a, b, c] = [b, c, a]; else if (c < a && c < b) [a, b, c] = [c, a, b]; const key = (a * made + b) * made + c; if (seen.has(key)) continue; seen.add(key); idx[k] = a; idx[k + 1] = b; idx[k + 2] = c; k += 3; }
  const pos = new Float32Array(made * 3); for (let i = 0; i < made; i++) for (let j = 0; j < 3; j++) pos[i * 3 + j] = sum[i * 3 + j] / many[i]; const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o.setIndex(new THREE.BufferAttribute(made > 65535 ? idx.slice(0, k) : Uint16Array.from(idx.subarray(0, k)), 1)); o.computeBoundingSphere(); return o;
}
export function fuse(list) {
  let nv = 0, ni = 0; for (const { g } of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), tint = new Uint8Array(nv * 4), surf = new Uint8Array(nv * 4), glow = new Uint8Array(nv * 4), layer = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let vo = 0, io = 0;
  for (const { g, m = ONE, mat } of list) {
    const s = specOf(mat), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, e = m.elements, turned = m.determinant() < 0; n3.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      const a = vo + i, a3 = a * 3, a4 = a * 4, x = P.getX(i), y = P.getY(i), z = P.getZ(i); pos[a3] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[a3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[a3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); nor[a4] = v.x * 127; nor[a4 + 1] = v.y * 127; nor[a4 + 2] = v.z * 127; if (U) { uv[a * 2] = U.getX(i) * s.u; uv[a * 2 + 1] = U.getY(i) * s.v; }
      tint[a4] = s.tint[0]; tint[a4 + 1] = s.tint[1]; tint[a4 + 2] = s.tint[2]; tint[a4 + 3] = C ? C.array[i * C.itemSize] : 255; for (let k = 0; k < 4; k++) { surf[a4 + k] = s.surf[k]; glow[a4 + k] = s.glow[k]; layer[a4 + k] = s.layer[k]; }
    }
    const count = g.index ? g.index.count : P.count, ix = g.index?.array; for (let i = 0; i < count; i += 3) { const a = ix ? ix[i] : i, b = ix ? ix[i + 1] : i + 1, c = ix ? ix[i + 2] : i + 2; idx[io++] = vo + a; idx[io++] = vo + (turned ? c : b); idx[io++] = vo + (turned ? b : c); } vo += P.count;
  }
  const o = new THREE.BufferGeometry(), A = (n, a, k, norm = true) => o.setAttribute(n, new THREE.BufferAttribute(a, k, norm)); A('position', pos, 3, false); A('normal', nor, 4); A('uv', uv, 2, false); A('tint', tint, 4); A('surf', surf, 4); A('glow', glow, 4); A('layer', layer, 4); o.setIndex(new THREE.BufferAttribute(idx, 1)); return o;
}
