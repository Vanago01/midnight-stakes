// Fills the open wardrobes, clothes rails and glass cases of the Boutique and the dressing room with the real things you can wear.
import * as THREE from 'three';
import { TAU, T, rng, lathe } from './util.js';
import { canvas, tex } from './textures.js';
import { surface } from './models.js';
import { CLOTH, bake, hasGarment, wearing } from './tailor.js';
import { bare, makeItem, recipe } from './dress.js';
import { BY_ID } from './items.js';
import { short } from './props.js';

const PI = Math.PI, box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 24) => new THREE.CylinderGeometry(a, b, h, s), std = (c, r = .8, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
const FULL = { m: { top: 's-shirt', bottom: 's-trousers', shoes: 's-shoes' }, f: { top: 'silk', bottom: 'pencil', shoes: 's-heels' } };
const KEEP = { jacket: ['suit', 'tux', 'denim', 'biker', 'square'], top: ['shirt', 'shirt_short', 'tee', 'knit', 'cami', 'waistcoat'], bottom: ['trousers', 'trousers_slim', 'skirt_pencil', 'skirt_flare'], dress: ['dress_pencil', 'dress_flare', 'gown'], shoes: ['oxford', 'sneaker', 'boot', 'heel'] };

// ---------- one mesh of clothes ----------
// Everything hanging in one place becomes a single shape: garments with their cloth, drawn in one go.
class Hung {
  constructor() { this.list = []; }
  // id: which item; m: where; look: how it hangs
  add(id, m, { lod = 0, shade = 1, ...o } = {}) {
    const it = BY_ID[id]; if (!it) throw new Error('No item ' + id); const s = it.slot, sex = s === 'dress' || it.v.skirt || it.v.style === 'cami' || it.v.kind === 'heel' ? 'f' : 'm', w = {}; for (const [k, v] of Object.entries(FULL[sex])) w[k] = BY_ID[v]; if (s === 'dress') { delete w.top; delete w.bottom; } w[s] = it;
    const r = recipe({ build: sex, fig: 'slim' }, w, '#c98c64'), parts = r.parts.filter(p => KEEP[s].includes(p.g) && hasGarment(sex, p.g)).map(p => ({ g: p.g, z: p.z })); if (!parts.length) return; const q = bake({ ...r, parts, key: r.key + 'hung' + s }, lod, o); wearing(q.userData.from, true); this.list.push({ q, m, shade });
  }
  mesh() {
    let n = 0, ni = 0; for (const { q } of this.list) { n += q.attributes.position.count; ni += q.index.count; } if (!n) return null;
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), idx = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), rest = { uv: [2, Int16Array, false], tint: [4, Uint8Array, true], surf: [4, Uint8Array, true], layer: [4, Uint8Array, true] }, out = {}, v = new THREE.Vector3(), k3 = new THREE.Matrix3(); let a = 0, b = 0;
    for (const k in rest) out[k] = new rest[k][1](n * rest[k][0]);
    for (const { q, m, shade } of this.list) {
      const P = q.attributes.position, N = q.attributes.normal; k3.getNormalMatrix(m); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, (a + i) * 3); v.set(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(k3).normalize(); for (let c = 0; c < 3; c++) nor[(a + i) * 4 + c] = v.getComponent(c) * 127; }
      for (const k in rest) out[k].set(q.attributes[k].array, a * rest[k][0]); if (shade !== 1) for (let i = a; i < a + P.count; i++) out.tint[i * 4 + 3] *= shade; for (let i = 0; i < q.index.count; i++) idx[b + i] = q.index.array[i] + a; a += P.count; b += q.index.count;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); for (const k in rest) g.setAttribute(k, new THREE.BufferAttribute(out[k], rest[k][0], rest[k][2])); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); const o = new THREE.Mesh(g, CLOTH); o.receiveShadow = true; o.name = 'clothes'; return o;
  }
}

// ---------- what goes where ----------
const HANGING = [ // 14 wardrobes: eight in the dressing room, six in the Boutique. The first piece faces the room.
  ['ivory', 's-jacket', 'blazer', 'pin', 's-jacket', 'cordjacket', 'houndblazer', 'velvet', 'pin', 'blazer'], ['oxfordshirt', 's-shirt', 'oxfordshirt', 'blackformal', 's-shirt', 'silk', 'bowling', 'roll', 's-shirt', 'silk'], ['navydress', 'red', 's-dress', 'emerald', 'sun', 's-dress', 'navydress', 'red', 'polka'], ['denim', 'biker', 'denim', 'tee', 'roll', 'greytee', 'biker', 'denim', 'tee', 'breton'],
  ['velvet', 'peacock', 's-jacket', 'whitesuit', 'pin', 'ivory', 's-jacket', 'blazer', 'velvet'], ['goldgown', 's-dress', 'emerald', 'red', 'sun', 'navydress', 's-dress', 'polka'], ['waistcoat', 's-shirt', 'tuxshirt', 'oxfordshirt', 'waistcoat', 'silk', 's-shirt', 'blackformal', 'tuxshirt'], ['jeans', 's-trousers', 'chinos', 'pintrous', 'blackjeans', 's-trousers', 'whitetrous', 'jeans', 'chinos', 'velvtrous'],
  ['decotux', 'velvet', 'peacock', 'brocade', 'ivory', 'whitesuit', 'tartanjacket', 'pin', 'peacock'], ['emerald', 'goldgown', 'red', 'decogown', 'navydress', 'opalgown', 'emerald', 'red'], ['tuxshirt', 'blackformal', 'silk', 'waistcoat', 'oxfordshirt', 'tartantop', 'tuxshirt', 'blackformal', 'silk'], ['crystalgown', 'red', 'leoparddress', 'emerald', 'navydress', 'tartandress', 'red', 'polka'], ['redbiker', 'biker', 'denim', 'roll', 'cordjacket', 'biker', 'houndblazer', 'denim', 'roll'], ['velvtrous', 'whitetrous', 'pintrous', 's-trousers', 'leathers', 'chinos', 'velvtrous', 'pintrous', 'tartantrous', 'whitetrous'],
];
const SHOES = ['s-shoes', 'loafers', 'patent', 'trainers', 'chelsea', 'brogues', 's-heels', 'redheels', 'blacktrainers', 'goldheels', 'nudeheels', 'crystalheels', 'goldkicks', 'redtrainers', 'leopardheels', 'crocboots'], HATS = ['fedora', 'tophat', 'whitefedora', 'flat', 'brim', 'cowboy', 'cap', 'beanie'];
const RAILS = [['ivory', 'velvet', 'whitesuit', 's-jacket', 'peacock', 'pin', 'blazer', 'ivory', 'velvet', 's-jacket', 'houndblazer', 'pin'], ['red', 'emerald', 'navydress', 's-dress', 'goldgown', 'sun', 'red', 'emerald', 'polka', 'navydress', 's-dress']];
const CASES = [['band', 'ruby', 'sapphirering', 'canary', 'signet', 'pinkdiamond', 'jade', 'star'], ['steelwatch', 'goldwatch', 'midnightwatch', 'dresswatch', 'greenwatch', 'rubywatch', 'blackwatch', 'bluewatch'], ['pearls', 'collar', 'rubyheart', 'emeraldcollar'], ['aviator', 'goldlighter', 'cateye', 'dragonlighter', 'diamondrims', 'redlighter', 'heartshades', 'platlighter'], ['tiara', 'crown', 'sapphirecrown']];
const TOWERS = [['redheels', 'fedora', 'goldkicks'], ['patent', 'tophat', 'crystalheels'], ['chelsea', 'whitefedora', 'comet'], ['trainers', 'brim', 'leopardheels'], ['goldheels', 'cowboy', 'crocboots'], ['brogues', 'laurel', 'nudeheels'], ['redtrainers', 'flat', 'loafers']];

export function stock(K) {
  const { M, B, W } = K, D = W.displays; if (!D?.length) return; const R = rng(77), linen = std('#cfc3ae', .92, { emissive: '#ffdca8', emissiveIntensity: .05 }), suede = std('#3a1420', .9, { normalMap: surface('velvet_n', 3), normalScale: new THREE.Vector2(.5, .5) }), wood = std('#9a6a42', .35), carton = std('#15110f', .55), tags = [];
  const put = (mat, geo, m, ...t) => B.add(mat, geo, m.clone().multiply(T(...t)));
  // A finished accessory becomes part of the room: no moving parts, few draw calls.
  const lay = (id, m) => { const o = makeItem(BY_ID[id]); o.updateMatrixWorld(true); const q = new THREE.Matrix4(); o.traverse(e => { if (!e.isMesh) return; if (e.isInstancedMesh) for (let i = 0; i < e.count; i++) { e.getMatrixAt(i, q); B.add(e.material, e.geometry, m.clone().multiply(e.matrixWorld).multiply(q)); } else B.add(e.material, e.geometry, m.clone().multiply(e.matrixWorld)); }); };
  const tag = (id, m, w = .1) => { tags.push([id, m, w]); };
  const shoe = (H, id, m, lod = 0) => H.add(id, m, { lod, turn: 0 });
  // One piece on a hanger under a rail at this height. face: turned to the room instead of along the rail.
  const hang = (H, id, m, x, rail, z, face, lod) => {
    const it = BY_ID[id], low = it.slot === 'bottom', y = rail - .085 - (low ? 1.03 : 1.5), a = face ? .12 : PI / 2 + (R() - .5) * .16, base = m.clone().multiply(T(x, 0, z, a));
    H.add(id, base.clone().multiply(T(0, y, 0)), { lod, turn: low ? 0 : .6, flat: low ? .42 : face ? .8 : .62, width: low ? .84 : .93, shade: face ? 1 : .86 });
    B.add(M.gold, new THREE.TorusGeometry(.02, .0028, 6, 14, PI * 1.25), base.clone().multiply(T(0, rail + .004, 0, PI / 2 * 0))); B.add(M.gold, cyl(.0028, .0028, .07, 6), base.clone().multiply(T(0, rail - .05, 0)));
    if (low) B.add(M.gold, cyl(.005, .005, .32, 8), base.clone().multiply(T(0, rail - .083, 0, 0, 1, 1, 1, 0, PI / 2))); else { const c = new THREE.CatmullRomCurve3([[-.19, -.135, 0], [-.12, -.105, .008], [0, -.075, .014], [.12, -.105, .008], [.19, -.135, 0]].map(p => new THREE.Vector3(...p))); B.add(wood, new THREE.TubeGeometry(c, 14, .009, 7), base.clone().multiply(T(0, rail, 0))); }
  };
  const rooms = (H, m) => { const o = H.mesh(); if (!o) return; K.group.add(o); const p = new THREE.Vector3().setFromMatrixPosition(m); K.track(o, p.x, p.z); };

  for (const d of D) {
    const m = d.m, H = new Hung(), E = m.elements; K.pool(E[12] + E[8] * (d.kind === 'closet' ? .7 : 0), E[14] + E[10] * (d.kind === 'closet' ? .7 : 0), d.kind === 'closet' ? 2.1 : 1.5, d.kind === 'closet' ? .9 : .8);
    if (d.kind === 'closet') { // an open wardrobe 3.06 m wide: a rail on one side, lit shelves on the other
      const w = 3.06, h = 2.78, z0 = -.29, dep = .62, zc = z0 + dep / 2, x1 = .52, rail = 2.02, list = HANGING[d.n % HANGING.length];
      put(suede, box(w, h, .03), m, 0, h / 2, z0 + .015); put(M.noir, box(w, .1, dep), m, 0, .05, zc); put(M.walnut, box(w, .05, dep), m, 0, .125, zc); put(M.walnut, box(w, .06, dep), m, 0, h - .03, zc); put(M.gold, box(w, .03, .02), m, 0, h - .03, z0 + dep + .008); put(M.gold, box(w, .022, .02), m, 0, .125, z0 + dep + .008);
      for (const x of [-w / 2 + .025, x1, w / 2 - .025]) { put(M.walnut, box(.05, h - .16, dep), m, x, h / 2, zc); put(M.gold, box(.052, h - .16, .014), m, x, h / 2, z0 + dep + .005); }
      put(M.strip, box(w - .2, .014, .014), m, 0, h - .072, z0 + dep - .05); put(M.strip, box(x1 + w / 2 - .1, .01, .012), m, (x1 - w / 2) / 2, 2.27, z0 + dep - .06);
      put(M.walnut, box(x1 + w / 2 - .04, .035, dep - .03), m, (x1 - w / 2) / 2, 2.3, zc - .01); put(M.gold, cyl(.014, .014, x1 + w / 2 - .06, 12), m, (x1 - w / 2) / 2, rail, .02, 0, 1, 1, 1, 0, PI / 2);
      const X0 = -w / 2 + .3, step = (x1 - .16 - X0 - .28) / (list.length - 2); hang(H, list[0], m, X0 - .02, rail, .1, true, 0); for (let i = 1; i < list.length; i++) hang(H, list[i], m, X0 + .28 + (i - 1) * step, rail, .02, false, -1);
      // under the short clothes: a row of shoes
      const longs = BY_ID[list[0]].slot === 'dress' || BY_ID[list[0]].slot === 'bottom'; if (!longs) { put(M.walnut, box(x1 + w / 2 - .06, .03, dep - .04), m, (x1 - w / 2) / 2, .42, zc - .01); put(M.strip, box(x1 + w / 2 - .12, .008, .01), m, (x1 - w / 2) / 2, .4, z0 + dep - .07); }
      for (let i = 0; i < 4; i++) shoe(H, SHOES[(d.n * 5 + i * 3) % SHOES.length], m.clone().multiply(T(-w / 2 + .32 + i * .44, longs ? .15 : .437, .08, (R() - .5) * .3)), -1);
      if (!longs) for (let i = 0; i < 3; i++) { put(carton, box(.36, .13, .3), m, -w / 2 + .32 + i * .5, .215, .02); put(M.gold, box(.37, .012, .31), m, -w / 2 + .32 + i * .5, .268, .02); }
      // the shelves: folded knitwear, shoes, a hat
      const sx = (x1 + w / 2) / 2 + .02, sw = w / 2 - x1 - .08; [.58, 1.02, 1.46, 1.9, 2.3].forEach((y, i) => { put(M.walnut, box(sw, .028, dep - .03), m, sx, y, zc - .01); put(M.strip, box(sw - .06, .008, .01), m, sx, y - .018, z0 + dep - .07); void i; });
      const fold = (x, y, n, cols) => { for (let i = 0; i < n; i++) put(cols[i % cols.length], new THREE.CapsuleGeometry(.028, .22, 4, 10).rotateZ(PI / 2).scale(1.05, 1, 5), m, x + (R() - .5) * .01, y + .03 + i * .054, .0, (R() - .5) * .05); }, wools = ['#e8dcc6', '#26304a', '#6d1524', '#1a1917', '#8b7a62', '#3e5146'].map(c => K.wool ? K.wool(c) : std(c, .95, { normalMap: surface('boucle_n', 6), normalScale: new THREE.Vector2(.8, .8) }));
      fold(sx - .22, .595, 5, [wools[d.n % 6], wools[(d.n + 1) % 6]]); fold(sx + .2, .595, 4, [wools[(d.n + 3) % 6]]); fold(sx - .2, 1.475, 4, [wools[(d.n + 2) % 6], wools[(d.n + 5) % 6]]); shoe(H, SHOES[(d.n * 3 + 1) % SHOES.length], m.clone().multiply(T(sx - .2, 1.035, .06, .35))); shoe(H, SHOES[(d.n * 3 + 8) % SHOES.length], m.clone().multiply(T(sx + .24, 1.035, .06, -.3)));
      lay(HATS[d.n % HATS.length], m.clone().multiply(T(sx + .22, 1.5, .03, -.3))); lay(HATS[(d.n + 3) % HATS.length], m.clone().multiply(T(sx, 1.94, .03, .25))); put(M.leather, box(.42, .24, .2), m, sx - .1, .265, .06, .1); put(M.gold, new THREE.TorusGeometry(.075, .006, 6, 20, PI), m, sx - .1, .385, .06, .1);
      for (let i = 0; i < 3; i++) { put(carton, box(.42, .2 + i * .03, .34), m, -w / 2 + .4 + i * .58, 2.42 + i * .015, 0); put(M.gold, box(.43, .02, .35), m, -w / 2 + .4 + i * .58, 2.52 + i * .03, 0); }
    } else if (d.kind === 'rack') { const list = RAILS[(d.rail ??= D.filter(e => e.kind === 'rack').indexOf(d)) % RAILS.length]; list.forEach((id, i) => hang(H, id, m, -.86 + i * 1.72 / (list.length - 1), 1.76, 0, false, i % 4 ? -1 : 0)); }
    else if (d.kind === 'case') { // jewellery on pale stands, a little larger than life so you can see it
      const list = CASES[d.n % CASES.length], n = list.length, f = 1.6 / Math.ceil(n / (n > 4 ? 2 : 1));
      put(linen, box(1.76, .012, .66), m, 0, .806, .0); list.forEach((id, i) => {
        const two = n > 4, k = two ? i >> 1 : i, back = two && i % 2, x = -.8 + f * (k + .5) + (back ? .04 : -.04), z = two ? back ? -.15 : .15 : 0, y = back ? .892 : .814, s = BY_ID[id].slot, at = (...a) => m.clone().multiply(T(x, y, z)).multiply(T(...a)); if (back) put(linen, box(.3, .012, .22), m, x, .892, z);
        if (s === 'ring') { put(linen, lathe([[.05, 0], [.05, .012], [.018, .024], [.014, .075], [0, .08]], 24), m, x, y, z); lay(id, at(0, .118, .012, 0, 3.6, 3.6, 3.6, PI / 2 + .75)); }
        else if (s === 'watch') { put(linen, lathe([[0, 0], [.055, 0], [.055, .02], [.045, .03], [0, .03]], 30), m, x, y, z); B.add(linen, new THREE.CapsuleGeometry(.044, .06, 6, 18).rotateZ(PI / 2).scale(1, 1, .9), at(0, .086, 0)); lay(id, at(0, .086, 0, 0, 1.85, 1.85, 1.85, PI / 2 + .8).multiply(T(0, 0, 0, 0, 1, 1, 1, 0, PI / 2))); }
        else if (s === 'necklace') { const on = bare('f'), g = new THREE.PlaneGeometry(1, 1, 48, 22), P = g.attributes.position; for (let j = 0; j < P.count; j++) { const a = (P.getX(j) + .5) * TAU, v = P.getY(j) + .5, yy = 1.3 + v * .27, nk = Math.min(1, Math.max(0, (yy - 1.462) / .03)), r = (Math.min(on(a, yy), .125 + .02 * Math.cos(a * 2)) * (v < .04 ? .9 : 1) - .0015) * (1 - nk) + (.0535 - .0015 * v) * nk; P.setXYZ(j, Math.sin(a) * r, yy, Math.cos(a) * r - .012); } g.computeVertexNormals(); B.add(linen, g, at(0, -1.292, 0)); B.add(linen, cyl(.052, .052, .006, 30), at(0, .278, -.012)); put(M.noir, cyl(.13, .14, .014, 36), m, x, y + .004, z); lay(id, at(0, -1.292, 0)); }
        else if (s === 'glasses') { put(linen, lathe([[.045, 0], [.045, .01], [.012, .02], [.01, .06], [0, .062]], 20), m, x, y, z); lay(id, at(0, .09, -.08, 0, 1.55, 1.55, 1.55)); }
        else if (s === 'lighter') { put(linen, box(.09, .03, .07), m, x, y + .012, z); lay(id, at(0, .08, 0, .35, 2.2, 2.2, 2.2)); }
        else { put(suede, new THREE.SphereGeometry(.13, 36, 14, 0, TAU, 0, PI / 2).scale(1.25, .5, 1.1), m, x, y, z); lay(id, at(0, .08, 0, 0, 1.3, 1.3, 1.3)); }
        const front = two ? back ? .1 : .13 : .27; tag(id, at(0, .012, front, 0, 1, 1, 1, -.95)); tag(id, at(0, .012, two ? back ? -.1 : -.1 : -.27, PI, 1, 1, 1, -.95));
      });
    } else if (d.kind === 'tower') { const list = TOWERS[(d.t ??= D.filter(e => e.kind === 'tower').indexOf(d)) % TOWERS.length]; [.552, 1.128, 1.708].forEach((y, i) => { const id = list[i], s = BY_ID[id].slot; if (s === 'shoes') { put(linen, box(.5, .05, .36), m, 0, y + .025, -.02); shoe(H, id, m.clone().multiply(T(0, y + .05, .03, .5, 1.15, 1.15, 1.15)), 1); } else { put(linen, lathe([[.09, 0], [.09, .012], [.02, .025], [.016, .16], [.05, .2], [.075, .25], [.06, .3], [0, .315]], 30), m, 0, y, 0); lay(id, m.clone().multiply(T(0, y + .27, 0, .3, 1.15, 1.15, 1.15))); } tag(id, m.clone().multiply(T(.0, y + .02, .225, 0, 1, 1, 1, -.7)), .14); }); }
    rooms(H, m);
  }
  // Name and price cards, all on one picture.
  const cols = 6, ids = [...new Set(tags.map(t => t[0]))], rows = Math.ceil(ids.length / cols), cw = 256, ch = 100, pic = tex(canvas(cols * cw, rows * ch, g => { ids.forEach((id, i) => { const x = i % cols * cw, y = Math.floor(i / cols) * ch, it = BY_ID[id]; g.fillStyle = '#14100d'; g.fillRect(x, y, cw, ch); g.strokeStyle = '#d8a951'; g.lineWidth = 4; g.strokeRect(x + 5, y + 5, cw - 10, ch - 10); g.textAlign = 'center'; g.fillStyle = '#f5e6c4'; let s = 27; do g.font = `600 ${s--}px Outfit`; while (g.measureText(it.name).width > cw - 26); g.fillText(it.name, x + cw / 2, y + 42); g.fillStyle = '#e8b95c'; g.font = '600 28px Outfit'; g.fillText(it.price ? short(it.price) : 'Yours', x + cw / 2, y + 78); }); }), { aniso: 8 });
  if (tags.length) { const P = [], U = [], I = [], v = new THREE.Vector3(); tags.forEach(([id, m, w], n) => { const i = ids.indexOf(id), x = i % cols / cols, y = 1 - (Math.floor(i / cols) + 1) / rows; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(a * w / 2, b * w * .195, 0).applyMatrix4(m); P.push(v.x, v.y, v.z); U.push(x + (a + 1) / 2 / cols, y + (b + 1) / 2 / rows); } I.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: pic, color: 0xcfcfcf })); o.name = 'price cards'; K.group.add(o); const c = D.find(d => d.kind === 'case').m.elements; K.track(o, c[12], c[14]); }
}
