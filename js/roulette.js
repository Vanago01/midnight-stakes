// Roulette at a real table: chips on the felt, the wheel and ball, and paying out.
import * as THREE from 'three';
import { TAU, smooth, lerp } from './util.js';
import { GRID, WHEEL, bets, betAt, bet, betLabel, colourOf, pay, rand, spin } from './rules.js';
import { pile } from './props.js';
import { Live } from './live.js';
import { fmt } from './save.js';

const TRAY = { x: 0.1, y: 0.03, z: -0.62 }, HUB = { x: -1.22, y: -0.01, z: 0 }, TIME = 8.2, POCKET = 0.262, TRACK = 0.418;
const { x0, cw, y0, ch, zero, col, row } = GRID, END = y0 + 3 * ch;
// The painted box of a bet that has one: [x, z, width, depth]
function area(b) {
  if (b.name === 'Straight up') { const n = b.nums[0]; if (n === '00') return [x0 - zero, y0, zero, 1.5 * ch]; if (n === '0') return [x0 - zero, y0 + 1.5 * ch, zero, 1.5 * ch]; return [b.x - cw / 2, b.z - ch / 2, cw, ch]; }
  if (b.name === 'Column') return [b.x - col / 2, b.z - ch / 2, col, ch]; if (/12$/.test(b.name)) return [b.x - 2 * cw, END, 4 * cw, row]; if (b.pay === 1) return [b.x - cw, END + row, 2 * cw, row]; return null;
}
let KEYS = null; const box = new THREE.PlaneGeometry(1, 1); box.rotateX(-Math.PI / 2);

export class RouletteTable extends Live {
  constructor(ctx, table) {
    super(ctx, table); this.guestBets = []; this.sel = 0; this.back = false; this.bankAt = TRAY; table.past ??= [];
    this.rotor = table.rotor; this.ball = this.rotor.userData.ball; this.cells = new Map();
    this.glow = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.13, depthWrite: false }); this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffd36b });
    for (const b of bets()) { const r = area(b); if (!r) continue; const m = new THREE.Mesh(box, this.glow); m.position.set(r[0] + r[2] / 2, 0.0015, r[1] + r[3] / 2); m.scale.set(r[2] - 0.008, 1, r[3] - 0.008); m.visible = false; this.g.add(m); this.cells.set(b.key, m); }
    this.dot = new THREE.Mesh(new THREE.RingGeometry(0.026, 0.032, 32).rotateX(-Math.PI / 2), this.ringMat); this.dot.position.y = 0.0025; this.dot.visible = false; this.g.add(this.dot);
    this.dolly = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.018, 0], [0.018, 0.006], [0.007, 0.016], [0.006, 0.04], [0.011, 0.05], [0, 0.058]].map(p => new THREE.Vector2(...p)), 24), new THREE.MeshStandardMaterial({ color: 0xe2b965, metalness: 0.9, roughness: 0.25 })); this.dolly.castShadow = true; this.dolly.visible = false; this.g.add(this.dolly);
  }
  close() { super.close(); this.table.rate = 0.55; if (this.ball.parent !== this.rotor) this.seatBall(this.spinning?.n || '0'); }
  // ---------- what the shared table needs to know ----------
  get ids() { return KEYS ||= bets().map(b => b.key); }
  get most() { return this.tier.max; }
  wish(p) {
    p.bank ??= this.tier.min * (30 + rand(80)); if (p.bank < this.tier.min * 6) p.bank = this.tier.min * 60; const all = bets(), inside = all.filter(b => b.pay > 2), outside = all.filter(b => b.pay <= 2), k = 1 + rand(4), out = new Map(); let left = p.bank; p.lay ??= rand(3);
    for (let i = 0; i < k; i++) { const b = p.lay === 0 || (p.lay === 1 && i % 2) ? outside[rand(outside.length)] : inside[rand(inside.length)], v = this.tier.min * (1 + rand(b.pay > 2 ? 2 : 4)); if (v > left || (out.get(b.key) || 0) + v > this.tier.max) break; left -= v; out.set(b.key, (out.get(b.key) || 0) + v); } return [[...out], left];
  }
  stake(p, key, v) { const b = bet(key), a = (this.spotN = (this.spotN || 0) + 1) * 2.4, r = b.pay <= 2 ? 0.055 : 0.036; this.guestBets.push({ p, key, v, o: this.add(pile(v, { seed: this.spotN }), b.x + Math.cos(a) * r, 0, b.z + Math.sin(a) * r) }); this.sound('chip', b.x, b.z, 0.6); }
  wipe(p) { this.guestBets = this.guestBets.filter(b => { if (b.p !== p) return true; this.drop(b.o); return false; }); }
  own() { return Object.entries(this.placed).filter(([, v]) => v); }
  setOwn(l) { this.clearBets(); for (const [k, v] of l) { this.placed[k] = v; this.show(k); } this.purse.staged = this.total; }
  get book() { return 'roulette-' + this.table.tierKey; }
  get atRisk() { return this.locked ? this.locked.staked : 0; }
  get wantLean() { return !!this.human && !this.back; }

  // ---------- the player's side ----------
  sitIn(seat) { this.human = seat; this.over(); this.ready = false; if (this.phase === 'bet') { this.player.glance(this.view()); this.again(); } else { this.msg ||= 'Round in progress'; } }
  leave() {
    this.sure = null; if (this.locked) { this.purse.d.pending = null; this.purse.d.stats.spins++; this.purse.save(); this.forfeit(this.locked.staked); this.locked = null; for (const o of this.piles.values()) this.move(o, TRAY, 0.4, { done: () => this.drop(o) }); this.piles.clear(); this.placed = {}; this.order = []; }
    else this.clearBets();
    this.mark(null); this.human = null;
  }
  show(key) { const old = this.piles.get(key); if (old) this.drop(old); this.piles.delete(key); const n = this.placed[key]; if (!n || !this.human) return null; const b = bet(key), o = pile(n, { tall: 10, most: 20 }), ring = new THREE.Mesh(this.dot.geometry, this.ringMat); ring.position.y = 0.002; o.add(ring); this.piles.set(key, this.add(o, b.x, 0, b.z)); return o; }
  unput(key, v) { this.placed[key] -= v; this.show(key); if (!this.placed[key]) delete this.placed[key]; this.purse.staged = this.total; }
  get canRepeat() { const l = this.last, t = l ? Object.values(l).reduce((a, b) => a + b, 0) : 0; return t > 0 && !this.total && t <= this.purse.free; }
  repeat() { if (this.canRepeat) { this.together(() => { for (const [k, v] of Object.entries(this.last)) if (bet(k)) this.put(k, v, true); }); this.sound('chips', 0, 0.2); } }
  put(key, v, quiet) {
    if (this.phase !== 'bet' || !this.human) return false; if (v > this.purse.free) { if (!quiet) this.say('You do not have enough chips for that.'); return false; }
    if ((this.placed[key] || 0) + v > this.tier.max) { if (!quiet) this.say(`The most on one bet here is ${fmt(this.tier.max)}.`); return false; }
    if (this.link && !this.placed[key] && this.own().length >= 30) { if (!quiet) this.say('You can cover up to 30 spots when you play with friends.'); return false; }
    this.placed[key] = (this.placed[key] || 0) + v; this.note(key, v); this.purse.staged = this.total; const b = bet(key); this.toss(v, { x: b.x, y: this.piles.get(key)?.userData.h || 0, z: b.z }, () => this.show(key)); if (!quiet) { this.player.reach(this.world(b.x, 0.05, b.z)); this.sound('chip', b.x, b.z); } return true;
  }
  clearBets() { for (const k of Object.keys(this.placed)) { this.placed[k] = 0; this.show(k); } this.placed = {}; this.order = []; this.purse.staged = 0; }
  mark(b) { if (this.hot === b) return; this.hot = b; for (const m of this.cells.values()) m.visible = false; this.dot.visible = !!b; if (!b) return; this.dot.position.x = b.x; this.dot.position.z = b.z; const own = this.cells.get(b.key); if (own) own.visible = true; for (const n of b.nums) this.cells.get('Straight up:' + n).visible = true; }
  hover(x, z) { this.mark(this.human && this.phase === 'bet' ? betAt(x, z) : null); return !!this.hot; }
  click(x, z) { const b = this.human && this.phase === 'bet' && betAt(x, z); if (b) { this.mark(b); this.put(b.key, this.tray[this.sel]); } }
  do(id) {
    if (this.common(id)) return; if (id.startsWith('chip')) { this.sel = +id.slice(4); return; } if (id === 'skip') { this.speed = 3; return; } if (id === 'lean') { this.back = !this.back; this.player.glance(this.spinning && !this.spinning.done ? this.world(HUB.x, 0.05, 0.05) : this.view()); return; }
    if (this.phase !== 'bet') return;
    if (id === 'clear') this.clearBets(); if (id === 'repeat') this.repeat();
    if (id === 'spin' && this.total) this.ready = true; if (id === 'watch') { this.clearBets(); this.ready = true; }
  }
  // Leaning in: over the layout to bet, towards the wheel to watch the ball.
  over(wheel) { const q = this.frame(this.human), side = this.human.n > 4; this.player.leanGoal = wheel ? this.world(-0.5, 0.78, 0.62) : side ? this.world(q.x * 0.2 + 1.66, 1.12, q.z * 0.45) : this.world(q.x * 0.4 + 0.25, 0.95, 0.98); }
  view() { this.over(); return this.world(this.human.n > 4 ? 0.6 : 0.42, 0, 0.02); }
  key(code) {
    if (this.commonKey(code)) return true;
    if (/^Digit[1-6]$/.test(code) && this.phase === 'bet') { const i = +code[5] - 1; if (i < this.tray.length) this.sel = i; return true; }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code];
    if (dir && this.phase === 'bet') { // step to the nearest bet that way
      const h = this.hot; let best = null, bs = 1e9; if (!h) best = bet('Straight up:17'); else for (const b of bets()) { const dx = b.x - h.x, dz = b.z - h.z, on = dx * dir[0] + dz * dir[1], off = Math.abs(dx * dir[1]) + Math.abs(dz * dir[0]); if (on < 0.01) continue; const s = on + off * 3; if (s < bs) { bs = s; best = b; } } if (best) this.mark(best); return true;
    }
    if (code === 'Enter' && this.phase === 'bet' && this.hot) { this.put(this.hot.key, this.tray[this.sel]); return true; }
    const map = this.phase === 'bet' ? { Space: this.total ? 'spin' : 'watch', KeyC: 'clear', KeyR: 'repeat', KeyV: 'lean' } : { Space: 'skip', KeyV: 'lean' }; if (map[code]) { this.do(map[code]); return true; } return false;
  }
  state() {
    const p = this.purse, t = this.total, h = this.hot, l = this.last, o = { say: this.msg, sub: this.sub, chips: [], acts: [], past: this.table.past, tools: this.tools(), switches: this.switches() };
    if (this.phase === 'bet') {
      if (this.sure) return this.asking(o); o.say = t ? 'Ready when you are' : 'Place your bets'; o.sub = this.auto && !h ? 'Your last bets are down again. Press Spin, or change them.' : h ? `${betLabel(h)} pays ${h.pay} to 1${this.placed[h.key] ? `. You have ${fmt(this.placed[h.key])} on it.` : ''}` : p.free < this.tier.min && !t ? `You need ${fmt(this.tier.min)} chips to play here. Try a lower table.` : 'Pick a chip, then click the felt, or use the arrow keys and Enter.';
      o.chips = this.tray.map((v, i) => ({ v, id: 'chip' + i, key: i + 1, on: i === this.sel, off: v > p.free }));
      const lt = l ? Object.values(l).reduce((a, b) => a + b, 0) : 0, lean = { id: 'lean', label: this.back ? 'Lean over' : 'Sit back', key: 'V' };
      o.acts = t ? [{ id: 'spin', label: 'Spin', key: 'Space', gold: 1, off: this.ready }, lean] : [{ id: 'repeat', label: lt ? `Repeat ${fmt(lt)}` : 'Repeat', key: 'R', off: !this.canRepeat, gold: 1 }, { id: 'watch', label: 'Sit this one out', key: 'Space' }, lean];
    } else o.acts = [...(this.speed === 1 ? [{ id: 'skip', label: 'Speed up', key: 'Space' }] : []), { id: 'lean', label: this.back ? 'Lean over' : 'Sit back', key: 'V' }];
    return o;
  }
  labels() { return []; }

  // ---------- the wheel ----------
  pocket(n) { return (WHEEL.indexOf(n) + 0.5) / 38 * TAU; }
  seatBall(n) { const a = this.pocket(n); this.rotor.add(this.ball); this.ball.position.set(Math.cos(a) * POCKET, 0.0905, Math.sin(a) * POCKET); }
  // The number is drawn fairly first; the throw is then worked out so the ball comes to rest there.
  throwBall(n) { this.spinning = { n, t: 0, from: this.rotor.rotation.y }; this.table.rate = 0; this.g.add(this.ball); this.rollBall(0); this.sound('ball', HUB.x, HUB.z); }
  rollBall(dt) {
    const s = this.spinning; s.t = Math.min(TIME, s.t + dt); const t = s.t, left = TIME - t, r0 = 2.4;
    this.rotor.rotation.y = s.from + r0 * t - (r0 - 0.55) / (2 * TIME) * t * t;
    const a = this.pocket(s.n) - 0.72 * left * left - this.rotor.rotation.y; // opposite to the wheel, slowing down
    const fall = smooth(2.7, 1.15, left), r = lerp(lerp(TRACK, 0.315, fall), POCKET, smooth(1.15, 0.12, left)), surf = r > 0.36 ? 0.105 + (r - 0.36) / 0.065 * 0.053 : 0.08;
    if (left < 1.9 && !s.fell) { s.fell = true; this.sound('drop', HUB.x, HUB.z); }
    let hop = 0; if (left < 1.9) { const q = [[1.9, 1.35, 0.03], [1.35, 0.85, 0.042], [0.85, 0.45, 0.022], [0.45, 0.18, 0.009]].find(q => left <= q[0] && left > q[1]); if (q) hop = Math.sin((q[0] - left) / (q[0] - q[1]) * Math.PI) * q[2]; }
    this.ball.position.set(HUB.x + Math.cos(a) * r, HUB.y + surf + 0.0105 + hop, HUB.z + Math.sin(a) * r);
    if (t >= TIME) { this.table.rate = 0.55; this.seatBall(s.n); s.done = true; }
  }
  tick(dt) { if (this.spinning && !this.spinning.done) this.rollBall(dt); if (this.hot && this.phase !== 'bet') this.mark(null); }

  // ---------- the round ----------
  *run() {
    for (;;) {
      this.locked = null; this.spotN = 0; this.phase = 'bet'; if (this.human) this.player.glance(this.view()); this.begin(); const t0 = this.clock;
      yield* this.others(0.24); yield* this.open(t0, 6);

      this.phase = 'busy'; this.sub = ''; this.msg = 'No more bets'; const n = this.fair('spin', spin); let mine = null;
      if (this.human && this.total) {
        this.purse.staged = 0;
        if (this.purse.take(this.total)) { mine = pay(this.placed, n); this.locked = { staked: mine.staked, back: mine.back }; this.purse.d.pending = { n, back: mine.back, staked: mine.staked }; this.purse.d.last[this.book] = { ...this.placed }; this.purse.save(); } else this.clearBets();
      }
      if (this.human) { this.over(true); this.player.glance(this.world(HUB.x, 0.05, 0.05)); } this.point(-0.95, -0.2, 1.1); yield 0.5; this.throwBall(n); this.msg = 'The wheel is spinning'; yield () => this.spinning.done;

      const colour = colourOf(n), kept = this.locked && mine; this.table.past = [n, ...this.table.past].slice(0, 12); this.speed = 1; this.msg = `${n} ${colour}`; this.sub = '';
      if (kept) {
        const net = mine.back - mine.staked, st = this.purse.d.stats; this.purse.give(mine.back); this.purse.d.pending = null; st.spins++; if (net > 0) { st.spinsWon++; st.best = Math.max(st.best, net); } this.purse.save(); this.locked = null;
        this.purse.tell?.('round', { game: 'roulette', tier: this.table.tierKey, table: this.table.id, bet: mine.staked, net, straight: mine.won.some(w => w.key.startsWith('Straight up:')), colour: mine.won.some(w => /^(Red|Black):/.test(w.key)) });
        this.sub = net > 0 ? `You win ${fmt(net)}` : net < 0 ? (mine.back ? `${fmt(mine.back)} comes back, ${fmt(-net)} down on the spin` : `You lose ${fmt(-net)}`) : 'You break even'; this.result(net, mine.staked);
      }
      yield 0.9; const w = bet('Straight up:' + n); this.dolly.position.set(w.x + 0.045, 0, w.z - 0.07); this.dolly.visible = true; this.point(w.x, w.z, 1); this.cells.get(w.key).visible = true; if (this.human) this.player.glance(this.view()); yield 0.9;
      // sweep the losing chips, then pay the winners
      this.sound('sweep', 0, 0); const list = this.guestBets.map(b => [b.o, b.p.seat, b.v, pay({ [b.key]: b.v }, n).back, b.p]); if (kept && this.human) { for (const [k, o] of this.piles) list.push([o, this.human, this.placed[k], pay({ [k]: this.placed[k] }, n).back]); this.piles.clear(); this.placed = {}; this.order = []; } this.guestBets = []; const paid = this.settleAll(list);
      yield Math.max(1.5, this.settling + 0.5); for (const [o, h] of paid) this.move(o, h, 0.55, { arc: 0.02, done: () => this.drop(o) }); yield 0.8; this.dolly.visible = false; for (const m of this.cells.values()) m.visible = false; this.hot = null; this.dot.visible = false;
    }
  }
}
