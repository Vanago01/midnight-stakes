// Your record, your achievements and what they unlock on the players card. No graphics here, so it can be tested on its own.
import { HIGH, RANKS, VIP } from './items.js';

const num = (v, d = 0) => (Number.isFinite(v) ? v : d), list = v => (Array.isArray(v) ? v : []);
const game = (g = {}) => ({ n: num(g.n), won: num(g.won), net: num(g.net), bet: num(g.bet), top: num(g.top) });
// One entry per game. A blackjack variant counts as a game of its own.
export const gameOf = e => (e.game === 'blackjack' && e.variant && e.variant !== 'classic' ? e.variant : e.game || 'other');

export const freshStat = () => ({ n: 0, won: 0, bet: 0, net: 0, top: 0, streak: 0, best: 0, natural: 0, jack: 0, straight: 0, double: 0, point: 0, time: 0, peak: 0, status: 0, floors: [], drinks: [], games: {} });
// An older save has no record of this kind yet, so it starts from the totals that were kept before.
export function wholeStat(o, old) {
  const f = freshStat(); if (o && typeof o === 'object') { for (const k in f) if (typeof f[k] === 'number') f[k] = num(o[k]); f.floors = list(o.floors); f.drinks = list(o.drinks); for (const k in o.games || {}) f.games[k] = game(o.games[k]); return f; }
  for (const [k, n, won] of [['blackjack', old.hands, old.handsWon], ['roulette', old.spins, old.spinsWon], ['baccarat', old.baccarat?.n, old.baccarat?.won], ['poker', old.poker?.n, old.poker?.won], ['slots', old.slots?.n, old.slots?.won], ['other', old.other?.n, old.other?.won]]) if (num(n) > 0) { f.games[k] = game({ n, won }); f.n += n; f.won += num(won); } f.top = num(old.best); return f;
}
// The one place where anything is counted. t: what happened, e: the details the games pass on.
export function count(d, t, e = {}) {
  const s = d.stat; if (t === 'drink' && e.id && !s.drinks.includes(e.id)) s.drinks.push(e.id); if (t !== 'round' && t !== 'forfeit') return;
  const free = !!e.free, net = num(e.net), bet = num(e.bet), g = s.games[gameOf(e)] ||= game(), win = net > 0; s.net += net; s.bet += bet; g.net += net; g.bet += bet; if (win) { s.top = Math.max(s.top, net); g.top = Math.max(g.top, net); }
  if (free) return; s.n++; g.n++; if (win) { s.won++; g.won++; s.best = Math.max(s.best, ++s.streak); } else if (net < 0) s.streak = 0; // a push leaves the streak alone
  if (e.natural) s.natural++; if (e.straight) s.straight++; if (e.jack) s.jack++; if (e.doubled) s.double++; if (e.point) s.point++;
}

export const MATERIALS = [
  { id: 'obsidian', name: 'Obsidian', need: 0, ink: 'light' }, { id: 'ivory', name: 'Ivory', need: 8, ink: 'dark' }, { id: 'marble', name: 'Marble', need: HIGH, ink: 'dark' }, { id: 'emerald', name: 'Emerald', need: VIP, ink: 'light' },
  { id: 'ruby', name: 'Ruby', need: 500, ink: 'light' }, { id: 'sapphire', name: 'Sapphire', need: 2000, ink: 'light' }, { id: 'gold', name: 'Brushed gold', need: 10000, ink: 'dark' }, { id: 'ice', name: 'Diamond', need: 100000, ink: 'dark' },
];
export const ACCENTS = [['#e2b965', 'Gold'], ['#d9dee6', 'Platinum'], ['#d99275', 'Copper'], ['#e58aa0', 'Rose'], ['#d8455a', 'Crimson'], ['#4fc391', 'Jade'], ['#6fb0ef', 'Sky'], ['#ab8bea', 'Violet']];

const chips = n => (n >= 1e9 ? n / 1e9 + ' billion' : n >= 1e6 ? n / 1e6 + ' million' : n.toLocaleString('en-US')) + ' chips', wins = (s, ...k) => k.reduce((a, g) => a + (s.games[g]?.won || 0), 0), plays = (s, ...k) => k.reduce((a, g) => a + (s.games[g]?.n || 0), 0);
export const TABLES = ['blackjack', 'free', 'switch', 'spanish', 'exposure', 'madness', 'roulette', 'baccarat', 'poker', 'craps', 'sicbo', 'bigsix', 'threecard', 'war', 'dragon', 'slots'];
// title: what you may call yourself on the card once you have it
export const ACHIEVEMENTS = [
  { id: 'first', name: 'First win', text: 'Win a round at any game.', kind: 'bronze', sign: 'star', goal: 1, of: s => s.won },
  { id: 'r100', name: 'Settling in', text: 'Play 100 rounds.', kind: 'bronze', sign: 'club', goal: 100, of: s => s.n },
  { id: 'r1000', name: 'Part of the furniture', text: 'Play 1,000 rounds.', kind: 'gold', sign: 'club', goal: 1000, of: s => s.n, title: 'House Fixture' },
  { id: 'nat1', name: 'Natural', text: 'Be dealt a blackjack.', kind: 'bronze', sign: 'spade', goal: 1, of: s => s.natural },
  { id: 'nat21', name: 'Twenty-one of them', text: 'Be dealt 21 blackjacks.', kind: 'gold', sign: 'spade', goal: 21, of: s => s.natural, title: 'Card Shark' },
  { id: 'st5', name: 'On a roll', text: 'Win 5 rounds in a row.', kind: 'silver', sign: 'seven', goal: 5, of: s => s.best, title: 'Lucky Seven' },
  { id: 'st10', name: 'Untouchable', text: 'Win 10 rounds in a row.', kind: 'gold', sign: 'seven', goal: 10, of: s => s.best, title: 'The Untouchable' },
  { id: 'str1', name: 'On the number', text: 'Win a straight-up bet at roulette.', kind: 'silver', sign: 'shoe', goal: 1, of: s => s.straight, title: 'Number Caller' },
  { id: 'pk10', name: 'Poker face', text: 'Win 10 pots at Texas Hold\'em.', kind: 'silver', sign: 'diamond', goal: 10, of: s => wins(s, 'poker'), title: 'Poker Face' },
  { id: 'bac25', name: 'Closest to nine', text: 'Win 25 rounds of baccarat.', kind: 'silver', sign: 'heart', goal: 25, of: s => wins(s, 'baccarat'), title: 'Baccarat Baron' },
  { id: 'dbl10', name: 'Double down', text: 'Win 10 blackjack hands you doubled.', kind: 'silver', sign: 'diamond', goal: 10, of: s => s.double },
  { id: 'pt5', name: 'Hot dice', text: 'Make your point 5 times at craps.', kind: 'silver', sign: 'dice', goal: 5, of: s => s.point, title: 'Dice Whisperer' },
  { id: 'sl250', name: 'Bright lights', text: 'Play 250 paid slot spins.', kind: 'silver', sign: 'seven', goal: 250, of: s => plays(s, 'slots') },
  { id: 'jack', name: 'Grand jackpot', text: 'Win the grand jackpot on a slot machine.', kind: 'gold', sign: 'crown', goal: 1, of: s => s.jack, title: 'Jackpot Winner' },
  { id: 'big10k', name: 'Five figures', text: 'Win 10,000 chips or more in one round.', kind: 'silver', sign: 'heart', goal: 1e4, chips: true, of: s => s.top },
  { id: 'big1m', name: 'Seven figures', text: 'Win a million chips or more in one round.', kind: 'gold', sign: 'heart', goal: 1e6, chips: true, of: s => s.top, title: 'High Flyer' },
  { id: 'h100k', name: 'Good credit', text: 'Hold 100,000 chips.', kind: 'silver', sign: 'diamond', goal: 1e5, chips: true, of: s => s.peak },
  { id: 'h1b', name: 'Billionaire', text: 'Hold a billion chips.', kind: 'gold', sign: 'crown', goal: 1e9, chips: true, of: s => s.peak, title: 'Billionaire' },
  { id: 'games', name: 'Around the house', text: 'Play all sixteen games, with every kind of blackjack.', kind: 'gold', sign: 'dice', goal: TABLES.length, of: s => TABLES.filter(k => s.games[k]?.n).length, title: 'All-Rounder' },
  { id: 'floors', name: 'Top floor', text: 'Visit all five floors.', kind: 'bronze', sign: 'moon', goal: 5, of: s => s.floors.length },
  { id: 'drinks', name: 'Good taste', text: 'Order 6 different drinks.', kind: 'bronze', sign: 'heart', goal: 6, of: s => s.drinks.length, title: 'Connoisseur' },
  { id: 'q10', name: 'Well connected', text: 'Finish 10 quests that are not daily.', kind: 'silver', sign: 'star', goal: 10, of: (s, d) => d.quests.sum || 0 },
  { id: 'vip', name: 'Behind the rope', text: `Reach ${VIP} Status.`, kind: 'gold', sign: 'crown', goal: VIP, of: s => s.status, title: 'Velvet Rope' },
  { id: 'owl', name: 'Night owl', text: 'Spend 5 hours in the casino.', kind: 'silver', sign: 'moon', goal: 5 * 3600, time: true, of: s => s.time, title: 'Night Owl' },
];
export const goalText = a => (a.chips ? chips(a.goal) : '');
export const progress = (a, d) => Math.min(a.goal, Math.floor(num(a.of(d.stat, d))));
// Marks what you have reached since the last time and returns it. Something once earned is never taken back.
export function earned(d, now = Date.now()) { const o = []; for (const a of ACHIEVEMENTS) if (!d.medals[a.id] && progress(a, d) >= a.goal) { d.medals[a.id] = now; o.push(a); } return o; }

// ---------- the players card ----------
// A name is letters, digits and spaces, in any alphabet. It is only ever put on the screen as text.
export const cleanName = t => [...String(t ?? '').normalize('NFC').replace(/[^\p{L}0-9 ]/gu, '').replace(/\s+/g, ' ').trimStart()].slice(0, 16).join('');
export const cleanMotto = t => [...String(t ?? '').normalize('NFC').replace(/[^\p{L}0-9 .,!?'’:;&()-]/gu, '').replace(/\s+/g, ' ').trimStart()].slice(0, 32).join('');
const digits = () => Array.from({ length: 3 }, () => String(Math.floor(Math.random() * 10000)).padStart(4, '0')).join(' ');
export const freshCard = () => ({ name: '', title: '', mat: 'obsidian', sign: 'spade', accent: ACCENTS[0][0], motto: '', no: digits(), since: Date.now() });
export const ranksOf = status => RANKS.filter(r => status >= r[0]).map(r => r[1]);
export const titles = d => [...ranksOf(d.stat.status), ...ACHIEVEMENTS.filter(a => a.title && d.medals[a.id]).map(a => a.title)];
export const canUse = (m, d) => d.stat.status >= m.need;
export function wholeCard(o) {
  const f = freshCard(); if (!o || typeof o !== 'object') return f; f.name = cleanName(o.name).trim(); f.motto = cleanMotto(o.motto).trim(); if (MATERIALS.some(m => m.id === o.mat)) f.mat = o.mat; if (typeof o.sign === 'string' && /^[a-z]{2,10}$/.test(o.sign)) f.sign = o.sign; if (ACCENTS.some(a => a[0] === o.accent)) f.accent = o.accent; if (typeof o.title === 'string') f.title = o.title.slice(0, 24); if (/^\d{4} \d{4} \d{4}$/.test(o.no)) f.no = o.no; if (Number.isFinite(o.since) && o.since > 0) f.since = o.since; return f;
}
