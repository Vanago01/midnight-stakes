// Gaming tables, chairs and slot machines, plus where each seat sits and looks.
import * as THREE from 'three';
import { Parts, T, box, cyl, TAU, rng, smooth } from './util.js';
import * as X from './textures.js';
import * as L from './layouts.js';
import { Model } from './models.js';

// Two stakes on every floor, up to a trillion. The VIP room on the first floor has its own.
export const TIERS = {
  low: { name: 'Low stakes', color: '#8fe0a8', min: 10, max: 500 },
  medium: { name: 'Medium stakes', color: '#ffd06b', min: 50, max: 2500 },
  high: { name: 'High stakes', color: '#ff9a86', min: 500, max: 25000 },
  vip: { name: 'VIP', color: '#d9b4ff', min: 1000, max: 100000 },
  platinum: { name: 'Platinum', color: '#dfe6ee', min: 10000, max: 1000000 },
  sapphire: { name: 'Sapphire', color: '#7fb2ff', min: 100000, max: 10000000 },
  emerald: { name: 'Emerald', color: '#6fe3b0', min: 1000000, max: 100000000 },
  ruby: { name: 'Ruby', color: '#ff7a8c', min: 10000000, max: 1000000000 },
  onyx: { name: 'Onyx', color: '#c9b8a4', min: 100000000, max: 10000000000 },
  diamond: { name: 'Diamond', color: '#b9f1ff', min: 1000000000, max: 100000000000 },
  crown: { name: 'Crown', color: '#ffe08a', min: 10000000000, max: 1000000000000 },
};
const RAD = Math.PI / 180;
const BJ = { a: 1.3, b: 1.15, back: 0.14 }, BC = { a: 1.55, b: 1.12, back: 0.2 }, RO = { w: 3.7, d: 1.5 }, PK = { w: 2.7, d: 1.36 };

const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// h: felt height, seat: chair height, seats: [x, z, yaw] in table space, dealer: [x, z, yaw, seated]
export const KINDS = {
  blackjack: {
    label: 'Blackjack', h: 0.92, seat: 0.64, felt: '#0d5a3a', vipFelt: '#141216',
    seats: Array.from({ length: 7 }, (_, i) => { const t = (14 + i * 152 / 6) * RAD, x = Math.cos(t) * (BJ.a + 0.44), z = Math.sin(t) * (BJ.b + 0.44); return [x, z, face(x, z, 0, 0.12)]; }),
    dealer: [0, -0.52, 0, false], half: [1.35, 0.2, 1.2], lamp: [0, 0.45],
  },
  roulette: {
    label: 'Roulette', h: 0.92, seat: 0.64, felt: '#0b4f52', vipFelt: '#1a1020',
    seats: [...[-0.75, -0.1, 0.55, 1.2].map(x => [x, 1.2, Math.PI]), [1.98, 1.02, face(1.98, 1.02, 0.6, -0.1)], [2.3, 0.33, -Math.PI / 2], [2.28, -0.4, -Math.PI / 2 + 0.12], [1.55, -1.18, face(1.55, -1.18, 0.5, 0.2)]],
    dealer: [-0.55, -1.1, 0, false], half: [1.9, 0.8, 0.8], lamp: [0.1, 0],
  },
  poker: {
    label: "Texas Hold'em", h: 0.77, seat: 0.46, felt: '#6d1020', vipFelt: '#10182c',
    seats: [[-0.95, -1.08], [-1.72, -0.5], [-1.72, 0.42], [-0.9, 1.12], [0, 1.14], [0.9, 1.12], [1.72, 0.42], [1.72, -0.5]].map(([x, z]) => [x, z, face(x, z, x * 0.25, 0)]),
    dealer: [0, -1.02, 0, true], half: [1.42, 0.75, 0.75], lamp: [0, 0],
  },
  baccarat: {
    label: 'Baccarat', h: 0.77, seat: 0.46, felt: '#123a6b', vipFelt: '#141216',
    seats: Array.from({ length: 7 }, (_, i) => { const t = (3 + (6.5 - i) * 174 / 7) * RAD, x = Math.cos(t) * (BC.a + 0.44), z = Math.sin(t) * (BC.b + 0.44); return [x, z, face(x, z, 0, 0.05)]; }),
    dealer: [0, -0.62, 0, true], half: [1.6, 0.26, 1.16], lamp: [0, 0.35],
  },
  sicbo: {
    label: 'Sic Bo', h: 0.86, seat: 0.64, felt: '#0b3f3a', vipFelt: '#1a1020',
    seats: [...[-1.12, -0.56, 0, 0.56, 1.12].map(x => [x, 1.08, Math.PI]), [-1.86, 0.25, face(-1.86, 0.25, 0, 0)], [1.86, 0.25, face(1.86, 0.25, 0, 0)]], dealer: [0.05, -1.0, 0, false], half: [1.5, 0.72, 0.72], lamp: [0, 0],
  },
  craps: { // played standing, as in a real casino
    label: 'Craps', h: 0.86, seat: 0.82, stand: true, felt: '#0f4a86', vipFelt: '#141216', rail: 0.24,
    seats: [...[-1.2, -0.62, -0.04, 0.54, 1.12].map(x => [x, 0.98, Math.PI]), [-1.9, 0.1, Math.PI / 2], [1.9, 0.1, -Math.PI / 2]], dealer: [-0.3, -1.0, 0, false], half: [1.64, 0.74, 0.74], lamp: [0, 0],
  },
  bigsix: { label: 'Big Six Wheel', h: 0.92, seat: 0.64, felt: '#3a0d1a', vipFelt: '#141216', seats: [-0.96, -0.32, 0.32, 0.96].map(x => [x, 0.82, Math.PI]), dealer: [0.98, -0.62, 0, false], half: [1.34, 1.2, 0.42], lamp: [0, 0.1], hub: [0, 1.62, -0.88] },
};
for (const [k, label, felt] of [['threecard', 'Three Card Poker', '#4a1034'], ['war', 'Casino War', '#6d1020'], ['dragon', 'Dragon Tiger', '#3a1410']]) KINDS[k] = { ...KINDS.blackjack, label, felt };
// The blackjack games. felt: what is printed on the table.
export const VARIANTS = {
  classic: { label: 'Blackjack', felt: '#0d5a3a', print: {} },
  free: { label: 'Free Bet Blackjack', felt: '#0f4f63', print: { top: 'FREE BET BLACKJACK', rule: 'Free doubles on 9, 10 and 11 · Free splits', low: 'DEALER 22 PUSHES' } },
  switch: { label: 'Blackjack Switch', felt: '#4b1f6b', print: { top: 'BLACKJACK SWITCH', rule: 'Two hands · swap the second cards', low: 'DEALER 22 PUSHES · BLACKJACK PAYS 1 TO 1', twin: true } },
  spanish: { label: 'Spanish 21', felt: '#7a2410', print: { top: 'SPANISH 21', rule: 'No tens in the shoe · 21 always wins', low: 'BLACKJACK PAYS 3 TO 2 · BONUS 21s' } },
  exposure: { label: 'Double Exposure', felt: '#12386b', print: { top: 'DOUBLE EXPOSURE', rule: 'Both dealer cards are dealt face up', low: 'DEALER WINS TIES · BLACKJACK PAYS 1 TO 1' } },
  madness: { label: 'Double Down Madness', felt: '#1c1c22', print: { top: 'DOUBLE DOWN MADNESS', rule: 'Start with one card · double again and again', low: 'DEALER 22 PUSHES' } },
};
const HALF = new Set(['blackjack', 'threecard', 'war', 'dragon']);

const chipCols = ['#e9e4d8', '#b3182a', '#1f6b3b', '#17151a', '#5b2a86'];
let CH;
export function chipMats() {
  if (!CH) CH = chipCols.map(c => {
    const t = X.tex(X.chipSide(c), { repeat: true, aniso: 4 });
    return { side: new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }), face: new THREE.MeshStandardMaterial({ map: X.tex(X.chipFace(c), { aniso: 4 }), roughness: 0.45 }) };
  });
  return CH;
}
// A stack of n chips, slightly irregular.
export function chipStack(parts, colour, n, x, y, z, seed = 1) {
  const c = chipMats()[colour], r = rng(seed * 131 + n), th = 0.0036, rad = 0.0205;
  let left = n, yy = y;
  while (left > 0) {
    const k = Math.min(left, 3 + Math.floor(r() * 3)), g = cyl(rad, rad, th * k, 20, true), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * k);
    const m = T(x + (r() - 0.5) * 0.003, yy + th * k / 2, z + (r() - 0.5) * 0.003, r() * TAU);
    parts.add(c.side, g, m);
    left -= k; yy += th * k;
    if (left <= 0) { const f = new THREE.CircleGeometry(rad, 20); f.rotateX(-Math.PI / 2); parts.add(c.face, f, T(x, yy + 0.0002, z, r() * TAU)); }
  }
}

function feltMat(canvas) {
  const t = X.tex(canvas, { aniso: 16 });
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.07, envMapIntensity: 0.4 });
}
// Three brass shades on a bar, hung from the ceiling above the table's sign.
function hang(p, M, lx, lz, wide, top) {
  const y = 3.35, low = new Model('pendant', M); p.add(M.brass, box(wide, 0.03, 0.03), T(lx, y + 0.42, lz));
  for (const s of [-1, 1]) p.add(M.brass, cyl(0.008, 0.008, top - y - 0.42, 6), T(lx + s * wide * 0.36, (y + 0.42 + top) / 2, lz));
  for (const s of [-1, 0, 1]) for (const [mat, g] of low.merged()) p.add(mat, g, T(lx + s * wide * 0.4, y, lz));
}

// How far to raise a hand so it rests on the padded rail instead of sinking into it.
// lx, lz: the hand's place in front of the chair (lx + is the sitter's left).
export function railLift(s, lx, lz) {
  const t = s.table; if (!t) return 0; const c = Math.cos(s.yaw), n = Math.sin(s.yaw), x = s.x - t.x + lx * c + lz * n, z = s.z - t.z - lx * n + lz * c; let d;
  if (t.kind === 'craps') return 0.235;
  if (!HALF.has(t.kind) && t.kind !== 'baccarat') { const [w, h, r] = { poker: [PK.w, PK.d, 0.67], roulette: [RO.w, RO.d, 0.3], sicbo: [2.9, 1.3, 0.3], bigsix: [2.5, 0.62, 0.08] }[t.kind], qx = Math.abs(x) - (w / 2 - r), qz = Math.abs(z) - (h / 2 - r); d = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r; }
  else { const e = t.kind === 'baccarat' ? BC : BJ; d = (Math.hypot(x / e.a, z / e.b) - 1) * Math.min(e.a, e.b); }
  return 0.045 * smooth(-0.12, -0.03, d);
}
const felts = new Map();
// A table built in Blender with its own painted felt. top: height of the ceiling the lamps hang from.
export function makeTable(kind, M, { variant = 'classic', dark = false, top = 8.6 } = {}) {
  const K = KINDS[kind], V = VARIANTS[variant], col = dark ? K.vipFelt : kind === 'blackjack' ? V.felt : K.felt, half = [col, BJ.a, BJ.b, BJ.back];
  const paint = { blackjack: () => X.layoutBlackjack(...half, V.print), baccarat: () => X.layoutBaccarat(col, BC.a, BC.b, BC.back), roulette: () => X.layoutRoulette(col, RO.w, RO.d), poker: () => X.layoutPoker(col, PK.w, PK.d), sicbo: () => L.sicbo(col, 2.9, 1.3), craps: () => L.craps(col, 3.1, 1.3), bigsix: () => L.bigsix(col, 2.5, 0.62), threecard: () => L.threecard(...half), war: () => L.war(...half), dragon: () => L.dragon(...half) }[kind];
  const p = new Model('t_' + (HALF.has(kind) ? 'blackjack' : kind), M, { felt: felts.get(kind + variant + dark) || (felts.set(kind + variant + dark, feltMat(paint())), felts.get(kind + variant + dark)) }); if (kind !== 'bigsix') { const w = kind === 'roulette' || kind === 'craps' || kind === 'sicbo' ? 2.1 : 1.6; for (const q of [p, p.far]) if (q) hang(q, M, K.lamp[0], K.lamp[1], w, top); }
  return p;
}

// The spinning part of a roulette wheel; origin at the wheel's centre on the felt.
let numbers = null, face6 = null;
export function makeRotor(M) {
  const g = new THREE.Group(); numbers ||= new THREE.MeshStandardMaterial({ map: X.tex(X.wheelNumbers()), roughness: 0.3, metalness: 0.1 });
  for (const [mat, geo] of new Model('rotor', M, { numbers }).merged()) g.add(new THREE.Mesh(geo, mat));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 16, 12), M.white); ball.position.set(0.268, 0.091, 0.02); g.add(ball); g.userData.ball = ball; return g;
}
// The big vertical wheel, facing +z, origin at its hub. Turn it with rotation.z.
export function makeBigWheel(M) { const g = new THREE.Group(); face6 ||= new THREE.MeshStandardMaterial({ map: X.tex(L.wheel()), roughness: 0.35, emissive: 0xffffff, emissiveMap: X.tex(L.wheel()), emissiveIntensity: 0.18 }); for (const [mat, geo] of new Model('bigwheel', M, { numbers: face6 }).merged()) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); } return g; }

export const makeChair = (M, high) => new Model(high ? 'chair_hi' : 'chair_lo', M);
export const makeStool = (M, bar) => new Model(bar ? 'stool_bar' : 'stool_slot', M);
// Slot cabinets facing +z, base at the origin. style 0: tall and curved with glowing edges, 1: classic wood with an arched crown and a handle.
export const makeSlot = (M, style, colour) => new Model(style ? 'slot_b' : 'slot_a', M, { led: new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(1.7) }), screen: null, topper: null });
export const SLOT_SCREEN = T(0, 1.075, 0.131, 0, 1, 1, 1, -0.1);
export const SLOT_TOP = T(0, 1.61, 0.012);
