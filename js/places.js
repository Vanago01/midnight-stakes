// Every seat's own strip of the table: where its glass and its ashtray stand, clear of the neighbours, the cards and the chips.
// Sideways is counted to the sitter's right, forward from the chair towards the middle of the table. All lengths in metres.
import { SEATED, place } from './areas.js';

const APART = 0.235, OWN = 0.2, SIZE = { glass: 0.037, tray: 0.052 }, HALF = new Set(['blackjack', 'threecard', 'war', 'dragon']);
const frame = s => { const f = [Math.sin(s.yaw), Math.cos(s.yaw)]; return { f, r: [-f[1], f[0]] }; };
const at = (s, out, side, up = 0) => { const { f, r } = frame(s); return { x: s.x + f[0] * out + r[0] * side, y: s.top + 0.002 + up, z: s.z + f[1] * out + r[1] * side }; };

// How far a point lies outside a shape (negative: inside), seen from the middle of the table.
const oval = (a, b) => (x, z) => (Math.hypot(x / a, z / b) - 1) * b;
const slab = (a, b, r = 0.02) => (x, z) => Math.hypot(Math.max(Math.abs(x) - a + r, 0), Math.max(Math.abs(z) - b + r, 0)) - r;
const box = (x0, x1, z0, z1) => (x, z) => Math.max(x0 - x, x - x1, z0 - z, z - z1), disc = (cx, cz, r) => (x, z) => Math.hypot(x - cx, z - cz) - r;
// felt: the flat part inside the padded rail. bets: what has to stay free on it.
const TABLE = {
  half: { felt: oval(1.28, 1.13), bets: [] }, baccarat: { felt: oval(1.53, 1.1), bets: [oval(1.55 * 0.79, 1.12 * 0.79)] }, poker: { felt: slab(1.325, 0.645, 0.645), bets: [] },
  roulette: { felt: slab(1.825, 0.745, 0.33), bets: [box(-0.67, 1.55, -0.53, 0.52), disc(-1.22, 0, 0.46)] }, sicbo: { felt: slab(1.425, 0.63, 0.3), bets: [box(-1.25, 1.25, -0.22, 0.42)] }, bigsix: { felt: slab(1.24, 0.3, 0.06), bets: [box(-1.12, 1.12, -0.17, 0.17)] },
};
// The half-circle tables have a drink holder in the rail between every two chairs. Yours is the one on your right.
const HOLDERS = [[1.193, 0.533], [0.823, 0.935], [0.292, 1.157], [-0.292, 1.157], [-0.823, 0.935], [-1.193, 0.533]];
// At the craps table everything stands on top of the high rail, along this line.
const RAIL = (() => { const a = 1.602, b = 0.7, r = 0.437, l = []; for (let x = -(a - r); x <= a - r; x += 0.01) l.push([x, b]); for (const s of [1, -1]) { for (let i = 0; i <= 60; i++) { const t = i / 60 * Math.PI / 2; l.push([s * (a - r + Math.cos(t) * r), b - r + Math.sin(t) * r]); } for (let z = -(b - r); z <= b - r; z += 0.01) l.push([s * a, z]); } return l; })();

// The bets and cards that belong to one seat.
function mine(t, s) {
  if (t.kind === 'poker') { const c = at(s, 0.665, 0.015), b = at(s, 0.83, 0.02); return [disc(c.x - t.x, c.z - t.z, 0.1), disc(b.x - t.x, b.z - t.z, 0.06)]; } if (!HALF.has(t.kind)) return [];
  const spots = SEATED[t.kind] ? Object.values(SEATED[t.kind]).map(([o, d]) => [o, d, 0.055]) : t.variant === 'switch' ? [[0, -0.085, 0.08], [0, 0.085, 0.08]] : [[0, 0, 0.11]]; return spots.map(([o, d, r]) => { const p = place(s.n, o, d); return disc(p.x, p.z, r); });
}
// Finds a place for one thing: as near as possible to where you would put it down, and clear of everything that is there already.
function find(t, s, kind, taken, own, bets) {
  const { f, r } = frame(s), size = SIZE[kind], dir = kind === 'glass' ? 1 : -1, craps = t.kind === 'craps', T = TABLE[HALF.has(t.kind) ? 'half' : t.kind] || TABLE.half, up = craps ? 0.237 : 0; let best = null, low = 1e9, tight = 0;
  const look = (x, z, cost) => { if (cost >= low) return; let bad = 0; if (!craps) { bad += Math.max(0, T.felt(x, z) + size + 0.006); for (const b of bets) bad += Math.max(0, size + 0.004 - b(x, z)); } for (const p of taken) bad += Math.max(0, APART - Math.hypot(p[0] - x, p[1] - z)); if (own) bad += Math.max(0, OWN - Math.hypot(own[0] - x, own[1] - z)); const c = cost + bad * 60; if (c < low) { low = c; best = [x, z]; tight = bad; } };
  const sx = s.x - t.x, sz = s.z - t.z; if (craps) for (const [x, z] of RAIL) { const out = (x - sx) * f[0] + (z - sz) * f[1], side = ((x - sx) * r[0] + (z - sz) * r[1]) * dir; if (out > 0 && out < 0.6 && side > 0.03 && side < 0.4) look(x, z, Math.abs(side - 0.19)); }
  else for (let out = 0.46; out < 0.9; out += 0.02) for (let side = 0.04; side < 0.42; side += 0.02) look(sx + f[0] * out + r[0] * side * dir, sz + f[1] * out + r[1] * side * dir, Math.abs(side - 0.2) + Math.abs(out - 0.57) * 0.8);
  return { p: best, tight, at: { x: t.x + best[0], y: s.top + 0.002 + up, z: t.z + best[1] } };
}
// A whole table at once: every glass, then the ashtrays in between. After that everything gives way a little where it is still tight.
function plan(t) {
  const half = HALF.has(t.kind), bets = [...(TABLE[t.kind]?.bets || []), ...t.seats.flatMap(s => mine(t, s))], put = [];
  for (const kind of ['glass', 'tray']) for (const s of t.seats) { const h = kind === 'glass' && half && s.n > 1 && HOLDERS[s.n - 2]; put.push({ s, kind, fixed: !!h, ...(h ? { p: h, at: { x: t.x + h[0], y: s.top + 0.033, z: t.z + h[1] } } : { p: null }) }); }
  for (let pass = 0; pass < 6 && (!pass || put.some(o => o.tight > 0.002)); pass++) for (const o of put) if (!o.fixed) Object.assign(o, find(t, o.s, o.kind, put.filter(q => q.s !== o.s && q.p).map(q => q.p), put.find(q => q.s === o.s && q !== o)?.p, bets));
  for (const o of put) (o.s.strip ||= {})[o.kind] = o.at;
}
export function strip(s) { if (s.top == null) return null; if (!s.strip) { if (s.table) plan(s.table); else s.strip = s.kind === 'bar' ? { glass: at(s, 0.66, 0.29), tray: at(s, 0.66, -0.3) } : { glass: at(s, 0.5, 0.37), tray: at(s, 0.47, -0.37) }; } return s.strip; }
