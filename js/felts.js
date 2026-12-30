// The newer tables: Sic Bo, Big Six, Craps, Three Card Poker, Casino War and Dragon Tiger. The rules and payouts are in more.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TAU, clamp } from './util.js';
import { rand, shuffle } from './rules.js';
import { Shoe } from './games.js';
import { BIGSIX, CRAPS, SEATED, SICBO, STOPS, inside, place } from './areas.js';
import * as R from './more.js';
import * as X from './textures.js';
import { die } from './layouts.js';
import { card, pile } from './props.js';
import { Live } from './live.js';
import { fmt } from './save.js';
import { prefs } from './prefs.js';

const sum = o => Object.values(o).reduce((a, b) => a + b, 0), TRAY = { x: 0, y: 0.03, z: 0.06 }, SHOE = { x: 0.53, y: 0.06, z: 0.17 }, DISCARD = { x: -0.62, y: 0.03, z: 0 };
const low = s => s.charAt(0).toLowerCase() + s.slice(1), many = (n, w) => `${n} ${w}`;

// ---------- dice ----------
let diceMats = null; const TURN = { 1: [0, 0], 6: [Math.PI, 0], 3: [-Math.PI / 2, 0], 4: [Math.PI / 2, 0], 2: [0, Math.PI / 2], 5: [0, -Math.PI / 2] };
function dieMesh(size, red) {
  diceMats ||= {}; const m = diceMats[red ? 'r' : 'w'] ||= [2, 5, 1, 6, 3, 4].map(n => new THREE.MeshPhysicalMaterial({ map: X.tex(X.canvas(128, 128, g => { g.fillStyle = red ? '#a3121f' : '#f3eee2'; g.fillRect(0, 0, 128, 128); die(g, n, 64, 64, 118, red ? '#a3121f' : '#f3eee2', red ? '#fff4e6' : '#3a0a12'); })), roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.1 }));
  const o = new THREE.Mesh(new RoundedBoxGeometry(size, size, size, 3, size * 0.12), m); o.castShadow = true; return o;
}
// The way a die lies with n on top, turned by yaw.
const lying = (n, yaw) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(TURN[n][0], 0, TURN[n][1])));

// ---------- what these tables share: chips on painted boxes, betting, and moving the chips when it is settled ----------
class Felt extends Live {
  constructor(ctx, table, areas) { super(ctx, table); this.guestBets = []; this.areas = areas; this.back = false; table.past ??= []; this.glow = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.2, depthWrite: false }); this.mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.glow); this.mark.visible = false; this.g.add(this.mark); }
  get kind() { return this.table.kind; }
  get book() { return this.kind + '-' + this.table.tierKey; }
  get atRisk() { return this.locked ? this.locked.staked : 0; }
  get wantLean() { return !!this.human && !this.back; }
  // ---------- what the shared table needs to know ----------
  get ids() { return this.idList ||= this.names ? Object.keys(this.names) : this.areas.map(a => a.id); }
  get most() { return this.tier.max; }
  wish(p) { p.bank ??= this.tier.min * (25 + rand(60)); if (p.bank < this.tier.min * 8) p.bank = this.tier.min * 50; const l = this.guestBet(p); return [l, p.bank - l.reduce((a, [, n]) => a + n, 0)]; }
  stake(p, id, n) { const q = this.spot(id, p.seat); this.guestBets.push({ p, id, n, o: this.add(pile(n, { seed: p.seat.n }), q.x, 0, q.z, q.ry) }); this.sound('chip', q.x, q.z); }
  wipe(p) { this.guestBets = this.guestBets.filter(g => { if (g.p !== p) return true; this.drop(g.o); return false; }); }
  own() { return Object.entries(this.placed).filter(([, v]) => v); }
  setOwn(l) { this.clearBets(); for (const [id, v] of l) { this.placed[id] = v; this.draw(id); } this.purse.staged = this.total; }
  // Everyone with chips down, you included, from the last seat to the first.
  dealt() { return [...this.guests.filter(p => this.guestBets.some(g => g.p === p)).map(p => ({ p, seat: p.seat, bets: Object.fromEntries(this.guestBets.filter(g => g.p === p).map(g => [g.id, g.n])) })), ...(this.human && this.total ? [{ me: true, seat: this.human, bets: { ...this.placed } }] : [])].sort((a, b) => b.seat.n - a.seat.n); }
  area(id) { return this.areas.find(a => a.id === id); }
  refuse() { return ''; } // why a bet is not allowed
  spot(id, seat) { const a = this.area(id); if (!seat || seat === this.human) return { x: a.x, z: a.z, ry: 0 }; const n = seat.n, w = a.x1 - a.x0, d = a.z1 - a.z0; return { x: a.x + (n % 2 ? 1 : -1) * Math.min(w * 0.3, 0.05 + 0.07 * (n >> 1)), z: a.z + (n % 3 - 1) * d * 0.16, ry: 0 }; }

  sitIn(seat) { this.human = seat; this.ready = false; this.sat?.(); if (this.phase !== 'bet') { this.msg ||= 'Round in progress'; } this.view(); if (this.phase === 'bet') this.again(); }
  leave() { this.sure = null; if (this.locked) { this.purse.d.round = null; this.count1(-1); this.purse.save(); this.forfeit(this.locked.staked); this.locked = null; for (const o of this.piles.values()) this.toTray(o); this.piles.clear(); this.placed = {}; this.order = []; } else this.clearBets(); this.mark.visible = false; this.hot = null; this.choice = 'gone'; this.human = null; }
  count1(net) { const s = this.purse.d.stats; s.other.n++; if (net > 0) { s.other.won++; s.best = Math.max(s.best, net); } }
  toTray(o, delay = 0) { this.move(o, this.bankAt, 0.5, { delay, done: () => this.drop(o) }); }
  draw(id) { this.drop(this.piles.get(id)); this.piles.delete(id); const n = this.placed[id]; if (!n || !this.human) return null; const p = this.spot(id, this.human), o = this.add(pile(n, { tall: 10, most: 20 }), p.x, 0, p.z, p.ry); this.piles.set(id, o); return o; }
  unput(id, v) { this.placed[id] -= v; if (!this.placed[id]) { delete this.placed[id]; this.drop(this.piles.get(id)); this.piles.delete(id); } else this.draw(id); this.purse.staged = this.total; }
  put(id, v, quiet) {
    if (this.phase !== 'bet' || !this.human) return false; const no = t => { if (!quiet) this.say(t); return false; }, why = this.refuse(id, v); if (why) return no(why); if (v > this.purse.free) return no('You do not have enough chips for that.'); if ((this.placed[id] || 0) + v > this.tier.max) return no(`The most on one bet here is ${fmt(this.tier.max)}.`); if (this.link && !this.placed[id] && this.own().length >= 30) return no('You can cover up to 30 spots when you play with friends.');
    this.placed[id] = (this.placed[id] || 0) + v; this.note(id, v); this.purse.staged = this.total; const p = this.spot(id, this.human); this.toss(v, { ...p, y: this.piles.get(id)?.userData.h || 0 }, () => this.draw(id)); if (!quiet) { this.player.reach(this.world(p.x, 0.05, p.z)); this.sound('chip', p.x, p.z); } return true;
  }
  clearBets() { for (const id of Object.keys(this.placed)) { this.placed[id] = 0; this.draw(id); } this.placed = {}; this.order = []; this.purse.staged = 0; }
  at(x, z) { return inside(this.areas, x, z); }
  light(a) { this.hot = a || null; const m = this.mark; m.visible = !!a; if (a) { m.position.set(a.x, 0.0018, a.z); m.rotation.y = a.ry || 0; m.scale.set((a.x1 - a.x0 || a.w) - 0.008, 1, (a.z1 - a.z0 || a.d) - 0.008); } }
  hover(x, z) { const a = this.human && this.phase === 'bet' ? this.at(x, z) : null; if (a !== this.hot) this.light(a); return !!a; }
  click(x, z) { const a = this.human && this.phase === 'bet' && this.at(x, z); if (a) { this.light(a); this.put(a.id, this.tray[this.sel]); } }
  do(id) {
    if (this.common(id)) return; if (id.startsWith('chip')) { this.sel = +id.slice(4); if (this.main && this.phase === 'bet') this.put(this.main, this.tray[this.sel]); return; } if (id === 'skip') { this.speed = 3; return; } if (id === 'lean') { this.back = !this.back; return this.view(); } if (this.phase === 'ask') { if (this.asks.some(a => a.id === id && !a.off)) this.choice = id; return; } if (this.phase !== 'bet') return;
    if (id === 'clear') this.clearBets(); if (id === 'repeat') this.repeat(); if (id === 'go' && this.total) this.ready = true; if (id === 'watch') { this.clearBets(); this.ready = true; }
  }
  has(id) { return !!this.area(id); }
  get canRepeat() { const l = this.last; return !!l && !this.total && sum(l) > 0 && sum(l) <= this.purse.free; }
  repeat() { if (this.canRepeat) { this.together(() => { for (const [k, v] of Object.entries(this.last)) if (this.has(k)) this.put(k, v, true); }); this.sound('chips', 0, 0.3); } }
  key(code) {
    if (this.commonKey(code)) return true; if (/^Digit[1-6]$/.test(code) && this.phase === 'bet') { const i = +code[5] - 1; if (i < this.tray.length) this.do('chip' + i); return true; } if (this.phase === 'ask') { const a = this.asks.find(a => 'Key' + a.key === code || a.key === code); if (a) { this.do(a.id); return true; } }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code]; if (dir && this.phase === 'bet') { const h = this.hot; let best = null, bs = 1e9; if (!h) best = this.areas[0]; else for (const b of this.areas) { const dx = b.x - h.x, dz = b.z - h.z, on = dx * dir[0] + dz * dir[1], off = Math.abs(dx * dir[1]) + Math.abs(dz * dir[0]), s = on + off * 3; if (on > 0.01 && s < bs) { bs = s; best = b; } } if (best) this.light(best); return true; }
    if (code === 'Enter' && this.phase === 'bet' && this.hot) { this.put(this.hot.id, this.tray[this.sel]); return true; }
    const map = this.phase === 'bet' ? { Space: this.total ? 'go' : 'watch', KeyC: 'clear', KeyR: 'repeat', KeyV: 'lean' } : { Space: 'skip', KeyV: 'lean' }; if (map[code]) { this.do(map[code]); return true; } return false;
  }
  state() {
    const p = this.purse, t = this.total, l = this.last, h = this.hot, o = { say: this.msg, sub: this.sub, chips: [], acts: [], past: this.table.past, tools: this.tools(), switches: this.switches() }, lean = { id: 'lean', label: this.back ? 'Lean in' : 'Sit back', key: 'V' };
    if (this.phase === 'bet') {
      if (this.sure) return this.asking(o); const lt = l ? sum(l) : 0; o.say = t ? 'Ready when you are' : 'Place your bets'; o.sub = this.auto && !h ? `Your last bets are down again. Press ${this.go}, or change them.` : h ? `${h.name} pays ${h.pay}${this.placed[h.id] ? `. You have ${fmt(this.placed[h.id])} on it.` : '.'}` : p.free < this.tier.min && !t ? `You need ${fmt(this.tier.min)} chips to play here. Try a lower table.` : this.hint;
      o.chips = this.tray.map((v, i) => ({ v, id: 'chip' + i, on: i === this.sel, off: v > p.free })); o.acts = t ? [{ id: 'go', label: this.go, key: 'Space', gold: 1, off: this.ready }, lean] : [{ id: 'repeat', label: lt ? `Repeat ${fmt(lt)}` : 'Repeat', key: 'R', off: !this.canRepeat, gold: 1 }, { id: 'watch', label: 'Sit this one out', key: 'Space' }, lean];
    } else if (this.phase === 'ask') o.acts = this.asks; else o.acts = [...(this.speed === 1 ? [{ id: 'skip', label: 'Speed up', key: 'Space' }] : []), lean];
    return o;
  }
  labels() { return []; }

  // ---------- a round ----------
  *run() { for (;;) { yield* this.betting(); yield* this.round(); } }
  *betting() {
    this.guestBets = []; this.phase = 'bet'; if (this.human) this.view(); this.begin(); const t0 = this.clock;
    yield* this.others(0.3); yield* this.open(t0);
  }
  // Take the bets. back: what will come back if the page is closed now; it is saved before anything is shown.
  take(back, text) { this.phase = 'busy'; this.light(null); this.sub = ''; if (!this.human || !this.total) return null; this.purse.staged = 0; if (!this.purse.take(this.total)) { this.clearBets(); return null; } this.locked = { staked: this.total, back }; this.purse.d.last[this.book] = { ...this.placed }; this.keep(back, text); return this.locked; }
  keep(back, text) { this.locked.back = back; this.purse.d.round = { game: 'felt', kind: this.kind, name: this.table.label, back, staked: this.locked.staked, text }; this.purse.save(); }
  raise(n) { if (!this.purse.take(n)) return false; this.locked.staked += n; return true; }
  // Pay what came back, and say how it went.
  finish(says, extra = {}) { const m = this.locked; if (!m) { this.msg = says; this.sub = ''; return; } const net = m.back - m.staked; this.purse.give(m.back); this.purse.d.round = null; this.count1(net); this.purse.save(); this.locked = null; this.purse.tell?.('round', { game: this.kind, tier: this.table.tierKey, table: this.table.id, bet: m.staked, net, ...extra }); this.msg = net > 0 ? `You win ${fmt(net)}` : net < 0 ? `You lose ${fmt(-net)}` : 'Your bet comes back'; this.sub = says + '.'; this.result(net, m.staked); }
  // Move one pile: gone to the tray, or paid and sent home. back: what it brings, itself included.
  settle(o, seat, n, back, i, p) { const home = this.home(seat); if (p) { p.bank += back; this.tally(p, back - n); if (back > n) this.gesture(p, 'cheer', 2); } if (!back) return this.collect(o, this.bankAt, i); this.out.push([o, home]); if (back > n) this.out.push([this.paying(back - n, this.bankAt, { x: o.position.x + 0.05, z: o.position.z + 0.012 }, i, seat.n + i), home]); }
  *payout(wins) { // wins(id, n): what a bet brings back
    const all = this.guestBets.map(g => [g.o, g.p.seat, g.n, wins(g.id, g.n), g.p]); if (this.human) for (const [id, o] of this.piles) all.push([o, this.human, this.placed[id], wins(id, this.placed[id])]); this.out = this.settleAll(all); this.piles.clear(); this.placed = {}; this.order = []; this.sound('chips', 0, 0.2, 0.6); yield Math.max(1.7, this.settling + 0.5); for (const [o, h] of this.out) this.move(o, h, 0.5, { arc: 0.02, done: () => this.drop(o) }); yield 0.6;
  }
}

// ---------- Sic Bo ----------
export class SicBoTable extends Felt {
  constructor(ctx, table) { super(ctx, table, SICBO); this.go = 'Shake the dice'; this.hint = 'Pick a chip, then a box: click it, or use the arrow keys and Enter.'; this.bankAt = { x: -0.62, y: 0.03, z: -0.5 }; const [x, z] = table.dome; this.c = [x, z]; this.dice = [0, 1, 2].map(i => { const d = dieMesh(0.034); this.g.add(d); return d; }); this.lie([1 + rand(6), 1 + rand(6), 1 + rand(6)]); }
  lie(v) { this.v = v; const a = Math.random() * TAU; this.dice.forEach((d, i) => { const b = a + i * TAU / 3; d.position.set(this.c[0] + Math.cos(b) * 0.034, 0.034, this.c[1] + Math.sin(b) * 0.034); d.quaternion.copy(lying(v[i], Math.random() * TAU)); }); }
  tick() { // the dice jump about in the glass dome while they are shaken
    if (this.shake) this.dice.forEach((d, i) => { const a = this.clock * 21 + i * 2.1; d.position.set(this.c[0] + Math.cos(a) * 0.036, 0.034 + 0.03 * Math.abs(Math.sin(a * 1.7)), this.c[1] + Math.sin(a * 1.3) * 0.036); d.rotation.set(a * 1.1, a * 0.7, a * 1.4); });
  }
  view() { const q = this.frame(this.human); this.player.leanGoal = this.world(q.x * 0.55, 0.95, 0.8 + Math.min(0, q.z - 1) * 0.3); this.player.glance(this.world(q.x * 0.25, 0, -0.02)); }
  guestBet(p) { const m = this.tier.min, k = rand(4); return [[k < 2 ? 'small' : k < 3 ? 'big' : 'n' + (1 + rand(6)), m * (1 + rand(4))], ...(rand(3) ? [] : [['s' + (4 + rand(14)), m]])]; }
  *round() {
    const v = this.fair('dice', () => R.roll(3)), total = v[0] + v[1] + v[2], triple = v[0] === v[1] && v[1] === v[2], says = `${v.join(', ')} makes ${total}${triple ? ', a triple' : total > 10 ? ', big' : ', small'}`, wins = (id, n) => { const w = R.sicbo(id, v); return w < 0 ? 0 : n + n * w; };
    this.msg = 'No more bets'; this.take(R.payAll(this.placed, id => R.sicbo(id, v)), `The dice showed ${v.join(', ')}`); if (this.human) this.player.glance(this.world(this.c[0] * 0.8, 0.05, this.c[1] + 0.15)); this.point(this.c[0], this.c[1], 2.6); yield 0.6; this.msg = 'Shaking the dice'; this.shake = true; for (let i = 0; i < 9; i++) { this.sound('dice', ...this.c, 0.8); yield 0.17; } this.shake = false; this.lie(v); yield 0.9; this.show = true; this.finish(says[0].toUpperCase() + says.slice(1), { total });
    this.table.past = [{ t: String(total), c: triple ? 'green' : total > 10 ? 'red' : 'blue', n: says }, ...this.table.past].slice(0, 12); yield 0.7; if (this.human) this.view(); yield* this.payout(wins); this.show = false;
  }
  labels() { return this.show ? [{ at: this.world(this.c[0], 0.1, this.c[1]), text: `${this.v.join(' + ')} = ${this.v[0] + this.v[1] + this.v[2]}`, dealer: true }] : []; }
}

// ---------- the Big Six wheel ----------
export class BigSixTable extends Felt {
  constructor(ctx, table) { super(ctx, table, BIGSIX); this.go = 'Spin the wheel'; this.hint = 'Pick a chip, then a number: click it, or use the arrow keys and Enter.'; this.bankAt = { x: 0.72, y: 0.02, z: -0.24 }; this.rotor = table.rotor; }
  view() { const q = this.frame(this.human); this.player.leanGoal = this.world(q.x * 0.6, 0.72, 0.72); this.player.glance(this.world(q.x * 0.3, 0.02, 0)); }
  guestBet() { const ids = ['w1', 'w1', 'w2', 'w2', 'w5', 'w10', 'w20', 'wstar']; return [[ids[rand(8)], this.tier.min * (1 + rand(3))]]; }
  tick(dt) { const s = this.spin; if (!s) return; s.t += dt; const q = clamp(s.t / s.dur, 0, 1), e = 1 - Math.pow(1 - q, 2.6), a = s.a + (s.b - s.a) * e, k = Math.floor(a / (TAU / 54) + 0.5); if (k !== s.k) { s.k = k; if (this.clock - (s.last || 0) > 0.045) { s.last = this.clock; this.play?.('peg', this.world(0, 1.5, -0.8), 0.6); } } this.rotor.rotation.z = a; if (q >= 1) this.spin = null; }
  close() { super.close(); if (this.spin) this.rotor.rotation.z = this.spin.b; }
  *round() {
    const stop = this.fair('spin', () => R.bigSpin()), id = STOPS[stop], name = { crown: 'the Crown', star: 'the Star' }[id] || id; this.msg = 'No more bets'; this.take(R.payAll(this.placed, b => R.bigsix(b, stop)), `The wheel stopped on ${name}`); this.point(0.2, -0.3, 0.7); if (this.human) this.player.glance(this.world(0, 0.72, -0.7)); yield 0.5; this.msg = 'The wheel is spinning';
    const a = this.rotor.rotation.z % TAU, b = stop * TAU / 54 + (Math.random() - 0.5) * TAU / 54 * 0.76; let end = b; while (end < a + TAU * 4) end += TAU; this.spin = { t: 0, dur: 7.5, a, b: end, k: 0 }; yield () => !this.spin; yield 0.5; this.finish(`The wheel stops on ${name}`, { stop: id }); const c = { 1: 'grey', 2: 'green', 5: 'red', 10: 'blue', 20: 'purple' }[id] || 'gold'; this.table.past = [{ t: { crown: '♛', star: '★' }[id] || id, c, n: name }, ...this.table.past].slice(0, 12); yield 0.9; if (this.human) this.view(); yield* this.payout((b, n) => { const w = R.bigsix(b, stop); return w < 0 ? 0 : n + n * w; });
  }
}

// ---------- Craps: bets stay up from throw to throw, so your chips are saved with them ----------
const PLACES = [4, 5, 6, 8, 9, 10], NAME = id => (/^c\d/.test(id) ? `Come on ${id.slice(1)}` : /^d\d/.test(id) ? `Don't Come on ${id.slice(1)}` : CRAPS.find(a => a.id === id)?.name || id);
export class CrapsTable extends Felt {
  constructor(ctx, table) {
    super(ctx, table, CRAPS); this.c = new R.Craps({ point: table.point || 0 }); this.fresh = []; this.bankAt = { x: -0.03, y: 0.03, z: -0.47 }; this.sets = new Map(); this.dice = [0, 1].map(i => { const d = dieMesh(0.03, true); d.position.set(0.72 + i * 0.05, 0.015, -0.36); d.quaternion.copy(lying(3 + i, 0.4 * i)); this.g.add(d); return d; });
    const puck = on => X.tex(X.canvas(128, 128, g => { g.fillStyle = on ? '#f4f1ea' : '#15141a'; g.fillRect(0, 0, 128, 128); g.fillStyle = on ? '#15141a' : '#f4f1ea'; g.font = `700 52px ${X.SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(on ? 'ON' : 'OFF', 64, 68); })); this.faces = [puck(false), puck(true)]; this.puck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 32), [new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.4 }), this.puckFace = new THREE.MeshStandardMaterial({ map: this.faces[0], roughness: 0.35 }), new THREE.MeshStandardMaterial({ color: 0x1a1a1e })]); this.puck.rotation.y = Math.PI / 2; this.puck.castShadow = true; this.g.add(this.puck); this.showPoint(true);
  }
  showPoint(now) { const n = this.c.point, a = n ? this.area('p' + n) : { x: -1.2, z0: -0.4 }, p = { x: a.x, y: 0.006, z: a.z0 + (n ? 0.02 : 0.02) }; this.table.point = n; this.puckFace.map = this.faces[n ? 1 : 0]; if (now) this.puck.position.set(p.x, p.y, p.z); else this.move(this.puck, p, 0.5, { arc: 0.05 }); }
  get ids() { return this.idList ||= [...CRAPS.map(a => a.id), ...PLACES.map(n => 'c' + n), ...PLACES.map(n => 'd' + n)]; }
  get most() { return this.tier.max * 12; }
  extra() { return this.c.point; }
  set1(p) { let s = this.sets.get(p); if (!s) this.sets.set(p, s = { c: new R.Craps({ point: this.c.point }), o: new Map() }); return s; }
  newRound() { super.newRound(); for (const p of [...this.sets.keys()]) if (!this.guests.includes(p)) { for (const o of this.sets.get(p).o.values()) this.drop(o); this.sets.delete(p); } for (const p of this.guests) { p.down = Object.entries(this.set1(p).c.bets).filter(([, n]) => n); p.enc = this.words(p.down); } }
  wishes() { return this.npcs.map(p => { const [l, left] = this.wish(p); return [p.seat.n, '', this.words(l), left]; }).filter(e => e[2]); }
  wish(p) {
    const s = this.set1(p), m = this.tier.min; s.c.point = this.c.point; p.bank ??= m * (30 + rand(60)); if (p.bank < m * 12) p.bank = m * 60; const l = Object.entries(s.c.bets).filter(([, n]) => n); let left = p.bank;
    const want = !this.c.point && !s.c.bets.pass && !s.c.bets.dont ? [[rand(6) ? 'pass' : 'dont', m * (1 + rand(3))]] : this.c.point && !rand(3) ? [[['field', 'p6', 'p8', 'come', 'h6', 'eleven'][rand(6)], m]] : []; for (let [id, n] of want) { if (s.c.bets[id] || s.c.no(id)) continue; if (id === 'p6' || id === 'p8') n = n * 6 / 5; left -= n; l.push([id, n]); } return [l, left];
  }
  stake(p, id, n) { const s = this.set1(p); s.c.point = this.c.point; s.c.bets[id] = n; this.lay(p, s, id); const q = this.spot(id, p.seat); this.sound('chip', q.x, q.z); }
  wipe(p) { const s = this.set1(p); for (const o of s.o.values()) this.drop(o); s.o.clear(); for (const k of Object.keys(s.c.bets)) delete s.c.bets[k]; if (p.mate) this.sets.delete(p); }
  own() { return Object.entries(this.c.bets).filter(([, n]) => n); }
  // Chips the round does not count come back to you.
  setOwn(l) { const want = new Map(l); for (const [id, n] of this.own()) { const more = n - (want.get(id) || 0); if (more > 0 && this.c.bets[id]) this.down(id, Math.min(more, this.c.bets[id])); } this.fresh = []; this.store(); }
  // The table you join may have another point than the one you saw.
  joins(T) { if (T.x === this.c.point || (T.x && !PLACES.includes(T.x))) return; if (this.human && this.total) { this.setOwn([]); this.say('This table is on another point, so your chips came back.'); } this.c.point = T.x; for (const s of this.sets.values()) s.c.point = T.x; this.showPoint(); }
  get total() { return this.c.total; }
  get atRisk() { return Object.entries(this.c.bets).reduce((a, [id, n]) => a + (this.c.held(id) ? n : 0), 0); }
  spot(id, seat) { const m = id.match(/^([cd])(\d+)$/), a = m ? this.area('p' + m[2]) : this.area(id), k = !seat || seat === this.human ? 0 : seat.n; if (m) return { x: a.x + (m[1] === 'c' ? -0.075 : 0.075), z: a.z0 + 0.085 + (k % 2) * 0.03, ry: 0 }; const w = a.x1 - a.x0, x = w > 0.6 && seat ? clamp(seat.x - this.table.x, a.x0 + 0.12, a.x1 - 0.12) : a.x + (k ? (k % 2 ? 1 : -1) * Math.min(w * 0.3, 0.06) : 0); return { x, z: a.z + (id[0] === 'p' && id.length < 4 ? 0.05 : 0), ry: 0 }; }
  sat() { this.c = new R.Craps({ point: this.c.point }); this.fresh = []; }
  // stake: chips are taken as soon as they are placed, and saved with the point
  store() { this.purse.d.round = this.c.total ? { game: 'craps', ...this.c.toJSON() } : null; this.purse.save(); }
  draw(id) { this.drop(this.piles.get(id)); this.piles.delete(id); const n = this.c.bets[id]; if (!n || !this.human) return null; const p = this.spot(id, this.human), o = this.add(pile(n, { tall: 10, most: 20 }), p.x, 0, p.z); this.piles.set(id, o); return o; }
  // A 6 or an 8 is bought in steps of 6 for every 5.
  six(id) { return id === 'p6' || id === 'p8' ? 1.2 : 1; }
  cap(id) { return this.c.most(id, this.tier.max) * this.six(id); }
  cost(id, n) { return n * this.six(id); }
  room(id) { return this.c.no(id) ? 0 : Math.max(0, Math.floor(Math.min(this.purse.chips, this.cap(id) - (this.c.bets[id] || 0)) / this.six(id) / this.tray[0]) * this.tray[0]); }
  get allSpot() { return this.spotId && this.c.bets[this.spotId] && !this.c.no(this.spotId) ? this.spotId : null; }
  get myBet() { return this.c.total; }
  get canRepeat() { const l = this.last; return !!l && !this.total && !this.c.point && sum(l) <= this.purse.free; }
  repeat() { this.together(() => { for (const [k, v] of Object.entries(this.last || {})) if (!this.c.bets[k] && !this.c.no(k)) this.put(k, v / this.six(k), true); }); }
  again() { super.again(); if (prefs.repeat && this.total) this.auto = true; }
  undo() { const l = this.fresh.at(-1); if (!l) return; while (this.fresh.at(-1)?.[2] === l[2]) { const [id, v] = this.fresh.pop(); if ((this.c.bets[id] || 0) >= v) this.down(id, v); } this.store(); this.sound('chip', 0, 0.4, 0.5); }
  // Double: what you put down for this roll, once more.
  twice() { const own = {}; for (const [id, v] of this.fresh) own[id] = (own[id] || 0) + v; const l = Object.entries(own).filter(([id]) => this.c.bets[id]); if (!l.length) return; if (sum(own) > this.purse.chips) return this.say('You do not have enough chips to double that.'); if (l.some(([id, v]) => this.c.no(id) || this.c.bets[id] + v > this.cap(id) + 0.01)) return this.say('That would go over the most you can bet on one spot.'); this.together(() => { for (const [id, v] of l) this.put(id, v / this.six(id), true); }); this.sound('chips', 0, 0.4); }
  tools() { if (this.phase !== 'bet' || this.sure) return []; const id = this.allSpot, n = id ? this.room(id) : 0, own = this.fresh.reduce((a, f) => a + f[1], 0), loose = Object.keys(this.c.bets).some(k => !this.c.held(k)); return [...(this.fresh.length ? [{ id: 'undo', label: 'Undo', key: 'Z' }] : []), ...(loose ? [{ id: 'clear', label: 'Clear', key: 'C' }] : []), ...(this.fresh.length ? [{ id: 'twice', label: 'Double', key: 'X', off: own > this.purse.chips }] : []), ...(n ? [{ id: 'all', label: this.cost(id, n) > this.purse.chips - this.tray[0] ? 'All in' : 'Max bet', key: 'A' }] : [])]; }
  put(id, v, quiet) {
    if (this.phase !== 'bet' || !this.human) return false; const no = t => { if (!quiet) this.say(t); return false; }, c = this.c, why = c.no(id), most = c.most(id, this.tier.max), have = c.bets[id] || 0; if (why) return no(why); if (id === 'p6' || id === 'p8') v = v * 6 / 5; if (id === 'odds') v = Math.min(v, most - have);
    if (id === 'odds' && v <= 0) return no(`Odds here go up to ${fmt(most)} with this point.`); if (v > this.purse.chips) return no('You do not have enough chips for that.'); if (have + v > most * (id === 'p6' || id === 'p8' ? 1.2 : 1)) return no(`The most on one bet here is ${fmt(most)}.`);
    this.purse.take(v); c.bets[id] = have + v; this.fresh.push([id, v, this.batch || -this.fresh.length - 1]); this.spotId = id; const p = this.spot(id, this.human); this.toss(v, { ...p, y: this.piles.get(id)?.userData.h || 0 }, () => this.draw(id)); this.store(); if (!quiet) { this.player.reach(this.world(p.x, 0.05, p.z)); this.sound('chip', p.x, p.z); } return true;
  }
  down(id, n) { const b = this.c.bets; this.purse.give(n); b[id] -= n; if (!b[id]) delete b[id]; if (id === 'pass' && !b.pass && b.odds) this.down('odds', b.odds); this.draw(id); }
  clearBets() { for (const id of Object.keys(this.c.bets)) if (!this.c.held(id) && this.c.bets[id]) this.down(id, this.c.bets[id]); this.fresh = []; this.store(); }
  leave() { this.sure = null; this.clearBets(); this.purse.staged = 0; if (this.c.total) { this.count1(-1); this.forfeit(this.c.total); for (const o of this.piles.values()) this.toTray(o); } this.piles.clear(); this.c = new R.Craps({ point: this.c.point }); this.purse.d.round = null; this.purse.save(); this.light(null); this.human = null; }
  do(id) {
    if (this.common(id)) return; if (id.startsWith('chip')) { this.sel = +id.slice(4); return; } if (id === 'skip') { this.speed = 3; return; } if (id === 'lean') { this.back = !this.back; return this.view(); } if (this.phase !== 'bet') return;
    if (id === 'clear') this.clearBets(); if (id === 'repeat') this.repeat(); if (id === 'go' || id === 'watch') this.ready = true;
  }
  view() { const q = this.frame(this.human); this.player.leanGoal = this.world(q.x * 0.55, 1.22, q.z > 0.5 ? 0.72 : q.z); this.player.glance(this.world(clamp(q.x, -0.8, 0.8) * 0.6, 0, 0.06)); }
  state() {
    const p = this.purse, t = this.total, h = this.hot, l = this.last, pt = this.c.point, o = { say: this.msg, sub: this.sub, chips: [], acts: [], past: this.table.past, tools: this.tools(), switches: this.switches() }, lean = { id: 'lean', label: this.back ? 'Lean in' : 'Stand back', key: 'V' };
    if (this.phase !== 'bet') { o.acts = [...(this.speed === 1 ? [{ id: 'skip', label: 'Speed up', key: 'Space' }] : []), lean]; return o; }
    if (this.sure) return this.asking(o); o.say = pt ? `The point is ${pt}` : 'Come-out roll'; o.sub = h ? `${h.name} pays ${h.pay}${this.c.bets[h.id] ? `. You have ${fmt(this.c.bets[h.id])} on it.` : '.'}` : t || p.free >= this.tier.min ? (pt ? `Roll ${pt} again before a 7 and the Pass Line wins.` : 'Start with the Pass Line. 7 or 11 wins, 2, 3 or 12 loses.') : `You need ${fmt(this.tier.min)} chips to play here. Try a lower table.`;
    o.chips = this.tray.map((v, i) => ({ v, id: 'chip' + i, on: i === this.sel, off: v > p.free })); const lt = l && !t ? sum(l) : 0; o.acts = [...(lt && !pt ? [{ id: 'repeat', label: `Repeat ${fmt(lt)}`, key: 'R', off: lt > p.free, gold: 1 }] : []), { id: 'go', label: t ? 'Roll the dice' : 'Watch a roll', key: 'Space', gold: t ? 1 : 0, off: this.ready }, lean]; return o;
  }
  key(code) { if (code === 'Space' && this.phase === 'bet') { this.do('go'); return true; } return super.key(code); }
  *betting() {
    this.fresh = []; this.phase = 'bet'; if (this.human) this.view(); this.begin(); const t0 = this.clock;
    yield* this.others(0.3); yield* this.open(t0, 4);
  }
  betOf(p) { return this.sets.get(p)?.c.total || 0; }
  lay(p, s, id) { this.drop(s.o.get(id)); s.o.delete(id); const n = s.c.bets[id]; if (!n) return; const q = this.spot(id, p.seat); s.o.set(id, this.add(pile(n, { seed: p.seat.n, tall: 10, most: 20 }), q.x, 0, q.z)); }
  // Both dice fly down the table, hit the far wall and tumble back.
  throwDice(v) { this.fly = { t: 0, d: this.dice.map((o, i) => { const z0 = (i - 0.5) * 0.07, end = { x: -0.62 + Math.random() * 0.5 + i * 0.09, z: -0.08 + Math.random() * 0.2 + (i - 0.5) * 0.12 }; return { o, z0, end, q: lying(v[i], Math.random() * TAU), axis: new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, 1).normalize(), turns: 17 + Math.random() * 7, late: i * 0.05 }; }) }; }
  tick(dt) {
    const f = this.fly; if (!f) return; f.t += dt; let live = false; const q = new THREE.Quaternion();
    for (const d of f.d) {
      const t = Math.max(0, f.t - d.late), W = -1.33, legs = [[0, 0.5, 1.25, W, 0.17, 0.34, 0.1], [0.5, 0.78, W, W + (d.end.x - W) * 0.55, 0.1, 0.015, 0.05], [0.78, 1.0, W + (d.end.x - W) * 0.55, W + (d.end.x - W) * 0.86, 0.015, 0.015, 0.035], [1.0, 1.2, W + (d.end.x - W) * 0.86, d.end.x, 0.015, 0.015, 0.012]], leg = legs.find(l => t < l[1]) || legs[3], u = clamp((t - leg[0]) / (leg[1] - leg[0]), 0, 1), k = clamp(t / 1.2, 0, 1);
      d.o.position.set(leg[2] + (leg[3] - leg[2]) * u, leg === legs[0] ? 0.3 + (0.1 - 0.3) * u + 0.09 * Math.sin(Math.PI * u) : leg[4] + (leg[5] - leg[4]) * u + leg[6] * Math.sin(Math.PI * u), d.z0 + (d.end.z - d.z0) * Math.pow(k, 1.3)); d.o.quaternion.copy(q.setFromAxisAngle(d.axis, d.turns * Math.pow(1 - k, 1.6))).multiply(d.q); const i = legs.indexOf(leg); if (i !== d.leg) { d.leg = i; if (i) this.sound('dice', d.o.position.x, d.o.position.z, 1 - i * 0.2); } if (k < 1) live = true;
    }
    if (!live) this.fly = null;
  }
  *round() {
    const v = this.fair('dice', () => R.roll(2)), t = v[0] + v[1], had = this.c.point, mine = !!this.human && this.c.total > 0; this.phase = 'busy'; this.light(null); this.sub = ''; if (mine) { const k = {}; for (const [id, n] of Object.entries(this.c.bets)) if (CRAPS.some(a => a.id === id)) k[id] = n; this.purse.d.last[this.book] = k; }
    const before = mine ? this.c.total : 0, res = this.c.roll(v), gain = mine ? res.reduce((a, r) => a + r.back, 0) : 0; if (mine) { this.purse.give(gain); this.store(); } // the outcome is saved before the dice are shown
    this.purse.staged = gain; const shooter = this.human || this.guests[0]?.seat; if (shooter && !this.human) this.gesture(this.guests[0], 'bet', 0.9); this.msg = had ? `Rolling for ${had}` : 'Coming out'; for (const [i, d] of this.dice.entries()) this.move(d, { x: 1.25, y: 0.3, z: (i - 0.5) * 0.07 }, 0.4, { arc: 0.05 }); if (this.human) { this.player.gesture('tap'); this.player.glance(this.world(-0.35, 0, 0.02)); } this.sound('dice', 1.1, 0, 0.6); yield 0.5; this.throwDice(v); yield () => !this.fly; this.show = v; this.purse.staged = 0; yield 0.25;
    const natural = !had && (t === 7 || t === 11), out = !had && (t < 4 || t === 12), hard = v[0] === v[1] && [4, 6, 8, 10].includes(t), says = natural ? `${t}: a natural` : out ? `${t}: craps` : !had ? `${t}. The point is ${t}` : t === had ? `${t}: point made` : t === 7 ? 'Seven out' : `${hard ? 'Hard ' : ''}${t}`; this.msg = says; this.table.past = [{ t: String(t), c: t === 7 ? 'red' : had && t === had ? 'green' : 'blue', n: says }, ...this.table.past].slice(0, 12); this.showPoint();
    if (mine && this.human) {
      const done = res.filter(r => !r.to), staked = done.reduce((a, r) => a + r.n, 0), net = done.reduce((a, r) => a + r.back - (r.stay ? 0 : r.n), 0); if (done.length) { this.count1(net); this.purse.save(); this.purse.tell?.('round', { game: 'craps', tier: this.table.tierKey, table: this.table.id, bet: staked, net, point: had && t === had }); this.msg = net > 0 ? `${says}. You win ${fmt(net)}` : net < 0 ? `${says}. You lose ${fmt(-net)}` : says; this.sub = done.map(r => `${NAME(r.id)} ${r.back > (r.stay ? 0 : r.n) ? 'wins' : r.back ? 'comes back' : 'loses'}`).slice(0, 4).join(', ') + '.'; this.result(net, staked); }
    }
    this.out = []; let i = 0; const lost = [], sweep = (o, seat, r, draw) => { if (!o) return; if (r.to) { const q = this.spot(r.to, seat); this.move(o, { x: q.x, y: 0, z: q.z }, 0.5, { delay: 0.3, arc: 0.03, done: () => { this.drop(o); draw(r.to); } }); return; } if (!r.back) return lost.push(o); const extra = r.back - (r.stay ? 0 : r.n); if (!r.stay) this.out.push([o, this.home(seat)]); if (extra > 0) this.out.push([this.paying(extra, this.bankAt, { x: o.position.x + 0.05, z: o.position.z + 0.01 }, 1.5 + i++, i), this.home(seat)]); };
    if (mine && this.human) for (const r of res) { const o = this.piles.get(r.id); if (!r.stay) this.piles.delete(r.id); sweep(o, this.human, r, id => this.draw(id)); } for (const [p, s] of this.sets) { s.c.point = had; for (const r of s.c.roll(v)) { const o = s.o.get(r.id); if (!r.stay) s.o.delete(r.id); p.bank += r.back; if (!r.to && !(r.stay && !r.back)) this.tally(p, r.back - (r.stay ? 0 : r.n)); if (r.back > r.n) this.gesture(p, 'cheer', 1.6); sweep(o, p.seat, r, id => this.lay(p, s, id)); } } this.sweep(lost, this.bankAt); if (this.out.length || lost.length) this.sound('chips', 0, 0, 0.7);
    yield this.out.length ? Math.max(1.6, 1.3 + i * 0.17) : 0.9; for (const [o, h] of this.out) this.move(o, h, 0.45, { arc: 0.02, done: () => this.drop(o) }); yield 0.5; this.show = null;
  }
  labels() { const o = []; if (this.show) o.push({ at: this.world((this.dice[0].position.x + this.dice[1].position.x) / 2, 0.06, (this.dice[0].position.z + this.dice[1].position.z) / 2 - 0.05), text: String(this.show[0] + this.show[1]), dealer: true }); return o; }
}

// ---------- tables where each seat has its own circles ----------
class Seats extends Felt {
  constructor(ctx, table, spec, names) { super(ctx, table, []); this.spec = spec; this.names = names; this.back = true; }
  spot(id, seat) { const [out, side] = this.spec[id], p = place(seat.n, out, side); return p; }
  sat() { this.areas = Object.keys(this.names).map(id => { const p = this.spot(id, this.human); return { id, ...p, w: 0.1, d: 0.1, name: this.names[id][0], pay: this.names[id][1] }; }); }
  at(x, z) { let best = null, d = 0.062; for (const a of this.areas) { const q = Math.hypot(a.x - x, a.z - z); if (q < d) { d = q; best = a; } } return best; }
  cardSpot(seat, k, n, out = 0.2) { const p = place(seat.n, out, (k - (n - 1) / 2) * 0.052); return { x: p.x, y: 0.002 + k * 0.0012, z: p.z, ry: p.ry }; }
  view() { const p = place(this.human.n); this.player.leanGoal = this.world(p.x * 0.92, 0.66, p.z * 0.96 + 0.1); const k = this.back ? 0.8 : 0.72; this.player.glance(this.world(p.x * k, 0, p.z * k)); }
  deal(c, to, down) { const m = this.carry(card(c), to, { from: SHOE, down }); this.sound('card', to.x, to.z); (this.table2 ||= []).push(m); return m; }
  turn(m, d = 0, hand = this.side(m)) { this.flip(m, { delay: d + (hand === false ? 0 : 0.16), dur: 0.32, hand }); }
  // A soft ring on your own circle; Dragon Tiger has boxes.
  light(a) { if (this.kind === 'dragon') return super.light(a); this.hot = a || null; if (!this.ring) { this.ring = new THREE.Mesh(new THREE.RingGeometry(0.043, 0.055, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.55, depthWrite: false })); this.g.add(this.ring); } this.ring.visible = !!a; if (a) this.ring.position.set(a.x, 0.0022, a.z); }
  *clear() { const l = this.table2 || []; this.table2 = []; this.tags = []; yield this.gatherCards(l, DISCARD); }
  labels() { return this.tags || []; }
  tag(seat, text, o = {}) { const p = place(seat.n, 0.3, 0); this.tags = (this.tags || []).filter(t => t.seat !== seat); this.tags.push({ seat, at: this.world(p.x, 0.01, p.z), text, me: seat === this.human, ...o }); }
  // How it went, at each hand.
  verdict(seat, net) { this.tag(seat, net > 0 ? `Won ${fmt(net)}` : net < 0 ? 'Lost' : 'Push', { kind: net > 0 ? 'win' : net < 0 ? 'lose' : 'push' }); }
  *ask(say, sub, asks) { this.msg = say; this.sub = sub; this.asks = asks; this.phase = 'ask'; yield* this.answer(asks.at(-1).id); this.phase = 'busy'; return this.choice; }
  get deck() { return this.shoe ? [this.shoe, 'cards'] : null; }
  *reshuffle(shoe) { if (shoe.freshen()) yield* this.shuffleShow(shoe.decks, { x: 0, z: 0.36 }, SHOE, DISCARD); }
}

// ---------- Dragon Tiger ----------
export class DragonTable extends Seats {
  constructor(ctx, table) { super(ctx, table, SEATED.dragon, { dragon: ['Dragon', '1 to 1'], tiger: ['Tiger', '1 to 1'], tie: ['Tie', '11 to 1'], suited: ['Suited tie', '50 to 1'] }); this.go = 'Deal'; this.hint = 'Pick a chip, then a side: click it, or use the arrow keys and Enter.'; this.shoe = table.shoe ??= new Shoe(8); this.shareFill(this.shoe); }
  refuse(id) { const o = { dragon: 'tiger', tiger: 'dragon' }[id]; return o && this.placed[o] ? 'Your chips are on the other side. Clear them first.' : ''; }
  guestBet() { return [[['dragon', 'tiger'][rand(2)], this.tier.min * (1 + rand(4))], ...(rand(8) ? [] : [['tie', this.tier.min]])]; }
  *round() {
    this.phase = 'busy'; this.light(null); yield* this.reshuffle(this.shoe); const a = this.shoe.draw(), b = this.shoe.draw(), r = R.dragonTiger(a, b), wins = (id, n) => R.payDragon({ [id]: n }, r), says = r.win === 'tie' ? `A${r.suited ? ' suited' : ''} tie` : `${r.win === 'dragon' ? 'Dragon' : 'Tiger'} wins`; this.msg = 'No more bets'; this.take(R.payDragon(this.placed, r), says); if (this.human) this.player.glance(this.world(0, 0, 0.35)); yield 0.5; this.msg = 'Dealing'; const A = this.deal(a, { x: -0.24, y: 0.002, z: 0.235, ry: 0 }, true); yield 0.42; const B = this.deal(b, { x: 0.24, y: 0.002, z: 0.235, ry: 0 }, true); yield 0.7;
    const nm = c => ['ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'][c % 13]; this.tags = []; this.turn(A); yield 0.52; this.tags.push({ at: this.world(-0.24, 0.01, 0.345), text: `Dragon: ${nm(a)}`, dealer: true, win: r.win === 'dragon' }); this.msg = `Dragon has ${nm(a)}`; yield 0.55; this.turn(B); yield 0.52; this.tags.push({ at: this.world(0.24, 0.01, 0.345), text: `Tiger: ${nm(b)}`, dealer: true, win: r.win === 'tiger' }); yield 0.5; this.finish(says, { side: r.win }); this.table.past = [{ t: r.win[0].toUpperCase(), c: { dragon: 'red', tiger: 'blue', tie: 'green' }[r.win], n: says }, ...this.table.past].slice(0, 12); yield 0.6; if (this.human) this.view(); yield* this.payout(wins); yield* this.clear();
  }
}
DragonTable.prototype.sat = function () { Seats.prototype.sat.call(this); for (const a of this.areas) { a.w = 0.15; a.d = 0.12; } };

// ---------- Casino War ----------
const RANK = c => ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king', 'ace'][R.high(c)];
export class WarTable extends Seats {
  constructor(ctx, table) { super(ctx, table, SEATED.war, { main: ['Your bet', '1 to 1'], tie: ['Tie', '10 to 1'] }); this.main = 'main'; this.go = 'Deal'; this.hint = 'Pick chips for your circle. The higher card wins.'; this.shoe = table.shoe ??= new Shoe(6); this.shareFill(this.shoe); }
  read(t) { const l = super.read(t); return l.some(([id]) => id === 'main') ? l : []; }
  refuse(id) { return id === 'tie' && !this.placed.main ? 'Bet on your own card first.' : ''; }
  guestBet() { return [['main', this.tier.min * (1 + rand(4))], ...(rand(6) ? [] : [['tie', this.tier.min]])]; }
  do(id) { super.do(id); if (id === 'undo' && !this.placed.main && this.placed.tie) this.clearBets(); }
  *round() {
    this.phase = 'busy'; this.light(null); yield* this.reshuffle(this.shoe); const seats = this.dealt(); for (const s of seats) s.c = this.shoe.draw(); const house = this.shoe.draw(), mine = seats.find(s => s.me); this.msg = 'No more bets'; if (mine) { const r = R.war(mine.bets, mine.c, house, 'surrender'); this.take(r.back, `You had ${RANK(mine.c)}, the dealer ${RANK(house)}`); } yield 0.4; this.msg = 'Dealing'; this.tags = [];
    for (const s of seats) { this.deal(s.c, this.cardSpot(s.seat, 0, 1)); yield 0.4; } const H = this.deal(house, { x: 0, y: 0.002, z: 0.3, ry: 0 }); yield 0.6; for (const s of seats) this.tag(s.seat, RANK(s.c)[0].toUpperCase() + RANK(s.c).slice(1)); this.tags.push({ at: this.world(0, 0.01, 0.405), text: `Dealer: ${RANK(house)}`, dealer: true }); this.msg = `The dealer has ${RANK(house)}`; yield 0.8;
    const wars = [], even = []; this.fade(seats); for (const s of seats) if (R.high(s.c) !== R.high(house)) s.r = R.war(s.bets, s.c, house); else even.push(s); const real = even.filter(s => s.me || s.p.mate), said = yield* this.poll(real.map(s => ({ p: s.me ? null : s.p, seat: s.seat.n, late: 'surrender', ok: a => a === 'war' || a === 'surrender', ask: () => this.ask('A tie. Go to war?', `Raise ${fmt(s.bets.main)} more, or give up half your bet.`, [{ id: 'war', label: `Go to war`, key: 'W', gold: 1, off: this.purse.chips < s.bets.main }, { id: 'surrender', label: 'Surrender', key: 'S' }]) }))); this.fade(seats, true);
    for (const s of even) { if (s.gone) continue; let c = real.includes(s) ? said[real.indexOf(s)] : s.p.bank < s.bets.main ? 'surrender' : 'war'; if (c === 'war') { if (s.me) { if (!this.raise(s.bets.main)) c = 'surrender'; } else s.p.bank -= s.bets.main; } s.choice = c; if (c === 'war') { wars.push(s); const q = place(s.seat.n, -0.09, 0); s.raise = this.add(pile(s.bets.main, { seed: 5 }), q.x, 0, q.z, q.ry); this.sound('chips', q.x, q.z); this.gesture(s.p || {}, 'bet', 1); } s.r = R.war(s.bets, s.c, house, 'surrender'); }
    if (wars.length) { this.msg = 'War'; for (let i = 0; i < 3; i++) { this.deal(this.shoe.draw(), { x: -0.16 - i * 0.012, y: 0.002 + i * 0.001, z: 0.3, ry: 0 }, true); yield 0.34; } for (const s of wars) s.c2 = this.shoe.draw(); const h2 = this.shoe.draw(); for (const s of wars) { s.r = R.war(s.bets, s.c, house, 'war', [s.c2, h2]); if (s.me && this.locked) this.keep(s.r.back, `You went to war with ${RANK(s.c2)} against ${RANK(h2)}`); this.deal(s.c2, { ...this.cardSpot(s.seat, 2, 3) }); yield 0.44; } this.deal(h2, { x: 0.11, y: 0.003, z: 0.3, ry: 0 }); yield 0.6; this.tags = []; for (const s of wars) this.tag(s.seat, `${RANK(s.c2)[0].toUpperCase()}${RANK(s.c2).slice(1)}`); this.tags.push({ at: this.world(0.06, 0.01, 0.405), text: `Dealer: ${RANK(h2)}`, dealer: true }); this.msg = `The dealer has ${RANK(h2)}`; yield 0.7; }
    this.actor = null; this.fade(seats); if (mine?.me && this.locked) this.locked.back = mine.r.back; for (const s of seats) if (!s.gone) this.verdict(s.seat, s.r.back - sum(s.bets) - (s.choice === 'war' ? s.bets.main : 0)); const res = mine?.me && !mine.gone ? mine.r.result : ''; this.finish({ win: 'Your card is higher', lose: 'The dealer is higher', surrender: 'You gave up half your bet', tietie: 'A second tie: you win, with a bonus' }[res] || `The dealer has ${RANK(house)}`, { war: !!mine && mine.choice === 'war' });
    this.fade(seats); this.out = []; let i = 0; for (const s of seats) { if (s.gone) continue; const o = id => (s.me ? this.piles.get(id) : this.guestBets.find(g => g.p === s.p && g.id === id)?.o), t = s.bets.tie || 0, tb = R.high(s.c) === R.high(house) ? t * 11 : 0, rest = s.r.back - tb; if (t && o('tie')) this.settle(o('tie'), s.seat, t, tb, i++, s.p); if (o('main')) this.settle(o('main'), s.seat, s.bets.main, s.choice === 'war' ? (rest ? rest - s.bets.main : 0) : rest, i++, s.p); if (s.raise) this.settle(s.raise, s.seat, s.bets.main, rest ? s.bets.main : 0, i++, s.p); } this.piles.clear(); this.placed = {}; this.order = []; this.sound('chips', 0, 0.2, 0.6); yield Math.max(1.8, 1.2 + i * 0.17); for (const [o, h] of this.out) this.move(o, h, 0.5, { arc: 0.02, done: () => this.drop(o) }); yield 0.6; yield* this.clear();
  }
}

// ---------- Three Card Poker ----------
export class ThreeCardTable extends Seats {
  constructor(ctx, table) { super(ctx, table, SEATED.threecard, { ante: ['Ante', '1 to 1, with a bonus from a straight up'], pair: ['Pair Plus', 'from 1 to 1 for a pair up to 40 to 1'] }); this.main = 'ante'; this.go = 'Deal'; this.hint = 'Pick chips for your ante. Pair Plus is a side bet.'; }
  guestBet() { const n = this.tier.min * (1 + rand(3)); return [['ante', n], ...(rand(3) ? [] : [['pair', this.tier.min]])]; }
  *round() {
    const deck = this.fair('deck', () => shuffle(Array.from({ length: 52 }, (_, i) => i))), three = () => [deck.pop(), deck.pop(), deck.pop()], seats = this.dealt(); for (const s of seats) s.c = three(); const house = three(), mine = seats.find(s => s.me);
    this.msg = 'No more bets'; if (mine) this.take(R.threecard(mine.bets, mine.c, house, false).back, `You folded ${low(R.name3(mine.c))}`); else this.take(0, ''); yield 0.4; this.msg = 'Dealing from the shuffling machine'; this.tags = []; for (const s of seats) s.m = []; const hm = [];
    for (const s of seats) { for (let k = 0; k < 3; k++) s.m.push(this.deal(s.c[k], this.cardSpot(s.seat, k, 3, 0.235), true)); yield 0.44; } for (let k = 0; k < 3; k++) hm.push(this.deal(house[k], { x: (k - 1) * 0.1, y: 0.002, z: 0.3, ry: 0 }, true)); yield 0.7;
    if (mine) { mine.m.forEach((m, k) => this.turn(m, k * 0.1, false)); yield 0.6; this.tag(mine.seat, R.name3(mine.c)); }
    this.fade(seats); const real = seats.filter(s => s.bets.ante && (s.me || s.p.mate)), said = yield* this.poll(real.map(s => { const n = s.bets.ante; return { p: s.me ? null : s.p, seat: s.seat.n, late: 'fold', ok: a => a === 'play' || a === 'fold', ask: () => this.ask(`You have ${low(R.name3(s.c))}`, `Play for ${fmt(n)} more, or fold and lose your ante.`, [{ id: 'play', label: `Play ${fmt(n)}`, key: 'P', gold: 1, off: this.purse.chips < n }, { id: 'fold', label: 'Fold', key: 'F' }]) }; })); this.fade(seats, true);
    for (const s of seats) { if (s.gone) continue; this.actor = s.p || null; if (!s.bets.ante) { s.play = false; continue; } if (real.includes(s)) { s.play = said[real.indexOf(s)] === 'play'; if (s.me) s.play = s.play && this.raise(s.bets.ante); else { if (s.play) s.p.bank -= s.bets.ante; this.gesture(s.p, s.play ? 'bet' : 'pass', 0.8); yield 0.3; } } else { s.play = R.plays3(s.c) && s.p.bank >= s.bets.ante; if (s.play) s.p.bank -= s.bets.ante; this.gesture(s.p, s.play ? 'bet' : 'pass', 0.8); yield 0.4; } if (s.play) { const q = this.spot('play', s.seat); s.pl = this.add(pile(s.bets.ante, { seed: 9 }), q.x, 0, q.z, q.ry); this.sound('chips', q.x, q.z); } s.r = R.threecard(s.bets, s.c, house, s.play); if (s.me && this.locked) { this.locked.back = s.r.back; this.keep(s.r.back, `You ${s.play ? 'played' : 'folded'} ${low(R.name3(s.c))}`); } }
    if (mine && !mine.gone && !mine.r) { mine.r = R.threecard(mine.bets, mine.c, house, false); if (this.locked) this.locked.back = mine.r.back; } this.actor = null; this.msg = 'The dealer turns over'; hm.forEach((m, k) => this.turn(m, k * 0.13, 0)); if (this.human) this.player.glance(this.world(0, 0, 0.42)); yield 0.9; const q = R.qualifies(house), dn = R.name3(house); this.tags.push({ at: this.world(0, 0.01, 0.405), text: `Dealer: ${low(dn)}`, dealer: true }); this.msg = q ? `The dealer has ${low(dn)}` : `The dealer has only ${low(dn)} and does not qualify`; yield 0.8; let shown = 0; for (const s of seats) if (!s.me && s.play) { s.m.forEach(m => this.turn(m, shown * 0.2)); shown++; } yield 0.5 + shown * 0.2;
    this.fade(seats); const res = mine?.me && !mine.gone ? mine.r : null; this.finish(res ? { win: `Your ${low(R.name3(mine.c))} beats ${low(dn)}`, lose: `The dealer wins with ${low(dn)}`, push: 'The hands are equal', noqualify: 'The dealer does not qualify, so your ante wins', fold: mine.bets.ante ? 'You folded' : `Your hand: ${low(R.name3(mine.c))}` }[res.result] : `The dealer has ${low(dn)}`, { hand: res ? R.kind3(mine.c) : -1 }); if (this.human) this.view(); for (const s of seats) if (!s.gone) { const r = s.r || R.threecard(s.bets, s.c, house, false); this.verdict(s.seat, r.back - sum(s.bets) - (s.play ? s.bets.ante : 0)); }
    this.fade(seats); this.out = []; let i = 0; for (const s of seats) { if (s.gone) continue; const o = id => (s.me ? this.piles.get(id) : this.guestBets.find(g => g.p === s.p && g.id === id)?.o), r = s.r || R.threecard(s.bets, s.c, house, false), a = s.bets.ante || 0, w = r.result; if (o('ante')) this.settle(o('ante'), s.seat, a, (w === 'win' || w === 'noqualify' ? a * 2 : w === 'push' ? a : 0) || (r.bonus ? r.bonus : 0), i++, s.p); if (r.bonus && (w === 'win' || w === 'noqualify' || w === 'push')) { const p = place(s.seat.n, 0.0, 0.1), b = this.paying(r.bonus, this.bankAt, p, i++, 3); if (s.p) { s.p.bank += r.bonus; this.tally(s.p, r.bonus); } this.out.push([b, this.home(s.seat)]); } if (s.pl) this.settle(s.pl, s.seat, a, w === 'win' ? a * 2 : w === 'push' || w === 'noqualify' ? a : 0, i++, s.p); if (o('pair')) this.settle(o('pair'), s.seat, s.bets.pair, r.pair, i++, s.p); } this.piles.clear(); this.placed = {}; this.order = []; this.sound('chips', 0, 0.2, 0.6); yield Math.max(2, 1.2 + i * 0.17); for (const [o, h] of this.out) this.move(o, h, 0.5, { arc: 0.02, done: () => this.drop(o) }); yield 0.6; yield* this.clear();
  }
}
