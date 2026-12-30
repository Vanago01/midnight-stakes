// What every table with other players shares: the clock, the dealer's hands, the plates at the seats, and the tools for placing bets.
import * as THREE from 'three';
import { clamp, damp, lerp } from './util.js';
import { pile } from './props.js';
import { Shared } from './shared.js';
import { prefs, seconds, choose } from './prefs.js';
import { fmt } from './save.js';

export const NAMES = {
  f: ['Adriana', 'Bianca', 'Camille', 'Celeste', 'Delphine', 'Elena', 'Freya', 'Greta', 'Helena', 'Ingrid', 'Isolde', 'Josephine', 'Katarina', 'Leonie', 'Lucinda', 'Margaux', 'Mireille', 'Nadia', 'Noemi', 'Odette', 'Paloma', 'Renata', 'Rosalind', 'Serena', 'Simone', 'Tatiana', 'Valentina', 'Vera', 'Yasmin', 'Zelda'],
  m: ['Alistair', 'Anselm', 'Bastian', 'Bruno', 'Caspian', 'Conrad', 'Damian', 'Edmund', 'Emilio', 'Fabian', 'Florian', 'Gideon', 'Hugo', 'Ivan', 'Jasper', 'Julian', 'Konstantin', 'Lorenzo', 'Lucian', 'Magnus', 'Mateo', 'Nikolai', 'Orlando', 'Pascal', 'Quentin', 'Rafael', 'Roman', 'Silas', 'Tobias', 'Victor'],
};
// Every guest keeps one name, and no two at a table share it.
function christen(list, id) { const used = new Set(); list.forEach((p, i) => { const l = NAMES[p.sex === 'f' ? 'f' : 'm']; if (!p.nick) { let k = (id * 7 + i * 11 + p.seat.n * 5) % l.length; while (used.has(l[k])) k = (k + 1) % l.length; p.nick = l[k]; } used.add(p.nick); }); }

const soft = t => t * t * (3 - 2 * t), IDLE = 10;
export class Live extends Shared {
  constructor(ctx, table) {
    super(ctx, table); this.placed = {}; this.order = []; this.piles = new Map(); this.batch = 0; this.sure = null; this.badges = new Map(); this.actor = null; this.clk = null; this.late = null; this.turnNo = this.roundNo = 0; this.think = 15; this.idle = 0; this.air = []; this.flights = []; this.nets = new Map(); this.bankAt = { x: 0, y: 0.03, z: 0.06 };
    this.hs = [0, 1].map(() => ({ pos: new THREE.Vector3(), k: 0, w: 0, q: [], on: false })); const d = this.dealer, g = d.group.position; d.deal = { hands: this.hs, home: [g.x, g.z], step: 0, far: 0 }; this.dx = g.x - table.x; christen(this.guests, Math.abs(Math.round(table.x * 3 + table.z * 5)) || 0);
  }
  close() { super.close(); const d = this.dealer; if (d.deal) { [d.group.position.x, d.group.position.z] = d.deal.home; d.deal = null; } }

  // ---------- the clock ----------
  // It runs in real seconds, whatever the speed of the game, and stands still while a panel is open.
  update(dt) {
    this.wiring(); this.ticking(dt); const ask = this.phase === 'bet' || this.late, q = (prefs.fast && !ask && !this.crowded ? 1.5 : 1) * this.rush; super.update(dt * q); this.flying(dt * q * this.speed); this.hs.forEach((h, i) => this.reach(h, i, dt * q * this.speed, dt));
  }
  // What the clock is counting now, for the ring round your plate.
  get timer() { const c = this.clk; return c && c.left > 0 ? c : null; }
  ticking(dt) {
    const bet = this.phase === 'bet' && !this.ready, key = !this.human ? '' : bet ? 'bet' + this.roundNo : this.late && !this.choice ? 'turn' + this.turnNo : '', full = !key ? 0 : bet && this.auto && prefs.timer !== 'off' ? 5 : this.crowded ? (bet ? 15 : this.think) : seconds(!bet, this.think); if (!full) { this.clk = null; return; }
    let c = this.clk; if (!c || c.key !== key || c.full !== full) c = this.clk = { key, full, left: full, bet }; const was = Math.ceil(c.left); c.left -= dt; if (c.left < 5 && Math.ceil(c.left) !== was && c.left > 0) this.play?.('hush', this.world(0, 0, 0.5), 0.55);
    if (c.left > 0) return; this.sure = null; if (bet) { this.ready = true; return; } this.choice = this.late; if (prefs.repeat) { choose('repeat', false); this.say(`${this.autoName} is off, because your time ran out.`); }
  }
  // Wait for your answer. late: what happens if the time runs out.
  *answer(late) { this.choice = null; this.sure = null; this.turnNo++; this.late = late; this.speed = 1; yield () => this.choice || this.hears?.(); this.late = null; return this.choice; }
  // How long a guest takes, shorter once you are ready.
  brisk(s) { return this.human && this.ready ? 0.06 : s; }
  // Betting is open: until you are done, until the time is up, or for a few seconds if nobody is playing.
  *open(t0, alone = 4.5) { yield () => (this.link ? this.follow() : this.wire?.joining ? false : this.human ? this.ready : this.clock - t0 > alone); this.sure = null; this.landAll(); if (this.link) this.match(); }
  begin() { this.newRound(); this.phase = 'bet'; this.ready = false; this.speed = 1; this.roundNo++; this.badges.clear(); this.nets.clear(); this.actor = null; this.late = null; this.auto = false; if (this.human) this.again(); }
  // Auto-repeat: the last bet goes down again by itself. After ten rounds without a touch it stops.
  again() {
    if (!prefs.repeat || !this.canRepeat) return; if (++this.idle > IDLE) { this.idle = 0; choose('repeat', false); this.say(`${this.autoName} is off after ${IDLE} rounds without a touch.`); return; } this.auto = true; this.repeat(); if (!this.total) this.auto = false;
  }
  poke() { this.idle = 0; this.auto = false; }
  get autoName() { return 'Auto-repeat'; }
  get canRepeat() { return !!this.last && !this.total; }
  repeat() {}

  // ---------- your bets ----------
  get total() { return Object.values(this.placed).reduce((a, b) => a + b, 0); }
  get last() { const l = this.purse.d.last[this.book]; return l && typeof l === 'object' ? l : null; }
  cap() { return this.tier.max; } // the most on one spot
  note(id, v) { this.order.push([id, v, this.batch || -this.order.length - 1]); this.spotId = id; }
  together(f) { this.batch = (this.batchNo = (this.batchNo || 0) + 1); try { return f(); } finally { this.batch = 0; } }
  undo() { const l = this.order.at(-1); if (!l) return; while (this.order.at(-1)?.[2] === l[2]) this.unput(...this.order.pop()); this.sound('chip', 0, 0.4, 0.5); }
  // Your chips fly from your own pile to the spot and land with a little weight. after: draw the new pile there.
  toss(v, to, after) {
    if (!this.human) return after(); const h = this.held?.get(this.human)?.o, a = h ? h.position : this.home(this.human), m = this.add(pile(v, { most: 10, tall: 10, seed: this.order.length }), a.x, (h?.userData.h || 0) + 0.01, a.z), f = { m, after }; this.flights.push(f);
    this.move(m, { x: to.x, y: to.y || 0, z: to.z }, 0.3, { arc: 0.075, done: () => { this.flights = this.flights.filter(x => x !== f); this.drop(m); const o = after(); if (o?.isObject3D) { o.position.y = 0.006; this.move(o, { x: o.position.x, y: 0, z: o.position.z }, 0.09, { arc: 0 }); } } });
  }
  landAll() { const l = this.flights; this.flights = []; for (const f of l) { this.moves = this.moves.filter(m => m.o !== f.m); this.drop(f.m); f.after(); } }
  // Everything on the table once more.
  twice() {
    const l = Object.entries(this.placed).filter(([, v]) => v), over = l.some(([k, v]) => v * 2 > this.cap(k)); if (!l.length) return; if (this.total > this.purse.free) return this.say('You do not have enough chips to double that.'); if (over) return this.say(`The most on one bet here is ${fmt(this.tier.max)}.`);
    this.together(() => { for (const [k, v] of l) this.put(k, v, true); }); this.sound('chips', 0, 0.4);
  }
  get allSpot() { return this.main || (this.placed[this.spotId] ? this.spotId : null); }
  // The most you can add to a spot, in whole chips of this table.
  cost(id, n) { return n; } // what adding n to a spot takes from your chips
  room(id) { return Math.max(0, Math.floor(Math.min(this.purse.free, this.cap(id) - (this.placed[id] || 0)) / this.tray[0]) * this.tray[0]); }
  allIn() { const id = this.allSpot, n = id ? this.room(id) : 0; if (!n) return this.say(id ? 'There is no more you can add here.' : 'Place a chip first, then you can go all in on that spot.'); const c = this.cost(id, n); this.sure = { id, n, c, all: c > this.purse.free - this.tray[0] }; }
  sureDo(id) { const s = this.sure; this.sure = null; if (id === 'sure' && s) { const n = Math.min(s.n, this.room(s.id)); if (n) { this.put(s.id, n); this.sound('chips', 0, 0.4); } } }
  // The small tools beside the chips, and the switches.
  tools() {
    if (this.phase !== 'bet' || this.sure) return []; const t = this.total, id = this.allSpot, n = id ? this.room(id) : 0;
    return [...(t ? [{ id: 'undo', label: 'Undo', key: 'Z', off: !this.order.length }, { id: 'clear', label: 'Clear', key: 'C' }, { id: 'twice', label: 'Double', key: 'X', off: t > this.purse.free }] : []), ...(id && n ? [{ id: 'all', label: this.cost(id, n) > this.purse.free - this.tray[0] ? 'All in' : 'Max bet', key: 'A' }] : [])];
  }
  switches() { return [{ id: 'auto', label: 'Auto-repeat', on: prefs.repeat, tip: 'Puts your last bet down again at the start of every round' }]; }
  // Buttons every table understands. True: done.
  common(id) {
    this.idle = 0;
    if (id === 'auto') { choose('repeat', !prefs.repeat); this.idle = 0; if (!prefs.repeat) this.auto = false; else if (this.phase === 'bet' && this.canRepeat) this.repeat(); return true; } if (this.phase !== 'bet') return false; this.poke();
    if (id === 'sure' || id === 'unsure') { this.sureDo(id); return true; } this.sure = null; if (id === 'all') { this.allIn(); return true; } if (id === 'twice') { this.twice(); return true; } if (id === 'undo') { this.undo(); return true; } return false;
  }
  commonKey(code) { if (this.sure) { if (code === 'Enter' || code === 'Space') this.do('sure'); else this.do('unsure'); return true; } const id = this.phase === 'bet' && { KeyZ: 'undo', KeyX: 'twice', KeyA: 'all' }[code]; if (!id || !this.tools().some(t => t.id === id && !t.off)) return false; this.do(id); return true; }
  asking(o) { const s = this.sure; o.say = s.all ? 'All in?' : 'Bet the maximum?'; o.sub = `This adds ${fmt(s.c ?? s.n)} chips${s.all ? ', everything you have left' : ''}.`; o.chips = []; o.acts = [{ id: 'sure', label: `Add ${fmt(s.c ?? s.n)}`, key: 'Space', gold: 1 }, { id: 'unsure', label: 'Go back', key: 'Z' }]; return o; }

  // ---------- plates and badges ----------
  plates() {
    return this.guests.map(p => { const s = p.seat, at = p.plateAt ||= new THREE.Vector3(s.x + Math.sin(s.yaw) * 0.34, (s.top ?? s.y + 0.9) + 0.13, s.z + Math.cos(s.yaw) * 0.34); return { n: s.n, at, who: p, name: p.nick, bank: p.bank ?? 0, bet: this.betOf(p) || 0, on: this.actor === p, out: !!p.out, badge: this.badges.get(p) }; });
  }
  betOf(p) { return (this.guestBets || []).reduce((a, g) => a + (g.p === p ? g.n ?? g.v ?? g.bet ?? 0 : 0), 0); }
  get myBet() { return this.locked ? this.locked.staked : this.total; }
  // net: what the round brought this guest
  badge(p, net) { if (p) this.badges.set(p, net > 0 ? { text: '+' + fmt(net), kind: 'win' } : net < 0 ? { text: '-' + fmt(-net), kind: 'lose' } : { text: 'Push', kind: 'push' }); }
  forfeit(bet) { this.purse.tell?.('forfeit', { game: this.table.kind, variant: this.table.variant, tier: this.table.tierKey, bet, net: -bet }); }
  // Your own chips stand on your right, so your ashtray has the left side to itself.
  stacks() {
    if (this.table.kind === 'craps') return; super.stacks(); const h = this.human && this.held.get(this.human); if (!h || h.mine) return; h.mine = true; const s = this.human, q = this.frame(s), out = { roulette: 0.595, sicbo: 0.56, bigsix: 0.545 }[this.table.kind] || 0.6; h.o.position.x = s.x - this.table.x + q.f[0] * out + q.r[0] * 0.155; h.o.position.z = s.z - this.table.z + q.f[1] * out + q.r[1] * 0.155;
  }

  // ---------- the dealer's hands: 0 left (towards +x), 1 right ----------
  // A job: from a to b (on the game's clock) the hand is on an object or at a point.
  task(i, o, a, b, x = {}) { const h = this.hs[i]; if (!x.rest) h.q = h.q.filter(t => !t.rest); h.q.push({ o, a, b, ...x }); h.q.sort((p, q) => p.a - q.a); }
  point(x, z, dur = 0.55) { const t = this.clock; if (this.wash) { for (const i of [0, 1]) this.task(i, this.world(x + (i ? -0.1 : 0.1), 0.02, z), t, t + dur * 0.95); return; } this.task(x - this.dx > 0.1 ? 0 : 1, this.world(x, 0.02, z), t + dur * 0.22, t + dur * 0.62); }
  *shuffleShow(...a) { this.wash = true; try { yield* super.shuffleShow(...a); } finally { this.wash = false; } }
  // Wait with a hand at the shoe.
  ready1(from, dur = 0.7) { this.task(from.x >= this.dx ? 0 : 1, this.world(from.x, from.y, from.z), this.clock + 0.2, this.clock + dur, { rest: 1 }); }
  // Which hand is on this side of the table.
  side(o) { return (o.isObject3D ? o.position.x : o.x) - this.dx > 0.05 ? 0 : 1; }
  reach(h, i, dt, real) {
    const now = this.clock, q = h.q; for (let k = q.length - 1; k >= 0; k--) if (q[k].b <= now) q.splice(k, 1); let t = null; for (const x of q) if (x.a <= now) t = x; const on = !!t; t ||= q[0]; if (t && !on && t.a - now > 0.6) t = null;
    h.k = damp(h.k, t ? 1 : 0, t ? 11 : 5, real); if (!t) { h.on = null; return; } const goal = on || !t.pre ? (t.o.isObject3D ? this.v0.copy(t.o.position).add(this.g.position) : this.v0.copy(t.o)) : this.v0.copy(t.pre); if (t.lift) goal.y += t.lift;
    if (h.k < 0.05 && !h.on) h.pos.copy(goal); if (on && h.on !== t) { h.on = t; h.w = 0; } if (!on) h.on = null; h.pos.lerp(goal, 1 - Math.exp(-(on ? 26 : 15) * dt)); if (on) { h.w = Math.min(1, h.w + dt / 0.09); h.pos.lerp(goal, h.w); }
  }
  get v0() { return this._v || (this._v = new THREE.Vector3()); }
  // A card out of the shoe, carried to its place. One hand draws it; the other takes over when it goes to the far side. Past the reach of the arm it slides on alone.
  carry(o, to, { from, down = false, dur = 0.42, late = 0.12, solo = false, hold = 0.8, done } = {}) {
    const a = this.clock + late, i = from.x >= this.dx ? 0 : 1, own = solo || (to.x >= this.dx) === (from.x >= this.dx) && Math.abs(to.x - this.dx) > 0.2, b = { x: to.x, y: to.y, z: to.z, ry: to.ry || 0, rz: down ? Math.PI : 0, rx: to.rx || 0 };
    o.position.set(from.x, from.y, from.z); o.rotation.set(0, from.ry ?? -0.35, Math.PI); o.visible = false; if (!o.parent) this.g.add(o); const c = { o, a, dur, b, p: { ...from, ry: o.rotation.y }, via: { x: (from.x + to.x) * 0.42, z: to.z > from.z ? Math.max((from.z + to.z) / 2 - 0.03, from.z) : (from.z + to.z) / 2 }, done }; this.air.push(c);
    this.task(i, o, a, a + dur * (own ? hold : 0.36)); if (!own) { const m = this.along(c, 0.4); this.task(1 - i, o, a + dur * 0.4, a + dur * 0.92, { pre: this.world(m.x, m.y, m.z) }); } this.task(i, this.world(from.x, from.y, from.z), a + dur * (own ? hold : 0.36) + 0.12, a + dur + 0.35, { rest: 1 }); return o;
  }
  along(c, q) { const e = lerp(q, soft(q), 0.75), u = 1 - e, { p, via, b } = c; return { x: u * u * p.x + 2 * u * e * via.x + e * e * b.x, y: lerp(p.y, b.y, clamp(e * 2.4, 0, 1)), z: u * u * p.z + 2 * u * e * via.z + e * e * b.z, e }; }
  flying(dt) {
    for (const c of dt ? [...this.air] : []) {
      const q = clamp((this.clock - c.a) / c.dur, 0, 1); if (this.clock < c.a) continue; const m = this.along(c, q), o = c.o, turn = c.b.rz ? 0 : soft(clamp((q - 0.3) / 0.45, 0, 1)); o.visible = true; o.position.set(m.x, m.y + Math.sin(turn * Math.PI) * 0.05 + Math.sin(q * Math.PI) * 0.012, m.z); o.rotation.y = lerp(c.p.ry, c.b.ry, m.e); o.rotation.z = c.b.rz ? Math.PI : Math.PI * (1 - turn); o.rotation.x = c.b.rx * m.e;
      if (q >= 1) { this.air.splice(this.air.indexOf(c), 1); c.done?.(); }
    }
  }
  move(o, b, dur, x = {}) { const c = this.air.findIndex(c => c.o === o); if (c >= 0) { this.air[c].o.visible = true; this.air.splice(c, 1); } if (x.hand !== undefined) { const t = this.clock + (x.delay || 0); this.task(x.hand, o, t, t + (dur ?? 0.3) * (x.hold || 0.92), { pre: this.world(o.position.x, o.position.y, o.position.z) }); } return super.move(o, b, dur, x); }
  // Turn over a card that lies on the table. The left hand does it, unless told otherwise; hand false: nobody's.
  flip(m, { delay = 0, dur = 0.34, hand = 0, y = m.position.y + 0.0005 } = {}) { this.move(m, { x: m.position.x, y, z: m.position.z, rz: 0 }, dur, { arc: 0.055, delay, ...(hand === false ? {} : { hand }) }); this.sound('flip', m.position.x, m.position.z); return m; }
  // Losing chips to the tray, winnings to the bets, one after the other with whichever hand is nearer.
  collect(o, to, i = 0) { const h = this.side(o), delay = 0.3 + i * (this.pace || 0.17); this.move(o, to, 0.42, { delay, hand: h, arc: 0.012, done: () => this.drop(o) }); return delay; }
  paying(amount, from, to, i = 0, seed = 1) { const w = this.add(pile(amount, { seed, tall: 10 }), from.x, from.y, from.z); w.visible = false; const delay = 0.45 + i * (this.pace || 0.17); this.move(w, { x: to.x, y: 0, z: to.z }, 0.46, { delay, hand: this.side(to), arc: 0.03 }); return w; }
  // All the losing chips at once, pushed together by both hands.
  sweep(list, to, at = 0.25) {
    if (!list.length) return 0; const far = [null, null]; for (const o of list) { const h = this.side(o); if (!far[h] || o.position.z > far[h].position.z) far[h] = o; }
    list.forEach((o, i) => this.move(o, { x: to.x, y: to.y, z: to.z }, 0.52, { delay: at + (i % 6) * 0.025, arc: 0.012, done: () => this.drop(o), ...(far.includes(o) ? { hand: this.side(o) } : {}) })); return 0.45;
  }
  // Losers first, then everyone who won is paid in turn. list: [pile, seat, bet, what comes back, guest]. Returns what goes home afterwards.
  settleAll(list, to = this.bankAt) {
    const out = [], win = list.filter(l => l[3]), gap = this.sweep(list.filter(l => !l[3]).map(l => l[0]), to); this.pace = Math.min(0.17, 1.5 / Math.max(1, win.length)); let i = gap / this.pace;
    for (const [o, seat, n, back, p] of list) { if (p) { p.bank += back; this.tally(p, back - n); if (back > n) this.gesture(p, 'cheer', 2); } }
    for (const [o, seat, n, back] of win) { out.push([o, this.home(seat)]); if (back > n) out.push([this.paying(back - n, to, { x: o.position.x + 0.05, z: o.position.z + 0.012 }, i++, seat.n), this.home(seat)]); }
    this.settling = 1.05 + i * this.pace; this.pace = 0; return out;
  }
  tally(p, net) { const n = (this.nets.get(p) || 0) + net; this.nets.set(p, n); this.badge(p, n); }
  // All the cards to the discard tray, swept up by one hand.
  gatherCards(list, to, ry = 0.3) { this.sound('sweep', 0, 0.3); list.forEach((c, i) => this.move(c, { ...to, y: 0.03 + i * 0.0004, ry, rz: Math.PI, rx: 0 }, 0.42, { delay: 0.12 + i * 0.02, arc: 0.03, done: () => this.drop(c), ...(i === 0 || i === list.length - 1 ? { hand: to.x > this.dx ? 0 : 1 } : {}) })); return 0.55 + list.length * 0.02; }
}