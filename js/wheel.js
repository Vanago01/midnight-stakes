// The big prize wheel: stepping up to it, spinning it and what you win.
import * as THREE from 'three';
import { TAU, clamp, damp, smooth } from './util.js';
import { PRIZES } from './rules.js';
import { BY_ID } from './items.js';
import { Puffs } from './fx.js';
import { fmt } from './save.js';
import { keyed } from './keys.js';

const $ = id => document.getElementById(id), CX = 30, CZ = -43.3, HUB = 3.15, SPOT = { x: 29.0, z: -38.35 }, still = matchMedia('(prefers-reduced-motion: reduce)').matches, TIME = still ? 1.4 : 7.6;
const COLOURS = ['#ffd98a', '#ff5a7a', '#7fc4e8', '#8fe0a8', '#d79bff'].map(c => new THREE.Color(c));
export const clock = ms => { const s = Math.ceil(ms / 1000), p = v => String(v).padStart(2, '0'); return `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };

export class PrizeWheel {
  constructor({ player, purse, scene, camera, W, say, tell }) {
    Object.assign(this, { player, purse, W, say, tell, cam: camera }); this.on = false; this.g = W.wheel; this.el = $('wheel'); this.bits = new Puffs(scene, 170, true); this.t = 0; this.joy = 0; this.v = new THREE.Vector3(); player.wheel = this;
    $('wheel-prizes').replaceChildren(...PRIZES.map((p, i) => { const l = document.createElement('li'), c = document.createElement('i'), t = document.createElement('span'), b = document.createElement('b'); l.dataset.i = i; c.style.background = p.col; t.textContent = p.name; b.textContent = p.pct + '%'; l.append(c, t, b); return l; }));
    $('wheel-spin').onclick = e => { if (e.detail) e.currentTarget.blur(); this.spin(); }; $('wheel-done').onclick = () => this.close(); keyed($('wheel-spin'), 'Space'); keyed($('wheel-done'), 'Escape');
  }
  near() { const p = this.player.pos; return this.player.mode === 'walk' && Math.abs(p.x - CX) < 5 && p.z < -36.6 && p.z > -45; }
  // How long until the next spin, as text; empty when you can spin now.
  get wait() { const w = this.purse.wheelWait(); return w ? clock(w) : ''; }
  open() {
    const p = this.player; this.on = true; p.mode = 'wheel'; p.vel.set(0, 0); p.speed = 0; p.keys.clear(); p.pos.set(SPOT.x, 0, SPOT.z); p.yaw = Math.PI - .3; p.group.rotation.y = p.yaw; p.p.setHead(true); p.group.visible = true; this.swing = 0; this.result = ''; this.mark(-1);
    this.from = p.cam.position.clone(); this.ease = 0; document.body.classList.add('studio'); this.el.hidden = false; $('toast').hidden = true; document.exitPointerLock?.(); this.label(); ($('wheel-spin').disabled ? $('wheel-done') : $('wheel-spin')).focus({ preventScroll: true });
  }
  close() { if (!this.on) return; if (this.run) this.land(true); this.on = false; this.el.hidden = true; document.body.classList.remove('studio'); const p = this.player; p.mode = 'walk'; p.camYaw = p.yaw; p.camPitch = -.05; p.curDist = 2.4; this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); document.activeElement?.blur(); }
  mark(i) { for (const l of $('wheel-prizes').children) l.classList.toggle('won', +l.dataset.i === i); }
  label() {
    const wait = this.wait, free = this.purse.d.free.spin, set = (e, t) => { if (e.textContent !== t) e.textContent = t; }, b = $('wheel-spin'); b.disabled = !!this.run || !!wait; set($('wheel-go'), this.run ? 'Spinning' : wait ? 'Come back later' : 'Spin the wheel');
    set($('wheel-when'), this.run ? 'Good luck.' : wait ? `Next spin in ${wait}` : free ? 'Your free welcome spin is ready.' : 'Your daily spin is ready.'); set($('wheel-result'), this.result);
  }
  // The prize is drawn and saved first. The wheel is then turned so the pointer stops on exactly that point.
  spin() {
    if (this.run) return; const w = this.purse.spinWheel(); if (!w) return this.label(); const now = this.g.rotation.z % TAU, i = w.i; let lo = 0; for (let k = 0; k < i; k++) lo += PRIZES[k].pct / 100; const hi = lo + PRIZES[i].pct / 100, at = clamp(w.at, lo + .0025, hi - .0025);
    let turn = (at * TAU - now) % TAU; if (turn > 0) turn -= TAU; this.run = { t: 0, a: now, turn: turn - TAU * (still ? 1 : 6), i }; this.swing = 1; this.result = ''; this.mark(-1); this.W.wheelFast = true; this.label();
  }
  land(quick) {
    const r = this.run; this.run = null; this.W.wheelFast = false; this.g.rotation.z = r.a + r.turn; const w = this.purse.collect(), p = PRIZES[r.i]; this.result = w.text; this.mark(r.i); this.label(); this.joy = 2.6; if (quick) this.say(w.text); else this.play?.(p.pct <= 8 ? 'bigwin' : 'win', 1.6); if (!quick) this.burst(p.id === 'jackpot' ? 170 : p.pct <= 8 ? 90 : 45); this.tell('wheel', { prize: p.id });
  }
  burst(n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 1 + Math.random() * 2.6; this.bits.emit(CX + Math.cos(a) * 2.3, HUB + Math.sin(a) * 2.3, CZ + 0.4, Math.cos(a) * s, Math.sin(a) * s + 1.4, 1 + Math.random() * 2.4, 1.4 + Math.random() * 1.2, .12, .05, COLOURS[i % 5], 1.5); } }
  // Runs every frame, also when nobody is at the wheel.
  update(dt, height) {
    const r = this.run; if (r) { r.t += dt; const k = clamp(r.t / TIME, 0, 1); this.g.rotation.z = r.a + r.turn * (1 - (1 - k) ** 3.2); const peg = Math.floor(this.g.rotation.z / TAU * 48); if (peg !== this.peg) { this.peg = peg; this.play?.('peg', 1.6); } if (k >= 1) this.land(); }
    this.joy -= dt; this.bits.u.h.value = height; this.bits.update(dt, .7, -2.4, .25); if (this.on && (this.t += dt) > .25) { this.t = 0; this.label(); }
  }
  pose(dt) {
    const p = this.player, P = p.p, r = this.run; P.stand(); P.handRate = 11; P.tgt.hyaw = -.12; P.tgt.hp = -.3; p.held?.pose(dt);
    if (r && r.t < 1) { const k = r.t, up = smooth(0, .3, k), down = smooth(.36, .62, k); P.arm(-1, -.28 - down * .12, 1.72 * up + .9 * (1 - up) - down * .75, .3 + up * .14, [.1, 1 - down * 1.5, .5], [0, 0, 1], [-1, -.4, -.2]); P.tgt.lean = .1 * down; }
    else if (this.joy > 0 && this.result) { const u = smooth(2.6, 2.3, this.joy) * smooth(0, .4, this.joy); if (u > .05) P.arm(-1, -.3, 1.0 + .82 * u + Math.sin(this.joy * 13) * .03, .16, [0, 1, .15], [0, 0, 1], [-1, -.4, .1]); }
    P.group.rotation.y = p.yaw; P.apply(dt, 9);
  }
  // Stand back so the whole wheel fits in the part of the screen the panel leaves free.
  camera(dt) {
    const c = this.cam, W = innerWidth, H = innerHeight, wide = W > 820, pw = wide ? Math.min(460, W * .46) : 0, ph = wide ? 0 : H * .56, half = 2.95, d = 7.9, room = Math.min((H - ph) / H, (W - pw) / H); this.ease = Math.min(1, (this.ease || 0) + dt / (still ? .01 : .9)); const e = smooth(0, 1, this.ease);
    this.v.set(CX - .35, 2.5, CZ + d); c.position.copy(this.from).lerp(this.v, e); c.lookAt(CX - (wide ? .2 : 0), HUB - .12, CZ); c.fov = damp(c.fov, clamp(2 * Math.atan(half / d / room) * 180 / Math.PI, 30, 92), 6, dt); if (e >= 1) c.fov = clamp(2 * Math.atan(half / d / room) * 180 / Math.PI, 30, 92); c.setViewOffset(W, H, pw / 2 * e, ph / 2 * e, W, H);
  }
  prizeName(i, item) { return item ? BY_ID[item].name : PRIZES[i].chips ? fmt(PRIZES[i].chips) + ' chips' : PRIZES[i].name; }
}
