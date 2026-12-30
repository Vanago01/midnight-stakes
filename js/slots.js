// A slot machine you sit at: its own screen, the reels, free spins and the grand jackpot.
import * as THREE from 'three';
import { TAU, clamp, smooth } from './util.js';
import { MODELS, MOON, STAR, STRIPS, SYMBOLS, jackScale, jackpotHit, jackpotNow, reelPay, spinReels, windowOf } from './games.js';
import { SLOT_SCREEN } from './tables.js';
import * as X from './textures.js';
import { fmt } from './save.js';
import { choose, prefs } from './prefs.js';

const W = 960, H = 720, RX = 30, RY = 104, CW = 180, CH = 152, SPIN = new THREE.Vector3(0.22, 0.79, 0.33);
const RUNS = [10, 25, 50, 100, Infinity];
let sheet = null; const symbols = () => (sheet ||= X.canvas(10 * 150, 150, g => { for (let i = 0; i < 10; i++) X.slotSymbol(g, i, i * 150 + 75, 75, 128); }));

// While the reels turn, the graphics chip draws them itself from the ten symbols and the order they have on each reel:
// smooth at any speed, and the picture of the whole screen does not have to be made again for every frame.
const LONG = Math.max(...STRIPS.map(s => s.length)); let order = null, sheetTex = null;
const strips = () => { if (order) return order; const a = new Uint8Array(LONG * 5 * 4); STRIPS.forEach((s, i) => s.forEach((v, k) => { a[(i * LONG + k) * 4] = v; })); order = new THREE.DataTexture(a, LONG, 5); order.needsUpdate = true; return order; };
function reelMaterial(tex) {
  sheetTex ||= X.tex(symbols(), { aniso: 8 }); const m = new THREE.MeshBasicMaterial({ map: tex }), five = () => ({ value: [0, 0, 0, 0, 0] }), u = m.userData.u = { sheet: { value: sheetTex }, order: { value: strips() }, at: five(), blur: five(), tease: five(), turn: { value: 0 }, len: { value: STRIPS.map(s => s.length) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D sheet, order; uniform float at[5], blur[5], tease[5], len[5], turn;`).replace('#include <map_fragment>', `vec4 shown = texture2D(map, vMapUv); shown = sRGBTransferEOTF(shown);
vec2 q = vec2(vMapUv.x * ${W}., (1. - vMapUv.y) * ${H}.), gx = dFdx(q) / vec2(1500., 150.), gy = dFdy(q) / vec2(1500., 150.); float reel = floor((q.x - ${RX}.) / ${CW}.);
if (turn > .5 && reel >= 0. && reel < 5.) {
  int i = int(reel); float x = q.x - ${RX}. - reel * ${CW}., y = (q.y - ${RY}.) / ${CH}.;
  if (x > 3. && x < ${CW - 3}. && y > 0. && y < 3.) {
    vec3 paper = mix(vec3(.965, .905, .76), vec3(1., .88, .479), tease[i]), sum = vec3(0.);
    for (int j = 0; j < 9; j++) { float r = y + at[i] + (float(j) / 8. - .5) * blur[i], s = floor(texelFetch(order, ivec2(int(mod(floor(r), len[i])), i), 0).r * 255. + .5); vec2 l = vec2(x - 15., fract(r) * ${CH}. - 1.) / 150.; vec4 t = l.x < 0. || l.y < 0. || l.x > 1. || l.y > 1. ? vec4(0.) : textureGrad(sheet, vec2((s + clamp(l.x, .01, .99)) / 10., 1. - l.y), gx, gy); sum += mix(paper, t.rgb, t.a); }
    float e = min(y, 3. - y) / 3.; shown = vec4(sum / 9. * pow(1. - .5 * (1. - min(1., e / .16)), 2.2), 1.);
  }
}
diffuseColor *= shown;`);
  }; m.customProgramCacheKey = () => 'reels'; return m;
}

export class SlotMachine {
  constructor(ctx, table) {
    Object.assign(this, ctx); this.table = table; this.live = true; this.human = null; this.phase = 'idle'; this.auto = null; this.picking = false; this.clock = 0; this.speed = 1; this.k = 0; this.th = X.SLOT_THEMES[table.theme]; this.near = true; this.hot = false;
    const last = this.purse.d.last['slots-' + table.tierKey]; this.bet = table.bets.includes(last) ? last : table.bets[0]; this.pos = STRIPS.map(s => Math.floor(Math.random() * s.length)); this.reels = this.pos.map(p => ({ p, from: p, to: p, t: 9, dur: 1, done: true })); this.free = 0; this.won = 0; this.count = 0; this.res = null;
    this.c = X.canvas(W, H); this.g2 = this.c.getContext('2d'); this.tex = X.tex(this.c, { aniso: 8, srgb: false }); this.mat = reelMaterial(this.tex); this.mat.color.setScalar(0.78); this.base = new THREE.Matrix4().compose(new THREE.Vector3(table.x, table.y, table.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), table.ry), new THREE.Vector3(1, 1, 1));
    this.o = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.51), this.mat); this.o.matrixAutoUpdate = false; this.o.matrix.copy(this.base).multiply(SLOT_SCREEN).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.002)); this.scene.add(this.o); this.o.updateMatrixWorld(true); /* the scene itself does not do this for things that stand still */ this.draw();
  }
  at(v) { return v.clone().applyMatrix4(this.base); }
  sound(n, vol) { this.play?.(n, this.at(new THREE.Vector3(0, 1.1, 0.2)), vol); }
  get atRisk() { return 0; }
  get wantLean() { return !!this.human && this.near; }
  get scale() { return jackScale(this.table.bets[3]); }
  get jackpot() { return jackpotNow(this.purse.d.jack) * this.scale; }
  sitIn(seat) { this.human = seat; this.view(); }
  view() { this.player.leanGoal = this.at(new THREE.Vector3(0, 1.17, this.player.cam.aspect < 1 ? .84 : innerHeight < 660 ? .82 : .7)); this.player.glance(this.at(new THREE.Vector3(0, innerHeight < 660 ? 1.035 : 1.06, 0.13))); }
  // Standing up never costs you anything: the spin is paid and free spins are played out.
  leave() { this.auto = null; this.picking = false; if (this.phase !== 'idle' || this.free) { const t = this.purse.settleRound(); if (t) this.say(t); } this.phase = 'idle'; this.free = 0; this.human = null; }
  close() { this.scene.remove(this.o); this.o.geometry.dispose(); this.mat.dispose(); this.tex.dispose(); }
  labels() { return []; }
  hover(x, z) { const p = this.at(SPIN), t = this.table; this.hot = this.phase === 'idle' && Math.hypot(t.x + x - p.x, t.z + z - p.z) < 0.09; return this.hot; }
  click(x, z) { if (this.hover(x, z)) this.do('spin'); }
  do(id) {
    if (id === 'lean') { this.near = !this.near; return this.view(); } if (id === 'skip') { this.speed = 3; return; } if (id === 'stop') return this.halt(); if (id === 'quick') return choose('quick', !prefs.quick); if (id === 'big') return choose('big', !prefs.big); if (id === 'floor') return this.limit(); if (this.phase !== 'idle' || this.auto) return;
    if (id === 'auto' || id === 'back') { this.picking = id === 'auto' && !this.picking; if (this.picking && prefs.floor > this.purse.free) choose('floor', 0); return; } if (id.startsWith('run')) return this.start(RUNS[+id.slice(3)]);
    if (id.startsWith('bet')) { this.bet = this.table.bets[+id.slice(3)]; this.sound('tick'); this.draw(); } if (id === 'spin') { this.picking = false; this.spin(); }
  }
  // ---------- auto spin: the same spins, only started for you ----------
  start(n) { this.picking = false; if (this.why()) return this.say(this.why()); this.auto = { n, done: 0, net: 0, gap: 0 }; this.spin(); }
  // The reason not to start another spin, if there is one.
  why() { const a = this.auto, c = this.purse.free; return a?.big && prefs.big ? 'You had a big win' : a && a.done >= a.n ? 'All spins played' : this.bet > c ? 'Your chips do not cover the bet' : prefs.floor && c < prefs.floor ? `You have fewer than ${fmt(prefs.floor)} chips` : ''; }
  // Stops after the spin that is running. why: what to tell you, if you did not stop it yourself.
  halt(why = 'Stopped') { const a = this.auto; if (!a) return; this.auto = null; this.after = `${why}. ${a.done} ${a.done === 1 ? 'spin' : 'spins'}, ${a.net > 0 ? `${fmt(a.net)} up` : a.net < 0 ? `${fmt(-a.net)} down` : 'even'}.`; if (this.phase === 'idle') this.rest(); }
  rest() { if (this.after) { this.msg = 'Auto spin is off'; this.note = this.after; this.after = null; } }
  // Stop below: off, then a tenth, a quarter, half and three quarters of what you have now, in round numbers.
  limit() { const c = this.purse.free, round = v => { const k = 10 ** Math.max(0, Math.floor(Math.log10(v || 1)) - 1); return Math.floor(v / k) * k; }, l = [0, ...new Set([.1, .25, .5, .75].map(q => round(c * q)).filter(v => v >= 10))]; choose('floor', l.find(v => v > prefs.floor) ?? 0); }
  key(code) { if (code === 'KeyV') { this.do('lean'); return true; } if (code === 'Space') { this.do(this.auto ? 'stop' : this.phase !== 'idle' ? 'skip' : this.picking ? 'back' : 'spin'); return true; } if (code === 'KeyA') { this.do(this.auto ? 'stop' : 'auto'); return true; } const i = /^Digit[1-6]$/.test(code) ? +code[5] - 1 : -1; if (this.picking && i >= 0 && i < RUNS.length) { this.do('run' + i); return true; } if (i >= 0 && i < this.table.bets.length) { this.do('bet' + i); return true; } return false; }
  state() {
    const p = this.purse, idle = this.phase === 'idle', a = this.auto, o = { say: '', sub: '', chips: [], acts: [], switches: [{ id: 'quick', label: 'Quick spin', on: prefs.quick, tip: 'Shorter spins. The odds stay the same.' }] }, lean = { id: 'lean', label: this.near ? 'Sit back' : 'Lean in', key: 'V' };
    if (this.free && this.phase !== 'idle') { o.say = this.phase === 'win' && this.won ? `You win ${fmt(this.won)}` : 'Free spins'; o.sub = `${this.free} left`; } else if (idle) { o.say = this.msg || `Bet ${fmt(this.bet)} a spin`; o.sub = this.msg ? this.note : p.free < this.table.tier.min ? `You need ${fmt(this.table.tier.min)} chips to play here. Try a cheaper machine.` : '3 or more in a row from the left win.'; } else if (this.phase === 'win') { o.say = this.won ? `You win ${fmt(this.won)}` : 'No win this time'; o.sub = this.note; } else { o.say = 'Good luck'; o.sub = `Bet ${fmt(this.bet)}`; }
    if (a || (this.picking && idle)) o.switches.push({ id: 'big', label: 'Stop on a big win', on: prefs.big, tip: 'A win of 10 times your bet or more' }, { id: 'floor', label: prefs.floor ? `Stop below ${fmt(prefs.floor)}` : 'Stop below: off', on: !!prefs.floor, tip: 'Stops when you have fewer chips than this. Press again for another amount.' });
    if (a) { if (idle) { o.say = 'Auto spin'; o.sub = 'The next spin starts in a moment.'; } o.meter = { label: 'Auto spin', text: a.n === Infinity ? `${a.done}` : `${a.done} of ${a.n}`, part: a.n === Infinity ? null : a.done / a.n }; o.acts = [{ id: 'stop', label: 'Stop', key: 'Space', gold: 1 }, lean]; return o; }
    if (this.picking && idle) { o.say = 'How many spins?'; o.sub = `Each one costs ${fmt(this.bet)}, with the same odds as a spin you start yourself.`; o.acts = [...RUNS.map((n, i) => ({ id: 'run' + i, label: n === Infinity ? 'Until I stop' : String(n), key: i + 1, off: this.bet > p.free })), { id: 'back', label: 'Back', key: 'Space' }]; return o; }
    if (idle) o.steps = this.table.bets.map((b, i) => ({ id: 'bet' + i, label: fmt(b), name: `Bet ${fmt(b)}`, key: i + 1, on: b === this.bet }));
    o.acts = idle ? [{ id: 'spin', label: 'Spin', key: 'Space', gold: 1, off: this.bet > p.free }, { id: 'auto', label: 'Auto spin', key: 'A', off: this.bet > p.free }, lean] : [...(this.speed === 1 ? [{ id: 'skip', label: 'Speed up', key: 'Space' }] : []), lean]; return o;
  }

  // The result is drawn, paid for and saved first. The reels then stop on it.
  spin(free) {
    const d = this.purse.d, bet = this.bet; if (!free) { if (bet > this.purse.free) return this.say('You do not have enough chips for that.'); this.purse.take(bet); d.last['slots-' + this.table.tierKey] = bet; this.player.reach(this.at(SPIN)); }
    const stops = spinReels(), r = this.res = reelPay(windowOf(stops), bet, this.table.model); r.jack = !free && jackpotHit(bet, this.scale) ? this.jackpot : 0; r.paid = !free; this.left = (free ? this.free - 1 : 0) + r.free; d.round = { game: 'slots', bet, model: this.table.model, back: r.win + r.jack, free: this.left, paid: !free }; if (r.jack) d.jack = Date.now(); this.purse.save(); if (free) this.free--;
    this.phase = 'spin'; this.k = 0; this.won = 0; this.msg = ''; this.note = ''; this.win = windowOf(stops); this.sound('spin'); let moons = 0; const quick = prefs.quick, z = quick ? 0.4 : 1; let t = (free ? 0.7 : 0.85) * z; if (!free && this.auto) this.auto.done++;
    this.reels.forEach((q, i) => { const n = STRIPS[i].length, now = ((Math.round(q.p) % n) + n) % n; t += moons >= 2 ? (quick ? 0.6 : 1.05) : 0.27 * z; q.from = now + n * 40; q.to = stops[i] + n * 40; while (q.to > q.from - 14 - t * 9) q.to -= n; q.dur = t; q.t = 0; q.done = false; q.tease = moons >= 2; if (this.win[i].includes(MOON)) moons++; });
  }
  update(dt) {
    dt *= this.speed; this.clock += dt; this.k += dt; const r = this.res;
    if (this.phase === 'spin') {
      let all = true; this.reels.forEach((q, i) => { q.t += dt; const u = clamp(q.t / q.dur, 0, 1); q.p = q.from + (q.to - q.from) * (1 - (1 - u) ** 1.35 * (1 - 0.35 * smooth(0, 0.25, u) * (1 - u))); if (u >= 1) { if (!q.done) { q.done = true; this.sound(this.win[i].includes(MOON) ? 'moon' : 'stop'); if (this.reels[i + 1]?.tease) this.sound('tease'); } const b = q.t - q.dur; q.p = q.to + Math.sin(b * 34) * 0.16 * Math.exp(-b * 13); } else all = false; }); if (all && this.reels[4].t > this.reels[4].dur + 0.25) this.land();
    } else if (this.phase === 'win') {
      const gain = r.win + r.jack, T = this.time; this.count = Math.round(gain * smooth(0, T * 0.6, this.k)); if (gain && this.k < T * 0.6 && (this.tick = (this.tick || 0) - dt) < 0) { this.tick = 0.09; this.sound('coin', 0.5); }
      if (this.k > T) { this.count = gain; if (this.free) this.spin(true); else { this.phase = 'idle'; this.speed = 1; this.msg = this.sum ? `You win ${fmt(this.sum)}` : 'No win this time'; if (this.freeSum !== undefined) { this.msg = `Free spins paid ${fmt(this.freeSum)}`; this.freeSum = undefined; } this.rest(); if (this.auto) this.auto.gap = prefs.quick ? 0.12 : 0.4; } }
    } else if (this.auto && (this.auto.gap -= dt) < 0) { const w = this.why(); if (w) this.halt(w); else this.spin(); }
    const u = this.mat.userData.u, spin = this.phase === 'spin'; u.turn.value = spin ? 1 : 0; if (spin) this.reels.forEach((q, i) => { const n = STRIPS[i].length, was = this.was?.[i] ?? q.p; u.at.value[i] = ((q.p % n) + n) % n; u.blur.value[i] = q.done ? 0 : Math.min(1.1, Math.abs(q.p - was) * .9); u.tease.value[i] = q.tease && !q.done ? 1 : 0; }); this.was = this.reels.map(q => q.p);
    if (this.phase === 'win' || this.shownAs !== this.phase || (this.t2 = (this.t2 || 0) - dt) < 0) { this.shownAs = this.phase; this.t2 = spin ? 9 : this.phase === 'idle' && !this.sum ? 1 : 0.12; this.draw(); }
  }
  land() {
    const r = this.res, d = this.purse.d, gain = r.win + r.jack, net = gain - (r.paid ? this.bet : 0), s = d.stats; this.purse.give(gain); this.phase = 'win'; this.k = 0; this.won = this.sum = gain; this.count = 0; if (r.free) { this.freeSum ??= 0; this.sound('free'); } if (!r.paid) this.freeSum = (this.freeSum || 0) + gain; this.free = this.left; d.round = this.free ? { game: 'slots', bet: this.bet, model: this.table.model, back: 0, free: this.free, paid: false } : null;
    if (r.paid) s.slots.n++; if (net > 0) { s.slots.won++; s.best = Math.max(s.best, net); } this.purse.save(); this.purse.tell?.('round', { game: 'slots', tier: this.table.tierKey, table: this.table.id, bet: r.paid ? this.bet : 0, net, free: !r.paid, jack: !!r.jack });
    const l = r.lines[0], big = gain >= this.bet * 10; if (this.auto) { this.auto.net += net; if (big || r.jack || (this.freeSum || 0) >= this.bet * 10) this.auto.big = true; } this.note = r.jack ? `Grand jackpot: ${fmt(r.jack)} chips` : r.free ? `${r.moons} moons: ${r.free} free spins` : l ? `${l.n} x ${SYMBOLS[l.s].name}${l.ways > 1 ? `, ${l.ways} ways` : ''}${r.lines.length > 1 ? ` and ${r.lines.length - 1} more` : ''}` : ''; this.time = r.jack ? 8 : prefs.quick ? (big ? 2.6 : r.free ? 1.8 : gain ? 0.8 : 0.1) : big ? 4 : r.free ? 2.6 : gain ? 1.6 : r.paid ? 0.15 : 0.5;
    if (gain) this.sound(r.jack || big ? 'bigwin' : gain >= this.bet ? 'win' : 'small'); if (big || r.jack) { this.react?.(net, this.bet); this.burst?.(this.at(new THREE.Vector3(0, 1.75, 0.25)), r.jack ? 170 : 60); }
  }

  draw() {
    const g = this.g2, th = this.th, sh = symbols(), t = this.clock, won = this.phase === 'win' || (this.phase === 'idle' && this.sum > 0) ? this.res : null, q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, th.b); q.addColorStop(1, th.a); g.fillStyle = q; g.fillRect(0, 0, W, H);
    g.textBaseline = 'middle'; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(RX, 16, W - RX * 2, 72); g.fillStyle = '#ffcf6b'; g.font = `38px ${X.DISPLAY}`; g.textAlign = 'left'; g.fillText('Grand jackpot', RX + 20, 54); g.fillStyle = '#fff'; g.font = `700 44px ${X.SANS}`; g.textAlign = 'right'; g.fillText(fmt(this.jackpot), W - RX - 20, 55);
    const hit = (i, y) => won && this.shown?.some(l => i < l.n && (this.win[i][y] === l.s || (i && this.win[i][y] === STAR))) || (won?.free && this.win[i][y] === MOON); this.shown = won?.lines.length ? (this.k % (won.lines.length * 1.1 + 1.1) < 1.1 ? won.lines : [won.lines[Math.floor(this.k / 1.1 - 1) % won.lines.length] || won.lines[0]]) : null;
    this.reels.forEach((r, i) => {
      const x = RX + i * CW, s = STRIPS[i], n = s.length, top = Math.floor(r.p), f = r.p - top, fast = this.phase === 'spin' && !r.done && r.t < r.dur * 0.8; g.fillStyle = r.tease && !r.done ? '#fff1b8' : '#fbf4e2'; g.fillRect(x + 3, RY, CW - 6, CH * 3); g.save(); g.beginPath(); g.rect(x + 3, RY, CW - 6, CH * 3); g.clip();
      for (let k = -1; k < 4; k++) { const v = s[(((top + k) % n) + n) % n], y = RY + (k - f) * CH; g.globalAlpha = fast ? 0.55 : won && (won.win || won.free) && !hit(i, k) ? 0.38 : 1; if (fast) { g.drawImage(sh, v * 150, 0, 150, 150, x + 15, y - 34, 150, 190); g.globalAlpha = 0.35; g.drawImage(sh, v * 150, 0, 150, 150, x + 15, y + 26, 150, 190); } else { const z = hit(i, k) ? 1 + 0.06 * Math.sin(t * 9) : 1; g.drawImage(sh, v * 150, 0, 150, 150, x + 90 - 75 * z, y + 76 - 75 * z, 150 * z, 150 * z); } }
      g.globalAlpha = 1; const e = g.createLinearGradient(0, RY, 0, RY + CH * 3); e.addColorStop(0, 'rgba(0,0,0,.5)'); e.addColorStop(0.16, 'rgba(0,0,0,0)'); e.addColorStop(0.84, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = e; g.fillRect(x + 3, RY, CW - 6, CH * 3); g.restore();
      for (let k = 0; k < 3; k++) if (hit(i, k)) { g.strokeStyle = this.win[i][k] === MOON ? '#5b2bd6' : '#e0152f'; g.lineWidth = 8; g.strokeRect(x + 9, RY + k * CH + 5, CW - 18, CH - 10); }
    });
    g.strokeStyle = '#ffd76a'; g.lineWidth = 8; g.strokeRect(RX - 3, RY - 5, W - RX * 2 + 6, CH * 3 + 10); g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(RX, 576, W - RX * 2, 126);
    const cell = (label, v, x, al, c = '#fff') => { g.textAlign = al; g.fillStyle = th.c; g.font = `600 28px ${X.SANS}`; g.fillText(label, x, 604); g.fillStyle = c; g.font = `700 54px ${X.SANS}`; g.fillText(v, x, 656); }; cell('Chips', fmt(this.purse.chips), RX + 20, 'left'); cell(this.free ? 'Free spins' : 'Bet', this.free ? String(this.free) : fmt(this.bet), W / 2 + 30, 'center'); cell('Win', won ? fmt(this.phase === 'win' ? this.count : this.sum) : '0', W - RX - 20, 'right', won && this.sum ? '#ffe27a' : '#fff');
    if (won?.jack) { g.save(); g.translate(W / 2, RY + CH * 1.5); g.scale(1 + 0.04 * Math.sin(t * 7), 1 + 0.04 * Math.sin(t * 7)); g.fillStyle = 'rgba(40,4,16,.88)'; g.fillRect(-400, -110, 800, 220); g.strokeStyle = '#ffd76a'; g.lineWidth = 8; g.strokeRect(-400, -110, 800, 220); g.textAlign = 'center'; g.fillStyle = '#ffd76a'; g.font = `96px ${X.DISPLAY}`; g.fillText('Grand jackpot', 0, -34); g.fillStyle = '#fff'; g.font = `700 80px ${X.SANS}`; g.fillText(fmt(won.jack), 0, 56); g.restore(); }
    this.tex.needsUpdate = true;
  }
}
