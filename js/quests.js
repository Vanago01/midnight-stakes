// Quests: what there is to do, how far you are, and what you get for it. No graphics here, so it can be tested on its own.
import { BY_ID } from './items.js';

const n = x => Math.round(x).toLocaleString('en-US');

// The three people who give you quests. at: where you stand to talk to them; r: how close you have to be to them.
export const CAST = {
  vivian: { name: 'Vivian Cole', role: 'Your host', short: 'Vivian', place: 'the host desk in the lobby', at: [9.6, 31.4], r: 2.7 },
  marco: { name: 'Marco Bell', role: 'Head bartender', short: 'Marco', place: 'the Midnight Bar', at: [1, 8.1], r: 4.4 },
  dorian: { name: 'Dorian Vale', role: 'VIP regular', short: 'Dorian', place: 'the VIP room door', at: [-6.4, -22.6], r: 2.5 },
};
const LOW = [-11.8, 13], LOWR = [11.4, 13], MED = [-12.3, -10.2], HIGH = [-27.5, 41], BAR = [0, 7.9], WHEEL = [30, -36.8], SHOP = [40, 10], WARD = [40, -5], VIP = [0, -24], POKER = [-52, 33], POKERH = [-27.5, 41], BACC = [-24, 13], SLOTS = [-47.5, 5];

const round = f => (t, e) => (t === 'round' && f(e) ? 1 : 0), won = f => round(e => e.net > 0 && (!f || f(e))), table = f => won(e => e.game !== 'slots' && (!f || f(e))), on = type => t => (t === type ? 1 : 0);
// add: how much an event adds. key: things that must be different from each other. parts: so many of each kind. level: a height to reach.
export const QUESTS = [
  // ---------- first steps ----------
  { id: 's-sit', by: 'start', name: 'Take a seat', text: 'Sit down at any table.', goal: 1, add: (t, e) => (t === 'sit' && e.table ? 1 : 0), chips: 200, where: LOW },
  { id: 's-hand', by: 'start', name: 'First hand', text: 'Play a hand of blackjack.', goal: 1, add: round(e => e.game === 'blackjack'), chips: 300, where: LOW },
  { id: 's-drink', by: 'start', name: 'Something to drink', text: 'Order a drink at the bar, from a waiter or at your seat.', goal: 1, add: on('drink'), chips: 200, where: BAR },
  { id: 's-outfit', by: 'start', name: 'Dress the part', text: 'Change your outfit in the wardrobe.', goal: 1, add: on('outfit'), chips: 300, item: 'q-seven', where: WARD },
  { id: 's-wheel', by: 'start', name: 'Try your luck', text: 'Spin the prize wheel. Your first spin is free.', goal: 1, add: on('wheel'), chips: 200, where: WHEEL },
  { id: 's-meet', by: 'start', name: 'Meet your host', text: 'Talk to Vivian at the host desk in the lobby.', goal: 1, add: (t, e) => (t === 'talk' && e.who === 'vivian' ? 1 : 0), chips: 200, where: CAST.vivian.at },

  // ---------- Vivian: from the low tables to the VIP room ----------
  { id: 'v1', by: 'vivian', name: 'Find your feet', text: 'Win 3 rounds at any table.', goal: 3, add: table(), chips: 1000, where: LOW, say: 'Welcome in. Start at the low tables near the lobby, where a bet is only 10 chips. Win three rounds and I will know your name.', end: 'Three wins already. I will remember you.' },
  { id: 'v2', by: 'vivian', after: 'v1', name: 'Both sides of the floor', text: 'Play 3 hands of blackjack and 3 spins of roulette.', goal: 6, parts: { blackjack: 3, roulette: 3 }, part: (t, e) => (t === 'round' ? e.game : null), chips: 1500, item: 'q-rose', where: LOWR, say: 'Most people pick one game and never look up. Try both. Blackjack is on one side of the lobby, roulette on the other.', end: 'Now you know the floor. These were left at my desk a year ago. They suit you better.' },
  { id: 'v3', by: 'vivian', after: 'v2', name: 'Raise the stakes', text: 'Win 3 rounds at a medium table or higher.', goal: 3, add: table(e => e.tier !== 'low'), chips: 3000, item: 'q-watch', where: MED, say: 'Past the bar the smallest bet is 50. Three wins there and I have something for your wrist.', end: 'I had this engraved while you were playing. I was that sure of you.' },
  { id: 'v4', by: 'vivian', after: 'v3', name: 'Dressed for the high tables', text: 'Reach 25 Status.', goal: 25, level: (t, e) => (t === 'status' ? e.n : 0), chips: 5000, where: SHOP, say: 'The high tables have a dress code: 25 Status. The Boutique can help, and so can anything you have earned from us.', end: 'That will do nicely. The high tables are open to you.' },
  { id: 'v5', by: 'vivian', after: 'v4', name: 'High stakes', text: 'Win 5 rounds at a high table.', goal: 5, add: table(e => e.tier === 'high' || e.tier === 'vip'), chips: 10000, item: 'q-emerald', where: HIGH, say: 'From 250 a bet, people start watching you. Win five rounds and give them a reason to.', end: 'The tailor upstairs only makes one of these a year. This one is yours.' },
  { id: 'v6', by: 'vivian', after: 'v5', name: 'Behind the rope', text: 'Walk into the VIP room. The rope opens at 100 Status.', goal: 1, add: on('vip'), chips: 20000, item: 'q-tophat', where: VIP, say: 'There is one door left. When you have 100 Status, security will open the rope for you. Go up the steps and look around.', end: 'You came in through the lobby like everyone else. Look where you are now.' },
  { id: 'v7', by: 'vivian', after: 'v6', name: 'Every game in the house', text: 'Play all five games: blackjack, roulette, baccarat, poker and the slots.', goal: 5, parts: { blackjack: 1, roulette: 1, baccarat: 1, poker: 1, slots: 1 }, part: (t, e) => (t === 'round' ? e.game : null), chips: 25000, where: BACC, say: 'You have seen every room. Now sit down at every game. One round of each, and I will write your name on the wall behind this desk.', end: 'Five games, one night. Your name goes up tomorrow.' },

  // ---------- Marco: behind the bar ----------
  { id: 'm1', by: 'marco', name: 'The house cocktail', text: 'Order a Midnight Fizz and finish the glass.', goal: 1, add: (t, e) => (t === 'finish' && e.id === 'fizz' ? 1 : 0), chips: 750, where: BAR, say: 'I spent two years on the Midnight Fizz. Order one and drink it to the bottom. That is all the review I need.', end: 'An empty glass. The best thing you could have told me.' },
  { id: 'm2', by: 'marco', after: 'm1', name: 'Tasting notes', text: 'Order 4 different drinks.', goal: 4, key: (t, e) => (t === 'drink' ? e.id : null), chips: 1500, item: 'q-copper', where: BAR, say: 'You have good taste, but how wide is it? Four different drinks. Coffee and water count, I am not a monster.', end: 'That is a proper tasting. Take my lighter, I am trying to quit anyway.' },
  { id: 'm3', by: 'marco', after: 'm2', name: 'Steady hands', text: 'Win 5 rounds at any table with a drink beside you that is not empty.', goal: 5, add: table(e => e.drink), chips: 4000, item: 'q-waist', where: LOW, say: 'Anyone can win on an empty table. Win five rounds with one of my drinks beside you, and do not finish it first.', end: 'Not a drop spilled. You could work here. In fact, wear this.' },
  { id: 'm4', by: 'marco', after: 'm3', name: 'Bright lights', text: 'Win 10 spins on the slot machines.', goal: 10, add: won(e => e.game === 'slots'), chips: 5000, where: SLOTS, say: 'You hear those machines all night from here, and I still like the sound. Win ten spins for me in the Slot Parlour. More comes back than you bet, or it does not count.', end: 'I could hear every one of them. Next coffee is on me.' },

  // ---------- Dorian: the rival ----------
  { id: 'd1', by: 'dorian', after: 'v2', name: 'Make me look up', text: 'Win 500 chips or more in a single round at a table.', goal: 1, add: table(e => e.net >= 500), chips: 2500, where: LOW, say: 'I have seen a hundred people like you walk in. Win 500 in a single round and I may look up from my glass.', end: 'Hm. That was not nothing.' },
  { id: 'd2', by: 'dorian', after: 'd1', name: 'Thirty-five to one', text: 'Win a straight-up bet on a single roulette number.', goal: 1, add: round(e => e.straight), chips: 5000, item: 'q-smoke', where: LOWR, say: 'Red or black is for tourists. Put a chip on one number and be right.', end: 'One number out of thirty-eight. Do not let it go to your head. Here, cover that grin.' },
  { id: 'd3', by: 'dorian', after: 'd2', name: 'Keep up with me', text: 'Win 10,000 chips in total at the high tables.', goal: 10000, chipsWon: true, add: (t, e) => (t === 'round' && e.game !== 'slots' && e.net > 0 && (e.tier === 'high' || e.tier === 'vip') ? e.net : 0), chips: 15000, item: 'q-fedora', where: HIGH, say: 'I win ten thousand here before dinner. Let us see how long it takes you.', end: 'I bet my own hat that you would give up. A bet is a bet.' },
  { id: 'd4', by: 'dorian', after: 'd3', name: 'My room', text: 'Win 3 rounds in the VIP room.', goal: 3, add: table(e => e.tier === 'vip'), chips: 50000, item: 'q-vale', where: VIP, say: 'Up those steps it is a thousand a bet at least. That is my room. Win three rounds in it, if you can stand the view.', end: 'Fine. Our room. This has been in my family for ninety years, so do not lose it on red.' },
  { id: 'd5', by: 'dorian', after: 'd4', name: 'Across the table', text: "Win 3 hands of Texas Hold'em at a high or VIP table.", goal: 3, add: won(e => e.game === 'poker' && (e.tier === 'high' || e.tier === 'vip')), chips: 60000, where: POKERH, say: 'Dealers have no face to read. People do. Win three hands of poker at the high tables, and then we are done measuring each other.', end: 'I would fold to you now. Do not repeat that to anyone.' },

  // ---------- daily: one from each group every day ----------
  { id: 'd-ten', by: 'daily', g: 0, name: 'Ten hands', text: 'Play 10 hands of blackjack.', goal: 10, add: round(e => e.game === 'blackjack'), chips: 1000, where: LOW },
  { id: 'd-beat', by: 'daily', g: 0, name: 'Beat the dealer', text: 'Win 5 hands of blackjack.', goal: 5, add: won(e => e.game === 'blackjack'), chips: 1200, where: LOW },
  { id: 'd-natural', by: 'daily', g: 0, name: 'Twenty-one', text: 'Get a blackjack: an ace and a 10 as your first two cards.', goal: 1, add: round(e => e.natural), chips: 2000, where: LOW },
  { id: 'd-double', by: 'daily', g: 0, name: 'Double or nothing', text: 'Double your bet at blackjack and win the hand.', goal: 1, add: round(e => e.doubled), chips: 1200, where: LOW },
  { id: 'd-pot', by: 'daily', g: 0, name: 'Yours to take', text: "Win 2 hands of Texas Hold'em.", goal: 2, add: won(e => e.game === 'poker'), chips: 1500, where: POKER },
  { id: 'd-show', by: 'daily', g: 0, name: 'Cards on the table', text: "Win a hand of Texas Hold'em at the showdown.", goal: 1, add: round(e => e.game === 'poker' && e.showdown), chips: 1500, where: POKER },
  { id: 'd-straight', by: 'daily', g: 1, name: 'On the number', text: 'Land a straight-up number in roulette.', goal: 1, add: round(e => e.straight), chips: 2500, where: LOWR },
  { id: 'd-spins', by: 'daily', g: 1, name: 'Round and round', text: 'Play 8 spins of roulette.', goal: 8, add: round(e => e.game === 'roulette'), chips: 1000, where: LOWR },
  { id: 'd-colour', by: 'daily', g: 1, name: 'Red or black', text: 'Win 3 bets on red or black.', goal: 3, add: round(e => e.colour), chips: 1000, where: LOWR },
  { id: 'd-bacc', by: 'daily', g: 1, name: 'Closest to nine', text: 'Play 8 rounds of baccarat.', goal: 8, add: round(e => e.game === 'baccarat'), chips: 1000, where: BACC },
  { id: 'd-side', by: 'daily', g: 1, name: 'The right side', text: 'Win 4 rounds of baccarat.', goal: 4, add: won(e => e.game === 'baccarat'), chips: 1100, where: BACC },
  { id: 'd-reels', by: 'daily', g: 2, name: 'Pull up a stool', text: 'Play 20 spins on the slot machines.', goal: 20, add: round(e => e.game === 'slots' && !e.free), chips: 800, where: SLOTS },
  { id: 'd-tables', by: 'daily', g: 2, name: 'Around the room', text: 'Try 3 different games.', goal: 3, key: (t, e) => (t === 'round' ? e.game : null), chips: 1000, where: LOW },
  { id: 'd-both', by: 'daily', g: 2, name: 'A bit of both', text: 'Play 4 hands of blackjack and 4 spins of roulette.', goal: 8, parts: { blackjack: 4, roulette: 4 }, part: (t, e) => (t === 'round' ? e.game : null), chips: 1200, where: LOW },
  { id: 'd-profit', by: 'daily', g: 2, name: 'Good evening', text: 'Win 1,000 chips in total.', goal: 1000, chipsWon: true, add: (t, e) => (t === 'round' && e.net > 0 ? e.net : 0), chips: 1200, where: LOW },
  { id: 'd-thirsty', by: 'daily', g: 2, name: 'Two rounds', text: 'Order 2 different drinks.', goal: 2, key: (t, e) => (t === 'drink' ? e.id : null), chips: 600, where: BAR },
];
export const Q = Object.fromEntries(QUESTS.map(q => [q.id, q]));
export const reward = q => `${n(q.chips)} chips${q.item ? ` and ${BY_ID[q.item].name}` : ''}`;

const IDLE = {
  vivian: { wait: 'How is it going? Take your time. The house is always open.', none: 'You have done everything I had for you, and more. Enjoy the evening.' },
  marco: { wait: 'Still on it? The bar is not going anywhere.', none: 'Nothing left to teach you. What can I pour?' },
  dorian: { wait: 'Still here? I thought you would be done by now.', none: 'I will admit it once: the place is better with you in it.', locked: 'Not now. Go and see Vivian at the host desk. Perhaps we will talk when you know both games.' },
};
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// The same three for everyone on a given date, so starting again does not change them.
export function dailiesFor(day) { let s = 2166136261; for (const c of day) s = Math.imul(s ^ c.charCodeAt(0), 16777619); return [0, 1, 2].map(g => { s = Math.imul(s ^ (s >>> 15), 2246822519) + g * 7919; s ^= s >>> 13; const l = QUESTS.filter(q => q.by === 'daily' && q.g === g); return l[(s >>> 0) % l.length].id; }); }

export class Quests {
  // done(quest): called the moment a quest is finished; note(text): news worth telling the player
  // moved(quest): it counted something, but is not finished yet
  constructor(purse, { done = () => {}, note = () => {}, moved = () => {} } = {}) { this.purse = purse; this.finished = done; this.note = note; this.moved = moved; this.roll(); }
  get d() { return this.purse.d.quests; }
  // A new date brings three new daily quests. Finished ones you forgot to claim are paid out first.
  roll(now = new Date()) {
    const d = this.d, day = dayOf(now); if (d.day === day) return false; let paid = 0; for (const id of d.daily) { if (Q[id] && this.ready(Q[id])) paid += Q[id].chips; delete d.on[id]; delete d.done[id]; if (d.track === id) d.track = null; }
    if (paid) { this.purse.give(paid); this.note(`Yesterday's finished daily quests paid you ${n(paid)} chips.`); } d.day = day; d.daily = dailiesFor(day); this.purse.save(); return true;
  }
  untilNew(now = new Date()) { return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now; }
  value(q) { const s = this.d.on[q.id]; const v = q.parts ? Object.entries(q.parts).reduce((a, [k, m]) => a + Math.min(m, s?.[k] || 0), 0) : q.key ? (Array.isArray(s) ? s.length : 0) : +s || 0; return Math.min(q.goal, v); }
  claimed(q) { return !!this.d.done[q.id]; }
  active(q) { return !this.claimed(q) && (q.by === 'start' || (q.by === 'daily' ? this.d.daily.includes(q.id) : q.id in this.d.on)); }
  ready(q) { return this.active(q) && this.value(q) >= q.goal; }
  list() { return QUESTS.filter(q => this.active(q)); }
  get claims() { return this.list().filter(q => this.ready(q)); }
  // Something happened in the casino: move every quest that counts it.
  event(t, e = {}) {
    const on = this.d.on; let moved = false;
    for (const q of this.list()) {
      const was = this.value(q); if (was >= q.goal) continue;
      if (q.parts) { const k = q.part(t, e); if (!(k in q.parts)) continue; on[q.id] = { ...on[q.id], [k]: (on[q.id]?.[k] || 0) + 1 }; }
      else if (q.key) { const k = q.key(t, e); if (k == null || on[q.id]?.includes?.(k)) continue; on[q.id] = [...(Array.isArray(on[q.id]) ? on[q.id] : []), k]; }
      else if (q.level) { const v = Math.min(q.goal, q.level(t, e)); if (v <= was) continue; on[q.id] = v; }
      else { const v = q.add(t, e); if (!v) continue; on[q.id] = was + v; }
      moved = true; if (this.value(q) >= q.goal) this.finished(q); else this.moved(q);
    }
    if (moved) this.purse.save(); return moved;
  }
  // ---------- the people who give quests ----------
  offer(who) { return QUESTS.find(q => q.by === who && !(q.id in this.d.on) && !this.claimed(q) && (!q.after || this.d.done[q.after])) || null; }
  // Does this person have something for you: a new quest, or a reward to hand over?
  news(who) { return QUESTS.some(q => q.by === who && this.ready(q)) || (!!this.offer(who) && !QUESTS.some(q => q.by === who && this.active(q))); }
  talk(who) {
    const own = QUESTS.filter(q => q.by === who), done = own.find(q => this.ready(q)); if (done) return { kind: 'ready', q: done, line: 'You did it. I have your reward right here.' };
    const now = own.find(q => this.active(q)); if (now) return { kind: 'active', q: now, line: IDLE[who].wait };
    const next = this.offer(who); if (next) return { kind: 'offer', q: next, line: next.say };
    return { kind: 'none', q: null, line: own.every(q => this.claimed(q)) ? IDLE[who].none : IDLE[who].locked };
  }
  accept(id) { const q = Q[id]; if (!q || this.offer(q.by) !== q) return false; this.d.on[id] = q.parts ? {} : q.key ? [] : 0; this.d.track = id; this.purse.save(); return true; }
  claim(id) {
    const q = Q[id]; if (!q || !this.ready(q)) return null; this.d.done[id] = 1; if (q.by !== 'daily') { delete this.d.on[id]; this.d.sum = (this.d.sum || 0) + 1; } if (this.d.track === id) this.d.track = null;
    this.purse.give(q.chips); if (q.item && !this.purse.has(q.item)) this.purse.d.own.push(q.item); this.purse.save(); this.purse.sound?.('buy'); return { q, text: `${q.name}: ${reward(q)}.` };
  }
  track(id) { this.d.track = this.d.track === id ? null : id; this.purse.save(); }
  // What the screen shows as your current quest.
  current() {
    const l = this.list(), t = l.find(q => q.id === this.d.track); if (t) return { q: t }; const start = l.find(q => q.by === 'start' && !this.ready(q)); if (start) return { q: start }; const story = l.find(q => q.by in CAST && !this.ready(q)); if (story) return { q: story };
    const r = l.find(q => this.ready(q)); if (r) return { q: r }; const who = Object.keys(CAST).find(w => this.offer(w)); if (who) return { who }; const day = l.find(q => q.by === 'daily'); return day ? { q: day } : {};
  }
}
