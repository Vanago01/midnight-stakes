// Playing cards, chips and the small movements at a table, plus the base every live table shares.
import * as THREE from 'three';
import { TAU, clamp, lerp, rng } from './util.js';
import * as X from './textures.js';

// ---------- chips ----------
export const CHIPS = [
  { v: 5e11, c: '#f1d27a' }, { v: 1e11, c: '#101014' }, { v: 5e10, c: '#7a0f26' }, { v: 1e10, c: '#0f5a7a' }, { v: 5e9, c: '#4b1f7a' }, { v: 1e9, c: '#b8892a' }, { v: 5e8, c: '#0c6b4c' }, { v: 1e8, c: '#8a1430' }, { v: 5e7, c: '#27408b' }, { v: 1e7, c: '#5a5f68' },
  { v: 5e6, c: '#a0480f' }, { v: 1e6, c: '#1d1b22' }, { v: 5e5, c: '#6a2a93' }, { v: 1e5, c: '#0f6a86' }, { v: 5e4, c: '#96233c' }, { v: 25000, c: '#7f8b99' }, { v: 10000, c: '#c08a24' }, { v: 5000, c: '#1f6b3b' }, { v: 1000, c: '#b3801a' }, { v: 500, c: '#5b2a86' }, { v: 250, c: '#c4560f' }, { v: 100, c: '#17151a' }, { v: 50, c: '#b3182a' }, { v: 10, c: '#24529c' }, { v: 5, c: '#8e8674' },
];
export const TRAY = { low: [10, 50, 100, 500], medium: [50, 100, 500, 1000], high: [500, 1000, 5000, 25000], vip: [1000, 5000, 25000, 100000], platinum: [1e4, 5e4, 1e5, 5e5], sapphire: [1e5, 5e5, 1e6, 5e6], emerald: [1e6, 5e6, 1e7, 5e7], ruby: [1e7, 5e7, 1e8, 5e8], onyx: [1e8, 5e8, 1e9, 5e9], diamond: [1e9, 5e9, 1e10, 5e10], crown: [1e10, 5e10, 1e11, 5e11] };
export const short = v => { for (const [k, s] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (v >= k) return v / k + s; return String(v); };
const RAD = 0.0225, TH = 0.0042, geos = new Map(); let mats = null, top = null;
function chipMat(i) {
  mats ||= []; const { v, c } = CHIPS[i]; return mats[i] ||= { side: new THREE.MeshStandardMaterial({ map: X.tex(X.chipSide(c), { repeat: true, aniso: 4 }), roughness: 0.45 }), face: new THREE.MeshStandardMaterial({ map: X.tex(X.chipFace(c, short(v)), { aniso: 8 }), roughness: 0.45 }) };
}
const sideGeo = n => { if (!geos.has(n)) { const g = new THREE.CylinderGeometry(RAD, RAD, TH * n, 24, 1, true), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * n); geos.set(n, g); } return geos.get(n); };
// The fewest chips that make an amount, biggest first: [[index, count], ...]
export function change(amount, most = 40) { const o = []; let left = Math.round(amount), n = 0; CHIPS.forEach(({ v }, i) => { const k = Math.min(Math.floor(left / v), most - n); if (k > 0) { o.push([i, k]); left -= k * v; n += k; } }); return o; }
// A pile standing on the felt; tall amounts spread over several columns.
export function pile(amount, { tall = 12, most = 40, seed = 1 } = {}) {
  const g = new THREE.Group(), r = rng(seed * 97 + amount), chips = change(amount, most), total = chips.reduce((a, c) => a + c[1], 0), cols = Math.max(1, Math.ceil(total / tall)); let col = 0, h = 0;
  if (!top) { top = new THREE.CircleGeometry(RAD, 24); top.rotateX(-Math.PI / 2); }
  const at = c => { const row = Math.floor(c / 3), i = c % 3, w = Math.min(3, cols - row * 3); return [(i - (w - 1) / 2) * RAD * 2.12, -row * RAD * 2.05]; };
  const cap = i => { const [x, z] = at(col), f = new THREE.Mesh(top, chipMat(i).face); f.position.set(x, h * TH + 0.0003, z); f.rotation.y = (r() - 0.5) * 0.7; f.receiveShadow = true; g.add(f); };
  let last = -1;
  for (let [i, k] of chips) while (k > 0) {
    if (h >= tall) { cap(last); col++; h = 0; } const n = Math.min(k, tall - h, 5), [x, z] = at(col), m = new THREE.Mesh(sideGeo(n), chipMat(i).side);
    m.position.set(x + (r() - 0.5) * 0.002, (h + n / 2) * TH, z + (r() - 0.5) * 0.002); m.rotation.y = r() * TAU; m.castShadow = m.receiveShadow = true; g.add(m); h += n; k -= n; last = i;
  }
  if (last >= 0) cap(last); g.userData.h = Math.min(total, tall) * TH; return g;
}

// ---------- cards ----------
export const CW = 0.09, CH = 0.126;
let deck = null;
function cards() {
  if (deck) return deck;
  const t = X.tex(X.cardSheet(), { aniso: 16 }), mat = new THREE.MeshStandardMaterial({ map: t, color: 0xb6b6ba, roughness: 0.6, envMapIntensity: 0.35 }), s = new THREE.Shape(), w = CW / 2, h = CH / 2, r = 0.006;
  s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
  const make = (col, row, back) => { const g = new THREE.ShapeGeometry(s, 5), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (col + 0.012 + (p.getX(i) / CW + 0.5) * 0.976) / 13, 1 - (row + 0.988 - (p.getY(i) / CH + 0.5) * 0.976) / 5); g.rotateX(-Math.PI / 2); if (back) { g.rotateZ(Math.PI); g.translate(0, -0.0005, 0); } return g; };
  return deck = { mat, face: Array.from({ length: 52 }, (_, c) => make(c % 13, Math.floor(c / 13))), back: make(0, 4, true) };
}
// A card lying face up, its top edge towards -z. rotation.y turns it, rotation.z = PI lays it face down.
export function card(c) {
  const d = cards(), g = new THREE.Group(); for (const geo of [d.face[c], d.back]) { const m = new THREE.Mesh(geo, d.mat); m.receiveShadow = true; g.add(m); } g.children[0].castShadow = true; g.rotation.order = 'YXZ'; return g;
}

// A block of n cards lying face down.
const packs = new Map();
export function pack(n) {
  const d = cards(), h = Math.max(0.0004, n * 0.00029), g = new THREE.Group(), side = packs.get('side') || new THREE.MeshStandardMaterial({ color: 0xd9d6cc, roughness: 0.8 }); packs.set('side', side);
  if (!packs.has(n)) packs.set(n, new THREE.BoxGeometry(CW * 0.985, h, CH * 0.985)); const b = new THREE.Mesh(packs.get(n), side), t = new THREE.Mesh(d.back, d.mat); b.position.y = h / 2; b.castShadow = b.receiveShadow = true; t.rotation.z = Math.PI; t.position.y = h + 0.0002; g.add(b, t); g.userData.h = h; g.rotation.order = 'YXZ'; return g;
}
let yellow = null; const cutCard = () => { yellow ||= new THREE.MeshStandardMaterial({ color: 0xe8b423, roughness: 0.4 }); const m = new THREE.Mesh(new THREE.BoxGeometry(CW * 1.03, 0.0008, CH * 1.05), yellow); m.castShadow = true; return m; };

// ---------- a live table ----------
const ease = t => t * t * (3 - 2 * t);
export class Game {
  constructor(ctx, table) {
    Object.assign(this, ctx); this.table = table; this.scene = table.group || this.scene; this.g = new THREE.Group(); this.g.position.set(table.x, table.y + table.h, table.z); this.scene.add(this.g);
    this.moves = []; this.speed = 1; this.clock = 0; this.human = null; this.phase = 'idle'; this.msg = this.sub = '';
    this.dealer = this.crowd.list.find(p => p.role === 'dealer' && p.d.table === table); this.guests = this.crowd.list.filter(p => p.role === 'player' && p.seat.table === table); this.dealer.live = true; for (const p of this.guests) p.live = true;
    this.co = this.run(); this.wait = 0; this.until = null; this.sel = 0; this.tray = TRAY[table.tierKey];
  }
  get tier() { return this.table.tier; }
  // The round is written as a generator: yield seconds to wait, or a test to wait for.
  update(dt) {
    dt *= this.speed; this.clock += dt;
    for (const m of [...this.moves]) {
      m.t += dt; if (m.t < 0) continue; const q = clamp(m.t / m.dur, 0, 1), e = ease(q), o = m.o; if (!m.a) { m.a = { x: o.position.x, y: o.position.y, z: o.position.z, ry: o.rotation.y, rz: o.rotation.z, rx: o.rotation.x }; o.visible = true; }
      const { a, b } = m; o.position.set(lerp(a.x, b.x, e), lerp(a.y, b.y, e) + Math.sin(q * Math.PI) * m.arc, lerp(a.z, b.z, e)); if (b.ry !== undefined) o.rotation.y = lerp(a.ry, b.ry, e); if (b.rz !== undefined) o.rotation.z = lerp(a.rz, b.rz, e); if (b.rx !== undefined) o.rotation.x = lerp(a.rx, b.rx, e);
      if (q >= 1) { this.moves.splice(this.moves.indexOf(m), 1); m.done?.(); }
    }
    this.wait -= dt; let guard = 0;
    while (guard++ < 40) { if (this.until) { if (!this.until()) { this.wait = 0; break; } this.until = null; this.wait = 0; } else if (this.wait > 0) break; this.beat = (this.beat || 0) + 1; const { value } = this.co.next(); if (typeof value === 'function') this.until = value; else this.wait += value || 0; }
    this.tick?.(dt); this.count = (this.count || 0) - dt; if (this.count <= 0) { this.count = 0.25; this.stacks(); }
  }
  move(o, b, dur = 0.3, { arc = 0.03, delay = 0, done } = {}) { this.moves = this.moves.filter(m => m.o !== o || m.done); this.moves.push({ o, b, dur, arc, t: -delay, done }); return o; }
  add(o, x, y, z, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; this.g.add(o); return o; }
  drop(o) { if (o) this.g.remove(o); }
  // Chips each person still has, stacked in front of them.
  stacks() {
    if (this.table.kind === 'craps') return; // craps players keep theirs in the rail
    this.held ||= new Map(); const want = new Map(this.guests.map(p => [p.seat, p.bank || 0])); if (this.human) want.set(this.human, this.purse.free);
    for (const [s, h] of this.held) if (!want.has(s)) { this.drop(h.o); this.held.delete(s); }
    for (const [s, v] of want) { const h = this.held.get(s); if (h && h.v === v) continue; if (h) this.drop(h.o); const q = this.frame(s), o = pile(v, { tall: 12, most: 24, seed: s.n }), out = { roulette: 0.595, sicbo: 0.56, bigsix: 0.545 }[this.table.kind] || 0.67; this.held.set(s, { v, o: this.add(o, s.x - this.table.x + q.f[0] * out - q.r[0] * 0.14, 0, s.z - this.table.z + q.f[1] * out - q.r[1] * 0.14, q.ry) }); }
  }
  // The shuffle, step by step as in a real casino: wash, riffle, riffle, strip, riffle, cut, then the top card is burned.
  // What you see is the routine. The order itself comes from an even shuffle, so no card or player is ever favoured.
  *shuffleShow(decks, at, shoe, discard) {
    const { x, z } = at, n = 26, own = [], keep = o => { own.push(o); return o; }, face = Math.PI, spot = (dx, dz, y = 0.001) => ({ x: x + dx, y, z: z + dz }), hands = (dx, d) => this.point(x + dx, z, d);
    this.msg = 'The cut card is out: time to shuffle'; this.sub = `${decks} decks`; const left = keep(this.add(pack(80), shoe.x, shoe.y, shoe.z)), right = keep(this.add(pack(120), discard.x, 0.001, discard.z)); this.move(left, { ...spot(0.1, 0), ry: 0 }, 0.6, { arc: 0.05 }); this.move(right, { ...spot(-0.1, 0), ry: 0 }, 0.6, { arc: 0.05 }); hands(0, 1); yield 0.75;
    // wash: the cards are spread out and swirled together
    this.msg = 'Washing the cards'; const loose = Array.from({ length: n }, (_, i) => { const c = keep(card(i * 2 % 52)); c.rotation.z = face; this.add(c, x + (i % 2 ? 0.1 : -0.1), 0.02, z); return c; }); left.visible = right.visible = false;
    for (let k = 0; k < 4; k++) { loose.forEach((c, i) => { const a = i * 2.4 + k * 1.5, r = 0.05 + 0.15 * Math.sqrt((i + 0.5) / n); this.move(c, { x: x + Math.cos(a) * r * 1.35, y: 0.002 + i * 0.0006, z: z + Math.sin(a) * r * 0.62, ry: a * 0.7, rz: face }, 0.42, { arc: 0 }); }); hands(k % 2 ? 0.14 : -0.14, 0.42); this.sound('sweep', x, z); yield 0.42; }
    const gather = (y = 0.002) => loose.forEach((c, i) => this.move(c, { x: x + (i % 2 ? 0.062 : -0.062), y: y + (i >> 1) * 0.0022, z, ry: 0, rz: face }, 0.3, { arc: 0.01 }));
    const riffle = function* (word) { this.msg = word; gather(); hands(0.05, 0.4); yield 0.36; this.sound('shuffle', x, z); loose.forEach((c, i) => this.move(c, { x, y: 0.002 + i * 0.0011, z, ry: 0, rz: face }, 0.24, { delay: i * 0.026, arc: 0.028 })); hands(-0.03, 0.9); yield 0.95; }.bind(this);
    yield* riffle('Riffle'); yield* riffle('Riffle again');
    this.msg = 'Strip'; for (let k = 0; k < 4; k++) { const part = loose.slice(n - (k + 1) * 6, n - k * 6); part.forEach((c, i) => this.move(c, { x, y: 0.002 + (k * 6 + i) * 0.0011, z: z + 0.15, ry: 0, rz: face }, 0.22, { arc: 0.03 })); this.sound('flip', x, z); hands(0, 0.24); yield 0.23; } loose.forEach((c, i) => this.move(c, { x, y: 0.002 + i * 0.0011, z, ry: 0, rz: face }, 0.25, { arc: 0 })); yield 0.3;
    yield* riffle('One more riffle');
    this.msg = 'Cutting the cards'; for (const c of loose) c.visible = false; left.visible = right.visible = true; left.position.set(x, 0.001, z); right.position.set(x, 0.0245, z); const cut = keep(cutCard()); this.add(cut, x + 0.16, 0.024, z); this.move(cut, spot(0, 0, 0.0243), 0.35, { arc: 0.02 }); this.sound('card', x, z); hands(0.05, 0.4); yield 0.45; this.move(right, spot(-0.12, 0), 0.3, { arc: 0.04 }); yield 0.32; this.move(left, spot(-0.12, 0, 0.036), 0.3, { arc: 0.04 }); this.move(cut, spot(-0.12, 0, 0.0355), 0.3, { arc: 0.04 }); yield 0.4;
    this.msg = 'Into the shoe'; for (const o of [left, right, cut]) this.move(o, { ...shoe, ry: -0.35 }, 0.5, { arc: 0.08, done: () => this.drop(o) }); this.sound('shuffle', x, z); yield 0.6;
    this.msg = 'The first card is burned'; const burn = keep(card(0)); burn.rotation.set(0, -0.35, face); this.add(burn, shoe.x, shoe.y, shoe.z, -0.35); this.move(burn, { ...discard, y: 0.012, ry: 0, rz: face }, 0.55, { arc: 0.06, done: () => this.drop(burn) }); this.sound('card', x, z); hands(-0.2, 0.5); yield 0.7; for (const o of own) this.drop(o); this.sub = '';
  }
  world(x, y, z) { return new THREE.Vector3(x, y, z).add(this.g.position); }
  // A sound at a place on the table, or at the table itself.
  sound(name, x = 0, z = 0, vol) { this.play?.(name, this.world(x, 0, z), vol); }
  // How the round went for you: a sound, and the people nearby look up when you win well.
  result(net, staked) { if (net > 0) { const big = net >= staked * 5 || net >= this.tier.max; this.sound(big ? 'bigwin' : 'win'); this.react?.(net, staked); if (net >= staked * 10) this.burst?.(this.world(0, 0.5, 0), 70); } else if (net < 0) this.sound('lose'); }
  // Seat-side helpers in table space: where a seat is and which way it faces.
  frame(s) { const f = [Math.sin(s.yaw), Math.cos(s.yaw)]; return { x: s.x - this.table.x, z: s.z - this.table.z, f, r: [-f[1], f[0]], ry: s.yaw - Math.PI }; }
  home(s) { const q = this.frame(s); return { x: q.x + q.f[0] * 0.56, y: 0, z: q.z + q.f[1] * 0.56 }; }
  point(x, z, dur = 0.55) { this.dealer.hand = { pos: this.world(x, 0.02, z), t: 0, dur: dur / this.speed }; }
  gesture(p, act, dur) { p.act = act; p.k = 0; p.timer = p.dur = dur; }
  guestAt(n) { return this.guests.find(p => p.seat.n === n); }
  close() { this.scene.remove(this.g); this.dealer.live = false; this.dealer.hand = null; for (const p of this.guests) p.live = false; }
}