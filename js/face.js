// Faces, skin, eyes, hair and beards. The heads were prepared in Blender (models/people_*.json, tex/skin_*.jpg);
// here one head becomes many people, gets its colours painted, and grows its hair strand by strand.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, rng } from './util.js';
import { canvas, tex } from './textures.js';
import { JIG } from './uber.js';
import { PEOPLE, bytes, scaled, signs, surface } from './models.js';
import { bodyDist, headDist } from './anatomy.js';
export { headDist };

export const HEAD_O = [0, 1.665, .008]; // the middle of the head in the rest pose
export const HEAD_H = .395; // how much height the face pictures cover, from the base of the neck up
export const EYE_UV = [.06, .943, .026, .052]; // the eye picture: middle and half size, in the free strip above the head
const SWATCH = { lash: [.2, .943], brow: [.26, .943] }; // plain patches of colour beside it, for lashes and brows

// ---------- the unrolled head ----------
// Pictures are wrapped round the head like a label round a bottle, with extra room for the face in front.
const UF = a => { const t = a / Math.PI; return .5 + .5 * (t * 1.35 - .35 * t * t * t); }, VF = y => { const s = (y + .2) / HEAD_H; return s + .0796 * Math.sin(TAU * (s - .43)); };
const headU = (x, z) => UF(Math.atan2(x, z + .005));

// ---------- different faces ----------
// Millimetres unless noted. jw jaw width, jc lower cheek, cw chin width, ch chin forward, cy chin down, fl longer lower face, ck cheekbone, cf cheek full (+) or hollow (-),
// nw nostrils, nb bridge width, nh bridge height, nl nose tip out, nt tip up, ns nose longer, lu ll fuller lips, mw mouth width, br brow ridge, bh brow up,
// es bigger eyes (share), et outer corner up (radians), ex eyes apart, fw face width (share), fh forehead out, ea ears out, nk neck width (share)
export const FACES = [
  { m: {}, f: {} },
  { m: { jw: 4.5, cw: 2.5, ch: 1.5, br: 2, nw: 1.2, nb: .8, bh: -1.2, cf: -1, et: -.02, nk: .04 }, f: { jw: -1, ck: 2, cf: 1.4, nl: -1.6, nt: 1.6, nw: -.6, lu: .8, ll: 1, es: .05, et: .05, cy: -1.2 } },
  { m: { jw: -3, cw: -1.6, fl: 2.5, cy: 1, nh: 1.8, nl: 1.6, ns: 1.6, nw: -.8, cf: -2, ck: 1.4, lu: -.3, br: .6, ex: -.5 }, f: { jw: 1.4, cw: 1.2, ck: 1.2, nh: 1.2, nl: 1, ns: 1, lu: .4, ll: .6, br: .8, bh: .6, fl: 1.2, ex: .4 } },
  { m: { fw: .035, cf: 2, jw: 1.4, cw: 1, nw: 2.6, nb: 1.2, nl: -1.2, lu: 1.6, ll: 1.6, mw: 1, fl: -1.4, es: .04, br: -.6, ea: 1 }, f: { fw: .015, nw: 1.7, nb: .8, nl: -1.4, nt: .8, lu: 1.8, ll: 1.8, mw: .8, ck: 2, cf: .8, es: .03, et: .04, jw: .6 } },
  { m: { jw: 2, cy: 2.2, ch: 2.4, fl: 1.4, nl: .4, nh: .8, nt: 1, lu: .5, ll: .7, cf: -1.6, ck: 2, bh: .8, br: -.4, et: .04, es: .03 }, f: { jw: -2.2, cw: -1.6, cy: 1.2, ck: 2.6, cf: -1, nh: .8, nt: .8, nw: -1, et: .085, bh: 1, lu: .6, ll: .9, es: .02 } },
  { m: { fw: -.025, jw: -1, ch: -.8, cf: .6, nl: -.8, nt: 1.4, nw: .4, lu: .9, ll: .9, br: -1.4, es: .06, bh: 1, ea: 1.6, mw: -.6 }, f: { cf: 2.2, fl: -1.6, cy: -1.4, cw: .6, nl: -.8, nt: 1.8, nw: .3, lu: .6, ll: .8, es: .08, bh: 1.2, ea: .8, mw: -.8, fh: 1 } },
  { m: { jw: 3, cw: 3, cy: .8, ch: 1, cf: 1, nw: 1.6, nh: 1.4, ns: 1.4, nl: 1, br: 2.6, bh: -1, lu: -.6, ll: -.2, mw: 1.6, fw: .02, et: -.05, nk: .05 }, f: { jw: 2.2, cw: 1.8, ch: 1, fl: 1.6, ck: 1.6, nh: 1.4, ns: 1.4, nw: .4, lu: 1, ll: 1.2, mw: 1.8, br: .6, et: .02, ex: .6 } },
  { m: { jw: -1.6, cw: -.8, ck: 2.4, cf: -1.2, nw: .8, nb: .4, nh: -.8, nl: -.8, lu: .8, ll: 1, et: .07, br: -1, es: -.02, fl: .6, fh: -.6, ea: -.6 }, f: { fw: .01, ck: 3, cf: 1, nh: -1.2, nw: .6, nl: -.8, lu: .4, ll: .7, et: .1, es: -.01, br: -.8, jw: -.8, cw: -.6, bh: .4 } },
];
// every man and every woman starts from these, the list above comes on top
const COMMON = { m: { jw: 1.8, cw: 1, br: 1.2, bh: -1.2, nw: .3 }, f: { jw: -.3, br: -.3 } };
for (const f of FACES) for (const s of ['m', 'f']) for (const [k, v] of Object.entries({ ...Object.fromEntries(Object.keys(f[s]).map(k => [k, 0])), ...COMMON[s] })) f[s][k] = (f[s][k] || 0) * ('es et fw nk'.includes(k) ? 1.3 : 1.55) + v;
const UNEVEN = [[.8, -.5, .9, .7, 1, .6], [-1, .6, -.8, .8, -1.2, .7], [.6, .7, .7, -.9, .9, -.8], [-.7, -.8, 1, .6, -.8, .9], [1, .4, -.9, -.7, 1.3, .5], [-.5, .9, .6, .9, .7, -.9], [1.1, -.7, 1.1, -.6, -1.1, .8], [-.9, .5, -.7, .8, 1, -.6]].map(([n, c, j, m, b, k]) => ({ n, c, j, m, b, k }));
const bump = (d, r) => { const t = 1 - d / r; return t <= 0 ? 0 : t * t * (3 - 2 * t); }, HEADS = 8;
export function shapeFace(P, i, sex, face) {
  const F = FACES[(face || 0) % HEADS]?.[sex]; if (!F) return; let x = P[i], y = P[i + 1], z = P[i + 2]; const s = x < 0 ? -1 : 1, m = .001; let ax = Math.abs(x), front = smooth(-.03, .05, z), low = smooth(-.155, -.115, y);
  const E = PEOPLE[sex].eye, near = (cx, cy, cz, r, kx = 1, ky = 1) => { const a = (ax - cx) * kx, b = (y - cy) * ky, c = z - cz, d = a * a + b * b + c * c; return d >= r * r ? 0 : bump(Math.sqrt(d), r); };
  let dx = 0, dy = 0, dz = 0, k;
  if (F.fw) dx += ax * F.fw * low * smooth(.1, .04, y);
  if (F.jw) dx += F.jw * m * near(.054, -.064, .012, .072, 1, .9);
  if (F.jc) dx += F.jc * m * near(.04, -.08, .05, .045);
  if (F.cw) dx += F.cw * m * near(.012, -.1, .072, .042, .8) * smooth(0, .014, ax);
  if (F.ch) dz += F.ch * m * near(0, -.098, .08, .044, .7);
  if (F.cy) dy -= F.cy * m * smooth(-.066, -.1, y) * low * front;
  if (F.fl) dy -= F.fl * m * smooth(-.025, -.075, y) * low * front;
  if (F.ck) { k = near(.055, -.012, .055, .04, 1, 1.1) * m * F.ck; dx += k * .75; dz += k * .45; }
  if (F.cf) { k = near(.046, -.046, .056, .038) * m * F.cf; dx += k * .75; dz += k * .5; }
  if (F.nw) dx += F.nw * m * near(.014, -.031, .096, .02) * smooth(.002, .01, ax);
  if (F.nb) dx += F.nb * m * near(.008, -.006, .1, .024) * smooth(.001, .007, ax);
  if (F.nh) dz += F.nh * m * near(0, -.001, .1, .026, 1.4);
  if (F.nl) dz += F.nl * m * near(0, -.028, .112, .03, 1.2);
  if (F.nt) dy += F.nt * m * near(0, -.029, .113, .024, 1.1);
  if (F.ns) dy -= F.ns * m * near(0, -.03, .1, .032, 1, .8);
  if (F.lu) { k = near(0, -.057, .103, .019, .52); dz += F.lu * m * k; dy += F.lu * m * .55 * k * smooth(-.0615, -.054, y); }
  if (F.ll) { k = near(0, -.067, .1, .019, .56); dz += F.ll * m * k; dy -= F.ll * m * .6 * k * smooth(-.0635, -.072, y); }
  if (F.mw) dx += F.mw * m * near(.026, -.063, .088, .028) * smooth(.002, .02, ax);
  if (F.br) dz += F.br * m * near(.026, .029, .09, .03, .6, 1.1);
  if (F.bh) dy += F.bh * m * near(.03, .029, .086, .024, .55, .9);
  if (F.fh) dz += F.fh * m * near(0, .058, .08, .06, .7);
  if (F.ea) dx += F.ea * m * smooth(.07, .086, ax) * smooth(-.06, -.04, y) * smooth(.03, .02, y);
  if (F.nk) dx += ax * F.nk * smooth(-.05, -.09, y) * low * smooth(.05, .02, z + y * .3);
  const U = UNEVEN[(face || 0) % HEADS], half = s * smooth(0, .02, ax); let side = U.n * m * near(0, -.026, .104, .036, 1.1, .8) + U.c * m * near(0, -.1, .07, .05);
  if (ax < .1 && z > -.02) { dx += half * U.j * m * near(.05, -.07, .03, .05); dy += half * (U.m * m * near(.026, -.063, .088, .024) + U.b * m * near(.032, .03, .084, .026)); k = half * U.k * m * near(.05, -.02, .06, .04); dx += k; dz += k; }
  const ex = ax - E.x, ey = y - E.y, ez = z - E.z, w = 1 - smooth(.0175, .035, Math.hypot(ex, ey, Math.min(0, ez)));
  if (w > 0) { const q = 1 + (F.es || 0), c = Math.cos(F.et || 0) * q, n = Math.sin(F.et || 0) * q; dx = lerp(dx, ex * c - ey * n - ex + (F.ex || 0) * m, w); dy = lerp(dy, ex * n + ey * c - ey, w); dz = lerp(dz, ez > 0 ? ez * (q - 1) : 0, w); side *= 1 - w; }
  P[i] = s * (ax + dx) + side; P[i + 1] = y + dy; P[i + 2] = z + dz;
}
// the same, turning a normal along with the skin
const T1 = new Float64Array(9);
function shapeWith(pos, nor, i, sex, face) {
  if (!FACES[(face || 0) % HEADS]) return; const n = [nor[i], nor[i + 1], nor[i + 2]], u = Math.abs(n[1]) < .9 ? unit(cross(n, [0, 1, 0])) : unit(cross(n, [1, 0, 0])), v = cross(n, u), e = 2e-4;
  for (let j = 0; j < 3; j++) { T1[j] = pos[i + j]; T1[3 + j] = pos[i + j] + u[j] * e; T1[6 + j] = pos[i + j] + v[j] * e; } for (const k of [0, 3, 6]) shapeFace(T1, k, sex, face);
  const c = unit(cross([T1[3] - T1[0], T1[4] - T1[1], T1[5] - T1[2]], [T1[6] - T1[0], T1[7] - T1[1], T1[8] - T1[2]])), f = dot(c, n) < 0 ? -1 : 1; for (let j = 0; j < 3; j++) { pos[i + j] = T1[j]; nor[i + j] = c[j] * f; }
}

// ---------- where things are on the unrolled face ----------
// [distance from the middle in picture widths, height]. Read off the high-resolution heads.
const MAP = {
  m: { lidT: [[.0445, .0018], [.0498, .0034], [.059, .0078], [.0694, .0096], [.0824, .0098], [.0954, .009], [.1084, .0067], [.1205, .0032]], lidB: [[.0445, .0018], [.0596, .0009], [.0726, -.0002], [.0856, -.0007], [.0987, .0001], [.1117, .0017], [.1205, .0032]], crease: [[.049, .0055], [.06, .011], [.074, .0135], [.09, .0135], [.108, .011], [.126, .005]],
    lipT: [[0, -.0552], [.0115, -.0529], [.03, -.0558], [.05, -.0606], [.0665, -.0638]], lipM: [[0, -.0622], [.015, -.0619], [.034, -.0626], [.052, -.0632], [.0665, -.0638]], lipB: [[0, -.071], [.02, -.0706], [.036, -.0688], [.052, -.0663], [.0665, -.0638]],
    brow: [[.026, .0252], [.05, .0278], [.08, .0302], [.108, .0308], [.132, .0280], [.150, .0232]], thick: [.0058, .0078, .0074, .0062, .0046, .0022], iris: .485 },
  f: { lidT: [[.04, .002], [.0498, .0052], [.0563, .0083], [.066, .011], [.079, .012], [.092, .0112], [.105, .0084], [.1215, .0036]], lidB: [[.04, .002], [.0563, .001], [.066, 0], [.079, -.0008], [.092, -.0003], [.105, .001], [.1215, .0036]], crease: [[.046, .008], [.058, .0128], [.072, .0157], [.088, .0162], [.106, .0135], [.126, .006]],
    lipT: [[0, -.0549], [.0125, -.0524], [.0287, -.0551], [.0417, -.0602], [.0545, -.0652]], lipM: [[0, -.0624], [.014, -.0621], [.028, -.0633], [.042, -.0645], [.0545, -.0652]], lipB: [[0, -.0738], [.018, -.0732], [.032, -.0708], [.0435, -.068], [.0545, -.0652]],
    brow: [[.030, .0262], [.054, .0296], [.08, .0326], [.106, .0338], [.13, .0308], [.150, .0252]], thick: [.0044, .0058, .0054, .0045, .0032, .0014], iris: .495 },
};
// eyebrows of each face: how thick, inner end up, arch up, tail up (millimetres)
const BROWS = [[1, 0, 0, 0], [1.3, -.6, -.8, -.6], [.86, .3, .9, .2], [1.12, .4, -.3, -.8], [1.1, -.8, 1.4, .8], [.92, .8, .2, -.9], [1.45, -.4, -1.2, -.4], [.8, .2, .6, 1.4]];
const browOf = (sex, face) => { const B = BROWS[(face || 0) % HEADS], Q = MAP[sex], e = [1, .5, 0, 0, 0, 0], a = [0, .3, .8, 1, .5, 0], z = [0, 0, 0, .1, .6, 1]; return { brow: Q.brow.map(([u, y], i) => [u, y - (sex === 'f' ? .0024 - [.0021, .0010, 0, -.0006, -.0004, .0004][i] : .0032 - [.0008, .0003, 0, 0, 0, 0][i]) + (B[1] * e[i] + B[2] * a[i] + B[3] * z[i]) * .001]), thick: Q.thick.map(t => t * lerp(1, B[0], .8) * (sex === 'f' ? 1.22 : 1.12)) }; };
const onCurve = (P, t) => { const n = P.length - 1, f = clamp(t, 0, 1) * n, i = Math.min(n - 1, f | 0), k = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)], q = j => .5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k * k * k); return [q(0), q(1)]; };
const onList = (L, t) => { const f = clamp(t, 0, 1) * (L.length - 1), i = Math.min(L.length - 2, f | 0); return lerp(L[i], L[i + 1], f - i); };

// ---------- the head mesh ----------
const SHUT = { m: 1.52, f: 1.78 }; // how much further than prepared the upper lid travels
const heads = new Map();
// plain lists of one head level: place, normal, light, triangles, blink and smile
function raw(sex, lv) {
  const key = sex + lv; if (heads.has(key)) return heads.get(key); const h = PEOPLE[sex].head[lv], pos = Array.from(scaled(h.v, h.q)), nor = Array.from(signs(h.r)), ao = Array.from(new Uint8Array(bytes(h.a)), v => v / 255), idx = Array.from(new Uint16Array(bytes(h.i))), mor = lv && h.b ? [h.b, h.s].map(d => Array.from(scaled(d, h.q))) : null, uv = [], n = pos.length / 3, calm = sex === 'f' ? .22 : .13; if (mor) for (let i = 0; i < pos.length; i++) { pos[i] += mor[0][i] * calm; mor[0][i] *= 1 - calm; }
  if (mor) { const E = PEOPLE[sex].eye, r = E.r * 1.075; for (let i = 0; i < pos.length; i += 3) { const m = mor[0], y = m[i + 1]; if (Math.abs(y) < 2e-5) continue; const s = pos[i] < 0 ? -1 : 1, k = y < 0 ? SHUT[sex] : 1.25; let p = [0, 1, 2].map(j => pos[i + j] + m[i + j] * k), q = [p[0] - s * E.x, p[1] - E.y, p[2] - E.z], l = len(q); if (l < r && q[2] > 0 && Math.abs(y) > .002) p = [p[0] + q[0] * (r / l - 1), p[1] + q[1] * (r / l - 1), p[2] + q[2] * (r / l - 1)]; for (let j = 0; j < 3; j++) m[i + j] = p[j] - pos[i + j]; } } // a blink closes the eye all the way and slides over the ball, not through it // lids at rest cover the top of the iris
  for (let i = 0; i < n; i++) uv.push(headU(pos[i * 3], pos[i * 3 + 2]), VF(pos[i * 3 + 1]));
  if (mor) { const e = sex === 'f' ? .085 : .10; for (let i = 0; i < pos.length; i++) { pos[i] += mor[0][i] * e; mor[0][i] *= 1 - e; } } // lids at ease
  const dup = new Map(); // points on the seam at the back are there twice
  for (let t = 0; t < idx.length; t += 3) { const us = [0, 1, 2].map(k => uv[idx[t + k] * 2]); if (Math.max(...us) - Math.min(...us) < .5) continue; for (let k = 0; k < 3; k++) { const v = idx[t + k]; if (us[k] > .5) continue; if (!dup.has(v)) { dup.set(v, pos.length / 3); for (const a of [pos, nor, ...(mor || [])]) a.push(a[v * 3], a[v * 3 + 1], a[v * 3 + 2]); ao.push(ao[v]); uv.push(uv[v * 2] + 1, uv[v * 2 + 1]); } idx[t + k] = dup.get(v); } }
  if (mor) { const Q = MAP[sex], open = []; for (let i = 0; i < pos.length; i += 3) { const ax = Math.abs(pos[i]), y = pos[i + 1], z = pos[i + 2], du = Math.abs(headU(ax, z) - .5), mid = onCurve(Q.lipM, du / Q.lipM.at(-1)[0])[1], e = lerp(.0007, .034, smooth(.045, .085, du)), w = z < -.01 ? 0 : smooth(mid + e, mid - e, y) * smooth(-.138, -.112, y + Math.max(0, .05 - z) * .7) * smooth(.0, .045, z) * smooth(.075, .05, ax); open.push(0, -.15 * z * w, .15 * (y + .02) * w); } mor.push(open); }
  const r = { pos, nor, ao, idx, mor, uv }; heads.set(key, r); return r;
}
// Find the skin under a point of the unrolled face: place, normal and how it moves with a blink.
const finders = new Map();
function skinAt(sex) {
  if (finders.has(sex)) return finders.get(sex); const R = raw(sex, 2), GX = 96, GY = 64, bins = Array.from({ length: GX * GY }, () => []), { pos, uv, idx, nor, mor } = R;
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2], us = [uv[a * 2], uv[b * 2], uv[c * 2]], vs = [uv[a * 2 + 1], uv[b * 2 + 1], uv[c * 2 + 1]]; for (let j = Math.floor(Math.min(...vs) * GY); j <= Math.floor(Math.max(...vs) * GY); j++) for (let i = Math.floor(Math.min(...us) * GX); i <= Math.floor(Math.max(...us) * GX); i++) if (i >= 0 && i < GX && j >= 0 && j < GY) bins[j * GX + i].push(t); }
  const f = (du, y) => {
    const u = .5 + du, v = VF(y); let best = null, br = -1; for (const t of bins[clamp(v * GY | 0, 0, GY - 1) * GX + clamp(u * GX | 0, 0, GX - 1)]) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2], x0 = uv[a * 2], y0 = uv[a * 2 + 1], x1 = uv[b * 2] - x0, y1 = uv[b * 2 + 1] - y0, x2 = uv[c * 2] - x0, y2 = uv[c * 2 + 1] - y0, d = x1 * y2 - x2 * y1; if (Math.abs(d) < 1e-14) continue; const p = ((u - x0) * y2 - x2 * (v - y0)) / d, q = (x1 * (v - y0) - (u - x0) * y1) / d; if (p < -.001 || q < -.001 || p + q > 1.001) continue;
      const w = [1 - p - q, p, q], at = A => [0, 1, 2].map(k => A[a * 3 + k] * w[0] + A[b * 3 + k] * w[1] + A[c * 3 + k] * w[2]), P = at(pos), r = Math.hypot(P[0], P[2] + .005); if (r > br) { br = r; best = { p: P, n: unit(at(nor)), b: at(mor[0]), s: at(mor[1]) }; } } return best; };
  finders.set(sex, f); return f;
}
const headWeight = (y, z) => smooth(-.126, -.084, y + Math.max(0, z - .03) * .6); // how far a place follows the head and not the neck: all of the face and the chin
const geos = new Map();
export function headGeometry(sex, lv, face = 0) {
  face = (face || 0) % HEADS; const key = 'head' + sex + lv + '.' + face; if (geos.has(key)) return geos.get(key);
  const R = raw(sex, lv), pos = R.pos.slice(), nor = R.nor.slice(), uv = R.uv.slice(), ao = R.ao.slice(), idx = R.idx.slice(), mor = R.mor?.map(a => a.slice()), F = FACES[face][sex], E = PEOPLE[sex].eye;
  if (lv) lashes(sex, lv, face, { pos, nor, uv, ao, idx, mor });
  for (let i = 0; i < pos.length; i += 3) shapeWith(pos, nor, i, sex, face);
  // eyeballs: half a ball with a clear bulge over the iris, turned in a little so both look at the same spot
  const [a, b] = [[8, 5], [14, 8], [28, 16]][lv], r = E.r * (1 + (F.es || 0)), cx = E.x + (F.ex || 0) * .001;
  for (const s of [1, -1]) {
    const o = pos.length / 3, t0 = -s * .035, c0 = Math.cos(t0), s0 = Math.sin(t0);
    for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const t = Math.pow(j / b, .85) * Math.PI * .5, f = i / a * TAU, x = Math.sin(t) * Math.cos(f), y = Math.sin(t) * Math.sin(f), z = Math.cos(t), q = Math.hypot(x, y), bulge = r * (1 + .075 * smooth(.62, .1, q)), n = unit([x * lerp(1.45, 1, smooth(.2, .62, q)), y * lerp(1.45, 1, smooth(.2, .62, q)), z]); pos.push(s * cx + (x * c0 + z * s0) * bulge, E.y + y * bulge, E.z + (z * c0 - x * s0) * bulge); nor.push(n[0] * c0 + n[2] * s0, n[1], n[2] * c0 - n[0] * s0); ao.push(1); uv.push(EYE_UV[0] + x * EYE_UV[2], EYE_UV[1] + y * EYE_UV[3]); mor?.forEach(m => m.push(0, 0, 0)); }
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = o + j * (a + 1) + i; idx.push(q, q + a + 1, q + a + 2); if (j) idx.push(q, q + a + 2, q + 1); }
  }
  const n = pos.length / 3, g = new THREE.BufferGeometry(), P = Float32Array.from(pos), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const y = P[i * 3 + 1], w = headWeight(y, P[i * 3 + 2]), v = smooth(-.19, -.15, y); si[i * 4] = 4; si[i * 4 + 1] = 3; si[i * 4 + 2] = 2; sw[i * 4] = w; sw[i * 4 + 1] = (1 - w) * v; sw[i * 4 + 2] = (1 - w) * (1 - v); for (let j = 0; j < 3; j++) { P[i * 3 + j] += HEAD_O[j]; N[i * 4 + j] = Math.round(nor[i * 3 + j] * 127); C[i * 4 + j] = Math.round(ao[i] * 255); } C[i * 4 + 3] = 255; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(new THREE.BufferAttribute(Uint16Array.from(idx), 1));
  if (mor) { g.morphAttributes.position = mor.map(m => new THREE.Float32BufferAttribute(m, 3)); g.morphTargetsRelative = true; } geos.set(key, g); return g;
}
// Eyelashes, and close up the hairs of the eyebrows, as single fine triangles.
function lashes(sex, lv, face, M) {
  const at = skinAt(sex), Q = { ...MAP[sex], ...browOf(sex, face) }, f = sex === 'f', r = rng(f ? 5 : 6), E = PEOPLE[sex].eye;
  const hair = (p, q, dirs, w, uv) => { // a tapering strip through the points p + dirs
    const o = M.pos.length / 3, n = dirs.length; for (let i = 0; i <= n; i++) { const c = i ? along(p, dirs[i - 1], 1) : p, d = unit(i ? sub(dirs[i - 1], i > 1 ? dirs[i - 2] : [0, 0, 0]) : dirs[0]), s = unit(cross(d, q.n)), k = w * (1 - i / n) * .5; for (const e of i === n ? [0] : [-1, 1]) { M.pos.push(...along(c, s, e * k)); M.nor.push(...q.n); M.uv.push(...uv); M.ao.push(1); M.mor[0].push(...q.b); M.mor[1].push(...q.s); M.mor[2].push(0, 0, 0); } }
    for (let i = 0; i < n; i++) { const a = o + i * 2, A = k => M.pos.slice(k * 3, k * 3 + 3), m = cross(sub(A(a + 1), A(a)), sub(A(a + 2), A(a))), e = dot(m, q.n) < 0; e ? M.idx.push(a, a + 2, a + 1) : M.idx.push(a, a + 1, a + 2); if (i < n - 1) e ? M.idx.push(a + 1, a + 2, a + 3) : M.idx.push(a + 1, a + 3, a + 2); }
  };
  for (const s of [1, -1]) {
    const c = [s * E.x, E.y, E.z], fine = lv === 2, nU = fine ? (f ? 54 : 40) : 11, nL = fine ? 24 : 0;
    for (let i = 0; i < nU; i++) { const t = lerp(.1, .985, (i + .5 + (r() - .5) * .7) / nU), [du, y] = onCurve(Q.lidT, t), q = at(s * du, y + .0004); if (!q) continue; const o = unit(sub(q.p, c)), L = (f ? .0088 : .0066) * lerp(.55, 1.08, smooth(0, .7, t)) * (.75 + r() * .4), out = s * lerp(-.45, .95, t), d1 = unit([o[0] * .5 + out * .6, -.12, 1]), d2 = unit([o[0] * .4 + out * .9, f ? 1.05 : .55, .75]), p = along(q.p, q.n, -.0002); hair(p, { ...q, n: unit([o[0], .6, .8]) }, fine ? [along([0, 0, 0], d1, L * .45), along(along([0, 0, 0], d1, L * .45), d2, L * .6)] : [along(along([0, 0, 0], d1, L * .5), d2, L * .5)], fine ? (f ? .00036 : .0003) : .0013, SWATCH.lash); }
    for (let i = 0; i < nL; i++) { const t = lerp(.25, .97, (i + r()) / nL), [du, y] = onCurve(Q.lidB, t), q = at(s * du, y - .0006); if (!q) continue; const L = (f ? .0042 : .0034) * (.7 + r() * .5), d = unit([s * lerp(-.3, .7, t), -.75, .75]); hair(q.p, q, [along([0, 0, 0], d, L)], .00022, SWATCH.lash); }
    if (fine) for (let i = 0; i < (f ? 120 : 150); i++) { const t = Math.pow(r(), .85), [du, y] = onCurve(Q.brow, t), w = onList(Q.thick, t), k = r() - .5, q = at(s * du, y + k * w); if (!q) continue; const [da, ya] = onCurve(Q.brow, Math.min(1, t + .12)), [db, yb] = onCurve(Q.brow, t - .02), run = Math.atan2(ya - yb, (da - db) * .55), lean = run + lerp(1.0, .12, smooth(0, .4, t)) - k * 1.1 * smooth(.1, .5, t), g = unit(flat([s * Math.cos(lean), Math.sin(lean), -.45 * t], q.n)), L = lerp(.0050, .0058, t) * (.7 + r() * .5), a = along(along([0, 0, 0], g, L * .5), q.n, .0004), b = along(along([0, 0, 0], g, L), q.n, .0001); hair(q.p, q, [a, b], f ? .0002 : .00025, SWATCH.brow); }
  }
}


// ---------- painting a face ----------
const tone = c => { const v = new THREE.Color(c); return .3 * v.r + .6 * v.g + .1 * v.b; }, css = c => '#' + c.getHexString();
const mixCol = (a, b, t) => css(new THREE.Color(a).lerp(new THREE.Color(b), t)), shadeCol = (c, k) => css(new THREE.Color(c).multiplyScalar(k)), rgba = (c, a) => { const v = parseInt(new THREE.Color(c).getHexString(), 16); return `rgba(${v >> 16},${v >> 8 & 255},${v & 255},${a})`; };
const PW = 1024, PH = 512, layers = new Map(), layer = (k, f) => { if (!layers.has(k)) layers.set(k, f()); return layers.get(k); };
const PX = du => (.5 + du) * PW, PY = y => (1 - VF(y)) * PH;
// Folds and hollows of the fine head, as a dark and a pale picture.
function relief(sex) {
  return layer('relief' + sex, () => {
    const im = surface('skin_' + sex, 1).image, W = im.width >> 1, H = im.height >> 1, src = canvas(W, H, g => { g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, W, H); }), d = src.getContext('2d').getImageData(0, 0, W, H).data, ys = Array.from({ length: H }, (_, j) => { const v = 1 - (j + .5) / H; let a = -.2, b = .2; for (let k = 0; k < 16; k++) { const m = (a + b) / 2; VF(m) < v ? a = m : b = m; } return a; }), make = f => canvas(W, H, g => { const o = g.createImageData(W, H), p = o.data; for (let j = 0, i = 0; j < H; j++) for (let x = 0; x < W; x++, i += 4) { const du = Math.abs((x + .5) / W - .5), jaw = lerp(-.106, -.04, smooth(.04, .3, du)), on = smooth(jaw - .008, jaw + .006, ys[j]) * smooth(.37, .33, du) * smooth(.06, .04, ys[j]), [r0, g0, b0, a] = f((d[i + 2] - 128) / 128); p[i] = r0; p[i + 1] = g0; p[i + 2] = b0; p[i + 3] = a * on; } g.putImageData(o, 0, 0); });
    return [make(c => [104, 48, 34, clamp((c - .05) * 4.2, 0, .62) * 255]), make(c => [255, 228, 206, clamp((-c - .05) * 1.1, 0, .3) * 255])];
  });
}
// Speckles that every skin has: soft patches, pores and tiny vessels. Neutral, so they suit any colour.
const speckle = () => layer('speckle', () => canvas(PW, PH, g => { const r = rng(77); for (let i = 0; i < 340; i++) { const x = r() * PW, y = r() * PH, R = 5 + r() * 26, q = g.createRadialGradient(x, y, 0, x, y, R), c = r() > .52 ? '120,28,16' : r() > .4 ? '255,232,196' : '96,70,40'; q.addColorStop(0, `rgba(${c},.055)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); } for (let i = 0; i < 15000; i++) { g.fillStyle = r() > .45 ? `rgba(70,22,12,${.05 + r() * .07})` : `rgba(255,238,220,${.04 + r() * .05})`; const w = .6 + r() * .7; g.fillRect(r() * PW, r() * PH, w, w); } }));
// Where a beard grows, as thousands of tiny dots.
const stubbleMap = () => layer('stubble', () => canvas(PW, PH, g => {
  const r = rng(31); g.fillStyle = '#fff'; for (let i = 0; i < 24000; i++) { const a = r() * 1.7, s = r() < .5 ? -1 : 1, y = lerp(-.125, .0, r()), du = Math.abs(UF(a) - .5); if (r() > bearded(a, y, (r() - .5) * .012)) continue; const w = .5 + r() * .55; g.globalAlpha = .35 + r() * .5; g.fillRect(PX(s * du), PY(y), w, w * 1.15); } }));
// A grown beard close to the skin: a soft shade and thousands of short hairs. small: moustache and chin only
const beardMap = small => layer('beard' + small, () => canvas(PW, PH, g => {
  const r = rng(33), K = (a, y, j) => bearded(a, y, j) * (small ? chinOnly(a, y) : 1); g.fillStyle = g.strokeStyle = '#fff'; const dot = canvas(32, 32, q => { q.fillStyle = '#fff'; q.filter = 'blur(2.5px)'; q.fillRect(13, 13.75, 6, 4.5); }); /* blurred once and stamped: a blur for each of ten thousand dots takes half a minute */ for (let y = -.128; y < 0; y += .0022) for (let a = 0; a < 1.72; a += .02) { const k = K(a, y, 0); if (k > .05) for (const s of [-1, 1]) { g.globalAlpha = Math.min(1, k * 1.15); g.drawImage(dot, PX(s * (UF(a) - .5)) - 16, PY(y) - 15.75); } }
  for (let i = 0; i < 30000; i++) { const a = r() * 1.75, s = r() < .5 ? -1 : 1, y = lerp(-.128, .004, r()), du = UF(a) - .5; if (r() > K(a, y, (r() - .5) * .014) * 1.5) continue; const x = PX(s * du), v = PY(y), l = 2.5 + r() * 4; g.globalAlpha = .25 + r() * .5; g.lineWidth = .5 + r() * .4; g.beginPath(); g.moveTo(x, v); g.lineTo(x + (r() - .5) * 2.4 - s * du * 6, v + l); g.stroke(); } }));
// Hair roots: thousands of short strokes that thin out towards the hairline.
const rootMap = sex => layer('roots' + sex, () => canvas(PW, PH, g => {
  const r = rng(9); g.fillStyle = g.strokeStyle = '#fff'; g.beginPath(); for (let i = 0; i <= 200; i++) { const a = Math.PI * (i / 100 - 1); g.lineTo(UF(a) * PW, PY(line(Math.abs(a), sex) + .0040 + .0013 * Math.sin(a * 31) + .001 * Math.sin(a * 73))); } g.lineTo(PW, 0); g.lineTo(0, 0); g.globalAlpha = 1; g.fill();
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { const x = r() * PW, y = r() * PH * .62; g.globalAlpha = .04 + r() * .10; g.lineWidth = .6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 5, y - 5 - r() * 9); g.stroke(); } g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 10000; i++) { const a = (r() * 2 - 1) * Math.PI, b = Math.abs(a), k = r(), y = line(b, sex) + .0080 - k * .0100, u = UF(a) * PW, side = smooth(.6, 1.1, b), l = 2.5 + r() * 4, s = Math.sign(a), back = smooth(1.9, 2.4, b); g.globalAlpha = .3 + .55 * (1 - k); g.lineWidth = .4 + r() * .4; g.beginPath(); g.moveTo(u, PY(y)); g.lineTo(u + s * l * lerp(.45, .35, side) * (1 - back) + (r() - .5) * 4.2, PY(y) + l * lerp(-1, .85, Math.max(back, side * .55))); g.stroke(); } }));
const LIPS = ['#b4636b', '#a8323f', '#b5525c', '#8d2f42', '#c26a62', '#9c4a50', '#a9273a', '#ad5f66'], SHADOW = ['#7d5647', '#6a4a44', '#8a5a52', '#5a3f45', '#84604a', '#6f4b3c', '#4c3a40', '#7b5560'];
// The picture of one face. opt: beard, bald, big, and style (the hairstyle, so shaved sides and partings show the skin).
export function* paintSteps(sex, skin, hair, seed = 1, eye = '#5b3a1e', opt = {}) {
  const K = opt.big ? 2 : 1, W = PW, H = PH, f = sex === 'f', Q = { ...MAP[sex], ...browOf(sex, ((seed - 1) % 8 + 8) % 8) }, L = tone(skin), dark = smooth(.3, .08, L), deep = smooth(.07, .025, L), r = rng(seed * 17 + 3), s8 = ((seed - 1) % 8 + 8) % 8, tint = document.createElement('canvas'), soft = { willReadFrequently: true }, of = opt.big ? c => c : plain;
  // colour one of the white pictures
  const inked = (src, c) => { tint.width = src.width; tint.height = src.height; const q = tint.getContext('2d', soft); q.drawImage(of(src), 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = c; q.fillRect(0, 0, tint.width, tint.height); return tint; };
  const picture = canvas(W * K, H * K); let g = picture.getContext('2d', soft); const cut = () => g.getImageData(0, 0, 1, 1); // draws what was asked for so far
  {
    g.scale(K, K); g.imageSmoothingQuality = 'high'; g.lineCap = g.lineJoin = 'round';
    const calmed = c => { const v = new THREE.Color(c), l = tone(c); return css(v.lerp(new THREE.Color(l, l, l), .34)); }; // hair looks less colourful than its plain colour, see hairMaterial
    const blot = (x, y, rx, ry, c, a) => { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, rgba(c, a)); q.addColorStop(.5, rgba(c, a * .55)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); };
    const both = (du, y, rx, ry, c, a) => { for (const s of [-1, 1]) blot(PX(s * du), PY(y), rx, ry, c, a); };
    const blood = mixCol('#c9554a', '#6a2018', dark), warm = mixCol('#e9b98a', '#8a4f2a', dark), cool = mixCol('#7f6a72', '#24130f', dark), shade = mixCol('#8a4a36', '#1d0c08', dark);
    g.fillStyle = skin; g.fillRect(0, 0, W, H);
    // colour zones: warm forehead, red middle, cooler jaw
    blot(PX(0), PY(.055), 230, 60, warm, .13); both(.082, -.027, 78, 40, blood, f ? .17 : .22); both(.135, -.03, 70, 44, blood, .10); blot(PX(0), PY(-.024), 36, 26, blood, .30); both(.028, -.031, 18, 13, blood, .12); blot(PX(0), PY(-.098), 56, 20, blood, .13); both(UF(1.55) - .5, -.012, 40, 46, blood, .34); both(.085, .0135, 48, 15, mixCol('#a05a52', '#241009', dark), .2); both(.064, -.006, 40, 9, mixCol('#8d5a66', '#2a1210', dark), f ? .13 : .2); both(.04, .003, 13, 11, shade, .06); blot(PX(0), PY(-.047), 9, 12, blood, .12); both(.13, -.075, 90, 40, cool, f ? .03 : .07);
    cut(); yield; g.globalAlpha = lerp(.9, .5, dark); g.drawImage(of(speckle()), 0, 0); g.globalAlpha = 1;
    const [folds, ridges] = relief(sex).map(of); g.globalAlpha = lerp(f ? .42 : .5, .7, dark); g.globalCompositeOperation = 'multiply'; g.drawImage(folds, 0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = lerp(.7, .28, dark); g.drawImage(ridges, 0, 0, W, H); g.globalAlpha = 1;
    cut(); yield; // a few freckles and moles
    const fr = [0, 0, 60, 0, 0, 190, 0, 26][s8] * (1 - smooth(.25, .5, dark)); for (let i = 0; i < fr; i++) { const du = (r() + r() - 1) * .15, y = -.006 - r() * .032 + Math.abs(du) * .05; blot(PX(du), PY(y), .8 + r() * 1.1, .7 + r() * .9, '#8a4a2a', .2 + r() * .3); } for (let i = 0; i < 1 + s8 % 3; i++) blot(PX((r() - .5) * .3), PY(-.09 + r() * .13), 1.4 + r(), 1.3 + r(), mixCol(skin, '#2a120a', .75), .7);
    // beard shadow
    const beard = opt.beard, bristle = f && (!beard || beard === 'none') ? 0 : beard === 'stubble' ? 1 : !beard || beard === 'none' || beard === 'mous' || beard === 'handle' || beard === 'goatee' ? [.12, .42, .2, .34, .12, .06, .55, .16][s8] : .5;
    const grown = beard === 'goatee' || beard === 'short' || beard === 'full';
    cut(); yield; if (bristle) { const ink = mixCol(hair, '#2b2226', beard && beard !== 'none' ? .25 : .6); g.globalAlpha = bristle * .85; g.drawImage(inked(stubbleMap(), ink), 0, 0); if (beard === 'stubble') { g.globalAlpha = .55; g.drawImage(tint, .6, .5); } if (grown) { cut(); yield; g.globalAlpha = 1; g.drawImage(inked(beardMap(beard === 'goatee'), mixCol(shadeCol(calmed(hair), .36), '#0e0806', .12)), 0, 0); } g.globalAlpha = 1; const m = beard === 'stubble' ? .2 : beard && beard !== 'none' ? .12 : .1 * bristle; both(.1, -.084, 105, 24, ink, m); blot(PX(0), PY(-.097), 70, 17, ink, m); blot(PX(0), PY(-.0455), 50, 6, ink, m); }
    cut(); yield; if (f) { g.globalCompositeOperation = 'multiply'; const bl = ['#e39a92', '#dd8a80', '#e6a08c', '#c97a78', '#e8a38a', '#d98f7c', '#cf8078', '#dd95a0'][s8]; for (const s of [-1, 1]) { g.save(); g.translate(PX(s * .102), PY(-.021)); g.rotate(-s * .45); g.scale(56, 21); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, rgba(bl, .34)); q.addColorStop(1, rgba(bl, 0)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); } g.globalCompositeOperation = 'source-over'; }
    { const q = g.createLinearGradient(0, PY(-.128), 0, PY(-.17)); q.addColorStop(0, rgba(skin, 0)); q.addColorStop(1, rgba(skin, 1)); g.fillStyle = q; g.fillRect(0, PY(-.128), W, H); } // the neck fades into the colour of the shoulders

    cut(); yield; // hair roots on the scalp
    const root = mixCol(shadeCol(calmed(hair), lerp(.56, .34, smooth(.05, .35, tone(hair)))), '#0e0806', .12); if (opt.bald) { g.globalAlpha = .1; g.drawImage(inked(rootMap(sex), root), 0, 0); } else { const c = inked(rootMap(sex), root); if (opt.style === 'fade') { const q = c.getContext('2d'), k = q.createLinearGradient(0, PY(.05), 0, PY(-.08)); k.addColorStop(0, 'rgba(0,0,0,1)'); k.addColorStop(.45, 'rgba(0,0,0,.72)'); k.addColorStop(1, 'rgba(0,0,0,.12)'); q.globalCompositeOperation = 'destination-in'; q.fillStyle = k; q.fillRect(0, 0, PW, PH); } g.drawImage(c, 0, 0); const wide = canvas(PW >> 2, PH >> 2, q => { q.filter = 'blur(2px)'; q.drawImage(c, 0, 0, PW >> 2, PH >> 2); }); g.globalAlpha = opt.style === 'fade' ? .3 : .55; g.drawImage(wide, 0, 3, PW, PH); g.globalAlpha = .3; g.drawImage(wide, 0, 8, PW, PH); } g.globalAlpha = 1;

    // eyes: lid colour, crease, rims and lash line
    const path = (P, s, a = 0, b = 1, dy = 0) => { for (let i = 0; i <= 26; i++) { const [du, y] = onCurve(P, lerp(a, b, i / 26)); i ? g.lineTo(PX(s * du), PY(y + dy)) : g.moveTo(PX(s * du), PY(y + dy)); } }, stroke = (P, s, c, a, w, t0 = 0, t1 = 1, dy = 0) => { g.strokeStyle = rgba(c, a); g.lineWidth = w; g.beginPath(); path(P, s, t0, t1, dy); g.stroke(); };
    const ink = f ? '#120808' : mixCol('#3a1c14', '#0c0504', dark), rim = mixCol(mixCol(skin, '#d98a80', .55), '#7a4038', dark * .5);
    for (const s of [-1, 1]) {
      cut(); yield;
      if (f) { const sh = mixCol(SHADOW[s8], '#1a0c0a', dark * .6); blot(PX(s * .092), PY(.0148), 44, 13, sh, .36); blot(PX(s * .112), PY(.0115), 26, 11, sh, .34); }
      stroke(Q.crease, s, shade, .30, 2.6); stroke(Q.crease, s, shade, .34, 1.1);
      stroke(Q.lidB, s, rim, .85, 2.1, .04, .97, .0002); stroke(Q.lidB, s, shade, .22, 1.6, .25, 1, -.0013);
      stroke(Q.lidT, s, ink, f ? .5 : .34, f ? 3 : 2.2, .06, 1, .0006); stroke(Q.lidT, s, ink, f ? .92 : .66, f ? 1.5 : 1, .1, 1, .0003); if (f) { const [du, y] = onCurve(Q.lidT, .97); g.strokeStyle = rgba(ink, .8); g.lineWidth = 1.5; g.beginPath(); g.moveTo(PX(s * du), PY(y + .0004)); g.lineTo(PX(s * (du + .0085)), PY(y + .0026)); g.stroke(); }
      const [iu, iy] = Q.lidT[0]; blot(PX(s * (iu + .0035)), PY(iy - .0001), 4.6, 2.5, mixCol('#c9746c', '#7a3a34', dark * .5), .95); blot(PX(s * (iu + .0045)), PY(iy + .0004), 1.6, 1, '#fff0ea', .5);
      // the brow: a soft shadow and many fine hairs, up at the start and lying flat towards the tail
      const bc = mixCol(hair, '#1a100b', L > .35 ? .28 : .5), n = K * (f ? 330 : 420); for (let i = 0; i < 16; i++) { const t = (i + .5) / 16, [du, y] = onCurve(Q.brow, t); blot(PX(s * du), PY(y), 11, onList(Q.thick, t) * 1400 * .62, bc, f ? .26 : .3); }
      g.strokeStyle = bc; for (let i = 0; i < n; i++) { const t = Math.pow(r(), .9), [du, y] = onCurve(Q.brow, t), w = onList(Q.thick, t), k = r() - .5, [da, ya] = onCurve(Q.brow, Math.min(1, t + .1)), run = t > .88 ? -.75 : Math.atan2(PY(y) - PY(ya), PX(da) - PX(du)), lean = run + lerp(1.05, .16, smooth(0, .4, t)) - k * 1.0 * smooth(.1, .5, t), l = (4 + r() * 4.5) * lerp(.85, 1.1, t); g.globalAlpha = .32 + r() * .38; g.lineWidth = .42 + r() * .3; g.beginPath(); const x0 = PX(s * du), y0 = PY(y + k * w * .95); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + s * Math.cos(lean) * l * .5, y0 - Math.sin(lean) * l * .55, x0 + s * Math.cos(lean - .3) * l, y0 - Math.sin(lean - .3) * l); g.stroke(); } g.globalAlpha = 1;
    }
    both(.0205, -.0345, 6, 3.4, mixCol('#4a1610', '#100403', dark), .85); // nostrils

    { const hc = new THREE.Color(hair), grey = smooth(.12, .3, tone(hair)) * smooth(.16, .05, Math.max(hc.r, hc.g, hc.b) - Math.min(hc.r, hc.g, hc.b)), age = Math.max(grey, f ? .1 : .3 + .1 * (s8 % 3)); const face = g, lines = canvas(W * K, H * K); g = lines.getContext('2d'); g.scale(K, K); g.lineCap = g.lineJoin = 'round';
      for (const s of [-1, 1]) { const j = 1 + (r() - .5) * .25, Cn = [[.043, -.0275], [.060, -.040], [.079, -.057], [.084, -.069]], Cb = [[.046, -.0045], [.07, -.0135], [.1, -.0135], [.124, -.006]]; stroke(Cn, s, shade, .34 * age * j, 3.4); stroke(Cn.map(([a, b]) => [a + .012, b - .001]), s, '#ffe6d2', .10 * age * (1 - dark), 4); stroke(Cb, s, shade, (.10 + .24 * age) * j, 2.6); stroke(Cb.map(([a, b]) => [a, b + .004]), s, '#ffe6d2', .07 * (1 - dark), 3);
        if (age > .35) for (let i = 0; i < 4; i++) stroke([[.128, .006 - i * .0045], [.142, .009 - i * .007], [.156, .011 - i * .0095]], s, shade, .3 * age, 1.1); if (age > .3) stroke([[.0165, .012], [.0145, .021], [.0155, .031]], s, shade, .26 * age, 1.8); }
      if (age > .35) for (let i = 0; i < 3; i++) { const y = .041 + i * .0085; for (const s of [-1, 1]) stroke([[0, y + .0015 * (i - 1)], [.03, y + .0012], [.07, y + .0022 - i * .0006], [.105, y - .002]], s, shade, .24 * age, 1.5); } g = face; const x0 = Math.floor(PX(-.2)) * K, y0 = Math.floor(PY(.08)) * K, w0 = Math.ceil(PX(.2)) * K - x0, h0 = Math.ceil(PY(-.1)) * K - y0; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = `blur(${1.6 * K}px)`; g.drawImage(lines, x0, y0, w0, h0, x0, y0, w0, h0); g.restore(); }
    cut(); yield; // lips
    const lipC = f ? mixCol(mixCol(LIPS[s8], '#7c3a3a', .22 + .3 * dark), skin, Math.min(.72, [.5, .2, .42, .24, .46, .42, .18, .48][s8] + .24 * dark)) : mixCol(skin, mixCol('#a8504a', '#4a211d', dark), .46), lower = f ? mixCol(lipC, '#ff9a92', .1 * (1 - dark)) : mixCol(lipC, mixCol('#c4706a', '#8a4a42', dark), .4), whole = (A, B) => { g.beginPath(); path(A, -1, 1, 0); for (let i = 1; i <= 26; i++) { const [du, y] = onCurve(A, i / 26); g.lineTo(PX(du), PY(y)); } for (let i = 1; i <= 52; i++) { const u = 1 - i / 26, [du, y] = onCurve(B, Math.abs(u)); g.lineTo(PX(Math.sign(u) * du), PY(y)); } g.closePath(); };
    g.save(); g.beginPath(); g.rect(PX(-.1), PY(-.03), PX(.1) - PX(-.1), PY(-.1) - PY(-.03)); g.clip(); g.filter = `blur(${(f ? .7 : 1.3) * K}px)`; g.globalAlpha = f ? .94 : .8; g.fillStyle = shadeCol(lipC, .84); whole(Q.lipT, Q.lipM); g.fill(); g.fillStyle = lower; whole(Q.lipM, Q.lipB); g.fill(); g.restore();
    g.save(); whole(Q.lipT, Q.lipB); g.clip(); for (let i = 0; i < 150; i++) { const du = (r() * 2 - 1) * .06, up = r() < .4, [, m] = onCurve(Q.lipM, Math.abs(du) / .0665), l = (up ? 5 : 8) * (.5 + r() * .5), x = PX(du), y = PY(m) + (up ? -1 : 1); g.strokeStyle = r() < .6 ? rgba(shadeCol(lipC, .5), .16) : rgba('#ffd6cc', .1); g.lineWidth = .5 + r() * .5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + du * 60, y + (up ? -l : l)); g.stroke(); } blot(PX(0), PY(-.0675), 26, 4.4, '#ffe2da', f ? lerp(.2, .08, dark) : lerp(.13, .06, dark)); both(.026, -.067, 13, 4, '#ffe2da', .08); g.restore();
    for (const s of [-1, 1]) { stroke(Q.lipM, s, mixCol('#541a18', '#140504', dark), .5, 2.6); stroke(Q.lipM, s, mixCol('#3c0f0f', '#0c0302', dark), .85, 1.1); const [du, y] = Q.lipM.at(-1); blot(PX(s * (du + .001)), PY(y), 6, 4.5, shade, .42); } blot(PX(0), PY(-.0775), 30, 5, shade, .2);

    cut(); yield; // the eye itself and the two colour patches, in the free strip above the head
    const ex = EYE_UV[0] * W, ey = (1 - EYE_UV[1]) * H, rx = EYE_UV[2] * W, ry = EYE_UV[3] * H, top0 = (1 - .886) * H; g.save(); g.beginPath(); g.rect(0, 0, W, top0); g.clip(); g.fillStyle = mixCol('#c8beb6', '#a08f80', deep * .5 + dark * .5); g.fillRect(0, 0, W, top0);
    g.fillStyle = f ? '#0a0506' : mixCol(mixCol(hair, '#0a0605', .75), '#0a0605', dark); g.fillRect(.17 * W, 0, .06 * W, top0); g.fillStyle = mixCol(hair, '#120b08', .3); g.fillRect(.23 * W, 0, .06 * W, top0);
    g.beginPath(); g.rect(0, 0, .14 * W, top0); g.clip(); blot(ex - rx, ey, rx * .62, ry * 1.2, '#b8645a', .5); blot(ex + rx, ey, rx * .62, ry * 1.2, '#b8645a', .5); for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, y = ey + (r() - .5) * ry * 1.5, x = ex + s * rx * 1.05; g.strokeStyle = 'rgba(170,50,44,.16)'; g.lineWidth = .3 + r() * .3; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - s * 5, y + (r() - .5) * 5, x - s * 8, y + (r() - .5) * 6, x - s * (8 + r() * 6), y + (r() - .5) * 8); g.stroke(); }
    g.translate(ex, ey); g.scale(1, ry / rx); const ir = rx * Q.iris, ec = new THREE.Color(eye), q = g.createRadialGradient(0, 0, 0, 0, 0, ir * 1.06); q.addColorStop(0, '#020101'); q.addColorStop(.36, '#030202'); q.addColorStop(.42, css(ec.clone().multiplyScalar(.62).lerp(new THREE.Color('#7a4c22'), .3))); q.addColorStop(.62, css(ec.clone().multiplyScalar(.64))); q.addColorStop(.82, css(ec.clone().multiplyScalar(.45))); q.addColorStop(.93, css(ec.clone().multiplyScalar(.12))); q.addColorStop(1, rgba('#1a100c', 0)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, ir * 1.06, 0, TAU); g.fill();
    for (let i = 0; i < 130; i++) { const a = r() * TAU, i0 = .4 + r() * .12, i1 = .6 + r() * .3; g.strokeStyle = r() > .45 ? rgba(css(ec.clone().multiplyScalar(1.35).lerp(new THREE.Color('#ffe9c4'), .16)), .3) : 'rgba(0,0,0,.28)'; g.lineWidth = .22 + r() * .3; g.beginPath(); g.moveTo(Math.cos(a) * ir * i0, Math.sin(a) * ir * i0); g.lineTo(Math.cos(a + (r() - .5) * .12) * ir * i1, Math.sin(a + (r() - .5) * .12) * ir * i1); g.stroke(); } g.fillStyle = '#020101'; g.beginPath(); g.arc(0, 0, ir * .385, 0, TAU); g.fill(); g.restore();
  }
  cut(); picture.hairy = !opt.bald; return picture; // tells the material that the scalp is covered and must not shine
}

export function paintHead(...a) { const it = paintSteps(...a); for (;;) { const r = it.next(); if (r.done) return r.value; } }
// A shared layer, finished and in the size of a normal face.
const PLAIN = new WeakMap(), plain = c => { if (!PLAIN.has(c)) { const o = c.width === PW ? c : canvas(PW, PH, g => { g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, PW, PH); }); o.getContext('2d').getImageData(0, 0, 1, 1); PLAIN.set(c, o); } return PLAIN.get(c); };
// Everything that faces share, made while the game loads.
export const faceLayers = [() => plain(speckle()), () => plain(stubbleMap()), () => plain(beardMap(true)), () => plain(beardMap(false)), ...['f', 'm'].flatMap(s => [() => relief(s).map(plain), () => plain(rootMap(s)), () => skinMask(s)])];

// ---------- skin ----------
// r: roughness, g: light that reaches a place, b: how much light shines through (ears, nostrils), a: how open the pores are
const skinMask = sex => layer('mask' + sex, () => {
  const M = PEOPLE[sex].maps, W = 320, H = 160, d = new Uint8Array(W * H * 4), ao = new Uint8Array(bytes(M.ao)), th = new Uint8Array(bytes(M.th)), Q = MAP[sex]; const vs = Array.from({ length: 400 }, (_, i) => [VF(-.2 + i * .001), -.2 + i * .001]);
  const get = (A, x, y) => { const fx = clamp(x * M.w - .5, 0, M.w - 1.001), fy = clamp(y * M.h - .5, 0, M.h - 1.001), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, o = j * M.w + i; return ((A[o] * (1 - a) + A[o + 1] * a) * (1 - b) + (A[o + M.w] * (1 - a) + A[o + M.w + 1] * a) * b) / 255; }, g = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
  for (let j = 0; j < H; j++) { const v = (j + .5) / H; let k = 0; while (k < 399 && vs[k][0] < v) k++; const y = vs[k][1]; for (let i = 0; i < W; i++) {
    const u = (i + .5) / W, x = Math.abs(u - .5), o = (j * W + i) * 4, nose = Math.max(g(x, y, 0, -.022, .034, .022), g(x, y, 0, .01, .016, .03)), brow = g(x, y, 0, .05, .13, .024), chin = g(x, y, 0, -.098, .04, .01), top = onCurve(Q.lipT, x / Q.lipT.at(-1)[0])[1], bot = onCurve(Q.lipB, x / Q.lipB.at(-1)[0])[1], lip = x < Q.lipT.at(-1)[0] ? smooth(top + .002, top - .002, y) * smooth(bot - .002, bot + .002, y) : 0, lids = g(x, y, .085, .009, .05, .009), cheek = g(x, y, .09, -.025, .06, .022), scalp = smooth(-.002, .01, y - line(Math.min(Math.PI, x * 6.3), sex));
    let R = .64 - nose * .2 - brow * .13 - chin * .1 - lids * .14 + cheek * .03; R = lerp(R, .36, lip); R = lerp(R, .8, scalp * smooth(.05, .07, y + x * .1)); d[o] = R * 255; d[o + 1] = get(ao, u, v) * 255; d[o + 2] = smooth(.7, .12, get(th, u, v)) * Math.max(smooth(.2, .24, x) * smooth(-.055, -.045, y), g(x, y, .03, -.03, .02, .012) * .5) * 255; d[o + 3] = clamp(.3 + nose * .75 + cheek * .5 + brow * .2 - lip * .1, 0, 1) * 255; } }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
});
// Pores and the fine criss-cross of skin, as a small repeating bump picture.
const pores = () => layer('pores', () => {
  const n = 256, h = new Float32Array(n * n), r = rng(12), at = (x, y) => ((y + n) % n) * n + (x + n) % n;
  for (let i = 0; i < 2300; i++) { const x = r() * n, y = r() * n, R = .9 + r() * 1.7, k = .5 + r() * .7; for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const q = Math.hypot((x | 0) + u - x, (y | 0) + v - y) / R; h[at((x | 0) + u, (y | 0) + v)] -= k * Math.exp(-q * q); } }
  for (let i = 0; i < 1500; i++) { let x = r() * n, y = r() * n; const a = (r() < .5 ? .5 : 2.3) + (r() - .5) * .9, l = 6 + r() * 12, k = .1 + r() * .16; for (let s = 0; s < l; s++) { h[at(x | 0, y | 0)] -= k; x += Math.cos(a); y += Math.sin(a); } }
  const d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; d[o] = clamp(128 - (h[at(x + 1, y)] - h[at(x - 1, y)]) * 62, 0, 255); d[o + 1] = clamp(128 - (h[at(x, y + 1)] - h[at(x, y - 1)]) * 62, 0, 255); d[o + 2] = clamp(200 + h[at(x, y)] * 60, 0, 255); d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
});
const SKIN_LIGHT = `
uniform sampler2D skinMask, poreMap; vec4 skM; vec3 skSoft, skTone; uniform float skCover; float skEye, skHair, skAo;
void RE_Direct_Skin(const in IncidentLight L, const in vec3 pos, const in vec3 N, const in vec3 V, const in vec3 ccN, const in PhysicalMaterial m, inout ReflectedLight r) {
  float nl = dot(N, L.direction), ns = dot(skSoft, L.direction), on = 1. - max(skEye, skHair);
  // red light travels furthest under the skin: it sees a smoother surface and creeps past the shadow edge
  vec3 n3 = mix(vec3(nl), vec3(mix(ns, nl, .3), mix(ns, nl, .7), mix(ns, nl, .85)), on), w = vec3(.36, .13, .07) * on, d = clamp((n3 + w) / (1. + w), 0., 1.); d = mix(d, d * d * (3. - 2. * d), .35 * on);
  r.directDiffuse += L.color * d * m.diffuseColor * RECIPROCAL_PI;
  r.directDiffuse += L.color * skM.b * on * vec3(.85, .13, .05) * skTone * (.10 * clamp(-ns, 0., 1.) + .25 * pow(clamp(dot(V, -L.direction), 0., 1.), 4.));
  PhysicalMaterial o = m; o.roughness = m.roughness * .58; vec3 sp = BRDF_GGX(L.direction, V, N, m) * .72 + BRDF_GGX(L.direction, V, N, o) * .28 * on + BRDF_GGX(L.direction, V, N, m) * .28 * (1. - on);
  r.directSpecular += L.color * clamp(nl, 0., 1.) * sp * skAo * (1. - .9 * skCover * smoothstep(.70, .78, skM.r) * on);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Skin
`;
export function skinMaterial(picture, sex) {
  const t = tex(picture, { aniso: 8 }); t.wrapS = THREE.RepeatWrapping; const m = new THREE.MeshStandardMaterial({ map: t, normalMap: surface('skin_' + sex, 1), normalScale: new THREE.Vector2(1, 1), roughness: 1, envMapIntensity: .75, vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.skinMask = { value: skinMask(sex) }; s.uniforms.poreMap = { value: pores() }; s.uniforms.skCover = { value: picture.hairy ? 1 : 0 };
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + SKIN_LIGHT)
      .replace('#include <map_fragment>', `
float strip = step(.8865, vMapUv.y); skEye = strip * step(vMapUv.x, .15); skHair = strip - skEye; vec2 quv = vMapUv, eq = vec2(0.); skSoft = normalize(vNormal);
if (skEye > .5) { // look through the clear front of the eye at the iris behind it
  eq = (vMapUv - vec2(${EYE_UV[0]}, ${EYE_UV[1]})) / vec2(${EYE_UV[2]}, ${EYE_UV[3]}); mat3 et = getTangentFrame(- vViewPosition, skSoft, vNormalMapUv); vec3 ev = normalize(vViewPosition); vec2 eo = vec2(dot(ev, et[0]), dot(ev, et[1])) / max(.4, dot(ev, skSoft));
  quv -= clamp(eo, -1.2, 1.2) * .15 * (1. - smoothstep(.40, .60, length(eq))) * vec2(${EYE_UV[2]}, ${EYE_UV[3]});
}
skM = strip > .5 ? vec4(.6, 1., 0., 0.) : texture2D(skinMask, vMapUv); vec4 sampledDiffuseColor = texture2D(map, quv); diffuseColor *= sampledDiffuseColor;
vec4 pore = strip > .5 ? vec4(.5, .5, .78, 1.) : texture2D(poreMap, vMapUv * vec2(34., 19.));`)
      .replace('#include <color_fragment>', `skAo = clamp(vColor.r, .002, 1.); diffuseColor.rgb *= mix(pow(vec3(skAo), vec3(.6, .82, .9)), vec3(1.), skEye); skTone = clamp(diffuseColor.rgb * 1.6, .12, 1.); float skUp = smoothstep(.10, .26, vMapUv.y) * (1. - strip); diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.3, .6, .1)) * vec3(1.03, 1., .97), .24 * skUp) * mix(vec3(1.), vec3(.985, 1., 1.05), skUp); diffuseColor.rgb *= 1. + (pore.z - .78) * .5 * skM.a;
if (skEye > .5) { float e = length(eq); diffuseColor.rgb *= mix(1., .36, smoothstep(.02, .62, eq.y + abs(eq.x) * .12)) * mix(1., .55, smoothstep(.55, 1., e)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = skEye > .5 ? .07 : skHair > .5 ? .5 : clamp(skM.r + (pore.z - .78) * -.5, .2, 1.);')
      .replace('#include <normal_fragment_maps>', `vec2 nq = texture2D(normalMap, vNormalMapUv).xy * 2. - 1.; vec3 mapN = vec3(nq, sqrt(max(.05, 1. - dot(nq, nq)))); mapN.xy = (mapN.xy + (pore.xy * 2. - 1.) * skM.a * .42) * normalScale; if (strip < .5) normal = normalize(tbn * mapN);`)
      .replace('#include <aomap_fragment>', `float wide = mix(skAo, 1., .25) * mix(1., skM.g, .55); reflectedLight.indirectDiffuse *= mix(pow(vec3(wide), vec3(.75, 1.05, 1.15)), vec3(.62), skEye); reflectedLight.indirectDiffuse += skUp * pow(diffuseColor.rgb, vec3(.72)) * wide * vec3(.062, .058, .054) * (.35 + .65 * clamp(dot(skSoft, normalize(vViewPosition)), 0., 1.)); reflectedLight.indirectSpecular *= skEye > .5 ? vec3(1.1) : vec3(wide * wide * .9 * (1. - .85 * skCover * smoothstep(.70, .78, skM.r)));
if (skEye > .5) { vec3 er = reflect(-normalize(vViewPosition), normal); float lid = 1. - smoothstep(.25, .6, eq.y); reflectedLight.directSpecular += vec3(1., .93, .84) * (smoothstep(.976, .992, dot(er, normalize(vec3(-.38, .52, .78)))) * .9 + smoothstep(.985, .997, dot(er, normalize(vec3(.42, .25, .87)))) * .25) * lid; }`);
  };
  m.customProgramCacheKey = () => 'skin4'; return m;
}


// ====================================================================================================
// Hair. Every hairstyle is a few hundred thin curved strips ("cards") that grow out of the scalp, follow
// a combing direction, lie on top of each other in layers and carry a picture of single strands.
// ====================================================================================================

// ---------- the strand picture ----------
// Eight kinds of lock side by side, roots at the bottom, tips at the top.
// r: light across a strand, g: a random number per strand, b: how deep it lies in the lock, a: coverage.
const COLS = 8, DENSE = [0, 1], OPEN = [2, 2], CUT = 3, LOOSE = 4, FINE = 5, WAVE = 6, COIL = 7;
let strandT;
function strands() {
  if (strandT) return strandT; const W = 1024, H = 512, cw = W / COLS, D = new Uint8Array(W * H * 4), r = rng(20);
  // one strand: x(t) in column pixels, from height v0 to v1, half as wide as w
  const put = (i, c, sh, id, dp) => { if (c <= .02) return; const o = i * 4, a = D[o + 3] / 255, n = c + a * (1 - c); D[o] = (sh * c + D[o] / 255 * a * (1 - c)) / n * 255; D[o + 1] = (id * c + D[o + 1] / 255 * a * (1 - c)) / n * 255; D[o + 2] = (dp * c + D[o + 2] / 255 * a * (1 - c)) / n * 255; D[o + 3] = n * 255; };
  const strand = (col, x, v0, v1, w, dp, sh = .72 + r() * .28) => {
    const id = r(), y0 = Math.max(0, v0 * H | 0), y1 = Math.min(H - 1, v1 * H | 0);
    for (let y = y0; y <= y1; y++) {
      const t = (y / H - v0) / (v1 - v0), hw = w * Math.min(1, .35 + t * 14) * Math.pow(Math.max(0, 1 - t), .28) + .12, cx = clamp(x(t, y / H), 3 + hw, cw - 4 - hw), a = Math.max(2, Math.ceil(cx - hw - 1)), b = Math.min(cw - 3, Math.floor(cx + hw + 1));
      for (let px = a; px <= b; px++) { const d = Math.abs(px - cx); put(y * W + col * cw + px, clamp(hw - d + .5, 0, 1), sh * (1 - .38 * Math.min(1, d / (hw + .3)) ** 2), id, dp); }
    }
  };
  // a lock: strands that start spread out and close up towards common tips
  const lock = (col, n, x0, x1, tips, wide, v1, wob, w, even = .3) => {
    const T = Array.from({ length: tips }, (_, i) => [lerp(x0, x1, (i + .25 + r() * .5) / tips), .8 + r() * .2]), G = Array.from({ length: 12 }, () => .62 + r() * .38);
    for (let i = 0; i < n; i++) { const k = i / n, a = lerp(x0, x1, r() < even ? r() : (r() + r() + r()) / 3), q = T[Math.min(tips - 1, Math.max(0, Math.floor((a - x0) / (x1 - x0) * tips + (r() - .5) * .8)))], off = r() + r() - 1, b = q[0] + off * (x1 - x0) / tips * wide * .5, p = r() * 9, f = 1.5 + r() * 3, m = wob * (.4 + r()), end = v1 * q[1] * (1 - .42 * Math.abs(off)) * (.72 + .28 * Math.pow(r(), .5)), up = .5 + r() * 1.1; strand(col, t => lerp(a, b, Math.pow(t, up)) + Math.sin(t * f + p) * m + Math.sin(t * 23 + p * 3) * .5, col < 2 ? (r() < .7 ? -.02 : r() * .06) : r() * r() * .11 - .02, end, w * (.7 + r() * .6), .25 + .75 * k, G[Math.min(11, Math.max(0, (a - x0) / (x1 - x0) * 12 | 0))] * (.8 + r() * .2)); }
  };
  lock(0, 270, 5, cw - 6, 5, .95, 1, 3, 1.1, .55); lock(1, 240, 5, cw - 6, 4, .85, 1, 5, 1.1, .45); lock(2, 120, 8, cw - 9, 3, .6, 1, 5, .95, .2); // cut hair: small pointed tufts, each its own length, so single hairs still show when the picture is small
  for (let i = 0; i < 26; i++) { const a = 10 + (i * 7 % 26 + r() * .9) / 26 * (cw - 24), v = r() * r() * .45 - .02, e = Math.min(1, v + .42 + r() * .5), b = a + (r() - .5) * 60, w = 3.2 + r() * 2.6, dp = .4 + .6 * i / 26; for (let j = 0; j < 7; j++) { const o = (j - 3) / 3 * w; strand(CUT, t => lerp(a + o, b + o * .15, t) + Math.sin(t * 3 + a) * 3, v + r() * .03, e * (1 - r() * .12), 1.25, dp); } } lock(LOOSE, 42, 8, cw - 10, 4, .6, 1, 9, .8, .4);
  for (let i = 0; i < 9; i++) { const a = 14 + r() * (cw - 28), b = a + (r() - .5) * 60, p = r() * 9, e = .55 + r() * .45; strand(FINE, t => lerp(a, b, t * t) + Math.sin(t * 5 + p) * 6, 0, e, .62, 1); }
  // a wavy lock: the strands share one wave
  for (let i = 0; i < 120; i++) { const a = lerp(28, cw - 29, r()), b = lerp(cw * .5, a, .45), p = (r() - .5) * .7, am = 17 + r() * 6, f = 21 + r() * 1.2; strand(WAVE, t => lerp(a, b, t) + Math.sin(t * f + p) * am * (.35 + .65 * Math.min(1, t * 4)), -.02, .84 + r() * .16, .9 + r() * .4, .25 + .75 * i / 120); }
  // coils: little springs seen from the side
  for (let i = 0; i < 26; i++) {
    const x0 = 20 + r() * (cw - 40), R = 7 + r() * 9, turns = 11 + r() * 7, p = r() * TAU, id = r(), sh = .7 + r() * .3, e = .8 + r() * .2, bend = (r() - .5) * 26, N = turns * R * 5 | 0, dp = .25 + .75 * i / 26;
    for (let k = 0; k < N; k++) { const t = k / N, a = p + t * turns * TAU, x = x0 + bend * t * t + Math.cos(a) * R * (1 - t * .25), y = t * e * H + Math.sin(a) * R * .75, X = x | 0, Y = y | 0, l = .62 + .38 * Math.sin(a + .8); if (Y < 1 || Y > H - 2 || X < 3 || X > cw - 5) continue; for (let u = -1; u <= 2; u++) for (let v = -1; v <= 2; v++) put((Y + v < 0 ? 0 : Math.min(H - 1, Y + v)) * W + COIL * cw + X + u, clamp(1.75 - Math.hypot(X + u - x, Y + v - y), 0, 1), sh * l, id, dp); }
  }
  // smaller copies: colours weighted by coverage, and every column keeps the share of strands it covers
  const mips = [{ data: D, width: W, height: H }], share = new Float32Array(COLS); for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x++) if (D[(y * W + x) * 4 + 3] > 127) share[x / cw | 0]++; share.forEach((v, i) => { share[i] = v / (H / 2 * cw); });
  for (let w = W, h = H, S = D; w > 1 || h > 1;) {
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), N = new Uint8Array(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { let a = 0, c0 = 0, c1 = 0, c2 = 0; for (let k = 0; k < 4; k++) { const o = (Math.min(h - 1, y * 2 + (k >> 1)) * w + Math.min(w - 1, x * 2 + (k & 1))) * 4, q = S[o + 3] + .01; a += q; c0 += S[o] * q; c1 += S[o + 1] * q; c2 += S[o + 2] * q; } const o = (y * nw + x) * 4; N[o] = c0 / a; N[o + 1] = c1 / a; N[o + 2] = c2 / a; N[o + 3] = a / 4; }
    mips.push({ data: N, width: nw, height: nh }); S = N; w = nw; h = nh;
  }
  for (const m of mips.slice(1)) { const w = m.width / COLS; if (w < 1) { for (let i = 3; i < m.data.length; i += 4) m.data[i] = Math.max(m.data[i], 150); continue; }
    for (let c = 0; c < COLS; c++) { const h = new Uint32Array(256); for (let y = 0; y < m.height; y++) for (let x = c * w; x < (c + 1) * w; x++) h[m.data[(y * m.width + x) * 4 + 3]]++; let n = 0, t = 255; const goal = share[c] * w * m.height; while (t > 1 && n + h[t] < goal) n += h[t--]; const k = 128 / Math.max(8, t); for (let y = 0; y < m.height; y++) for (let x = c * w; x < (c + 1) * w; x++) { const o = (y * m.width + x) * 4 + 3; m.data[o] = Math.min(255, m.data[o] * k); } } }
  const t = strandT = new THREE.DataTexture(D, W, H, THREE.RGBAFormat); t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
}

// ---------- how hair catches light ----------
// Light runs along a strand as two bands: a pale one off the surface and a coloured one from inside, further up the hair.
const HAIR_LIGHT = `
uniform float hJig; varying vec3 vHT; varying float vHR; vec3 hTan; float hId, hDeep, hAlong, hShade; vec3 hTint;
void RE_Direct_Hair(const in IncidentLight L, const in vec3 pos, const in vec3 N, const in vec3 V, const in vec3 ccN, const in PhysicalMaterial m, inout ReflectedLight r) {
  float nl = dot(N, L.direction), wrap = clamp((nl + .38) / 1.38, 0., 1.), sun = smoothstep(-.12, .55, nl), s = hId - .5; vec3 H = normalize(L.direction + V);
  float a = dot(normalize(hTan + N * (.05 + s * .26 + vHR * .1)), H), b = dot(normalize(hTan - N * (.16 - s * .3 + vHR * .1)), H);
  float A = pow(max(0., 1. - a * a), 46.), C = pow(max(0., 1. - b * b), 7.);
  float back = pow(clamp(dot(V, -L.direction), 0., 1.), 5.) * smoothstep(-.7, .1, nl);
  r.directDiffuse += L.color * m.diffuseColor * RECIPROCAL_PI * (wrap * wrap * .55 + wrap * .45 + back * .7);
  r.directSpecular += L.color * hDeep * hShade * sun * (A * vec3(.068, .063, .057) + C * hTint * .2);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Hair
`;
export function hairMaterial(col) {
  const m = new THREE.MeshStandardMaterial({ map: strands(), color: col, roughness: .42, envMapIntensity: .8, vertexColors: true, side: THREE.DoubleSide, alphaTest: .5 }); m.userData.hair = true;
  m.onBeforeCompile = s => {
    s.uniforms.hJig = JIG; s.vertexShader = 'attribute vec4 hdir; varying vec3 vHT; varying float vHR;\n' + s.vertexShader.replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
vec3 hT = hdir.xyz;
#ifdef USE_SKINNING
hT = (skinMatrix * vec4(hT, 0.)).xyz;
#endif
vHT = normalMatrix * hT; vHR = hdir.w;`);
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + HAIR_LIGHT)
      .replace('#include <map_fragment>', `vec4 hs = texture2D(map, vMapUv); float hCov = hs.a; hTan = normalize(vHT); hAlong = vMapUv.y; hId = hs.g; float hAo = clamp(vColor.r, 0., 1.); hShade = smoothstep(.45, .95, hAo); hDeep = hAo * mix(.35, 1., hs.b) * hs.r;
float hL = dot(diffuse, vec3(.3, .6, .1)); vec3 hBase = mix(diffuse, vec3(hL), mix(.34, .22, smoothstep(.1, .4, hL))); float hTone = (.84 + .32 * fract(hId * 7.3 + vHR * 3.)) * (.96 + .1 * vHR) * mix(.86, 1.1, smoothstep(0., .9, hAlong)); hTint = mix(diffuse, vec3(dot(diffuse, vec3(.3, .6, .1))), .45) + .008;
diffuseColor.rgb = mix(hBase, hBase * vec3(1.06, 1., .92), fract(hId * 13.7) * .5) * hTone * hs.r * mix(.5, 1., hs.b);`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= hAo;')
      .replace('#include <alphatest_fragment>', `float hw = max(fwidth(hCov), .002);
if (clamp((hCov - .5) / hw + .5, 0., 1.) <= (hJig > 0. ? .02 + .96 * fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * hJig, vec2(.06711056, .00583715)))) : .5)) discard;`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('getIBLRadiance( geometryViewDir, geometryNormal,', 'getIBLRadiance( geometryViewDir, normalize(mix(geometryNormal, geometryViewDir - hTan * dot(geometryViewDir, hTan), .5)),') + '\nradiance *= hDeep * hShade * (.16 + 5. * hTint);');
  };
  m.customProgramCacheKey = () => 'strands'; return m;
}

// ---------- hairlines ----------
// height of the hairline (above the middle of the head) going round from the forehead (0) to the nape (pi)
const LINE = [[0, .0735], [.28, .0738], [.52, .0755], [.72, .068], [.9, .047], [1.0, .034], [1.12, .025], [1.27, .008], [1.36, -.013], [1.44, .012], [1.62, .021], [1.84, .012], [1.98, -.018], [2.2, -.052], [2.5, -.072], [3.15, -.08]];
const LINE_F = [[0, .0755], [.3, .0750], [.55, .0725], [.75, .062], [.95, .041], [1.08, .028], [1.24, .012], [1.35, -.004], [1.44, .013], [1.62, .021], [1.84, .012], [1.98, -.016], [2.2, -.045], [2.5, -.064], [3.15, -.074]];
const line = (a, sex) => { const L = sex === 'f' ? LINE_F : LINE; let i = 0; while (i < L.length - 2 && L[i + 1][0] < a) i++; return lerp(L[i][1], L[i + 1][1], smooth(L[i][0], L[i + 1][0], a)); };

// ---------- small vector help ----------
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], along = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mixv = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const flat = (d, n) => along(d, n, -dot(d, n)); // the part of a direction that lies on the surface
const slope = (f, p, e = .003) => { const [x, y, z] = p, d = f(x, y, z); return [unit([f(x + e, y, z) - d, f(x, y + e, z) - d, f(x, y, z + e) - d]), d]; };

// ---------- strips ----------
class Strips {
  constructor(sex, face, lv) { this.sex = sex; this.face = face; this.lv = lv; this.pos = []; this.nor = []; this.uv = []; this.ao = []; this.dir = []; this.idx = []; this.H = headDist(sex); const B = bodyDist(sex); this.B = (x, y, z) => B(x, y + HEAD_O[1], z + HEAD_O[2]); }
  // pts: centre line, nrm: which way is out, w(t): width, ao(t): light, col: kind of lock
  strip(pts, nrm, w, ao, col, rnd, { v0 = 0, v1 = 1, round = .42, sag = 1 } = {}) {
    const n = pts.length, o = this.pos.length / 3, u0 = (col + .02) / COLS, u1 = (col + .98) / COLS, flip = rnd * 10 % 1 > .5;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), T = unit(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])), N = nrm[i], S = unit(cross(T, N)), hw = w(t) / 2, k = ao(t), e = sag * hw * hw * 5;
      for (const s of [-1, 1]) { const p = along(along(pts[i], S, s * hw), N, -e), m = unit(along(N, S, s * round)); this.pos.push(...p); this.nor.push(...m); this.uv.push((s < 0) !== flip ? u0 : u1, lerp(v0, v1, t)); this.ao.push(k); this.dir.push(...T, rnd); }
      if (i) { const q = o + i * 2; this.idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
    }
  }
  // Let one lock grow. dir(p, t, d): where it wants to go; off(t): height over the skin; hug(t): 1 lies on the head, 0 only keeps out of it.
  grow(p, L, n, dir, off, hug, body = 0) {
    const pts = [], nrm = [], st = L / n; let [g] = slope(this.H, p), d = null; pts.push(along(p, g, off(0) - .0006)); nrm.push(g); p = pts[0];
    for (let k = 1; k <= n; k++) {
      const t = k / n, want = dir(p, t, d, g), h = hug(t, p), v = unit(want); d = d ? unit(mixv(d, v, .72)) : v; p = along(p, d, st);
      for (let j = 0; j < 2; j++) { const [q, s] = slope(this.H, p), w = off(t, p); g = q; if (s < w) p = along(p, q, w - s); else if (h > 0) p = along(p, q, (w - s) * h); }
      if (body && p[1] < -.09) { const [q, s] = slope(this.B, p, .006); if (s < body) { p = along(p, q, Math.min(.03, body - s)); g = unit(mixv(g, q, .5)); } }
      const far = this.H(...p); if (far > .03) g = unit([p[0], 0, p[2] + .012]); d = unit(sub(p, pts[pts.length - 1])); pts.push(p); nrm.push(g);
    }
    return { pts, nrm };
  }
  done(weigh) {
    const n = this.pos.length / 3, g = new THREE.BufferGeometry(), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), col = new Uint8Array(n * 4), P = Float32Array.from(this.pos), N = new Int8Array(n * 4), D = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const y = P[i * 3 + 1], [b, w] = weigh(P[i * 3], y, P[i * 3 + 2]); for (let j = 0; j < 4; j++) { si[i * 4 + j] = b[j] || 0; sw[i * 4 + j] = w[j] || 0; } shapeFace(P, i * 3, this.sex, this.face); const c = Math.round(clamp(this.ao[i], 0, 1) * 255); col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = c; col[i * 4 + 3] = 255;
      for (let j = 0; j < 3; j++) { P[i * 3 + j] += HEAD_O[j]; N[i * 4 + j] = this.nor[i * 3 + j] * 127; D[i * 4 + j] = this.dir[i * 4 + j] * 127; } D[i * 4 + 3] = this.dir[i * 4 + 3] * 127;
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('hdir', new THREE.BufferAttribute(D, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? Uint32Array.from(this.idx) : Uint16Array.from(this.idx), 1)); return g;
  }
}
// hair on the skull moves with the head, long hair rests on the shoulders and only partly follows
const hairWeights = (x, y) => { const a = smooth(-.25, -.075, y), b = smooth(-.13, -.2, y); return [[4, 3, 2, 0], [a, (1 - a) * (1 - b), (1 - a) * b, 0]]; };

// Evenly spread points on the scalp inside the hairline: Fibonacci directions pushed out to the skin.
const MID = [0, .028, -.012], seeds = new Map();
function scalp(H, sex, n, seed) {
  const key = sex + n + '.' + seed; if (seeds.has(key)) return seeds.get(key); const out = [], r = rng(seed * 101 + n), g = Math.PI * (3 - Math.sqrt(5)), N = Math.round(n * 1.92);
  for (let i = 0; i < N; i++) {
    const cy = clamp(1 - (i + .5 + (r() - .5) * .8) / N * 1.93, -.94, .9999), q = Math.sqrt(1 - cy * cy), f = i * g + (r() - .5) * .12, d = [Math.sin(f) * q, cy, Math.cos(f) * q]; let R = .115; for (let k = 0; k < 7; k++) { const p = along(MID, d, R); R -= H(...p) * .97; }
    const p = along(MID, d, R), a = Math.atan2(Math.abs(p[0]), p[2] + .005), up = p[1] - line(a, sex) + (r() - .5) * .007; if (up < 0) continue; out.push({ p, a, up, i });
  }
  seeds.set(key, out); return out;
}

// ---------- hairstyles ----------
const CROWN = [.006, .108, -.052], top = y => smooth(.045, .098, y);
const LV = { n: [.12, .34, 1], w: [2.6, 1.62, 1], s: [.45, .66, 1] }; // how many locks, how wide and how finely bent: far, near, close up
class Hair extends Strips {
  constructor(sex, face, lv, hat, seed) { super(sex, face, lv); this.hat = hat; this.r = rng(seed); this.seed = seed; }
  // height over the skin, pressed flat where a hat sits on it
  press(off) { return !this.hat ? off : (t, p) => { const o = off(t, p); return p ? Math.min(o, lerp(.06, .0085, smooth(-.02, .04, p[1]))) : o; }; }
  lock(root, o) {
    const { L, dir, off, hug = 1, w, col = 0, ao = [.6, 1], seg = 4, body = 0, wave, v0 = 0, v1 = 1, round, tip = .6, twist = 0, edge = 1 } = o, r = this.r, rnd = r(), n = Math.max(this.lv && seg > 1 ? 2 : 1, Math.round(seg * LV.s[this.lv])), W = w * LV.w[this.lv];
    const rim = root.up === undefined ? 1 : smooth(.001, .02, Math.min(root.up, this.px === undefined || root.p[2] < -.055 ? 1 : Math.abs(root.p[0] - this.px) + .003)), kind = rim < .55 && this.lv && (col < 2) ? pick(r, [2, CUT, LOOSE]) : col, g = this.grow(root.p, L * lerp(edge, 1, rim), n, (p, t, d, g) => dir(p, t, d, g, root), this.press(typeof off === 'function' ? off : () => off), typeof hug === 'function' ? hug : () => hug, body);
    if (this.hat && g.pts.some(q => q[1] > .072 - W * .9)) return; if (wave) this.wave(g, ...wave); if (twist) g.nrm.forEach((m, i) => { const d = unit(sub(g.pts[Math.min(n, i + 1)], g.pts[Math.max(0, i - 1)])); g.nrm[i] = unit(along(m, cross(m, d), twist)); });
    const a0 = lerp(Math.max(ao[0], ao[1] * .86), ao[0], rim); this.strip(g.pts, g.nrm, t => W * lerp(.6, 1, rim) * lerp(1, tip, smooth(.45, 1, t)) * lerp(lerp(.4, .7, rim), 1, smooth(0, .3, t)), t => lerp(a0, ao[1], smooth(0, .35, t)), kind, rnd, { v0, v1, round });
  }
  // a lock swings from side to side (amp), so many turns, starting at ph
  wave({ pts, nrm }, amp, turns, ph, from = .12) { const n = pts.length - 1, S = pts.map((p, i) => unit(cross(unit(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])), nrm[i]))); pts.forEach((p, i) => { const t = i / n, k = amp * smooth(from, from + .3, t), a = t * turns * TAU + ph; pts[i] = along(along(p, S[i], Math.sin(a) * k), nrm[i], (Math.cos(a) * .5 + .5) * k); }); }
  // a layer of locks all over the scalp (or where keep says so)
  cover(n, make, keep, off = 0) { const N = Math.round(n * LV.n[this.lv]); for (const q of scalp(this.H, this.sex, N, this.seed + off)) { if (this.hat && q.p[1] > .068) continue; if (keep && !keep(q, this.r)) continue; const o = make(q, this.r); if (o) this.lock(q, o); } }
  // a close, dark layer that hides the skin under thin places
  under(n, dir, L = .036, keep = q => q.up > .008) { this.cover(n, (q, r) => ({ edge: .5, L: L * (.8 + r() * .4), dir, off: (t => .0012 + .0022 * t), w: .021, col: pick(r, DENSE), ao: [.34, .52], seg: 3, tip: .9 }), keep, 3); }
  // short fine hairs that soften the hairline
  baby(n, dir, L = .014, back = true) { if (this.lv) this.cover(n * (this.lv === 2 ? 1 : 1.2), (q, r) => { const k = [(r() - .5) * .8, (r() - .5) * .8, 0]; return { L: L * (.6 + r() * .9), dir: (p, t, d, g) => along(unit(dir(p, t, d, g, q)), k, .8), off: .0011, w: .014, col: r() < .7 ? FINE : LOOSE, ao: [.85, .95], seg: 2, v0: .0, v1: .8 }; }, q => q.up < .0085 && (q.a < (back ? 1.36 : .8) || back && q.a > 1.9), 7); }
  // the first rows along the forehead and the temples, for hair that is combed away from the face
  front(n, go, L, off, o = {}) { const at = skinAt(this.sex), N = this.count(n); if (this.lv) for (let i = 0; i < N; i++) { const a = ((i + this.r()) / N * 2 - 1) * (o.to || 1.12), b = Math.abs(a), up = -.0018 + this.r() * .0075, q = at(UF(a) - .5, line(b, this.sex) + up); if (!q || (this.hat && q.p[1] > .068)) continue; const z = this.r(); this.lock({ p: q.p, a: b, up: .02 }, { L: L(q.p, z) * (.7 + this.r() * .4), dir: mess(go, .16, this.r), off: off(q.p, z), w: .0105, col: pick(this.r, [1, 2, 2, LOOSE]), ao: [.8, .86 + z * .14], seg: 4, tip: .7 }); } }
  // a row of locks on both sides of a parting, so no bare strip is left
  part(px, go, L, o = {}) { const n = this.count(o.n || 26); for (const s of [1, -1]) for (let i = 0; i < n; i++) { const z = lerp(.072, o.back ?? -.05, (i + this.r() * .8) / n); let R = .115; const d = unit([px + s * .0012 - MID[0], .1, z - MID[2]]); let p; for (let k = 0; k < 7; k++) { p = along(MID, d, R); R -= this.H(...p) * .97; } p = along(MID, d, R); const a = Math.atan2(Math.abs(p[0]), p[2] + .005), up = p[1] - line(a, this.sex); if (up < .001 || (this.hat && p[1] > .068)) continue; const z1 = this.r(); this.lock({ p, a, up }, { L: L(s) * (.8 + this.r() * .35), dir: mess(go, .12, this.r), off: o.off ? o.off(s, z1) : t => .0016 + (.004 + .006 * z1) * smooth(0, .3, t), hug: o.hug ?? .95, w: .0125, col: pick(this.r, [1, 2, 2]), ao: [.7, .9 + .1 * z1], seg: o.seg || 6, body: o.body, tip: o.tip, wave: o.wave && o.wave(z1) }); } }
  // a strip along any curve: at(t) gives [middle, out]
  tube(at, n, w, col, ao, o = {}) { const N = Math.max(3, Math.round(n * LV.s[this.lv])), pts = [], nrm = []; for (let i = 0; i <= N; i++) { const [p, g] = at(i / N); pts.push(p); nrm.push(unit(g)); } this.strip(pts, nrm, t => w * LV.w[this.lv] ** .6 * (o.taper ? o.taper(t) : 1), typeof ao === 'function' ? ao : () => ao, col, this.r(), o); }
  // the place on the skull behind which p lies, and how far out from there
  seat(p, out) { const d = unit(sub(p, MID)); let R = .115; for (let k = 0; k < 9; k++) R -= this.H(...along(MID, d, R)) * .97; const q = along(MID, d, R); return along(q, slope(this.H, q)[0], out); }
  shape(pts, R) { this.solid.at0 ??= this.pos.length / 3; this.solid.push({ pts, R: pts.map((_, i) => R(i / (pts.length - 1))) }); }
  count(n) { return Math.max(4, Math.round(n * [.2, .45, 1][this.lv])); }
  clear(p, r) { for (let k = 0; k < 3; k++) { const [q, s] = slope(this.B, p, .006); if (s < r) p = along(p, q, r - s); const [q2, s2] = slope(this.H, p); if (s2 < r) p = along(p, q2, r - s2); } return p; }
}
const pick = (r, a) => a[r() * a.length | 0];
// combing directions, always along the skin: dir(place, how far along, last direction, out, root)
const swirl = (p, t, d, g) => { const v = unit(flat(along(sub(p, CROWN), [0, -1, 0], .03), g)), k = smooth(-.02, .03, p[2]) * smooth(.080, .058, p[1]); return k ? unit(mixv(v, unit(flat([0, -1, -.75], g)), k)) : v; }; // at the temples hair grows down and back, never over the face
const mess = (dir, k, r) => { const s = [r() - .5, r() - .5, r() - .5]; return (p, t, d, g, q) => along(unit(dir(p, t, d, g, q)), s, k * (.4 + t)); };
const lift = (dir, k) => (p, t, d, g, q) => along(unit(dir(p, t, d, g, q)), g, typeof k === 'function' ? k(t, q) : k);
const parted = (px, back = .4) => (p, t, d, g, q) => { const s = q.p[0] > px ? 1 : -1, k = top(p[1]), f = smooth(.035, .07, p[2]) * smooth(.05, .068, p[1]), low = smooth(.0, -.05, p[1]); return along([0, 0, 0], unit(mixv(flat([s * lerp(.12, 1, k), -lerp(1, .3, k) * (1 - f), -lerp(.12, back, smooth(-.03, .06, p[1])) - f * .5], g), [s * .03, -1, 0], low)), 1); };
const backward = (p, t, d, g) => { const k = smooth(-.03, -.085, p[2]); return flat([p[0] * lerp(0, -3, smooth(-.02, -.06, p[2])), -lerp(.16, 1, k) - .3 * smooth(.02, -.03, p[1]), -lerp(1, .4, k)], g); };
const towards = c => (p, t, d, g) => flat(sub(c, p), g);
// how long a lock has to be to end at height e
const reach = (q, e) => { const y = q.p[1]; return y > .028 ? .098 * Math.asin(Math.min(1, (y - .028) / .092)) + .028 - e : y - e; };
const ANY = [0, 1, 2, 2];

// the shapes gathered hair makes
function tail(h, C, n, R, o = {}) { // locks hanging in a bundle along the curve C(t); R(t): how thick
  if (h.solid) { h.shape([0, .2, .5, .8, 1].map(t => C(t)), t => R(t) * lerp(1, .5, smooth(.8, 1, t))); return; }
  const N = h.count(n); for (let i = 0; i < N; i++) { const a = i * 2.39996 + h.r() * .3, k = Math.sqrt((i + .5) / N), b = h.r() * .5 - .25, end = 1 - h.r() * .16; h.tube(t0 => { const t = t0 * end, c = C(t), T = unit(sub(C(Math.min(1, t + .03)), C(Math.max(0, t - .03)))), u = unit(cross(T, [0, 0, 1])), v = cross(u, T), e = a + b * t + (o.curl ? Math.sin(t * o.curl * TAU + b * 6) * .5 : 0), q = along(along([0, 0, 0], u, Math.cos(e)), v, Math.sin(e)), rr = R(t) * k * (1 + (o.curl ? .25 * Math.sin(t * o.curl * TAU + b * 8) : 0)); return [along(c, q, rr), along(q, [0, 0, -1], .12)]; }, o.seg || 10, o.w || .017, k > .72 ? pick(h.r, OPEN) : pick(h.r, DENSE), t => lerp(.4, 1, k) * lerp(.7, 1, smooth(0, .2, t)), { taper: t => lerp(1, .55, smooth(.6, 1, t)) }); }
}
function coil(h, c, R, axis, n) { // a wound-up bun: strands circle round the axis while they climb over a ball
  if (h.solid) { h.shape([-1, -.4, .45, 1].map(k => along(c, unit(axis), R * k)), t => R * Math.sqrt(Math.max(.02, 1 - (t * 2 - 1) ** 2))); return; }
  const A = unit(axis), U = unit(cross(A, [0, 1, .3])), V = cross(A, U), N = h.count(n); for (let i = 0; i < N; i++) { const f = i / N, b = lerp(-.75, 1.35, f) + (h.r() - .5) * .22, a = h.r() * TAU, sweep = 2.1 + h.r() * .8, up = .32 + h.r() * .2, k = 1 - .14 * h.r(); h.tube(t => { const e = a + t * sweep, l = b + (t - .5) * up, q = along(along(along([0, 0, 0], U, Math.cos(e) * Math.cos(l)), V, Math.sin(e) * Math.cos(l)), A, Math.sin(l)); return [along(c, q, R * k * (1 - .1 * smooth(1, 1.5, l))), q]; }, 8, .0145, pick(h.r, [0, 1, 2]), t => lerp(.55, 1, (k - .86) / .14) * lerp(.8, 1, Math.sin(t * Math.PI)), { round: .6 }); }
}
function plait(h, C, L, R, turns) { // three strands crossing over
  if (h.solid) { h.shape([0, .25, .5, .75, 1].map(t => C(t)), t => R * 1.6 * lerp(1, .6, t)); return; } const per = [2, 3, 5][h.lv], N = Math.max(8, Math.round(turns * [1.7, 4, 7][h.lv])); for (let k = 0; k < 3; k++) for (let i = 0; i < per; i++) { const e = (i + .5) / per * TAU, pts = [], nrm = []; for (let j = 0; j <= N; j++) { const t = j / N, r = R * lerp(1, .55, t), c = C(t), T = unit(sub(C(Math.min(1, t + .02)), C(Math.max(0, t - .02)))), g = h.outside(c, T), S = unit(cross(T, g)), a = t * turns * TAU / 2 + k * TAU / 3, m = along(along(c, S, Math.sin(a) * r * 1.05), g, Math.sin(a * 2) * r * .52), q = along(along([0, 0, 0], S, Math.cos(e)), g, Math.sin(e)); pts.push(along(m, q, r * .62)); nrm.push(unit(q)); } h.strip(pts, nrm, t => R * [2.4, 1.5, 1.05][h.lv] * lerp(1, .55, t), t => .62 + .38 * Math.abs(Math.sin(t * turns * TAU / 2 + k * TAU / 3)), pick(h.r, DENSE), h.r(), { round: .5, v1: .75 }); }
}
Hair.prototype.outside = function (c, T) { const [q] = slope(this.B, c, .008); return unit(flat(q, T)); };

const SOFT = [2, CUT, CUT, CUT, CUT, CUT, LOOSE], sides = (h, n, L, w = .0102) => h.cover(n * 2.6, (q, r) => ({ L: L * (.7 + r() * .55), dir: mess(swirl, .4, r), off: t => .001 + t * .003, w, col: pick(r, SOFT), ao: [.8, .92 + r() * .08], seg: 1, edge: .4 }), (q, r) => q.p[1] < .062 + r() * .012, 2);
const STYLE = {
  crop(h) { h.under(210, swirl, .02, q => q.up > .026); h.cover(2500, (q, r) => { const k = top(q.p[1]); return { L: lerp(.0105, .02, k) * (.7 + r() * .6), dir: lift(mess(swirl, .6, r), .25 * k), off: t => .001 + t * lerp(.0026, .0068, k), w: .0100, col: pick(r, SOFT), ao: [.82, .92 + r() * .08], seg: 1, edge: .45 }; }); h.baby(220, swirl, .008); },
  fade(h) {
    h.under(120, swirl, .02, q => q.p[1] > .05); h.cover(900, (q, r) => ({ L: .0055 + .0075 * smooth(-.01, .06, q.p[1]), dir: mess(swirl, .5, r), off: t => .0007 + t * .0014, w: .0085, col: CUT, ao: [.85, .95], seg: 1, edge: .6 }), (q, r) => q.p[1] < .07 && q.p[1] > .0 + r() * .03, 2);
    const go = (p, t, d, g) => flat([.12, 0, 1], g); h.cover(760, (q, r) => ({ L: .036 * (.65 + r() * .6), dir: lift(mess(go, 1.1, r), .45), off: t => .003 + t * (.009 + .009 * r()), hug: .75, w: .0115, col: pick(r, ANY), ao: [.66, .9 + r() * .1], seg: 3, edge: .55 }), (q, r) => q.p[1] > .056 + r() * .012, 1); h.baby(200, go, .012, false);
  },
  short(h) {
    h.under(190, swirl, .03); sides(h, 420, .019); const go = (p, t, d, g) => { const k = top(p[1]); return along(swirl(p, t, d, g), flat([-.55, 0, .35], g), .8 * k); };
    h.cover(640, (q, r) => { const k = top(q.p[1]), z = r(); return { L: lerp(.026, .05, k) * (.7 + r() * .55), dir: lift(mess(go, .7, r), .3 * k), off: t => .003 + t * lerp(.005, .011 + .009 * z, k), hug: .85, w: .0118, col: pick(r, ANY), ao: [.64, .88 + r() * .12], seg: 3, edge: .62 }; }, (q, r) => q.p[1] > .045 + r() * .016, 1); h.baby(200, go, .012);
  },
  side(h) {
    const px = h.px = .032, go = parted(px, .5); h.under(180, go, .036, q => q.up > .012 && (q.p[2] < -.05 || Math.abs(q.p[0] - px) > .013)); sides(h, 430, .021);
    h.cover(560, (q, r) => { const far = q.p[0] < px, f = smooth(-.03, .06, q.p[2]), z = r(), up = (far ? .0125 : .0065) * (.55 + .45 * f) * (.75 + .35 * z); return { L: (far ? .092 : .052) * (.75 + r() * .4), dir: lift(mess(go, .28, r), (t => far ? .7 * f * smooth(.35, 0, t) : .1)), off: t => .0025 + up * smooth(0, .4, t) * lerp(1, .55, smooth(.6, 1, t)), hug: .9, w: .0135, col: pick(r, ANY), ao: [.55, .86 + r() * .14], seg: 6, edge: q.p[2] > .03 ? .9 : .5 }; }, (q, r) => q.p[1] > .05 + r() * .015, 1); h.part(px, go, s => s < 0 ? .085 : .05, { off: (s, z) => t => .0018 + (s < 0 ? .010 : .0055) * (.6 + .4 * z) * smooth(0, .4, t) }); h.front(60, go, () => .045, (p, z) => t => .0014 + .006 * (.4 + .6 * z) * smooth(0, .5, t)); h.baby(200, go, .013);
  },
  quiff(h) {
    h.under(180, backward, .034); sides(h, 430, .016); const go = (p, t, d, g) => flat([p[0] * -1.5, 0, -1], g);
    h.cover(600, (q, r) => { const f = smooth(-.03, .065, q.p[2]) * smooth(.072, .034, Math.abs(q.p[0])), z = r(), up = lerp(.006, .027, f) * (.55 + .45 * z); return { L: lerp(.045, .078, f) * (.75 + r() * .4), dir: lift(mess(go, .35, r), t => lerp(.3, 1.5, f) * smooth(.75, .1, t)), off: t => .0025 + up * Math.pow(smooth(0, .62, t), .8) * lerp(1, .8, smooth(.7, 1, t)), hug: .8, w: .0132, col: pick(r, ANY), ao: [.5, .84 + r() * .16], seg: 6 }; }, (q, r) => q.p[1] > .055 + r() * .014, 1); h.front(70, go, () => .05, (p, z) => { const f = smooth(.072, .034, Math.abs(p[0])); return t => .0012 + lerp(.003, .017, f) * (.6 + .4 * z) * smooth(0, .7, t); }); h.baby(160, go, .012);
  },
  slick(h) { h.under(170, backward, .04, q => q.up > .022); h.cover(560, (q, r) => { const n = smooth(-.02, -.07, q.p[1]), z = r(), ear = smooth(.05, .02, q.p[1]) * smooth(1.7, 1.5, q.a) * smooth(.9, 1.1, q.a); return { L: lerp(lerp(.105, .02, n), .02, ear) * (.7 + r() * .4), dir: mess(backward, .1, r), off: t => .002 + .0065 * z * smooth(0, .3, t) + .003 * smooth(.02, .08, q.p[2]) * smooth(0, .3, t), w: .0125, col: pick(r, [0, 1, 1, 2]), ao: [.6, .8 + z * .2], seg: 5, tip: .75 }; }, null, 1); h.front(90, backward, () => .055, (p, z) => t => .0012 + .0055 * z * smooth(0, .5, t)); h.baby(130, backward, .013); },
  curly(h) {
    h.under(190, swirl, .03); const go = (p, t, d, g) => along(swirl(p, t, d, g), [0, -.45, 0], .6);
    h.cover(330, (q, r) => { const k = top(q.p[1]), z = r(), face = smooth(.03, .012, q.up) * smooth(1.1, .8, q.a); if (face > .55) return null; return { L: lerp(lerp(.05, .078, k), .034, face) * (.75 + r() * .5), dir: lift(mess((p, t, d, g) => along(unit(go(p, t, d, g)), unit(flat([p[0] * 3, 1, .1], g)), face * 1.7), .9, r), t => 1.0 * smooth(.5, 0, t) + face * .5), off: t => .004 + lerp(.011, .023, k) * (.45 + .55 * z) * smooth(0, .4, t), hug: .6, w: .0125, col: pick(r, [WAVE, WAVE, WAVE, 2, 2]), ao: [.42, .66 + z * .34], seg: 9, wave: [lerp(.0035, .006, smooth(0, .03, q.up)), 1.8 + r() * 1.2, r() * TAU, 0], round: .7, edge: .42 }; }, null, 1); h.cover(300, (q, r) => ({ L: .020 + r() * .012, dir: lift(mess((p, t, d, g) => flat([p[0] * 2, .6, -.4], g), 1.4, r), .5), off: t => .002 + .009 * t, hug: .6, w: .014, col: WAVE, ao: [.6, .9], seg: 4, round: .6, wave: [.003, 1, r() * TAU, 0], v1: .6 }), q => q.up < .024, 5); h.baby(150, go, .014);
  },
  afro(h) {
    h.under(260, swirl, .03); for (const [n, a, b, s, k] of [[300, .006, .014, .5, 0], [380, .014, .026, .7, .5], [430, .024, .036, .9, 1]]) h.cover(n, (q, r) => { const y = smooth(-.07, .0, q.p[1]), c = [r() - .5, r() - .5, r() - .5]; return { L: .026 + r() * .012, dir: (p, t, d, g) => along(flat(c, g), g, .55 * k), off: t => (lerp(a, b, r()) + .008 * t * k) * lerp(.35, 1, y), hug: .8, w: .019, edge: .35, col: COIL, ao: [lerp(.42, .82, k), lerp(.55, 1, k)], seg: 2, round: .55, twist: (r() - .5) * .8, tip: .95 }; }, null, 4 + k * 4); h.baby(150, swirl, .01);
  },
  bob(h) {
    const px = .024, go0 = parted(px, .3), go = (p, t, d, g, q) => { const v = unit(go0(p, t, d, g, q)), i = smooth(-.055, -.09, p[1]); return along(v, [-p[0], 0, -p[2] - .02], i * 7); };
    this.drape(h, go, px, -.088, { body: 0, vol: .012, bob: 1 });
  },
  long(h) { this.drape(h, parted(.02, .42), .02, -.32, { body: .016, vol: .010 }); },
  wavy(h) { this.drape(h, parted(.036, .3), .036, -.29, { body: .017, vol: .014, wave: .0078 }); },
  // straight or wavy hair that falls from a parting
  drape(h, go, px, end, { body, vol, wave, bob }) {
    h.px = px; const S = bob ? 7 : wave ? 10 : 9, hug = (t, p) => .85 * smooth(-.02, .035, p ? p[1] : .1), off = (z, q) => t => .0025 + (.003 + vol * z) * smooth(0, .16, t) + (bob ? .004 : 0) * t, dir = (p, t, d, g, q) => { const v = go(p, t, d, g, q), k = bob ? 0 : smooth(-.03, -.13, p[1]), front = q.p[2] > (q.p[1] > .06 ? .012 : -.004); return k ? along(v, [p[0] * -3.5, 0, front ? .75 : -.6], k * (p[1] < -.19 ? .35 : .8)) : v; };
    h.under(110, go, .045, q => q.up > .02 && (q.p[2] < -.05 || Math.abs(q.p[0] - px) > .014)); const pass = (n, z0, z1, w, cols, ao, k, off0 = 0) => h.cover(n, (q, r) => { const z = lerp(z0, z1, r()), e = end + (r() - .5) * (bob ? .016 : .07) - (q.p[2] < -.02 ? (bob ? -.006 : .025) : 0), L = reach(q, e) * (bob ? 1.0 : 1.05); if (L < .02) return null; return { L, dir: mess(dir, k, r), off: off(z, q), hug, w, col: pick(r, cols), ao, seg: Math.max(3, Math.round(S * clamp(L / (bob ? .19 : .4), .35, 1))), body: body + z * .012, wave: wave && [wave * (.7 + r() * .5), L / .105, q.a * 2.2 + z * 1.5 + (q.p[0] > px ? 0 : 1.2)], tip: bob ? .85 : .6, round: .5 }; }, null, off0);
    pass(bob ? 120 : 92, 0, .3, .024, DENSE, [.36, .5], .06, 1); pass(bob ? 125 : wave ? 92 : 104, .3, .7, .0185, wave ? [0, 1, WAVE] : [0, 1, 2], [.5, .78], .1, 2); pass(bob ? 120 : wave ? 94 : 106, .7, 1, wave ? .018 : .016, wave ? [WAVE, 1, 2] : [1, 2, 2], [.62, 1], .13, 5); if (h.lv) pass(34, .85, 1.12, .013, [LOOSE, FINE], [.8, 1], .2, 6); h.part(px, dir, () => bob ? .17 : .16, { n: 20, hug, seg: 7, off: (s, z) => t => .0016 + (.003 + .005 * z) * smooth(0, .3, t) + (vol * .5 * z) * smooth(.3, .7, t), wave: wave && (z => [wave * .7, 1.5, z * 2]), tip: .8 }); h.front(70, go, () => .06, (p, z) => t => .0014 + .005 * (.3 + .7 * z) * smooth(0, .5, t)); h.baby(120, go, .02);
  },
  // everything combed to one point
  gather(h, tie, vol = .005, n = 400) { const aim = towards(tie), go = (p, t, d, g) => { const f = smooth(-.01, .06, p[2]) * smooth(.0, .04, p[1]); return along(unit(aim(p, t, d, g)), unit(flat([p[0] * 2, .25, -1], g)), f * 1.4); }, D = q => len(sub(tie, q.p)); h.under(170, go, .036, q => q.up > .022); h.cover(n, (q, r) => { const z = r(), ear = smooth(.03, .012, q.p[1]) * smooth(1.6, 1.45, q.a), L = Math.min(lerp(1, .016, ear), D(q) * (1.06 + .25 * smooth(.05, .16, D(q)))); if (L < .012) return null; return { L, dir: mess(go, .1, r), off: t => .002 + vol * (.35 + .65 * z) * Math.sin(Math.min(1, t * 1.15) * Math.PI * .86), w: .013, col: pick(r, [0, 1, 1, 2]), ao: [.62, .8 + z * .2], seg: Math.max(3, Math.round(7 * clamp(L / .2, .35, 1))), tip: .55 }; }, null, 1); h.front(90, go, () => .06, (p, z) => t => .0012 + .005 * z * smooth(0, .5, t)); h.baby(150, go, .016); if (h.lv) h.cover(40, (q, r) => ({ L: .03 + r() * .03, dir: mess(go, .9, r), off: t => .004 + .008 * t, w: .013, col: FINE, ao: [.9, 1], seg: 3 }), null, 6); },
  bun(h) { const at = h.hat ? [0, -.03, -.112] : [0, .082, -.100], c = h.seat(at, .021); this.gather(h, h.seat(at, .006)); coil(h, c, .033, h.hat ? [0, -.2, -1] : [0, .55, -1], 95); },
  pony(h) { const at = h.hat ? [0, .0, -.11] : [0, .062, -.105], a = h.seat(at, .002), k = h.seat(at, .016), y = a[1], z = k[2]; this.gather(h, h.seat(at, .006)); const P = [a, [0, y + .016, z - .020], [0, y - .06, z - .046], [0, y - .16, z - .040], [0, y - .27, z - .026]], C = t => h.lv === 9 ? a : bez(P, t); tail(h, C, 76, t => lerp(.013, .027, smooth(0, .3, t)) * lerp(1, .5, smooth(.55, 1, t)), { seg: 11, w: .0165 }); h.tube(t => { const e = t * TAU, q = [Math.cos(e), Math.sin(e) * .9, -.3]; return [along(k, q, .0145), q]; }, 10, .013, 0, .5, {}); if (h.lv) h.tube(t => { const e = t * TAU, q = [Math.cos(e), Math.sin(e) * .9, -.3]; return [along(h.seat(at, .010), q, .0155), q]; }, 10, .013, 1, .62, {}); },
  updo(h) {
    const c = h.seat([0, -.024, -.113], .013); this.gather(h, h.seat([0, -.02, -.11], .006), .009); for (const [x, y, z, R, ax] of [[-.019, .004, 0, .0225, [-.5, .3, -1]], [.019, .0, 0, .0225, [.5, .2, -1]], [0, -.018, .002, .0235, [0, -.5, -1]]]) coil(h, [c[0] + x, c[1] + y, c[2] + z], R, ax, 38);
    if (!h.hat) for (const s of [-1, 1]) for (let i = 0; i < h.count(7); i++) { const q0 = [s * .066, .036 + h.r() * .01, .042 + h.r() * .008]; h.lock({ p: q0 }, { L: .115 + h.r() * .04, dir: (p, t, d, g) => along([0, -1, .05], g, .12 * smooth(.3, 0, t)), off: .003, hug: 0, w: .0085, col: pick(h.r, [LOOSE, LOOSE, FINE, 2]), ao: [.85, 1], seg: 9, wave: [.0042, 1.6, s * 1.2 + i * .3, .3] }); }
  },
  braid(h) {
    const tie = [.028, -.058, -.066]; this.gather(h, tie, .007, 320); const P = [[.03, -.062, -.08], [.072, -.105, -.052], [.092, -.15, .012], [.082, -.22, .075], [.074, -.33, .095]].map(p => h.clear(p, .021)), C = t => h.clear(bez(P, t), .0195), memo = new Map(), M = t => { const k = Math.round(t * 400); if (!memo.has(k)) memo.set(k, C(k / 400)); return memo.get(k); };
    plait(h, M, 0, .0165, 11); tail(h, t => { const a = M(.95), T = unit(sub(M(1), M(.95))); return along(a, T, t * .085); }, 26, t => lerp(.007, .012, smooth(.2, .5, t)) * lerp(1, .4, smooth(.6, 1, t)), { seg: 5, w: .0125 });
  },
};
// a smooth curve through points
const bez = (P, t) => { const n = P.length - 1, f = clamp(t, 0, 1) * n, i = Math.min(n - 1, f | 0), k = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; return [0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k * k * k)); };
export const HAIR_STYLES = ['crop', 'fade', 'short', 'side', 'quiff', 'slick', 'curly', 'afro', 'bob', 'long', 'wavy', 'bun', 'pony', 'updo', 'braid'];

const hairs = new Map();
export function hairGeometry(style, lv, hat = false, sex = 'm', face = 0) {
  if (!HAIR_STYLES.includes(style)) return null; face = (face || 0) % HEADS; const key = [style, lv, sex, face, hat ? 1 : 0].join(); if (hairs.has(key)) return hairs.get(key);
  const h = new Hair(sex, face, lv, hat, 11 + HAIR_STYLES.indexOf(style)); STYLE[style](h); const g = h.done(hairWeights); hairs.set(key, g); return g;
}


// ---------- beards ----------
// Where a beard grows (0 to 1), by angle round the head and height.
const bearded = (a, y, jitter = 0) => {
  const up = lerp(-.062, -.004, smooth(.5, 1.32, a)) + jitter, du = Math.abs(UF(a) - .5); const low = lerp(-.122, -.060, smooth(.55, 1.4, a)); let k = smooth(up + .006, up - .012, y) * smooth(low - .007, low + .009, y) * smooth(1.66, 1.42, a);
  if (y > -.0735 && y < -.0515) k *= smooth(.055, .078, du); if (y > -.054 && y < -.0385 && du < .062) k = smooth(-.0395, -.0435, y) * smooth(.062, .05, du) * (.55 + .45 * smooth(.002, .012, du)); if (y < -.0735 && y > -.086) k *= lerp(smooth(.02, .034, du), 1, Math.max(smooth(-.079, -.085, y), smooth(.010, .004, du))); return k;
};
const chinOnly = (a, y) => { const du = Math.abs(UF(a) - .5); return y > -.054 && du < .062 ? 1 : Math.max(smooth(.078, .05, du) * smooth(-.07, -.08, y), smooth(.086, .074, du) * smooth(.056, .066, du) * smooth(-.044, -.052, y)); }; // a goatee keeps only this much of it
const beards = new Map();
const BEARD = { mous: 1, handle: 1, goatee: 1, short: 1, full: 1 };
export function beardGeometry(style, sex, face, lv = 2) {
  if (!BEARD[style]) return null; face = (face || 0) % HEADS; const key = [style, lv, sex, face].join(); if (beards.has(key)) return beards.get(key);
  const h = new Hair(sex, face, lv, false, 71), r = h.r, at = skinAt(sex), Q = MAP[sex], lipW = Q.lipT.at(-1)[0], wide = [2.4, 1.5, 1][lv], full = style === 'full', small = style === 'goatee';
  const hair = (du, y, dir, L, off, w, col, seg, ao) => { const q = at(du, y); if (!q) return; const n = Math.max(1, Math.round(seg * [.5, .7, 1][lv])), pts = [along(q.p, q.n, .0003)], nrm = [q.n]; let p = pts[0], d = unit(flat(dir(q.p, 0), q.n)); for (let k = 1; k <= n; k++) { const t = k / n; d = unit(mixv(d, unit(dir(p, t)), .6)); p = along(p, d, L / n); const [g, e] = slope(h.H, p), o = off(t) - .0008; if (e < o) p = along(p, g, o - e); pts.push(p); nrm.push(unit(mixv(q.n, g, .5))); } h.strip(pts, nrm, t => w * wide * lerp(1, .6, t) * lerp(.55, 1, smooth(0, .3, t)), t => lerp(ao * .82, ao, t), col, r(), { round: .5 }); };
  const down = s => (p, t) => [s * .25 * (1 - t) - p[0] * 2.2 * t, -1, .22 - .3 * t];
  // the moustache lies in two wings from under the nose to the corners of the mouth
  if (style !== 'short' || lv) { const n = Math.round((style === 'short' ? 90 : 130) * [.22, .5, 1.6][lv]), big = style === 'handle' ? 1.35 : style === 'short' ? .62 : 1; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, t = Math.pow((i + r()) / n, .8), du = t * lipW * .93, top = lerp(-.0425, -.052, t * t), y = lerp(top, onCurve(Q.lipT, du / lipW)[1] + .0022, Math.pow(r(), .8)); hair(s * du, y, () => [s * lerp(.5, 1.5, t), -1, .3 - .5 * t], lerp(.0068, .0105, t) * (.7 + r() * .5) * big, k => .001 + .0024 * k * big, lv === 2 ? .0042 : .0062, pick(r, [2, CUT, CUT, LOOSE]), 2, .78 + r() * .22); } }
  if (style === 'handle') for (const s of [1, -1]) for (let i = 0; i < h.count(9); i++) { const a = r() * TAU, e = .0016 * Math.sqrt(r()), P = [[s * .016, -.0525, .1035], [s * .028, -.0575, .097], [s * .040, -.0565, .087], [s * .047, -.049, .0805], [s * .045, -.042, .0815]].map(p => { const [g, d] = slope(h.H, p); return d < .0028 ? along(p, g, .0028 - d) : p; }); h.tube(t => { const c = bez(P, t), q = [0, Math.sin(a), Math.cos(a)]; return [along(c, q, e * lerp(1.3, .3, t)), unit([s * .3, q[1], 1])]; }, 7, .0052, pick(r, [0, 1, 2]), .7 + r() * .3, { taper: t => lerp(1, .35, t) }); }
  // the beard proper
  if (style === 'goatee' || style === 'short' || full) { let left = Math.round((small ? 260 : full ? 560 : 420) * [.16, .42, 1.9][lv]); for (let i = 1; i < 16000 && left > 0; i++) {
    const s = i % 2 ? -1 : 1, a = (i * .754878 + r() * .06) % 1 * 1.68, y = lerp(-.124, .0, (i * .569840 + r() * .07) % 1), du = Math.abs(UF(a) - .5); let k = bearded(a, y, (r() - .5) * .006); if (y > -.054 && du < .062) continue; if (small) k *= chinOnly(a, y); if (r() > k) continue; left--;
    const chin = smooth(.6, .2, a) * smooth(-.075, -.095, y), L = (full ? lerp(.012, .026, Math.max(chin, smooth(-.03, -.085, y) * .7)) : small ? lerp(.006, .015, chin) : .0055 + .003 * chin) * (.6 + r() * .6) * lerp(.5, 1, smooth(.15, .8, k)), up = full ? lerp(.004, .010, chin) : .0022; hair(s * du, y, down(s), L, t => .0006 + up * smooth(0, .6, t), (full ? .0088 : small ? .0068 : .0058) * (lv === 2 ? .62 : 1), full ? pick(r, [1, 2, 2, LOOSE, CUT]) : pick(r, [2, CUT, CUT, LOOSE]), 2, lerp(.72, 1, smooth(-.12, -.06, y) * .3 + r() * .7));
  } }
  const g = h.done((x, y, z) => { const w = headWeight(y, z); return [[4, 3, 0, 0], [w, 1 - w, 0, 0]]; }); beards.set(key, g); return g;
}

// ---------- hair seen from far away ----------
// One closed skin of at most 300 triangles round the hairstyle, without holes: 14 columns from the crown to the edge of the hair,
// plus a ball or a tube for a bun, a tail or a braid. Shade of the strands is in the colours.
const shells = new Map();
export function hairShell(style, sex = 'm', face = 0) {
  if (!HAIR_STYLES.includes(style)) return null; face = (face || 0) % HEADS; const key = [style, sex, face].join(); if (shells.has(key)) return shells.get(key);
  const h = new Hair(sex, face, 1, false, 11 + HAIR_STYLES.indexOf(style)); h.solid = []; STYLE[style](h); const A = 14, S = 6, top = MID[1], P = [], col = [], idx = [], H = h.H, vary = rng(5), cut = h.solid.at0 ?? Infinity;
  const psi = p => { const y = p[1] - top, R = Math.hypot(p[0], p[2] - MID[2]); return y >= 0 ? Math.atan2(R, y) : Math.PI / 2 + -y * 7; }, far = p => { const y = p[1] - top, R = Math.hypot(p[0], p[2] - MID[2]); return y >= 0 ? Math.hypot(R, y) : R; }, bins = Array.from({ length: A }, () => []);
  for (let i = 0; i < h.pos.length; i += 3) { if (i / 3 >= cut) break; const p = [h.pos[i], h.pos[i + 1], h.pos[i + 2]], a = Math.atan2(p[0], p[2] - MID[2]) / TAU * A; const e = psi(p), front = Math.abs(a / A * TAU) < .95; if (front && e > 1.5) continue; bins[((Math.round(a) % A) + A) % A].push([e, far(p)]); }
  const put = (a, e, R) => { const y = e <= Math.PI / 2 ? Math.cos(e) * R : -(e - Math.PI / 2) / 7, q = e <= Math.PI / 2 ? Math.sin(e) * R : R; P.push([MID[0] + Math.sin(a) * q, top + y, MID[2] + Math.cos(a) * q]); }, share = (L, t) => { const s = L.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, s.length * t | 0)]; };
  const all = bins.flat(), crown = share(all.filter(q => q[0] < .35).map(q => q[1]), .8) || .095; P.push([0, top + crown, MID[2]]); col.push(1); const ends = bins.map((b, a) => b.length ? share(b.map(q => q[0]), Math.cos(a / A * TAU) > .55 ? .86 : .955) : .9), level = (a, k) => Math.min(ends[a], (k <= 3 ? k / 3 * .93 * Math.PI / 2 : Math.PI / 2 * .93 + (k - 3) / (S - 3) * (Math.max(...ends) - Math.PI / 2 * .93)));
  const skin = (an, e) => { let i = .115; for (let j = 0; j < 7; j++) i -= H(Math.sin(an) * Math.sin(e) * i, top + Math.cos(e) * i, MID[2] + Math.cos(an) * Math.sin(e) * i) * .97; return i; };
  for (let a = 0; a < A; a++) { let last = crown; const an = a / A * TAU, v = .84 + vary() * .16; for (let k = 1; k <= S + 1; k++) { const e = level(a, Math.min(k, S)), near = [bins[a], bins[(a + 1) % A], bins[(a + A - 1) % A]].flat().filter(q => Math.abs(q[0] - e) < .22).map(q => q[1]); let R = near.length > 2 ? share(near, .72) : last; if (e <= Math.PI / 2) R = Math.max(R, skin(an, e) + .005); if (k <= S) { put(an, e, R); last = R; } else { let i = R; for (let j = 0; j < 6; j++) { const y = e <= Math.PI / 2 ? Math.cos(e) * i : -(e - Math.PI / 2) / 7, q = e <= Math.PI / 2 ? Math.sin(e) * i : i; i -= Math.max(-.01, H(Math.sin(an) * q, top + y, MID[2] + Math.cos(an) * q) + .003); } put(an, e, Math.min(R - .004, Math.max(.02, i))); } col.push(v * lerp(1, .62, smooth(.35, 1, Math.min(k, S) / S)) * (k > S ? .6 : 1)); } }
  const N = S + 1, id = (a, k) => 1 + (a % A) * N + k - 1; for (let a = 0; a < A; a++) { idx.push(0, id(a, 1), id(a + 1, 1)); for (let k = 1; k < N; k++) { const b = (a + 1) % A, c = Math.min(k + 1, S); if (Math.max(level(a, c), level(b, c)) - Math.min(ends[a], ends[b]) > .55) continue; idx.push(id(a, k), id(a, k + 1), id(b, k), id(b, k), id(a, k + 1), id(b, k + 1)); } } // where long hair starts next to the face there is a gap, not a sheet
  for (const o of h.solid) { // a tube with five sides through points, thick as told; a ball is a short fat one
    const b = P.length, m = o.pts.length; o.pts.forEach((c, i) => { const T = unit(sub(o.pts[Math.min(m - 1, i + 1)], o.pts[Math.max(0, i - 1)])), u = unit(cross(T, Math.abs(T[1]) > .9 ? [0, 0, 1] : [0, 1, 0])), w = cross(T, u); for (let j = 0; j < 5; j++) { const e = j / 5 * TAU; P.push(along(along(c, u, Math.cos(e) * o.R[i]), w, Math.sin(e) * o.R[i])); col.push(.72 + .28 * (i % 2)); } }); for (let i = 0; i < m - 1; i++) for (let j = 0; j < 5; j++) { const p = b + i * 5 + j, q = b + i * 5 + (j + 1) % 5; idx.push(p, q, p + 5, q, q + 5, p + 5); }
  }
  const n = P.length, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), c = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4); P.forEach((p, i) => { pos.set(p, i * 3); shapeFace(pos, i * 3, sex, face); const [b, w] = hairWeights(...p); for (let j = 0; j < 4; j++) { si[i * 4 + j] = b[j]; sw[i * 4 + j] = w[j]; } for (let j = 0; j < 3; j++) { pos[i * 3 + j] += HEAD_O[j]; c[i * 4 + j] = clamp(col[i], 0, 1) * 255; } c[i * 4 + 3] = 255; uv[i * 2] = i && i <= A * N ? Math.floor((i - 1) / N) / A : .5; uv[i * 2 + 1] = i && i <= A * N ? 1 - ((i - 1) % N) / N : 1; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(new THREE.BufferAttribute(Uint16Array.from(idx), 1)); g.computeVertexNormals(); shells.set(key, g); return g;
}
