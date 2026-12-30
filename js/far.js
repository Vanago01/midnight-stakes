// The crowd, drawn cheaply: everybody far away goes to the graphics card as one single drawing, and so do all their glasses and trays.
import * as THREE from 'three';
import { twin } from './uber.js';
import { Many } from './util.js';
import { CLOTH } from './tailor.js';

const ROWS = 256, BONES = 17, VERTS = 320000, INDEX = 1400000;
const KEYS = { position: [Float32Array, 3, false], normal: [Int8Array, 4, true], uv: [Int16Array, 2, false], tint: [Uint8Array, 4, true], surf: [Uint8Array, 4, true], layer: [Uint8Array, 4, true], skinIndex: [Uint8Array, 4, false], skinWeight: [Uint8Array, 4, true], who: [Float32Array, 1, false] };
// The same cloth as everywhere, but the bones of all people come from one picture, one row for each person.
const material = bones => {
  const m = new THREE.MeshStandardMaterial(); m.userData = { ...CLOTH.userData, own: true, cast: false }; m.onBeforeCompile = s => {
    CLOTH.onBeforeCompile(s); s.uniforms.uBones = { value: bones };
    s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', 'uniform highp sampler2D uBones; attribute vec4 skinIndex; attribute vec4 skinWeight; attribute float who;\nmat4 boneAt(float i) { ivec2 p = ivec2(int(i + .5) * 4, int(who + .5)); return mat4(texelFetch(uBones, p, 0), texelFetch(uBones, p + ivec2(1, 0), 0), texelFetch(uBones, p + ivec2(2, 0), 0), texelFetch(uBones, p + ivec2(3, 0), 0)); }')
      .replace('#include <batching_vertex>', 'mat4 batchingMatrix = boneAt(skinIndex.x) * skinWeight.x + boneAt(skinIndex.y) * skinWeight.y; if (skinWeight.z + skinWeight.w > 0.) batchingMatrix += boneAt(skinIndex.z) * skinWeight.z + boneAt(skinIndex.w) * skinWeight.w;');
  }; m.customProgramCacheKey = () => 'crowd'; return m;
};
const FR = new THREE.Frustum(), PM = new THREE.Matrix4(), BALL = new THREE.Sphere(new THREE.Vector3(), 1.35), CUP = new THREE.Matrix4();
export class Flock {
  constructor() {
    this.data = new Float32Array(ROWS * BONES * 16); const t = this.tex = new THREE.DataTexture(this.data, BONES * 4, ROWS, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true;
    const g = this.g = new THREE.BufferGeometry(); for (const k in KEYS) { const [A, n, norm] = KEYS[k], a = new THREE.BufferAttribute(new A(VERTS * n), n, norm); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } const ix = new THREE.BufferAttribute(new Uint32Array(INDEX), 1); ix.setUsage(THREE.DynamicDrawUsage); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.mesh = new Many(g, material(t), ROWS); this.age = this.v = this.i = 0;
  }
  // Put the shape of one person into the shared list.
  lay(g, row) {
    const n = g.attributes.position.count, ni = g.index.count; if (this.v + n > VERTS || this.i + ni > INDEX) { this.age++; this.v = this.i = 0; } const A = this.g.attributes, v = this.v, at = this.i;
    for (const k in KEYS) { const a = A[k], w = a.itemSize; if (k === 'who') a.array.fill(row, v, v + n); else a.array.set(g.attributes[k].array, v * w); a.addUpdateRange(v * w, n * w); a.needsUpdate = true; } const I = this.g.index, src = g.index.array; for (let q = 0; q < ni; q++) I.array[at + q] = src[q] + v; I.addUpdateRange(at, ni); I.needsUpdate = true;
    this.v += n; this.i += ni; return { g, age: this.age, start: at * 4, count: ni };
  }
  draw(group, list, cam) {
    const m = this.mesh; if (m.parent !== group) group.add(m); FR.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let n = 0, moved = false;
    for (let go = 0; go < 2; go++) {
      const age = this.age; n = 0; for (const p of list) {
        if (!p.flat || !p.group.visible || p.row >= ROWS) continue; const q = p.group.position; BALL.center.set(q.x, q.y + 0.9, q.z); if (!FR.intersectsSphere(BALL)) continue;
        const lays = p.lays ||= {}; let s = lays[p.hi]; if (!s || s.g !== p.flat || s.age !== this.age) s = lays[p.hi] = this.lay(p.flat, p.row);
        if (p.fresh) p.group.updateMatrixWorld(); p.sk.update(); if (p.sent !== p.rev) { p.sent = p.rev; this.data.set(p.sk.boneMatrices.subarray(0, BONES * 16), p.row * BONES * 16); moved = true; } m._multiDrawStarts[n] = s.start; m._multiDrawCounts[n++] = s.count;
      } if (age === this.age) break;
    }
    m._multiDrawCount = n; m.visible = n > 0; if (moved) this.tex.needsUpdate = true;
  }
}
// All the glasses and trays people carry.
export class Cups {
  // kinds: for each kind the materials and shapes that make one
  constructor(kinds) { this.kinds = kinds.map(l => l.map(([mat, g]) => { const im = new THREE.InstancedMesh(g, twin(mat), 160); im.count = 0; im.visible = false; im.frustumCulled = false; im.matrixAutoUpdate = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return im; })); this.n = kinds.map(() => 0); }
  put(kind, m) { const i = this.n[kind]; if (i >= 160) return; for (const im of this.kinds[kind]) m.toArray(im.instanceMatrix.array, i * 16); this.n[kind]++; }
  draw(group, list) {
    this.n.fill(0); for (const p of list) { const g = p.glass, t = p.trayG; if (g?.visible) { g.updateMatrix(); this.put(g.kind, g.matrix); } if (t?.visible) { t.updateMatrix(); this.put(2, t.matrix); for (const [kind, x, z] of t.cups) this.put(kind, CUP.makeTranslation(x, 0.004, z).premultiply(t.matrix)); } }
    this.kinds.forEach((l, k) => { for (const im of l) { if (im.parent !== group) group.add(im); im.count = this.n[k]; im.visible = im.count > 0; if (im.count) { im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, im.count * 16); im.instanceMatrix.needsUpdate = true; } } });
  }
}
