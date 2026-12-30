// Baccarat at a real table: betting on Player, Banker or Tie, the deal, the third cards and paying out.
import * as THREE from 'three';
import { rand } from './rules.js';
import { Shoe, coup, payBaccarat, points } from './games.js';
import { card, pile } from './props.js';
import { Live } from './live.js';
import { fmt } from './save.js';

const RAD = Math.PI / 180, A = 1.55, B = 1.12, SHOE = { x: 0.9, y: 0.06, z: 0.2 }, TRAY = { x: 0, y: 0.03, z: 0 }, DISCARD = { x: -0.72, y: 0.03, z: -0.09 };
// The three painted boxes of a seat: how far out they start and end, and where the chips go.
const BOX = { tie: [0.42, 0.535], banker: [0.535, 0.66], player: [0.66, 0.79] }, NAME = { tie: 'Tie', banker: 'Banker', player: 'Player' }, X = { player: -0.35, banker: 0.35 };
const from = n => 3 + (7 - n) * 174 / 7, spotAt = (n, k, side = 0) => { const t = (from(n) + 174 / 14 + side) * RAD, r = (BOX[k][0] + BOX[k][1]) / 2; return { x: Math.cos(t) * A * r, z: Math.sin(t) * B * r }; };
function boxGeo(n, k) { const g = new THREE.PlaneGeometry(1, 1, 14, 1), p = g.attributes.position, [r0, r1] = BOX[k]; for (let i = 0; i < p.count; i++) { const t = (from(n) + 0.35 + (0.5 - p.getX(i)) * (174 / 7 - 0.7)) * RAD, r = r1 - 0.004 + (r0 - r1 + 0.008) * (p.getY(i) + 0.5); p.setXYZ(i, Math.cos(t) * A * r, 0.0015, Math.sin(t) * B * r); } g.computeVertexNormals(); return g; }

export class BaccaratTable extends Live {
  constructor(ctx, table) {
    super(ctx, table); this.shoe = table.shoe ??= new Shoe(); this.shareFill(this.shoe); table.past ??= []; this.bankAt = TRAY; this.guestBets = []; this.cards = { player: [], banker: [] }; this.show = { player: 0, banker: 0 }; this.boxes = {}; this.back = false;
    this.glow = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
  }
  // ---------- what the shared table needs to know ----------
  get ids() { return ['player', 'banker', 'tie']; }
  get most() { return this.tier.max; }
  get deck() { return [this.shoe, 'cards']; }
  wish(p) { p.bank ??= this.tier.min * (25 + rand(60)); if (p.bank < this.tier.min * 5) p.bank = this.tier.min * 50; const k = rand(12) ? (rand(100) < 52 ? 'banker' : 'player') : 'tie', n = this.tier.min * (1 + rand(k === 'tie' ? 1 : 5)); return [[[k, n]], p.bank - n]; }
  stake(p, k, n) { const q = spotAt(p.seat.n, k); this.guestBets.push({ p, k, n, b: this.add(pile(n, { seed: p.seat.n }), q.x, 0, q.z, this.frame(p.seat).ry) }); this.sound('chip', q.x, q.z); }
  wipe(p) { this.guestBets = this.guestBets.filter(g => { if (g.p !== p) return true; this.drop(g.b); return false; }); }
  own() { return Object.entries(this.placed).filter(([, v]) => v); }
  setOwn(l) { this.clearBets(); for (const [k, v] of l) { this.placed[k] = v; this.draw(k); } this.purse.staged = this.total; }
  get book() { return 'baccarat-' + this.table.tierKey; }
  get canRepeat() { const l = this.last, t = l ? Object.values(l).reduce((a, b) => a + b, 0) : 0; return t > 0 && !this.total && t <= this.purse.free; }
  repeat() { if (this.canRepeat) { this.together(() => { for (const [k, v] of Object.entries(this.last)) this.put(k, v, true); }); this.sound('chips', 0, 0.4); } }
  unput(k, v) { this.placed[k] -= v; if (!this.placed[k]) delete this.placed[k]; this.draw(k); this.purse.staged = this.total; }
  get atRisk() { return this.locked ? this.locked.staked : 0; }
  get wantLean() { return !!this.human && !this.back && this.phase !== 'bet'; }

  // ---------- the player's side ----------
  sitIn(seat) { this.human = seat; this.ready = false; for (const k in BOX) { const m = new THREE.Mesh(boxGeo(seat.n, k), this.glow); m.visible = false; this.g.add(m); this.boxes[k] = m; } if (this.phase !== 'bet') { this.msg ||= 'Round in progress'; this.sub = 'You can bet on the next one.'; } this.view(); if (this.phase === 'bet') this.again(); }
  view() { const q = this.frame(this.human), p = spotAt(this.human.n, 'banker'); this.player.leanGoal = this.world(q.x * 0.3, 0.66, 0.42 + q.z * 0.36); this.player.glance(this.phase === 'bet' ? this.world(p.x * 0.8, 0, p.z * 0.8) : this.world(0, 0, 0.2)); }
  leave() {
    this.sure = null; if (this.locked) { this.purse.d.round = null; this.purse.d.stats.baccarat.n++; this.purse.save(); this.forfeit(this.locked.staked); this.locked = null; for (const o of this.piles.values()) this.move(o, TRAY, 0.4, { done: () => this.drop(o) }); this.piles.clear(); this.placed = {}; this.order = []; } else this.clearBets();
    for (const k in this.boxes) this.drop(this.boxes[k]); this.boxes = {}; this.hot = null; this.human = null;
  }
  draw(k) { this.drop(this.piles.get(k)); this.piles.delete(k); const n = this.placed[k]; if (!n || !this.human) return null; const p = spotAt(this.human.n, k), o = this.add(pile(n, { tall: 10, most: 20 }), p.x, 0, p.z, this.frame(this.human).ry); this.piles.set(k, o); return o; }
  put(k, v, quiet) {
    if (this.phase !== 'bet' || !this.human) return false; const no = t => { if (!quiet) this.say(t); return false; }, other = { player: 'banker', banker: 'player' }[k];
    if (v > this.purse.free) return no('You do not have enough chips for that.'); if (this.placed[other]) return no(`Your chips are on ${NAME[other]}. Clear them first to back ${NAME[k]}.`); if ((this.placed[k] || 0) + v > this.tier.max) return no(`The most on one bet here is ${fmt(this.tier.max)}.`);
    this.placed[k] = (this.placed[k] || 0) + v; this.note(k, v); this.purse.staged = this.total; const p = spotAt(this.human.n, k); this.toss(v, { ...p, y: this.piles.get(k)?.userData.h || 0 }, () => this.draw(k)); if (!quiet) { this.player.reach(this.world(p.x, 0.05, p.z)); this.sound('chip', p.x, p.z); } return true;
  }
  clearBets() { this.placed = {}; for (const k in BOX) this.draw(k); this.order = []; this.purse.staged = 0; }
  boxAt(x, z) { const r = Math.hypot(x / A, z / B), t = Math.atan2(z / B, x / A) / RAD, n = this.human.n; if (t < from(n) || t > from(n) + 174 / 7) return null; return Object.keys(BOX).find(k => r >= BOX[k][0] && r < BOX[k][1]) || null; }
  hover(x, z) { this.hot = this.human && this.phase === 'bet' ? this.boxAt(x, z) : null; for (const k in this.boxes) this.boxes[k].visible = k === this.hot; return !!this.hot; }
  click(x, z) { const k = this.human && this.phase === 'bet' && this.boxAt(x, z); if (k) this.put(k, this.tray[this.sel]); }
  do(id) {
    if (this.common(id)) return; if (id.startsWith('chip')) { this.sel = +id.slice(4); return; } if (id === 'skip') { this.speed = 3; return; } if (id === 'lean') { this.back = !this.back; return this.view(); } if (this.phase !== 'bet') return;
    if (id in BOX) this.put(id, this.tray[this.sel]); if (id === 'clear') this.clearBets(); if (id === 'repeat') this.repeat(); if (id === 'deal' && this.total) this.ready = true; if (id === 'watch') { this.clearBets(); this.ready = true; }
  }
  key(code) {
    if (this.commonKey(code)) return true;
    if (/^Digit[1-6]$/.test(code) && this.phase === 'bet') { const i = +code[5] - 1; if (i < this.tray.length) this.sel = i; return true; }
    const map = this.phase === 'bet' ? { Space: this.total ? 'deal' : 'watch', KeyP: 'player', KeyB: 'banker', KeyT: 'tie', KeyC: 'clear', KeyR: 'repeat' } : { Space: 'skip', KeyV: 'lean' }; if (map[code]) { this.do(map[code]); return true; } return false;
  }
  state() {
    const p = this.purse, t = this.total, l = this.last, o = { say: this.msg, sub: this.sub, chips: [], acts: [], past: this.table.past, tools: this.tools(), switches: this.switches() };
    if (this.phase === 'bet') {
      if (this.sure) return this.asking(o);
      const v = this.tray[this.sel], lt = l ? Object.values(l).reduce((a, b) => a + b, 0) : 0, no = k => this.placed[{ player: 'banker', banker: 'player' }[k]] || v > p.free;
      o.say = t ? 'Ready to deal' : 'Player or Banker?'; o.sub = t ? Object.entries(this.placed).map(([k, n]) => `${fmt(n)} on ${NAME[k]}`).join(', ') : p.free < this.tier.min ? `You need ${fmt(this.tier.min)} chips to play here. Try a lower table.` : 'Pick a chip, then a side. Closest to 9 wins.';
      o.chips = this.tray.map((v, i) => ({ v, id: 'chip' + i, on: i === this.sel, off: v > p.free })); o.acts = [{ id: 'player', label: 'Player', key: 'P', off: !!no('player') }, { id: 'banker', label: 'Banker', key: 'B', off: !!no('banker') }, { id: 'tie', label: 'Tie', key: 'T', off: v > p.free }];
      o.acts.push(...(t ? [{ id: 'deal', label: 'Deal', key: 'Space', gold: 1, off: this.ready }] : [{ id: 'repeat', label: lt ? `Repeat ${fmt(lt)}` : 'Repeat', key: 'R', off: !this.canRepeat, gold: 1 }, { id: 'watch', label: 'Sit this one out', key: 'Space' }]));
    } else o.acts = [...(this.speed === 1 ? [{ id: 'skip', label: 'Speed up', key: 'Space' }] : []), { id: 'lean', label: this.back ? 'Lean in' : 'Sit back', key: 'V' }];
    return o;
  }
  labels() {
    const o = []; for (const k of ['player', 'banker']) if (this.show[k]) o.push({ at: this.world(X[k], 0.01, 0.325), text: `${NAME[k]} ${points(this.r[k[0]].slice(0, this.show[k]))}`, me: true, win: this.done && this.r.win === k });
    if (this.done && this.r.win === 'tie') o.push({ at: this.world(0, 0.01, 0.325), text: 'Tie', me: true, win: true }); return o;
  }

  // ---------- a round ----------
  cardAt(k, i) { const s = k === 'player' ? -1 : 1; return i < 2 ? { x: X[k] + (i - 0.5) * 0.1, y: 0.002, z: 0.2, ry: 0 } : { x: X[k] + s * 0.17, y: 0.002, z: 0.2, ry: Math.PI / 2 }; }
  deal(k, i) { const p = this.cardAt(k, i), m = this.carry(card(this.r[k[0]][i]), { ...p, y: 0.003 }, { from: SHOE, down: true }); this.sound('card', p.x, p.z); this.cards[k].push(m); }
  turn(k, i) { const m = this.cards[k][i]; this.flip(m, { delay: 0.14, dur: 0.34, hand: this.side(m), y: 0.002 }); }
  *run() { for (;;) { yield* this.betting(); yield* this.round(); } }
  *betting() {
    this.done = false; this.guestBets = []; this.phase = 'bet'; if (this.human) this.view(); this.begin(); const t0 = this.clock;
    yield* this.others(0.32); yield* this.open(t0);
  }
  *round() {
    this.phase = 'busy'; this.sub = ''; this.msg = 'No more bets'; if (this.hot) this.hover(9, 9); if (this.shoe.freshen()) yield* this.shuffleShow(8, { x: 0, z: 0.2 }, SHOE, DISCARD);
    const r = this.r = coup(() => this.shoe.draw()), d = this.purse.d; let mine = null; this.show = { player: 0, banker: 0 };
    if (this.human && this.total) { // the bet is taken and the result saved before a card is dealt
      this.purse.staged = 0; if (this.purse.take(this.total)) { mine = payBaccarat(this.placed, r.win, d.owed || 0); d.owed = mine.owed; this.locked = mine; d.round = { game: 'baccarat', back: mine.back, staked: mine.staked, text: `${r.win === 'tie' ? 'It was a tie' : NAME[r.win] + ' won'}, ${r.x} to ${r.y}` }; d.last[this.book] = { ...this.placed }; this.purse.save(); } else this.clearBets();
    }
    if (this.human) this.view(); yield 0.6; this.msg = 'Dealing';
    for (const [k, i] of [['player', 0], ['banker', 0], ['player', 1], ['banker', 1]]) { this.deal(k, i); yield 0.45; }
    yield 0.35; this.msg = 'Player'; this.turn('player', 0); yield 0.32; this.turn('player', 1); yield 0.5; this.show.player = 2; this.msg = `Player has ${points(r.p.slice(0, 2))}`; yield 0.7; this.turn('banker', 0); yield 0.32; this.turn('banker', 1); yield 0.5; this.show.banker = 2; this.msg = `Player ${points(r.p.slice(0, 2))}, Banker ${points(r.b.slice(0, 2))}`; if (r.natural) this.sub = 'An 8 or 9 on two cards ends the round.'; yield 0.8;
    for (const k of ['player', 'banker']) if (r[k[0]].length > 2) { this.msg = `${NAME[k]} draws a third card`; this.deal(k, 2); yield 0.75; this.turn(k, 2); yield 0.5; this.show[k] = 3; yield 0.6; } else if (!r.natural) { this.msg = `${NAME[k]} stands on ${points(r[k[0]])}`; yield 0.55; }
    // the result
    this.done = true; this.speed = 1; this.table.past = [{ t: r.win[0].toUpperCase(), c: { player: 'blue', banker: 'red', tie: 'green' }[r.win], n: NAME[r.win] }, ...this.table.past].slice(0, 12); const says = r.win === 'tie' ? `Tie, ${r.x} to ${r.y}` : `${NAME[r.win]} wins ${Math.max(r.x, r.y)} to ${Math.min(r.x, r.y)}`; this.msg = says; this.sub = '';
    const kept = this.locked && mine; if (kept) {
      const net = mine.back - mine.staked, s = d.stats; this.purse.give(mine.back); d.round = null; s.baccarat.n++; if (net > 0) { s.baccarat.won++; s.best = Math.max(s.best, net); } this.purse.save(); this.locked = null; this.purse.tell?.('round', { game: 'baccarat', tier: this.table.tierKey, table: this.table.id, bet: mine.staked, net, side: net > 0 ? r.win : null });
      this.msg = net > 0 ? `You win ${fmt(net)}` : net < 0 ? `You lose ${fmt(-net)}` : 'Your bet comes back'; this.sub = says + (r.win === 'banker' && this.placed.banker ? '. 5% commission taken.' : '.'); this.result(net, mine.staked);
    }
    const out = []; let w = 0; const settle = (b, k, n, seat, p) => {
      const won = k === r.win, push = r.win === 'tie' && k !== 'tie', q = spotAt(seat.n, k), home = this.home(seat); if (!won && !push) { if (p) this.tally(p, -n); return this.collect(b, TRAY, w++); } out.push([b, home]); if (!won) { if (p) { p.bank += n; this.tally(p, 0); } return; }
      const gain = k === 'tie' ? n * 8 : k === 'player' ? n : p ? Math.floor(n * 0.95) : mine.back - mine.staked + (this.placed.tie || 0); if (p) { p.bank += n + gain; this.tally(p, gain); this.gesture(p, 'cheer', 2); } out.push([this.paying(gain, TRAY, spotAt(seat.n, k, 5.5), w++, seat.n), home]);
    };
    for (const g of this.guestBets) settle(g.b, g.k, g.n, g.p.seat, g.p); if (kept && this.human) for (const [k, b] of this.piles) settle(b, k, this.placed[k], this.human, null); this.piles.clear(); this.placed = {}; this.order = [];
    yield Math.max(1.9, 1.2 + w * 0.17); for (const [o, h] of out) this.move(o, h, 0.5, { arc: 0.02, done: () => this.drop(o) }); yield 0.7;
    this.show = { player: 0, banker: 0 }; const wait = this.gatherCards([...this.cards.player, ...this.cards.banker], DISCARD, 0); this.cards = { player: [], banker: [] }; yield wait;
  }
}
