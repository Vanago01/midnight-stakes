// Blackjack at a real table: betting, dealing, everyone's turns, the dealer's hand and paying out.
import * as THREE from 'three';
import { Blackjack, total, rand } from './rules.js';
import { advise, shouldSwap } from './strategy.js';
import { VARIANTS } from './tables.js';
import * as X from './textures.js';
import { card, pile } from './props.js';
import { Live } from './live.js';
import { choose, prefs } from './prefs.js';
import { fmt } from './save.js';

const RAD = Math.PI / 180, SHOE = { x: 0.53, y: 0.06, z: 0.17 }, TRAY = { x: 0, y: 0.03, z: 0.06 }, DISCARD = { x: -0.62, y: 0.03, z: 0 };
const spotAt = n => { const t = (14 + (n - 1) * 152 / 6) * RAD; return { x: Math.cos(t) * 1.3 * 0.79, z: Math.sin(t) * 1.15 * 0.775 }; };
const describe = cards => { const t = total(cards); return t.n > 21 ? 'Bust' : (t.soft && t.n < 21 ? 'Soft ' : '') + t.n; };

// The gold marker the house puts down for a free double or a free split.
let lammer = null; const free = n => { lammer ||= { geo: new THREE.CylinderGeometry(0.0215, 0.0215, 0.004, 28), side: new THREE.MeshStandardMaterial({ color: 0xe0b24a, metalness: 0.85, roughness: 0.3 }), face: new THREE.MeshStandardMaterial({ map: X.tex(X.canvas(128, 128, g => { g.fillStyle = '#e3b74f'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#5a3a08'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke(); g.fillStyle = '#3a2404'; g.font = `700 34px ${X.SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FREE', 64, 67); })), metalness: 0.4, roughness: 0.35 }) }; const o = new THREE.Group(); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(lammer.geo, [lammer.side, lammer.face, lammer.side]); m.position.y = 0.002 + i * 0.0042; m.castShadow = true; o.add(m); } return o; };
// Everything lying on one hand's circle: your chips, and the house's markers beside them.
function stake(x, seed) { const o = new THREE.Group(); if (x.bet) o.add(pile(x.bet, { seed })); if (x.free) { const f = free(Math.round(x.free / x.unit)); f.position.set(x.bet ? 0.047 : 0, 0, x.bet ? 0.012 : 0); o.add(f); } return o; }

export class BlackjackTable extends Live {
  constructor(ctx, table) {
    super(ctx, table); this.v = table.variant || 'classic'; this.bj = table.bj ??= new Blackjack(null, this.v); if (!this.bj.shoe.length) { this.bj.fill(); this.bj.shoe.length -= rand(this.bj.shoe.length - this.bj.cut - 60); } this.bj.spots = []; this.bj.dealer = []; this.shareFill(this.bj); this.who = new Map(); this.ins = new Map(); this.bet = 0; this.me = null; this.views = new Map(); this.dealerCards = []; this.hole = true; this.book = (this.v === 'classic' ? 'blackjack-' : this.v + '-') + table.tierKey; }
  get twin() { return !!this.bj.R.twin; }
  get each() { return this.twin ? 2 : 1; } // Blackjack Switch: the same bet on two circles

  // ---------- what the shared table needs to know ----------
  get ids() { return ['bet']; }
  get most() { return this.tier.max; }
  get deck() { return [this.bj, 'shoe']; }
  wish(p) { p.bank ??= this.tier.min * (20 + rand(60)); if (p.bank < this.tier.min * 2) p.bank = this.tier.min * 40; const amount = Math.min(p.bank, this.tier.max, this.tier.min * (1 + rand(4))), units = Math.max(1, Math.floor(amount / this.tier.min / this.each)) * this.tier.min; return [[['bet', units]], p.bank - units * this.each]; } // buys in again when low
  stake(p, id, n) { const s = spotAt(p.seat.n); this.guestBets.push({ seat: p.seat.n, bet: n, p, b: this.lay(p.seat.n, n) }); this.sound('chip', s.x, s.z, 0.6); }
  wipe(p) { this.guestBets = (this.guestBets || []).filter(b => { if (b.p !== p) return true; for (const o of b.b) this.drop(o); return false; }); }
  own() { return this.bet ? [['bet', this.bet]] : []; }
  setOwn(l) { this.order = []; this.setBet(l[0]?.[1] || 0); }
  // How you are asked, once per question.
  *pick(phase, late) { this.phase = phase; const a = yield* this.answer(late); this.phase = 'busy'; return a; }
  *hold(n) { this.msg = `Standing on ${n}`; yield 0.6; return 'stand'; }

  // ---------- positions ----------
  seat(n) { return this.table.seats[n - 1]; }
  gap(spot) { const n = spot.hands.length; return n <= 2 ? (this.twin ? 0.17 : 0.128) : n === 3 ? 0.126 : n === 4 ? 0.108 : 0.09; }
  size(spot) { return spot.hands.length > 4 ? 0.74 : spot.hands.length > 3 ? 0.84 : 1; }
  handAt(spot, h, k = 0) {
    const s = spotAt(spot.seat), q = this.frame(this.seat(spot.seat)), z = this.size(spot), side = (h - (spot.hands.length - 1) / 2) * this.gap(spot) + (k * 0.024 - 0.012) * z, out = 0.15 + k * 0.017 * z;
    return { x: s.x + q.f[0] * out + q.r[0] * side, y: 0.002 + k * 0.0013, z: s.z + q.f[1] * out + q.r[1] * side, ry: q.ry };
  }
  betPos(spot, h, extra = 0) { const s = spotAt(spot.seat), q = this.frame(this.seat(spot.seat)), side = (h - (spot.hands.length - 1) / 2) * this.gap(spot) + extra; return { x: s.x + q.r[0] * side, y: 0, z: s.z + q.r[1] * side }; }
  dealerAt(k) { const n = Math.max(2, this.dealerCards.length); return { x: (k - (n - 1) / 2) * 0.098, y: 0.002 + k * 0.0005, z: 0.285, ry: 0 }; }

  // ---------- the player's side ----------
  get atRisk() { return this.me && !this.settled ? this.me.hands.reduce((a, h) => a + h.bet, 0) + this.me.insurance : 0; }
  get total() { return this.bet * this.each; }
  get myBet() { return this.me ? this.me.hands.reduce((a, h) => a + h.bet, 0) + this.me.insurance : this.total; }
  get last() { return +this.purse.d.last[this.book] || 0; }
  get canRepeat() { const n = this.last; return !this.bet && n > 0 && n * this.each <= this.purse.free && n <= this.tier.max; }
  get allSpot() { return 'bet'; }
  sitIn(seat) { this.human = seat; this.ready = false; this.msg = 'Round in progress'; this.sub = 'You can bet on the next one.'; this.view(); if (this.phase === 'bet') this.again(); }
  view() { const s = spotAt(this.human.n); this.player.glance(this.world(s.x * (this.near ? 0.84 : 0.62), 0, s.z * (this.near ? 0.84 : 0.62))); }
  leave() {
    if (this.atRisk && this.link && this.rd) { // the others still see your hand played out
      const bet = this.atRisk; this.who.set(this.me, this.mate(this.myId(), this.human.n)); this.me.human = false; this.purse.d.hand = null; this.purse.d.stats.hands++; this.purse.save(); this.forfeit(bet);
    } else if (this.atRisk) { // forfeit
      const v = this.views.get(this.me); for (const c of v.cards.flat()) this.move(c, { ...DISCARD, rz: Math.PI }, 0.4, { done: () => this.drop(c) }); for (const b of v.bets) this.move(b, TRAY, 0.4, { done: () => this.drop(b) });
      this.views.delete(this.me); this.bj.spots = this.bj.spots.filter(s => s !== this.me); this.me.gone = true; this.purse.d.hand = null; this.purse.d.stats.hands++; this.purse.save(); this.forfeit(this.atRisk);
    }
    this.me = null; this.order = []; this.setBet(0); this.human = null; this.choice = 'gone'; this.sure = null;
  }
  setBet(n, add = 0) {
    if (n > this.bet) this.sound(n - this.bet > this.tray[3] ? 'chips' : 'chip', 0, 0.5); this.bet = n; this.purse.staged = n * this.each; const show = () => { for (const b of this.betPiles || []) this.drop(b); this.betPiles = []; if (this.bet && this.human && this.phase === 'bet') this.betPiles = this.lay(this.human.n, this.bet); };
    if (!add || !this.human) return show(); const like = { seat: this.human.n, hands: Array(this.each) }; for (let h = 0; h < this.each; h++) this.toss(add, { ...this.betPos(like, h), y: this.betPiles?.[h]?.userData.h || 0 }, h ? () => {} : show);
  }
  // The opening chips of a seat: one pile, or two for Blackjack Switch.
  lay(seat, n) { const like = { seat, hands: Array(this.each) }, ry = this.frame(this.seat(seat)).ry; return Array.from({ length: this.each }, (_, h) => { const p = this.betPos(like, h); return this.add(pile(n, { seed: seat + h }), p.x, 0, p.z, ry); }); }
  addChip(v) {
    if (this.phase !== 'bet' || !this.human) return; const { max } = this.tier;
    if (v * this.each > this.purse.free) return this.say(this.twin ? 'You need that many chips for each of your two hands.' : 'You do not have enough chips for that.'); if (this.bet + v > max) return this.say(`The most you can bet here is ${fmt(max)}.`);
    this.step(v); const s = spotAt(this.human.n); this.player.reach(this.world(s.x, 0.05, s.z));
  }
  // Chips go down in steps, so each step can be taken back.
  step(n) { this.order.push(n); this.setBet(this.bet + n, n); }
  put(id, n) { this.step(n); }
  undo() { const n = this.order.pop(); if (n) { this.setBet(this.bet - n); this.sound('chip', 0, 0.5, 0.5); } }
  repeat() { if (this.canRepeat) this.step(this.last); }
  twice() { const n = this.bet; if (!n) return; if (n * this.each > this.purse.free) return this.say('You do not have enough chips to double that.'); if (n * 2 > this.tier.max) return this.say(`The most you can bet here is ${fmt(this.tier.max)}.`); this.step(n); }
  cost(id, n) { return n * this.each; }
  room() { return Math.max(0, Math.floor(Math.min(this.purse.free / this.each, this.tier.max - this.bet) / this.tray[0]) * this.tray[0]); }
  allIn() { const n = this.room(); if (!n) return this.say(`The most you can bet here is ${fmt(this.tier.max)}.`); const c = n * this.each; this.sure = { id: 'bet', n, c, all: c > this.purse.free - this.tray[0] }; }
  click(x, z) { if (!this.human) return; const s = spotAt(this.human.n); if (Math.hypot(x - s.x, z - s.z) < (this.twin ? 0.17 : 0.13)) this.addChip(this.tray[this.sel]); }
  hover(x, z) { const s = this.human && this.phase === 'bet' && spotAt(this.human.n); this.hot = !!s && Math.hypot(x - s.x, z - s.z) < (this.twin ? 0.17 : 0.13); this.rings(this.hot); return this.hot; }
  // A soft light on your circle while the pointer is on it.
  rings(on) { if (on && !this.ring) { const like = { seat: this.human.n, hands: Array(this.each) }, geo = new THREE.RingGeometry(0.052, 0.066, 48).rotateX(-Math.PI / 2), mat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.55, depthWrite: false }); this.ring = Array.from({ length: this.each }, (_, h) => { const p = this.betPos(like, h), m = new THREE.Mesh(geo, mat); return this.add(m, p.x, 0.0022, p.z); }); } else if (!on && this.ring) { for (const m of this.ring) this.drop(m); this.ring = null; } }
  tick() { if (this.ring && (this.phase !== 'bet' || !this.human)) this.rings(false); }
  do(id) {
    if (id === 'stand17') return choose('stand', !prefs.stand); if (this.common(id)) return;
    if (id.startsWith('chip')) { this.sel = +id.slice(4); return this.addChip(this.tray[this.sel]); }
    if (id === 'lean') { this.near = !this.near; return this.view(); }
    if (id === 'skip') { this.speed = 4; return; }
    if (this.phase === 'bet') {
      if (id === 'clear') { this.order = []; this.setBet(0); }
      if (id === 'repeat') this.repeat();
      if (id === 'deal' && this.bet) this.ready = true; if (id === 'watch') { this.order = []; this.setBet(0); this.ready = true; }
    } else if (this.phase === 'insurance') { if (id === 'insure' || id === 'decline') this.choice = id; } else if (this.phase === 'swap') { if (id === 'swap' || id === 'keep') this.choice = id; }
    else if (this.phase === 'turn' && this.bj.can(this.me, this.h, id, this.purse.chips)) { this.choice = id; this.player.gesture(id === 'stand' ? 'wave' : 'tap'); }
  }
  key(code) {
    if (code === 'KeyV') { this.do('lean'); return true; } if (this.commonKey(code)) return true;
    if (/^Digit[1-6]$/.test(code) && this.phase === 'bet') { const i = +code[5] - 1; if (i < this.tray.length) this.do('chip' + i); return true; }
    const map = { bet: { Space: this.bet ? 'deal' : 'watch', KeyC: 'clear', KeyR: 'repeat' }, turn: { KeyH: 'hit', KeyS: 'stand', KeyD: 'double', KeyP: 'split', KeyR: 'surrender' }, swap: { KeyX: 'swap', KeyK: 'keep' }, insurance: { KeyY: 'insure', KeyN: 'decline' } }[this.phase] || { Space: 'skip' };
    if (map[code]) { this.do(map[code]); return true; } return false;
  }
  get wantLean() { return !!this.human && !!this.near; }
  // What the control bar shows.
  state() { const o = this.bar(); o.tools = this.tools(); o.switches = [...this.switches(), ...(this.bj.R.open ? [] : [{ id: 'stand17', label: 'Stand on 17+', on: prefs.stand, tip: 'Stands by itself on hard 17 and more, and on soft 19 and more' }])]; if (this.phase === 'bet' && this.sure) return this.asking(o); o.acts.push({ id: 'lean', label: this.near ? 'Sit back' : 'Lean in', key: 'V' }); return o; }
  bar() {
    const p = this.purse, last = this.last, e = this.each, o = { say: this.msg, sub: this.sub, chips: [], acts: [] };
    if (this.phase === 'bet') {
      o.say = this.bet ? (this.twin ? `${fmt(this.bet)} on each hand` : 'Ready to deal') : 'Place your bet'; o.sub = this.auto ? 'Your last bet is down again. Press Deal, or change it.' : this.bet ? 'Add more chips, or deal.' : p.free < this.tier.min * e ? `You need ${fmt(this.tier.min * e)} chips to play here. Try a lower table.` : this.twin ? 'Every chip you pick goes on both circles.' : 'Pick chips to put them on your circle.';
      o.chips = this.tray.map((v, i) => ({ v, id: 'chip' + i, key: i + 1, off: v * e > p.free || this.bet + v > this.tier.max }));
      o.acts = this.bet ? [{ id: 'deal', label: 'Deal', key: 'Space', gold: 1, off: this.ready }] : [{ id: 'repeat', label: last ? `Repeat ${fmt(last * e)}` : 'Repeat', key: 'R', off: !this.canRepeat, gold: 1 }, { id: 'watch', label: 'Sit this one out', key: 'Space' }];
    } else if (this.phase === 'turn') {
      const x = this.me.hands[this.h], many = this.me.hands.length > 1; o.say = `${many ? `Hand ${this.h + 1} of ${this.me.hands.length}: ` : 'You have '}${describe(x.cards).toLowerCase()}`; o.sub = this.bj.R.open ? `Dealer has ${describe(this.bj.dealer).toLowerCase()}` : `Dealer shows ${this.upName()}`;
      const gift = a => this.bj.gift(x, a); o.acts = [['hit', 'Hit', 'H'], ['stand', 'Stand', 'S'], ['double', gift('double') ? 'Free double' : 'Double', 'D'], ['split', gift('split') ? 'Free split' : 'Split', 'P'], ['surrender', 'Surrender', 'R']].filter(([id]) => this.bj.can(this.me, this.h, id, p.chips)).map(([id, label, key]) => ({ id, label, key, gold: id === 'hit' || id === 'stand' }));
    } else if (this.phase === 'insurance') { const c = this.bj.opening(this.me) / 2; o.say = 'Insurance?'; o.sub = `Costs ${fmt(c)}. Pays 2 to 1 if the dealer has blackjack.`; o.acts = [{ id: 'insure', label: `Insure for ${fmt(c)}`, key: 'Y' }, { id: 'decline', label: 'No thanks', key: 'N', gold: 1 }]; }
    else if (this.phase === 'swap') { const [a, b] = this.me.hands.map(x => x.cards), t = l => describe(l).toLowerCase(); o.say = `Switch your second cards?`; o.sub = `Now ${t(a)} and ${t(b)}. Switched: ${t([a[0], b[1]])} and ${t([b[0], a[1]])}.`; o.acts = [{ id: 'swap', label: 'Switch', key: 'X', gold: 1 }, { id: 'keep', label: 'Keep', key: 'K', gold: 1 }]; }
    else if (this.speed === 1) o.acts = [{ id: 'skip', label: 'Speed up', key: 'Space' }];
    return o;
  }
  upName() { const r = this.bj.up() % 13; return r === 0 ? 'an ace' : r === 7 ? 'an 8' : r > 9 ? 'a 10' : 'a ' + (r + 1); }
  labels() {
    const o = []; if (this.phase === 'bet') return o;
    for (const s of this.bj.spots) s.hands.forEach((x, h) => { if (!x.cards.length) return; const p = this.handAt(s, h, x.cards.length - 1), q = this.frame(this.seat(s.seat)), bj = this.bj.isNatural(x); o.push({ at: this.world(p.x + q.f[0] * 0.102 * this.size(s), 0.01, p.z + q.f[1] * 0.102 * this.size(s)), n: total(x.cards).n, soft: total(x.cards).soft && total(x.cards).n < 21, text: x.tag || (bj ? 'Blackjack' : ''), kind: x.kind || (bj ? 'bj' : ''), me: s === this.me, on: this.phase === 'turn' && s === this.me && h === this.h }); });
    if (this.dealerCards.length) o.push({ at: this.world(0, 0.01, 0.415), dealer: true, text: this.hole ? `Dealer shows ${this.bj.up() % 13 === 0 ? 'ace' : total([this.bj.up()]).n}` : this.bj.dealer.length === 2 && total(this.bj.dealer).n === 21 ? 'Dealer: blackjack' : `Dealer: ${total(this.bj.dealer).n > 21 ? `${total(this.bj.dealer).n}, bust` : describe(this.bj.dealer).toLowerCase()}` });
    return o;
  }

  // ---------- dealing ----------
  store() { if (this.me) { this.purse.d.hand = this.bj; this.purse.save(); } }
  fly(c, to, down) { const m = this.carry(card(c), { ...to, y: to.y + (down ? 0.001 : 0) }, { from: SHOE, down, late: this.dealing ? 0.12 : 0.28 }); this.sound('card', to.x, to.z); return m; }
  giveCard(spot, h) { const x = spot.hands[h], v = this.views.get(spot), m = this.fly(x.cards.at(-1), this.handAt(spot, h, x.cards.length - 1)); m.scale.setScalar(this.size(spot)); v.cards[h].push(m); this.store(); }
  dealerCard(down) { this.dealerCards.push(null); const k = this.dealerCards.length - 1; this.dealerCards.forEach((m, i) => { if (m) this.move(m, { ...this.dealerAt(i) }, 0.25, { arc: 0 }); }); this.dealerCards[k] = this.fly(this.bj.dealer.at(-1), this.dealerAt(k), down); this.store(); }
  relay(spot) { const v = this.views.get(spot), z = this.size(spot); v.cards.forEach((l, h) => l.forEach((m, k) => { m.scale.setScalar(z); const p = this.handAt(spot, h, k); this.move(m, p, 0.35, { arc: 0.02 }); })); v.bets.forEach((b, h) => this.move(b, this.betPos(spot, h), 0.35, { arc: 0.02 })); }

  *run() { for (;;) { yield* this.betting(); yield* this.round(); } }
  *betting() {
    this.settled = false; this.me = null; this.guestBets = []; this.order = []; this.begin(); const t0 = this.clock;
    yield* this.others(0.34); yield* this.open(t0);
  }
  *round() {
    const bj = this.bj, R = bj.R, who = this.who, bets = this.guestBets.map(b => ({ ...b })); let mine = this.human && this.bet;
    if (mine) { this.purse.staged = 0; if (!this.purse.take(mine * this.each)) { if (this.rd) bets.push({ seat: this.human.n, bet: mine, p: this.mate(this.myId(), this.human.n), b: this.lay(this.human.n, mine) }); this.setBet(0); mine = 0; } }
    if (mine) { bets.push({ seat: this.human.n, bet: mine, human: true, b: this.betPiles }); this.betPiles = []; this.bet = 0; this.purse.d.last[this.book] = mine; }
    bets.sort((a, b) => a.seat - b.seat); this.phase = 'busy'; this.sub = ''; this.msg = 'Dealing';
    bj.start(bets); bj.spots.forEach((s, i) => { this.views.set(s, { cards: s.hands.map(() => []), bets: bets[i].b }); s.p = undefined; }); who.clear(); bj.spots.forEach((s, i) => who.set(s, bets[i].p));
    this.me = bj.spots.find(s => s.human) || null; this.hole = !R.open; if (this.me) this.view(); if (bj.freshen()) { this.store(); yield* this.shuffleShow(R.decks, { x: 0, z: 0.33 }, SHOE, DISCARD); } this.store(); this.ready1(SHOE, 0.8); this.dealing = true; yield 0.4; this.msg = 'Dealing';
    for (let k = 0; k < 2; k++) { if (!k || !R.single) for (let h = 0; h < this.each; h++) for (const s of [...bj.spots]) if (!s.gone) { bj.deal(s, h); this.giveCard(s, h); yield 0.4; } bj.deal(); this.dealerCard(k === 1 && !R.open); yield 0.4; }
    this.dealing = false; yield 0.35;
    const real = bj.offersInsurance ? bj.spots.filter(s => s === this.me || who.get(s)?.mate) : []; if (real.length) {
      const said = yield* this.poll(real.map(s => ({ p: s === this.me ? null : who.get(s), seat: s.seat, late: 'decline', ok: a => a === 'insure' || a === 'decline', ask: () => (this.purse.chips >= bj.opening(s) / 2 ? this.pick('insurance', 'decline') : this.give('decline')) }))); this.actor = null;
      real.forEach((s, i) => { if (said[i] !== 'insure' || s.gone) return; const c = bj.insure(s); if (s === this.me) this.purse.take(c); else who.get(s).bank -= c; const q = this.frame(this.seat(s.seat)), at = spotAt(s.seat); this.ins.set(s, this.add(pile(s.insurance), at.x + q.r[0] * 0.11 + q.f[0] * 0.02, 0, at.z + q.r[1] * 0.11 + q.f[1] * 0.02)); this.sound('chips', at.x, at.z); }); this.store();
    }
    const up = bj.up() % 13; if (!R.open && (up === 0 || up > 8)) { this.msg = 'The dealer checks for blackjack'; this.point(0.045, 0.285, 0.9); yield 0.9; }
    const over = bj.peek(); this.store();
    if (!over) for (const s of [...bj.spots]) {
      if (s.gone) continue; this.actor = who.get(s) || null; const real = () => s === this.me || !!who.get(s)?.mate, ask = (late, ok, how) => this.poll([{ p: s === this.me ? null : who.get(s), seat: s.seat, late, ok, ask: how }]);
      if (R.twin) { // trade the second cards, or keep them
        let yes; if (real()) { yes = (yield* ask('keep', a => a === 'swap' || a === 'keep', () => this.pick('swap', 'keep')))[0] === 'swap'; if (s.gone) continue; } else { const p = who.get(s); this.msg = `${p.nick} is playing`; yield 0.5; yes = shouldSwap(bj, s); if (yes) this.gesture(p, 'bet', 0.8); }
        if (yes) { bj.swap(s); const v = this.views.get(s); [v.cards[0][1], v.cards[1][1]] = [v.cards[1][1], v.cards[0][1]]; this.relay(s); this.sound('card', 0, 0.4); this.store(); yield 0.6; } else { bj.begin(s); this.store(); }
      }
      for (let h = 0; h < s.hands.length && !s.gone; h++) for (;;) {
        const x = s.hands[h]; if (s.gone) break;
        if (x.cards.length < 2 && !R.single) { bj.hit(s, h); this.giveCard(s, h); yield 0.66; continue; }
        if (x.done) break; let a;
        if (real()) { const t = total(x.cards), can = q => bj.can(s, h, q, 1e18), late = can('stand') ? 'stand' : 'hit', lazy = prefs.stand && !R.open && t.n >= (t.soft ? 19 : 17) && can('stand'); if (s === this.me) this.h = h; [a] = yield* ask(late, can, () => (lazy ? this.hold(t.n) : this.pick('turn', late))); if (s.gone) break; if (s === this.me) this.msg = 'Your hand'; }
        else { const p = who.get(s); this.msg = `${p.nick} is playing`; yield 0.5; a = advise(bj, s, h, q => bj.can(s, h, q, p.bank)); this.gesture(p, a === 'stand' ? 'pass' : 'bet', 0.8); yield 0.3; }
        const cost = bj.cost(s, h, a); if (cost) { if (s === this.me) this.purse.take(cost); else who.get(s).bank -= cost; this.sound('chips', 0, 0.4); }
        const v = this.views.get(s);
        if (a === 'stand') bj.stand(s, h); else if (a === 'surrender') { bj.surrender(s, h); this.msg = s === this.me ? 'You surrender: half your bet comes back' : 'Surrender'; yield 0.5; }
        else if (a === 'split') { bj.split(s, h); v.cards.splice(h + 1, 0, [v.cards[h].pop()]); const q = this.betPos(s, h, 0.05); v.bets.splice(h + 1, 0, this.add(stake(s.hands[h + 1], h + 3), q.x, 0, q.z, this.frame(this.seat(s.seat)).ry)); this.relay(s); this.store(); yield 0.45; }
        else if (a === 'double') { bj.double(s, h); this.drop(v.bets[h]); const q = this.betPos(s, h); v.bets[h] = this.add(stake(x, h + 7), q.x, 0, q.z, this.frame(this.seat(s.seat)).ry); this.giveCard(s, h); yield 0.75; }
        else { bj.hit(s, h); this.giveCard(s, h); yield 0.7; }
        this.store();
      }
      yield 0.1;
    } this.actor = null;
    // the dealer turns over and draws to 17
    if (!R.open) { this.msg = 'The dealer turns over'; this.flip(this.dealerCards[1], { delay: 0.25, dur: 0.36, y: 0.0025 }); yield 0.66; this.hole = false; } yield 0.35;
    if (!over && bj.dealerPlays) while (bj.dealerDraws) { bj.dealer.push(bj.draw()); this.dealerCard(false); yield 0.85; }
    // pay
    const results = bj.results(), d = describe(bj.dealer).toLowerCase(), dn = total(bj.dealer).n, dealerSays = over ? 'The dealer has blackjack' : R.push22 && dn === 22 ? 'The dealer has 22, so bets come back' : d === 'bust' ? `The dealer is bust with ${dn}` : `The dealer has ${dn}`; this.msg = dealerSays; this.sub = '';
    const mineR = this.me && results.find(r => r.human); this.settled = true;
    if (mineR) {
      const net = mineR.back - mineR.staked, st = this.purse.d.stats; this.purse.give(mineR.back); this.purse.d.hand = null; st.hands++; if (net > 0) { st.handsWon++; st.best = Math.max(st.best, net); } this.purse.save();
      this.purse.tell?.('round', { game: 'blackjack', variant: this.v, tier: this.table.tierKey, table: this.table.id, bet: mineR.staked, net, natural: mineR.hands.some(x => x.result === 'blackjack'), doubled: this.me.hands.some((x, i) => x.doubled && mineR.hands[i].back > x.bet) });
      this.msg = net > 0 ? `You win ${fmt(net)}` : net < 0 ? `You lose ${fmt(-net)}` : 'Your bet comes back'; this.result(net, mineR.staked); const one = mineR.hands.length === 1 && mineR.hands[0]; if (one && one.pays > R.bj && one.result === 'win') this.msg = `Bonus 21! You win ${fmt(net)}`; if (one && one.result === 'blackjack') this.msg = `Blackjack! You win ${fmt(net)}`; this.sub = dealerSays + (mineR.insurance ? '. Insurance paid.' : '.');
    }
    this.speed = 1; const leaving = []; let turn = 0; if (results.length) this.sound('chips', 0, 0.2, 0.7);
    results.forEach((r, i) => {
      const s = bj.spots[i], v = this.views.get(s), p = who.get(s), home = this.home(this.seat(s.seat)); if (p) { p.bank += r.back; this.badge(p, r.back - r.staked); if (r.back > r.staked) this.gesture(p, 'cheer', 2); }
      r.hands.forEach((x, h) => {
        const b = v.bets[h], net = x.back - x.bet; s.hands[h].kind = { blackjack: 'bj', win: 'win', push: 'push', quit: 'push' }[x.result] || 'lose'; s.hands[h].tag = { blackjack: 'Blackjack', win: 'Won', push: 'Push', lose: 'Lost', bust: 'Bust', quit: 'Surrender' }[x.result] + (s === this.me && net > 0 ? ' +' + fmt(net) : '');
        if (!x.back) return this.collect(b, TRAY, turn++);
        if (x.bet || net > 0) leaving.push([b, home]); else this.move(b, TRAY, 0.55, { delay: 0.25, done: () => this.drop(b) }); if (net > 0) { leaving.push([this.paying(net, TRAY, this.betPos(s, h, 0.058), turn++, i + h), home]); }
      });
      const q = this.ins.get(s); if (q) { this.ins.delete(s); if (r.insurance) leaving.push([q, home]); else this.move(q, TRAY, 0.5, { delay: 0.2, done: () => this.drop(q) }); }
    });
    for (const q of this.ins.values()) this.drop(q); this.ins.clear();
    yield Math.max(1.9, 1.15 + turn * 0.17); for (const [o, h] of leaving) this.move(o, h, 0.5, { arc: 0.02, done: () => this.drop(o) }); yield 0.7;
    // clear the cards
    const all = [...[...this.views.values()].flatMap(v => v.cards.flat()), ...this.dealerCards], wait = this.gatherCards(all, DISCARD); this.views.clear(); this.dealerCards = []; bj.spots = []; this.me = null; yield wait;
  }
}
