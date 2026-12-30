// Texas Hold'em at a real table: blinds, your two cards, betting rounds, the board, the showdown and the pot.
import * as THREE from 'three';
import { TAU, rng } from './util.js';
import { rand } from './rules.js';
import { Holdem, decide, handName, score } from './games.js';
import { card, pile } from './props.js';
import { Live } from './live.js';
import { prefs } from './prefs.js';
import { fmt } from './save.js';
import * as T from './textures.js';

const DECK = { x: -0.42, y: 0.03, z: -0.52 }, MUCK = { x: 0.42, y: 0.004, z: -0.52 }, POT = { x: 0, z: -0.25 }, BIG = 1.25;
const boardAt = i => ({ x: -0.3375 + i * 0.16875, y: 0.002, z: -0.06, ry: 0 });

export class PokerTable extends Live {
  constructor(ctx, table) {
    super(ctx, table); this.think = 20; this.h = null; this.me = null; this.hands = new Map(); this.bets = new Map(); this.board = []; this.tags = new Map(); this.near = false;
    const face = T.tex(T.canvas(128, 128, (g, s) => { g.fillStyle = '#f7f2e6'; g.fillRect(0, 0, s, s); g.strokeStyle = '#14100c'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 52, 0, TAU); g.stroke(); g.fillStyle = '#14100c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 26px ${T.SANS}`; g.fillText('DEALER', 64, 66, 88); })), side = new THREE.MeshStandardMaterial({ color: 0xf0e9da, roughness: 0.4 });
    this.btn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 32), [side, new THREE.MeshStandardMaterial({ map: face, roughness: 0.4 }), side]); this.btn.castShadow = true; this.btn.visible = false; this.g.add(this.btn);
    for (const p of this.guests) { const r = rng(p.seat.n * 13 + table.id * 7); p.style = { tight: 0.2 + r() * 0.7, bold: 0.2 + r() * 0.7 }; }
  }
  // ---------- what the shared table needs to know: who is in, and with how much ----------
  get ids() { return ['in']; }
  get most() { return this.tier.max; }
  read(t) { return super.read(t).filter(([, n]) => n >= this.bb && Number.isInteger(n)); }
  extra() { return this.table.btn || 0; }
  joins(T) { this.table.btn = T.x; }
  wish(p) { p.bank ??= this.bb * (20 + rand(60)); if (p.bank < this.bb * 12) { p.bank = Math.round(this.tier.max * (0.5 + rand(50) / 100) / this.bb) * this.bb; this.gesture(p, 'bet', 1); } return [[['in', Math.min(p.bank, this.tier.max)]], p.bank]; } // buys in again when low
  stake(p, id, n) { p.stack = n; }
  wipe(p) { p.stack = 0; }
  own() { return this.join && this.purse.free >= this.bb ? [['in', this.brings ?? Math.floor(Math.min(this.purse.chips, this.tier.max))]] : []; }
  setOwn(l) { this.join = l.length > 0; this.brings = l[0]?.[1] ?? null; }
  *others() { for (const p of this.npcs) { const [l, left] = this.wish(p); this.lift(p); this.lay1(p, ...l[0]); p.bank = left; } }
  // Your turn, as one word for the table.
  *turn(p, o) { this.phase = 'turn'; this.to = o.raise ? o.min : 0; this.tag(p, 'Your turn'); this.sound('turn', 0, 0); const d = yield* this.answer(o.check ? { a: 'call' } : { a: 'fold' }); this.phase = 'busy'; return d ? (d.a === 'raise' ? 'raise:' + d.to : d.a) : null; }
  get bb() { return this.tier.min; }
  get sb() { return this.tier.min / 2; }
  get atRisk() { return this.me && !this.me.folded && !this.settled ? this.me.total : 0; }
  get myBet() { return this.me && this.h ? this.me.total : 0; }
  // Here the bet that repeats is taking part: you stay in from hand to hand.
  get autoName() { return 'Stay in'; }
  switches() { return [{ id: 'auto', label: 'Stay in', on: prefs.repeat, tip: 'Deals you into every hand by itself' }]; }
  tools() { return []; }
  get canRepeat() { return this.purse.free >= this.bb; }
  repeat() { this.join = true; }
  again() { super.again(); if (this.join) this.auto = true; }
  betOf(p) { return this.h?.players.find(x => x.g === p)?.in || 0; }
  plates() { const h = this.h, l = super.plates(); for (const q of l) { const p = h?.players.find(x => x.g === q.who), t = p && this.tags.get(p.seat); q.on = !!p && !h.over && h.turn >= 0 && h.players[h.turn] === p; q.out = !!p?.folded; q.bank = p ? q.who.bank : q.bank; if (t) q.badge = { text: t.text, kind: t.win ? 'win' : p.folded ? 'push' : 'say' }; } return l; }
  get wantLean() { return !!this.human && this.near; }
  seat(n) { return this.table.seats[n - 1]; }
  place(n, out, side, y = 0) { const q = this.frame(this.seat(n)); return { x: q.x + q.f[0] * out + q.r[0] * side, y, z: q.z + q.f[1] * out + q.r[1] * side, ry: q.ry }; }
  betAt(n) { return this.place(n, 0.83, 0.02); }
  cardAt(n, k) { return this.human?.n === n && this.me ? { ...this.place(n, 0.665, -0.035 + k * 0.1, 0.037), rx: 0.62 } : { ...this.place(n, 0.665, -0.01 + k * 0.055, 0.002 + k * 0.001), ry: this.place(n, 0, 0).ry + (k - 0.5) * 0.12, rx: 0 }; }

  // ---------- the player's side ----------
  sitIn(seat) { this.human = seat; this.ready = false; if (this.phase !== 'bet') { this.msg = 'A hand is being played'; this.sub = 'You can join the next one.'; } this.view(); if (this.phase === 'bet') this.again(); }
  view() { const q = this.frame(this.human); this.player.leanGoal = this.world(q.x * 0.42, 0.56, q.z * 0.42 + 0.02); this.player.glance(this.near ? this.world(0, 0, -0.06) : this.world(q.x * 0.4, 0, q.z * 0.4)); }
  leave() {
    if (this.atRisk && this.rd) { // the others play on, and your hand is folded when its turn comes
      const me = this.me; this.close1(0); me.g = this.mate(this.myId(), me.seat); me.human = false; this.me = null;
    } else if (this.atRisk) { // give up the hand
      const h = this.h, me = this.me, was = h.turn === h.players.indexOf(me); this.throwIn(me); this.close1(0); if (was) this.choice = { a: 'fold' }; else { me.folded = true; if (h.left.length === 1) { h.refund(); h.over = true; h.turn = -1; h.wait = false; this.sync(); } }
    }
    this.purse.staged = 0; this.human = null; this.choice ||= { a: 'fold' };
  }
  // Your part of the hand is over: back is what comes to you.
  close1(back) {
    if (!this.me || this.settled) return; this.settled = true; const d = this.purse.d, net = back - this.me.total, s = d.stats; if (back) this.purse.give(back); d.round = null; s.poker.n++; if (net > 0) { s.poker.won++; s.best = Math.max(s.best, net); } this.purse.save();
    this.purse.tell?.('round', { game: 'poker', tier: this.table.tierKey, table: this.table.id, bet: this.me.total, net, showdown: net > 0 && this.h.left.length > 1 }); this.result(net, this.me.total); return net;
  }
  do(id) {
    if (this.common(id)) return; if (id === 'lean') { this.near = !this.near; return this.view(); } if (id === 'skip') { this.speed = 5; return; }
    if (this.phase === 'bet') { if (id === 'deal' && this.purse.free >= this.bb) { this.join = true; this.ready = true; } if (id === 'watch') { this.join = false; this.ready = true; } return; }
    if (this.phase !== 'turn') return; const o = this.h.options(), set = n => { this.to = Math.max(o.min, Math.min(o.max, Math.round(n / this.sb) * this.sb || n)); }, pot = this.h.pot + o.call;
    if (id.startsWith('chip') && o.raise) { this.to = Math.min(o.max, this.to + this.tray[+id.slice(4)]); this.sound('chip', 0, 0.3); } if (id === 'min') this.to = o.min; if (id === 'half') set(this.h.bet + pot / 2); if (id === 'pot') set(this.h.bet + pot); if (id === 'all') this.to = o.max;
    if (id === 'fold' && !o.check) this.choice = { a: 'fold' }; if (id === 'call') this.choice = { a: 'call' }; if (id === 'raise' && o.raise) this.choice = { a: 'raise', to: this.to }; if (this.choice) this.player.gesture(id === 'fold' ? 'wave' : 'tap');
  }
  key(code) {
    if (code === 'KeyV') { this.do('lean'); return true; } if (/^Digit[1-6]$/.test(code) && this.phase === 'turn') { const i = +code[5] - 1; if (i < this.tray.length) this.do('chip' + i); return true; }
    const map = { bet: { Space: this.purse.free >= this.bb ? 'deal' : 'watch', KeyO: 'watch' }, turn: { KeyL: 'fold', KeyC: 'call', KeyR: 'raise', KeyN: 'min', KeyH: 'half', KeyP: 'pot', KeyA: 'all' } }[this.phase] || { Space: 'skip' }; if (map[code]) { this.do(map[code]); return true; } return this.phase === 'turn' && code === 'Space';
  }
  state() {
    const o = { say: this.msg, sub: this.sub, chips: [], acts: [], switches: this.switches() }, lean = { id: 'lean', label: this.near ? 'Sit back' : 'Lean in', key: 'V' };
    if (this.phase === 'bet') { const can = this.purse.free >= this.bb; o.say = 'Next hand'; o.sub = this.auto ? 'You are in. The cards are dealt in a moment.' : can ? `Blinds ${fmt(this.sb)} and ${fmt(this.bb)}. You bring up to ${fmt(Math.min(this.tier.max, this.purse.free))} to a hand.` : `You need ${fmt(this.bb)} chips to play here. Try a lower table.`; o.acts = [{ id: 'deal', label: 'Deal me in', key: 'Space', gold: 1, off: !can }, { id: 'watch', label: 'Sit this one out', key: 'O' }]; }
    else if (this.phase === 'turn') {
      const x = this.h.options(), hand = this.mine(); o.say = hand; o.sub = x.check ? `Pot ${fmt(this.h.pot)}. Nothing to call.` : `Pot ${fmt(this.h.pot)}. ${fmt(x.call)} to call.`; o.chips = x.raise ? this.tray.map((v, i) => ({ v, id: 'chip' + i, off: this.to >= x.max })) : [];
      o.acts = [{ id: 'fold', label: 'Fold', key: 'L', off: x.check }, { id: 'call', label: x.check ? 'Check' : x.call === this.me.stack ? `Call all in ${fmt(x.call)}` : `Call ${fmt(x.call)}`, key: 'C', gold: 1 }];
      if (x.raise) o.acts.push({ id: 'raise', label: this.to >= x.max ? `All in ${fmt(x.max)}` : `${this.h.bet ? 'Raise to' : 'Bet'} ${fmt(this.to)}`, key: 'R', gold: 1 }, { id: 'min', label: 'Smallest', key: 'N', off: this.to === x.min }, { id: 'half', label: 'Half pot', key: 'H' }, { id: 'pot', label: 'Pot', key: 'P' }, { id: 'all', label: 'All in', key: 'A' });
    } else if (this.speed === 1) o.acts = [{ id: 'skip', label: 'Speed up', key: 'Space' }];
    if (this.me && this.phase !== 'bet') { const face = (c, me) => ({ t: 'A23456789TJQK'[c % 13].replace('T', '10') + '\u2660\u2665\u2666\u2663'[Math.floor(c / 13)] + '\uFE0E', c: `card${me ? ' me' : ''}${Math.floor(c / 13) % 3 ? ' hot' : ''}`, n: me ? 'Your card' : 'On the table' }); o.past = [...(this.hands.size || this.settled ? this.me.cards.map(c => face(c, true)) : []), ...this.h.board.slice(0, this.board.length).map(c => face(c))]; o.pastName = 'Your cards, then the cards on the table'; }
    o.acts.push(lean); return o;
  }
  mine() { const c = this.me.cards, b = this.h.board; if (b.length) return handName(score([...c, ...b])); const s = handName(score(c)); return s.startsWith('Pair') ? s : `${s}${Math.floor(c[0] / 13) === Math.floor(c[1] / 13) ? ', suited' : ''}`; }
  labels() {
    const o = [], h = this.h; if (!h || this.phase === 'bet') return o; if (this.shown > 0) o.push({ at: this.world(0, 0.01, -0.36), text: `Pot ${fmt(h.over ? this.shown : h.pot)}`, me: true });
    for (const p of h.players) { const t = this.tags.get(p.seat); if (p !== this.me) continue; const a = this.place(p.seat, p === this.me ? 0.79 : 0.7, p === this.me ? 0.02 : 0.02); if (p === this.me && this.settled && !t) continue; if (t) o.push({ at: this.world(a.x, 0.05, a.z), text: t.text, me: p === this.me, kind: t.win ? 'win' : '', on: h.turn >= 0 && h.players[h.turn] === p }); }
    return o;
  }
  tag(p, text, win) { this.tags.set(p.seat, { text, win }); }

  // ---------- cards and chips ----------
  sync() { // take from, or give back to, everyone what they put in since the last time
    for (const p of this.h.players) { const d = p.total - (p.paid || 0); if (!d) continue; if (p === this.me) { if (!this.settled) { if (d > 0) this.purse.take(d); else this.purse.give(-d); } } else p.g.bank -= d; p.paid = p.total; }
    if (this.me && !this.settled) { const { g, ...rest } = this.me; this.purse.d.round = { game: 'poker', h: { ...this.h, players: this.h.players.map(({ g, ...p }) => p) } }; this.purse.save(); }
  }
  // Slide the chips for a bet forward, then show the whole bet as one pile.
  bet(p, paid) {
    if (!paid) return; const at = this.betAt(p.seat), a = this.home(this.seat(p.seat)), m = this.add(pile(paid, { seed: p.seat, most: 24 }), a.x, 0, a.z, at.ry), n = p.in; this.sound('chips', at.x, at.z);
    this.move(m, { ...at, y: (this.bets.get(p.seat)?.userData.h || 0) }, 0.32, { arc: 0.03, done: () => { this.drop(m); if (this.h?.players.includes(p) && p.in === n && n) { this.drop(this.bets.get(p.seat)); this.bets.set(p.seat, this.add(pile(n, { seed: p.seat, most: 24 }), at.x, 0, at.z, at.ry)); } } });
  }
  gather() { for (const [, b] of this.bets) this.move(b, { ...POT, y: 0.01 }, 0.45, { arc: 0.02, delay: 0.12, hand: this.side(b), done: () => this.drop(b) }); const any = this.bets.size; this.bets.clear(); this.shown = this.h.pot; if (any) this.sound('chips', 0, -0.2); const o = this.potPile; this.potPile = this.add(pile(this.h.pot, { seed: 5, most: 36, tall: 10 }), POT.x, 0, POT.z); this.potPile.visible = !any; if (any) { const q = this.potPile; this.move(q, { x: POT.x, y: 0, z: POT.z }, 0.01, { delay: 0.57, arc: 0, done: () => { this.drop(o); q.visible = true; } }); } else this.drop(o); }
  throwIn(p) { const l = this.hands.get(p.seat); if (!l) return; this.hands.delete(p.seat); this.sound('card', 0.3, -0.3); l.forEach((c, k) => this.move(c, { ...MUCK, x: MUCK.x + rand(5) * 0.006, ry: 0.4 + rand(8) * 0.1, rz: Math.PI, rx: 0 }, 0.4, { delay: k * 0.05, arc: 0.02, done: () => this.drop(c) })); }
  reveal(p) { const l = this.hands.get(p.seat); if (!l || p.open) return; p.open = true; this.sound('flip', 0, 0); if (p === this.me) return; l.forEach((c, k) => this.move(c, { ...this.place(p.seat, 0.7, -0.05 + k * 0.1, 0.002), rz: 0, rx: 0 }, 0.4, { delay: k * 0.08, arc: 0.05 })); }

  // ---------- a hand ----------
  *run() { this.shown = 0; for (;;) { yield* this.between(); yield* this.hand(); } }
  *between() {
    this.join = false; this.brings = this.me = null; this.tags.clear(); this.shown = 0; this.begin(); const t0 = this.clock;
    yield* this.others(); yield* this.open(t0, 3);
  }
  *hand() {
    this.thinks = 0; const list = this.guests.filter(p => p.down.length && p.stack).map(p => ({ seat: p.seat.n, stack: Math.min(p.bank, p.stack), style: p.style, g: p })); this.settled = false; const mine = this.human && this.join && this.purse.free >= this.bb; if (mine) list.push({ seat: this.human.n, stack: this.own()[0][1], human: true }); if (list.length < 2) { this.phase = 'busy'; this.msg = 'Waiting for players'; yield 1.5; return; } list.sort((a, b) => a.seat - b.seat);
    // the dealer button moves one player round the table
    let b = list.findIndex(p => p.seat > (this.table.btn || 0)); if (b < 0) b = 0; this.table.btn = list[b].seat; const h = this.h = this.fair('deal', () => Holdem.deal(list, b, this.sb, this.bb)), P = h.players; this.me = P.find(p => p.human) || null; this.phase = 'busy'; this.msg = 'Dealing'; this.sub = this.me ? '' : 'You are watching this hand.'; this.tags.clear(); this.hands.clear(); this.shown = 0;
    const at = this.place(list[b].seat, 0.72, 0.17); this.btn.visible = true; this.btn.rotation.y = at.ry; this.move(this.btn, { x: at.x, y: 0.004, z: at.z }, 0.5, { arc: 0.01 }); this.sync(); for (const [i, t] of [[h.small, 'Small blind'], [h.big, 'Big blind']]) { this.tag(P[i], `${t} ${fmt(P[i].in)}`); this.bet(P[i], P[i].in); if (P[i].g) this.gesture(P[i].g, 'bet', 0.9); yield 0.35; } this.sound('shuffle', DECK.x, DECK.z); yield 0.5; if (this.human) this.view();
    for (let k = 0; k < 2; k++) for (let i = 1; i <= P.length; i++) { const p = P[(b + i) % P.length]; if (p.folded) continue; const to = this.cardAt(p.seat, k), m = this.carry(card(p.cards[k]), { ...to, y: 0.003 + k * 0.001, rx: 0 }, { from: { ...DECK, ry: 0 }, down: true, dur: 0.36, solo: true, hold: 0.45 }); this.sound('card', to.x, to.z); const l = this.hands.get(p.seat) || []; l.push(m); this.hands.set(p.seat, l); yield 0.3; }
    yield 0.4; if (this.me && !this.me.folded) { this.hands.get(this.me.seat).forEach((c, k) => this.move(c, { ...this.cardAt(this.me.seat, k), rz: 0 }, 0.4, { delay: k * 0.08, arc: 0.03 })); this.sound('flip', 0, 0.5); this.player.gesture('tap'); this.msg = this.mine(); yield 0.6; }
    // betting rounds
    while (!h.over) {
      if (h.wait) { yield 0.55; if (h.over) break; this.gather(); for (const p of h.left) this.tags.delete(p.seat); yield 0.6; if (h.left.filter(p => p.stack > 0).length < 2) { for (const p of h.left) this.reveal(p); this.msg = 'All in: the cards are turned over'; yield 1; } h.open(); this.sync(); const n = h.board.length; this.msg = ['', 'The flop', 'The turn', 'The river'][h.street]; this.sub = `Pot ${fmt(h.pot)}`; for (let i = this.board.length; i < n; i++) { const to = boardAt(i), m = this.carry(card(h.board[i]), to, { from: { ...DECK, ry: 0 }, dur: 0.44 }); m.scale.setScalar(BIG); this.board.push(m); this.sound('flip', to.x, to.z); yield 0.4; } yield 0.55; continue; }
      const i = h.turn, p = P[i], o = h.options(); let d;
      if ((p === this.me && this.human) || p.g?.mate) {
        const late = o.check ? 'call' : 'fold', [a] = yield* this.poll([{ p: p === this.me ? null : p.g, seat: p.seat, late, ok: a => { const m = /^raise:(\d{1,16})$/.exec(a || ''); return a === 'call' || (a === 'fold' && !o.check) || (!!m && !!o.raise && +m[1] >= o.min && +m[1] <= o.max); }, ask: () => this.turn(p, o) }]);
        d = a.startsWith('raise:') ? { a: 'raise', to: +a.slice(6) } : { a };
      } else { this.msg = `${p.g?.nick || 'Your seat'} is thinking`; this.sub = `Pot ${fmt(h.pot)}${this.me && !this.me.folded ? `. You have ${this.mine().toLowerCase()}` : ''}`; yield 0.55 + rand(9) * 0.1; if (h.over || h.turn !== i || p.folded) continue; d = p.human ? { a: 'fold' } : this.fair('think' + this.thinks++, () => decide(h.view(i), p.style)); }
      const was = h.bet, paid = h.act(d.a, d.to), up = d.a === 'raise' && o.raise, text = d.a === 'fold' ? 'Fold' : up ? `${was ? 'Raise to' : 'Bet'} ${fmt(p.in || h.bet)}` : o.check ? 'Check' : `Call ${fmt(paid)}`; this.tag(p, d.a !== 'fold' && !p.stack && paid ? `All in ${fmt(paid)}` : text); if (d.a === 'fold') { this.throwIn(p); if (p === this.me && !this.settled) { this.sync(); this.close1(0); this.sub = ''; } } else if (paid) this.bet(p, Math.min(paid, p.in)); else this.sound('knock', this.betAt(p.seat).x, this.betAt(p.seat).z);
      if (p.g) this.gesture(p.g, d.a === 'fold' || (o.check && !up) ? 'pass' : 'bet', 0.9); this.sync(); if (h.back && (h.wait || h.over)) { if (h.back.n > 0 && h.left.length > 1) this.sub = `${fmt(h.back.n)} not matched, given back`; h.back = null; } yield 0.5;
    }
    // showdown
    this.gather(); yield 0.6; const show = h.left.length > 1; if (show) { this.msg = 'Showdown'; for (const p of h.left) { this.reveal(p); this.tag(p, handName(score([...p.cards, ...h.board]))); yield 0.45; } yield 0.6; }
    const pots = h.finish(), wins = P.filter(p => p.won); for (const p of wins) { this.tag(p, `${show ? handName(p.score) + ' ' : ''}+${fmt(p.won)}`, true); if (p.g) { p.g.bank += p.won; if (p.won > p.total * 1.5) this.gesture(p.g, 'cheer', 2); } }
    const who = p => (p === this.me && !this.settled ? 'You' : p.g?.nick || 'Your seat'), text = wins.length > 1 ? (pots.length > 1 ? 'The pots are shared out' : 'Split pot') : `${who(wins[0])} ${who(wins[0]) === 'You' ? 'win' : 'wins'} ${fmt(wins[0].won)}`; this.msg = text; this.sub = show ? wins.map(p => `${who(p)}: ${handName(p.score)}`).join('. ') : 'Everyone else folded.';
    if (this.me && !this.settled) { const net = this.close1(this.me.won); if (net > 0) this.msg = `You win ${fmt(net)}`; else if (net < 0) this.msg = `You lose ${fmt(-net)}`; else this.msg = 'You get your chips back'; if (net <= 0 && wins.length === 1) this.sub = `${text}${show ? `: ${handName(wins[0].score)}` : ''}`; }
    this.speed = 1; this.drop(this.potPile); this.potPile = null; this.shown = 0; for (const p of wins) { const m = this.add(pile(p.won, { seed: p.seat, most: 36 }), POT.x, 0, POT.z), a = this.home(this.seat(p.seat)); this.move(m, a, 0.8, { delay: 0.3, arc: 0.02, hand: this.side(a), hold: 0.5, done: () => this.drop(m) }); } this.sound('chips', 0, 0); yield show ? 3.4 : 2.1;
    // clear the table
    const wait = this.gatherCards([...this.board, ...[...this.hands.values()].flat()], DECK, 0); this.board = []; this.hands.clear(); for (const [, x] of this.bets) this.drop(x); this.bets.clear(); this.tags.clear(); this.me = null; this.h = null; yield wait;
  }
}
