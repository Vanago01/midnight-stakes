// Drinks, cigarettes, cigars and lighters: ordering, holding, sipping and smoking. Purely for show; nothing here touches the odds.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, damp, lathe, box, cyl } from './util.js';
import { HIP_Y, armFrame } from './body.js';
import { makeItem } from './dress.js';
import { Puffs } from './fx.js';
import { BY_ID, drinkOf, smokeOf } from './items.js';
import { fmt } from './save.js';
import { strip } from './places.js';

const std = (c, r = .4, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
const wet = (c, e = c, k = .35) => std(c, .05, 0, { emissive: e, emissiveIntensity: k });
const HIGHBALL = [[0, .004], [.0305, .004], [.0335, .135], [.0352, .135], [.0325, 0], [0, 0]], CONE = [[0, 0], [.037, 0], [.037, .003], [.005, .007], [.0036, .012], [.0036, .086], [.007, .094], [.055, .152], [.0565, .152], [.008, .0915]];
// glass outline, liquid colour, the inside of the glass as [radius, height] from bottom to full, where the hand grips
const KIT = {
  water: { glass: HIGHBALL, wet: wet('#bcd9e6', '#5f8291', .22), clear: .5, in: [[.03, .008], [.0328, .112]], grip: .065, ice: 3, lemon: 1 }, fizz: { glass: HIGHBALL, wet: wet('#2036c8', '#2a48ff', .9), in: [[.03, .008], [.0328, .116]], grip: .065, ice: 2, straw: '#e8b34e', slice: '#f0902c' },
  beer: { glass: [[0, .006], [.031, .006], [.0385, .148], [.0402, .148], [.0335, 0], [0, 0]], wet: wet('#d98a14', '#a85c06', .55), in: [[.0305, .008], [.0375, .124]], grip: .07, foam: 1 }, whiskey: { glass: [[0, .006], [.034, .006], [.037, .09], [.0392, .09], [.0368, 0], [0, 0]], wet: wet('#b4580f', '#7a3200', .5), in: [[.0332, .009], [.0348, .05]], grip: .045, ice: 1 },
  martini: { glass: CONE, wet: wet('#e9efdc', '#8d9678', .25), clear: .62, in: [[.004, .0965], [.047, .1435]], grip: .055, olives: 1 }, cosmo: { glass: CONE, wet: wet('#d8274c', '#a00a2c', .5), in: [[.004, .0965], [.047, .1435]], grip: .055, twist: '#f0902c' },
  champagne: { glass: [[0, 0], [.032, 0], [.032, .003], [.004, .007], [.004, .09], [.022, .12], [.026, .17], [.022, .23], [.0235, .23], [.028, .17], [.024, .118], [.006, .088]], wet: wet('#e8c25a', '#8a6212', .5), in: [[.003, .098], [.021, .122], [.0246, .17], [.0226, .206]], grip: .06 }, coffee: { cup: 1, wet: std('#2a1408', .15), in: [[.026, .012], [.0372, .052]], grip: .035 },
};
export function drinkModel(id, M) {
  const k = KIT[id], g = new THREE.Group(), add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.rotation.set(rx, ry, rz); g.add(e); return e; }, r = y => { let i = 0; while (i < k.in.length - 2 && k.in[i + 1][1] < y) i++; const [a, b] = [k.in[i], k.in[i + 1]]; return lerp(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1]), 0, 1)); };
  if (k.clear) { k.wet.transparent = true; k.wet.opacity = k.clear; k.wet.depthWrite = false; } const liquid = add(new THREE.BufferGeometry(), k.wet), float = new THREE.Group(); g.add(float); liquid.renderOrder = 1; const top = k.in.at(-1)[1], low = k.in[0][1], fl = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.rotation.set(rx, ry, rz); float.add(e); return e; };
  if (k.cup) { const w = std('#f4efe6', .18), go = std('#e0ae52', .25, 1); add(lathe([[0, .003], [.03, .003], [.068, .013], [.07, .015], [.032, .001], [0, 0]], 36), w); add(lathe([[0, .008], [.024, .008], [.026, .012], [.038, .062], [.0402, .062], [.029, .009], [.024, .004], [0, .004]], 36), w); add(new THREE.TorusGeometry(.0395, .0009, 6, 40), go, 0, .062, 0, Math.PI / 2); add(new THREE.TorusGeometry(.014, .0034, 8, 20, 4), w, .043, .036, 0, 0, 0, -2); }
  else { const e = add(lathe(k.glass, 30), M.glass); e.renderOrder = 2; }
  const iceM = std('#eaf6ff', .08, 0, { transparent: true, opacity: .5, depthWrite: false }); for (let i = 0; i < (k.ice || 0); i++) { const s = k.ice === 1 ? .036 : .023, a = i * 2.3; fl(box(s, s, s), iceM, k.ice === 1 ? 0 : Math.cos(a) * .011, -s * (.3 + i * .5), k.ice === 1 ? 0 : Math.sin(a) * .011, a * .3, a, .2); }
  if (k.foam) { const f = std('#fff6e2', .9); fl(lathe([[0, 0], [.037, 0], [.0382, .016], [.03, .022], [0, .023]], 26), f, 0, -.001, 0); }
  if (k.lemon || k.slice) add(cyl(.02, .02, .0035, 24), std(k.slice || '#f2d53c', .5), .033, .138, 0, Math.PI / 2, .3, 0); if (k.straw) add(cyl(.0022, .0022, .19, 8), std(k.straw, .25, 1), -.009, .105, .004, .06, 0, .13);
  if (k.olives) { add(cyl(.0008, .0008, .1, 6), std('#e0ae52', .2, 1), .012, .15, 0, 0, 0, -1.05); for (const q of [-.008, .012]) add(new THREE.SphereGeometry(.0075, 14, 10), std('#7d8a35', .35), .006 + q, .1455 + q * .56, 0); }
  if (k.twist) { const pts = []; for (let i = 0; i <= 24; i++) pts.push(new THREE.Vector3(.044 + Math.cos(i * .7) * .006, .15 - i * .0016, Math.sin(i * .7) * .006)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .0017, 5), std(k.twist, .5)); }
  const level = l => { const yl = lerp(low, top, clamp(l, 0, 1)), pts = [[0, low], [r(low), low]]; for (const [, y] of k.in) if (y > low && y < yl) pts.push([r(y), y]); pts.push([r(yl), yl], [0, yl + .0002]); liquid.geometry.dispose(); liquid.geometry = lathe(pts, 26); liquid.visible = l > .015; float.position.y = Math.max(yl, low + (k.ice === 1 ? .02 : .03)); float.visible = !k.foam || l > .015; };
  for (const c of g.children) if (c.isMesh) c.castShadow = c !== liquid; level(1); return { g, level, grip: k.grip, steam: k.cup };
}
function smokeModel(id) {
  const big = id === 'cigar', R = big ? .0078 : .004, L = big ? .125 : .058, F = big ? .012 : .026, g = new THREE.Group(), side = std(big ? '#4a2712' : '#f4f1ea', .85), ash = std('#8f8b86', 1), ember = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .35, .05) });
  const seg = (h, m, r = R) => { const e = new THREE.Mesh(cyl(r, r, h, 14).translate(0, h / 2, 0), m); e.castShadow = true; g.add(e); return e; }; const tail = seg(F, std(big ? '#3a1d0c' : '#c9853f', .8)); if (big) { const b = seg(.012, std('#d9a741', .25, 1), R * 1.05); b.position.y = .026; } const body = seg(1, side), glow = seg(.0022, ember, R * .98), tip = seg(.005, ash, R * .97);
  const set = (left, lit) => { const l = Math.max(.004, L * left); body.position.y = F; body.scale.y = l; glow.position.y = F + l; tip.position.y = F + l + .0018; glow.visible = tip.visible = lit; g.userData.len = F + l + (lit ? .006 : 0); }; set(1, false); void tail; return { g, set, ember, big };
}

const Q2 = Math.SQRT1_2, Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Quaternion(), GREY = new THREE.Color(.62, .6, .58), FLAME = new THREE.Color(1, .42, .06), FLAME2 = new THREE.Color(.5, .55, 1);
const tone = (a, b, c) => new THREE.Vector3(a, b, c);
export class Held {
  constructor({ scene, player, purse, crowd, M, say }) {
    Object.assign(this, { scene, player, purse, crowd, M, say }); player.held = this; this.smoke = new Puffs(scene, 220, false); this.fire = new Puffs(scene, 40, 'fire'); this.act = null; this.h = 1; this.c = { p: new THREE.Vector3(), q: new THREE.Quaternion(), on: false }; this.wait = null; this.puff = 0; this.out = 0;
    const g = this.tray = new THREE.Group(); g.add(new THREE.Mesh(lathe([[0, .006], [.036, .006], [.044, .026], [.058, .028], [.06, .024], [.054, 0], [0, 0]], 40), std('#2a2024', .06, .3)), new THREE.Mesh(lathe([[.0592, .022], [.0608, .025], [.0585, .0285]], 40), std('#e0ae52', .22, 1))); const a = new THREE.Mesh(cyl(.034, .034, .002, 24), std('#6d6863', 1)); a.position.y = .007; g.add(a); g.visible = false; scene.add(g); this.sync();
  }
  get d() { return this.purse.d; }
  // Build whatever the save says you are holding.
  sync() {
    const d = this.d, id = d.drink?.id; if (this.gid !== id) { const gone = o => { this.scene.remove(o); o.traverse(q => q.geometry?.dispose()); }; if (this.glass) gone(this.glass.g); this.gid = id; this.glass = id ? drinkModel(id, this.M) : null; if (this.glass) { this.glass.g.visible = false; this.scene.add(this.glass.g); } } if (this.glass) this.glass.level(d.drink.left);
    const s = d.lit?.id; if (this.sid !== s) { if (this.cig) this.scene.remove(this.cig.g); this.sid = s; this.cig = s ? smokeModel(s) : null; this.c.on = false; if (this.cig) { this.cig.g.visible = false; this.scene.add(this.cig.g); } } if (this.cig) this.cig.set(d.lit.left, d.lit.on);
    if (this.lid !== d.worn.lighter) { this.lid = d.worn.lighter; if (this.lighter) this.scene.remove(this.lighter); this.lighter = makeItem(BY_ID[this.lid]); this.lighter.visible = false; this.scene.add(this.lighter); }
  }
  clear() { this.act = this.wait = null; if (this.server) this.server.group.visible = false; this.sync(); }
  // ---- ordering ----
  where() { const p = this.player; if (p.mode === 'seated') return p.seat.kind === 'bar' ? 'bar' : 'seat'; if (p.mode !== 'walk') return null; if (Math.hypot(p.pos.x - this.player.W.bar.x, p.pos.z - this.player.W.bar.z) < 5.7 || (this.vip && this.player.W.floor === 1 && Math.hypot(p.pos.x - this.player.W.at.champagne[0], p.pos.z - this.player.W.at.champagne[1]) < 2.2)) return 'bar'; return this.crowd.list.some(w => w.role === 'waiter' && Math.hypot(w.group.position.x - p.pos.x, w.group.position.z - p.pos.z) < 2.3) ? 'waiter' : null; }
  get vip() { return this.player.pos.y > 0.6; }
  order(id) {
    const at = this.where(), d = this.d, k = drinkOf(id), s = smokeOf(id), item = k || s; if (!at) return 'Find the bar or a waiter first.'; if (this.wait || this.act) return 'One moment, your last order is on its way.'; const cost = k && k.price && (this.vip || d.free.drink > 0) ? 0 : item.price; if (!this.purse.spend(cost)) return `That costs ${fmt(cost)} chips.`; if (k && k.price && !cost && !this.vip) d.free.drink--;
    if (s) { d.smokes[id] = Math.min(99, (d.smokes[id] || 0) + s.count); d.smokes.pick = id; this.purse.save(); return ''; }
    d.drink = { id, left: 1 }; this.gid = null; this.sync(); this.purse.save(); if (this.player.mode === 'seated') { this.h = 0; this.wait = { t: 0, bar: at === 'bar' }; } else { this.h = 1; this.play?.('glass'); } this.purse.tell?.('drink', { id }); return '';
  }
  // ---- buttons ----
  sip() { const d = this.d.drink; if (!d || this.act || this.wait || !this.free) return; if (d.left <= 0) return this.say('Your glass is empty. Press B near the bar or a waiter, or at any seat, to order another.'); this.act = { k: 0, t: 'sip', dur: 2.7 }; setTimeout(() => this.play?.('sip'), 900); }
  toast() { const d = this.d.drink; if (!d || this.wait || !this.free) return false; if (!this.act) { this.act = { k: 0, t: 'toast', dur: 2.6 }; setTimeout(() => this.play?.('glass'), 1100); } return true; }
  get carries() { return !!this.d.drink && (!this.wait || !!this.wait.hand); }
  get smokes() { return !!this.d.lit; }
  drag() {
    const d = this.d; if (this.act || !this.free) return; if (d.lit) { if (!d.lit.on) { this.act = { k: 0, t: 'light', dur: 2.7 }; this.play?.('lighter'); return; } this.act = { k: 0, t: 'drag', dur: 3 }; setTimeout(() => this.play?.('puff'), 1500); return; }
    const id = d.smokes[d.smokes.pick] > 0 ? d.smokes.pick : ['cig', 'cigar'].find(i => d.smokes[i] > 0); if (!id) return this.say('You have nothing to smoke. Cigarettes and cigars are on the drinks menu.'); d.smokes[id]--; d.lit = { id, left: 1, on: false }; this.purse.save(); this.sync(); this.act = { k: 0, t: 'light', dur: 2.7 }; this.play?.('lighter');
  }
  putDown() { const d = this.d; if (this.act || this.wait) return; if (d.lit) { this.act = { k: 0, t: 'stub', dur: 1.3 }; return; } if (d.drink) { this.say(d.drink.left > 0 ? 'You leave the rest of your drink for the waiter.' : 'A waiter takes your empty glass.'); d.drink = null; this.purse.save(); this.sync(); } }
  get free() { return this.player.mode === 'walk' || this.player.mode === 'seated'; }
  get resting() { const p = this.player; return p.mode === 'seated' && p.seat.top != null; }
  // where the glass and the ashtray stand for this seat
  spot(out, tray) { const p = strip(this.player.seat)[tray ? 'tray' : 'glass']; return out.set(p.x, p.y, p.z); }

  // Called just before the player's pose is applied.
  pose(dt) {
    const pl = this.player, P = pl.p, d = this.d, sit = this.resting, a = this.act, hasGlass = !!d.drink && (!this.wait || this.wait.hand), L = pl.mode === 'seated' && !sit; this.tilt = 0; if (pl.mode === 'studio') return;
    if (hasGlass && !sit) { P.busyL = true; P.arm(1, .17, L ? .74 : 1.13, L ? .32 : .27, [-.6, .05, .8], [-.8, 0, -.6], [.7, -.7, -.2]); }
    if (!a) return; a.k += dt / a.dur; const k = Math.min(1, a.k), own = sit && P.headOn === false, mouth = tone(0, HIP_Y + .665 - (HIP_Y - P.cur.hy) - (own ? .12 : 0), .105 + (P.cur.lean + P.cur.spine) * .35 + (own ? .13 : 0)); P.handRate = 13;
    const reach = (s, up, base, f, n) => { const g = P.tgt[s > 0 ? 'aL' : 'aR']; if (base) g.p.copy(base); g.p.lerp(v.copy(mouth).addScaledVector(f, -.118 * P.b.haL.scale.x).addScaledVector(n, -.022), up); g.f.lerp(f, up); g.n.lerp(n, up); g.pole.lerp(u.set(s, -.7, -.1), up); if (s > 0) P.busyL = true; else P.busyR = true; };
    if (a.t === 'sip' || a.t === 'toast') { const T = a.t === 'toast';
      const S = sit ? -1 : 1; if (sit) P.busyR = true; else P.busyL = true; let r = tone(.17, 1.13, .29); if (L) r = tone(.17, .74, .32); if (sit) { this.spot(v); P.local(v, r); r.y += this.glass.grip + .01; }
      const up = smooth(.14, .36, k) * (1 - smooth(.7, .92, k)), pre = smooth(0, .12, k) * (1 - smooth(.94, 1, k)), t = P.tgt[sit ? 'aR' : 'aL'], x = lerp(r.x, (T ? .15 : .045) * S, up), y = lerp(r.y, T ? mouth.y - (own ? .2 : .06) : mouth.y + (own ? .01 : -.075), up), z = lerp(r.z, (T ? .4 : .2) + (P.cur.lean + P.cur.spine) * .35 + (own ? .1 : 0), up); if (sit) { t.p.lerp(v.set(x + .02 * S, y, z - .05), pre); t.f.lerp(v.set((-.55 - up * .2) * S, .05 + up * .25, .8 - up * .3), pre); t.n.lerp(v.set(-.8 * S, 0, -.6), pre); t.pole.set(.7 * S, -.7, -.2); } else P.arm(1, x + .02, y, z - .05, [-.55 - up * .2, .05 + up * .25, .8 - up * .3], [-.8, 0, -.6], [.7, -.7, -.2]);
      if (T) { P.tgt.hp = lerp(P.tgt.hp, -.08, up); P.glad = P.t + .3; } else { this.tilt = smooth(.36, .48, k) * (1 - smooth(.62, .74, k)) * lerp(1.15, .7, d.drink.left); P.tgt.hp = lerp(P.tgt.hp, -.2, up); } if (!T && k > .55 && !a.done) { a.done = true; const n = drinkOf(d.drink.id).sip; d.drink.left = d.drink.left <= n * 1.3 ? 0 : d.drink.left - n; this.glass.level(d.drink.left); this.purse.save(); if (!d.drink.left) this.purse.tell?.('finish', { id: d.drink.id }); }
    } else {
      const s = sit ? 1 : -1, F = tone(-s * .55, .8, -.05).normalize(), N = tone(s * .12, .1, -1).normalize(); let base = null; if (sit) { this.spot(v, true); base = P.local(v, tone(0, 0, 0)); base.y += .06; base.z -= .13; base.x -= .02; }
      if (a.t === 'drag') { const up = smooth(.14, .34, k) * (1 - smooth(.6, .8, k)), pre = sit ? smooth(0, .12, k) * (1 - smooth(.88, 1, k)) : 1; const g = P.tgt[s > 0 ? 'aL' : 'aR']; if (base) { g.p.lerp(base, pre); g.f.lerp(v.set(.05, -.25, 1), pre); } reach(s, up, null, F, N); this.pull = smooth(.36, .42, k) * (1 - smooth(.55, .62, k)); if (k > .5 && !a.done) { a.done = true; d.lit.left -= smokeOf(d.lit.id).drag; this.cig.set(Math.max(0, d.lit.left), true); } if (k > .68 && !a.blow) { a.blow = true; this.out = .7; } }
      if (a.t === 'light') { const up = smooth(.08, .3, k) * (1 - smooth(.76, .95, k)), g = P.tgt.aR; g.p.lerp(v.set(-.075, mouth.y - .1, mouth.z + .085), up); g.f.lerp(v.set(.5, .75, .25), up); g.n.lerp(v.set(.6, -.1, -.7), up); g.pole.lerp(u.set(-1, -.6, -.1), up); P.busyR = true; if (s > 0 && k < .2) reach(1, smooth(0, .1, k) * (1 - smooth(.12, .2, k)), null, F, N); this.pull = smooth(.5, .56, k) * (1 - smooth(.68, .76, k)); if (k > .56 && !d.lit.on) { d.lit.on = true; this.cig.set(1, true); this.purse.save(); } if (k > .86 && !a.blow) { a.blow = true; this.out = .6; } }
      if (a.t === 'stub' && sit) { const pre = Math.sin(k * Math.PI) ** .6, g = P.tgt.aL; g.p.lerp(base.add(v.set(Math.sin(k * 26) * .012, -.012, .09)), pre); g.f.lerp(v.set(.05, -.75, .6), pre); }
    }
    if (a.k >= 1) { this.act = null; this.pull = 0; if (a.t === 'stub') { this.say(d.lit.id === 'cigar' ? 'You put out the cigar.' : 'You put out the cigarette.'); d.lit = null; this.sync(); } this.purse.save(); }
  }
  // Called after the pose: puts the glass, cigarette, lighter and smoke where the hands are.
  update(dt) {
    const pl = this.player, P = pl.p, d = this.d, sit = this.resting, a = this.act, show = pl.mode !== 'studio' && pl.group.visible, B = P.b; P.group.updateMatrixWorld(true); this.serve(dt);
    if (this.glass) {
      const g = this.glass.g, inHand = !sit || ((a?.t === 'sip' || a?.t === 'toast') && a.k > .11 && a.k < .93); if (!this.wait) this.h = damp(this.h, inHand ? 1 : 0, 16, dt); v.set((Q2 * .085 - Q2 * .047) * (sit ? -1 : 1), -Q2 * .085 - Q2 * .047, .012); B[sit ? 'haR' : 'haL'].localToWorld(v); v.y -= this.glass.grip * P.scale; if (sit) { this.spot(u); v.lerp(u, 1 - this.h); } else this.h = 1; P.want[sit ? 1 : 0] = Math.max(P.want[sit ? 1 : 0], this.h);
      if (this.wait?.at) v.copy(this.wait.at); g.position.copy(v); g.rotation.set(-(this.tilt || 0), P.group.rotation.y, 0, 'YXZ'); g.visible = show && (!this.wait || !!this.wait.at || !!this.wait.hand); if (this.glass.steam && g.visible && d.drink.left > 0 && Math.random() < dt * 7) this.smoke.emit(v.x, v.y + .06, v.z, 0, .06, 0, 1.6, .012, .06, GREY, .07);
    }
    this.tray.visible = show && sit && !!d.lit; if (this.tray.visible) { this.spot(this.tray.position, true); this.tray.scale.setScalar(pl.seat.table ? .78 : 1); }
    if (this.cig) {
      const c = this.c, lighting = a?.t === 'light' && a.k < .9 || !d.lit.on, hand = sit ? 'L' : 'R', s = sit ? 1 : -1, held = !sit || a && a.t !== 'sip' && a.t !== 'toast' && a.k > .1 && a.k < .9, p = tone(0, 0, 0), dir = tone(0, 0, 0), f = armFrame(s); if (held) P.want[s > 0 ? 0 : 1] = .45;
      if (lighting) { const own = sit && P.headOn === false; B.head.localToWorld(p.set(.004, own ? -.1 : .0205, own ? .236 : .106)); dir.set(.05, -.12, 1).normalize().applyQuaternion(B.head.getWorldQuaternion(q)); }
      else if (held) { B['ha' + hand].localToWorld(p.set(f.v[0] * .115 + f.n[0] * .03, f.v[1] * .115 + f.n[1] * .03, .0185)); dir.set(-f.n[0], -f.n[1], .15).normalize().applyQuaternion(B['ha' + hand].getWorldQuaternion(q)); if (a?.t === 'stub' && sit) dir.set(0, -1, .2).normalize(); }
      else { this.spot(p, true); const y = pl.seat.yaw; dir.set(Math.sin(y + .5), -.16, Math.cos(y + .5)).normalize(); const z = this.tray.scale.x; p.addScaledVector(dir, -.072 * z); p.y += .031 * z; }
      q.setFromUnitVectors(Y, dir); if (!c.on) { c.p.copy(p); c.q.copy(q); c.on = true; } else { const e = lighting || (held && !(sit && (a.k < .2 || a.k > .8))) ? 1 - Math.exp(-26 * dt) : 1 - Math.exp(-13 * dt); if (c.p.distanceTo(p) > 1.2) c.p.copy(p); c.p.lerp(p, e); c.q.slerp(q, e); } const g = this.cig.g; g.position.copy(c.p); g.quaternion.copy(c.q); g.visible = show;
      if (d.lit?.on) {
        const pull = this.pull || 0, w = 1 + pull * 2.6 + Math.sin(performance.now() * .006) * .15; this.cig.ember.color.setRGB(1.6 * w, .35 * w * (1 + pull * .5), .05 * w); if (!a) { d.lit.left -= dt / (this.cig.big ? 700 : 260); this.cig.set(Math.max(0, d.lit.left), true); }
        this.puff += dt * (this.cig.big ? 17 : 12); while (this.puff > 1) { this.puff--; v.set(0, g.userData.len, 0).applyQuaternion(c.q).add(c.p); if (show) this.smoke.emit(v.x, v.y, v.z, (Math.random() - .5) * .02, .13, (Math.random() - .5) * .02, 2.2 + Math.random(), .006, this.cig.big ? .12 : .085, GREY, .15); }
        if (!a && d.lit.left <= .03) { this.say(d.lit.id === 'cigar' ? 'You finish the cigar.' : 'You finish the cigarette.'); d.lit = null; this.purse.save(); this.sync(); }
      }
    }
    const l = this.lighter, lit = a?.t === 'light' && a.k > .05 && a.k < .97; l.visible = show && lit; if (lit) { P.want[1] = .8; const f = armFrame(-1); v.set(f.v[0] * .085 + f.n[0] * .03, f.v[1] * .085 + f.n[1] * .03, .028); B.haR.localToWorld(l.position.copy(v)); l.rotation.set(0, P.group.rotation.y + .5, 0); const open = smooth(.26, .34, a.k) * (1 - smooth(.74, .8, a.k)); l.userData.lid.rotation.z = open * 2; if (open > .8 && a.k > .36 && a.k < .74) for (let i = 0; i < 2; i++) this.fire.emit(l.position.x, l.position.y + .024 + Math.random() * .006, l.position.z, (Math.random() - .5) * .02, .17, (Math.random() - .5) * .02, .13, .017, .008, i && Math.random() < .2 ? FLAME2 : FLAME, 1.1); }
    if (this.out > 0) { this.out -= dt; B.head.localToWorld(v.set(0, .02, .125)); u.set(0, -.1, 1).applyQuaternion(B.head.getWorldQuaternion(q)); if (show) for (let i = 0; i < 2; i++) this.smoke.emit(v.x, v.y, v.z, u.x * (.45 + Math.random() * .25) + (Math.random() - .5) * .1, u.y * .4 + .02, u.z * (.45 + Math.random() * .25) + (Math.random() - .5) * .1, 1.8 + Math.random(), .02, .3, GREY, .065); }
    this.smoke.update(dt, .8, .01, .1, .035); this.fire.update(dt, .5, .2);
  }
  // A waiter walks up behind your chair and sets the glass down; at the bar it slides across to you.
  serve(dt) {
    const w = this.wait, pl = this.player; if (!w) return; const s = pl.seat; if (pl.mode !== 'seated' || !s) { this.wait = null; if (this.server) this.server.group.visible = false; return; } w.t += dt; const side = this.resting ? -1 : 1, f = s.f, l = [Math.cos(s.yaw) * side, -Math.sin(s.yaw) * side], end = this.resting ? this.spot(tone(0, 0, 0)) : null, done = () => { this.wait = null; this.h = 0; this.play?.('glass'); if (this.server) w.leave = true; };
    if (w.bar) { if (w.t < .9) return; const k = Math.min(1, (w.t - .9) / 1), e = 1 - (1 - k) ** 3; w.at = end.clone().add(v.set(f[0], 0, f[1]).multiplyScalar(.75 * (1 - e))); if (k >= 1) done(); return; }
    const p = this.server ||= this.crowd.server(), lounge = !end, A = lounge ? [1.15, 2.3] : [-2.3, .75], Z = lounge ? [.95, .75] : [-.5, .38], T1 = 1.7, T2 = 3.1, T3 = 4.6, t = w.t, at = (k, o) => [s.x + f[0] * lerp(A[0], Z[0], k) + l[0] * lerp(A[1], Z[1], k), s.z + f[1] * lerp(A[0], Z[0], k) + l[1] * lerp(A[1], Z[1], k)], go = t < T1 ? smooth(0, T1, t) : t < T2 ? 1 : 1 - smooth(T2, T3, t), [x, z] = at(go), away = t > T2;
    p.group.visible = true; const face = lounge ? Math.atan2(s.x - x, s.z - z) : s.yaw; p.place(x, s.y, z, face + (away ? Math.PI * smooth(T2, T2 + .5, t) : 0)); const up = smooth(T1 - .2, T1 + .5, t) * (1 - smooth(T1 + .9, T2, t)); if (t < T1 - .1 || t > T2 + .2) p.walk(1.4, dt); else p.stand(); p.tgt.spine = .04 + (lounge ? .5 : .62) * up; p.tgt.lean = (lounge ? .22 : .3) * up; p.setDetail(1);
    const hx = lerp(-.16, -.2, up), hy = lerp(1.14, (s.top != null ? s.top - s.y : .8) / p.scale + .09, up), hz = lerp(.27, lounge ? .74 : 1.02, up); if (!away) p.arm(-side, hx * side, hy, hz, [.35 * side, .02, .9], [.8 * side, 0, -.6], [-.7 * side, -.7, -.2]); p.want[side > 0 ? 1 : 0] = 1; p.apply(dt, 12); p.group.updateMatrixWorld(true); p.b[side > 0 ? 'haR' : 'haL'].localToWorld(v.set((-Q2 * .085 + Q2 * .047) * side, -Q2 * .085 - Q2 * .047, .012)); v.y -= this.glass.grip; const put = smooth(T1 + .45, T1 + .95, t); if (!w.given) { if (end) v.lerp(end, put); w.at = v.clone(); if (put >= 1) w.given = true; } else if (end) w.at = end; else { this.h = 1; w.at = null; w.hand = true; }
    if (t > T3) { p.group.visible = false; this.wait = null; this.h = end ? 0 : 1; }
  }
}
