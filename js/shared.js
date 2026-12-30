// A table that friends can play at together. Everyone runs the same round from the same seed, and every decision comes through the link.
// On your own none of this is used: the round draws its own chance and only you are asked.
import { Game } from './props.js';
import { packBets, readBets, stream } from './net.js';
import { under } from './rules.js';

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz', STILL = new Set(['Space', 'Enter', 'KeyZ', 'KeyX', 'KeyC', 'KeyA', 'KeyR', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const list = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);

export class Shared extends Game {
  constructor(ctx, table) {
    super(ctx, table); this.npcs = this.guests; this.mates = new Map(); this.wire = this.link = this.rd = this.played = null; this.bout = this.turns = this.beat = this.fills = this.seen = this.nextLay = 0; this.queue = []; this.rush = 1; this.hears = null; for (const p of this.npcs) { p.enc = ''; p.down = []; }
    // While you wait for the others your bets stand.
    const act = this.do, key = this.key, click = this.click, hover = this.hover; this.do = id => { if ((this.frozen && id !== 'lean') || (id === 'skip' && this.crowded)) return; return act.call(this, id); };
    this.key = code => { if (!this.frozen || code === 'KeyV') return key.call(this, code); return STILL.has(code) || /^Digit[1-9]$/.test(code); }; this.click = (...a) => { if (!this.frozen) return click?.apply(this, a); }; this.hover = (...a) => (this.frozen ? hover?.call(this, 99, 99) : hover?.apply(this, a));
  }
  get kindOnline() { return true; }
  // Is somebody else at this table with you, for real?
  get crowded() { return !!this.link && this.link.together; }
  get frozen() { return (!!this.link || !!this.wire?.joining) && this.phase === 'bet' && this.ready; }
  close() { super.close(); if (this.wire) this.unwire?.(this.wire); this.wire = this.link = null; }
  sound(...a) { if (this.rush < 3) super.sound(...a); }

  // ---------- what every game says about its bets ----------
  // ids: every bet there is. wish(p): what a guest bets now, and what they have left. stake(p, id, n), wipe(p): a guest's chips on the felt. own(): your bets. setOwn(list). deck: [object, name of the list of cards]
  get unit() { return this.tray[0]; }
  get most() { return this.tier.max * 12; }
  words(l) { return packBets(l, this.ids, this.unit); }
  read(t) { return readBets(t, this.ids, this.unit, this.most); }
  extra() { return 0; }
  // One chip pile more for somebody, everything away again, and what is still to go down for these bets.
  lay1(p, id, n) { this.stake(p, id, n); p.down.push([id, n]); p.enc = this.words(p.down); }
  lift(p) { this.wipe(p); p.down = []; p.enc = ''; }
  missing(p, l) { const want = new Map(l), had = new Map(p.down); for (const [id, n] of had) if (want.get(id) !== n) { this.lift(p); return l; } return l.filter(([id]) => !had.has(id)); }
  offer(r) { return [r, this.words(this.own()), this.ready ? 1 : 0, Math.max(0, Math.round(this.purse.free))]; }
  wishes() { return this.npcs.map(p => { if (p.enc) return [p.seat.n, '', p.enc, p.bank]; const [l, left] = this.wish(p); return [p.seat.n, '', this.words(l), left]; }).filter(e => e[2]); }
  shoeText() { if (!this.deck) return {}; const [o, k] = this.deck, n = new Uint8Array(52); for (const c of o[k]) n[c]++; return { k: Array.from(n, c => DIGITS[c]).join(''), cut: o.cut }; }
  // The cards left in the shoe, in an order that comes from the seed.
  restack(k, cut) { if (!this.deck || !k) return; const [o, name] = this.deck, l = []; [...k].forEach((d, c) => { for (let i = parseInt(d, 36); i > 0; i--) l.push(c); }); const next = stream(this.rd.seed, 'shoe'); for (let i = l.length - 1; i > 0; i--) { const lim = 4294967296 - (4294967296 % (i + 1)); let v = next(); while (v >= lim) v = next(); const j = v % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } o[name] = l; o.cut = cut; }
  // Anything decided by chance goes through here.
  fair(tag, fn) { return this.rd ? under(stream(this.rd.seed, tag), fn) : fn(); }
  // A new shoe in the middle of a round is the same for everyone too.
  shareFill(o) { const fill = Object.getPrototypeOf(o).fill; o.fill = () => this.fair('fill' + this.fills++, () => fill.call(o)); }

  // ---------- the others ----------
  mate(i, s) {
    const key = i || 'seat' + s; let m = this.mates.get(key); if (m && m.seat.n !== s) { this.lift(m); this.mates.delete(key); m = null; } if (!m) { const f = this.friendOf?.(i), seat = this.table.seats[s - 1]; if (!seat) return null; m = { mate: true, i, nick: i && i === this.myId?.() ? this.myName?.() || 'You' : f?.name || (i ? 'Player' : 'Guest'), sex: f?.look.build || 'm', seat, bank: 0, enc: '', down: [] }; this.mates.set(key, m); this.guests = [...this.npcs, ...this.mates.values()]; } return m;
  }
  lose(key) { const m = this.mates.get(key); if (!m) return; this.lift(m); this.mates.delete(key); this.badges?.delete(m); this.guests = [...this.npcs, ...this.mates.values()]; }
  gesture(p, act, dur) { if (!p.mate) return super.gesture(p, act, dur); const b = this.bodyOf?.(p.i)?.p; if (b && b.seat === p.seat) super.gesture(b, act, dur); }
  // Who sits here now, and what they have down so far.
  meet() {
    const l = this.link, here = new Map(l.here.filter(q => !q.me).map(q => [q.i, q])); for (const [k, m] of [...this.mates]) if (here.get(k)?.s !== m.seat.n) this.lose(k);
    for (const [i, q] of here) { const m = this.mate(i, q.s); if (!m) continue; m.nick = this.friendOf?.(i)?.name || m.nick; m.bank = q.b[3]; if (q.b[0] !== this.bout || m.said === q.b[1]) continue; m.said = q.b[1]; const l = this.missing(m, this.read(q.b[1])); for (const [id, n] of l) this.lay1(m, id, n); if (l.length) this.gesture(m, 'bet', 0.9); }
  }

  // ---------- the link, every frame ----------
  wiring() {
    const w = this.wireFor?.(this) || null; this.wire = w; if (this.link && this.link !== w) this.apart(); if (!this.link && w?.ready && this.phase === 'bet' && !this.rd) { this.link = w; this.seen = 0; this.bout = 0; }
    if (w) w.tend({ seat: this.human ? this.human.n : 0, away: !!this.asleep?.(), bets: this.phase === 'bet' && this.link && this.bout ? this.offer(this.bout) : undefined, beat: this.beat }); this.rush = this.link && this.rd && !this.late ? this.link.pace(this.beat) : 1;
  }
  apart() { this.link = null; if (this.phase === 'bet') { for (const k of [...this.mates.keys()]) this.lose(k); this.queue = []; } }

  // ---------- betting ----------
  newRound() { this.rd = this.hears = null; this.turns = this.beat = this.fills = this.seen = this.bout = 0; this.queue = []; for (const p of this.guests) { p.enc = ''; p.down = []; } if (!this.link) { this.mates.clear(); this.guests = [...this.npcs]; } }
  // On your own: the guests put their chips down one by one.
  *others(gap = 0.3) {
    for (const p of this.npcs) { if (this.link || this.wire?.ready) return; const [l, left] = this.wish(p); for (const [id, n] of this.missing(p, l)) { this.gesture(p, 'bet', 1); yield this.brisk(gap); if (this.link) return; this.lay1(p, id, n); p.bank = left; } }
  }
  laid(c) { return this.seen === c.r && !this.queue.length; }
  // Together: true once the round starts. Until then everyone's chips go down as they place them.
  follow() {
    const l = this.link, go = l.betting(this), c = l.cur; this.meet(); if (go) return true; if (c?.p !== 'bet') return false;
    if (this.seen !== c.r) { this.seen = c.r; this.joins?.(c); this.queue = []; for (const p of this.npcs) { const e = c.in.find(e => !e[1] && e[0] === p.seat.n), l = this.missing(p, this.read(e ? e[2] : '')); for (const [id, n] of l) this.queue.push({ p, id, n, left: e[3] }); } }
    if (this.queue.length && this.clock >= this.nextLay) { const q = this.queue.shift(); this.nextLay = this.clock + (l.slow(this).length ? 0.3 : 0.06); this.gesture(q.p, 'bet', 0.9); this.lay1(q.p, q.id, q.n); q.p.bank = q.left; } return false;
  }
  // The round begins: from here on what the link says counts, for everyone's bets and for yours.
  match() {
    const T = this.rd = this.link.take(), me = this.myId(), here = new Set(); this.played = T.seed; this.turns = this.beat = this.fills = 0; this.queue = []; this.hears = null; this.restack(T.k, T.cut); this.joins?.(T); let own = null;
    for (const [s, i, t, bank] of T.in) { if (i && i === me && this.human?.n === s) { own = t; continue; } const p = i ? this.mate(i, s) : this.npcs.find(p => p.seat.n === s) || this.mate('', s); if (!p) continue; here.add(p); for (const [id, n] of this.missing(p, this.read(t))) this.lay1(p, id, n); p.bank = bank; }
    for (const m of this.mates.values()) m.said = null; for (const p of this.guests) if (!here.has(p) && p.down.length) this.lift(p);
    const mine = this.words(this.own()); if (own === null) { if (mine) { this.setOwn([]); this.say?.('This round had already started, so your chips came back. You are in the next one.'); } } else if (mine !== own) this.setOwn(this.read(own));
  }

  // ---------- decisions ----------
  // list: { p: who decides (null: you), seat, late: what counts without an answer, ok(a), ask(): how you are asked }. Gives back what everyone chose.
  *give(a) { return a; }
  *poll(q) {
    const rd = this.rd, l = this.link; if (!rd) { const out = []; for (const x of q) out.push(x.p ? x.late : yield* x.ask()); return out; } const n0 = this.turns; this.turns += q.length;
    q.forEach((x, k) => { x.n = n0 + k; l?.ask(x.n, x.p ? x.p.i : this.myId(), x.seat, x.late, this.think || 15); }); const done = x => { if (rd.log[x.n]) return true; if (l && this.link === l) return l.got(x.n); rd.log[x.n] = x.mine || x.late; return true; }, me = q.find(x => !x.p);
    if (me && !done(me)) { this.hears = () => done(me); const a = yield* me.ask(); this.hears = null; if (a && a !== 'gone' && me.ok(a)) { me.mine = a; if (this.link === l) l?.tell(me.n, a); } }
    for (const x of q) if (!done(x)) { if (x.p) { this.msg = `${x.p.nick} is playing`; this.actor = x.p; } yield () => done(x); } this.beat = this.turns * 100; return q.map(x => (x.ok(rd.log[x.n]) ? rd.log[x.n] : x.late));
  }

  // You stood up in the middle of a round: at a shared table your hand is still played out for the others. l: everyone in the round, { me, p, seat }.
  fade(l, asked) { for (const s of l) if (s.me && !(this.human && this.locked)) { if (this.rd) { s.me = false; s.p = this.mate(this.myId(), s.seat.n); } else if (asked) s.gone = true; } }

  // ---------- what the bar shows ----------
  look() {
    const o = this.state(); if (!this.link) { if (this.phase === 'bet' && this.wire?.joining && !this.sure) { o.sub = 'Joining the table'; if (this.ready) { o.chips = []; o.tools = []; o.switches = []; o.acts = o.acts.filter(a => a.id === 'lean'); } } return o; } if (this.crowded) o.acts = o.acts.filter(a => a.id !== 'skip'); if (!this.frozen) { if (this.phase === 'bet' && this.crowded && !this.link.cur && !this.sure) o.sub = 'A round is being finished here. Your bet counts for the next one.'; return o; }
    const slow = this.link.slow(this).filter(p => !p.me).map(p => this.friendOf?.(p.i)?.name || 'Player'); o.say = slow.length ? `Waiting for ${list(slow.slice(0, 3))}` : 'Here we go'; o.sub = this.own().length ? 'You are in.' : 'You sit this one out.'; o.chips = []; o.tools = []; o.switches = []; o.acts = o.acts.filter(a => a.id === 'lean'); return o;
  }
}
