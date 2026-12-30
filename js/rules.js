// The rules of blackjack and roulette. No graphics here, so the maths can be tested on its own.

// ---------- fair random numbers ----------
const pool = new Uint32Array(256); let at = 256;
// While a round is played together, everyone at the table reads the same numbers: a stream worked out from the seed that was drawn for that round.
let shared = null; export function under(next, fn) { const old = shared; shared = next; try { return fn(); } finally { shared = old; } }
const u32 = () => { if (shared) return shared(); if (at >= 256) { crypto.getRandomValues(pool); at = 0; } return pool[at++]; };
// A whole number from 0 to n - 1, every value equally likely.
export function rand(n) { const top = Math.floor(4294967296 / n) * n; let v; do v = u32(); while (v >= top); return v % n; }
// Any number from 0 up to 1.
export const uni = () => u32() / 4294967296;
export function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- the prize wheel: every slice is exactly as wide as its chance ----------
export const PRIZES = [
  { id: 'c500', label: '500', name: '500 chips', pct: 30, chips: 500, col: '#8c1230' }, { id: 'c1000', label: '1,000', name: '1,000 chips', pct: 25, chips: 1000, col: '#1a3a6b' }, { id: 'c2000', label: '2,000', name: '2,000 chips', pct: 18, chips: 2000, col: '#0f6b47' },
  { id: 'drink', label: 'Free drink', name: 'Free premium drink', pct: 12, col: '#7a4a12' }, { id: 'c5000', label: '5,000', name: '5,000 chips', pct: 8, chips: 5000, col: '#5b1f86' }, { id: 'cloth', label: 'Clothing', name: 'Random clothing item', pct: 5, col: '#0f7486' }, { id: 'jackpot', label: '25,000', name: '25,000 chip jackpot', pct: 2, chips: 25000, col: '#d9a520' },
];
// One of 36,000 equal points on the rim, and the prize whose slice it lies in. at: how far round, 0 to 1.
export function drawPrize(r = rand(36000)) { let edge = 0; for (let i = 0; i < PRIZES.length; i++) { edge += PRIZES[i].pct * 360; if (r < edge) return { i, at: (r + .5) / 36000 }; } }

// ---------- cards: 0-51, suit = floor(c / 13), rank = c % 13 (0 ace ... 12 king) ----------
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const pip = c => Math.min(10, (c % 13) + 1); // ace counts 1 here
export function total(cards) {
  let t = 0, aces = 0; for (const c of cards) { const v = pip(c); t += v; if (v === 1) aces++; }
  const soft = aces > 0 && t <= 11; return { n: soft ? t + 10 : t, soft };
}
const natural = cards => cards.length === 2 && total(cards).n === 21;

// ---------- the six blackjack games ----------
// decks: in the shoe. bj: what a blackjack pays per chip. h17: dealer also draws on a soft 17. push22: a dealer 22 gives bets back.
// ten: false = no 10s in the deck. dbl: totals you may double on. any: double on any number of cards. keep: keep playing after a double.
export const GAMES21 = {
  classic: { decks: 6, bj: 1.5 }, free: { decks: 6, bj: 1.5, h17: true, push22: true, free: true }, switch: { decks: 6, bj: 1, h17: true, push22: true, twin: true },
  spanish: { decks: 6, bj: 1.5, ten: false, any: true, always21: true, quit: true, bonus: true }, exposure: { decks: 8, bj: 1, open: true, ties: 'dealer', dbl: [9, 11] }, madness: { decks: 6, bj: 1.5, h17: true, push22: true, single: true, any: true, keep: true, whole: true },
};
export const SPLITS = 4, DOUBLES = 3; // most splits a seat may make, and most doubles on one hand of Double Down Madness
// Spanish 21 pays extra for some 21s that were not doubled.
export function bonus21(cards) {
  if (total(cards).n !== 21) return 0; const n = cards.length; if (n >= 7) return 3; if (n === 6) return 2; if (n === 5) return 1.5; if (n !== 3) return 0;
  const r = cards.map(c => c % 13 + 1).sort((a, b) => a - b).join(), s = new Set(cards.map(c => Math.floor(c / 13))); if (r !== '6,7,8' && r !== '7,7,7') return 0; return s.size > 1 ? 1.5 : s.has(0) ? 3 : 2;
}
// Each round is dealt from a shuffled shoe. A cut card sits 60 to 90 cards from the end; when it comes out, the next round starts with a shuffle.
export class Blackjack {
  constructor(saved, v = 'classic') { this.v = GAMES21[saved?.v] ? saved.v : saved ? 'classic' : v; this.R = GAMES21[this.v]; this.shoe = saved?.shoe || []; this.spots = saved?.spots || []; this.dealer = saved?.dealer || []; this.phase = saved?.phase || 'idle'; this.cut = 0; for (const s of this.spots) for (const x of s.hands) { x.unit ??= x.bet; x.free ??= 0; } }
  toJSON() { return { v: this.v, shoe: this.shoe.slice(-60), spots: this.spots, dealer: this.dealer, phase: this.phase }; }
  // Shuffles if the cut card has come out, and burns the top card. Returns true if it did.
  freshen() { if (this.shoe.length > this.cut) return false; this.fill(); return true; }
  fill() { this.shoe = shuffle(Array.from({ length: this.R.decks * 52 }, (_, i) => i % 52).filter(c => this.R.ten !== false || c % 13 !== 9)); this.cut = 60 + rand(31); this.shoe.pop(); }
  draw() { if (!this.shoe.length) this.fill(); return this.shoe.pop(); }
  // bets: [{ seat, bet, human }] in dealing order. In Blackjack Switch the bet is laid on each of two hands. The cards come out one at a time through deal().
  start(bets) { this.spots = bets.map(b => ({ seat: b.seat, human: !!b.human, insurance: 0, splits: 0, hands: Array.from({ length: this.R.twin ? 2 : 1 }, () => ({ cards: [], bet: b.bet, unit: b.bet, free: 0, done: false })) })); this.dealer = []; this.phase = 'dealing'; }
  deal(spot, h = 0) { const c = this.draw(); (spot ? spot.hands[h].cards : this.dealer).push(c); return c; }
  up() { return this.dealer[0]; }
  // Everything a seat has bet on its opening hands; insurance costs half of it.
  opening(spot) { return spot.hands.reduce((a, x) => a + x.bet, 0); }
  get offersInsurance() { return !this.R.open && pip(this.up()) === 1; }
  insure(spot) { spot.insurance = this.opening(spot) / 2; return spot.insurance; }
  isNatural(x) { return natural(x.cards) && !x.split && !x.switched; }
  // Dealer looks at the hole card under an ace or a ten. True: the round is over.
  peek() { const v = pip(this.up()); this.phase = 'turns'; if (!this.R.twin) this.begin(); return (this.R.open || v === 1 || v === 10) && natural(this.dealer); }
  begin(spot) { for (const s of spot ? [spot] : this.spots) for (const x of s.hands) if (this.isNatural(x)) x.done = true; }
  // Blackjack Switch: trade the second cards of your two hands. A 21 made this way is not a blackjack.
  swap(spot) { const [a, b] = spot.hands; [a.cards[1], b.cards[1]] = [b.cards[1], a.cards[1]]; a.switched = b.switched = true; for (const x of spot.hands) if (total(x.cards).n === 21) x.done = true; }
  // Does the house pay for this one? Free Bet: doubling a hard 9, 10 or 11, and splitting any pair but tens.
  gift(x, action) { if (!this.R.free || x.cards.length !== 2) return false; const t = total(x.cards); return action === 'double' ? !t.soft && t.n >= 9 && t.n <= 11 : pip(x.cards[0]) !== 10; }
  can(spot, h, action, chips = Infinity) {
    const x = spot.hands[h], R = this.R; if (!x || x.done || (x.cards.length < 2 && !R.single)) return false; const two = x.cards.length === 2, t = total(x.cards), cost = this.cost(spot, h, action);
    if (action === 'split') return !R.single && two && pip(x.cards[0]) === pip(x.cards[1]) && spot.splits < SPLITS && chips >= cost; if (action === 'surrender') return !!R.quit && two && !x.split && !x.doubled; if (action === 'stand') return true; if (x.aces) return false;
    if (action === 'double') return (two || !!R.any) && (!x.doubled || (!!R.keep && x.doubled < DOUBLES)) && (!R.dbl || (!t.soft && t.n >= R.dbl[0] && t.n <= R.dbl[1])) && chips >= cost; return action === 'hit';
  }
  // Extra chips the action puts at risk.
  cost(spot, h, action) { const x = spot.hands[h]; return (action === 'double' || action === 'split') && !this.gift(x, action) ? (this.R.keep ? x.bet : x.unit) : 0; }
  settleHand(x) { const t = total(x.cards).n, two = x.cards.length === 2, more = two && x.aces && pip(x.cards[1]) === 1; if (t > 21) x.bust = true; if (t >= 21 || (x.doubled && !this.R.keep) || (x.aces && !more) || (this.R.single && two && pip(x.cards[0]) === 1)) x.done = true; }
  hit(spot, h) { const x = spot.hands[h], c = this.draw(); x.cards.push(c); this.settleHand(x); if (x.aces && !x.done && !this.can(spot, h, 'split')) x.done = true; return c; }
  stand(spot, h) { spot.hands[h].done = true; }
  surrender(spot, h) { const x = spot.hands[h]; x.quit = x.done = true; }
  double(spot, h) { const x = spot.hands[h], c = this.cost(spot, h, 'double'); if (c) x.bet += c; else x.free += x.unit; x.doubled = (x.doubled || 0) + 1; return this.hit(spot, h); }
  // Splits one hand in two; each still needs its second card (use hit).
  split(spot, h) { const x = spot.hands[h], paid = this.cost(spot, h, 'split'), c = x.cards.pop(), aces = pip(c) === 1; spot.splits++; x.split = true; x.aces = aces; spot.hands.splice(h + 1, 0, { cards: [c], bet: paid ? x.unit : 0, unit: x.unit, free: paid ? 0 : x.unit, done: false, split: true, aces }); }
  // The dealer only draws if someone is still in.
  get dealerPlays() { return this.spots.some(s => s.hands.some(x => !x.bust && !x.quit && !this.isNatural(x))); }
  get dealerDraws() { const t = total(this.dealer); return t.n < 17 || (!!this.R.h17 && t.soft && t.n === 17); }
  // Chips handed back per hand, the bet included. 0 = lost. Free chips never come back themselves, but they win like your own.
  results() {
    this.phase = 'done'; const R = this.R, d = total(this.dealer).n, dn = natural(this.dealer);
    return this.spots.map(s => {
      const hands = s.hands.map(x => {
        const t = total(x.cards).n, bj = this.isNatural(x), all = x.bet + x.free; let r = 'lose', pays = 1;
        if (x.quit) r = 'quit'; else if (x.bust) r = 'bust'; else if (bj && (!dn || R.always21 || R.ties)) { r = 'blackjack'; pays = dn && R.ties ? 1 : R.bj; } else if (dn) r = bj && !R.single ? 'push' : 'lose'; else if (R.always21 && t === 21) { r = 'win'; pays = (R.bonus && !x.doubled && bonus21(x.cards)) || 1; } else if (d === 22 && R.push22) r = 'push'; else if (d > 21 || t > d) r = 'win'; else if (t === d) r = R.ties ? 'lose' : 'push';
        x.result = r; x.pays = pays; return { result: r, pays, bet: x.bet, back: r === 'blackjack' || r === 'win' ? x.bet + all * pays : r === 'push' ? x.bet : r === 'quit' ? x.bet / 2 : 0 };
      });
      const ins = s.insurance ? (dn ? s.insurance * 3 : 0) : 0;
      return { seat: s.seat, human: s.human, hands, insurance: ins, back: hands.reduce((a, h) => a + h.back, 0) + ins, staked: s.hands.reduce((a, x) => a + x.bet, 0) + s.insurance };
    });
  }
  // Finish an interrupted round for the player: stand on everything, then let the dealer play.
  finish() {
    const me = this.spots.find(s => s.human), least = this.R.single ? 1 : 2; if (!me) return null; this.spots = [me];
    while (this.dealer.length < 2 || me.hands.some(x => x.cards.length < least)) { for (const x of me.hands) if (x.cards.length < least) x.cards.push(this.draw()); if (this.dealer.length < 2) this.dealer.push(this.draw()); }
    if (this.dealerPlays && !natural(this.dealer)) while (this.dealerDraws) this.dealer.push(this.draw());
    return this.results()[0];
  }
}

// ---------- roulette: American wheel with 0 and 00 ----------
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const WHEEL = ['0', '28', '9', '26', '30', '11', '7', '20', '32', '17', '5', '22', '34', '15', '3', '24', '36', '13', '1', '00', '27', '10', '25', '29', '12', '8', '19', '31', '18', '6', '21', '33', '16', '4', '23', '35', '14', '2'];
export const colourOf = n => (n === '0' || n === '00' ? 'green' : RED.has(+n) ? 'red' : 'black');
// The betting grid in metres on the felt; the painted layout uses the same numbers.
export const GRID = { x0: -0.50, cw: 0.158, y0: -0.52, ch: 0.235, zero: 0.17, col: 0.16, row: 0.17 };

const BETS = new Map();
{
  const { x0, cw, y0, ch, zero, col, row } = GRID, nums = (a, b, f = () => true) => { const o = []; for (let i = a; i <= b; i++) if (f(i)) o.push(String(i)); return o; };
  const X = c => x0 + c * cw, Z = r => y0 + r * ch, num = (c, r) => String(c * 3 + 3 - r);
  const add = (name, pay, list, x, z, cells) => { const key = name + ':' + list.join('/'); if (!BETS.has(key)) BETS.set(key, { key, name, pay, nums: list, set: new Set(list), x, z, cells }); return key; };
  for (let c = 0; c < 12; c++) {
    for (let r = 0; r < 3; r++) {
      add('Straight up', 35, [num(c, r)], X(c + 0.5), Z(r + 0.5));
      if (c < 11) add('Split', 17, [num(c, r), num(c + 1, r)], X(c + 1), Z(r + 0.5));
      if (r < 2) add('Split', 17, [num(c, r + 1), num(c, r)], X(c + 0.5), Z(r + 1));
      if (c < 11 && r < 2) add('Corner', 8, [num(c, r + 1), num(c, r), num(c + 1, r + 1), num(c + 1, r)], X(c + 1), Z(r + 1));
    }
    add('Street', 11, [2, 1, 0].map(r => num(c, r)), X(c + 0.5), Z(3));
    if (c < 11) add('Six line', 5, [...[2, 1, 0].map(r => num(c, r)), ...[2, 1, 0].map(r => num(c + 1, r))], X(c + 1), Z(3));
  }
  const zx = x0 - zero / 2; add('Straight up', 35, ['00'], zx, Z(0.75)); add('Straight up', 35, ['0'], zx, Z(2.25));
  add('Split', 17, ['0', '00'], zx, Z(1.5)); add('Split', 17, ['0', '1'], x0, Z(2.5)); add('Split', 17, ['00', '3'], x0, Z(0.5)); add('Split', 17, ['00', '2'], x0, Z(1.25)); add('Split', 17, ['0', '2'], x0, Z(1.75));
  add('Trio', 11, ['0', '1', '2'], x0, Z(2)); add('Trio', 11, ['00', '2', '3'], x0, Z(1)); add('Top line', 6, ['0', '00', '1', '2', '3'], x0, Z(3));
  for (let r = 0; r < 3; r++) add('Column', 2, nums(1, 36, n => 2 - (n - 1) % 3 === r), X(12) + col / 2, Z(r + 0.5));
  ['1st 12', '2nd 12', '3rd 12'].forEach((t, i) => add(t, 2, nums(i * 12 + 1, i * 12 + 12), X(i * 4 + 2), Z(3) + row / 2));
  [['1 to 18', n => n < 19], ['Even', n => n % 2 === 0], ['Red', n => RED.has(n)], ['Black', n => !RED.has(n)], ['Odd', n => n % 2 === 1], ['19 to 36', n => n > 18]].forEach(([t, f], i) => add(t, 1, nums(1, 36, f), X(i * 2 + 1), Z(3) + row * 1.5));
}
export const bets = () => [...BETS.values()];
export const bet = key => BETS.get(key);
// Name as shown to the player, such as "Split 17/20".
export const betLabel = b => (['Straight up', 'Split', 'Corner', 'Trio'].includes(b.name) ? `${b.name} ${b.nums.join('/')}` : b.name === 'Street' ? `Street ${b.nums[0]} to ${b.nums[2]}` : b.name === 'Six line' ? `Six line ${b.nums[0]} to ${b.nums[5]}` : b.name === 'Column' ? `Column of ${b.nums[0]}` : b.name);
// Which bet lies under a point on the felt? null outside the layout.
export function betAt(x, z) {
  const { x0, cw, y0, ch, zero, col, row } = GRID, fx = (x - x0) / cw, fz = (z - y0) / ch, zEnd = y0 + 3 * ch; let near = null, best = 1e9;
  if (x < x0 - zero || x > x0 + 12 * cw + col || z < y0 - 0.01 || z > zEnd + 2 * row) return null;
  if (z > zEnd + 0.03) { if (x < x0 || x > x0 + 12 * cw) return null; const k = z < zEnd + row ? [3, 4] : [3, 2], i = Math.floor(fx / k[1]); return z < zEnd + row ? [...BETS.values()].find(b => b.name === ['1st 12', '2nd 12', '3rd 12'][i]) : [...BETS.values()].find(b => b.name === ['1 to 18', 'Even', 'Red', 'Black', 'Odd', '19 to 36'][i]); }
  if (fx > 12) return fz < 3 ? [...BETS.values()].find(b => b.name === 'Column' && b.nums[0] === String(3 - clampInt(fz, 0, 2))) : null;
  // lines and corners catch the pointer first, then the whole number under it
  for (const b of BETS.values()) if (b.nums.length > 1 && b.nums.length < 7) { const dx = Math.abs(b.x - x), dz = Math.abs(b.z - z), along = b.name === 'Split' ? (b.z === y0 + 1.5 * ch && b.x < x0 ? [0.07, 0.03] : b.x < x0 + 0.01 ? [0.03, 0.05] : Math.abs(((b.x - x0) / cw) % 1 - 0.5) < 0.1 ? [0.05, 0.034] : [0.03, 0.08]) : b.name === 'Street' ? [0.05, 0.036] : [0.03, 0.036]; if (dx <= along[0] && dz <= along[1]) { const s = Math.hypot(dx / along[0], dz / along[1]) - (b.name === 'Split' || b.name === 'Street' ? 0 : 0.45); if (s < best) { best = s; near = b; } } }
  if (near) return near;
  if (fx < 0) return BETS.get('Straight up:' + (fz < 1.5 ? '00' : '0'));
  return BETS.get('Straight up:' + (clampInt(fx, 0, 11) * 3 + 3 - clampInt(fz, 0, 2)));
}
const clampInt = (v, a, b) => Math.max(a, Math.min(b, Math.floor(v)));
export const spin = () => WHEEL[rand(38)];
// placed: { key: chips }. Returns what comes back for each winning bet, the stake included.
export function pay(placed, n) {
  let back = 0, staked = 0; const won = [];
  for (const [key, amount] of Object.entries(placed)) { const b = BETS.get(key); staked += amount; if (b.set.has(n)) { const r = amount * (b.pay + 1); back += r; won.push({ key, amount, back: r }); } }
  return { back, staked, won };
}
