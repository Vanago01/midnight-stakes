// Playing together with nothing but a link: no account and no server of our own.
// The browsers of the players are linked straight to each other (WebRTC). One of them keeps the house: it passes on what everybody sends.
// When that player leaves, another one takes the house over. The PeerJS service only helps the browsers find each other.
// openRoom() gives the same kind of room as the one of claude.ai, so the rest of the game does not know the difference.

import { hash } from './net.js';

const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/+esm', ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const SLOTS = [0, 1, 2], FULL = 16, BIG = 4096, KNOCK = 9000, QUIET = 8000, HOUSES = 9;
const wait = ms => new Promise(r => setTimeout(r, ms)), id = (n = 20) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijklmnopqrstuvwxyz234567'[b % 32]).join('');
const isName = r => typeof r === 'string' && /^[a-z0-9_.-]{0,48}$/.test(r), isObj = o => !!o && typeof o === 'object' && !Array.isArray(o), KEY = /^[A-Za-z]\w{0,15}$/;
const read = s => { if (typeof s !== 'string' || s.length > 60000) return null; try { const m = JSON.parse(s); return isObj(m) ? m : null; } catch { return null; } };
// What somebody has told the others, with a change to it. null takes a thing away.
const mix = (old, patch) => { const o = { ...old }; for (const k in patch) if (KEY.test(k)) { if (patch[k] === null) delete o[k]; else o[k] = patch[k]; } return o; };

// The casino in the link: midnight-stakes/#name. Without a name everybody comes to the same one.
export const casino = () => { const n = decodeURIComponent(location.hash.slice(1)).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28); return n || 'main'; };
export const address = name => location.origin + location.pathname.replace(/index\.html$/, '') + (name && name !== 'main' ? '#' + name : '');

// ---------- the house: who is in which room, and passing on what they say ----------
export class House {
  constructor() { this.people = new Map(); this.rooms = new Map(); }
  add(who, send) { this.people.set(who, { send, rooms: new Set(), left: 240, at: performance.now(), seen: performance.now() }); }
  tell(r, but, m) { const s = JSON.stringify(m); for (const k of this.rooms.get(r)?.keys() || []) if (k !== but) this.people.get(k)?.send(s); }
  out(who, r) { const m = this.rooms.get(r); if (!m?.delete(who)) return; this.people.get(who)?.rooms.delete(r); if (m.size) this.tell(r, who, { t: 'x', r, i: who }); else this.rooms.delete(r); }
  drop(who) { const p = this.people.get(who); if (!p) return; for (const r of [...p.rooms]) this.out(who, r); this.people.delete(who); }
  // False: this one sends far too much or makes no sense, and has to go.
  hear(who, m) {
    const p = this.people.get(who); if (!p) return false; const t = performance.now(); p.left = Math.min(240, p.left + (t - p.at) * 0.08); p.at = p.seen = t; if (--p.left < 0) return false; if (!m) return false; if (m.t === '?') { p.send('{"t":"!"}'); return true; } if (!isName(m.r)) return false;
    if (m.t === 'out') { this.out(who, m.r); return true; } if ((m.t !== 'in' && m.t !== 'p') || !isObj(m.d)) return false; let room = this.rooms.get(m.r); const had = room?.get(who); if (m.t === 'p' && !had) return true;
    const d = mix(m.t === 'in' ? {} : had, m.d); if (JSON.stringify(d).length > BIG) return true; if (m.t === 'p') { room.set(who, d); this.tell(m.r, who, { t: 'p', r: m.r, i: who, d: m.d }); return true; }
    if (p.rooms.size >= 24 && !had) return true; if (!room) this.rooms.set(m.r, room = new Map()); room.set(who, d); p.rooms.add(m.r); this.tell(m.r, who, { t: 'in', r: m.r, i: who, d });
    // Who is there already, in pieces that fit through.
    let l = [], n = 0; for (const [i, o] of room) { if (i === who) continue; const k = JSON.stringify(o).length; if (n + k > 12000 && l.length) { p.send(JSON.stringify({ t: 'all', r: m.r, l, more: 1 })); l = []; n = 0; } l.push([i, o]); n += k; } p.send(JSON.stringify({ t: 'all', r: m.r, l })); return true;
  }
}

// ---------- one room, as the game sees it ----------
class Room {
  constructor(line, name) { this.line = line; this.name = name; this.mine = {}; this.peers = new Map(); this.parts = []; this.heard = false; this.subs = new Set(); this.cons = new Set(); this.open = true; }
  connected() { return this.line.up; }
  onPeers(f) { this.subs.add(f); if (this.heard) setTimeout(() => this.subs.has(f) && f({ peers: [...this.peers.values()] }), 0); return () => this.subs.delete(f); }
  onConnection(f) { this.cons.add(f); setTimeout(() => this.cons.has(f) && f(this.line.up), 0); return () => this.cons.delete(f); }
  show() { if (this.heard) for (const f of [...this.subs]) f({ peers: [...this.peers.values()] }); }
  person(i, d) { return { peer: i, kind: 'viewer', isMe: false, sameTab: false, presence: d }; }
  // While the line is down this is kept, and goes out in one piece when it is back.
  async presence(patch) { const d = mix(this.mine, patch); if (JSON.stringify(d).length > BIG) throw Object.assign(new Error('too much at once'), { code: 'invalid_argument' }); this.mine = d; if (this.line.up) this.line.send({ t: 'p', r: this.name, d: patch }); }
  async join(name) { if (!isName(name) || !name) throw Object.assign(new Error(name), { code: 'invalid_argument' }); return this.line.room(name); }
  async leave() { this.open = false; this.subs.clear(); this.cons.clear(); this.line.rooms.delete(this.name); if (this.line.up) this.line.send({ t: 'out', r: this.name }); }
  got(m) {
    if (m.t === 'all') { if (!Array.isArray(m.l)) return; this.parts.push(...m.l); if (m.more) return; const now = new Map(); for (const e of this.parts) if (Array.isArray(e) && typeof e[0] === 'string' && isObj(e[1])) now.set(e[0], this.person(e[0], e[1])); this.parts = [];
      // After a new house the others come back one by one. Those who are not back yet keep their place for a moment.
      const names = new Set([...now.values()].map(p => p.presence.i)), late = [...this.peers.values()].filter(p => p.presence.i && !names.has(p.presence.i)); for (const p of late) { const k = '~' + p.presence.i; now.set(k, { ...p, peer: k }); } if (late.length) setTimeout(() => { let any = false; for (const p of late) any = this.peers.delete('~' + p.presence.i) || any; if (any && this.open) this.show(); }, 4500); this.peers = now; this.heard = true; }
    else if (typeof m.i !== 'string') return; else if (m.t === 'in' && isObj(m.d)) { this.peers.set(m.i, this.person(m.i, m.d)); if (m.d.i) this.peers.delete('~' + m.d.i); } else if (m.t === 'p' && isObj(m.d)) { const p = this.peers.get(m.i); if (!p) return; this.peers.set(m.i, this.person(m.i, mix(p.presence, m.d))); } else if (m.t === 'x') this.peers.delete(m.i); else return; this.show();
  }
}

// ---------- the line to the house, or the house itself ----------
class Line {
  // say: '' all is well, 'offline' nobody can be found, 'blocked' somebody is there but this network lets nothing through
  constructor(Peer, name, say) { this.Peer = Peer; this.first = name; this.name = name; this.say = say; this.rooms = new Map(); this.up = false; this.house = null; this.conn = null; this.peer = null; this.heard = 0; this.tries = 0; this.turn = 0; }
  room(name) { let r = this.rooms.get(name); if (!r) { this.rooms.set(name, r = new Room(this, name)); if (this.up) this.send({ t: 'in', r: name, d: r.mine }); } return r; }
  send(m) { if (this.house) { const w = this.me, h = this.house; queueMicrotask(() => h === this.house && h.hear(w, m)); } else if (this.conn?.open) { try { this.conn.send(JSON.stringify(m)); } catch { /* it closes by itself */ } } }
  got(m) { if (!m) return; this.heard = performance.now(); if (m.t === '!') return; if (m.t === 'bye') return this.lost(true); this.rooms.get(m.r)?.got(m); }
  set(up) { if (this.up === up) return; this.up = up; if (up) for (const r of this.rooms.values()) this.send({ t: 'in', r: r.name, d: r.mine }); for (const r of this.rooms.values()) for (const f of [...r.cons]) f(up); }
  slot(s, name = this.name) { return `midnight-stakes-1${hash(location.host + location.pathname.replace(/index\.html$/, '')).toString(36)}-${name}-${s}`; }

  // A way in to the service that brings browsers together.
  peerOf(name) { return new Promise((yes, no) => { const p = new this.Peer(name, { debug: 0, config: { iceServers: ICE } }), end = e => { clearTimeout(t); p.off('error', end); p.destroy(); no(e); }, t = setTimeout(() => end(new Error('slow')), 12000); p.on('error', end); p.on('open', () => { clearTimeout(t); p.off('error', end); p.on('error', () => {}); yes(p); }); }); }
  // Is there a house behind this door? It gives the line, or 'nobody', 'silent', 'blocked' or 'full'.
  knock(peer, to) {
    return new Promise(done => {
      const c = peer.connect(to, { serialization: 'raw', reliable: true, metadata: { v: 1 } }); let over = false; const end = r => { if (over) return; over = true; clearTimeout(t); peer.off('error', bad); if (r !== c) { try { c.close(); } catch { /* never opened */ } } done(r); };
      const bad = e => { if (e.type === 'peer-unavailable' && String(e.message).endsWith(to)) end('nobody'); }, t = setTimeout(() => end(c.peerConnection?.remoteDescription ? 'blocked' : 'silent'), KNOCK); peer.on('error', bad);
      c.on('data', d => { const m = read(d); if (over) return; if (m?.t === 'hi') end(c); else if (m?.t === 'full') end('full'); }); c.on('close', () => end('silent')); c.on('iceStateChanged', s => { if (s === 'failed') end('blocked'); });
    });
  }

  // Finds the house, or becomes it.
  async seek(gone) {
    const turn = ++this.turn, old = () => turn !== this.turn; this.shut(); if (gone) await wait(300 + Math.random() * 700); // The old house has to be gone first.
    while (!old()) {
      let peer = null, why = 'offline'; try {
        peer = await this.peerOf('mstk-' + id()); if (old()) return void peer.destroy(); const doors = SLOTS.map(s => this.knock(peer, this.slot(s))), said = []; let line = null; for (const d of doors) { const r = await d; if (typeof r === 'object') { if (line || old()) r.close(); else line = r; } said.push(r); if (line) break; }
        if (line) doors.slice(said.length).forEach(d => d.then(r => typeof r === 'object' && r.close())); if (old()) { line?.close(); return void peer.destroy(); }
        if (line) { this.enter(peer, line); this.tries = 0; return; }
        if (said.includes('full')) { peer.destroy(); const m = /^(.*?)(?:-(\d))?$/.exec(this.name), n = +(m[2] || 1) + 1; this.name = n > HOUSES ? this.first : `${m[1]}-${n}`; if (n > HOUSES) await wait(20000); continue; }
        if (said.includes('blocked')) why = 'blocked'; else { peer.destroy(); peer = null; const free = SLOTS.find(s => said[s] === 'nobody'); if (free !== undefined) { try { const own = await this.peerOf(this.slot(free)); if (old()) return void own.destroy(); this.keep(own, free); this.tries = 0; return; } catch (e) { if (e.type === 'unavailable-id') { await wait(150 + Math.random() * 500); continue; } throw e; } } }
      } catch { /* the service cannot be reached */ }
      peer?.destroy(); if (old()) return; this.say(why); await wait(Math.min(60000, 800 * 1.7 ** this.tries++) * (0.8 + Math.random() * 0.4));
    }
  }
  enter(peer, c) {
    this.peer = peer; this.conn = c; this.heard = performance.now(); c.off('data'); c.on('data', d => this.conn === c && this.got(read(d))); c.on('close', () => this.conn === c && this.lost(true)); c.on('error', () => {});
    // The finding is done: the service is not needed any more.
    setTimeout(() => { if (this.peer === peer && !peer.destroyed) peer.disconnect(); }, 6000); this.say(''); this.set(true);
  }
  keep(peer, s) {
    const h = this.house = new House(), me = this.me = 'house' + id(6); this.peer = peer; this.at = s; h.add(me, t => queueMicrotask(() => this.house === h && this.got(read(t))));
    peer.on('connection', c => {
      const who = c.peer; c.on('open', () => { if (this.house !== h) return void c.close(); if (h.people.size >= FULL) { c.send('{"t":"full"}'); setTimeout(() => c.close(), 1500); return; } h.drop(who); h.add(who, t => { if (!c.open) return; if (c.dataChannel?.bufferedAmount > 2e6) return void c.close(); try { c.send(t); } catch { /* it closes by itself */ } }); h.people.get(who).c = c; c.send('{"t":"hi"}'); });
      c.on('data', d => { if (this.house === h && h.people.get(who)?.c === c && !h.hear(who, read(d))) { h.drop(who); c.close(); } }); const gone = () => { if (h.people.get(who)?.c === c) h.drop(who); }; c.on('close', gone); c.on('error', gone);
    });
    // The service lost us: new players could not find the house.
    let again = 0; peer.on('disconnected', () => { if (this.house !== h || peer.destroyed || again) return; again = setTimeout(() => { again = 0; if (this.house === h && !peer.destroyed && peer.disconnected) { try { peer.reconnect(); } catch { this.lost(); } } }, 3000); }); peer.on('error', e => { if (this.house === h && e.type === 'unavailable-id') this.lost(); });
    this.say(''); this.set(true);
  }
  shut() { const h = this.house, p = this.peer, c = this.conn; this.house = this.peer = this.conn = null; if (h) for (const q of h.people.values()) if (q.c) { try { q.c.send('{"t":"bye"}'); } catch { /* gone already */ } } this.set(false); if (c) { try { c.close(); } catch { /* closed */ } } if (p) { p.disconnect(); setTimeout(() => p.destroy(), 250); } }
  lost(gone) { if (!this.stopped) this.seek(gone); }
  // Every two seconds: are the others still there?
  beat() {
    const t = performance.now(), slept = this.last && t - this.last > 20000; this.last = t; if (slept && this.up) return this.lost();
    if (this.house) { const h = this.house; h.people.get(this.me).seen = t; for (const [k, p] of [...h.people]) if (p.c && t - p.seen > QUIET + 3000) { h.drop(k); p.c.close(); } if (this.at > 0 && !(++this.n % 8)) this.look(h); }
    else if (this.conn) { if (t - this.heard > QUIET) return this.lost(); this.send({ t: '?' }); }
  }
  // Two houses with the same name can only happen for a moment: the one at the later door gives way.
  async look(h) { if (this.looking) return; this.looking = true; try { const p = this.peer; for (let s = 0; s < this.at; s++) { const r = await this.knock(p, this.slot(s)); if (typeof r === 'object') { r.close(); if (this.house === h) this.lost(); break; } } } catch { /* next time */ } this.looking = false; }
}
Line.prototype.n = 0;

// The room the whole casino is in. It comes as soon as there is a line; until then tell() says why not.
export async function openRoom(tell = () => {}) {
  let Peer; for (let n = 0; !Peer; n++) { try { const m = await import(LIB + (n ? '?' + n : '')); Peer = m.Peer || m.default?.Peer; } catch { tell('offline'); await wait(Math.min(60000, 5000 * 2 ** n)); } }
  const line = new Line(Peer, casino(), tell), room = line.room(''); setInterval(() => line.beat(), 2000); addEventListener('pagehide', () => { line.stopped = true; line.turn++; const p = line.peer; line.shut(); p?.destroy(); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); }); addEventListener('hashchange', () => location.reload());
  await new Promise(r => { const f = up => { if (up) { room.cons.delete(f); r(); } }; room.cons.add(f); line.seek(); }); room.link = () => address(line.name); room.line = line; return room;
}
