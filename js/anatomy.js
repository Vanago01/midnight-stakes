// Heads, hands and body shapes that were prepared in Blender, unpacked for the characters.
import { TAU, clamp, lerp, smooth } from './util.js';
import { PEOPLE, bytes, scaled, signs } from './models.js';

export const HEAD_H = 0.395; // how much height the face pictures cover, from the base of the neck up
export const FACES = [{}, { jw: .005, ch: .004, nw: .0022, br: .003 }, { jw: -.005, ck: .003, lip: .0018, nl: -.004 }, { jw: .001, nl: .007, nw: -.0012, ck: -.003, chy: -.006 }, { jw: .009, ch: .006, br: .005, lip: .001, nw: .0026, chy: .004 }, { jw: -.002, ck: .005, lip: .0032, nw: .0036, nl: -.002 }];
const bump = (d, r) => { const t = Math.max(0, 1 - d / r); return t * t * (3 - 2 * t); };
// One head becomes many: move jaw, chin, nose, lips, cheeks and brow a few millimetres. Smooth, so skin, hair and beard move together.
export function shapeFace(p, i, face) {
  const F = FACES[face || 0]; if (!face) return; let x = p[i], y = p[i + 1], z = p[i + 2]; const s = Math.sign(x) || 1, ax = Math.abs(x), front = smooth(-.02, .06, z);
  if (F.jw) x += s * F.jw * bump(Math.hypot(ax - .055, (y + .06) * .9, z - .01), .07);
  if (F.ch) { const k = bump(Math.hypot(x, y + .1, z - .075), .05); z += F.ch * k; x += s * F.ch * .7 * k * smooth(0, .015, ax); }
  if (F.chy) y += F.chy * bump(Math.hypot(x, y + .105, z - .06), .055) * front;
  if (F.nw) x += s * F.nw * bump(Math.hypot(ax - .013, y + .03, z - .095), .022) * smooth(.002, .01, ax);
  if (F.nl) { const k = bump(Math.hypot(x * 1.4, y + .022, z - .112), .034); z += F.nl * .55 * k; y -= F.nl * .5 * k; }
  if (F.lip) z += F.lip * bump(Math.hypot(x * .8, y + .06, z - .1), .024);
  if (F.ck) { const k = bump(Math.hypot(ax - .05, y + .012, z - .06), .04); x += s * F.ck * .7 * k; z += F.ck * .5 * k; }
  if (F.br) z += F.br * bump(Math.hypot((ax - .024) * .6, y - .03, z - .09), .03);
  p[i] = x; p[i + 1] = y; p[i + 2] = z;
}
// A head as plain lists: positions, normals, shading, blink and smile. The eyeballs use the free strip at the top of the face picture.
export const EYE_UV = [.09, .915, .036, .072];
export function headParts(sex, lv, face) {
  const P = PEOPLE[sex], h = P.head[lv], pos = Array.from(scaled(h.v, h.q)), nor = Array.from(signs(h.r)), ao = Array.from(new Uint8Array(bytes(h.a)), v => lerp(.45, 1, v / 255)), idx = Array.from(new Uint16Array(bytes(h.i))), n = pos.length / 3;
  const mor = lv === 2 && h.b ? [h.b, h.s].map(d => Array.from(scaled(d, h.q))) : null, uv = [];
  for (let i = 0; i < n; i++) uv.push(Math.atan2(pos[i * 3], pos[i * 3 + 2] + .005) / TAU + .5, (pos[i * 3 + 1] + .2) / HEAD_H);
  const dup = new Map();
  for (let t = 0; t < idx.length; t += 3) { const us = [0, 1, 2].map(k => uv[idx[t + k] * 2]); if (Math.max(...us) - Math.min(...us) < .5) continue; for (let k = 0; k < 3; k++) { const v = idx[t + k]; if (us[k] > .5) continue; if (!dup.has(v)) { dup.set(v, pos.length / 3); for (const a of [pos, nor, ...(mor || [])]) a.push(a[v * 3], a[v * 3 + 1], a[v * 3 + 2]); ao.push(ao[v]); uv.push(uv[v * 2] + 1, uv[v * 2 + 1]); } idx[t + k] = dup.get(v); } }
  for (let i = 0; i < pos.length; i += 3) shapeFace(pos, i, face);
  const E = P.eye, [a, b] = [[6, 4], [10, 7], [20, 14]][lv];
  for (const s of [1, -1]) { const o = pos.length / 3; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const t = j / b * Math.PI * .5, f = i / a * TAU, x = Math.sin(t) * Math.cos(f), y = Math.sin(t) * Math.sin(f), z = Math.cos(t); pos.push(s * E.x + x * E.r, E.y + y * E.r, E.z + z * E.r); nor.push(x, y, z); ao.push(lerp(1, .55, smooth(.55, .95, Math.hypot(x, y)) + (y > .3 ? .25 : 0))); uv.push(EYE_UV[0] + x * EYE_UV[2], EYE_UV[1] + y * EYE_UV[3]); mor?.forEach(m => m.push(0, 0, 0)); } for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = o + j * (a + 1) + i; idx.push(q, q + a + 1, q + a + 2, q, q + a + 2, q + 1); } }
  return { pos, nor, uv, ao, idx, mor };
}
// Along a finger the knuckles bend one after the other; along the thumb the line of the bones is given before and after.
const JOINT = (() => { const o = [[0, 0, 0]]; let v = 0, n = 0; for (let i = 1; i <= 120; i++) { const s = i / 1000, a = 1.52 * smooth(0, .02, s) + 1.85 * smooth(.03, .046, s) + 1 * smooth(.054, .068, s); v += Math.cos(a) / 1000; n += Math.sin(a) / 1000; o.push([v, n, a]); } return o; })();
const BONE = [[.046, .015, .028], [.051, .045, .028], [.067, .078, .045]], BENT = [[.045, .016, .029], [.041, .049, .049], [.006, .064, .061]];
const away = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); return d.map(x => x / l); }, dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function fist(p, r) {
  const A = [away(BONE[0], BONE[1]), away(BONE[1], BONE[2])], B = [away(BENT[0], BENT[1]), away(BENT[1], BENT[2])], turn = (o, a, b) => { const x = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], c = dot3(a, b), k = dot3(x, o) / (1 + c); return [o[0] * c + x[1] * o[2] - x[2] * o[1] + x[0] * k, o[1] * c + x[2] * o[0] - x[0] * o[2] + x[1] * k, o[2] * c + x[0] * o[1] - x[1] * o[0] + x[2] * k]; };
  for (let i = 0; i < p.length; i += 3) {
    let u = p[i], v = p[i + 1], n = p[i + 2]; const thumb = smooth(.044, .06, .7 * (u + n)) * smooth(.012, .04, v) * smooth(.1, .09, v) * smooth(.028, .04, u);
    if (thumb > 0) { // the thumb comes round and lies across the fingers
      const q = [u, v, n], at = k => { const o = BONE[k], d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], s = dot3(d, A[k]), L = Math.hypot(BONE[k + 1][0] - o[0], BONE[k + 1][1] - o[1], BONE[k + 1][2] - o[2]), M = Math.hypot(BENT[k + 1][0] - BENT[k][0], BENT[k + 1][1] - BENT[k][1], BENT[k + 1][2] - BENT[k][2]), e = turn([d[0] - A[k][0] * s, d[1] - A[k][1] * s, d[2] - A[k][2] * s], A[k], B[k]), z = s * M / L; return { p: [0, 1, 2].map(j => BENT[k][j] + B[k][j] * z + e[j]), r: turn([r[i], r[i + 1], r[i + 2]], A[k], B[k]) }; }, x = at(0), y = at(1), w = smooth(.035, .055, v);
      for (let j = 0; j < 3; j++) { p[i + j] = q[j] + (x.p[j] + (y.p[j] - x.p[j]) * w - q[j]) * thumb; r[i + j] += (x.r[j] + (y.r[j] - x.r[j]) * w - r[i + j]) * thumb; } continue;
    }
    u -= (u - .001) * .3 * smooth(.07, .13, v); const long = 1 - .22 * smooth(-.012, -.04, u), s = (v - .08) / long;
    if (s > 0) { const f = Math.min(119, s * 1000), k = f | 0, [v0, n0, a0] = JOINT[k], [v1, n1, a1] = JOINT[k + 1], e = f - k, a = a0 + (a1 - a0) * e, c = Math.cos(a), z = Math.sin(a), o = (n + .004) * .92, y = r[i + 1], x = r[i + 2]; v = .08 + (v0 + (v1 - v0) * e) * long - o * z; n = -.004 + (n0 + (n1 - n0) * e) * long + o * c; r[i + 1] = y * c - x * z; r[i + 2] = y * z + x * c; }
    p[i] = u; p[i + 1] = v; p[i + 2] = n;
  }
}
// The hand was modelled flat with the fingers apart. At rest fingers lie closer together and curl a little towards the palm.
function relax(p, r, grip) {
  for (let i = 0; i < p.length; i += 3) {
    let [u, v, n] = [p[i], p[i + 1], p[i + 2]]; const thumb = smooth(.034, .05, u) * smooth(.005, .03, v) * smooth(.125, .1, v), f = (1 - thumb) * smooth(.06, .16, v); u -= (u - .004) * .3 * f; u -= thumb * smooth(.03, .09, v) * .014; n += thumb * smooth(.02, .09, v) * (grip ? .05 : .012); if (grip) u -= thumb * smooth(.03, .09, v) * .008;
    const s = Math.max(0, v - .07) * (1 - thumb), k = grip ? 20 : 6.2 + clamp(-u * 40, -1, 1.6), a = k * s; if (s > 0) { const w = Math.sin(a) / k - n * Math.sin(a), m = (1 - Math.cos(a)) / k + n * Math.cos(a), y = r[i + 1], z = r[i + 2]; v = v - s + w; n = m; r[i + 1] = y * Math.cos(a) - z * Math.sin(a); r[i + 2] = y * Math.sin(a) + z * Math.cos(a); }
    p[i] = u; p[i + 1] = v; p[i + 2] = n;
  }
}
function wrist(h) {
  const id = new Map(), at = i => { const k = [0, 1, 2].map(j => Math.round(h.pos[i * 3 + j] * 2e4)).join(); if (!id.has(k)) id.set(k, i); return id.get(k); }, edge = new Map(); for (let t = 0; t < h.idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = at(h.idx[t + k]), b = at(h.idx[t + (k + 1) % 3]), q = a < b ? a + ',' + b : b + ',' + a; edge.set(q, edge.has(q) ? null : [a, b]); }
  const rim = [...edge.values()].filter(e => e && h.pos[e[0] * 3 + 1] < -.012 && h.pos[e[1] * 3 + 1] < -.012), own = [...new Set(rim.flat())]; if (own.length < 5) return h; const mid = [0, 2].map(j => own.reduce((s, i) => s + h.pos[i * 3 + j], 0) / own.length), to = new Map(), o = { ...h }; for (const k of ['pos', 'nor', 'gp', 'gn', 'fp', 'fn', 'ao']) o[k] = Array.from(h[k]);
  for (const i of own) { to.set(i, o.ao.length); const p = [mid[0] + (h.pos[i * 3] - mid[0]) * .9, h.pos[i * 3 + 1] - .055, mid[1] + (h.pos[i * 3 + 2] - mid[1]) * .9]; o.pos.push(...p); o.gp.push(...p); o.fp.push(...p); for (const k of ['nor', 'gn', 'fn']) o[k].push(h.nor[i * 3], h.nor[i * 3 + 1], h.nor[i * 3 + 2]); o.ao.push(h.ao[i] * .7); }
  o.idx = [...h.idx]; for (const [a, b] of rim) o.idx.push(b, a, to.get(a), b, to.get(a), to.get(b)); return o;
}
const hands = new Map();
export function handParts(sex, lv) { const k = sex + lv; if (!hands.has(k)) { const h = PEOPLE[sex].hand[lv]; const pos = scaled(h.v, h.q), nor = signs(h.r); const gp = pos.slice(), gn = nor.slice(), fp = pos.slice(), fn = nor.slice(); relax(pos, nor); relax(gp, gn, true); fist(fp, fn); hands.set(k, wrist({ pos, nor, gp, gn, fp, fn, ao: Float32Array.from(new Uint8Array(bytes(h.a)), v => lerp(.74, 1, v / 255)), idx: Array.from(new Uint16Array(bytes(h.i))) })); } return hands.get(k); }

// Distance to the body or the head, read from a grid of the left half and mirrored.
function grid(G) {
  const d = new Int8Array(bytes(G.d)), [nx, ny, nz] = G.n, [lx, ly, lz] = G.lo, h = G.h, q = G.q;
  return (x, y, z) => {
    const fx = (Math.abs(x) - lx) / h, fy = (y - ly) / h, fz = (z - lz) / h, cx = clamp(fx, 0, nx - 1.001), cy = clamp(fy, 0, ny - 1.001), cz = clamp(fz, 0, nz - 1.001), i = cx | 0, j = cy | 0, k = cz | 0, a = cx - i, b = cy - j, c = cz - k, o = (k * ny + j) * nx + i, s = nx, t = nx * ny;
    const v = ((d[o] * (1 - a) + d[o + 1] * a) * (1 - b) + (d[o + s] * (1 - a) + d[o + s + 1] * a) * b) * (1 - c) + ((d[o + t] * (1 - a) + d[o + t + 1] * a) * (1 - b) + (d[o + t + s] * (1 - a) + d[o + t + s + 1] * a) * b) * c;
    return v * q + Math.hypot(fx - cx, fy - cy, fz - cz) * h;
  };
}
const grids = new Map(), get = (k, f) => { if (!grids.has(k)) grids.set(k, f()); return grids.get(k); };
export const bodyDist = sex => get('b' + sex, () => grid(PEOPLE[sex].grid)), headDist = sex => get('h' + sex, () => grid(PEOPLE[sex].hgrid));
