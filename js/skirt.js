// Skirts that hang, swing and fold like cloth. A net of points lies around the legs: it hangs from the hips, rests on the legs
// and the seat, and carries the finely modelled garment. Every corner of the garment follows the four nearest points of the net.
import * as THREE from 'three';
import { TAU, clamp, smooth } from './util.js';
import { joints } from './body.js';

// points around the body, rows from the hip to the hem
const NETS = { gown: [30, 13], dress_flare: [28, 8], skirt_flare: [28, 8], dress_pencil: [24, 8], skirt_pencil: [24, 8] };
const TOP = .955, BONE = [0, 1, 11, 12, 13, 14, 15, 16], UP = [-1, 0, 0, 2, 3, 0, 5, 6], FIRST = 17;
export const isRobe = name => name in NETS;
const wide = (girth, y) => 1 + (girth - 1) * smooth(1.53, 1.4, y) * smooth(.08, .5, y);

// ---------- the net of one garment ----------
const MADE = new Map();
// get(sex, name, level) gives the points of a garment
export function net(sex, name, girth, get) {
  const key = sex + name + girth; if (MADE.has(key)) return MADE.get(key);
  const [C, R] = NETS[name], n = C * R, d = get(sex, name, 2), pencil = name.endsWith('pencil'), P = []; let hem = 9;
  for (let i = 0; i < d.n; i++) { const y = d.pos[i * 3 + 1]; if (y > TOP + .07) continue; const k = wide(girth, y), x = d.pos[i * 3] * k, z = d.pos[i * 3 + 2] * k, w = new Float32Array(8); for (let q = 0; q < 4; q++) { const b = BONE.indexOf(d.j[i * 4 + q]); if (b >= 0) w[b] += d.w[i * 4 + q] / 255; } P.push({ a: (Math.atan2(x, z) + TAU) % TAU, y, r: Math.hypot(x, z), w }); hem = Math.min(hem, y); }
  const row = (TOP - hem) / (R - 1), rho = new Float32Array(n), W = new Float32Array(n * 8), x0 = new Float32Array(n * 3), sa = pencil ? .16 : .25, sy = row * .5;
  for (let r = 0; r < R; r++) {
    const y = TOP - row * r, near = P.filter(p => Math.abs(p.y - y) < sy * 2.2);
    for (let c = 0; c < C; c++) { const a = c / C * TAU, i = r * C + c; let s = 0, q = 0; for (const p of near) { let e = Math.abs(p.a - a); if (e > Math.PI) e = TAU - e; if (e > sa * 2.4) continue; const g = Math.exp(-((e / sa) ** 2) - ((p.y - y) / sy) ** 2); s += g; q += g * p.r; for (let b = 0; b < 8; b++) W[i * 8 + b] += g * p.w[b]; } rho[i] = q / s; let t = 0; for (let b = 0; b < 8; b++) t += W[i * 8 + b]; for (let b = 0; b < 8; b++) W[i * 8 + b] /= t; x0[i * 3] = Math.sin(a) * rho[i]; x0[i * 3 + 1] = y; x0[i * 3 + 2] = Math.cos(a) * rho[i]; }
  }
  // how far the folds of the garment reach inwards from the net
  const deep = new Float32Array(n), at = (a, y) => { const u = a / TAU * C, v = clamp((TOP - y) / row, 0, R - 1.0001), j = Math.floor(u), r = Math.floor(v); return [r, j % C, u - j, v - r]; };
  for (const p of P) { if (p.y > TOP) continue; const [r, c, u, v] = at(p.a, p.y), c2 = (c + 1) % C, ids = [r * C + c, r * C + c2, (r + 1) * C + c, (r + 1) * C + c2], q = (rho[ids[0]] * (1 - u) + rho[ids[1]] * u) * (1 - v) + (rho[ids[2]] * (1 - u) + rho[ids[3]] * u) * v - p.r; for (const i of ids) deep[i] = Math.max(deep[i], q); }
  // directions along and down the cloth at every point, as an inverse matrix
  const inv = new Float32Array(n * 9), n0 = new Float32Array(n * 3), len = new Float32Array(n), full = new Float32Array(n), m = new THREE.Matrix3(), U = new THREE.Vector3(), V = new THREE.Vector3(), N = new THREE.Vector3(), v = i => new THREE.Vector3().fromArray(x0, i * 3);
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const i = r * C + c; U.copy(v(r * C + (c + 1) % C)).sub(v(r * C + (c + C - 1) % C)); V.copy(v(Math.min(R - 1, r + 1) * C + c)).sub(v(Math.max(0, r - 1) * C + c)); N.crossVectors(V, U).normalize(); n0.set([N.x, N.y, N.z], i * 3); m.set(U.x, V.x, N.x, U.y, V.y, N.y, U.z, V.z, N.z).invert(); const e = m.elements; for (let q = 0; q < 9; q++) inv[i * 9 + q] = e[q]; len[i] = U.length(); full[i] = 1 + Math.min(.45, (Math.PI * deep[i] / (TAU * rho[i] / 12)) ** 2) * (pencil ? .3 : 1) + .03; }
  // threads: a, b, length, how firmly it resists being pulled and being pushed together
  const L = [], tie = (a, b, pull, push, slack = 1) => L.push([a, b, v(a).distanceTo(v(b)), pull, push, slack]);
  for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) {
    const i = r * C + c, e = r * C + (c + 1) % C, u = i - C, ue = e - C; tie(u, i, 1, .35); tie(i, e, .85, .1, (full[i] + full[e]) / 2); tie(u, e, .25, .05, 1.06); tie(ue, i, .25, .05, 1.06); if (r > 1) tie(i - 2 * C, i, 0, .14); tie(i, r * C + (c + 2) % C, 0, .1);
  }
  const T = { key, C, R, n, x0, n0, W, inv, len, full, deep, row, at, top: TOP, hem, a: Uint16Array.from(L, q => q[0]), b: Uint16Array.from(L, q => q[1]), l: Float32Array.from(L, q => q[2]), pull: Float32Array.from(L, q => q[3]), push: Float32Array.from(L, q => q[4]), slack: Float32Array.from(L, q => q[5]), J: joints(sex) };
  T.legs = legs(sex, name, girth, get); const free = T.free = new Float32Array(n).fill(9), near = T.near = new Float32Array(n * (T.legs.length + 1)).fill(9), A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Vector3(), S = new THREE.Line3(); T.legs.forEach((g, k) => { S.set(A.fromArray(g.p), B.fromArray(g.q)); for (let i = 0; i < n; i++) { const e = v(i); S.closestPointToPoint(e, true, Q); near[i * (T.legs.length + 1) + k] = Math.max(.02, e.distanceTo(Q) - .001); const h = S.closestPointToPointParameter(e, true); free[i] = Math.min(free[i], e.distanceTo(Q) - g.p[3] - (g.q[3] - g.p[3]) * h); } });
  { const S1 = [], l2 = T.legs.length / 2, tubes = [1, 2, l2 + 1, l2 + 2], lim = []; for (let r = 1; r < R; r++) { const y = TOP - row * r; if (y > .72 || y < .4) continue; for (let c = 0; c < C; c++) { const c2 = (c + 1) % C, i = r * C + c, e = r * C + c2; S1.push([i, e], [i - C, i], [i - C, e - C, i, e]); } }
    for (const q of S1) { const e = q.reduce((a, i) => a.add(v(i)), new THREE.Vector3()).divideScalar(q.length); for (const k of tubes) { S.set(A.fromArray(T.legs[k].p), B.fromArray(T.legs[k].q)); S.closestPointToPoint(e, true, Q); lim.push(Math.max(.02, e.distanceTo(Q) - .001)); } }
    T.mid = { ids: S1, lim: Float32Array.from(lim), tubes }; }
  if (name === 'gown') { const l = T.legs.length, B = new Float32Array(l * 11); T.legs.forEach((g, k) => { B.set(g.p, k * 11); B.set(g.q, k * 11 + 4); }); T.low = T.legs.map((g, k) => k % (l / 2) > 2); T.dir = new Float32Array(n * 2); T.rest = new Float32Array(n * l); for (let i = C * FROM; i < n; i++) { const h = Math.hypot(n0[i * 3], n0[i * 3 + 2]), dx = T.dir[i * 2] = n0[i * 3] / h, dz = T.dir[i * 2 + 1] = n0[i * 3 + 2] / h; for (let k = 0; k < l; k++) if (T.low[k]) T.rest[i * l + k] = Math.min(.012, out(x0[i * 3], x0[i * 3 + 1], x0[i * 3 + 2], dx, dz, B, k * 11)); } }
  MADE.set(key, T); return T;
}
const FROM = 7, ROOM = .028;
function out(X, Y, Z, dx, dz, B, e) {
  let far = 0; for (let k = 0; k < 5; k++) { const s = k / 4, r = B[e + 3] + (B[e + 7] - B[e + 3]) * s + ROOM, y = (Y - B[e + 1] - (B[e + 5] - B[e + 1]) * s) * .5; if (y > r || y < -r) continue; // taller than wide, so the cloth clears the shoe between two rows as well
    const x = X - B[e] - (B[e + 4] - B[e]) * s, z = Z - B[e + 2] - (B[e + 6] - B[e + 2]) * s, a = x * dx + z * dz, w = x * x + y * y + z * z - a * a; if (w < r * r) far = Math.max(far, Math.sqrt(r * r - w) - a - .004); }
  return far;
}
// The legs as tapered tubes, measured from the body: [bone at one end, x, y, z, radius, the same for the other end]
function legs(sex, name, girth, get) {
  const skin = get(sex, 'legs', 2), slim = get(sex, 'trousers_slim', 2), ring = y => { const d = y > .54 ? slim : skin, ease = y > .54 ? .007 : 0; let x0 = 9, x1 = -9, z0 = 9, z1 = -9; const k = wide(girth, y), l = []; for (let i = 0; i < d.n; i++) { const x = d.pos[i * 3] * k, z = d.pos[i * 3 + 2] * k; if (x <= .004 || Math.abs(d.pos[i * 3 + 1] - y) > .014) continue; l.push([x, z]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const x = (x0 + x1) / 2, z = (z0 + z1) / 2; return [x, y, z, y > .54 ? (x1 - x0 + z1 - z0) / 4 - ease : Math.max(...l.map(q => Math.hypot(q[0] - x, q[1] - z)))]; };
  const o = [], a = ring(.84), b = ring(.68), c = ring(.505), e = ring(.36), f = ring(.13); for (const s of [1, -1]) { const t = s > 0 ? 2 : 5, side = q => [q[0] * s, q[1], q[2], q[3]]; for (const [p, q, w] of [[a, b, t], [b, c, t], [c, e, t + 1], [e, f, t + 1]]) o.push({ bone: w, p: side(p), q: side(q) }); if (name === 'gown') o.push({ bone: t + 2, p: [s * .1, .055, -.05, .044], q: [s * .108, .04, .155, .043] }); }
  return o;
}
// Let the corners of a garment follow the net instead of the bones.
export function follow(T, d, pos) {
  const j = Uint16Array.from(d.j), w = d.w.slice(), { C } = T, ease = t => t * t * (3 - 2 * t);
  for (let i = 0; i < d.n; i++) {
    const y = pos[i * 3 + 1]; if (y >= T.top) continue; const [r, c, u0, v0] = T.at((Math.atan2(pos[i * 3], pos[i * 3 + 2]) + TAU) % TAU, y), u = ease(u0), v = ease(v0), c2 = (c + 1) % C, k = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v], q = [r * C + c, r * C + c2, (r + 1) * C + c, (r + 1) * C + c2]; let rest = 255, big = 0;
    for (let e = 0; e < 4; e++) { if (k[e] > k[big]) big = e; const x = Math.round(k[e] * 255); j[i * 4 + e] = FIRST + q[e]; w[i * 4 + e] = Math.min(255, x); rest -= x; } w[i * 4 + big] += rest;
  }
  const idx = []; for (let i = 0; i < d.idx.length; i += 3) { const a = d.idx[i]; if (d.z[a] !== 7 || pos[a * 3 + 1] > T.top) idx.push(a, d.idx[i + 1], d.idx[i + 2]); }
  return { j, w, idx };
}

// ---------- one skirt being worn ----------
const m4 = new THREE.Matrix4(), chain = BONE.map(() => new THREE.Matrix4());
export class Robe {
  constructor(T) { this.T = T; const n = T.n; this.x = new Float32Array(n * 3); this.p = new Float32Array(n * 3); this.t = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.A = new Float32Array(n * 12); this.L = new Float32Array(n * 12); this.M = new Float32Array(8 * 12); this.gap = new Float32Array(n); this.thick = new Float32Array(n).fill(1); this.tubes = new Float32Array((T.legs.length + 1) * 11); this.old = new Float32Array(this.tubes.length); this.sit = 0; this.still = 0; this.at = null; this.fresh = true; this.air = new Float32Array(n); for (let i = 0; i < n; i++) this.air[i] = Math.max(.002, Math.min(T.deep[i] + .004, .03)); }
  // Room for the points of the net behind the 17 bones.
  fit(sk) { const need = FIRST + this.T.n; if (sk.boneTexture && sk.boneMatrices.length >= need * 16) return; const s = Math.ceil(Math.sqrt(need * 4) / 4) * 4, a = new Float32Array(s * s * 4); a.set(sk.boneMatrices.subarray(0, FIRST * 16)); sk.boneTexture?.dispose(); sk.boneMatrices = a; sk.boneTexture = new THREE.DataTexture(a, s, s, THREE.RGBAFormat, THREE.FloatType); sk.boneTexture.needsUpdate = true; }
  // Where the bones are now, in the person's own space.
  pose(b, seated) {
    const { T, M } = this, list = [b.hips, b.spine, b.thL, b.shL, b.ftL, b.thR, b.shR, b.ftR];
    for (let i = 0; i < 8; i++) { const q = list[i]; q.updateMatrix(); if (UP[i] < 0) chain[i].copy(q.matrix); else chain[i].multiplyMatrices(chain[UP[i]], q.matrix); const e = chain[i].elements, J = T.J[BONE[i]], o = i * 12; for (let r = 0; r < 3; r++) { M[o + r * 4] = e[r]; M[o + r * 4 + 1] = e[r + 4]; M[o + r * 4 + 2] = e[r + 8]; M[o + r * 4 + 3] = e[r + 12] - e[r] * J[0] - e[r + 4] * J[1] - e[r + 8] * J[2]; } }
    const { W, x0, n0, n } = T, { A, t, o } = this;
    for (let i = 0; i < n; i++) {
      const a = i * 12; for (let q = 0; q < 12; q++) A[a + q] = 0; for (let k = 0; k < 8; k++) { const w = W[i * 8 + k]; if (w > .002) for (let q = 0, m = k * 12; q < 12; q++) A[a + q] += M[m + q] * w; }
      const x = x0[i * 3], y = x0[i * 3 + 1], z = x0[i * 3 + 2], u = n0[i * 3], v = n0[i * 3 + 1], w = n0[i * 3 + 2]; let l = 0; for (let r = 0; r < 3; r++) { t[i * 3 + r] = A[a + r * 4] * x + A[a + r * 4 + 1] * y + A[a + r * 4 + 2] * z + A[a + r * 4 + 3]; const e = o[i * 3 + r] = A[a + r * 4] * u + A[a + r * 4 + 1] * v + A[a + r * 4 + 2] * w; l += e * e; } l = 1 / Math.sqrt(l || 1); for (let r = 0; r < 3; r++) o[i * 3 + r] *= l;
    }
    const B = this.tubes; T.legs.forEach((g, i) => { const m = g.bone * 12, e = i * 11; for (let r = 0; r < 3; r++) { B[e + r] = M[m + r * 4] * g.p[0] + M[m + r * 4 + 1] * g.p[1] + M[m + r * 4 + 2] * g.p[2] + M[m + r * 4 + 3]; B[e + 4 + r] = M[m + r * 4] * g.q[0] + M[m + r * 4 + 1] * g.q[1] + M[m + r * 4 + 2] * g.q[2] + M[m + r * 4 + 3]; } B[e + 3] = g.p[3]; B[e + 7] = g.q[3]; if (i % (T.legs.length / 2) === 0) { B[e + 3] += (.074 - g.p[3]) * this.sit; B[e + 7] += (Math.min(g.q[3], .074) - g.q[3]) * this.sit; } else if (i % (T.legs.length / 2) === 1) B[e + 3] += (Math.min(g.p[3], .074) - g.p[3]) * this.sit; });
    // on a seat the cloth also bridges the gap between the thighs
    const k = T.legs.length, h = k / 2, e = k * 11; for (let r = 0; r < 3; r++) { B[e + r] = (B[r] + B[h * 11 + r]) / 2; B[e + 4 + r] = (B[11 + 4 + r] + B[(h + 1) * 11 + 4 + r]) / 2; } B[e + 1] -= .012; B[e + 5] -= .012; B[e + 3] = seated ? B[3] * .9 : 0; B[e + 7] = seated ? B[11 + 7] * .9 : 0;
    for (let i = 0; i <= k; i++) { const e = i * 11, x = B[e + 4] - B[e], y = B[e + 5] - B[e + 1], z = B[e + 6] - B[e + 2]; B[e + 8] = 1 / (x * x + y * y + z * z); const g = T.legs[i]; B[e + 9] = g ? clamp((Math.hypot(B[e + 4] - g.q[0], B[e + 6] - g.q[2]) - .05) * 6, 0, 1) : 0; }
  }
  reset() { this.x.set(this.t); this.p.set(this.t); this.fresh = false; this.still = 0; }
  // seat: { y, x, z0, z1 } the top of what is being sat on, half its width, its back and front edge
  step(b, dt, seat, place) {
    const { T } = this, { C, R, n } = T, x = this.x, p = this.p, t = this.t, o = this.o, was = this.sit; this.sit += ((seat ? 1 : 0) - was) * (1 - Math.exp(-7 * dt)); if (this.fresh) this.sit = seat ? 1 : 0; this.pose(b, !!seat);
    // does anything move at all?
    let move = 0; for (let i = 0; i < this.tubes.length; i++) { move = Math.max(move, Math.abs(this.tubes[i] - this.old[i])); } this.old.set(this.tubes); const g = this.at, same = g && g[0] === place.x && g[1] === place.z && g[2] === place.yaw; if (move > 4e-4 || !same || this.fresh) this.still = 0; else if (this.still > 24) { this.shape(); return; }
    let extra = 0; if (this.fresh) { this.reset(); extra = seat ? 26 : 4; } else if (g && !same) this.carry(g, place); this.at = [place.x, place.z, place.yaw];
    const steps = extra || clamp(Math.round(dt * 60), 1, 3), h = extra ? 1 / 60 : Math.min(dt / steps, 1 / 40), sit = this.sit, grav = -9.8 * h * h * (.4 + .6 * sit), f = h * 60, K = v => 1 - Math.pow(1 - v, f), damp = Math.pow(extra ? .8 : .955, f), H = this.M, x0 = T.x0; let fast = 0;
    const soft = [], hang = []; for (let r = 0; r < R; r++) { const e = r / (R - 1); soft.push(K(r === 0 ? 1 : r === 1 ? .62 : r === 2 ? .3 : .1 * (1 - e) + .012)); hang.push(K((.07 * (1 - e) + .016) * (1 - sit))); }
    const under = K(.34) * sit;
    const B = this.tubes, h2 = T.legs.length / 2 * 11; let kx = B[15] + B[h2 + 15] - B[0] - B[h2], ky = B[16] + B[h2 + 16] - B[1] - B[h2 + 1], kz = B[17] + B[h2 + 17] - B[2] - B[h2 + 2]; { const l = Math.hypot(kx, ky, kz); kx /= l; ky /= l; kz /= l; } const lap = K(.5) * sit;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < C * 3; i++) { p[i] = x[i]; x[i] = t[i]; }
      for (let i = C; i < n; i++) {
        const q = i * 3, r = (i / C) | 0; let vx = (x[q] - p[q]) * damp, vy = (x[q + 1] - p[q + 1]) * damp, vz = (x[q + 2] - p[q + 2]) * damp; const v = vx * vx + vy * vy + vz * vz; if (v > .0144) { const k = .12 / Math.sqrt(v); vx *= k; vy *= k; vz *= k; } if (v > fast) fast = v;
        p[q] = x[q]; p[q + 1] = x[q + 1]; p[q + 2] = x[q + 2]; x[q] += vx; x[q + 1] += vy + grav; x[q + 2] += vz;
        const kh = hang[r], a = x0[q], c = x0[q + 1], d = x0[q + 2]; if (kh > 0) { x[q] += (H[0] * a + H[1] * c + H[2] * d + H[3] - x[q]) * kh; x[q + 1] += (H[4] * a + H[5] * c + H[6] * d + H[7] - x[q + 1]) * kh; x[q + 2] += (H[8] * a + H[9] * c + H[10] * d + H[11] - x[q + 2]) * kh; }
        // what lies under the thighs stays there
        let k = soft[r]; if (under > 0) k = Math.max(k, under * smooth(.1, .75, -T.n0[q + 2])); x[q] += (t[q] - x[q]) * k; x[q + 1] += (t[q + 1] - x[q + 1]) * k; x[q + 2] += (t[q + 2] - x[q + 2]) * k;
        if (lap > 0 && T.n0[q + 2] > -.1 && T.x0[q + 1] > .54) { const e = ((t[q] - x[q]) * kx + (t[q + 1] - x[q + 1]) * ky + (t[q + 2] - x[q + 2]) * kz) * lap; if (e > 0) { x[q] += kx * e; x[q + 1] += ky * e; x[q + 2] += kz * e; } }
      }
      for (let k = 0; k < 4; k++) { this.threads(); if (seat) this.chair(seat); this.body(k === 3); if (k > 1) this.knees(); }
    }
    this.still = fast < 1.2e-7 ? this.still + 1 : 0; this.shape();
  }
  // Moving and turning leave the cloth a little behind.
  carry(g, n) { const dx = g[0] - n.x, dz = g[1] - n.z; if (dx * dx + dz * dz > .25) { this.fresh = true; this.reset(); return; } const s = 1 / n.scale, C = Math.cos(n.yaw), S = Math.sin(n.yaw), C0 = Math.cos(g[2]), S0 = Math.sin(g[2]), x = this.x, p = this.p; for (const a of [x, p]) for (let i = this.T.C * 3; i < a.length; i += 3) { const wx = (a[i] * C0 + a[i + 2] * S0) + dx * s, wz = (-a[i] * S0 + a[i + 2] * C0) + dz * s, lx = wx * C - wz * S, lz = wx * S + wz * C; a[i] += (lx - a[i]) * .22; a[i + 2] += (lz - a[i + 2]) * .22; } }
  threads() {
    const { a, b, l, pull, push, slack, C } = this.T, x = this.x, n = a.length;
    for (let k = 0; k < n; k++) {
      const i = a[k] * 3, j = b[k] * 3, dx = x[j] - x[i], dy = x[j + 1] - x[i + 1], dz = x[j + 2] - x[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, L = l[k], hi = L * slack[k]; let e; if (d > hi) e = pull[k] * (d - hi) / d; else if (d < L) e = push[k] * (d - L) / d; else continue; if (!e) continue;
      if (a[k] < C) { x[j] -= dx * e; x[j + 1] -= dy * e; x[j + 2] -= dz * e; } else { e *= .5; x[i] += dx * e; x[i + 1] += dy * e; x[i + 2] += dz * e; x[j] -= dx * e; x[j + 1] -= dy * e; x[j + 2] -= dz * e; }
    }
  }
  // Keep the cloth outside the legs, always on its own side of them, and off the floor.
  body(last) {
    const T = this.T, { C, n, near: lim } = T, x = this.x, p = this.p, o = this.o, B = this.tubes, m = B.length / 11, air = this.air, low = T.low, H = this.M, hy = Math.hypot(H[0], H[8]) || 1, hc = H[0] / hy, hs = -H[8] / hy;
    for (let i = C; i < n; i++) {
      const q = i * 3, near = i < C * 2 ? .35 : 1, ox = o[q], oy = o[q + 1], oz = o[q + 2]; let X = x[q], Y = x[q + 1], Z = x[q + 2], gap = 9, hit = false; const extra = Math.min(.004 + air[i] * .22, .011);
      for (let k = 0; k < m; k++) {
        const e = k * 11, ra = B[e + 3]; if (ra <= 0) continue; if (low && low[k] && i >= C * FROM) { const a = T.dir[i * 2], b = T.dir[i * 2 + 1], dx = a * hc + b * hs, dz = b * hc - a * hs, c = out(X, Y, Z, dx, dz, B, e) - T.rest[i * (m - 1) + k] * (1 - B[e + 9]); if (c > 0) { X += dx * c; Z += dz * c; hit = true; gap = Math.min(gap, .004); } continue; } const ax = B[e], ay = B[e + 1], az = B[e + 2], ux = B[e + 4] - ax, uy = B[e + 5] - ay, uz = B[e + 6] - az; let s = ((X - ax) * ux + (Y - ay) * uy + (Z - az) * uz) * B[e + 8]; s = s < 0 ? 0 : s > 1 ? 1 : s;
        const dx = X - ax - ux * s, dy = Y - ay - uy * s, dz = Z - az - uz * s, d2 = dx * dx + dy * dy + dz * dz, go = B[e + 9], bare = ra + (B[e + 7] - ra) * s, r = Math.min(ra + (B[e + 7] - ra) * s + extra + go * .006, lim[i * m + k] + go * .04), side = dx * ox + dy * oy + dz * oz;
        if (side >= 0) { if (d2 < r * r) { const d = Math.sqrt(d2) || 1e-6, c = (r - d) / d * near; X += dx * c; Y += dy * c; Z += dz * c; hit = true; gap = Math.min(gap, r - bare); } else if (last) gap = Math.min(gap, Math.sqrt(d2) - bare); }
        else { const w = d2 - side * side; if (w < r * r * .85) { const c = (Math.sqrt(r * r - w) - side) * near; X += ox * c; Y += oy * c; Z += oz * c; hit = true; gap = Math.min(gap, r - bare); } }
      }
      const floor = Math.min(.008, T.x0[q + 1]); if (Y < floor) { Y = floor; hit = true; }
      x[q] = X; x[q + 1] = Y; x[q + 2] = Z; if (last) { this.gap[i] = gap; if (hit) { p[q] += (X - p[q]) * .5; p[q + 1] += (Y - p[q + 1]) * .5; p[q + 2] += (Z - p[q + 2]) * .5; } }
    }
  }
  // A bent knee is rounder than the net is fine: the cloth between the points has to clear it as well.
  knees() {
    const { ids, lim, tubes } = this.T.mid, x = this.x, p = this.p, o = this.o, B = this.tubes; if (tubes.every(k => B[k * 11 + 9] === 0)) return;
    for (let i = 0; i < ids.length; i++) {
      const q = ids[i], l = q.length; let X = 0, Y = 0, Z = 0, ox = 0, oy = 0, oz = 0; for (let k = 0; k < l; k++) { const a = q[k] * 3; X += x[a]; Y += x[a + 1]; Z += x[a + 2]; ox += o[a]; oy += o[a + 1]; oz += o[a + 2]; } X /= l; Y /= l; Z /= l; const n = 1 / (Math.sqrt(ox * ox + oy * oy + oz * oz) || 1), X0 = X, Y0 = Y, Z0 = Z; ox *= n; oy *= n; oz *= n;
      for (let k = 0; k < 4; k++) {
        const e = tubes[k] * 11, go = B[e + 9]; if (go === 0) continue; const ax = B[e], ay = B[e + 1], az = B[e + 2], ux = B[e + 4] - ax, uy = B[e + 5] - ay, uz = B[e + 6] - az; let s = ((X - ax) * ux + (Y - ay) * uy + (Z - az) * uz) * B[e + 8]; s = s < 0 ? 0 : s > 1 ? 1 : s;
        const dx = X - ax - ux * s, dy = Y - ay - uy * s, dz = Z - az - uz * s, d2 = dx * dx + dy * dy + dz * dz, r = Math.min(B[e + 3] + (B[e + 7] - B[e + 3]) * s + .004 + go * .006, lim[i * 4 + k] + go * .04), side = dx * ox + dy * oy + dz * oz;
        if (side >= 0) { if (d2 < r * r) { const d = Math.sqrt(d2) || 1e-6, c = (r - d) / d; X += dx * c; Y += dy * c; Z += dz * c; } } else { const w = d2 - side * side; if (w < r * r * .85) { const c = Math.sqrt(r * r - w) - side; X += ox * c; Y += oy * c; Z += oz * c; } }
      }
      X -= X0; Y -= Y0; Z -= Z0; if (X || Y || Z) for (let k = 0; k < l; k++) { const a = q[k] * 3; x[a] += X; x[a + 1] += Y; x[a + 2] += Z; p[a] += X * .5; p[a + 1] += Y * .5; p[a + 2] += Z * .5; }
    }
  }
  chair(s) { const { C, n } = this.T, x = this.x; for (let i = C * 2; i < n; i++) { const q = i * 3, X = x[q], Y = x[q + 1], Z = x[q + 2]; if (Y >= s.y + .004 || Y < s.y - s.deep || Z <= s.z0 || Z >= s.z1 || Math.abs(X) >= s.x) continue; const up = s.y + .004 - Y, side = s.x - Math.abs(X), fr = s.z1 - Z; if (up < side && up < fr) x[q + 1] += up; else if (side < fr) x[q] += X > 0 ? side : -side; else x[q + 2] += fr; } }
  // Turn the points into one small movement each, the same kind as a bone has.
  shape() {
    const { C, R, n, x0, inv, len, full, free } = this.T, x = this.x, L = this.L, A = this.A, th = this.thick; L.set(A.subarray(0, C * 12));
    // directions come from a slightly smoothed copy, or every small wrinkle would catch the light
    const y = this.y ||= new Float32Array(n * 3); for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const q = (r * C + c) * 3, e = (r * C + (c + 1) % C) * 3, w = (r * C + (c + C - 1) % C) * 3, u = r ? q - C * 3 : q, d = r > 0 && r < R - 1 ? q + C * 3 : q, a = r ? u : q; for (let k = 0; k < 3; k++) y[q + k] = r === 0 || r === R - 1 ? x[q + k] * .5 + (x[e + k] + x[w + k]) * .25 : x[q + k] * .4 + (x[e + k] + x[w + k]) * .16 + (x[a + k] + x[d + k]) * .14; }
    for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) {
      const i = r * C + c, q = i * 3, e = (r * C + (c + 1) % C) * 3, w = (r * C + (c + C - 1) % C) * 3, u = q - C * 3, d = r < R - 1 ? q + C * 3 : q; const ux = y[e] - y[w], uy = y[e + 1] - y[w + 1], uz = y[e + 2] - y[w + 2], vx = y[d] - y[u], vy = y[d + 1] - y[u + 1], vz = y[d + 2] - y[u + 2]; let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      // folds open when the cloth is pulled wide and lie flat where it rests on something
      const st = Math.sqrt(ux * ux + uy * uy + uz * uz) / len[i], open = st > 1 ? Math.sqrt(Math.max(0, 1 - (st * st - 1) / (full[i] * full[i] - 1))) : Math.min(1.3, 1 / Math.sqrt(Math.max(st, .5))), want = clamp(Math.min(open, (this.gap[i] - Math.min(0, free[i]) + .003) / (Math.max(.001, Math.min(this.air[i], free[i] - .001)) + .003)), .1, 1.3); th[i] += (want - th[i]) * .3; const k = th[i] / l; nx *= k; ny *= k; nz *= k;
      const m = i * 9, a = i * 12, X = x0[q], Y = x0[q + 1], Z = x0[q + 2];
      // [u v n] times the inverse of the same three at rest
      const f = (p0, p1, p2, o, t) => { const g = p0 * inv[m] + p1 * inv[m + 1] + p2 * inv[m + 2], h = p0 * inv[m + 3] + p1 * inv[m + 4] + p2 * inv[m + 5], j = p0 * inv[m + 6] + p1 * inv[m + 7] + p2 * inv[m + 8]; L[o] = g; L[o + 1] = h; L[o + 2] = j; L[o + 3] = t - g * X - h * Y - j * Z; };
      f(ux, vx, nx, a, x[q]); f(uy, vy, ny, a + 4, x[q + 1]); f(uz, vz, nz, a + 8, x[q + 2]);
    }
  }
  // Into the world, behind the bones of the skeleton.
  write(world, sk) {
    const e = world.elements, L = this.L, o = sk.boneMatrices, n = this.T.n; if (o.length < (FIRST + n) * 16) this.fit(sk); const out = sk.boneMatrices;
    for (let i = 0; i < n; i++) { const a = i * 12, d = (FIRST + i) * 16; for (let c = 0; c < 4; c++) { const x = L[a + c], y = L[a + 4 + c], z = L[a + 8 + c]; for (let r = 0; r < 3; r++) out[d + c * 4 + r] = e[r] * x + e[r + 4] * y + e[r + 8] * z + (c === 3 ? e[r + 12] : 0); out[d + c * 4 + 3] = c === 3 ? 1 : 0; } }
  }
}
