// The dealer's two hands at a live table. live.js says what each hand holds or reaches for; people.js calls dealHands for every frame.
import * as THREE from 'three';
import { clamp, lerp } from './util.js';
import { strip } from './places.js';

const l = new THREE.Vector3(), HAND = 0.135, ARM = 0.525;
// Where a guest's glass stands (people.js).
export const restAt = s => { const p = strip(s); return p && new THREE.Vector3(p.glass.x, p.glass.y, p.glass.z); };
// p.deal: { hands: [left, right], home: [x, z], step, far }. Each hand: { pos: a point in the room, k: how much it is in use, 0 to 1 }.
export function dealHands(p, dt, top, z0) {
  const d = p.deal; if (!d) return false; const [L, R] = d.hands, use = Math.max(L.k, R.k), g = p.group.position, yaw = p.group.rotation.y, ease = 1 - Math.exp(-6 * dt); let far = 0, look = 0, sum = 0;
  // lean, and step sideways, only as far as the work needs it
  g.x = d.home[0]; g.z = d.home[1]; for (const h of [L, R]) if (h.k > 0.02) { p.local(h.pos, l); far = Math.max(far, h.k * clamp((Math.hypot(l.x * 0.8, l.z) - 0.42) / 0.42, 0, 1)); look += l.x * h.k; sum += h.k; }
  const x = sum ? look / sum : 0; d.far = lerp(d.far || 0, far, ease); d.step = lerp(d.step || 0, p.d.sit ? 0 : clamp(x * 0.34, -0.17, 0.17) * use, ease); g.x += Math.cos(yaw) * d.step; g.z -= Math.sin(yaw) * d.step;
  p.tgt.spine = 0.06 + 0.42 * d.far; p.tgt.lean = (p.d.sit ? 0.12 : 0.02) + 0.26 * d.far; if (!p.d.sit) p.tgt.hz = 0.05 * d.far; p.tgt.twist = clamp(x * 0.3, -0.16, 0.16) * use;
  const c = p.cur, a = c.lean, b = c.lean + c.spine, sy = c.hy + 0.12 * Math.cos(a) + 0.19 * Math.cos((a + b) / 2) + 0.142 * Math.cos(b), sz = c.hz + 0.12 * Math.sin(a) + 0.19 * Math.sin((a + b) / 2) + 0.142 * Math.sin(b);
  for (const [s, h] of [[1, L], [-1, R]]) {
    if (h.k < 0.01) continue; p.local(h.pos, l); const y = Math.max(top, l.y + 0.042), dx = l.x - s * 0.15, dz = l.z - sz, q = Math.max(0.05, Math.hypot(dx, dz)), most = Math.sqrt(Math.max(0.02, ARM * ARM - (sy - y) ** 2)), r = clamp(q - HAND, 0.12, most), w = Math.atan2(dx, Math.max(dz, 0.02)), k = h.k;
    p.arm(s, lerp(s * 0.2, s * 0.15 + dx / q * r, k), lerp(top, y, k), lerp(z0, sz + dz / q * r, k), [lerp(-s * 0.2, Math.sin(w), k), -0.2, lerp(1, Math.cos(w), k)], [0, -1, 0], [s, -0.5, -0.4]);
  }
  if (use > 0.05) { p.tgt.hyaw = clamp(Math.atan2(x, 0.6), -0.8, 0.8); p.tgt.hp = 0.36; } return use > 0.05;
}