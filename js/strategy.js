// How the computer players play the six blackjack games: the best move on average, worked out from the rules of the table.
// It treats every card as equally likely each time, as if the shoe never ran down.
import { GAMES21, DOUBLES, bonus21, pip, total } from './rules.js';

const P = R => { const t = R.ten === false ? 48 : 52; return [0, ...Array(9).fill(4 / t), (R.ten === false ? 12 : 16) / t]; };
const add = (n, a, c) => [n + c, a || c === 1], val = (n, a) => (a && n <= 11 ? n + 10 : n);
class Solver {
  constructor(v) { this.R = GAMES21[v]; this.p = P(this.R); this.dm = new Map(); this.vm = new Map(); }
  // The dealer's final totals from here: { 17..21, 22, over }
  run(n, a) { const k = n * 2 + (a ? 1 : 0), old = this.dm.get(k); if (old) return old; const v = val(n, a), soft = a && n <= 11, o = Array(24).fill(0); if (v > 17 || (v === 17 && !(this.R.h17 && soft))) o[Math.min(v, 23)] = 1; else for (let c = 1; c <= 10; c++) { const q = this.run(...add(n, a, c)); for (let i = 17; i < 24; i++) o[i] += this.p[c] * q[i]; } this.dm.set(k, o); return o; }
  // Seen: the up card, or both cards when they lie open. A peeked blackjack is already ruled out.
  dealer(up, second) {
    if (second) return this.run(up + second, up === 1 || second === 1); const k = 'u' + up, old = this.dm.get(k); if (old) return old; const no = up === 1 ? 10 : up === 10 ? 1 : 0, o = Array(24).fill(0), w = 1 - (no ? this.p[no] : 0);
    for (let c = 1; c <= 10; c++) if (c !== no) { const q = this.run(...add(up, up === 1, c)); for (let i = 17; i < 24; i++) o[i] += this.p[c] / w * q[i]; } this.dm.set(k, o); return o;
  }
  // Value of stopping, with w chips to win and r of your own to lose.
  stop(d, v, k, w, r, dbl) { const R = this.R; if (v > 21) return -r; if (R.always21 && v === 21) return w * (dbl ? 1 : k >= 7 ? 3 : k === 6 ? 2 : k === 5 ? 1.5 : 1); let win = d[23] + (R.push22 ? 0 : d[22]), lose = 0; for (let i = 17; i < 22; i++) if (v > i) win += d[i]; else if (v < i || R.ties) lose += d[i]; return win * w - lose * r; }
  // s: n, a (has an ace), k cards, w, r, dbl doubles made, split
  options(key, d, s) {
    const R = this.R, { n, a, k, w, r, dbl, split } = s, v = val(n, a), soft = a && n <= 11, o = { stand: this.stop(d, v, k, w, r, dbl) }, next = (x, end) => { let e = 0; for (let c = 1; c <= 10; c++) { const [m, b] = add(n, a, c), t = val(m, b); e += this.p[c] * (end ? this.stop(d, t, k + 1, x.w, x.r, x.dbl) : t > 21 ? -x.r : t === 21 ? (R.single && k === 1 ? x.w * R.bj : this.stop(d, t, k + 1, x.w, x.r, x.dbl)) : this.best(key, d, { ...x, n: m, a: b, k: k + 1 }).ev); } return e; };
    if (v >= 21) return o; const lone = R.single && k === 1 && n === 1, ace = x => { let e = 0; for (let c = 1; c <= 10; c++) { const [m, b] = add(n, a, c); e += this.p[c] * (val(m, b) === 21 ? x.w * R.bj : this.stop(d, val(m, b), 2, x.w, x.r, x.dbl)); } return e; };
    o.hit = lone ? ace(s) : next(s);
    if ((k === 2 || R.any) && (!dbl || (R.keep && dbl < DOUBLES)) && (!R.dbl || (!soft && v >= R.dbl[0] && v <= R.dbl[1]))) { const gift = R.free && k === 2 && !soft && v >= 9 && v <= 11, x = R.keep ? { ...s, w: w * 2, r: r * 2, dbl: dbl + 1 } : { ...s, w: w + 1, r: r + (gift ? 0 : 1), dbl: 1 }; o.double = lone ? ace(x) : next(x, !R.keep); }
    if (R.quit && k === 2 && !split) o.surrender = -r / 2; return o;
  }
  best(key, d, s) { const id = `${key}|${s.n}|${s.a ? 1 : 0}|${Math.min(s.k, 7)}|${s.w}|${s.r}|${s.dbl}|${s.split ? 1 : 0}`, old = this.vm.get(id); if (old) return old; const o = this.options(key, d, s); let act = 'stand'; for (const a in o) if (o[a] > o[act] + 1e-12) act = a; const res = { act, ev: o[act], o }; this.vm.set(id, res); return res; }
  // A pair played as two hands (each may not split again here, which is close enough to choose by).
  pair(key, d, c, w, r) { const side = (W, L) => { let e = 0; for (let x = 1; x <= 10; x++) { const [n, a] = add(c, c === 1, x); e += this.p[x] * (c === 1 ? this.stop(d, val(n, a), 2, W, L, 0) : this.best(key, d, { n, a, k: 2, w: W, r: L, dbl: 0, split: true }).ev); } return e; }; const gift = this.R.free && c !== 10; return side(w, r) + side(1, gift ? 0 : 1); }
}
const made = {}, solver = v => made[v] ||= new Solver(v), low = cards => cards.reduce((a, c) => a + pip(c), 0), seen = (S, dealer) => { const u = pip(dealer[0]), t = S.R.open ? pip(dealer[1]) : 0; return [`${u}-${t}`, S.dealer(u, t || undefined)]; };
// The best move for hand h of a seat. can: which moves are allowed right now.
export function advise(bj, spot, h, can = a => bj.can(spot, h, a)) {
  const S = solver(bj.v), [key, d] = seen(S, bj.dealer), x = spot.hands[h], c = x.cards, w = (x.bet + x.free) / x.unit, r = x.bet / x.unit, res = S.best(key, d, { n: low(c), a: c.some(q => pip(q) === 1), k: c.length, w: bj.R.keep ? 1 : w, r: bj.R.keep ? 1 : r, dbl: x.doubled || 0, split: !!x.split });
  let act = 'stand', ev = x.aces && c.length === 2 ? S.stop(d, total(c).n, 2, w, r, 0) : res.o.stand; for (const a in res.o) if (a !== 'stand' && can(a) && res.o[a] > ev + 1e-12) { act = a; ev = res.o[a]; } if (can('split')) { const e = S.pair(key, d, pip(c[0]), w, r); if (e > ev) { act = 'split'; ev = e; } } return act;
}
// What a fresh two-card hand is worth, for deciding on a switch.
const worth = (S, key, d, c, sw) => { const v = total(c).n; if (v === 21) return sw ? S.stop(d, 21, 2, 1, 1, 0) : 1; let e = S.best(key, d, { n: low(c), a: c.some(q => pip(q) === 1), k: 2, w: 1, r: 1, dbl: 0, split: false }).ev; if (pip(c[0]) === pip(c[1])) e = Math.max(e, S.pair(key, d, pip(c[0]), 1, 1)); return e; };
export function shouldSwap(bj, spot) { const S = solver(bj.v), [key, d] = seen(S, bj.dealer), [a, b] = spot.hands.map(x => x.cards), f = sw => (p, q) => worth(S, key, d, p, sw) + worth(S, key, d, q, sw); return f(true)([a[0], b[1]], [b[0], a[1]]) > f(false)(a, b) + 1e-9; }
export { bonus21 };
