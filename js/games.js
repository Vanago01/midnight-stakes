// The rules of baccarat, Texas Hold'em and the slot machines. No graphics here, so the maths can be tested on its own.
import { rand, shuffle, uni } from './rules.js';

// ==================== baccarat ====================
// An ace counts 1, tens and court cards 0, and only the last digit of a total counts.
export const point = c => { const r = (c % 13) + 1; return r > 9 ? 0 : r; };
export const points = cards => cards.reduce((a, c) => a + point(c), 0) % 10;
// Does the Banker take a third card? third: the value of the Player's third card, or null if the Player stood.
export function bankerDraws(n, third) {
  if (third === null) return n <= 5; if (n <= 2) return true; if (n === 3) return third !== 8;
  if (n === 4) return third >= 2 && third <= 7; if (n === 5) return third >= 4 && third <= 7; if (n === 6) return third === 6 || third === 7; return false;
}
// Deal one round. draw: gives the next card.
export function coup(draw) {
  const p = [draw()], b = [draw()]; p.push(draw()); b.push(draw()); const natural = points(p) > 7 || points(b) > 7;
  if (!natural) { let third = null; if (points(p) <= 5) { p.push(draw()); third = point(p[2]); } if (bankerDraws(points(b), third)) b.push(draw()); }
  const x = points(p), y = points(b); return { p, b, x, y, natural, win: x > y ? 'player' : y > x ? 'banker' : 'tie' };
}
export class Shoe {
  constructor(decks = 8) { this.decks = decks; this.cards = []; this.cut = 0; this.fill(); this.cards.length -= rand(this.cards.length - this.cut - 40); }
  // Shuffled when the cut card comes out, 20 to 40 cards from the end; the first card is burned.
  freshen() { if (this.cards.length > this.cut) return false; this.fill(); return true; }
  fill() { this.cut = this.decks > 1 ? 20 + rand(21) : 26; this.cards = shuffle(Array.from({ length: this.decks * 52 }, (_, i) => i % 52)); this.cards.pop(); }
  draw() { return this.cards.pop(); }
}
// What comes back to you. The Banker's 5% commission is exact: half chips are kept in owed until they make a whole one.
export function payBaccarat(bets, win, owed = 0) {
  const p = bets.player || 0, b = bets.banker || 0, t = bets.tie || 0; let back = 0;
  if (win === 'player') back = p * 2; else if (win === 'tie') back = t * 9 + p + b; else { const due = b * 0.05 + owed, whole = Math.floor(due + 1e-9); back = b * 2 - whole; owed = Math.round((due - whole) * 100) / 100; }
  return { back, staked: p + b + t, owed };
}

// ==================== poker hands ====================
const NAMES = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
const ONE = ['twos', 'threes', 'fours', 'fives', 'sixes', 'sevens', 'eights', 'nines', 'tens', 'jacks', 'queens', 'kings', 'aces'], HI = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king', 'ace'];
const run = m => { for (let h = 12; h >= 4; h--) if (((m >> (h - 4)) & 31) === 31) return h; return (m & 0x100f) === 0x100f ? 3 : -1; }; // ace to five counts too
const nR = new Uint8Array(13), nS = new Uint8Array(4), mS = new Uint16Array(4);
// The best five cards out of up to seven, as one number: a higher number is a better hand.
export function score(cards) {
  nR.fill(0); nS.fill(0); mS.fill(0); let m = 0; for (const c of cards) { const r = (c % 13 + 12) % 13, s = (c / 13) | 0; nR[r]++; nS[s]++; mS[s] |= 1 << r; m |= 1 << r; }
  let f = -1; for (let s = 0; s < 4; s++) if (nS[s] > 4) f = s; if (f >= 0) { const h = run(mS[f]); if (h >= 0) return 8 << 20 | h << 16; }
  let four = -1, t1 = -1, t2 = -1, p1 = -1, p2 = -1; for (let r = 12; r >= 0; r--) { const k = nR[r]; if (k === 4) { if (four < 0) four = r; } else if (k === 3) { if (t1 < 0) t1 = r; else if (t2 < 0) t2 = r; } else if (k === 2) { if (p1 < 0) p1 = r; else if (p2 < 0) p2 = r; } }
  const tops = (mask, n, a = -1, b = -1) => { let o = 0, k = 0; for (let r = 12; r >= 0 && k < n; r--) if (mask >> r & 1 && r !== a && r !== b) { o = o << 4 | r; k++; } while (k++ < n) o <<= 4; return o; };
  if (four >= 0) return 7 << 20 | four << 16 | tops(m, 1, four) << 12; if (t1 >= 0 && (t2 >= 0 || p1 >= 0)) return 6 << 20 | t1 << 16 | Math.max(t2, p1) << 12;
  if (f >= 0) return 5 << 20 | tops(mS[f], 5); const st = run(m); if (st >= 0) return 4 << 20 | st << 16; if (t1 >= 0) return 3 << 20 | t1 << 16 | tops(m, 2, t1) << 8;
  if (p2 >= 0) return 2 << 20 | p1 << 16 | p2 << 12 | tops(m, 1, p1, p2) << 8; if (p1 >= 0) return 1 << 20 | p1 << 16 | tops(m, 3, p1) << 4; return tops(m, 5);
}
export const kind = s => s >> 20;
export function handName(s) {
  const k = s >> 20, a = s >> 16 & 15, b = s >> 12 & 15; if (k === 8) return a === 12 ? 'Royal flush' : `Straight flush, ${HI[a]} high`; if (k === 7) return `Four ${ONE[a]}`; if (k === 6) return `Full house, ${ONE[a]} over ${ONE[b]}`;
  if (k === 5) return `Flush, ${HI[a]} high`; if (k === 4) return `Straight, ${HI[a]} high`; if (k === 3) return `Three ${ONE[a]}`; if (k === 2) return `Two pair, ${ONE[a]} and ${ONE[b]}`; if (k === 1) return `Pair of ${ONE[a]}`; return `${HI[a][0].toUpperCase() + HI[a].slice(1)} high`;
}
export { NAMES };

// ==================== a hand of no-limit Hold'em ====================
// players: [{ seat, stack, human }] in seat order. The whole hand is plain data, so it can be saved and picked up again.
export class Holdem {
  constructor(o) { Object.assign(this, o); }
  static deal(players, button, sb, bb) {
    const h = new Holdem({ sb, bb, button, deck: shuffle(Array.from({ length: 52 }, (_, i) => i)), board: [], street: 0, bet: bb, step: bb, raises: 0, over: false, players: players.map(p => ({ ...p, cards: [], in: 0, total: 0, folded: false, acted: false })) });
    const n = h.players.length, s = n === 2 ? button : (button + 1) % n, b = (s + 1) % n; h.small = s; h.big = b; h.put(s, sb); h.put(b, bb);
    for (let k = 0; k < 2; k++) for (let i = 1; i <= n; i++) h.players[(button + i) % n].cards.push(h.deck.pop());
    h.turn = h.next(b); if (h.turn < 0) h.endStreet(); return h;
  }
  put(i, n) { const p = this.players[i], k = Math.min(n, p.stack); p.stack -= k; p.in += k; p.total += k; return k; }
  get pot() { return this.players.reduce((a, p) => a + p.total, 0); }
  get left() { return this.players.filter(p => !p.folded); }
  // The next player after i who still has to act, or -1 when the betting round is over.
  next(i) {
    const P = this.players, n = P.length, able = P.filter(p => !p.folded && p.stack > 0); for (let k = 1; k <= n; k++) { const j = (i + k) % n, p = P[j]; if (p.folded || !p.stack) continue; if (p.in < this.bet || (!p.acted && able.length > 1)) return j; } return -1;
  }
  // What the player whose turn it is may do. to: the total to raise to, counting what is already in on this street.
  options(i = this.turn) {
    const p = this.players[i], call = Math.min(p.stack, this.bet - p.in), all = p.in + p.stack, others = this.players.some((q, j) => j !== i && !q.folded && q.stack > 0);
    // an all-in for less than a full raise does not let someone raise again who has already acted
    const open = !p.acted || this.bet - p.in >= this.step, can = all > this.bet && open && others, min = Math.min(all, this.bet + this.step); return { call, check: call === 0, raise: can, min, max: all };
  }
  // a: 'fold', 'call' (also a check) or 'raise' with to. Returns the chips put in.
  act(a, to) {
    const i = this.turn, p = this.players[i], o = this.options(i); let paid = 0; if (a === 'raise' && !o.raise) a = 'call';
    if (a === 'fold') p.folded = true; else if (a === 'raise') { to = Math.max(o.min, Math.min(o.max, Math.round(to))); paid = this.put(i, to - p.in); const up = p.in - this.bet; if (up >= this.step) this.step = up; this.bet = p.in; this.raises++; } else paid = this.put(i, o.call);
    p.acted = true; if (this.left.length === 1) { this.refund(); this.turn = -1; this.over = true; return paid; } this.turn = this.next(i); if (this.turn < 0) this.endStreet(); return paid;
  }
  // The part of the biggest bet nobody matched goes straight back.
  refund() { const l = [...this.players].sort((a, b) => b.in - a.in), x = l[0].in - l[1].in; if (x > 0) { l[0].in -= x; l[0].total -= x; l[0].stack += x; this.back = { seat: l[0].seat, n: x }; } }
  endStreet() { this.refund(); this.turn = -1; if (this.street === 3) this.over = true; else this.wait = true; }
  // Turn the next card or cards. wait is set while the table is waiting for this.
  open() {
    this.wait = false; this.street++; for (let k = this.street === 1 ? 3 : 1; k > 0; k--) this.board.push(this.deck.pop()); this.bet = 0; this.step = this.bb; this.raises = 0; for (const p of this.players) { p.in = 0; p.acted = false; }
    this.turn = this.next(this.button); if (this.turn < 0) this.endStreet();
  }
  // Main pot and side pots: each is shared by the players who paid that far in and did not fold.
  pots() {
    const lv = [...new Set(this.left.map(p => p.total))].sort((a, b) => a - b), o = []; let low = 0;
    for (const v of lv) { const amount = this.players.reduce((a, p) => a + Math.max(0, Math.min(p.total, v) - low), 0), who = this.players.map((p, i) => i).filter(i => !this.players[i].folded && this.players[i].total >= v); if (amount) { const last = o.at(-1); if (last && last.who.length === who.length) last.amount += amount; else o.push({ amount, who }); } low = v; }
    const extra = this.players.reduce((a, p) => a + Math.max(0, p.total - low), 0); if (extra) o.at(-1).amount += extra; return o;
  }
  // Hand out the pots. Odd chips go to the first winner after the button.
  finish() {
    const n = this.players.length, won = this.players.map(() => 0), s = this.players.map(p => (p.folded || this.left.length === 1 ? -1 : score([...p.cards, ...this.board]))), pots = this.left.length === 1 ? [{ amount: this.pot, who: [this.players.findIndex(p => !p.folded)] }] : this.pots();
    for (const t of pots) { const best = Math.max(...t.who.map(i => s[i])), w = t.who.filter(i => s[i] === best).sort((a, b) => ((a - this.button - 1 + n) % n) - ((b - this.button - 1 + n) % n)), each = Math.floor(t.amount / w.length); let odd = t.amount - each * w.length; t.won = w; for (const i of w) won[i] += each + (odd-- > 0 ? 1 : 0); }
    this.players.forEach((p, i) => { p.won = won[i]; p.stack += won[i]; p.score = s[i]; }); return pots;
  }
  // Everything player i is allowed to know: their own cards, the board and what everyone has bet.
  view(i) { const p = this.players[i], o = this.options(i); return { cards: [...p.cards], board: [...this.board], street: this.street, pot: this.pot, bb: this.bb, bet: this.bet, in: p.in, stack: p.stack, raises: this.raises, live: this.left.length, behind: this.players.filter((q, j) => j !== i && !q.folded && !q.acted).length, ...o }; }
  // Finish a hand the player walked away from: they check when it is free and fold when it is not.
  runOut() { let guard = 0; while (!this.over && guard++ < 400) { if (this.wait) this.open(); else { const i = this.turn, p = this.players[i]; if (p.human) this.act(this.options(i).check ? 'call' : 'fold'); else { const d = decide(this.view(i), p.style); this.act(d.a, d.to); } } } return this.finish(); }
}
// ---------- how the computer players think ----------
// How good two starting cards are, on the well-known Chen scale: aces 20, most hands below 5.
export function chen([a, b]) {
  const v = c => (c % 13 + 12) % 13, x = Math.max(v(a), v(b)), y = Math.min(v(a), v(b)), pts = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 10][x]; if (x === y) return Math.max(5, pts * 2);
  const gap = x - y - 1, same = Math.floor(a / 13) === Math.floor(b / 13); return pts + (same ? 2 : 0) - [0, 1, 2, 4][Math.min(3, gap)] - (gap > 3 ? 1 : 0) + (gap < 2 && x < 10 ? 1 : 0);
}
// The chance to win against n unknown hands, from many random deals of the unseen cards. pick: how good a hand the others are expected to hold.
export function equity(cards, board, n, tries = 220, pick = 0) {
  const seen = new Set([...cards, ...board]), rest = []; for (let c = 0; c < 52; c++) if (!seen.has(c)) rest.push(c); const need = 5 - board.length, take = need + n * 2; let win = 0;
  for (let t = 0; t < tries; t++) { for (let i = 0; i < take; i++) { const j = i + Math.floor(uni() * (rest.length - i)), x = rest[i]; rest[i] = rest[j]; rest[j] = x; } const b = [...board, ...rest.slice(0, need)], me = score([...cards, ...b]); if (pick) for (let k = 0; k < n; k++) { const i = need + k * 2; for (let g = 0; g < 3 && chen([rest[i], rest[i + 1]]) < pick; g++) for (const q of [i, i + 1]) { const j = take + Math.floor(uni() * (rest.length - take)), x = rest[q]; rest[q] = rest[j]; rest[j] = x; } } let best = 1, same = 1; for (let k = 0; k < n && best; k++) { const s = score([...b, rest[need + k * 2], rest[need + k * 2 + 1]]); if (s > me) best = 0; else if (s === me) same++; } if (best) win += 1 / same; }
  return win / tries;
}
// v: only what view() shows. style: { tight, bold }, both 0 to 1.
export function decide(v, style = { tight: .5, bold: .5 }) {
  const n = Math.max(1, v.live - 1), r = uni(), size = k => { const base = v.bet + (v.pot + v.call) * k, u = v.bb / 2; return Math.max(v.min, Math.min(v.max, Math.round(base / u) * u)); };
  if (!v.street) { // before the flop: play good starting cards, better ones against a raise
    const q = chen(v.cards) + (uni() - .5) * 2, base = 3.4 + style.tight * 3, more = v.raises * 2.6 + Math.max(0, v.call / v.bb - 3) * .25 + (v.call > v.stack * .4 ? 2 : 0) - (v.in >= v.bb ? 1 : 0);
    if (v.raise && q >= 9.5 - style.bold * 1.5 + v.raises * 3 && v.raises < 4 && r < .55 + style.bold * .4) return { a: 'raise', to: q > 15 && v.raises > 1 ? v.max : Math.min(v.max, Math.max(v.min, v.raises ? v.bet * 3 : v.bb * (2.5 + Math.round(r * 2) / 2) + (v.pot > v.bb * 2 ? v.bb : 0))) };
    if (v.check) return { a: 'call' }; if (q >= base + more) return { a: 'call' }; return { a: 'fold' };
  }
  const e = equity(v.cards, v.board, n, 220, 3 + Math.min(3, v.raises * 2)), fair = 1 / (n + 1), price = v.call / (v.pot + v.call), strong = fair + (1 - fair) * (.26 + style.tight * .1);
  if (v.check) { if (v.raise && e > strong && r < .5 + style.bold * .42) return { a: 'raise', to: size(.5 + uni() * .35) }; if (v.raise && n < 3 && r < style.bold * .28) return { a: 'raise', to: size(.45 + uni() * .2) }; return { a: 'call' }; }
  // a bet in front of you usually means a good hand, so ask for more than the bare price
  const need = price + .05 + .05 * style.tight + .06 * (v.raises - 1) + .1 * Math.min(1, v.call / (v.stack + 1)) * (.4 + style.tight);
  if (v.raise && e > strong + .12 + .08 * v.raises && v.raises < 4 && r < .3 + style.bold * .5) return { a: 'raise', to: e > .85 && r < .15 ? v.max : size(.7 + uni() * .4) };
  if (e >= need) return { a: 'call' }; if (v.raise && v.raises < 2 && n < 2 && r < style.bold * .06) return { a: 'raise', to: size(.7) }; return { a: 'fold' };
}

// ==================== slot machines ====================
// Five reels, three rows, 243 ways: the same symbol on neighbouring reels from the left wins, in any row.
export const SYMBOLS = [{ id: 'seven', name: 'Seven' }, { id: 'diamond', name: 'Diamond' }, { id: 'bell', name: 'Bell' }, { id: 'clover', name: 'Clover' }, { id: 'bar', name: 'Bar' }, { id: 'plum', name: 'Plum' }, { id: 'lemon', name: 'Lemon' }, { id: 'cherry', name: 'Cherry' }, { id: 'star', name: 'Star' }, { id: 'moon', name: 'Moon' }];
export const STAR = 8, MOON = 9;
// How often each symbol is on each reel. Stars are only on reels 2, 3 and 4.
const MIX = [[2, 2, 2, 2, 8, 8, 1, 9, 0, 1], [2, 4, 4, 8, 2, 2, 9, 1, 1, 1], [2, 3, 6, 3, 3, 6, 3, 4, 1, 1], [2, 3, 3, 4, 5, 4, 5, 4, 1, 1], [2, 3, 4, 4, 4, 5, 4, 5, 0, 1]];
// The order on the reels: every symbol spread as evenly as its number allows.
export const STRIPS = MIX.map((mix, r) => { const n = mix.reduce((a, b) => a + b, 0), l = []; mix.forEach((k, s) => { for (let i = 0; i < k; i++) l.push([((i + ((s * 0.37 + r * 0.23) % 1)) / k) * n, s]); }); return l.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[1]); });
// Pays for 3, 4 and 5 in a row, in tenths of the bet, for each way.
export const MODELS = {
  steady: { name: 'Steady', note: 'Smaller wins, more often worth having', pays: [[15, 60, 400], [12, 40, 160], [12, 28, 90], [10, 20, 60], [9, 16, 45], [7, 13, 27], [10, 20, 60], [8, 14, 30]] },
  classic: { name: 'Classic', note: 'A balance of small and big wins', pays: [[20, 100, 700], [15, 50, 240], [10, 30, 120], [8, 20, 80], [6, 15, 50], [5, 10, 24], [5, 15, 60], [4, 8, 20]] },
  bold: { name: 'Bold', note: 'Fewer good wins, but bigger ones', pays: [[30, 200, 2000], [20, 80, 400], [10, 30, 100], [5, 14, 50], [4, 10, 30], [2, 6, 12], [4, 10, 40], [2, 5, 12]] },
};
export const FREE = { 3: 8, 4: 12, 5: 20 }, JACKPOT = 40000000;
export const windowOf = stops => stops.map((s, r) => { const t = STRIPS[r], n = t.length; return [t[s % n], t[(s + 1) % n], t[(s + 2) % n]]; });
// What a screen pays: { win in chips, lines: [{ s, n, ways, win }], moons, free }
export function reelPay(win, bet, model) {
  const pays = MODELS[model].pays, lines = []; let sum = 0;
  for (let s = 0; s < 8; s++) { let ways = win[0].filter(x => x === s).length, n = 1; if (!ways) continue; for (let r = 1; r < 5; r++) { const k = win[r].filter(x => x === s || x === STAR).length; if (!k) break; ways *= k; n++; } if (n < 3) continue; const w = pays[s][n - 3] * ways * bet / 10; lines.push({ s, n, ways, win: w }); sum += w; }
  const moons = win.flat().filter(x => x === MOON).length; return { win: sum, lines: lines.sort((a, b) => b.win - a.win), moons, free: FREE[Math.min(5, moons)] || 0 };
}
export const spinReels = () => STRIPS.map(t => rand(t.length));
// Each chip bet is one ticket out of 40 million for the grand jackpot.
export const jackScale = top => Math.max(1, Math.round(top / 5000));
export const jackpotHit = (bet, scale = 1) => rand(JACKPOT) < bet / scale;
export const jackpotNow = (since = 0, now = Date.now()) => 1000000 + Math.floor(Math.max(0, now - since) / 1000 * 3) % 750000;
// The exact share of all bets a machine pays back over time, without the jackpot, worked out from the reels.
export function returnOf(model) {
  const pays = MODELS[model].pays, at = STRIPS.map(t => t.map((_, i) => [0, 1, 2].map(k => t[(i + k) % t.length]))); let base = 0, moon = [1];
  for (let s = 0; s < 8; s++) { let e = 1; const mean = [], none = []; at.forEach((w, r) => { const k = w.map(x => x.filter(y => y === s || (r && y === STAR)).length); mean.push(k.reduce((a, b) => a + b, 0) / k.length); none.push(k.filter(x => !x).length / k.length); }); e = mean[0] * mean[1] * mean[2]; base += e * none[3] * pays[s][0] + e * mean[3] * none[4] * pays[s][1] + e * mean[3] * mean[4] * pays[s][2]; }
  for (const w of at) { const p = [0, 0, 0, 0]; for (const x of w) p[x.filter(y => y === MOON).length] += 1 / w.length; const o = Array(moon.length + 3).fill(0); moon.forEach((a, i) => p.forEach((b, j) => { o[i + j] += a * b; })); moon = o; }
  const m = moon.reduce((a, p, k) => a + p * (FREE[Math.min(5, k)] || 0), 0); base /= 10; return { base, free: m, total: base / (1 - m) };
}
