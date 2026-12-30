// Characters: posing, inverse kinematics for the arms, and what guests and staff do.
import * as THREE from 'three';
import { dealHands, restAt } from './hands.js';
import { TAU, clamp, lerp, smooth, damp, dampAngle, angleDiff, rng, lathe, T, cyl, keepOut } from './util.js';
import { floorY } from './world.js';
import { railLift } from './tables.js';
import { BONES, UPPER, FORE, THIGH, SHIN, HIP_Y, joints, makeSkeleton } from './body.js';
import { CLOTH, LINED, handGeometry, keyOf, later, ready, sew, wearing, work } from './tailor.js';
import { dress, near } from './dress.js';
import { Cups, Flock } from './far.js';
import { Robe } from './skirt.js';
import { ANSWERS, EMOTE, play } from './emotes.js';

const V = () => new THREE.Vector3(), Qt = () => new THREE.Quaternion(), Q2 = Math.SQRT1_2;

// ---------- what the staff wears ----------
const uniform = (id, slot, v) => ({ id: 'x-' + id, slot, v });
const DEALER = { top: uniform('dealer', 'top', { style: 'waist', c: '#16131a', c2: '#f4f0e8', tie: '#0b0809', r: .62, gold: 1 }), bottom: 's-trousers', shoes: 's-shoes' }, WAITER = { top: uniform('waiter', 'top', { style: 'waist', c: '#4c0c1b', c2: '#f4f0e8', tie: '#0b0809', r: .6, gold: 1 }), bottom: 's-trousers', shoes: 's-shoes' };
const GUARD = { jacket: uniform('guard', 'jacket', { style: 'suit', c: '#0b0b0d', r: .74 }), top: uniform('guardshirt', 'top', { style: 'formal', c: '#f2eee6', tie: '#0b0b0d', r: .7 }), bottom: 's-trousers', shoes: 's-shoes' }, HOST = { dress: 'red', shoes: 's-heels', necklace: 'pearls' }, PIANIST = { jacket: 's-jacket', top: 'tuxshirt', bottom: 's-trousers', shoes: 'patent' };
// ---------- what guests wear, taken from the Boutique: every day, dressed up, and for the upper floors ----------
const fit = s => { const o = {}; for (const p of s.split(' ')) { const [k, v] = p.split(':'); o[{ j: 'jacket', t: 'top', b: 'bottom', d: 'dress', s: 'shoes', g: 'glasses', h: 'hat', n: 'necklace', w: 'watch' }[k]] = v; } return o; };
const MEN = [['j:s-jacket t:s-shirt b:s-trousers s:s-shoes', 'j:blazer t:oxfordshirt b:chinos s:loafers', 'j:pin t:blackformal b:pintrous s:patent', 't:oxfordshirt b:jeans s:loafers', 't:roll b:chinos s:chelsea', 'j:cordjacket t:roll b:jeans s:chelsea', 'j:houndblazer t:oxfordshirt b:s-trousers s:brogues', 'j:biker t:greytee b:blackjeans s:chelsea', 'j:denim t:tee b:chinos s:trainers', 't:silk b:s-trousers s:loafers', 't:waistcoat b:pintrous s:s-shoes', 't:bowling b:chinos s:loafers'],
  ['j:s-jacket t:tuxshirt b:s-trousers s:patent', 'j:ivory t:tuxshirt b:velvtrous s:patent', 'j:velvet t:tuxshirt b:velvtrous s:patent', 'j:pin t:blackformal b:pintrous s:patent', 'j:peacock t:tuxshirt b:velvtrous s:patent', 'j:whitesuit t:blackformal b:whitetrous s:brogues', 'j:s-jacket t:s-shirt b:s-trousers s:s-shoes', 't:waistcoat b:pintrous s:brogues', 'j:blazer t:roll b:s-trousers s:chelsea', 'j:pin t:oxfordshirt b:pintrous s:brogues'],
  ['j:tartanjacket t:tuxshirt b:s-trousers s:patent', 'j:brocade t:tuxshirt b:velvtrous s:patent', 'j:decotux t:tuxshirt b:s-trousers s:patent', 'j:velvet t:tuxshirt b:velvtrous s:patent', 'j:ivory t:tuxshirt b:velvtrous s:patent', 'j:q-emerald t:tuxshirt b:velvtrous s:patent', 'j:s-jacket t:tuxshirt b:s-trousers s:patent', 'j:peacock t:blackformal b:velvtrous s:patent', 'j:whitesuit t:blackformal b:whitetrous s:brogues']].map(l => l.map(fit));
const WOMEN = [['d:s-dress s:s-heels', 'd:polka s:redheels', 'd:navydress s:nudeheels', 't:silk b:pencil s:s-heels', 't:roll b:pleats s:chelsea', 'j:s-jacket t:silk b:s-trousers s:s-heels', 't:tee b:jeans s:trainers', 'j:biker t:greytee b:blackjeans s:chelsea', 'd:sun s:nudeheels', 't:silk b:chinos s:nudeheels', 'd:red s:s-heels', 'd:tartandress s:s-heels'],
  ['d:red s:redheels', 'd:emerald s:goldheels', 'd:navydress s:nudeheels', 'd:goldgown s:goldheels', 't:sequintop b:leathers s:redheels', 't:sequintop b:pencil s:s-heels', 'd:s-dress s:s-heels', 'd:leoparddress s:s-heels', 'j:whitesuit t:silk b:whitetrous s:nudeheels'],
  ['d:emerald s:goldheels', 'd:goldgown s:goldheels', 'd:decogown s:goldheels', 'd:crystalgown s:s-heels', 'd:opalgown s:nudeheels', 'd:red s:redheels', 'd:navydress s:goldheels', 't:sequintop b:decoskirt s:goldheels']].map(l => l.map(fit));

const v1 = V(), v2 = V(), v3 = V(), v4 = V(), S = V(), q1 = Qt(), q2 = Qt(), qc = Qt(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
const REST = [1, -1].map(s => { const f = new THREE.Vector3(s * Q2, -Q2, 0), n = new THREE.Vector3(-s * Q2, -Q2, 0); return { f, inv: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(f, n), f, n)).invert() }; });

const mats = new Map(), memo = (k, f) => { if (!mats.has(k)) mats.set(k, f()); return mats.get(k); };
const DONE = new Set(); // shapes and pictures that have been made
// Put the triangles around the neck at the end of the list; answers how many corners come before them.
function collarLast(g, sex) {
  if (g.userData.neck !== undefined) return g.userData.neck; const y0 = joints(sex)[3][1] - .06, a = g.index.array, P = g.attributes.position, body = [], neck = [];
  for (let i = 0; i < a.length; i += 3) { const A = a[i], B = a[i + 1], C = a[i + 2], y = (P.getY(A) + P.getY(B) + P.getY(C)) / 3, x = Math.abs(P.getX(A) + P.getX(B) + P.getX(C)) / 3; (y > y0 && x < .15 ? neck : body).push(A, B, C); }
  a.set(body); a.set(neck, body.length); g.index.needsUpdate = true; return g.userData.neck = body.length;
}
export class Person {
  // level: how finely the body is drawn: -1 far away (one single shape), 0, 1 near, 2 close up. Guests start far away.
  constructor(scene, { scale = 1, sex = 'm', level = 1 } = {}) {
    this.sex = sex; this.type = 'suit'; this.size = scale;
    this.group = new THREE.Group(); this.bones = makeSkeleton(sex); this.group.add(this.bones[0]); this.group.updateMatrixWorld(true);
    const sk = this.sk = new THREE.Skeleton(this.bones); this.scale = scale * (sex === 'f' ? 0.945 : 1); this.group.scale.setScalar(this.scale);
    this.b = Object.fromEntries(BONES.map((n, i) => [n, this.bones[i]]));
    this.parts = [null, null, null, null]; this.meshes = [null, null, null, null, null]; this.own = []; this.extras = []; this.hi = level; this.guest = level < 0; this.headOn = true;
    // Bones are recalculated and sent to the graphics card only after the pose or place really changed.
    this.fresh = true; let changed = true; const G = this.group, upM = THREE.Object3D.prototype.updateMatrixWorld, upS = sk.update.bind(sk);
    G.updateMatrixWorld = f => { if (this.fresh || f) { this.fresh = false; changed = true; this.rev = (this.rev || 0) + 1; upM.call(G, f); } }; sk.update = () => { if (changed) { changed = false; this.robe?.write(G.matrixWorld, sk); upS(); } };
    this.grip = [0, 0, 0, 0]; this.hold = [0, 0]; this.want = [0, 0]; this.mood = 0.16 + 0.3 * Math.random(); this.face = [0, this.mood, 0]; this.speak = 0; // how far the left and right hands close (1 round a glass, 2 a fist), and what that makes of their shapes; how far the eyes are shut and how much the mouth smiles
    scene.add(this.group);
    const J = joints(this.sex); this.off = { spine: J[1][1] - J[0][1], chest: J[2][1] - J[1][1], sh: [J[5][0] - J[2][0], J[5][1] - J[2][1], J[5][2] - J[2][2]] };
    // current pose and the pose it eases towards
    const arm = s => ({ p: new THREE.Vector3(s * 0.27, 0.885, 0.03), f: new THREE.Vector3(s * 0.05, -1, 0.08), n: new THREE.Vector3(-s, 0, 0), pole: new THREE.Vector3(s * 0.35, -0.1, -1) });
    this.cur = { hy: HIP_Y, hz: 0, lean: 0, spine: 0, twist: 0, roll: 0, hx: 0, hyaw: 0, hp: 0, L: [0.02, 0.05, 0], R: [0.02, 0.05, 0], spread: 0.03, aL: arm(1), aR: arm(-1) };
    this.tgt = { ...this.cur, L: [...this.cur.L], R: [...this.cur.R], aL: arm(1), aR: arm(-1) };
    this.phase = Math.random() * TAU; this.t = Math.random() * 50; this.speed = 0;
  }
  // One part of the body: 0 clothes with the skin that shows, 1 head, 2 hair, 3 beard, 4 hands. No shape means the part is not there.
  set(i, g, m) {
    let me = this.own[i]; const had = this.meshes[i]; if (had?.geometry === g && had?.material === m) return; if (had && (i === 0 || i === 4)) wearing(had.geometry, false); if (had && i === 1 && this.sharp) { near(this.sharp, false); this.sharp = null; }
    if (!g) { if (had) this.group.remove(had); this.meshes[i] = null; return; }
    if (!me) { me = this.own[i] = new THREE.SkinnedMesh(g, m); me.bind(this.sk, new THREE.Matrix4()); me.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.35); me.castShadow = true; me.receiveShadow = i < 2 || i === 4;
      // from your own eyes the collar would be right in front of the picture, so it is left out
      if (i === 0) { me.onBeforeRender = (r, s, c, g) => { if (!this.headOn) g.setDrawRange(0, collarLast(g, this.sex)); }; me.onAfterRender = (r, s, c, g) => { if (!this.headOn) g.setDrawRange(0, Infinity); }; } }
    if (!had) this.group.add(me); this.meshes[i] = me; me.geometry = g; me.material = m; me.morphTargetInfluences = !g.morphAttributes.position ? undefined : i === 4 ? this.grip : this.face; me.visible = this.headOn || i === 0 || i === 4; if (i === 0 || i === 4) wearing(g, true); if (i === 1 && this.hi > 0) near(this.sharp = m, true);
  }
  put(hi) {
    this.hi = hi; const g = sew(this.outfit, hi, hi < 0 ? this.far : null), flat = hi < 0 && this.guest ? g : null; if (this.flat !== flat) { if (this.flat) wearing(this.flat, false); if (flat) wearing(flat, true); this.flat = flat; } const T = hi >= 0 && g.userData.net; if (!T) this.robe = null; else if (this.robe?.T !== T) { this.robe = new Robe(T); this.robe.fit(this.sk); this.sway(1 / 60); } this.set(0, flat ? null : g, T ? LINED : CLOTH); for (const i of [1, 2, 3]) { const q = hi < 0 ? null : this.parts[i], g = q && q.geo(hi); this.set(i, g || null, g ? q.mat() : null); }
    this.set(4, hi > 0 ? handGeometry(this.sex, hi, this.skinCol) : null, CLOTH); for (const e of this.extras) e.o.visible = hi >= 0 && (this.headOn || !e.head); this.fresh = true;
  }
  refit() { this.put(this.hi); }
  // A skirt or a dress hangs from the hips and moves on its own.
  sway(dt) { const g = this.group; this.robe.step(this.b, dt, this.on, { x: g.position.x, z: g.position.z, yaw: g.rotation.y, scale: this.scale }); }
  // Are the shapes for this level made already? If not, ask for them.
  prepared(hi) {
    const o = this.outfit, far = hi < 0 ? this.far : null; let ok = ready(o, hi, far); if (!ok) later(keyOf(o, hi, far), () => sew(o, hi, far), this.away); if (hi < 0) return ok; const need = (k, f, slow) => { if (DONE.has(k)) return; ok = false; later(k, slow ? function* () { yield* slow(); DONE.add(k); } : () => { f(); DONE.add(k); }, this.away); };
    for (const i of [1, 2, 3]) { const q = this.parts[i]; if (!q) continue; need(q.key(hi), () => q.geo(hi)); need('mat' + i + this.far.key, q.mat, q.slow); } return ok;
  }
  setDetail(hi) { if (hi !== this.hi && (!this.guest || this.prepared(hi))) this.put(hi); }
  // Switch between the two skeletons: move the joints, then measure the rest pose again.
  rig(sex) {
    const J = joints(sex), up = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15], q = this.bones.map(b => b.quaternion.clone()); this.sex = sex; this.group.remove(this.bones[0]);
    this.bones.forEach((b, i) => { const o = up[i] < 0 ? [0, 0, 0] : J[up[i]]; b.position.set(J[i][0] - o[0], J[i][1] - o[1], J[i][2] - o[2]); b.quaternion.identity(); }); this.bones[0].updateMatrixWorld(true); this.sk.calculateInverses(); this.group.add(this.bones[0]); this.bones.forEach((b, i) => b.quaternion.copy(q[i]));
    this.scale = this.size * (sex === 'f' ? 0.945 : 1); this.group.scale.setScalar(this.scale); this.off = { spine: J[1][1] - J[0][1], chest: J[2][1] - J[1][1], sh: [J[5][0] - J[2][0], J[5][1] - J[2][1], J[5][2] - J[2][2]] }; this.bones[0].position.set(0, this.cur.hy, this.cur.hz); this.fresh = true;
  }
  setHead(v) { this.headOn = v; for (const i of [1, 2, 3]) if (this.meshes[i]) this.meshes[i].visible = v; for (const e of this.extras) e.o.visible = this.hi >= 0 && (v || !e.head); }
  place(x, y, z, yaw) { this.fresh = true; this.group.position.set(x, y, z); this.group.rotation.y = yaw; return this; }
  // world point -> this person's own space
  local(p, out) { const g = this.group; out.copy(p).sub(g.position); out.applyAxisAngle(v4.set(0, 1, 0), -g.rotation.y); return out.divideScalar(this.scale); }
  arm(side, x, y, z, f, n, pole) { const a = this.tgt[side > 0 ? 'aL' : 'aR']; a.p.set(x, y, z); if (f) a.f.set(...f); if (n) a.n.set(...n); if (pole) a.pole.set(...pole); }

  stand() {
    this.on = null; const T0 = this.tgt, b = Math.sin(this.t * 1.5) * 0.004, sw = Math.sin(this.t * 0.43);
    T0.hy = HIP_Y - 0.004; T0.hz = 0; T0.lean = 0; T0.spine = 0.02 + b; T0.twist = sw * 0.03; T0.roll = sw * 0.018; T0.L[0] = 0.03; T0.L[1] = 0.05; T0.L[2] = -0.02; T0.R[0] = 0.03; T0.R[1] = 0.05; T0.R[2] = -0.02; T0.spread = this.type === 'dress' ? 0.008 : 0.05;
    for (const s of [1, -1]) this.arm(s, s * 0.262, 0.895 + b, 0.05, [s * 0.02, -1, 0.18], [-s, 0, 0.25], [s * 0.4, -0.1, -1]);
  }
  // A stride made of footsteps: each foot lands on its heel, stays where it landed while the body passes over it, rolls off the toe and swings through.
  walk(speed, dt) {
    this.on = null;
    const v = speed / this.scale, run = smooth(2.7, 3.9, v), len = (0.62 + 0.47 * v) * smooth(0, 0.35, v) + 0.12, duty = lerp(0.61, 0.37, run), T0 = this.tgt, was = this.phase / TAU;
    this.phase += v / len * TAU * dt; const u0 = this.phase / TAU, big = clamp(v / 1.5, 0, 1); this.contact = Math.floor(u0 * 2) !== Math.floor(was * 2); this.stride = 0.15;
    const span = duty * len, front = span * lerp(0.46, 0.4, run), hip = lerp(0.905 - 0.03 * big - 0.017 * big * Math.cos(u0 * 2 * TAU - 0.5), 0.862 + 0.035 * Math.cos(u0 * 2 * TAU - 1.1 + 0.6), run);
    for (const [k, o] of [['L', 0], ['R', 0.5]]) {
      const u = (((u0 + o) % 1) + 1) % 1, strike = lerp(0.3 * big, 0.06, run), off = lerp(0.72, 0.95, run) * big; let z, y = 0.088, tip;
      if (u < duty) { const q = u / duty; tip = q < 0.16 ? -strike * (1 - q / 0.16) : off * smooth(lerp(0.52, 0.4, run), 1.06, q); z = front - span * q; }
      else { const q = (u - duty) / (1 - duty), e = q * q * (3 - 2 * q); tip = lerp(off, -strike, smooth(0, 0.85, q)); z = lerp(front - span, front, e); y += Math.sin(Math.PI * Math.pow(q, 0.8)) * lerp(0.05 * big + 0.015, 0.3, run); }
      if (tip > 0) { y += 0.13 * Math.sin(tip) - 0.088 * (1 - Math.cos(tip)); z += 0.13 * (1 - Math.cos(tip)) + 0.07 * Math.sin(tip); } else y += 0.05 * Math.sin(-tip);
      const dy = hip - y, d = Math.min(Math.hypot(z, dy), THIGH + SHIN - 0.004), a = Math.atan2(z, dy) + Math.acos(clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1)), b = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN), -1, 1));
      T0[k][0] = a; T0[k][1] = b; T0[k][2] = clamp(tip + a - b, -0.75, 0.8);
    }
    const c = Math.cos(u0 * TAU), sn = Math.sin(u0 * TAU); T0.hy = hip + 0.04; T0.hz = 0; T0.lean = 0.025 + 0.02 * big + run * 0.13; T0.spine = 0.02 + run * 0.03; T0.twist = c * lerp(0.09, 0.2, run) * big; T0.roll = sn * 0.03 * big; T0.spread = 0.012;
    for (const [s, busy, w] of [[1, this.busyL, -c], [-1, this.busyR, c]]) { if (busy) continue; const f = Math.max(0, w), r = lerp(0.2, 0.24, run) * big; this.arm(s, s * lerp(0.255, 0.215, run) - s * f * 0.05, lerp(0.905, 1.09, run) + f * lerp(0.05, 0.13, run) + (w < 0 ? w * w * 0.02 : 0), 0.045 + w * r + run * 0.1, [-s * f * 0.15, lerp(-1, -0.05, run), 0.2 + f * 0.5 + run], [-s, 0, 0.2], [s * 0.35, -0.1, -1]); }
  }
  sit(h, { recline = 0, lean = 0.06 } = {}) {
    const T0 = this.tgt, k = 1 / this.scale, b = Math.sin(this.t * 1.4) * 0.004, high = h > 0.52;
    this.on = { y: h * k, x: recline ? 0.6 : 0.22, z0: -0.3, z1: recline ? 0.3 : 0.2, deep: recline ? 0.4 : 0.1 }; T0.hy = h * k + 0.095; T0.hz = recline ? -0.05 : 0.0; T0.lean = lean - recline; T0.spine = 0.05 + b + recline * 0.4; T0.roll = 0; T0.twist = Math.sin(this.t * 0.31) * 0.04;
    // feet flat on the floor, or on the footrest of a tall chair
    const ankle = ((h > 0.7 ? 0.27 : high ? 0.2 : 0) + 0.09) * k, hip = Math.acos(clamp((T0.hy - 0.04 - SHIN * 0.985 - ankle) / THIGH, -0.25, 0.5)), tuck = high ? 0.16 : recline ? -0.12 : -0.04;
    for (const s of ['L', 'R']) { T0[s][0] = hip; T0[s][1] = hip + tuck; T0[s][2] = tuck * 0.9; }
    T0.spread = 0.13; if (this.type === 'dress') T0.spread = 0.03;
  }
  // Ease the pose and write it to the bones. fast = how quickly the body follows its target.
  apply(dt, fast = 9) {
    this.t += dt; this.fresh = true; const face = this.meshes[1] && this.face; if (face) { this.lids = (this.lids ?? 2 + Math.random() * 3) - dt; if (this.lids < -0.16) this.lids = 1.6 + Math.random() * 4.2; face[0] = this.lids < 0 ? Math.sin(-this.lids / 0.16 * Math.PI) : 0; face[1] = damp(face[1], this.glad > this.t ? 0.95 : this.mood + 0.12 * Math.sin(this.t * 0.37 + this.phase), 5, dt); face[2] = damp(face[2], this.speak > this.t ? 0.08 + 0.42 * Math.abs(Math.sin(this.t * 8.3 + this.phase) * Math.sin(this.t * 5.1)) : 0, 18, dt); }
    for (let i = 0; i < 2; i++) { const h = this.hold[i] = damp(this.hold[i], Math.min(2, this.want[i]), this.want[i] > 1 ? 15 : 9, dt); this.grip[i] = h > 1 ? 2 - h : h; this.grip[i + 2] = Math.max(0, h - 1); this.want[i] = 0; }
    const c = this.cur, g = this.tgt, B = this.b, e = 1 - Math.exp(-fast * dt), eh = 1 - Math.exp(-(this.handRate || fast) * dt);
    // while walking the legs follow the footsteps exactly, eased in as the first step starts
    this.stride = Math.max(0, (this.stride || 0) - dt); this.gait = clamp((this.gait || 0) + (this.stride > 0 ? dt : -dt) * 4, 0, 1); const el = 1 - Math.exp(-(fast + 42 * this.gait * (this.stride > 0 ? 1 : 0)) * dt); c.hy += (g.hy - c.hy) * el;
    for (const k of ['hz', 'hx', 'lean', 'spine', 'twist', 'roll', 'spread']) c[k] += (g[k] - c[k]) * e; g.hx = 0;
    const h = 1 - Math.exp(-5 * dt); c.hyaw += (clamp(g.hyaw, -1.15, 1.15) - c.hyaw) * h; c.hp += (clamp(g.hp, -0.5, 0.6) - c.hp) * h;
    for (const s of ['L', 'R']) for (let i = 0; i < 3; i++) c[s][i] += (g[s][i] - c[s][i]) * el;
    B.hips.position.set(c.hx, c.hy, c.hz); B.hips.rotation.set(c.lean, 0, c.roll); B.spine.rotation.set(c.spine * 0.5, c.twist * 0.5, -c.roll); B.chest.rotation.set(c.spine * 0.5, c.twist * 0.5, -c.roll * 0.5);
    const undo = c.lean + c.spine; B.neck.rotation.set(-undo * 0.5 + c.hp * 0.4, c.hyaw * 0.4 - c.twist * 0.5, 0); B.head.rotation.set(-undo * 0.5 + c.hp * 0.6, c.hyaw * 0.6 - c.twist * 0.5, 0, 'YXZ');
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) { B['th' + k].rotation.set(-c[k][0] - c.lean, 0, s * c.spread - c.roll - c.hx / 0.83); B['sh' + k].rotation.x = c[k][1]; B['ft' + k].rotation.x = c[k][2]; }
    // chest frame, then two-bone reach for each arm
    qc.copy(B.hips.quaternion); S.set(0, this.off.spine, 0).applyQuaternion(qc).add(B.hips.position); qc.multiply(B.spine.quaternion); S.add(v1.set(0, this.off.chest, -0.005).applyQuaternion(qc)); qc.multiply(B.chest.quaternion);
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
      const a = c['a' + k], t = g['a' + k], R = REST[s > 0 ? 0 : 1]; a.p.lerp(t.p, eh); a.f.lerp(t.f, eh); a.n.lerp(t.n, eh); a.pole.lerp(t.pole, eh);
      const sh = v1.set(s * this.off.sh[0], this.off.sh[1], this.off.sh[2]).applyQuaternion(qc).add(S), D = v2.copy(a.p).sub(sh); let d = clamp(D.length(), 0.12, UPPER + FORE - 0.004); D.normalize();
      const ca = (UPPER * UPPER + d * d - FORE * FORE) / (2 * d), hgt = Math.sqrt(Math.max(0, UPPER * UPPER - ca * ca)), P = v3.copy(a.pole).addScaledVector(D, -a.pole.dot(D)).normalize();
      const up = P.multiplyScalar(hgt).addScaledVector(D, ca), fo = v4.copy(D).multiplyScalar(d).sub(up).normalize(); up.normalize();
      const inv = q2.copy(qc).invert(); B['ua' + k].quaternion.setFromUnitVectors(R.f, up.applyQuaternion(inv).normalize());
      q1.copy(qc).multiply(B['ua' + k].quaternion); inv.copy(q1).invert(); B['fa' + k].quaternion.setFromUnitVectors(R.f, fo.applyQuaternion(inv).normalize()); q1.multiply(B['fa' + k].quaternion);
      const F = v1.copy(a.f).normalize(), N = v2.copy(a.n).addScaledVector(F, -a.n.dot(F)).normalize(); m1.makeBasis(v3.crossVectors(F, N), F, N); q2.setFromRotationMatrix(m1).multiply(R.inv); B['ha' + k].quaternion.copy(q1.invert()).multiply(q2);
    }
    if (this.robe) this.sway(dt);
  }
}

// ---------- casting ----------
let R = rng(4242); const pick = a => a[Math.floor(R() * a.length)];
let faceN = 0;
const skinOf = () => Math.floor(R() * 10), hairOf = (skin, n) => (skin >= 3 && skin !== 6 && skin !== 7 ? Math.floor(R() * 2) : Math.floor(R() * n));
// Who a guest is. rich: 0 on the first floor, up to 2 on the highest.
function guestSpec(fem = R() < 0.46, rich = 0) {
  faceN = (faceN + 3) % 8; const skin = skinOf(), dark = skin >= 4 && skin !== 6 && skin !== 7, hairCol = hairOf(skin, 9), set = fem ? WOMEN : MEN, worn = pick(set[Math.min(2, rich + (R() < 0.3 ? 1 : 0))]);
  return { look: { build: fem ? 'f' : 'm', fig: pick(['slim', 'regular', 'regular', 'broad']), skin, hairCol, hair: fem ? pick(dark ? ['afro', 'braid', 'bun', 'updo', 'curly'] : ['long', 'wavy', 'bob', 'bun', 'updo', 'pony', 'long']) : pick(dark ? ['fade', 'crop', 'afro', 'bald', 'fade'] : ['short', 'side', 'slick', 'crop', 'quiff', 'fade', 'curly', 'bald']), face: faceN, eye: Math.floor(R() * 6), beard: fem ? 'none' : pick(['none', 'none', 'stubble', 'stubble', 'short', 'goatee', 'full']) }, worn, scale: (fem ? 0.97 : 0.98) + R() * 0.06 };
}
const staffSpec = (worn, fem) => { const g = guestSpec(fem); return { look: { ...g.look, beard: fem ? 'none' : pick(['none', 'none', 'stubble']), fig: 'regular', hair: fem ? pick(['bun', 'updo', 'bob', 'pony']) : g.look.hair === 'curly' ? 'side' : g.look.hair }, worn: { ...worn, shoes: 's-shoes' }, scale: 0.98 + R() * 0.05 }; };
export const PLAYER_SPEC = { level: 2 };

const wp = V(), lp = V();
export class Crowd {
  constructor(scene, W, M, density = 1) {
    this.scene = scene; this.W = W; this.M = M; this.list = []; this.frame = 0; this.rich = 0;
    const amber = M.whiskey;
    this.glassG = [[M.glass, lathe([[0, 0.004], [0.034, 0.004], [0.037, 0.09], [0.039, 0.09], [0.0365, 0], [0, 0]], 20)], [amber, lathe([[0, 0.012], [0.0335, 0.012], [0.0345, 0.045], [0, 0.045]], 20)]];
    this.fluteG = [[M.glass, lathe([[0, 0], [0.032, 0], [0.032, 0.004], [0.004, 0.008], [0.004, 0.09], [0.022, 0.12], [0.026, 0.17], [0.022, 0.23], [0.024, 0.23], [0.028, 0.17], [0.024, 0.118], [0.006, 0.088]], 20)], [memo('champ', () => new THREE.MeshStandardMaterial({ color: 0xe8c25a, roughness: 0.05, emissive: 0x7a5510, emissiveIntensity: 0.4 })), lathe([[0, 0.1], [0.012, 0.105], [0.021, 0.122], [0.0245, 0.17], [0.0225, 0.205], [0, 0.205]], 18)]];
    this.density = density; this.rooms = {}; this.go(1);
  }
  // Each floor has its own people. They wait where you left them.
  go(n) { if (this.floor) this.rooms[this.floor] = this.list; this.floor = n; this.rich = [0, 1, 1, 2, 2, 2][n - 1]; this.scene = this.W.group; const r = this.rooms[n]; if (r) this.list = r; else { this.list = []; this.cast(n === 1 ? this.density : 0.72 * this.density); } }
  // where a guest's glass is; the glasses themselves are drawn all together
  glass(flute) { const g = new THREE.Object3D(); g.kind = flute ? 1 : 0; return g; }
  // Called just before the picture is drawn.
  far(cam) { for (const p of this.list) p.bones[0].visible = p.hi >= 0 && p.extras.length > 0; this.flock ||= new Flock(); this.cups ||= new Cups([this.glassG, this.fluteG, [[this.M.chrome, lathe([[0, 0], [0.19, 0], [0.205, 0.018], [0.2, 0.018], [0.186, 0.004], [0, 0.004]], 32)]]]); this.flock.draw(this.W.group, this.list, cam); this.cups.draw(this.W.group, this.list); }
  add(spec, o) { const p = new Person(this.scene, { sex: spec.look.build, scale: spec.scale, level: -1 }); dress(p, spec.look, spec.worn); Object.assign(p, o); p.row = this.list.length; p.timer = R() * 4; p.act = 'idle'; p.rnd = rng(this.list.length * 71 + 5); this.list.push(p); return p; }
  // Every floor starts from its own number, so the same guests sit in the same seats for everyone who plays.
  cast(k) {
    R = rng(4242 + (this.floor - 1) * 977); faceN = 0; const { W } = this, as = (g, worn, look, scale) => ({ ...g, worn, look: { ...g.look, ...look }, scale: scale || g.scale }), guestS = fem => guestSpec(fem, this.rich);
    W.spots.dealers.forEach((d, i) => this.add(staffSpec(DEALER, i % 2 === 1), { role: 'dealer', d }).place(d.x, d.y, d.z, d.yaw));
    for (const s of W.spots.staff) {
      const p = this.add(s.role === 'security' ? as(guestSpec(false), GUARD, { hair: 'crop', fig: 'broad', beard: 'none' }, 1.04) : s.role === 'host' ? as(guestSpec(true), HOST, { hair: 'updo' }) : s.role === 'pianist' ? as(guestSpec(false), PIANIST, { hair: 'slick' }) : staffSpec(WAITER, R() > 0.5), { role: s.role, s });
      p.place(s.x, s.y, s.z, s.yaw); if (s.role !== 'pianist') p.solid = 0.3; if (this.floor > 1) continue; if (s.role === 'host') p.who = 'vivian'; if (s.role === 'bartender' && !this.list.some(o => o.who === 'marco')) p.who = 'marco';
    }
    // seated guests: always leave at least half of each table free
    const take = (list, n) => { const free = list.filter(s => !s.taken); for (let i = 0; i < n && free.length; i++) { const roomy = free.filter(s => !list.some(o => o.taken && Math.hypot(o.x - s.x, o.z - s.z) < 0.9)), s = roomy.length ? pick(roomy) : pick(free); free.splice(free.indexOf(s), 1); if (!roomy.length && list.some(o => o.taken && Math.hypot(o.x - s.x, o.z - s.z) < 0.68)) continue; this.seat(s); } };
    if (this.floor === 6) { if (this.company) this.invite(); return; }
    W.tables.forEach((t, i) => take(t.seats, Math.min(t.seats.length >> 1, t.kind === 'poker' ? 3 + Math.floor(R() * 2) : W.tables.length > 24 ? [2, 1, 3, 1, 2, 0][i % 6] : Math.round((2 + R() * 1.6) * k))));
    take(W.seats.filter(s => s.kind === 'slot'), Math.round(23 * k)); take(W.seats.filter(s => s.kind === 'bar'), Math.round(8 * k)); take(W.seats.filter(s => s.kind === 'lounge' && !s.y), Math.round(11 * k)); take(W.seats.filter(s => s.kind === 'lounge' && s.y), 2);
    W.spots.standers.slice(0, Math.max(4, Math.round(W.spots.standers.length * k))).forEach(([x, z, yaw], i) => { const p = this.add(guestS(i % 2 === 0), { role: 'stander', solid: 0.28 }).place(x, floorY(x, z), z, yaw); if (i % 3 !== 2) p.glass = this.glass(p.sex === 'f'); });
    // people who stand and talk keep an arm's length between them
    { const st = this.list.filter(p => p.role === 'stander'); for (let k = 0; k < 3; k++) for (const p of st) for (const q of st) if (p !== q) { const a = p.group.position, b = q.group.position, dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d < 1.16 && d > 0.01) { const m = (1.16 - d) / 2 / d; a.x += dx * m; a.z += dz * m; b.x -= dx * m; b.z -= dz * m; keepOut(W, a, 0.26); keepOut(W, b, 0.26); p.yaw = p.group.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) + 0.12; q.yaw = q.group.rotation.y = Math.atan2(a.x - b.x, a.z - b.z) + 0.12; } } }
    const roam = (n, count, every) => { n.adj = n.p.map(() => []); for (const [a, b] of n.e) { n.adj[a].push(b); n.adj[b].push(a); }
    for (let i = 0; i < count; i++) { const waiter = i % every === 1, a = Math.floor(R() * n.p.length), p = this.add(waiter ? staffSpec(WAITER, R() > 0.5) : guestS(), { role: waiter ? 'waiter' : 'walker', nav: n, at: a, to: pick(n.adj[a]), pace: waiter ? 1.35 : 0.95 + R() * 0.35, solid: 0.28, side: (R() - 0.5) * 1.1 }); p.place(n.p[a][0], floorY(...n.p[a]), n.p[a][1], 0); if (waiter) this.tray(p); } }; roam(W.nav, Math.round(17 * k), 4); if (this.floor > 1) return; roam(W.navVip, 3, 3);
    // the rival, in ivory, by the VIP steps
    const v = this.add({ look: { build: 'm', fig: 'regular', skin: 2, hairCol: 5, hair: 'slick', face: 2, eye: 1, beard: 'goatee' }, worn: fit('j:ivory t:tuxshirt b:velvtrous s:patent'), scale: 1.03 }, { role: 'stander', solid: 0.3, who: 'dorian' }).place(-7, 0, -23.9, 0.5); v.glass = this.glass(true);
  }
  // Guests for the tables of the private suite, and out they go again.
  invite() { R = rng(this.suiteSeed || 1); faceN = 0; for (const t of this.W.tables) { const free = t.seats.filter(s => !s.taken); for (let i = t.kind === 'poker' ? 4 : 1 + Math.floor(R() * 3); i > 0 && free.length > 3; i--) this.seat(free.splice(Math.floor(R() * free.length), 1)[0]); } }
  dismiss() { for (const p of this.list.filter(p => p.role === 'player')) { p.seat.taken = false; p.group.removeFromParent(); this.list.splice(this.list.indexOf(p), 1); } this.turn = (this.turn || 0) + 1; }
  // seed: whose suite it is, so that visitors meet the same guests.
  guests(on, seed = this.suiteSeed) { const other = seed !== this.suiteSeed; this.company = on; this.suiteSeed = seed; if (this.floor !== 6) return; const some = this.list.some(p => p.role === 'player'); if (some && (!on || other)) this.dismiss(); if (on && (!some || other)) this.invite(); }
  // The waiter who brings drinks to your seat; only on the floor while serving.
  server() { const s = staffSpec(WAITER, false), p = new Person(this.scene, { scale: s.scale, level: 1 }); dress(p, s.look, s.worn); p.group.visible = false; return p; }
  seat(s) { s.taken = true; const p = this.add(guestSpec(undefined, this.rich), { role: 'player', seat: s }); p.place(s.x, s.y, s.z, s.yaw); if (s.kind !== 'slot' && !s.stand && R() < 0.7) { p.glass = this.glass(p.sex === 'f' && R() < 0.6); p.rest = this.restSpot(s); } }
  restSpot(s) { return restAt(s); }
  restSpotBefore(s) {
    if (s.top == null) return null; const f = [Math.sin(s.yaw), Math.cos(s.yaw)], r = [Math.cos(s.yaw), -Math.sin(s.yaw)];
    const d = s.kind === 'bar' ? 0.68 : 0.6, w = s.kind === 'bar' ? 0.3 : 0.19; return new THREE.Vector3(s.x + f[0] * d - r[0] * w, s.top + 0.002, s.z + f[1] * d - r[1] * w);
  }
  tray(p) { p.busyL = true; const g = p.trayG = new THREE.Object3D(); g.cups = [0, 1, 2, 3].map(i => [i % 2, Math.cos(i * 1.57 + 0.4) * 0.1, Math.sin(i * 1.57 + 0.4) * 0.1]); }

  // Something worth looking at happened to the player: people nearby turn to look, and after a big win some of them clap or cheer.
  react(at, net, bet) {
    const big = net >= bet * 5 || net >= 5000, far = big ? 9 : 3.4; let n = 0;
    for (const p of this.list) { if (p.role === 'friend') continue; const g = p.group.position, d = Math.hypot(g.x - at.x, g.z - at.z); if (d > far || Math.abs(g.y - at.y) > 0.6) continue; p.gaze = (big ? 3.5 : 1.8) + p.rnd(); if (!big || p.rnd() > 0.7) continue; n++; if (p.role === 'player' && p.seat.kind !== 'lounge') { p.act = 'cheer'; p.k = 0; p.timer = p.dur = 2.2; } else if (p.role === 'stander') p.clap = 2.6 + p.rnd(); else if (p.role === 'walker') p.pause = Math.max(p.pause || 0, 2.4); }
    return big && n > 0;
  }
  // You put on an emote: the people closest to you join in, one after the other. Gives back who speaks up first.
  answer(id, player) {
    const A = ANSWERS[id], pp = player.pos, l = []; if (!A) return null; for (const p of this.list) { if (p.role === 'friend') continue; const g = p.group.position, d = Math.hypot(g.x - pp.x, g.z - pp.z); if (p.group.visible && d < 6.5 && Math.abs(g.y - pp.y) < 0.7 && p.role !== 'pianist') l.push([d, p]); } l.sort((a, b) => a[0] - b[0]); let n = 0, first = null;
    for (const [, p] of l) {
      p.gaze = 2.6 + p.rnd(); if (n >= A.most) continue; const sits = p.role === 'player', guest = sits || p.role === 'stander' || p.role === 'walker'; if (p.role === 'dealer') { first ||= p.live ? null : p; p.glad = p.t + 2; continue; }
      let a = n && A.rest ? A.rest : A.act; if (EMOTE[a].feet && (sits || p.role !== 'stander')) a = a === 'bow' ? 'wave' : 'clap'; if (!guest && a !== 'wave' && a !== 'bow') a = p.role === 'waiter' ? 'wave' : a === 'cheer' || a === 'toast' || a === 'dance' ? 'clap' : a; if (a === 'toast' && (!p.glass || p.rest)) a = 'cheer'; if (a === 'clap' && p.glass && !p.rest) a = 'toast'; if (p.role === 'waiter' && EMOTE[a].both) a = 'wave';
      p.emote = { id: a, t: -0.35 - n * 0.28 }; if (p.role === 'walker' || p.role === 'waiter') p.pause = Math.max(p.pause || 0, EMOTE[a].dur + 1); if (guest || p.role === 'host') first ||= p; n++;
    }
    return first && { p: first, text: pick(A.say) };
  }
  // A guest in the middle of an emote turns towards you, and back again afterwards.
  acting(p, dt, turn = true) {
    const g = p.group, e = p.emote; if (!e) { if (p.home != null) { g.rotation.y = dampAngle(g.rotation.y, p.home, 3, dt); if (Math.abs(angleDiff(g.rotation.y, p.home)) < 0.01) { g.rotation.y = p.home; p.home = null; } } return; }
    if (turn) { p.home ??= g.rotation.y; const to = Math.atan2(this.pp.x - g.position.x, this.pp.z - g.position.z); if (e.t > -0.2) g.rotation.y = dampAngle(g.rotation.y, p.home + clamp(angleDiff(p.home, to), -1.5, 1.5) * 0.8, 5, dt); }
    if (!play(p, e, dt, { busy: [!!p.trayG, !!p.glass && !p.rest], seat: !!p.seat })) p.emote = null;
  }
  // Get everybody around this place ready to be seen from near.
  soon(x, z, r) { for (const p of this.list) { const g = p.group.position, d = Math.hypot(g.x - x, g.z - z); if (d < r) p.prepared(0); if (d < r * 0.5) p.prepared(1); } }
  update(dt, cam, player, view) {
    this.frame++; work(); const open = this.W.sees ? this.W.sees(cam) : null, roomOf = this.W.roomOf, m = view?.matrixWorld.elements, fx = m ? -m[8] : 0, fz = m ? -m[10] : 0;
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i], g = p.group.position, d = Math.hypot(g.x - cam.x, g.z - cam.z), goes = p.role === 'walker' || p.role === 'waiter' || p.role === 'friend'; if (!p.room || (goes && (this.frame + i) % 15 === 0)) p.room = roomOf ? roomOf(g.x, g.z) : 0; const vis = d < 60 && (!open || !!open[p.room] || d < 4) && !(d < 0.5 && !p.seat && player.mode === 'walk' && Math.abs(cam.y - g.y - 1) < 1); p.group.visible = vis;
      if (p.glass) p.glass.visible = vis && d < 28; if (p.trayG) p.trayG.visible = vis;
      if (p.role === 'walker' || p.role === 'waiter') { this.walk(p, dt, player); p.fresh = true; }
      if (!vis) continue;
      { p.away = d; const n = this.near || 5, k = p.hi > 0 ? 0.6 : 0; let v = d < 1.25 + (p.hi > 1 ? 0.2 : 0) ? 2 : d < n + k ? 1 : d > (p.hi < 0 ? 11 : 12) ? -1 : 0; if (v < 0 && d > (p.hi < -1 ? 18 : 19.5) && (p.hi === -2 || ((this.frame + i) % 6 === 0 && p.prepared(-2)))) v = -2; if (v > p.hi && p.guest) { let b = p.hi; for (let u = Math.max(0, b + 1); u <= v; u++) { if (!p.prepared(u)) break; b = u; } v = b; } p.setDetail(v); if ((this.frame + i) % 12 === 0) { if (d < n + 3 && p.hi < 1) p.prepared(1); else if (d < 15 && p.hi < 0) p.prepared(0); if (d < 2.4 && p.hi === 1) p.prepared(2); } } for (const m of p.meshes) if (m) m.castShadow = d < 7.5;
      // far away people update less often
      const skip = m && d > 3 && (g.x - cam.x) * fx + (g.z - cam.z) * fz < -1.5 ? 10 : goes ? (d > 26 ? 4 : d > 13 ? 2 : 1) : d > 24 ? 9 : d > 12 ? 6 : d > 7.5 ? 3 : d > 4.5 ? 2 : 1; p.acc = (p.acc || 0) + dt; if ((this.frame + i) % skip) continue;
      const step = Math.min(p.acc, 0.2); if (p.gaze > 0) p.gaze -= step; if (p.clap > 0) p.clap -= step; p.acc = 0; this.behave(p, step, player, d);
    }
  }
  lookAt(p, x, y, z, w = 1) { wp.set(x, y, z); p.local(wp, lp); p.tgt.hyaw = clamp(Math.atan2(lp.x, lp.z), -1.1, 1.1) * w; p.tgt.hp = clamp(-Math.atan2(lp.y - 1.62 + (HIP_Y - p.cur.hy), Math.hypot(lp.x, lp.z)), -0.4, 0.55) * w; }
  hold(p) { // glass follows the right hand
    p.want[1] = 1; p.group.updateMatrixWorld(true); const h = p.b.haR; wp.set(-Q2 * 0.085 + Q2 * 0.047, -Q2 * 0.085 - Q2 * 0.047, 0.012); h.localToWorld(wp); p.glass.position.copy(wp); const tilt = p.tilt || 0; p.glass.rotation.set(-tilt, p.group.rotation.y, 0, 'YXZ'); p.glass.position.y -= 0.045 * p.scale;
  }
  sip(p, k, rest) { // k: 0..1 through the drink
    const up = smooth(0.12, 0.35, k) * (1 - smooth(0.7, 0.92, k)), mouthY = 0.96 + 0.665 - (HIP_Y - p.cur.hy); p.tilt = smooth(0.33, 0.45, k) * (1 - smooth(0.6, 0.72, k)) * 0.75; const tall = p.glass?.kind === 1, tip = p.tilt / 0.75; /* a flute is long: hold it lower and further out, so its rim meets the lips */ const y = lerp(rest[1], mouthY - (tall ? lerp(0.215, 0.158, tip) : 0.07), up), z = lerp(rest[2], (tall ? lerp(0.17, 0.27, tip) : 0.2) + (p.cur.lean + p.cur.spine) * 0.35, up), x = lerp(rest[0], -0.05, up);
    p.arm(-1, x - 0.02, y, z - 0.05, [0.55 + up * 0.2, 0.05 + up * 0.25, 0.8 - up * 0.3], [0.8, 0, -0.6], [-0.7, -0.7, -0.2]); p.tgt.hp = -0.18 * up + p.tgt.hp * (1 - up);
  }
  behave(p, dt, player, dist) {
    p.timer -= dt; const pp = this.pp = player.group.position, close = Math.hypot(pp.x - p.group.position.x, pp.z - p.group.position.z), role = p.role; p.handRate = 6;
    if (role === 'walker' || role === 'waiter') {
      if (p.speed > 0.05) p.walk(p.speed, dt); else p.stand(); p.tgt.hyaw *= 0.9; p.tgt.hp = 0; if (this.stares(p, close)) this.lookAt(p, pp.x, pp.y + 1.55, pp.z, 0.8); if (p.emote && p.speed < 0.2) { const g = p.group, to = Math.atan2(pp.x - g.position.x, pp.z - g.position.z); g.rotation.y = dampAngle(g.rotation.y, to, 4, dt); this.acting(p, dt, false); } if (p.trayG) p.arm(1, 0.3, 1.27, 0.2, [0.1, 0.12, 1], [0, 1, 0], [0.8, -0.8, -0.3]);
      p.apply(dt, 14); if (p.trayG) { p.group.updateMatrixWorld(true); wp.set(Q2 * 0.09 - Q2 * 0.03, -Q2 * 0.09 - Q2 * 0.03, 0); p.b.haL.localToWorld(wp); p.trayG.position.copy(wp); p.trayG.position.y += 0.004; p.trayG.rotation.y = p.group.rotation.y; } return;
    }
    if (role === 'friend') return p.drive(dt, close); if (role === 'player') return this.sitter(p, dt, close);
    if (role === 'dealer') return this.dealer(p, dt, close, pp);
    if (role === 'pianist') { p.sit(0.5, { lean: 0.1 }); const t = p.t; for (const s of [1, -1]) p.arm(s, s * (0.2 + 0.09 * Math.sin(t * 0.9 + s)), 0.79 + Math.abs(Math.sin(t * (5 + s) + s)) * 0.022, 0.42, [0, -0.12, 1], [0, -1, -0.05], [s, -0.6, -0.4]); p.tgt.hp = 0.25 + Math.sin(t * 0.8) * 0.1; p.tgt.hyaw = Math.sin(t * 0.37) * 0.3; p.handRate = 18; p.apply(dt, 6); return; }
    p.stand();
    if (role === 'security') { for (const s of [1, -1]) p.arm(s, s * 0.07 - 0.0, 0.93 - (s > 0 ? 0.0 : 0.012), 0.21, [-s * 0.75, -0.65, 0.1], [0, 0, -1], [s, -0.1, -0.5]); if (close < Math.max(4, this.fame || 0)) this.lookAt(p, pp.x, pp.y + 1.6, pp.z, 0.8); else { p.tgt.hyaw = Math.sin(p.t * 0.35) * 0.8; p.tgt.hp = 0; } }
    else if (role === 'stander') {
      if (p.glass) { if (p.timer < 0) { p.act = p.act === 'sip' ? 'idle' : 'sip'; p.k = 0; p.timer = p.act === 'sip' ? 3.4 : 4 + p.rnd() * 9; } if (p.act === 'sip') { p.k += dt / 3.4; this.sip(p, p.k, [-0.16, 1.14, 0.29]); } else { p.tilt = 0; p.arm(-1, -0.18, 1.14, 0.25, [0.6, 0.05, 0.8], [0.8, 0, -0.6], [-0.7, -0.7, -0.2]); } }
      const talk = Math.sin(p.t * 0.5 + p.phase); if (talk > 0.1 && Math.sin(p.t * 1.3 + p.phase) > -0.5) p.speak = p.t + 0.25; if (talk > 0.1) p.arm(1, 0.25 + Math.sin(p.t * 2.1) * 0.05, 1.12 + Math.sin(p.t * 2.9) * 0.05, 0.27, [-0.2, 0.25, 1], [-0.5, 0.8, 0], [0.7, -0.7, -0.3]); p.tgt.hyaw = Math.sin(p.t * 0.6 + p.phase) * 0.3; p.tgt.hp = Math.sin(p.t * 1.7) * 0.05; if (p.clap > 0 && p.act !== 'sip') { p.handRate = 22; if (p.glass) p.arm(-1, -0.2, 1.42 + Math.sin(p.t * 7) * 0.03, 0.3, [0.35, 0.3, 0.8], [0.8, 0, -0.6], [-0.8, -0.6, -0.1]); else for (const s of [1, -1]) p.arm(s, s * (0.03 + 0.09 * Math.abs(Math.sin(p.t * 10))), 1.24, 0.34, [-s * 0.15, 0.75, 0.65], [-s, 0, 0.1], [s * 0.8, -0.8, -0.2]); } if ((this.stares(p, close) || (p.who && close < 4)) && p.act !== 'sip') this.lookAt(p, pp.x, pp.y + 1.55, pp.z, 0.9);
    } else { // desk staff and bartenders
      const bar = role === 'bartender'; const wipe = Math.sin(p.t * 2.4); p.arm(-1, -0.2 + (bar ? wipe * 0.1 : 0), bar ? 1.13 : 1.09, bar ? 0.34 : 0.26, [0.15, -0.1, 1], [0, -1, 0], [-1, -0.4, -0.5]); p.arm(1, 0.2, bar ? 1.13 : 1.09, bar ? 0.36 : 0.26, [-0.15, -0.1, 1], [0, -1, 0], [1, -0.4, -0.5]); if (close < 6) this.lookAt(p, pp.x, pp.y + 1.6, pp.z, 0.9); else { p.tgt.hyaw = Math.sin(p.t * 0.4) * 0.5; p.tgt.hp = 0.12; }
    }
    if (p.emote || p.home != null) this.acting(p, dt); p.apply(dt, 6); if (p.glass) this.hold(p);
  }
  // The more Status you have, the more guests turn to look, and from further away.
  stares(p, close) { return p.gaze > 0 || close < (this.fame || 0) && Math.sin(p.t * 0.45 + p.phase) > -0.35; }
  // Put a hand at a world height/forward distance in front of the sitter.
  onTable(p, s, x, y, z, flat = 1) { p.arm(s, x, y, z, [-s * 0.22, -0.12, 1], [0, -1, -0.05], [s * 0.7, -1, -0.15]); }
  sitter(p, dt, close) {
    const s = p.seat, k = 1 / p.scale, lounge = s.kind === 'lounge', top = lounge ? null : s.top - s.y; if (s.stand) { p.stand(); p.tgt.lean = 0.06; } else p.sit(s.h, lounge ? { recline: 0.22, lean: 0 } : { lean: 0.09 });
    if (p.timer < 0) { const r = p.live ? 0.9 * p.rnd() ** 0.3 : p.rnd(); p.k = 0; p.act = p.act !== 'idle' || (p.role === 'friend' && s.kind !== 'slot') ? 'idle' : p.glass && r < 0.4 ? 'sip' : s.kind === 'slot' ? 'press' : lounge || s.kind === 'bar' ? 'look' : r < 0.72 ? 'bet' : r < 0.9 ? 'look' : 'cheer'; p.timer = { idle: 1.5 + p.rnd() * 5, sip: 3.6, bet: 2.0, press: 1.1, look: 3, cheer: 2.2 }[p.act]; p.dur = p.timer; p.look = (p.rnd() - 0.5) * 2; }
    p.k = Math.min(1, (p.k || 0) + dt / (p.dur || 1)); const held = p.act === 'sip' && p.k > 0.1 && p.k < 0.93;
    if (lounge) { p.arm(1, 0.17, 0.62, 0.3, [-0.1, -0.05, 1], [0, -1, 0], [1, -0.4, -0.3]); p.arm(-1, -0.17, p.glass ? 0.7 : 0.62, 0.3, p.glass ? [0.5, 0.05, 0.8] : [0.1, -0.05, 1], p.glass ? [0.8, 0, -0.6] : [0, -1, 0], [-1, -0.5, -0.3]); }
    else { const y = (top + (s.kind === 'slot' ? 0.05 : 0.052)) * k, dice = s.kind === 'craps', z = (s.kind === 'slot' ? 0.38 : dice ? 0.27 : 0.36) * k; const l = dice ? [0.237, 0.237] : s.lift || (s.lift = [railLift(s, 0.17, 0.4), railLift(s, -0.17, 0.4)]); this.onTable(p, 1, 0.17, y + l[0], z); this.onTable(p, -1, -0.17, y + l[1], z); }
    p.tgt.hyaw = Math.sin(p.t * 0.33 + p.phase) * 0.2; p.tgt.hp = lounge ? 0 : 0.27; p.tilt = 0;
    const a = p.act, q = p.k, bell = Math.sin(q * Math.PI);
    if (a === 'look') { p.tgt.hyaw = p.look; p.tgt.hp = 0; } if (a === 'press') this.onTable(p, -1, -0.1, (top + 0.055) * k, (0.4 + 0.07 * bell) * k); if (a === 'bet') { this.onTable(p, -1, -0.08, (top + 0.07 + 0.05 * Math.sin(q * TAU) ** 2) * k, (0.41 + 0.14 * bell) * k); p.tgt.lean = 0.09 + (s.stand ? 0.24 : 0.16) * bell; }
    if (a === 'pass') this.onTable(p, -1, -0.1 + Math.sin(q * TAU * 2) * 0.07, (top + 0.09) * k, 0.46 * k);
    if (a === 'cheer') { const u = smooth(0, 0.2, q) * (1 - smooth(0.75, 1, q)); for (const e of [1, -1]) p.arm(e, e * lerp(0.17, 0.33, u), lerp((top + 0.075) * k, p.cur.hy + 0.72 + Math.sin(p.t * 14) * 0.03, u), lerp(0.41, 0.14, u), [0, lerp(-0.1, 1, u), lerp(1, 0.2, u)], [0, lerp(-1, 0, u), lerp(0, 1, u)], [e, -0.4, 0.1]); p.tgt.hp = -0.12; }
    if (a === 'sip' && p.glass) { let r = [-0.17, 0.72, 0.3]; if (p.rest) { p.local(p.rest, lp); r = [lp.x + 0.0, lp.y + 0.045, lp.z]; } this.sip(p, q, r); }
    if ((close < 2.2 || this.stares(p, close)) && a === 'idle') { const g = this.pp; if (g) this.lookAt(p, g.x, g.y + 1.55, g.z, 0.75); }
    if (p.emote) { if (a === 'idle' || a === 'look' || lounge) this.acting(p, dt, false); else p.emote = null; } p.apply(dt, 6); if (p.glass) { if (lounge && a !== 'sip' || held || !p.rest) this.hold(p); else { p.glass.position.copy(p.rest); p.glass.rotation.set(0, 0, 0); } }
  }
  dealer(p, dt, close, pp) {
    const d = p.d, t = d.table, k = 1 / p.scale, top = (t.h + 0.035) * k; if (d.sit) p.sit(d.h, { lean: 0.12 }); else p.stand();
    if (p.live) { // running a real game: the hands go where the cards and chips go
      for (const s of [1, -1]) p.arm(s, s * 0.2, top, 0.4 * k, [-s * 0.2, -0.15, 1], [0, -1, 0], [s, -0.5, -0.4]); p.tgt.hyaw = Math.sin(p.t * 0.5 + p.phase) * 0.2; p.tgt.hp = 0.24;
      if (p.deal && dealHands(p, dt, top, 0.4 * k)) { /* hands.js has set both arms */ } else if (p.hand) {
        const h = p.hand; h.t += dt / h.dur; const e = Math.sin(Math.min(1, h.t) * Math.PI) ** 0.7; p.local(h.pos, lp); const s = lp.x > 0.12 ? 1 : -1, x = lp.x, z = Math.min(lp.z, 0.78);
        p.arm(s, lerp(s * 0.2, x, e), lerp(top, top + 0.02, e), lerp(0.4 * k, z, e), [x * 0.4, -0.2, 1], [0, -1, 0], [s, -0.5, -0.4]); p.tgt.spine = 0.05 + 0.26 * e * smooth(0.35, 0.75, z); p.tgt.hyaw = clamp(Math.atan2(x, z), -0.8, 0.8); p.tgt.hp = 0.35; if (h.t >= 1) p.hand = null;
      } else if (close < 3.6 && Math.sin(p.t * 0.7) > 0) this.lookAt(p, pp.x, pp.y + (this.seated ? 1.25 : 1.6), pp.z, 0.9);
      p.handRate = p.deal ? 60 : 13; p.apply(dt, p.deal ? 9 : 7); return;
    }
    if (p.timer < 0) { p.act = p.act === 'idle' ? 'sweep' : 'idle'; p.k = 0; p.dur = p.timer = p.act === 'sweep' ? 3.4 : 2.5 + p.rnd() * 5; p.flip = p.rnd() < 0.5 ? 1 : -1; }
    p.k = Math.min(1, (p.k || 0) + dt / (p.dur || 1)); const z0 = d.sit ? 0.42 : 0.4; for (const s of [1, -1]) p.arm(s, s * 0.21, top, z0 * k, [-s * 0.2, -0.15, 1], [0, -1, 0], [s, -0.5, -0.4]);
    if (p.act === 'sweep') { const a = p.k * Math.PI * 4, s = p.flip, e = Math.sin(p.k * Math.PI); p.arm(-s, -s * (0.21 - 0.12 * e) + Math.sin(a) * 0.16 * e, top + 0.012 * e, (z0 + 0.1 * e) * k, [Math.sin(a) * 0.4, -0.12, 1], [0, -1, 0], [-s, -0.5, -0.4]); p.tgt.spine = 0.1 + 0.12 * e; p.tgt.twist = Math.sin(a) * 0.08; }
    if (close < 3.6 && p.act === 'idle') this.lookAt(p, pp.x, pp.y + (this.seated ? 1.25 : 1.6), pp.z, 0.95); else { p.tgt.hyaw = Math.sin(p.t * 0.5 + p.phase) * 0.45; p.tgt.hp = 0.22; }
    p.apply(dt, 7);
  }
  // everybody on their feet whom others have to walk round
  solids() { const m = this.feet ||= { list: [] }; if (m.of !== this.list || m.n !== this.list.length || m.turn !== this.turn) { m.of = this.list; m.n = this.list.length; m.turn = this.turn; m.list = this.list.filter(p => p.solid && !p.seat); } return m.list; }
  walk(p, dt, player) {
    const n = p.nav, a = n.p[p.at], b = n.p[p.to], g = p.group.position, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ox = -dz / L * p.side * 0.36, oz = dx / L * p.side * 0.36, tx = b[0] + ox, tz = b[1] + oz, d = Math.hypot(tx - g.x, tz - g.z);
    if (d < 0.5) { const o = n.adj[p.to].filter(k => k !== p.at), next = o.length ? o[Math.floor(p.rnd() * o.length)] : p.at; p.at = p.to; p.to = next; if (p.role === 'walker' && p.rnd() < 0.12) p.pause = 2 + p.rnd() * 4; return; }
    let want = p.pace; if (p.pause > 0) { p.pause -= dt; want = 0; }
    const hx = Math.sin(p.group.rotation.y), hz = Math.cos(p.group.rotation.y); const block = (x, z, r) => { const ex = x - g.x, ez = z - g.z, e = Math.hypot(ex, ez); return e < r && ex * hx + ez * hz > 0.35 * e; };
    const pp = player.group.position; if (block(pp.x, pp.z, 1.15)) want = 0; let steer = 0;
    for (const o of this.solids()) if (o !== p) { const ex = o.group.position.x - g.x, ez = o.group.position.z - g.z, e = Math.hypot(ex, ez); if (e < 1.3 && ex * hx + ez * hz > 0) { steer += (ex * hz - ez * hx > 0 ? -1 : 1) * (1.3 - e) * 0.9; if (e < 0.55) want *= 0.35; } }
    p.speed = damp(p.speed, want, 5, dt); const yaw = Math.atan2(tx - g.x, tz - g.z) + clamp(steer, -0.9, 0.9); p.group.rotation.y = p.emote && p.speed < 0.2 ? p.group.rotation.y : dampAngle(p.group.rotation.y, yaw, 4, dt); const gx = g.x, gz = g.z; g.x += Math.sin(p.group.rotation.y) * p.speed * dt; g.z += Math.cos(p.group.rotation.y) * p.speed * dt; g.y = floorY(g.x, g.z);
    for (const o of this.solids()) if (o !== p) { const ex = g.x - o.group.position.x, ez = g.z - o.group.position.z, e = Math.hypot(ex, ez); if (e < 0.58 && e > 1e-3 && Math.abs(o.group.position.y - g.y) < 0.6) { g.x += ex / e * (0.58 - e); g.z += ez / e * (0.58 - e); } }
    { const ex = g.x - pp.x, ez = g.z - pp.z, e = Math.hypot(ex, ez); if (e < 0.62 && e > 1e-3 && player.mode === 'walk') { g.x += ex / e * (0.62 - e); g.z += ez / e * (0.62 - e); } } keepOut(this.W, g, 0.28);
    // no way through: wait a moment, then turn back
    if (want > 0.2) { const gone = Math.hypot(g.x - gx, g.z - gz) / Math.max(dt, 1e-3); p.stuck = gone < want * 0.3 ? (p.stuck || 0) + dt : Math.max(0, (p.stuck || 0) - dt * 2); if (p.stuck > 1.4) { p.stuck = 0; const t = p.at; p.at = p.to; p.to = t; p.side = -p.side; p.pause = 0.4; } p.speed = Math.min(p.speed, Math.max(gone * 1.2, 0.05)); }
  }
}
// The dark figures in the Boutique window wear the real thing.
export function mannequins(scene, spots) {
  const m = new THREE.MeshStandardMaterial({ color: 0x16130f, roughness: 0.25, metalness: 0.4 }), sets = ['j:ivory t:tuxshirt b:velvtrous s:patent', 'd:emerald s:goldheels', 'j:velvet t:tuxshirt b:s-trousers s:patent', 'd:goldgown s:goldheels'].map(fit);
  spots.forEach((s, i) => { const f = i % 2 === 1, p = new Person(scene, { sex: f ? 'f' : 'm', level: 1 }); dress(p, { build: f ? 'f' : 'm', fig: 'regular', skin: 0, hair: 'bald', hairCol: 0, face: 0, eye: 0, beard: 'none' }, sets[i % sets.length], { skin: '#1b1713' }); p.meshes[1].material = m; p.place(s.x, s.y, s.z, s.yaw); p.stand(); p.tgt.hyaw = 0.25; p.arm(-1, -0.27, 1.0, 0.06, [0.2, -0.8, 0.5], [1, 0, 0]); p.apply(1, 50); });
}
export { angleDiff, T, cyl };
