// The rules of Sic Bo, Craps, Big Six, Three Card Poker, Casino War and Dragon Tiger. No graphics here, so the odds can be tested.
import { rand } from './rules.js';
import { STOPS, TOTALS } from './areas.js';

export const roll = n => Array.from({ length: n }, () => 1 + rand(6));
// ---------- Sic Bo: what one chip on a bet wins with these three dice; -1 = it loses ----------
export function sicbo(id, d) {
  const sum = d[0] + d[1] + d[2], n = v => d.filter(x => x === v).length, triple = d[0] === d[1] && d[1] === d[2], a = +id[1];
  if (id === 'small') return !triple && sum <= 10 ? 1 : -1; if (id === 'big') return !triple && sum >= 11 ? 1 : -1; if (id === 'any') return triple ? 30 : -1;
  if (id[0] === 'd') return n(a) >= 2 ? 10 : -1; if (id[0] === 't') return n(a) === 3 ? 180 : -1; if (id[0] === 's') return sum === +id.slice(1) ? TOTALS[sum] : -1; if (id[0] === 'c') return n(a) && n(+id[2]) ? 5 : -1; return n(a) || -1;
}
// ---------- Big Six: the wheel has 54 equal stops ----------
export const SIXPAY = { 1: 1, 2: 2, 5: 5, 10: 10, 20: 20, crown: 40, star: 40 };
export const bigSpin = () => rand(STOPS.length);
export const bigsix = (id, stop) => (STOPS[stop] === id.slice(1) ? SIXPAY[id.slice(1)] : -1);
// Bets that are settled at once: what comes back, the bets included.
export const payAll = (bets, wins) => Object.entries(bets).reduce((a, [id, n]) => { const w = wins(id); return a + (w < 0 ? 0 : n + n * w); }, 0);

// ---------- Dragon Tiger: one card each, ace low; a tie takes half of a Dragon or Tiger bet ----------
export const low = c => c % 13;
export function dragonTiger(a, b) { const tie = low(a) === low(b), suited = a === b; return { win: tie ? 'tie' : low(a) > low(b) ? 'dragon' : 'tiger', suited }; }
export const payDragon = (bets, r) => Object.entries(bets).reduce((a, [id, n]) => a + (id === 'suited' ? (r.suited ? n * 51 : 0) : id === 'tie' ? (r.win === 'tie' ? n * 12 : 0) : r.win === id ? n * 2 : r.win === 'tie' ? n / 2 : 0), 0);

// ---------- Casino War: aces are high ----------
export const high = c => (c + 12) % 13;
// me, house: your card and the dealer's. choice after a tie: 'war' or 'surrender'. again: the two cards of the war.
export function war(bets, me, house, choice, again) {
  const m = bets.main || 0, tie = high(me) === high(house), t = tie ? (bets.tie || 0) * 11 : 0; if (!tie) return { back: high(me) > high(house) ? m * 2 : 0, staked: m + (bets.tie || 0), result: high(me) > high(house) ? 'win' : 'lose' };
  if (choice !== 'war') return { back: m / 2 + t, staked: m + (bets.tie || 0), result: 'surrender' }; const a = high(again[0]), b = high(again[1]);
  // the raise is paid 1 to 1 and the first bet comes back; a second tie also pays a bonus equal to the first bet
  return { back: (a < b ? 0 : m * 3 + (a === b ? m : 0)) + t, staked: m * 2 + (bets.tie || 0), result: a < b ? 'lose' : a === b ? 'tietie' : 'win' };
}

// ---------- Three Card Poker ----------
export const HAND3 = ['High card', 'Pair', 'Flush', 'Straight', 'Three of a kind', 'Straight flush'];
const PAIRPLUS = [-1, 1, 4, 6, 30, 40], BONUS = [0, 0, 0, 1, 4, 5];
export const kind3 = cards => Math.floor(score3(cards) / 2197);
export function score3(cards) {
  const r = cards.map(high).sort((a, b) => b - a), flush = cards.every(c => Math.floor(c / 13) === Math.floor(cards[0] / 13)), wheel = r[0] === 12 && r[1] === 1 && r[2] === 0, straight = wheel || (r[0] - 1 === r[1] && r[1] - 1 === r[2]);
  const k = straight && flush ? 5 : r[0] === r[2] ? 4 : straight ? 3 : flush ? 2 : r[0] === r[1] || r[1] === r[2] ? 1 : 0, o = wheel ? [1, 0, 0] : k === 1 ? [r[1], r[1], r[0] === r[1] ? r[2] : r[0]] : r; return k * 2197 + o[0] * 169 + o[1] * 13 + o[2];
}
const QUEEN = 10 * 169, NAMES = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King', 'Ace'], MANY = n => (n === 4 ? 'sixes' : NAMES[n].toLowerCase() + 's');
export const name3 = cards => { const s = score3(cards), k = Math.floor(s / 2197), h = Math.floor(s % 2197 / 169); return k === 1 ? `A pair of ${MANY(h)}` : k === 4 ? `Three ${MANY(h)}` : k ? `A ${HAND3[k].toLowerCase()}` : `${NAMES[h]} high`; };
export const qualifies = cards => score3(cards) >= QUEEN;
// Play with queen, six, four or better: the best way to play.
export const plays3 = cards => score3(cards) >= 10 * 169 + 4 * 13 + 2;
export function threecard(bets, me, house, play) {
  const a = bets.ante || 0, p = bets.pair || 0, k = kind3(me), pp = p && PAIRPLUS[k] > 0 ? p + p * PAIRPLUS[k] : 0, bonus = play ? a * BONUS[k] : 0; let back = pp + bonus, result = 'fold';
  if (a && play) { const x = score3(me), y = score3(house); if (!qualifies(house)) { back += a * 3; result = 'noqualify'; } else if (x > y) { back += a * 4; result = 'win'; } else if (x === y) { back += a * 2; result = 'push'; } else result = 'lose'; }
  return { back, staked: a + p + (play ? a : 0), result, bonus, pair: pp };
}

// ---------- Craps ----------
const PLACE = { 4: [9, 5], 5: [7, 5], 6: [7, 6], 8: [7, 6], 9: [7, 5], 10: [9, 5] }, ODDS = { 4: [2, 1], 5: [3, 2], 6: [6, 5], 8: [6, 5], 9: [3, 2], 10: [2, 1] }, MOST = { 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3 }, HARD = { h4: [4, 7], h6: [6, 9], h8: [8, 9], h10: [10, 7] };
export const ONCE = { seven: [t => t === 7, 4], craps: [t => t < 4 || t === 12, 7], two: [t => t === 2, 30], three: [t => t === 3, 15], eleven: [t => t === 11, 15], twelve: [t => t === 12, 30] };
const of = (n, [a, b]) => Math.floor(n * a / b + 1e-9);
// bets: { pass, dont, odds, come, dontcome, c4..c10 (come bets on their number), d4..d10 (don't come), p4.., h4.., field, one-roll bets }
export class Craps {
  constructor(saved) { this.bets = { ...saved?.bets }; this.point = saved?.point || 0; }
  toJSON() { return { bets: this.bets, point: this.point }; }
  get total() { return Object.values(this.bets).reduce((a, b) => a + b, 0); }
  // Bets that must stay until they win or lose: the Pass Line once there is a point, and Come bets on a number.
  held(id) { return (id === 'pass' && !!this.point) || (id[0] === 'c' && /^c\d/.test(id)); }
  // Why a bet cannot be made right now, or ''.
  no(id) {
    const b = this.bets; if (id === 'pass' && this.point) return 'The Pass Line is for a new round. Bet on Come instead.'; if (id === 'dont' && this.point) return "Don't Pass is for a new round. Bet on Don't Come instead."; if (id === 'pass' && b.dont) return "Your chips are on Don't Pass."; if (id === 'dont' && b.pass) return 'Your chips are on the Pass Line.';
    if ((id === 'come' || id === 'dontcome') && !this.point) return 'Come bets open once there is a point.'; if (id === 'odds' && (!this.point || !b.pass)) return 'Odds go behind a Pass Line bet once there is a point.'; return '';
  }
  most(id, max) { return id === 'odds' ? (this.bets.pass || 0) * (MOST[this.point] || 0) : max; }
  // One throw. Returns [{ id, n (chips on it), back, to }]: back 0 = lost; to: a Come bet moving to its number. Place bets that win stay up, so only the winnings come back.
  roll([x, y]) {
    const t = x + y, b = this.bets, o = [], out = (id, back) => { o.push({ id, n: b[id], back }); delete b[id]; }, win = (id, r = [1, 1]) => out(id, b[id] + of(b[id], r)), num = t in PLACE, had = this.point;
    for (const id in ONCE) if (b[id]) (ONCE[id][0](t) ? win(id, [ONCE[id][1], 1]) : out(id, 0)); if (b.field) (t === 2 ? win('field', [2, 1]) : t === 12 ? win('field', [3, 1]) : [3, 4, 9, 10, 11].includes(t) ? win('field') : out('field', 0));
    for (const id in HARD) if (b[id]) { if (t === HARD[id][0] && x === y) o.push({ id, n: b[id], back: b[id] * HARD[id][1], stay: true }); else if (t === 7 || t === HARD[id][0]) out(id, 0); }
    // place bets are off on a come-out roll
    if (had) for (const n in PLACE) if (b['p' + n]) { if (t === +n) o.push({ id: 'p' + n, n: b['p' + n], back: of(b['p' + n], PLACE[n]), stay: true }); else if (t === 7) out('p' + n, 0); }
    for (const n in PLACE) { if (b['c' + n]) { if (t === +n) win('c' + n); else if (t === 7) out('c' + n, 0); } if (b['d' + n]) { if (t === 7) win('d' + n); else if (t === +n) out('d' + n, 0); } }
    const first = (yes, no, mark) => { if (b[yes]) (t === 7 || t === 11 ? win(yes) : t < 4 || t === 12 ? out(yes, 0) : mark && move(yes, 'c')); if (b[no]) (t === 7 || t === 11 ? out(no, 0) : t < 4 ? win(no) : t === 12 ? out(no, b[no]) : mark && move(no, 'd')); }, move = (id, k) => { o.push({ id, n: b[id], back: 0, to: k + t }); b[k + t] = (b[k + t] || 0) + b[id]; delete b[id]; };
    if (had) first('come', 'dontcome', true); if (!had) { first('pass', 'dont', false); if (num) this.point = t; } else if (t === had) { if (b.odds) win('odds', ODDS[had]); if (b.pass) win('pass'); if (b.dont) out('dont', 0); this.point = 0; } else if (t === 7) { if (b.odds) out('odds', 0); if (b.pass) out('pass', 0); if (b.dont) win('dont'); this.point = 0; }
    return o;
  }
  // Finish an interrupted game: bets you could take down come back, the rest are rolled out.
  finish() { let back = 0, staked = this.total; for (const id of Object.keys(this.bets)) if (!this.held(id) && id !== 'odds') { back += this.bets[id]; delete this.bets[id]; } let k = 0; while (this.total && k++ < 5000) for (const r of this.roll(roll(2))) back += r.back; return { back, staked }; }
}
