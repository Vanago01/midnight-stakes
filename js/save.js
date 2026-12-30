// The player's chips, clothes, looks and play record, saved in this browser after every change.
import { Blackjack, PRIZES, drawPrize, rand } from './rules.js';
import { Holdem, reelPay, spinReels, windowOf } from './games.js';
import { Craps } from './more.js';
import { BY_ID, LOOK, STARTER, STOCK, sellPrice, statusOf, tidy } from './items.js';
import { count, freshCard, freshStat, wholeCard, wholeStat } from './stats.js';

const KEY = 'midnight-stakes.save';
export const START = 5000, LOAN = 500, LOWEST = 10, DAY = 864e5;
// Whole numbers up to ten million, then 12.5M, 3.42B, 1T (rounded down, so it never shows more than you have).
export const fmt = n => { const a = Math.abs(n); if (a < 1e7) return Math.round(n).toLocaleString('en-US'); for (const [k, s] of [[1e15, ' quadrillion'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M']]) if (a >= k) { const q = a / k, d = q >= 100 ? 1 : 2, r = Math.floor(q * 10 ** d + 1e-6) / 10 ** d; return (n < 0 ? '-' : '') + r.toLocaleString('en-US') + s; } };
export const TOP = 5e15; // more than this and whole chips could no longer be counted exactly
const fresh = () => ({ v: 1, chips: START, pending: null, hand: null, round: null, owed: 0, jack: Date.now() - rand(120000) * 1000, last: {}, spins: [], stats: { hands: 0, handsWon: 0, spins: 0, spinsWon: 0, baccarat: { n: 0, won: 0 }, poker: { n: 0, won: 0 }, slots: { n: 0, won: 0 }, other: { n: 0, won: 0 }, best: 0, loans: 0 },
  own: [...STARTER.owned], worn: { ...STARTER.worn }, look: { ...LOOK }, fits: [null, null, null, null, null], free: { drink: 1, spin: 1 }, wheel: { last: 0, n: 0, won: null }, quests: { on: {}, done: {}, day: '', daily: [], track: null, sum: 0 }, suite: { tier: 'low', company: false, open: false }, drink: null, smokes: { cig: 0, cigar: 0, pick: 'cig' }, lit: null, stat: freshStat(), medals: {}, card: freshCard() });
// Fill in what an older save does not have yet, and drop anything that no longer exists.
const whole = d => { const f = fresh(), o = { ...f, ...d }; for (const k of ['stats', 'look', 'free', 'smokes', 'last', 'wheel', 'quests', 'suite']) o[k] = { ...f[k], ...d?.[k] }; if (!Array.isArray(o.spins)) o.spins = []; if (!Number.isFinite(o.owed)) o.owed = 0; if (!Number.isFinite(o.jack)) o.jack = f.jack; for (const k of ['baccarat', 'poker', 'slots', 'other']) o.stats[k] = { n: +o.stats[k]?.n || 0, won: +o.stats[k]?.won || 0 }; o.own = [...new Set([...f.own, ...(Array.isArray(d?.own) ? d.own : [])])].filter(i => BY_ID[i]); o.worn = tidy(o.worn, i => o.own.includes(i)); o.fits = f.fits.map((_, i) => o.fits?.[i] || null); o.stat = wholeStat(d?.stat, o.stats); o.stat.status = Math.max(o.stat.status, statusOf(o.worn)); o.stat.peak = Math.max(o.stat.peak, o.chips); o.card = wholeCard(d?.card); o.medals = d?.medals && typeof d.medals === 'object' && !Array.isArray(d.medals) ? { ...d.medals } : {}; return o; };
const valid = d => d && typeof d === 'object' && Number.isFinite(d.chips) && d.chips >= 0;

export class Purse {
  // spare: a copy handed over by a page update, used only if the browser has nothing saved
  constructor(spare) {
    let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* unreadable or blocked: start again */ }
    if (!valid(d)) d = valid(spare) ? spare : null; this.isNew = !d; this.d = whole(d);
    this.works = this.save(); this.note = this.settle(); this.staged = 0;
    addEventListener('storage', e => { if (e.key !== KEY || !e.newValue || this.d.hand || this.d.pending || this.d.round || this.d.wheel.won) return; try { const n = JSON.parse(e.newValue); if (valid(n)) { this.d = whole(n); this.changed?.(); } } catch { /* ignore */ } });
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); return true; } catch { return false; } }
  // A round that was cut short by closing the page is finished here, so nothing is lost or dodged.
  settle() { const a = this.settleRound(), b = this.d.wheel.won ? 'Your last wheel spin was finished for you. ' + this.collect().text : ''; return [a, b].filter(Boolean).join(' '); }
  settleRound() {
    const { hand, pending, round } = this.d; if (!hand && !pending && !round) return ''; let text = '';
    if (round) { try { text = this.finish(round); } catch { /* damaged save */ } }
    if (hand) { let r = null; try { r = new Blackjack(hand).finish(); } catch { /* damaged save */ } this.d.chips += r ? r.back : 0; if (r) { const net = r.back - r.staked; count(this.d, 'round', { game: 'blackjack', variant: hand.v ?? hand.variant, bet: r.staked, net }); text = `Your last blackjack hand was finished for you: ${net > 0 ? 'you won ' + fmt(net) : net < 0 ? 'you lost ' + fmt(-net) : 'your bet came back'}.`; } }
    else if (pending) { this.d.chips += pending.back; if (Number.isFinite(pending.staked)) count(this.d, 'round', { game: 'roulette', bet: pending.staked, net: pending.back - pending.staked }); text = `Your last roulette spin landed on ${pending.n}: ${pending.back ? fmt(pending.back) + ' chips came back to you' : 'no win'}.`; }
    this.d.hand = this.d.pending = this.d.round = null; this.save(); return text;
  }
  // The rest of a baccarat round, a poker hand or a slot spin, played by the same rules as at the table.
  finish(r) {
    const s = this.d.stats, how = net => (net > 0 ? 'you won ' + fmt(net) : net < 0 ? 'you lost ' + fmt(-net) : 'your bet came back'), add = (k, net, n = 1, bet = 0, game = k) => { s[k].n += n; if (net > 0) { s[k].won++; s.best = Math.max(s.best, net); } count(this.d, 'round', { game, bet, net, free: !n }); };
    if (r.game === 'baccarat') { this.d.chips += r.back; add('baccarat', r.back - r.staked, 1, r.staked); return `Your last baccarat round was finished for you. ${r.text}: ${how(r.back - r.staked)}.`; }
    if (r.game === 'felt') { this.d.chips += r.back; add('other', r.back - r.staked, 1, r.staked, r.kind); return `Your last round of ${r.name} was finished for you. ${r.text}: ${how(r.back - r.staked)}.`; }
    if (r.game === 'craps') { const x = new Craps(r).finish(); this.d.chips += x.back; add('other', x.back - x.staked, 1, x.staked, 'craps'); return `Your craps bets were settled for you. Bets you could take down came back and the rest were rolled out: ${fmt(x.back)} of ${fmt(x.staked)} chips returned.`; }
    if (r.game === 'poker') { const h = new Holdem(r.h), me = h.players.find(p => p.human), paid = me.paid || 0; h.runOut(); const back = (me.won || 0) + paid - me.total; this.d.chips += back; add('poker', back - paid, 1, paid); return `Your last poker hand was finished for you, and you only checked or folded: ${how(back - paid)}.`; }
    if (r.game === 'slots') { let back = r.back, free = r.free, played = 0; while (free > 0 && played < 5000) { const x = reelPay(windowOf(spinReels()), r.bet, r.model); back += x.win; free += x.free - 1; played++; } this.d.chips += back; add('slots', back - (r.paid ? r.bet : 0), r.paid ? 1 : 0, r.paid ? r.bet : 0); return `Your last ${played ? (r.paid ? 'spin and free spins were' : 'free spins were') : 'spin was'} finished for you: ${back ? `${fmt(back)} chips came back to you` : 'no win'}.`; }
    return '';
  }
  get chips() { return this.d.chips; }
  get free() { return this.d.chips - this.staged; } // not yet on a table
  get broke() { return this.d.chips < LOWEST && !this.d.hand && !this.d.pending && !this.d.round; }
  take(n) { if (n > this.d.chips) return false; this.d.chips -= n; return true; }
  give(n) { this.d.chips = Math.min(TOP, this.d.chips + n); }
  // ---------- the prize wheel ----------
  // Time left until the next spin. If the computer's clock was turned back, the wait starts again from now.
  wheelWait(now = Date.now()) { const { free, wheel: w } = this.d; if (free.spin > 0 || !w.last) return 0; if (w.last > now) { w.last = now; this.save(); } return Math.max(0, w.last + DAY - now); }
  // Draw a prize and save it at once, so closing the page can neither lose it nor try again for a better one.
  spinWheel(now = Date.now()) {
    const { free, wheel: w } = this.d; if (w.won || this.wheelWait(now)) return null; const r = drawPrize(), p = PRIZES[r.i]; if (free.spin > 0) free.spin--; else w.last = now; w.n++;
    if (p.id === 'cloth') { const l = STOCK.filter(i => (i.tier === 'Common' || i.tier === 'Classy') && !this.has(i.id)); r.item = l.length ? l[rand(l.length)].id : null; } w.won = r; this.save(); return r;
  }
  collect() {
    const w = this.d.wheel, r = w.won; if (!r) return null; w.won = null; const p = PRIZES[r.i], chips = p.chips || (p.id === 'cloth' && !(BY_ID[r.item] && !this.has(r.item)) ? 5000 : 0); let text;
    if (chips) { this.give(chips); text = p.id === 'jackpot' ? `Jackpot! You win ${fmt(chips)} chips.` : p.id === 'cloth' ? `You already own every item in the draw, so you get ${fmt(chips)} chips instead.` : `You win ${fmt(chips)} chips.`; }
    else if (p.id === 'drink') { this.d.free.drink++; text = 'You win a free drink. Order any drink you like and it costs nothing.'; }
    else { this.d.own.push(r.item); text = `You win a ${BY_ID[r.item].tier} item: ${BY_ID[r.item].name}. It is in your wardrobe.`; }
    this.save(); return { ...r, chips, text };
  }
  spend(n) { if (n > this.free) return false; this.d.chips -= n; this.save(); return true; }
  has(id) { return this.d.own.includes(id); }
  buy(i) { if (this.has(i.id) || !this.spend(i.price)) return false; this.d.own.push(i.id); this.save(); this.sound?.('buy'); return true; }
  sell(i) { if (!i.price || !this.has(i.id)) return 0; const n = sellPrice(i); this.d.own = this.d.own.filter(x => x !== i.id); this.d.worn = tidy(this.d.worn, x => this.has(x)); this.d.fits = this.d.fits.map(f => f && tidy(f, x => this.has(x))); this.give(n); this.save(); this.sound?.('chips'); return n; }
  wear(w) { const was = JSON.stringify(Object.entries(this.d.worn).sort()); this.d.worn = tidy(w, x => this.has(x)); this.save(); if (JSON.stringify(Object.entries(this.d.worn).sort()) !== was) this.tell?.('outfit'); }
  loan() { if (!this.broke) return; this.give(LOAN); this.d.stats.loans++; this.save(); this.sound?.('chips'); }
  reset() { this.d = fresh(); this.staged = 0; this.save(); }
}