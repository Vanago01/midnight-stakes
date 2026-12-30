// The other players as you see them: they walk, sit down, put on emotes and talk, with their name over their head.
import { clamp, damp, dampAngle, lerp, smooth, T } from './util.js';
import { floorY } from './world.js';
import { HIP_Y } from './body.js';
import { EMOTE } from './emotes.js';
import { drinkOf } from './items.js';
import { $, el, set } from './bits.js';
import { clock } from './net.js';

const MOST = 16, TALL = new Set(['champagne', 'fizz', 'martini', 'cosmo']), ease = t => t * t * (3 - 2 * t);
const SITS = new Set(['approach', 'sitting', 'seated']);

export class Friends {
  // hooks: player, crowd, W, suite() whose suite you are in, game() the live table, on.* for what the screen tells
  constructor(net, { player, crowd, W, suite, game, hears, emoted }) { Object.assign(this, { net, player, crowd, W, suite, game, hears, emoted }); this.tags = new Map(); this.box = $('mates'); }

  // Is this friend where you are?
  here(f) { return f.floor === this.W.floor && (f.floor !== 6 || (f.suite || f.i) === this.suite()); }
  seatOf(f) { const s = SITS.has(f.mode) && f.seat >= 0 ? this.W.seats[f.seat] : null; return s && Math.hypot(s.x - f.x, s.z - f.z) < 3 ? s : null; }
  // The friends who sit, or are about to sit, at this table.
  at(table) { const l = []; for (const f of this.net.friends.values()) if (this.here(f)) { const s = this.seatOf(f); if (s && s.table === table) l.push(f); } return l; }
  body(i) { return this.net.friends.get(i)?.body || null; }

  // ---------- news from the others ----------
  changed(f, was) {
    const t = clock.now(), gap = (t - (f.got || t)) / 1000; if (f.x !== was.x || f.z !== was.z) { f.got = t; if (gap > 0.02 && gap < 0.6) { f.vx = clamp((f.x - was.x) / gap, -5, 5); f.vz = clamp((f.z - was.z) / gap, -5, 5); } else f.vx = f.vz = 0; } else if (f.speed < 0.1) f.vx = f.vz = 0;
    if (f.emote[0] > was.emote[0] && EMOTE[f.emote[1]]) { const b = f.body; if (b?.p) { b.p.emote = { id: f.emote[1], t: 0 }; this.emoted?.(f, f.emote[1]); } }
    if (f.chat[0] > was.chat[0] && f.chat[1]) { f.line = { text: f.chat[1], till: t + 4200 + f.chat[1].length * 70 }; this.hears(f, f.chat[1], !!f.body?.seen); }
    if (f.body && (JSON.stringify(f.look) !== JSON.stringify(was.look) || JSON.stringify(f.worn) !== JSON.stringify(was.worn))) this.remove(f);
  }
  left(f) { this.remove(f); }
  // Everybody off the floor, before you change to another one.
  clear() { for (const f of this.net.friends.values()) this.remove(f); }

  // ---------- bodies ----------
  add(f) {
    const { crowd } = this, used = new Set(crowd.list.map(p => p.row)); let row = 255; while (used.has(row)) row--; const p = crowd.add({ look: f.look, worn: f.worn, scale: 1 }, { role: 'friend', solid: 0.24, friend: f }); p.row = row; p.timer = 1e6; p.act = 'idle'; const b = f.body = { p, f, state: 'walk', t: 0, sp: 0, off: 0 }; p.drive = (dt, close) => this.pose(b, dt, close); crowd.turn = (crowd.turn || 0) + 1;
    const s = f.mode === 'seated' ? this.seatOf(f) : null; if (s) { this.take(b, s); b.state = 'seated'; p.place(s.x, s.y, s.z, s.yaw); } else p.place(f.x, floorY(f.x, f.z), f.z, f.yaw); return b;
  }
  remove(f) {
    const b = f.body; if (!b) return; f.body = null; this.slide(b, 0); if (b.seat?.taken === 'friend') b.seat.taken = false; const l = this.home?.includes(b.p) ? this.home : this.crowd.list, i = l.indexOf(b.p); if (i >= 0) l.splice(i, 1); b.p.group.removeFromParent(); if (b.p.glass) b.p.glass = null; this.crowd.turn = (this.crowd.turn || 0) + 1; this.tag(f, null);
  }
  take(b, s) { const { p } = b; b.seat = s; p.solid = 0; if (!s.taken) s.taken = 'friend'; s.f ||= [Math.sin(s.yaw), Math.cos(s.yaw)]; p.seat = s; p.home = null; p.act = 'idle'; p.timer = 1e6; this.crowd.turn = (this.crowd.turn || 0) + 1; this.drink(b); }
  free(b) { const s = b.seat; if (!s) return; this.slide(b, 0); if (s.taken === 'friend') s.taken = false; b.seat = b.p.seat = null; b.p.solid = 0.24; b.p.glass = b.p.rest = null; this.crowd.turn = (this.crowd.turn || 0) + 1; }
  // A drink stands by the seat of the one who ordered it.
  drink(b) { const { p, f, seat: s } = b, d = s && s.kind !== 'slot' && !s.stand && drinkOf(f.drink) ? f.drink : ''; if (b.had === d + (s ? 1 : 0)) return; b.had = d + (s ? 1 : 0); p.glass = p.rest = null; if (d) { p.glass = this.crowd.glass(TALL.has(d)); p.rest = s.kind === 'lounge' ? null : this.crowd.restSpot(s); } }
  // The chair slides back to let them in, and under them again.
  slide(b, off) { const s = b.seat || b.near; if (!s?.chair || Math.abs(off - b.off) < 0.001) return; b.off = off; const f = s.f ||= [Math.sin(s.yaw), Math.cos(s.yaw)]; this.W.chairMeshes[s.chair.list === this.W.chairBase.hi ? 'hi' : 'lo'].set(s.chair.i, T(s.x - f[0] * off, s.y, s.z - f[1] * off, s.yaw)); }

  update(dt) {
    const me = this.player.pos; let n = 0; const l = [...this.net.friends.values()].filter(f => this.here(f)).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z));
    for (const f of this.net.friends.values()) if (f.body && !l.includes(f)) this.remove(f); for (const f of l) { if (++n > MOST) { this.remove(f); continue; } this.move(f.body || this.add(f), dt); }
  }
  move(b, dt) {
    const { f, p } = b, g = p.group.position, s = this.seatOf(f); b.t += dt;
    if (b.state === 'walk' && f.mode === 'approach' && s && (!s.taken || s.taken === 'friend')) { if (!b.near) { b.near = s; s.taken = 'friend'; } this.slide(b, damp(b.off, 0.4, 7, dt)); }
    else if (b.near && b.state === 'walk' && !(s === b.near)) { this.slide(b, 0); if (b.near.taken === 'friend') b.near.taken = false; b.near = null; }
    if (s && b.state === 'walk' && f.mode !== 'approach' && s.taken !== 'player') { const off = b.off; b.near = null; b.from = [g.x, g.z, g.y]; this.take(b, s); b.off = off; b.state = 'sitting'; b.t = 0; b.far = Math.hypot(g.x - s.x, g.z - s.z) > 1.6; if (b.far) { b.state = 'seated'; this.slide(b, 0); } }
    if (b.seat && s !== b.seat && b.state !== 'standing') { b.state = 'standing'; b.t = 0; p.seat = null; p.glass = p.rest = null; this.crowd.turn++; }
    p.fresh = true;
    if (b.state === 'sitting') { const t = b.seat, q = Math.min(1, b.t / 0.95), a = ease(clamp(q / 0.55, 0, 1)), c = ease(clamp((q - 0.4) / 0.6, 0, 1)), off = t.chair ? 0.4 * (1 - c) : 0; p.place(lerp(b.from[0], t.x - t.f[0] * off, a), t.y, lerp(b.from[1], t.z - t.f[1] * off, a), dampAngle(p.group.rotation.y, t.yaw, 12, dt)); this.slide(b, off); if (q >= 1) b.state = 'seated'; b.sp = p.speed = 0; return; }
    if (b.state === 'seated') { const t = b.seat; if (!t.taken) t.taken = 'friend'; p.place(t.x, t.y, t.z, t.yaw); b.sp = p.speed = 0; this.drink(b); return; }
    if (b.state === 'standing') { const t = b.seat, q = clamp((b.t - 0.1) / 0.9, 0, 1), a = ease(clamp((q - 0.35) / 0.65, 0, 1)), off = t.chair ? 0.4 * ease(clamp(q / 0.5, 0, 1)) : 0; p.place(lerp(t.x - t.f[0] * off, f.x, a), t.y, lerp(t.z - t.f[1] * off, f.z, a), p.group.rotation.y); this.slide(b, q < 0.75 ? off : off * (1 - (q - 0.75) / 0.25)); if (q >= 1) { this.free(b); b.state = 'walk'; } return; }
    // on their feet: towards where they were last seen, a little ahead of it while they keep walking
    const age = (clock.now() - (f.got || 0)) / 1000, late = f.speed > 0.2 ? Math.min(0.12, age) * clamp(1 - (age - 0.25) * 6, 0, 1) : 0, x = f.x + (f.vx || 0) * late, z = f.z + (f.vz || 0) * late, d = Math.hypot(x - g.x, z - g.z), ox = g.x, oz = g.z; if (d > 4.5) { g.x = x; g.z = z; } else { const k = 1 - Math.exp(-(d > 1.4 ? 5 : 9) * dt), m = Math.min(d * k, 5.2 * dt); if (d > 1e-4) { g.x += (x - g.x) / d * m; g.z += (z - g.z) / d * m; } }
    g.y = damp(g.y, floorY(g.x, g.z), 16, dt); const v = d > 4.5 ? 0 : Math.hypot(g.x - ox, g.z - oz) / Math.max(dt, 1e-3); b.sp = p.speed = damp(b.sp, v, 12, dt); p.group.rotation.y = dampAngle(p.group.rotation.y, f.yaw, 13, dt);
  }
  // Called by the crowd, less often for people far away.
  pose(b, dt, close) {
    const { p } = b, c = this.crowd; if (p.seat) { if (p.emote && EMOTE[p.emote.id]?.feet) p.emote = null; return c.sitter(p, dt, close); }
    const go = p.speed > 0.14; p.handRate = 14; if (go) p.walk(p.speed, dt); else p.stand(); const pp = this.player.pos; if (close < 3.2 && !go) c.lookAt(p, pp.x, pp.y + 1.55, pp.z, 0.8); else { p.tgt.hyaw *= 0.9; p.tgt.hp = 0; }
    if (p.emote && go && EMOTE[p.emote.id].feet) p.emote = null; if (p.emote) c.acting(p, dt, false); p.apply(dt, go ? 17 : 9);
  }

  // ---------- names and what they say ----------
  tag(f, on) { let t = this.tags.get(f.i); if (!on) { if (t) { t.remove(); this.tags.delete(f.i); } return null; } if (!t) { t = el('span', '', el('q'), el('strong'), el('i')); this.tags.set(f.i, t); this.box.append(t); } return t; }
  names(cam, off) {
    const live = this.game(), t = clock.now(), at = this.v ||= this.player.pos.clone(), eye = cam.position; this.box.hidden = !!off; if (off) return;
    for (const f of this.net.friends.values()) {
      const p = f.body?.p, g = p?.group.position; if (f.body) f.body.seen = false; if (!p || !p.group.visible) { this.tag(f, null); continue; }
      const d = Math.hypot(g.x - eye.x, g.z - eye.z), says = f.line && t < f.line.till ? f.line.text : '', plate = live?.human && live.table === p.seat?.table; if (d > 24 || (plate && !says)) { this.tag(f, null); continue; }
      at.set(g.x, g.y + (1.99 - (HIP_Y - p.cur.hy)) * p.scale, g.z).project(cam); if (at.z > 1 || Math.abs(at.x) > 1.05 || Math.abs(at.y) > 1.15) { this.tag(f, null); continue; }
      const e = this.tag(f, true), [q, s, i] = e.children; f.body.seen = true; q.hidden = !says; set(q, says); s.hidden = i.hidden = !!plate; set(s, f.name); set(i, f.away ? 'Away' : 'Player'); const k = clamp(1.16 - d * 0.03, 0.6, 1.08), x = clamp((at.x + 1) / 2 * innerWidth, 70, innerWidth - 70), y = Math.max((1 - at.y) / 2 * innerHeight, says ? 96 : 44); e.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k.toFixed(3)})`; e.style.opacity = smooth(24, 19, d).toFixed(2);
    }
  }
}
