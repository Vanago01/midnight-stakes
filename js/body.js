// The skeleton everybody shares, and small helpers for hands and colours.
import * as THREE from 'three';

// ---------- skeleton ----------
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
const Q = Math.SQRT1_2;
export const UPPER = 0.285, FORE = 0.255, THIGH = 0.42, SHIN = 0.41, HIP_Y = 0.96;
export function joints(sex) {
  const sx = sex === 'f' ? 0.15 : 0.17, sy = 1.412;
  const arm = s => [[s * sx, sy, -0.012], [s * (sx + Q * UPPER), sy - Q * UPPER, -0.012], [s * (sx + Q * (UPPER + FORE)), sy - Q * (UPPER + FORE), -0.012]];
  const leg = s => [[s * 0.09, 0.92, 0], [s * 0.095, 0.92 - THIGH, 0.004], [s * 0.1, 0.92 - THIGH - SHIN, -0.018]];
  return [[0, HIP_Y, 0], [0, 1.08, 0], [0, 1.27, -0.005], [0, 1.49, -0.016], [0, 1.585, -0.004], ...arm(1), ...arm(-1), ...leg(1), ...leg(-1)];
}
export function makeSkeleton(sex) {
  const J = joints(sex), bones = BONES.map(() => new THREE.Bone());
  bones.forEach((b, i) => { const p = PARENT[i]; const o = p < 0 ? [0, 0, 0] : J[p]; b.position.set(J[i][0] - o[0], J[i][1] - o[1], J[i][2] - o[2]); if (p >= 0) bones[p].add(b); });
  return bones;
}

export const armFrame = s => ({ v: [s * Q, -Q, 0], n: [-s * Q, -Q, 0], u: [0, 0, 1] }); // fingers, palm normal, thumb side (forward)
export const shadeCol = (c, k) => { const v = new THREE.Color(c); v.multiplyScalar(k); return '#' + v.getHexString(); };
export const mixCol = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
