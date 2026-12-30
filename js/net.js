// Playing online with friends: who is in the casino, and how one table stays the same for everyone at it.
// Everybody who has the game open is in the same casino. Nothing another player sends is trusted: every value is checked before it is used.
import { tidy, SLOTS } from './items.js';

// The clock is an object, so that a test can run it faster.
export const clock = { now: () => performance.now() };
const now = () => clock.now();

// ---------- small helpers ----------
export const cleanText = (t, n = 80) => [...String(t ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('').trim();
const num = (v, a, b, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d), int = (v, a, b, d = 0) => Math.round(num(v, a, b, d)), arr = v => (Array.isArray(v) ? v : []), str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const ID = /^[a-z0-9]{10}$/, SEED = /^[0-9a-f]{32}$/;
const isId = v => typeof v === 'string' && ID.test(v), isSeed = v => typeof v === 'string' && SEED.test(v);
const fresh = (n, set) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => set[b % set.length]).join('');
export const newSeed = () => fresh(32, '0123456789abcdef');
// A short, steady number for a text (FNV-1a).
export function hash(s, h = 2166136261) { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; }

// ---------- one random stream that everyone at a table can work out from the seed of the round (ChaCha20) ----------
export function stream(seed, tag) {
  const key = [0, 8, 16, 24].map(i => parseInt(seed.slice(i, i + 8), 16) >>> 0), s = new Uint32Array([0x61707865, 0x3120646e, 0x79622d36, 0x6b206574, ...key, ...key, 0, hash(tag), hash(tag, 0x9e3779b9), hash(tag + '~', 0x85ebca6b)]), x = new Uint32Array(16); let at = 16;
  const q = (a, b, c, d) => { x[a] += x[b]; let t = x[d] ^ x[a]; x[d] = (t << 16) | (t >>> 16); x[c] += x[d]; t = x[b] ^ x[c]; x[b] = (t << 12) | (t >>> 20); x[a] += x[b]; t = x[d] ^ x[a]; x[d] = (t << 8) | (t >>> 24); x[c] += x[d]; t = x[b] ^ x[c]; x[b] = (t << 7) | (t >>> 25); };
  return () => { if (at > 15) { x.set(s); for (let i = 0; i < 10; i++) { q(0, 4, 8, 12); q(1, 5, 9, 13); q(2, 6, 10, 14); q(3, 7, 11, 15); q(0, 5, 10, 15); q(1, 6, 11, 12); q(2, 7, 8, 13); q(3, 4, 9, 14); } for (let i = 0; i < 16; i++) x[i] += s[i]; s[12]++; at = 0; } return x[at++]; };
}

// ---------- bets as a short text: number of the bet, then how many of the smallest chip ----------
export const packBets = (list, ids, unit) => list.map(([id, n]) => { const i = ids.indexOf(id).toString(36), k = n / unit; return Number.isInteger(k) ? `${i}.${k.toString(36)}` : `${i}_${Math.round(n).toString(36)}`; }).join(' ');
export function readBets(text, ids, unit, max, most = 30) {
  const out = [], had = new Set(); for (const w of str(text, 700).split(' ')) { const m = /^([0-9a-z]{1,3})([._])([0-9a-z]{1,11})$/.exec(w), id = m && ids[parseInt(m[1], 36)], n = m ? parseInt(m[3], 36) * (m[2] === '.' ? unit : 1) : 0; if (!id || had.has(id) || !(n > 0) || n > max || !Number.isSafeInteger(Math.round(n))) continue; had.add(id); out.push([id, n]); if (out.length >= most) break; } return out;
}

// ---------- one room: the casino itself, or one table ----------
export class Channel {
  constructor(room, on) {
    this.room = room; this.on = on; this.mine = {}; this.sent = {}; this.list = []; this.heard = false; this.over = false; this.next = 0; this.link = true; this.linkAt = now(); this.busy = false;
    const end = e => { if (this.over) return; this.over = true; on.over?.(e?.code || ''); };
    this.offs = [
      room.onPeers(c => { this.heard = true; this.list = c.peers.filter(p => p.kind === 'viewer'); on.peers(this.list); }, end),
      room.onConnection?.(v => { if (v !== this.link) { this.link = v; this.linkAt = now(); } }, end),
    ];
  }
  set(o) { Object.assign(this.mine, o); }
  // Sends what changed since the last time, at most ten times a second.
  flush(gap = 100) {
    const t = now(); if (this.over || this.busy || t < this.next) return; const patch = {}, text = {}; let any = false;
    for (const k in this.mine) { const v = this.mine[k], s = v === undefined || v === null ? 'null' : JSON.stringify(v); if (s === (this.sent[k] ?? 'null')) continue; patch[k] = s === 'null' ? null : v; text[k] = s; any = true; }
    if (!any) return; this.next = t + gap; this.busy = true;
    this.room.presence(patch).then(() => { Object.assign(this.sent, text); this.busy = false; }, e => { this.busy = false; this.next = now() + 1000; if (e?.code === 'invalid_argument') { console.warn('online: not sent', Object.keys(patch).join(), e.message || ''); Object.assign(this.sent, text); } });
  }
  // Cut off for longer than a blink?
  get down() { return this.over || (!this.link && now() - this.linkAt > 5000); }
  close() { if (this.closed) return; this.closed = true; this.over = true; for (const f of this.offs) f?.(); Promise.resolve(this.room.leave?.()).catch(() => {}); }
}

// ---------- the casino: everyone who is playing now ----------
const MODES = new Set(['walk', 'approach', 'sitting', 'seated', 'standing', 'wheel', 'studio']);
const LOOKS = { build: v => (v === 'f' ? 'f' : 'm'), fig: v => (['slim', 'regular', 'broad'].includes(v) ? v : 'regular'), skin: v => int(v, 0, 9, 1), face: v => int(v, 0, 7), eye: v => int(v, 0, 5, 1), hair: v => (['bald', 'crop', 'fade', 'short', 'side', 'quiff', 'slick', 'curly', 'afro', 'bob', 'long', 'wavy', 'bun', 'pony', 'updo', 'braid'].includes(v) ? v : 'side'), hairCol: v => int(v, 0, 10, 1), beard: v => (['none', 'stubble', 'mous', 'handle', 'goatee', 'short', 'full'].includes(v) ? v : 'none') };
const GAMES = { blackjack: 'Blackjack', roulette: 'Roulette', baccarat: 'Baccarat', poker: 'Poker', slot: 'the slots', sicbo: 'Sic Bo', bigsix: 'Big Six', craps: 'Craps', dragon: 'Dragon Tiger', war: 'Casino War', threecard: 'Three Card Poker' };
export const gameName = k => GAMES[k] || '';
const pair = (v, n) => [int(arr(v)[0], 0, 1e9), str(arr(v)[1], n)];

// What another player sent, made safe. null: not a player of this game.
export function readPlayer(d) {
  if (!d || typeof d !== 'object' || d.v !== 1 || !isId(d.i)) return null; const k = d.k && typeof d.k === 'object' ? d.k : {}, look = {}, worn = {}, p = arr(d.p), b = arr(d.b), u = d.u && typeof d.u === 'object' ? d.u : {}; for (const f in LOOKS) look[f] = LOOKS[f](k[f]); if (d.o && typeof d.o === 'object') for (const [s] of SLOTS) if (typeof d.o[s] === 'string') worn[s] = d.o[s].slice(0, 40);
  let safe = {}; try { safe = tidy(worn); } catch { /* unknown clothes: the plain ones */ }
  return {
    i: d.i, name: cleanText(d.n, 16) || 'Player', look, worn: safe, floor: int(d.f, 1, 6, 1), suite: isId(d.h) ? d.h : '', x: num(p[0], -200, 200), z: num(p[1], -200, 200), yaw: num(p[2], -100, 100), speed: num(p[3], 0, 8), mode: MODES.has(d.m) ? d.m : 'walk', seat: int(d.q, -1, 2000, -1),
    emote: pair(d.e, 12), chat: [int(arr(d.c)[0], 0, 1e9), cleanText(arr(d.c)[1], 80)], win: [int(b[0], 0, 1e9), num(b[1], 0, 1e18), gameName(b[2])], drink: str(d.d, 24), away: d.z === 1,
    room: { tier: str(u.t, 16), company: u.c === 1, open: u.o === 1 },
  };
}

export class Net {
  // on: joined(f), left(f), changed(f, before), state(), here() gives what others should know of you
  constructor(on) { this.on = on; this.web = !self.claude; this.why = ''; this.id = fresh(10, 'abcdefghijklmnopqrstuvwxyz234567'); this.state = 'off'; this.friends = new Map(); this.room = null; this.party = null; this.links = new Map(); this.count = { e: 0, c: 0, b: 0 }; this.mine = { v: 1, i: this.id }; }
  get live() { return this.state === 'on' && this.party && !this.party.down; }
  get others() { return this.friends.size; }
  get link() { return this.room?.link?.() || ''; }
  set(state) { if (this.state === state) return; this.state = state; this.on.state?.(state); }
  async start() {
    if (this.state === 'connecting' || this.state === 'on') return; if (!this.web && !self.claude.use) return this.set('none'); this.set('connecting'); let room = null;
    // On claude.ai its own room, anywhere else straight from browser to browser. why: what keeps us from the others.
    try { room = this.web ? await (await import('./link.js')).openRoom(why => { this.why = why; if (!this.party) this.set(why ? 'none' : 'connecting'); }) : await self.claude.use('room'); } catch { room = null; }
    if (!room) return this.set('none'); this.room = room; this.since = now(); this.party = new Channel(room, { peers: l => this.peers(l), over: code => { this.clear(); this.set('none'); console.warn('online: ended', code); } }); this.party.set(this.mine); this.set('on');
  }
  say(o) { Object.assign(this.mine, o); this.party?.set(o); }
  // Something that happens once: an emote, a line of chat, a big win. The number tells the others that it is a new one.
  once(k, ...v) { this.say({ [k]: [++this.count[k], ...v] }); }
  clear() { for (const f of [...this.friends.values()]) { this.friends.delete(f.i); this.on.left(f); } }
  peers(list) {
    const seen = new Set(); for (const p of list) {
      if (p.sameTab) continue; const id = p.presence?.i; if (typeof id !== 'string' || id === this.id || seen.has(id)) continue; const old = this.friends.get(id); if (old && old.raw === p.presence) { seen.add(id); continue; } if (old && old.peer !== p.peer && list.some(q => q.peer === old.peer && q.presence?.i === id)) continue;
      const f = readPlayer(p.presence); if (!f || (!old && this.friends.size >= 40)) continue; seen.add(id); f.raw = p.presence; f.peer = p.peer; f.at = now(); if (old) { const was = { ...old }; Object.assign(old, f); this.on.changed(old, was); } else { this.friends.set(id, f); this.on.joined(f, now() - this.since < 4000); }
    }
    for (const [id, f] of [...this.friends]) if (!seen.has(id)) { this.friends.delete(id); this.on.left(f); }
  }
  // Every frame, also while a window is open.
  update() {
    if (!this.party) return; if (this.state === 'on' || this.state === 'lost') this.set(this.party.over ? 'none' : this.party.down ? 'lost' : 'on'); if (this.on.ready?.() !== false) { const h = this.on.here?.(); if (h) this.say(h); this.party.flush(); }
    for (const [k, l] of this.links) if (l.idle && now() - l.idle > 2500) { l.close(); this.links.delete(k); }
  }

  // ---------- tables ----------
  // The shared table for this game, or null while you play on your own.
  table(name, wanted) {
    let l = this.links.get(name); if (l?.over) { if (now() - l.ended < 6000) return null; this.links.delete(name); l = null; }
    if (!this.live || !this.friends.size || !wanted) { if (l) this.drop(l); return null; } if (!l) { l = new TableLink(this, name); this.links.set(name, l); } l.idle = 0; return l;
  }
  drop(l) { if (l && !l.idle) { l.idle = now() || 1; l.quit(); } }
}

// ---------- one shared table ----------
// Every player's game runs the same round from the same seed. One player at the table leads: opens the betting, closes it, and writes down every decision.
// What the leader has written down (T) is what counts. If the leader goes, the player who knows most takes over and carries on from there.
const BET = 15, GRACE = 3.5, STALE = 11000;
function readRound(d) {
  if (!d || typeof d !== 'object' || (d.p !== 'bet' && d.p !== 'go') || !Number.isInteger(d.r) || d.r < 1 || (d.p === 'go' && !isSeed(d.seed))) return null; const log = l => arr(l).slice(0, 160).map(a => (typeof a === 'string' ? a.slice(0, 24) : ''));
  return { r: d.r, p: d.p, seed: d.p === 'go' ? d.seed : '', in: arr(d.in).slice(0, 14).map(e => [int(arr(e)[0], 1, 40), isId(arr(e)[1]) ? e[1] : '', str(arr(e)[2], 700), num(arr(e)[3], 0, 1e18)]), k: typeof d.k === 'string' && /^[0-8]{52}$/.test(d.k) ? d.k : '', cut: int(d.cut, 0, 200), x: int(d.x, 0, 99), log: log(d.log), old: d.old && isSeed(d.old.seed) ? { seed: d.old.seed, log: log(d.old.log) } : null };
}
const readSeat = p => { const d = p.presence, b = arr(d.b), w = arr(d.w), a = arr(d.a), u = arr(d.u); return { i: d.i, s: int(d.s, 0, 40), z: d.z === 1, b: [int(b[0], 0, 1e9), str(b[1], 700), b[2] === 1, num(b[3], 0, 1e18)], w: [str(w[0], 6), int(w[1], 0, 400, -1), str(w[2], 24)], a: [int(a[0], 0, 1e9), int(a[1], 0, 1), int(a[2], 0, 400)], u: [str(u[0], 6), int(u[1], 0, 1e6)], T: readRound(d.T) }; };
const ahead = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]), far = T => [T.r, T.p === 'go' ? 1 : 0, T.log.filter(Boolean).length];

export class TableLink {
  constructor(net, name) { this.net = net; this.i = net.id; this.name = name; this.list = []; this.here = []; this.cur = null; this.rd = null; this.lead = false; this.leader = null; this.asked = new Map(); this.mine = { i: this.i, s: 0 }; this.beat = ['', 0]; this.over = false; this.idle = 0; this.led = this.made = now(); this.join(); }
  async join() {
    try { const room = await this.net.room.join(this.name); if (this.over) return void room.leave(); this.ch = new Channel(room, { peers: l => this.peers(l), over: () => this.end() }); this.born = now(); } catch (e) { console.warn('online: table not joined', e?.code || e); this.end(); }
  }
  end() { if (!this.over) { this.over = true; this.ended = now(); } }
  close() { this.end(); this.ch?.close(); }
  // Up from the table for now; the room is left a little later, in case you come back.
  quit() { this.lead = false; this.rd = null; this.asked.clear(); this.mine = { i: this.i, s: 0 }; this.ch?.set({ s: 0, T: undefined, b: undefined, w: undefined, a: undefined, u: undefined }); this.ch?.flush(0); }
  get ready() { return !!this.born && now() - this.born > (this.ch.heard ? 800 : 2500); }
  // Still on the way in: worth waiting for.
  get joining() { return !this.over && !this.ready && now() - this.made < 8000; }
  get together() { return this.list.length > 0; }
  peers(list) {
    const old = new Map(this.list.map(p => [p.i, p])), out = [], had = new Set(); for (const p of list) { const i = p.presence?.i; if (p.sameTab || !isId(i) || i === this.i || had.has(i)) continue; had.add(i); const o = old.get(i); if (o && o.raw === p.presence) { out.push(o); continue; } const s = readSeat(p); s.raw = p.presence; s.seen = now(); out.push(s); } this.list = out;
  }
  peer(i) { return this.list.find(p => p.i === i); }
  // Who sits at the table and is really there, you included. If two are on one seat, the first name keeps it.
  seated() { const t = now(), l = this.list.filter(p => p.s && !p.z && t - p.seen < STALE); if (this.mine.s && !this.mine.z) l.push({ ...this.mine, me: true, T: this.lead ? this.cur : null, a: this.cur ? far(this.cur) : [0, 0, 0] }); l.sort((a, b) => (a.i < b.i ? -1 : 1)); return l.filter((p, k) => l.findIndex(q => q.s === p.s) === k); }
  host(l) { let best = null; for (const p of l) if (p.T && (!best || ahead(far(p.T), far(best.T)) > 0)) best = p; if (best) return best; for (const p of l) if (!best || ahead(p.a, best.a) > 0) best = p; return best; }
  merge(x) { const r = this.rd; if (r && x && x.seed === r.seed) x.log.forEach((a, n) => { if (a && !r.log[n]) r.log[n] = a; }); }

  // Every frame. me: { seat, away, bets: [round, text, ready, chips], beat }
  tend(me) {
    if (this.over || !this.ch) return; const t = now(), m = this.mine; m.s = me.seat; m.z = me.away; if (!this.ready) { this.ch.set({ i: this.i, s: m.s }); this.ch.flush(); return; } if (me.bets) m.b = me.bets; this.here = this.seated(); const h = this.leader = this.host(this.here);
    if (h) this.led = t; if (h?.me) { if (!this.lead) { this.lead = true; this.opened = t; if (this.rd && this.cur?.seed === this.rd.seed) this.cur.log = this.rd.log; } } else { this.lead = false; if (h?.T) { this.cur = h.T; this.merge(h.T); this.merge(h.T.old); } }
    if (this.lead) this.judge(t); const c = this.cur; this.ch.set({ i: this.i, s: m.s, z: m.z ? 1 : undefined, b: m.b, w: m.w, a: c ? far(c) : undefined, u: [this.rd ? this.rd.seed.slice(0, 6) : '', me.beat, Math.floor(t / 3000) % 1000], T: this.lead && c ? this.pack(c) : undefined }); this.ch.flush();
  }
  pack(c) { const o = { r: c.r, p: c.p, in: c.in, log: c.log.map(a => a || '') }; if (c.seed) o.seed = c.seed; if (c.k) { o.k = c.k; o.cut = c.cut; } if (c.x) o.x = c.x; if (c.old && JSON.stringify(o).length + JSON.stringify(c.old).length < 3000) o.old = { seed: c.old.seed, log: c.old.log.map(a => a || '') }; return o; }

  // ---------- betting ----------
  // Who the table is waiting for.
  slow(g) { const r = this.cur?.r; return this.here.filter(p => (p.me ? !g.ready : !(p.b[0] === r && p.b[2]))); }
  // True when the round starts. The game asks this every frame while bets are open.
  betting(g) {
    if (this.over || !this.ready) return false; const t = now(); let c = this.cur;
    if (!this.lead) { if (!c) return false; if (c.p === 'go') { if (c.seed !== g.played) return true; g.bout = c.r + 1; return false; } g.bout = c.r; return false; }
    if (!c || (c.p === 'go' && c.seed === g.played)) { c = this.cur = { r: (c?.r || 0) + 1, p: 'bet', seed: '', in: g.wishes(), x: g.extra(), k: '', cut: 0, log: [], old: c?.seed ? { seed: c.seed, log: c.log } : null }; this.opened = t; }
    if (c.p === 'go') return true; g.bout = c.r; if (!this.together) this.opened = t; const slow = this.slow(g); if (!g.laid(c) || (slow.length && t - this.opened < (BET + GRACE) * 1000)) return false;
    const list = c.in.filter(e => !e[1]); for (const p of this.here) { const b = p.me ? g.offer(c.r) : p.b; if (b[0] !== c.r || !b[1]) continue; const ok = g.words(g.read(b[1])); if (ok) list.push([p.s, p.i, ok, b[3]]); }
    this.cur = { ...c, p: 'go', in: list, seed: newSeed(), log: [], x: g.extra(), ...g.shoeText() }; return true;
  }
  // The round everyone plays now.
  take() { this.asked.clear(); this.mine.w = undefined; this.rd = { ...this.cur, log: [...this.cur.log] }; if (this.lead) this.cur.log = this.rd.log; return this.rd; }

  // ---------- decisions ----------
  ask(n, i, seat, late, secs) { if (!this.rd.log[n]) this.asked.set(n, { i, seat, late, secs, at: now() }); }
  // Your own decision.
  tell(n, a) { const q = this.asked.get(n); if (q) q.a = a; if (this.rd) this.mine.w = [this.rd.seed.slice(0, 6), n, a]; }
  write(n, a) { this.rd.log[n] = a; this.asked.delete(n); }
  // The leader writes down what the players decide, and decides for those who are gone or too slow.
  judge(t) {
    const r = this.rd; if (!r || this.cur?.seed !== r.seed) return; if (this.cur.log !== r.log) this.cur.log = r.log;
    for (const [n, q] of [...this.asked]) { if (r.log[n]) { this.asked.delete(n); continue; } if (q.i === this.i) { if (q.a) this.write(n, q.a); else if (!this.mine.s && t - q.at > 300) this.write(n, q.late); continue; } const p = this.peer(q.i), w = p?.w; if (w && w[0] === r.seed.slice(0, 6) && w[1] === n && w[2]) this.write(n, w[2]); else if (!p || p.s !== q.seat || p.z || t - p.seen > STALE ? t - q.at > 1000 : t - q.at > q.secs * 1000 + 4000) this.write(n, q.late); }
  }
  // Has the table gone on without us, or is nobody left to lead it?
  get lost() { const r = this.rd, t = now(); if (this.over || (this.ch && !this.ch.link && t - this.ch.linkAt > 8000) || t - this.led > 3000) return true; if (r && this.cur && this.cur.seed !== r.seed) { this.offAt ||= t; return t - this.offAt > 1200; } this.offAt = 0; return false; }
  got(n) { const r = this.rd; if (!r || r.log[n]) return true; if (!this.lead && this.lost) { const q = this.asked.get(n); r.log[n] = q?.a || q?.late || ' '; this.asked.delete(n); return true; } return false; }
  // How fast to play to keep up with the leader.
  pace(beat) { const h = this.leader; if (!this.rd || !h || h.me || !h.T) return 1; if (h.T.seed !== this.rd.seed) return h.T.r > this.rd.r ? 5 : 1; if (h.u[0] !== this.rd.seed.slice(0, 6)) return 1; const d = h.u[1] - beat; return d > 3 ? Math.min(14, 1 + d * 0.7) : 1; }
}
