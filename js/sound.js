// All sound, made in the browser: the crowd, the slot rows, lounge music, cards, chips and wins. No audio files.
import { rng } from './util.js';

const mid = n => 440 * 2 ** ((n - 69) / 12), R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const LEVELS = { master: 0.8, music: 0.5, crowd: 0.6, effects: 0.8 };

export class Sound {
  constructor(settings) { this.s = settings; settings.sound = { ...LEVELS, ...settings.sound }; this.ctx = null; this.last = new Map(); this.x = 0; this.z = 20; this.yaw = Math.PI; }
  // Browsers only allow sound after a click, so this is called from the Enter button.
  start() {
    if (this.ctx) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; let c; try { c = this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
    const out = c.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.release.value = 0.2; out.connect(c.destination); const bus = (to, v = 1) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.master = bus(out, 0); this.fx = bus(this.master); this.crowd = bus(this.master); this.music = bus(this.master); this.levels();
    // a short, dark room echo for the music and the bigger sounds
    const n = Math.floor(c.sampleRate * 1.9), ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { lp += ((R() * 2 - 1) - lp) * (0.45 - 0.35 * i / n); d[i] = lp * (1 - i / n) ** 3.2; } } this.room = c.createConvolver(); this.room.buffer = ir; const wet = bus(this.master, 0.55); this.room.connect(wet);
    const m = c.sampleRate, nb = this.noise = c.createBuffer(1, m * 2, m), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    this.near = bus(this.music, 0.6); this.near.connect(this.room); this.murmur(); this.next = c.currentTime + 0.6; this.bar = 0; this.chime = 2; this.timer = setInterval(() => this.lounge(), 120); document.addEventListener('visibilitychange', () => { if (document.hidden) c.suspend(); else c.resume(); }); c.resume?.();
  }
  levels() { if (!this.ctx) return; const t = this.ctx.currentTime, s = this.s.sound, set = (g, v) => g.gain.setTargetAtTime(v * v, t, 0.05); set(this.master, s.master); set(this.fx, s.effects * 1.1); set(this.music, s.music * 1.5); set(this.crowd, s.crowd * 1.5); }
  // The crowd: thirty voices talking at once, too many to follow, rendered once and then looped.
  async murmur() {
    const c = this.ctx, len = 14, OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OC) return; const sr = 22050, o = new OC(2, sr * (len + 1.5), sr), r = rng(77);
    for (let v = 0; v < 30; v++) {
      const fem = r() < 0.5, f0 = (fem ? 185 : 105) * (0.85 + r() * 0.35), osc = o.createOscillator(), g = o.createGain(), f1 = o.createBiquadFilter(), f2 = o.createBiquadFilter(), mix = o.createGain(), p = o.createStereoPanner(), far = o.createBiquadFilter(); osc.type = 'sawtooth'; f1.type = f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 7; far.type = 'lowpass'; far.frequency.value = 700 + r() * 1300; p.pan.value = r() * 1.7 - 0.85; g.gain.value = 0; osc.connect(g); g.connect(f1); g.connect(f2); f1.connect(mix); f2.connect(mix); mix.connect(far); far.connect(p); p.connect(o.destination); mix.gain.value = 0.05 + r() * 0.1;
      let t = r() * 1.5; while (t < len + 1.4) { const words = 3 + Math.floor(r() * 9); for (let i = 0; i < words * 2 && t < len + 1.4; i++) { const d = 0.09 + r() * 0.13, a = 0.4 + r() * 0.6; osc.frequency.setTargetAtTime(f0 * (0.88 + r() * 0.3 - i * 0.006), t, 0.04); f1.frequency.setTargetAtTime(320 + r() * 480, t, 0.025); f2.frequency.setTargetAtTime(900 + r() * 1300, t, 0.025); g.gain.setTargetAtTime(a, t, 0.018); g.gain.setTargetAtTime(0.02, t + d * 0.7, 0.028); t += d + (r() < 0.2 ? 0.1 : 0.015); } g.gain.setTargetAtTime(0, t, 0.05); t += 0.6 + r() * 3.4; }
      osc.start();
    }
    const b = await o.startRendering(), n = sr * len, f = Math.floor(sr * 1.2), out = c.createBuffer(2, n, sr); for (let k = 0; k < 2; k++) { const a = b.getChannelData(k), d = out.getChannelData(k); for (let i = 0; i < n; i++) d[i] = a[i]; for (let i = 0; i < f; i++) { const q = i / f; d[i] = a[i] * Math.sqrt(q) + a[n + i] * Math.sqrt(1 - q); } } // the end runs into the start
    const s = c.createBufferSource(); s.buffer = out; s.loop = true; this.talk = c.createGain(); this.talk.gain.value = 0; s.connect(this.talk); this.talk.connect(this.crowd); s.start(); const air = c.createBufferSource(), lp = c.createBiquadFilter(), ag = c.createGain(); air.buffer = this.noise; air.loop = true; lp.type = 'lowpass'; lp.frequency.value = 340; ag.gain.value = 0.05; air.connect(lp); lp.connect(ag); ag.connect(this.crowd); air.start();
  }
  // Where the listener is: x and z in the hall. The slots are to the west, the piano in the Velvet Lounge.
  listen(dt, x, z, yaw, inside) {
    if (!this.ctx) return; this.x = x; this.z = z; this.yaw = yaw; if ((this.wait = (this.wait || 0) - dt) < 0) { this.wait = 0.3; const t = this.ctx.currentTime, soft = x > 27 ? 0.45 : z < -19 && Math.abs(x) < 13 ? 0.6 : 1, d = Math.hypot(x + 18, z + 25); this.talk?.gain.setTargetAtTime(1.5 * soft, t, 0.5); this.near?.gain.setTargetAtTime(clamp(1.35 - d / 34, 0.42, 1.25), t, 0.5); }
    // machines someone else is playing
    if ((this.chime -= dt) < 0) { const d = Math.hypot(x - clamp(x, -36, -27), z - clamp(z, -10, 25)); this.chime = 0.5 + R() * (1.6 + d * 0.09); const v = clamp(1 - d / 34, 0.05, 1) ** 2, at = { x: -36 + R() * 9, z: clamp(z + (R() - 0.5) * 18, -10, 25) }, k = R(); this.slotTune(at, v * 0.4, k); }
    if (inside && (this.clink = (this.clink ?? 4) - dt) < 0) { this.clink = 3 + R() * 9; this.play(R() < 0.6 ? 'chips' : 'glass', { x: x + (R() - 0.5) * 12, z: z + (R() - 0.5) * 12 }, 0.22); }
  }
  // ---------- building blocks ----------
  spot(at, vol, to) { // left or right, and quieter with distance
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner(); let v = vol, pan = 0; if (at) { const dx = at.x - this.x, dz = at.z - this.z, d = Math.hypot(dx, dz); v *= 1 / (1 + (d / 5) ** 1.6); pan = d > 0.3 ? clamp((-dx * Math.cos(this.yaw) + dz * Math.sin(this.yaw)) / Math.max(d, 1.2), -1, 1) * 0.8 : 0; } g.gain.value = v; p.pan.value = pan; g.connect(p); p.connect(to || this.fx); return g;
  }
  tone(out, f, t, d, v, type = 'sine', bend = 1, attack = 0.003) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02); }
  hiss(out, t, d, v, { type = 'bandpass', f = 3000, to = f, q = 1, attack = 0.003 } = {}) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b); b.connect(g); g.connect(out); s.start(t, R() * 1.5, d + 0.05); }
  clay(out, t, v) { const f = 2900 + R() * 900; this.tone(out, f, t, 0.05, v * 0.5); this.tone(out, f * 1.83, t, 0.03, v * 0.3); this.hiss(out, t, 0.022, v * 0.9, { f: 5200, q: 0.8, attack: 0.001 }); this.tone(out, 520 + R() * 160, t, 0.03, v * 0.25); }
  // Play one sound. at: where it happens (x and z), or nothing for right here.
  play(name, at, vol = 1) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + 0.005, gap = { chips: 0.07, coin: 0.05, card: 0.04, flip: 0.04, step: 0.15 }[name] ?? 0.03; if (t - (this.last.get(name) ?? -9) < gap) return; this.last.set(name, t); const o = this.spot(at, vol), L = this.sounds[name]; if (L) L.call(this, o, t); this.played = (this.played || 0) + 1; (this.log ||= {})[name] = (this.log[name] || 0) + 1;
  }
  arp(o, t, notes, step, v, type = 'triangle', d = 0.28) { notes.forEach((n, i) => { this.tone(o, mid(n), t + i * step, d, v, type); this.tone(o, mid(n + 12), t + i * step, d * 0.7, v * 0.3); }); }
  slotTune(at, v, k) { if (!this.ctx || this.ctx.state !== 'running' || v < 0.01) return; const o = this.spot(at, v * 2.2), t = this.ctx.currentTime + 0.01, b = 72 + [0, 2, 4, 7][Math.floor(R() * 4)]; if (k < 0.45) for (let i = 0; i < 5; i++) this.sounds.stop.call(this, o, t + i * 0.24); else if (k < 0.75) this.arp(o, t, [0, 4, 7, 12].map(x => b + x), 0.08, 0.09); else if (k < 0.9) this.arp(o, t, [0, 7, 4, 12, 7, 16].map(x => b + x), 0.07, 0.08, 'square', 0.12); else for (let i = 0; i < 9; i++) this.sounds.coin.call(this, o, t + i * 0.07); }
  get sounds() { return SOUNDS; }
  // ---------- the lounge band: electric piano, upright bass and brushes, never the same twice ----------
  lounge() {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.s.sound.music || !this.s.sound.master) { if (c) this.next = Math.max(this.next, c.currentTime + 0.1); return; } if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.1;
    while (this.next < c.currentTime + 0.6) {
      const B = 60 / 84, t = this.next, i = this.bar % 16, [root, shape] = TUNE[i], after = TUNE[(i + 1) % 16][0], sw = 0.64, chord = shape.map(n => { let k = root + n; while (k < 55) k += 12; while (k > 71) k -= 12; return k; }).sort((a, b) => a - b), out = this.near;
      const hit = R(); for (const [at, len, v] of hit < 0.4 ? [[0, 2.6, 0.9]] : hit < 0.75 ? [[0, 1.2, 0.8], [2 + sw, 1.1, 0.6]] : [[sw, 1.4, 0.75], [3, 0.8, 0.5]]) chord.forEach((n, k) => this.keys(out, n, t + at * B + k * 0.012, len * B, 0.05 * v));
      const low = root > 47 ? root - 12 : root, walk = [low, low + (R() < 0.5 ? 7 : 5), low + (shape[1] || 4), after > 47 ? after - 12 + (R() < 0.5 ? 1 : -1) : after + (R() < 0.5 ? 1 : -1)]; walk.forEach((n, k) => { if (k % 2 && R() < 0.35) return; this.bass(out, n < 33 ? n + 12 : n, t + k * B, B * 0.9, 0.17 * (k ? 0.8 : 1)); });
      for (let k = 0; k < 4; k++) { this.hiss(out, t + k * B, 0.16, k % 2 ? 0.02 : 0.011, { f: 5200, q: 0.5, attack: 0.03 }); if (k % 2) this.hiss(out, t + (k + sw) * B, 0.05, 0.012, { type: 'highpass', f: 7600 }); if (k % 2) this.hiss(out, t + k * B, 0.035, 0.014, { type: 'highpass', f: 8200 }); }
      // a melody now and then, from the notes of the chord and its scale
      if (this.bar % 8 >= 2 && R() < 0.72) { let at = R() < 0.5 ? 0 : sw, n = this.mel ||= 76; while (at < 3.6) { const scale = [...shape, ...shape.map(x => x + 12), 2, 9, 14, 21].map(x => root % 12 + 60 + x).filter(x => x > 66 && x < 88); n = scale.sort((a, b) => Math.abs(a - n - (R() * 7 - 3.5)) - Math.abs(b - n - (R() * 7 - 3.5)))[0]; const len = [0.36, 0.64, 1, 1.6][Math.floor(R() * 4)]; if (R() < 0.8) this.keys(out, n, t + at * B, Math.max(0.4, len) * B, 0.055 + R() * 0.02); at += len; } this.mel = n; }
      this.bar++; this.next += 4 * B;
    }
  }
  keys(out, n, t, d, v) { const c = this.ctx, o = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), g = c.createGain(), f = mid(n); o.frequency.value = f; m.frequency.value = f * 2; mg.gain.setValueAtTime(f * 1.1, t); mg.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.5); m.connect(mg); mg.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(v * 0.35, t + Math.max(0.2, d * 0.7)); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.35); o.connect(g); g.connect(out); for (const x of [o, m]) { x.start(t); x.stop(t + d + 0.4); } }
  bass(out, n, t, d, v) { this.tone(out, mid(n), t, d, v, 'triangle', 1, 0.012); this.tone(out, mid(n) * 2, t, d * 0.4, v * 0.25, 'sine', 1, 0.006); this.hiss(out, t, 0.02, v * 0.12, { f: 900, q: 1 }); }
}
// Sixteen bars of soft jazz: [root note, chord shape]
const M7 = [4, 7, 11, 14], m7 = [3, 7, 10, 14], D7 = [4, 10, 14, 21], TUNE = [[41, M7], [38, m7], [43, m7], [36, D7], [45, m7], [38, m7], [43, m7], [36, D7], [46, M7], [39, D7], [45, m7], [38, D7], [43, m7], [36, D7], [41, M7], [36, D7]];
const SOUNDS = {
  chip(o, t) { this.clay(o, t, 0.34); if (R() < 0.5) this.clay(o, t + 0.035 + R() * 0.02, 0.18); },
  chips(o, t) { for (let i = 0, k = 4 + Math.floor(R() * 4), a = t; i < k; i++) { this.clay(o, a, 0.26 * (1 - i * 0.08)); a += 0.02 + R() * 0.035; } },
  card(o, t) { this.hiss(o, t, 0.13, 0.22, { f: 2600, to: 5600, q: 0.7, attack: 0.03 }); this.hiss(o, t + 0.11, 0.03, 0.1, { f: 1500, q: 0.8 }); },
  flip(o, t) { this.hiss(o, t, 0.05, 0.2, { f: 4200, to: 2400, q: 0.8, attack: 0.008 }); this.hiss(o, t + 0.07, 0.03, 0.3, { f: 1900, q: 0.9, attack: 0.001 }); this.tone(o, 230, t + 0.07, 0.04, 0.08); },
  shuffle(o, t) { for (let i = 0; i < 24; i++) this.hiss(o, t + i * 0.021 + R() * 0.006, 0.02, 0.05 + 0.09 * Math.sin(i / 24 * Math.PI), { f: 3000 + R() * 1800, q: 1.2, attack: 0.001 }); this.hiss(o, t + 0.56, 0.12, 0.13, { f: 3600, to: 1800, q: 0.6, attack: 0.02 }); },
  sweep(o, t) { this.hiss(o, t, 0.36, 0.13, { f: 1700, to: 3300, q: 0.6, attack: 0.12 }); },
  knock(o, t) { for (const d of [0, 0.13]) { this.tone(o, 170, t + d, 0.06, 0.34, 'sine', 0.7); this.hiss(o, t + d, 0.02, 0.12, { f: 700, q: 0.8 }); } },
  turn(o, t) { this.tone(o, 659, t, 0.35, 0.07); this.tone(o, 988, t + 0.09, 0.45, 0.06); },
  win(o, t) { this.arp(o, t, [67, 72, 76, 79], 0.085, 0.13); this.arp(o, t + 0.34, [84], 0.1, 0.12, 'triangle', 0.7); },
  small(o, t) { this.arp(o, t, [72, 76], 0.08, 0.09); },
  lose(o, t) { this.tone(o, 220, t, 0.3, 0.06, 'sine', 0.8); },
  bigwin(o, t) { [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79, 84]].forEach((c, i) => c.forEach((n, k) => { this.tone(o, mid(n), t + i * 0.24 + k * 0.012, i === 3 ? 1.6 : 0.3, 0.15, 'triangle'); this.tone(o, mid(n + 12), t + i * 0.24, i === 3 ? 1.2 : 0.25, 0.05, 'square'); })); for (let i = 0; i < 26; i++) this.tone(o, mid(84 + [0, 4, 7, 12, 16][i % 5]), t + 0.9 + i * 0.055, 0.16, 0.07); },
  spin(o, t) { this.tone(o, 160, t, 0.09, 0.3, 'triangle', 0.6); this.hiss(o, t + 0.03, 0.85, 0.08, { f: 600, to: 1500, q: 0.8, attack: 0.18 }); for (let i = 0; i < 11; i++) this.tone(o, mid(64 + [0, 3, 7, 10, 12][i % 5] + (i > 4 ? 12 : 0)), t + 0.05 + i * 0.075, 0.08, 0.035, 'square'); },
  stop(o, t) { this.tone(o, 125, t, 0.09, 0.4, 'sine', 0.55); this.hiss(o, t, 0.03, 0.18, { f: 1300, q: 0.9, attack: 0.001 }); },
  moon(o, t) { this.tone(o, 125, t, 0.09, 0.35, 'sine', 0.55); this.arp(o, t, [79, 86, 91], 0.06, 0.11, 'sine', 0.6); },
  tease(o, t) { for (let i = 0; i < 12; i++) this.tone(o, mid(60 + i), t + i * 0.08, 0.1, 0.05, 'triangle'); },
  free(o, t) { this.arp(o, t, [67, 71, 74, 79, 83, 86, 91], 0.09, 0.13, 'sine', 0.6); },
  coin(o, t) { const f = 1900 + R() * 700; this.tone(o, f, t, 0.12, 0.09); this.tone(o, f * 1.52, t, 0.09, 0.05); },
  dice(o, t) { for (const d of [0, 0.05 + R() * 0.03]) { this.tone(o, 900 + R() * 500, t + d, 0.03, 0.12, 'triangle', 0.7); this.hiss(o, t + d, 0.03, 0.22, { f: 1900 + R() * 900, q: 1.1, attack: 0.001 }); } },
  tick(o, t) { this.tone(o, 1500, t, 0.03, 0.12, 'triangle', 0.7); },
  hush(o, t) { this.tone(o, 880, t, 0.05, 0.16, 'sine', 0.8); this.tone(o, 1760, t, 0.02, 0.05, 'sine', 0.8); },
  peg(o, t) { this.hiss(o, t, 0.018, 0.3, { f: 2100, q: 1.4, attack: 0.001 }); this.tone(o, 820, t, 0.03, 0.12, 'triangle', 0.6); },
  ball(o, t) { this.hiss(o, t, 7.4, 0.13, { f: 1900, to: 700, q: 1.3, attack: 0.2 }); },
  drop(o, t) { let a = t; for (let i = 0; i < 9; i++) { this.tone(o, 2100 + R() * 1500, a, 0.035, 0.22 * (1 - i * 0.09), 'triangle'); this.hiss(o, a, 0.012, 0.16, { f: 4200, q: 1, attack: 0.001 }); a += 0.05 + R() * 0.09; } },
  glass(o, t) { const f = 2300 + R() * 900; for (const [k, v] of [[1, 0.1], [2.76, 0.05], [5.4, 0.025]]) this.tone(o, f * k, t, 0.5 / k + 0.1, v); },
  sip(o, t) { this.hiss(o, t, 0.3, 0.05, { f: 900, to: 2300, q: 2, attack: 0.1 }); this.tone(o, 190, t + 0.42, 0.09, 0.09, 'sine', 0.6); },
  lighter(o, t) { this.tone(o, 3300, t, 0.09, 0.08); this.hiss(o, t, 0.02, 0.2, { f: 3800, q: 1, attack: 0.001 }); this.hiss(o, t + 0.2, 0.07, 0.24, { f: 5200, q: 0.7, attack: 0.004 }); this.hiss(o, t + 0.27, 0.6, 0.05, { f: 500, q: 0.6, attack: 0.08 }); this.tone(o, 2500, t + 1.25, 0.07, 0.09); },
  clap(o, t) { for (let i = 0; i < 9; i++) { const a = t + .16 + i * .334 + R() * .012, f = 1100 + R() * 500; this.hiss(o, a, .026, .34, { f, q: .9, attack: .001 }); this.hiss(o, a + .004, .07, .07, { f: f * .6, q: .7, attack: .002 }); } },
  kiss(o, t) { this.hiss(o, t, .05, .16, { f: 2600, to: 4200, q: 2.5, attack: .02 }); this.tone(o, 900, t + .045, .05, .13, 'sine', 1.7); },
  laugh(o, t) { for (let i = 0; i < 6; i++) { const a = t + .1 + i * .19, f = 205 - i * 7, c = this.ctx, s = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f * 1.16, a); s.frequency.linearRampToValueAtTime(f * .9, a + .12); b.type = 'bandpass'; b.Q.value = 1.6; b.frequency.value = 780 - i * 20; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.1 * (1 - i * .1), a + .02); g.gain.exponentialRampToValueAtTime(.0001, a + .14); s.connect(b); b.connect(g); g.connect(o); s.start(a); s.stop(a + .16); this.hiss(o, a, .05, .03, { f: 1500, q: .7, attack: .01 }); } },
  hum(o, t) { this.tone(o, 55, t, 2.6, 0.16, 'sine'); this.tone(o, 82, t + 0.1, 2.4, 0.05, 'triangle'); this.hiss(o, t, 2.4, 0.05, { f: 160, to: 240, q: 0.6, attack: 0.5 }); },
  ding(o, t) { this.tone(o, 1318, t, 1.1, 0.1, 'sine'); this.tone(o, 1046, t + 0.2, 1.3, 0.09, 'sine'); this.hiss(o, t + 0.4, 0.8, 0.05, { f: 900, to: 450, q: 0.7, attack: 0.2 }); },
  lift(o, t) { this.tone(o, 1046, t, 0.9, 0.09, 'sine'); this.tone(o, 784, t + 0.22, 1.1, 0.08, 'sine'); this.hiss(o, t + 0.35, 0.8, 0.05, { f: 500, to: 900, q: 0.7, attack: 0.2 }); },
  puff(o, t) { this.hiss(o, t, 0.9, 0.05, { f: 1500, to: 800, q: 0.6, attack: 0.25 }); },
  sit(o, t) { this.hiss(o, t, 0.25, 0.1, { f: 420, q: 0.8, attack: 0.05 }); this.tone(o, 95, t + 0.05, 0.12, 0.13); },
  step(o, t) { const m = this.marble; this.hiss(o, t, m ? 0.03 : 0.06, m ? 0.13 : 0.07, { f: m ? 1700 : 380, q: 0.9, attack: 0.002 }); this.tone(o, m ? 190 : 85, t, 0.05, m ? 0.1 : 0.12, 'sine', 0.7); },
  buy(o, t) { this.tone(o, 1320, t, 0.12, 0.12); this.tone(o, 1980, t + 0.09, 0.5, 0.12); for (let i = 0; i < 4; i++) SOUNDS.coin.call(this, o, t + 0.12 + i * 0.05); },
  quest(o, t) { this.arp(o, t, [72, 79, 84, 88], 0.12, 0.1, 'sine', 0.7); },
  cheer(o, t) { for (let i = 0; i < 9; i++) { const a = t + R() * 0.28, f = 180 + R() * 260, d = 0.6 + R() * 0.6, c = this.ctx, s = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f, a); s.frequency.linearRampToValueAtTime(f * (1.2 + R() * 0.3), a + d * 0.35); s.frequency.linearRampToValueAtTime(f * 0.95, a + d); b.type = 'bandpass'; b.Q.value = 2.4; b.frequency.setValueAtTime(600, a); b.frequency.linearRampToValueAtTime(1150, a + d * 0.4); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.045, a + 0.09); g.gain.exponentialRampToValueAtTime(0.0001, a + d); s.connect(b); b.connect(g); g.connect(o); s.start(a); s.stop(a + d + 0.03); } for (let i = 0; i < 46; i++) this.hiss(o, t + 0.25 + R() * 1.9, 0.02, 0.05 + R() * 0.06, { f: 1200 + R() * 1100, q: 1.1, attack: 0.001 }); },
};
