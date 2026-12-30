// Models built in Blender, loaded from compact files, and the photographed surfaces they wear.
import * as THREE from 'three';
import { Parts } from './util.js';
import { addGrain } from './uber.js';
import { damask } from './textures.js';

const LIB = new Map(), TX = {}, FILES = ['tables_a', 'tables_b', 'room_c', 'room_d', 'room_e', 'room_f', 'room_g', 'people_f', 'people_m', 'wear_f', 'wear_m'];
const PHOTOS = ['walnut_d', 'walnut_n', 'rosewood_d', 'rosewood_n', 'marble_n', 'calacatta_d', 'portoro_d', 'calacatta_s_d', 'portoro_s_d', 'leather_n', 'velvet_n', 'velvet_d', 'jacquard_d', 'jacquard_n', 'marble_d', 'carpet_n', 'wool_n', 'satin_n', 'cotton_n', 'denim_n', 'boucle_n', 'knit_n', 'skin_f', 'skin_m'], GRAINS = ['walnut', 'rosewood', 'leather', 'velvet', 'jacquard', 'marble', 'carpet', 'wool', 'satin', 'cotton', 'denim', 'boucle', 'knit'];
export const PEOPLE = {}, GARMENTS = {};
export async function loadModels(step = () => {}) {
  let n = 0; const all = FILES.length + PHOTOS.length + GRAINS.length, done = () => step(++n / all), loader = new THREE.TextureLoader();
  await Promise.all([
    ...FILES.map(async f => { const r = await fetch(`models/${f}.json`); if (!r.ok) throw new Error(`models/${f}.json: ${r.status}`); const d = await r.json(); if (f.startsWith('wear')) GARMENTS[f.slice(-1)] = d; else if (d.head) PEOPLE[f.slice(-1)] = d; else for (const [k, a] of Object.entries(d)) LIB.set(k, a); done(); }),
    ...PHOTOS.map(async p => { const t = TX[p] = await loader.loadAsync(`tex/${/^(cala|port)/.test(p) ? p.slice(0, -2) : p}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (p.endsWith('_d')) t.colorSpace = THREE.SRGBColorSpace; done(); }),
    ...GRAINS.map(async p => { LOOKS[p] = await new THREE.ImageLoader().loadAsync(`tex/${p}_m.jpg`); done(); }),
  ]);
  addGrain('damask', ...damask()); for (const p of GRAINS) TX[p + '_n'].userData.grain = addGrain(p, TX[p + '_n'].image, LOOKS[p]);
}
const LOOKS = {};
// A photographed surface repeated k times per unit of texture space.
const SUR = new Map();
export const look = n => LOOKS[n];
export function surface(name, kx = 1, ky = kx) { const key = name + kx + '|' + ky; if (!SUR.has(key)) { const t = TX[name].clone(); t.repeat.set(kx, ky); SUR.set(key, t); } return SUR.get(key); }

export function bytes(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }
const scaled = (s, k) => { const a = new Int16Array(bytes(s)), o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * k; return o; };
const signs = s => { const a = new Int8Array(bytes(s)), o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] / 127; return o; };
export { scaled, signs };
// A printed felt covers its whole table top, left to right and back to front.
function spread(g) { g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < p.count; i++) t.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), 1 - (p.getZ(i) - b.min.z) / (b.max.z - b.min.z)); }
// The pieces of a model: [{ n: material name, g: geometry }]
function pieces(name) {
  const a = LIB.get(name); if (!a) throw new Error('No model called ' + name); if (a.g) return a.g;
  a.g = a.m.map(m => {
    const g = new THREE.BufferGeometry(), ao = new Uint8Array(bytes(m.a)), c = new Uint8Array(ao.length * 4); for (let i = 0; i < ao.length; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = ao[i]; c[i * 4 + 3] = 255; }
    g.setAttribute('position', new THREE.BufferAttribute(scaled(m.v, a.p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(scaled(m.t, a.u), 2)); g.setAttribute('normal', new THREE.BufferAttribute(signs(m.r), 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 4, true));
    const ix = bytes(m.i); g.setIndex(new THREE.BufferAttribute(m.w ? new Uint32Array(ix) : new Uint16Array(ix), 1)); m.v = m.t = m.r = m.a = m.i = null; if (m.n === 'felt') spread(g); return { n: m.n, g };
  });
  return a.g;
}
export const hasModel = n => LIB.has(n);

// The same material, darkened in corners and under edges by the baked contact shadow.
const AO = new WeakMap();
export function shaded(m) { if (!AO.has(m)) { const c = m.clone(); c.vertexColors = true; c.userData = { ...m.userData }; AO.set(m, c); } return AO.get(m); }

// A model as reusable parts. over: replace a named material, or leave a piece out with null.
export class Model extends Parts {
  constructor(name, M, over = {}) {
    super(); for (const { n, g } of pieces(name)) { let m = n in over ? over[n] : M.kit?.[n] || M[n]; if (m === null) continue; if (!m) throw new Error(`${name} needs a material called ${n}`); this.add(m.isMeshBasicMaterial ? m : shaded(m), g); }
    if (!name.endsWith('~') && LIB.has(name + '~')) this.far = new Model(name + '~', M, over);
  }
}
