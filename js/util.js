// Shared maths, geometry batching and instancing helpers.
import * as THREE from 'three';
import { JOINED, UBER, crude, fuse, plainer, specOf, thin, twin } from './uber.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const angleDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const dampAngle = (a, b, rate, dt) => a + angleDiff(a, b) * (1 - Math.exp(-rate * dt));

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function T(x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    new THREE.Vector3(sx, sy, sz));
}

// Box whose UVs are measured in metres, so textures keep one scale everywhere.
export function box(w, h, d, uv = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  const a = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    a.setXY(k, a.getX(k) * dims[f][0] * uv, a.getY(k) * dims[f][1] * uv);
  }
  return g;
}
export const cyl = (r1, r2, h, seg = 24, open = false) => new THREE.CylinderGeometry(r1, r2, h, seg, 1, open);
export const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);

// Outline helpers: outlines are lists of [x, z] seen from above.
function shapeOf(outline) {
  const s = new THREE.Shape();
  outline.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  s.closePath();
  return s;
}
export function slab(outline, height, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(shapeOf(outline), {
    depth: height - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8,
  });
  g.translate(0, 0, bevel);
  g.rotateX(-Math.PI / 2);
  return g;
}
// Flat top with UVs stretched over its bounding box (u = +x, v = towards -z).
export function flatTop(outline) {
  const g = new THREE.ShapeGeometry(shapeOf(outline));
  g.computeBoundingBox();
  const b = g.boundingBox, p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), (p.getY(i) - b.min.y) / (b.max.y - b.min.y));
  g.rotateX(-Math.PI / 2);
  return g;
}
export function rail(points, radius, closed, squash = 0.75) {
  const c = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal');
  const g = new THREE.TubeGeometry(c, points.length * 3, radius, 12, closed);
  g.scale(1, squash, 1);
  g.computeVertexNormals();
  return g;
}

const CHUNK = 24, SAME = new THREE.Matrix4();
function mergeList(list) {
  let nv = 0, ni = 0;
  for (const { g } of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = list.some(l => l.g.attributes.color) ? new Uint8Array(nv * 4).fill(255) : null;
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const v = new THREE.Vector3(), n3 = new THREE.Matrix3();
  let vo = 0, io = 0;
  for (const { g, m = SAME } of list) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    n3.getNormalMatrix(m);
    const flip = m.determinant() < 0;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, (vo + i) * 3);
      v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize().toArray(nor, (vo + i) * 3);
      if (U) { uv[(vo + i) * 2] = U.getX(i); uv[(vo + i) * 2 + 1] = U.getY(i); }
    }
    if (g.attributes.color) col.set(g.attributes.color.array, vo * 4);
    const count = g.index ? g.index.count : P.count;
    for (let i = 0; i < count; i += 3) {
      const a = g.index ? g.index.getX(i) : i, b = g.index ? g.index.getX(i + 1) : i + 1, c = g.index ? g.index.getX(i + 2) : i + 2;
      idx[io++] = vo + a; idx[io++] = vo + (flip ? c : b); idx[io++] = vo + (flip ? b : c);
    }
    vo += P.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

// A reusable model: geometry grouped by material.
export class Parts {
  constructor() { this.list = new Map(); }
  add(mat, g, m) {
    if (!this.list.has(mat)) this.list.set(mat, []);
    this.list.get(mat).push({ g, m });
    return this;
  }
  merged() {
    if (!this._m) { this._m = new Map(); for (const [mat, l] of this.list) this._m.set(mat, l.length === 1 && !l[0].m ? l[0].g : mergeList(l)); }
    return this._m;
  }
  // The same model as few draw calls as possible: [{ mat, g, cast }]
  packed() { return this._p ||= pack([...this.list].flatMap(([mat, l]) => l.map(({ g, m }) => ({ g, m, mat })))); }
  // One copy, as plain meshes.
  mesh(cast = true) { const o = new THREE.Group(); for (const { mat, g, cast: c } of this.packed()) { const m = new THREE.Mesh(g, mat); m.castShadow = cast && c; m.receiveShadow = true; o.add(m); } return o; }
  // Many copies. Every frame only those in view are drawn, the far ones from a light version (this.far).
  instance(scene, matrices, opts) { return new Field(scene, this, matrices, opts); }
}
function pack(items) {
  const solid = new Map(), out = []; for (const it of items) { const s = specOf(it.mat), k = s ? (s.both ? 'b' : 's') + (s.cast ? 1 : 0) : it.mat; if (!solid.has(k)) solid.set(k, []); solid.get(k).push(it); }
  for (const [k, l] of solid) out.push(typeof k === 'string' ? { mat: k[0] === 'b' ? UBER.both : UBER.solid, g: fuse(l), cast: k[1] === '1' } : { mat: k, g: l.length === 1 && !l[0].m ? l[0].g : mergeList(l), cast: k.userData.cast !== false }); return out;
}

export const FIELDS = [], STATICS = [];
// These only throw shadows: the picture itself skips them (see shadowsOnly).
const SHADE = new THREE.MeshBasicMaterial(), SHADE2 = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); SHADE.visible = SHADE2.visible = false;
export const shadowsOnly = on => { SHADE.visible = SHADE2.visible = on; };
// A mesh the renderer draws in many short pieces with one command.
export class Many extends THREE.Mesh {
  constructor(g, m, rows) { super(g, m); this.isBatchedMesh = true; this._matricesTexture = this._indirectTexture = this._colorsTexture = null; this._multiDrawInstances = null; this._multiDrawStarts = new Int32Array(rows); this._multiDrawCounts = new Int32Array(rows); this._multiDrawCount = 0; this.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); this.frustumCulled = false; this.receiveShadow = true; this.matrixAutoUpdate = false; }
}
// Join all walls, floors and trim of a floor. Pieces that throw shadows stay as well, for the shadows only.
function join(W) {
  const root = W.group, slabs = W.slabs = []; for (const [mat, to] of JOINED) {
    const l = STATICS.filter(s => s.root === root && s.piece && s.mesh?.material === mat); if (!l.length) continue; const A = l[0].mesh.geometry.attributes, g = new THREE.BufferGeometry(); let nv = 0, ni = 0; for (const s of l) { nv += s.mesh.geometry.attributes.position.count; ni += s.mesh.geometry.index.count; }
    for (const k in A) { const a = A[k], o = new a.array.constructor(nv * a.itemSize); let v = 0; for (const s of l) { const b = s.mesh.geometry.attributes[k].array; o.set(b, v); v += b.length; } g.setAttribute(k, new THREE.BufferAttribute(o, a.itemSize, a.normalized)); }
    const ix = new Uint32Array(ni); let v = 0, i = 0; for (const s of l) { const q = s.mesh.geometry, src = q.index.array; s.start = i * 4; s.count = src.length; for (let k = 0; k < src.length; k++) ix[i++] = src[k] + v; v += q.attributes.position.count; if (s.cast) { s.mesh.material = mat === UBER.both ? SHADE2 : SHADE; s.mesh.geometry = crude([q], .05); q.dispose(); } else { root.remove(s.mesh); s.mesh = null; } }
    g.setIndex(new THREE.BufferAttribute(ix, 1)); const mesh = new Many(g, to, l.length); mesh.renderOrder = 1; mesh.name = 'walls'; g.boundingSphere = mesh.boundingSphere; root.add(mesh); slabs.push({ mesh, list: l, seen: [] });
  }
}
// Which pieces are drawn: in rooms that can be seen, inside the picture, nearest first.
function pick(W, open, P, cam) {
  for (const { mesh, list, seen } of W.slabs) { seen.length = 0; for (const s of list) { if (!open[s.room]) continue; if (P) { let out = false; for (let p = 0; p < 24; p += 4) if (P[p] * s.x + P[p + 1] * s.y + P[p + 2] * s.z + P[p + 3] < -s.r) { out = true; break; } if (out) continue; } s.d = cam ? Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z) - s.r : 0; seen.push(s); }
    if (cam) seen.sort((a, b) => a.d - b.d); seen.forEach((s, i) => { mesh._multiDrawStarts[i] = s.start; mesh._multiDrawCounts[i] = s.count; }); mesh._multiDrawCount = seen.length; mesh.visible = seen.length > 0; }
}
class Field {
  constructor(scene, parts, matrices, { cut = 9, cast = true, edge = 0 } = {}) {
    const n = this.n = matrices.length; this.root = scene; this.cut = cut; this.base = new Float32Array(n * 16); matrices.forEach((m, i) => this.base.set(m.elements, i * 16)); this.at = new Float32Array(n * 4); this.dirty = true; this.shown = null; this.next = null;
    const s = this.sphere = new THREE.Sphere(), box = new THREE.Box3(); for (const { g } of parts.packed()) { g.computeBoundingBox(); box.union(g.boundingBox); } box.getBoundingSphere(s); for (let i = 0; i < n; i++) this.place(i);
    this.near = this.layer(parts.packed(), cast && !parts.far); this.far = parts.far ? this.layer(parts.far.packed(), false, null, 1) : null; this.dust = null; this.shade = null; this.mist = null; this.rim = 27;
    if (parts.far) {
      // very far away an even rougher copy will do
      const size = Math.min(0.17, Math.max(0.04, s.radius * 0.1)), count = l => l.reduce((n, { g }) => n + (g.index ? g.index.count : g.attributes.position.count), 0); this.edge = edge || 11 + size * 90;
      if (n > 2 || count(parts.far.packed()) > 6000) { const L = parts.far.packed(), D = parts.far.dust ||= L.map(q => q.g.index && q.g.attributes.layer ? { ...q, g: thin(q.g, size) } : q); if (count(D) < count(L) * 0.7) this.dust = this.layer(D, false, null, 2); }
      if (n > 20) { const D = this.dust ? parts.far.dust : parts.far.packed(), E = parts.far.mist ||= D.map(q => q.g.index && q.g.attributes.layer ? { ...q, g: thin(q.g, Math.max(.12, size * 1.8), ['layer'], 4) } : q); if (count(E) < count(D) * .7) this.mist = this.layer(E, false, null, 2); }
      if (cast && parts.packed().some(q => q.cast)) this.shade = this.layer([{ mat: SHADE, g: parts.far.shade ||= crude(parts.far.packed().filter(q => q.cast).map(q => q.g), .04), cast: true }], true, SHADE);
    }
    this.layers = [this.near, this.far, this.dust, this.shade, this.mist]; this.shown = this.layers.map(l => l && new Int32Array(n)); this.next = this.layers.map(l => l && new Int32Array(n)); FIELDS.push(this);
  }
  layer(list, cast, only, order = 0) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 16), 16); a.setUsage(THREE.DynamicDrawUsage); const L = { a, meshes: [], cast: 0, n: -1 };
    for (const { mat, g, cast: c } of list) { const im = new THREE.InstancedMesh(g, only || (order ? plainer(mat) : twin(mat)), 0); im.instanceMatrix = a; im.count = 0; im.visible = false; im.frustumCulled = false; im.matrixAutoUpdate = false; im.receiveShadow = !order; im.renderOrder = mat.transparent ? 0 : order - 2; if (only) im.castShadow = true; else if (cast && c) { im.castShadow = true; im.onBeforeShadow = () => { im.keep = im.count; im.count = L.cast; }; im.onAfterShadow = () => { im.count = im.keep; }; } this.root.add(im); L.meshes.push(im); } return L;
  }
  place(i) { const b = this.base, o = i * 16, c = this.sphere.center, k = Math.max(Math.hypot(b[o], b[o + 1], b[o + 2]), Math.hypot(b[o + 4], b[o + 5], b[o + 6])); this.at[i * 4] = b[o] * c.x + b[o + 4] * c.y + b[o + 8] * c.z + b[o + 12]; this.at[i * 4 + 1] = b[o + 1] * c.x + b[o + 5] * c.y + b[o + 9] * c.z + b[o + 13]; this.at[i * 4 + 2] = b[o + 2] * c.x + b[o + 6] * c.y + b[o + 10] * c.z + b[o + 14]; this.at[i * 4 + 3] = this.sphere.radius * k; }
  set(i, m) { this.base.set(m.elements, i * 16); this.place(i); this.dirty = true; }
  get(i, m) { return m.fromArray(this.base, i * 16); }
  update(P, cam, me, k, open) {
    const n = this.n, A = this.at, [N, F, D, S, X] = this.next, rim = this.rim * Math.max(1, k), cut = this.cut * k, edge = this.edge * Math.max(1, k); let a = 0, b = 0, c = 0, s = 0, x5 = 0, cast = 0;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
      const o = i * 4, x = A[o], y = A[o + 1], z = A[o + 2], r = A[o + 3], q = Math.hypot(x - me.x, z - me.z) < r + 7.5; if (q !== (pass === 0)) continue; if (this.rooms && !open[this.rooms[i]]) continue;
      if (q && S) S[s++] = i; if (!q || F) { let out = false; for (let p = 0; p < 24; p += 4) if (P[p] * x + P[p + 1] * y + P[p + 2] * z + P[p + 3] < -r) { out = true; break; } if (out) continue; }
      const d = Math.hypot(x - cam.x, y - cam.y, z - cam.z), e = d - Math.min(r, 1); if (r < d * 0.0035) continue; if (X && e > rim) X[x5++] = i; else if (D && e > edge) D[c++] = i; else if (F && e > cut) F[b++] = i; else { N[a++] = i; if (!pass) cast = a; }
    }
    this.near.cast = cast; const C = [a, b, c, s, x5]; for (let l = 0; l < 5; l++) { const L = this.layers[l]; if (!L) continue; const W = this.next[l], H = this.shown[l], m = C[l]; let same = !this.dirty && L.n === m; for (let i = 0; i < m && same; i++) same = H[i] === W[i]; if (same) continue; this.shown[l] = W; this.next[l] = H; L.n = m; this.fill(L, W, 0, m); } this.dirty = false;
  }
  fill(L, N, s, c) { const t = L.a.array, b = this.base; for (let i = 0; i < c; i++) { const o = N[s + i] * 16, d = i * 16; for (let k = 0; k < 16; k++) t[d + k] = b[o + k]; } if (c) { L.a.clearUpdateRanges(); L.a.addUpdateRange(0, c * 16); L.a.needsUpdate = true; } for (const m of L.meshes) { m.count = c; m.visible = c > 0; } }
}
// Decide what is drawn this frame. W: the floor you are on, me: where the shadows are, k: how far the detailed models reach.
const PM = new THREE.Matrix4(), FR = new THREE.Frustum(), PL = new Float32Array(24), ALL = new Uint8Array(256).fill(1);
// eye: the point from which rooms are seen, if that is not the camera itself (a mirror).
export function cull(cam, W, me, k = 1, eye = cam.position) {
  cam.updateMatrixWorld(); FR.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); FR.planes.forEach((p, i) => { PL[i * 4] = p.normal.x; PL[i * 4 + 1] = p.normal.y; PL[i * 4 + 2] = p.normal.z; PL[i * 4 + 3] = p.constant; });
  const open = W.sees ? W.sees(eye) : ALL; for (const f of FIELDS) if (f.root === W.group) { if (W.roomOf && !f.rooms) f.rooms = Uint8Array.from({ length: f.n }, (_, i) => W.roomOf(f.at[i * 4], f.at[i * 4 + 2])); f.update(PL, cam.position, me, k, open); }
  if (!W.slabs) join(W); pick(W, open, PL, cam.position);
  for (const s of STATICS) if (s.root === W.group && s.mesh) { s.mesh.visible = !!open[s.room]; if (s.cast) s.mesh.castShadow = Math.hypot(s.x - me.x, s.z - me.z) < s.r + 8; } return open;
}
// Everything at once, light versions where there are any: for the picture the marble and brass reflect.
// Everything in the rooms that can be seen from a point, in all directions.
export function reveal(W, at) { const open = at && W.sees ? W.sees(at) : ALL; for (const f of FIELDS) if (f.root === W.group) { const all = []; for (let i = 0; i < f.n; i++) if (open[W.roomOf ? W.roomOf(f.at[i * 4], f.at[i * 4 + 2]) : 0]) all.push(i); f.fill(f.near, all, 0, f.far ? 0 : all.length); if (f.far) f.fill(f.far, all, 0, all.length); if (f.dust) f.fill(f.dust, all, 0, 0); if (f.mist) f.fill(f.mist, all, 0, 0); f.dirty = true; } if (!W.slabs) join(W); pick(W, open); for (const s of STATICS) if (s.root === W.group && s.mesh) s.mesh.visible = !!open[s.room]; }
// Where a body of radius r may not be: p is moved out of walls, tables, chairs and plants. The furniture is looked up in squares of 2 m.
const maps = new WeakMap(), SQ = 2, near1 = (v, a, b) => Math.max(a, Math.min(b, v));
function squares(W) { let m = maps.get(W.boxes); if (m && m.n === W.boxes.length + W.circles.length) return m; m = { n: W.boxes.length + W.circles.length, at: new Map() }; maps.set(W.boxes, m); const put = (x0, x1, z0, z1, o) => { for (let i = Math.floor((x0 - 0.6) / SQ); i <= Math.floor((x1 + 0.6) / SQ); i++) for (let j = Math.floor((z0 - 0.6) / SQ); j <= Math.floor((z1 + 0.6) / SQ); j++) { const k = i * 1000 + j; m.at.has(k) ? m.at.get(k).push(o) : m.at.set(k, [o]); } }; for (const b of W.boxes) put(b.x0, b.x1, b.z0, b.z1, b); for (const c of W.circles) put(c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r, c); return m; }
export function keepOut(W, p, r, y = p.y) {
  const l = squares(W).at.get(Math.floor(p.x / SQ) * 1000 + Math.floor(p.z / SQ)); let hit = 0; if (l) for (const o of l) {
    if (o.r !== undefined) { if (o.h <= y + 0.2) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), q = o.r + r; if (d < q && d > 1e-4) { p.x += dx * (q - d) / d; p.z += dz * (q - d) / d; hit = 1; } continue; }
    if (o.h < y + 0.25 || o.y0 > y + 1.7) continue; const cx = near1(p.x, o.x0, o.x1), cz = near1(p.z, o.z0, o.z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d >= r) continue; hit = 1;
    if (d > 1e-4) { p.x += dx * (r - d) / d; p.z += dz * (r - d) / d; } else { const e = [p.x - o.x0, o.x1 - p.x, p.z - o.z0, o.z1 - p.z], i = e.indexOf(Math.min(...e)); if (i === 0) p.x = o.x0 - r; else if (i === 1) p.x = o.x1 + r; else if (i === 2) p.z = o.z0 - r; else p.z = o.z1 + r; }
  } return hit;
}
// Static world geometry, joined by floor chunk and room to keep draw calls low.
export class Batch {
  constructor() { this.list = []; }
  add(mat, g, m = new THREE.Matrix4()) { this.list.push({ mat, g, m }); return this; }
  parts(p, m) { for (const [mat, l] of p.list) for (const it of l) this.add(mat, it.g, it.m ? m.clone().multiply(it.m) : m); return this; }
  build(scene, roomOf = () => 0) {
    const map = new Map(), c = new THREE.Vector3(); for (const it of this.list) { if (!it.g.boundingBox) it.g.computeBoundingBox(); it.g.boundingBox.getCenter(c).applyMatrix4(it.m); const room = roomOf(c.x, c.z), key = room + '|' + Math.floor(c.x / CHUNK) + '|' + Math.floor(c.z / CHUNK); if (!map.has(key)) map.set(key, { room, items: [] }); map.get(key).items.push(it); }
    for (const { room, items } of map.values()) for (const { mat, g, cast } of pack(items)) { const mesh = new THREE.Mesh(g, mat); mesh.castShadow = cast; mesh.receiveShadow = mat.userData.receive !== false; mesh.matrixAutoUpdate = false; g.computeBoundingSphere(); const s = g.boundingSphere; STATICS.push({ root: scene, mesh, cast, room, piece: true, x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius }); scene.add(mesh); } this.list = [];
  }
}
