// The player: walking, collisions, choosing a seat, and the third/first person camera.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, damp, dampAngle, angleDiff, T, keepOut } from './util.js';
import { floorY } from './world.js';
import { railLift } from './tables.js';
import { Person, PLAYER_SPEC } from './people.js';
import { needs } from './items.js';
import { EMOTE, play } from './emotes.js';

const R = 0.27, UP = new THREE.Vector3(0, 1, 0);
const ease = t => t * t * (3 - 2 * t), tmp = new THREE.Vector3();
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Player {
  constructor(scene, W, camera) {
    this.W = W; this.cam = camera; this.p = new Person(scene, PLAYER_SPEC); this.group = this.p.group;
    this.pos = this.group.position; this.pos.set(...[0, 2, 1].map(i => (i === 2 ? 0 : W.at.spawn[i]))); this.yaw = Math.PI; this.camYaw = Math.PI; this.camPitch = 0.12; this.dist = 2.9; this.curDist = 2.9;
    this.vel = new THREE.Vector2(); this.keys = new Set(); this.mode = 'walk'; this.seat = null; this.blend = 0; this.lookYaw = 0; this.lookPitch = 0; this.sens = 1; this.focus = null; this.t = 0; this.status = 0;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.6), transparent: true, opacity: 0.9, depthWrite: false })); ring.rotation.x = -Math.PI / 2;
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 1 } }, vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;uniform float a;void main(){gl_FragColor=vec4(vec3(1.,.66,.25)*pow(1.-h,2.)*.55*a,1.);}' })); glow.position.y = 0.25;
    this.mark = new THREE.Group(); this.mark.add(ring, glow); this.mark.visible = false; this.glow = glow; scene.add(this.mark);
    this.refresh();
  }
  // After a change of floor: what the camera must not pass through.
  refresh() {
    const W = this.W; 
    this.boxes = W.boxes.filter(b => !b.see && b.h > 1.3 && (b.x1 - b.x0 > 1.4 || b.z1 - b.z0 > 1.4 || (b.h === 9 && Math.max(b.x1 - b.x0, b.z1 - b.z0) > 0.9))); this.side = 0.5; this.curDist = this.dist;
  }
  look(dx, dy) {
    const m = Math.hypot(dx, dy), t = performance.now(); if (!Number.isFinite(m)) return; if (t - (this.lookT || 0) > 120) this.lookM = 40; this.lookT = t; const cap = Math.max(90, this.lookM * 5); this.lookM += (Math.min(m, cap) - this.lookM) * 0.25; if (m > cap) return;
    this.aim = null; const k = 0.0022 * this.sens; this.looked = (this.looked || 0) + Math.abs(dx) + Math.abs(dy);
    if (this.mode === 'seated' || (this.mode === 'sitting' && this.blend > 0.5)) { this.lookYaw = clamp(this.lookYaw - dx * k, -1.35, 1.35); this.lookPitch = clamp(this.lookPitch - dy * k, -1.12, 0.62); }
    else { this.camYaw -= dx * k; this.camPitch = clamp(this.camPitch + dy * k, -0.55, 1.05); }
  }
  steer(dt, K) {
    const on = c => (K.has(c) ? 1 : 0), seat = this.mode === 'seated', x = seat || this.mode === 'walk' ? on('ArrowRight') - on('ArrowLeft') : 0, y = seat ? on('ArrowDown') - on('ArrowUp') : 0, t = this.turned ||= [0, 0]; t[0] = damp(t[0], x, 9, dt); t[1] = damp(t[1], y, 9, dt); if (Math.abs(t[0]) + Math.abs(t[1]) < .004) return; if (x || y) { this.aim = null; this.looked = (this.looked || 0) + 200 * dt; }
    if (seat) { this.lookYaw = clamp(this.lookYaw - t[0] * 1.5 * dt, -1.35, 1.35); this.lookPitch = clamp(this.lookPitch - t[1] * 1.1 * dt, -1.12, .62); } else this.camYaw -= t[0] * 2.3 * dt;
  }
  zoom(d) { this.dist = clamp(this.dist + d, 1.5, 4.6); }

  // ---- seats ----
  findSeat(crowd) {
    this.focus = null; this.taken = null; if (this.mode !== 'walk') return;
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw); let best = 1e9, bt = 1e9;
    for (const s of this.W.seats) {
      const dx = s.x - this.pos.x, dz = s.z - this.pos.z, d = Math.hypot(dx, dz); if (d > 1.45 || Math.abs(s.y - this.pos.y) > 0.5) continue;
      const score = d - 0.55 * (dx * fx + dz * fz) / (d || 1); if (s.taken) { if (score < bt) { bt = score; this.taken = s; } } else if (score < best) { best = score; this.focus = s; }
    }
    if (this.focus) this.taken = null;
  }
  // Status still needed for a seat, or 0 if you may sit there.
  bars(s) { if (this.W.floor === 6) return 0; const n = needs(s?.table?.tierKey); return this.status < n ? n : 0; }
  sit(s = this.focus) {
    if (!s || s.taken || this.mode !== 'walk' || this.bars(s)) return false;
    s.taken = 'player'; this.seat = s; this.lean = this.leanTo = 0; this.leanAt = this.leanGoal = null; this.aim = this.gest = this.emote = null; this.mode = 'approach'; this.time = 0; this.vel.set(0, 0);
    const f = s.f = [Math.sin(s.yaw), Math.cos(s.yaw)], r = [Math.cos(s.yaw), -Math.sin(s.yaw)];
    if (s.kind === 'lounge') s.entry = [s.x + f[0] * 0.68, s.z + f[1] * 0.68]; else if (s.stand) s.entry = [s.x - f[0] * 0.5, s.z - f[1] * 0.5];
    else { const side = Math.sign((this.pos.x - s.x) * r[0] + (this.pos.z - s.z) * r[1]) || 1, back = s.chair ? 0.38 : 0.12; s.entry = [s.x + r[0] * side * 0.42 - f[0] * back, s.z + r[1] * side * 0.42 - f[1] * back]; }
    if (s.kind !== 'lounge') { tmp.set(s.entry[0], s.y, s.entry[1]); keepOut(this.W, tmp, 0.2, s.y); if (Math.hypot(tmp.x - s.entry[0], tmp.z - s.entry[1]) < 0.3) s.entry = [tmp.x, tmp.z]; } this.from = [this.pos.x, this.pos.z, this.yaw]; this.fromY = this.pos.y; this.travel = clamp(Math.hypot(s.entry[0] - this.pos.x, s.entry[1] - this.pos.z) / 1.9, 0.25, 1.1);
    // first look: at the table from this exact chair
    const eye = this.eye(new THREE.Vector3(), 0); this.lookYaw = 0; this.lookPitch = -0.12;
    if (s.look) { const dx = s.look[0] - eye.x, dz = s.look[2] - eye.z; this.lookYaw = clamp(angleDiff(s.yaw, Math.atan2(dx, dz)), -0.9, 0.9); this.lookPitch = clamp(Math.atan2(s.look[1] - eye.y, Math.hypot(dx, dz)) - (s.kind === 'slot' ? 0.03 : 0.07), -0.66, 0.1); }
    return true;
  }
  // At a live table: turn to look at a point, reach out, tap for a card or wave it off.
  glance(v) { this.aim = v; }
  reach(v) { this.gest = { kind: 'reach', v, t: 0, dur: 0.65 }; }
  gesture(kind) { this.gest = { kind, t: 0, dur: kind === 'wave' ? 0.8 : 0.55 }; }
  stand() { if (this.mode !== 'seated') return false; this.leanTo = 0; this.aim = null; this.mode = 'standing'; this.time = 0; this.camYaw = this.seat.yaw + this.lookYaw * 0.6; this.camPitch = 0.16; return true; }
  // An emote ends when you walk off (if it needs both feet), reach for something, or sip.
  perform(dt, move) {
    const e = this.emote; if (!e) return; const seat = this.mode === 'seated'; if (this.held?.act || this.gest || (EMOTE[e.id].feet && (move || seat))) { this.emote = null; return; }
    if (!play(this.p, e, dt, { busy: [this.held?.carries && !seat, this.held?.smokes && !seat], near: seat && this.p.headOn === false, move, seat })) this.emote = null;
  }
  slideChair(back) {
    const s = this.seat; if (!s?.chair) return; const key = s.chair.list === this.W.chairBase.hi ? 'hi' : 'lo', m = T(s.x - s.f[0] * back, s.y, s.z - s.f[1] * back, s.yaw);
    this.W.chairMeshes[key].set(s.chair.i, m);
  }
  eye(out, pitch) { const s = this.seat, down = Math.max(0, -pitch), n = this.leanAt ? 0 : this.lean || 0, fw = s.kind === 'lounge' ? -0.06 : (s.stand ? 0.3 : 0.12) + down * 0.07 + n * 0.36; out.set(s.x + s.f[0] * fw, s.y + s.h + 0.8 + n * 0.3 - down * 0.03 - (s.kind === 'lounge' ? 0.02 : 0), s.z + s.f[1] * fw); if (this.leanAt && this.lean) out.lerp(this.leanAt, this.lean); return out; }

  // ---- movement ----
  near() { const p = this.pos, a = this.around ||= { x: 1e9, z: 1e9, of: null, l: [] }; if (a.of !== this.W.boxes || a.n !== this.W.boxes.length || Math.hypot(p.x - a.x, p.z - a.z) > 1.5) { a.of = this.W.boxes; a.n = a.of.length; a.x = p.x; a.z = p.z; a.l = a.of.filter(b => Math.hypot(p.x - clamp(p.x, b.x0, b.x1), p.z - clamp(p.z, b.z0, b.z1)) < R + 1.7); } return a.l; }
  collide(crowd) {
    const p = this.pos, y = p.y;
    for (let it = 0; it < 3; it++) {
      for (const b of this.near()) {
        if (b.h < y + 0.25 || b.y0 > y + 1.7) continue; const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (R - d) / d; p.x += dx * k; p.z += dz * k; }
        else { const o = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], m = Math.min(...o), i = o.indexOf(m); if (i === 0) p.x = b.x0 - R; if (i === 1) p.x = b.x1 + R; if (i === 2) p.z = b.z0 - R; if (i === 3) p.z = b.z1 + R; }
      }
      const push = (x, z, r) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), q = r + R; if (d < q) { const k = d > 1e-4 ? (q - d) / d : 0; p.x += dx * k || 0.001; p.z += dz * k; } };
      for (const c of this.W.circles) if (c.h > y + 0.2) push(c.x, c.z, c.r); for (const n of crowd.list) if (n.solid && n.group.visible) push(n.group.position.x, n.group.position.z, n.solid);
    }
  }
  update(dt, crowd) {
    this.t += dt; const P = this.p, K = this.keys, s = this.seat; P.busyL = P.busyR = false; this.steer(dt, K); if (this.mode === 'studio') { this.studio.pose(dt); this.blend = 0; return; } if (this.mode === 'wheel') { this.wheel.pose(dt); this.blend = 0; return; }
    if (this.mode === 'walk') {
      const f = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0), r = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0), run = K.has('ShiftLeft') || K.has('ShiftRight'), l = Math.hypot(f, r) || 1, v = f || r ? (run ? 4.4 : 1.95) : 0;
      const sy = Math.sin(this.camYaw), cy = Math.cos(this.camYaw), wx = (sy * f - cy * r) / l * v, wz = (cy * f + sy * r) / l * v, gx = wx - this.vel.x, gz = wz - this.vel.y, gap = Math.hypot(gx, gz), a = Math.min(1, (v ? (run ? 7.5 : 6.5) : 8.5) * dt / (gap || 1)) || 0, was = Math.hypot(this.vel.x, this.vel.y); this.vel.x += gx * a; this.vel.y += gz * a; const push = damp(this.push || 0, clamp((Math.hypot(this.vel.x, this.vel.y) - was) / Math.max(dt, 1e-3), -9, 9), 9, dt); this.push = push;
      const ox = this.pos.x, oz = this.pos.z; const n = Math.max(1, Math.ceil(Math.hypot(this.vel.x, this.vel.y) * dt / 0.12)); for (let i = 0; i < n; i++) { this.pos.x += this.vel.x * dt / n; this.pos.z += this.vel.y * dt / n; this.collide(crowd); }
      this.pos.y = damp(this.pos.y, floorY(this.pos.x, this.pos.z), 16, dt); this.speed = damp(this.speed || 0, Math.min(Math.hypot(this.vel.x, this.vel.y), Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-3) * 1.05), 14, dt);
      // turn with some weight: the body swings round, leaning into it; standing still, it steps round when you look far to one side
      const moving = this.speed > 0.12; let off = v ? angleDiff(this.yaw, Math.atan2(wx, wz)) : 0;
      // turning right round: keep to the side the turn began on, so it can never flip half way
      if (Math.abs(off) > 2.2) { if (!this.way) this.way = Math.sign(off); if (Math.sign(off) !== this.way) off += this.way * TAU; } else this.way = 0;
      this.spin = damp(this.spin || 0, clamp(off * 10, -11, 11), v ? 18 : 30, dt); this.yaw = (this.yaw + this.spin * dt) % TAU; this.group.rotation.y = this.yaw;
      if (moving) P.walk(this.speed, dt); else P.stand(); if (moving && P.contact) this.onStep?.(); P.tgt.lean += clamp(push * 0.016, -0.1, 0.1); P.tgt.roll -= clamp(this.spin * this.speed * 0.012, -0.12, 0.12); { const a = angleDiff(this.yaw, this.camYaw); P.tgt.hyaw = clamp(a, -1.2, 1.2) * (moving ? 0.35 : 0.6) * (1 - smooth(1.5, 2.6, Math.abs(a))); } P.tgt.hp = clamp(this.camPitch - 0.1, -0.3, 0.4) * 0.5;
      this.blend = Math.max(0, this.blend - dt / 1.0); P.handRate = 16; this.held?.pose(dt); this.perform(dt, moving); P.apply(dt, this.speed > 0.12 ? 18 : 9); return;
    }
    this.time += dt; this.lean = damp(this.lean || 0, this.leanTo || 0, 4, dt); if (this.leanGoal) { if (!this.leanAt || this.lean < 0.02) this.leanAt = this.leanGoal.clone(); else this.leanAt.lerp(this.leanGoal, 1 - Math.exp(-3 * dt)); } if (this.gest && (this.gest.t += dt / this.gest.dur) >= 1) this.gest = null;
    if (this.aim && this.mode === 'seated') { const e = this.eye(new THREE.Vector3(), this.lookPitch), dx = this.aim.x - e.x, dz = this.aim.z - e.z, y = clamp(angleDiff(s.yaw, Math.atan2(dx, dz)), -1.35, 1.35), q = clamp(Math.atan2(this.aim.y - e.y, Math.hypot(dx, dz)), -1.12, 0.62); this.lookYaw = damp(this.lookYaw, y, 4, dt); this.lookPitch = damp(this.lookPitch, q, 4, dt); if (Math.abs(this.lookYaw - y) + Math.abs(this.lookPitch - q) < 0.01 && Math.abs(this.lean - this.leanTo) < 0.02) this.aim = null; }
    if (this.mode === 'approach') {
      const q = Math.min(1, this.time / this.travel), dx = s.entry[0] - this.from[0], dz = s.entry[1] - this.from[1]; this.pos.x = lerp(this.from[0], s.entry[0], q); this.pos.z = lerp(this.from[1], s.entry[1], q); if (q < 1) { const k = Math.min(1, (1 - q) * 5); tmp.copy(this.pos); keepOut(this.W, tmp, 0.24, s.y); this.pos.x = lerp(this.pos.x, tmp.x, k); this.pos.z = lerp(this.pos.z, tmp.z, k); } this.pos.y = damp(this.pos.y, s.y, 14, dt);
      const go = Math.hypot(dx, dz) > 0.2 ? Math.atan2(dx, dz) : s.yaw; this.yaw = dampAngle(this.yaw, q < 0.55 ? go : s.yaw, 10, dt); this.group.rotation.y = this.yaw; P.walk(Math.min(2, Math.hypot(dx, dz) / this.travel), dt); P.tgt.hyaw = 0; this.slideChair(0.4 * ease(q)); this.held?.pose(dt); P.apply(dt, 14); if (q >= 1) { this.mode = 'sitting'; this.time = 0; } return;
    }
    if (this.mode === 'sitting') {
      const q = Math.min(1, this.time / 0.95), a = ease(clamp(q / 0.55, 0, 1)), b = ease(clamp((q - 0.4) / 0.6, 0, 1)), off = s.chair ? 0.4 * (1 - b) : 0, sx = s.x - s.f[0] * off, sz = s.z - s.f[1] * off; this.pos.x = lerp(s.entry[0], sx, a); this.pos.z = lerp(s.entry[1], sz, a); this.pos.y = s.y; this.yaw = dampAngle(this.yaw, s.yaw, 12, dt); this.group.rotation.y = this.yaw; this.slideChair(off); this.seatedPose(); if (q < 0.25 && !s.stand) P.tgt.hy = 0.93; this.held?.pose(dt); P.apply(dt, 7);
      if (this.time > 0.5) this.blend = Math.min(1, this.blend + dt / (still ? 0.05 : 1)); if (q >= 1 && this.blend >= 1) this.mode = 'seated'; return;
    }
    if (this.mode === 'seated') { this.pos.set(s.x, s.y, s.z); this.group.rotation.y = this.yaw = s.yaw; this.slideChair(0); this.seatedPose(); this.held?.pose(dt); this.perform(dt, false); P.apply(dt, 8); return; }
    if (this.mode === 'standing') {
      this.blend = Math.max(0, this.blend - dt / (still ? 0.05 : 1)); const q = clamp((this.time - 0.15) / 0.9, 0, 1), a = ease(clamp((q - 0.35) / 0.65, 0, 1)), off = s.chair ? 0.4 * ease(clamp(q / 0.5, 0, 1)) : 0; this.pos.x = lerp(s.x - s.f[0] * off, s.entry[0], a); this.pos.z = lerp(s.z - s.f[1] * off, s.entry[1], a); this.slideChair(q < 0.75 ? off : off * (1 - (q - 0.75) / 0.25)); if (q > 0.2) P.stand(); else this.seatedPose(); this.held?.pose(dt); P.apply(dt, 7);
      if (q >= 1 && this.blend <= 0) { this.slideChair(0); s.taken = false; this.seat = null; this.mode = 'walk'; this.speed = 0; }
    }
  }
  seatedPose() {
    const P = this.p, s = this.seat, L = s.kind === 'lounge'; if (s.stand) { P.stand(); P.tgt.lean = 0.05; } else P.sit(s.h, L ? { recline: 0.2, lean: 0 } : { lean: 0.07 }); P.tgt.twist = 0; P.handRate = 7; P.tgt.hyaw = this.lookYaw * 0.8; P.tgt.hp = -this.lookPitch * 0.7;
    const br = Math.sin(this.t * 1.3) * 0.003, tap = Math.max(0, Math.sin(this.t * 0.7) - 0.93) * 0.18;
    if (L) for (const k of [1, -1]) P.arm(k, k * 0.18, 0.61, 0.33, [-k * 0.12, -0.05, 1], [0, -1, 0], [k, -0.4, -0.3]);
    else { const y = s.top - s.y + (s.kind === 'slot' ? 0.055 : 0.062), dice = s.kind === 'craps', z = dice ? 0.28 : s.reach + (s.kind === 'slot' ? 0 : 0.075); for (const k of [1, -1]) P.arm(k, k * 0.175, y + (dice ? 0.237 : railLift(s, k * 0.175, z)) + br + (k < 0 ? tap : 0), z, [-k * 0.24, -0.14, 1], [k * 0.05, -1, 0], [k, -0.55, -0.25]);
      if (this.lean) P.tgt.lean += this.lean * 0.16;
      const g = this.gest; if (g) { const e = Math.sin(g.t * Math.PI), a = P.tgt.aR, h = s.top - s.y; P.handRate = 16; if (g.kind === 'reach') { P.local(g.v, tmp); const d = Math.hypot(tmp.x, tmp.z), m = Math.min(1, 0.78 / d); a.p.set(lerp(a.p.x, tmp.x * m, e), lerp(a.p.y, h + 0.075, e), lerp(a.p.z, tmp.z * m - 0.06, e)); P.tgt.lean += 0.14 * e; } else if (g.kind === 'tap') { a.p.z += 0.09 * e; a.p.y += 0.02 * e + 0.035 * Math.abs(Math.sin(g.t * TAU)); } else { a.p.x += Math.sin(g.t * TAU * 1.5) * 0.08; a.p.z += 0.09 * e; a.p.y += 0.05 * e; } }
    }
  }

  // ---- camera ----
  hit(a, b, pad) { // nearest obstruction between two points, 0..1
    let best = 1; const d = [b.x - a.x, b.y - a.y, b.z - a.z], o = [a.x, a.y, a.z];
    for (const c of this.boxes) { const lo = [c.x0 - pad, c.y0 - pad, c.z0 - pad], hi = [c.x1 + pad, c.h + pad, c.z1 + pad]; let t0 = 0, t1 = best, ok = true; for (let i = 0; i < 3 && ok; i++) { if (Math.abs(d[i]) < 1e-6) { if (o[i] < lo[i] || o[i] > hi[i]) ok = false; continue; } let u = (lo[i] - o[i]) / d[i], v = (hi[i] - o[i]) / d[i]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) ok = false; } if (ok && t0 > 0) best = Math.min(best, t0); }
    return best;
  }
  // The camera hangs a little behind the walk and carries a trace of its rhythm.
  follow(dt, h) {
    const p = this.pos, a = this.at || (this.at = p.clone()); if (still || this.mode !== 'walk' || a.distanceToSquared(p) > 1) a.copy(p); else { a.x = damp(a.x, p.x, 13, dt); a.z = damp(a.z, p.z, 13, dt); a.y = damp(a.y, p.y, 10, dt); }
    const k = still || this.mode !== 'walk' ? 0 : clamp((this.speed || 0) / 4.4, 0, 1); this.sway = damp(this.sway || 0, k, 5, dt); const q = this.p.phase; return new THREE.Vector3(a.x, a.y + h - Math.cos(q * 2 - 0.5) * 0.02 * this.sway, a.z);
  }
  camera(dt) {
    if (this.mode === 'studio' || this.mode === 'wheel') { (this.mode === 'wheel' ? this.wheel : this.studio).camera(dt); this.group.visible = true; return; }
    const c = this.cam, cy = Math.cos(this.camPitch), dir = new THREE.Vector3(Math.sin(this.camYaw) * cy, -Math.sin(this.camPitch), Math.cos(this.camYaw) * cy), right = new THREE.Vector3(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw));
    const piv = this.follow(dt, lerp(1.56, 1.3, this.mode === 'walk' ? 0 : this.blend)), sh = piv.clone().addScaledVector(right, 0.5), car = this.car && !this.seat, k0 = car ? 0 : Math.max(0, this.hit(piv, sh, 0.16) - 0.05) * 0.5; this.side = damp(this.side ?? 0.5, k0, k0 < (this.side ?? 0.5) ? 14 : 3, dt); sh.copy(piv).addScaledVector(right, this.side); const want = sh.clone().addScaledVector(dir, -this.dist), k = car ? 0 : this.hit(sh, want, 0.16), len = this.dist * k, top = (this.W.rooms[this.W.roomOf(piv.x, piv.z)]?.tall ? 8.1 : 4.25);
    this.curDist = damp(this.curDist, len, len < this.curDist ? (car ? 6 : 16) : 2.6, dt); const tp = sh.clone().addScaledVector(dir, -this.curDist); tp.y = clamp(tp.y, floorY(tp.x, tp.z) + 0.25, top); if (this.shake) tp.y += Math.sin(this.t * 41) * 0.0022 * this.shake + Math.sin(this.t * 23) * 0.0016 * this.shake; const tq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), dir, UP));
    let fov = 58 + (this.rush = still ? 0 : damp(this.rush || 0, this.mode === 'walk' ? smooth(2.4, 4.3, this.speed || 0) * 5 : 0, 4, dt)), b = ease(clamp(this.blend, 0, 1));
    if (this.seat && b > 0) { const fp = this.eye(new THREE.Vector3(), this.lookPitch), y = this.seat.yaw + this.lookYaw, cp = Math.cos(this.lookPitch), fd = new THREE.Vector3(Math.sin(y) * cp, Math.sin(this.lookPitch), Math.cos(y) * cp), fq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), fd, UP)); tp.lerp(fp, b); tp.y += Math.sin(b * Math.PI) * 0.12; tq.slerp(fq, b); fov = lerp(fov, 66 + (this.lean || 0) * 5, b); }
    c.position.copy(tp); c.quaternion.copy(tq); const portrait = c.aspect >= 1 ? 0 : this.seat?.kind === 'slot' ? 14 + 16 * (this.lean || 0) : 14; if (Math.abs(c.fov - fov - portrait) > 0.01) { c.fov = fov + portrait; c.updateProjectionMatrix(); }
    const near = this.seat ? b > 0.62 : this.curDist < 0.55; this.p.setHead(!near); this.group.visible = this.seat || this.curDist > 0.4;
  }
  marker(dt) { const f = this.focus; this.mark.visible = !!f; if (f) { this.mark.position.set(f.x, f.y + 0.03, f.z); const p = 1 + Math.sin(this.t * 4) * 0.05; this.mark.scale.set(p, 1, p); this.glow.material.uniforms.a.value = 0.75 + Math.sin(this.t * 4) * 0.25; } }
}
