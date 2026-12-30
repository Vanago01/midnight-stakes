// The pieces every floor is made of: shell, tables, slot rows, seating, bar, lights and lifts.
import * as THREE from 'three';
import { Batch, Parts, STATICS, T, box, cyl, lathe, TAU, rng } from './util.js';
import * as X from './textures.js';
import { floorFx } from './materials.js';
import { Model } from './models.js';
import { KINDS, TIERS, VARIANTS, makeTable, makeRotor, makeBigWheel, makeChair, makeStool, makeSlot, SLOT_SCREEN, SLOT_TOP } from './tables.js';

// The floor the player is on: its seats, tables, obstacles and people's routes. floors.js swaps the contents.
export const LIVE = {};
const RING = (r, w) => { const g = new THREE.RingGeometry(r - w, r + w, 96); g.rotateX(-Math.PI / 2); return g; };
// w, d: the hall in metres; h: ceiling height; glow: colour of the light over the tables.
export function floorKit(M, { w, d, h = 8.8, seed = 2024, glow = '255,206,140', floor = 1 }) {
  const group = new THREE.Group(), B = new Batch(), hw = w / 2, hd = d / 2, R = rng(seed), scene = group;
  const W = { group, boxes: [], circles: [], seats: [], tables: [], lamps: [], pools: [], shades: [], update: [], spots: { dealers: [], staff: [], standers: [], mannequins: [] }, map: [], size: { w, d, h }, signs: [], floor, at: {} };
  const K = { M, B, W, R, group }, high = (x, z) => (!W.rooms || W.rooms[W.roomOf(x, z)]?.tall ? h : 4.6);
  // Things that are not part of the merged walls are hidden together with the room they stand in.
  const track = K.track = (o, x, z, room = W.roomOf ? W.roomOf(x, z) : 0) => { STATICS.push({ root: group, mesh: o, cast: false, room, x, z, r: 0 }); return o; }, nose = new THREE.Vector3();
  const solid = K.solid = (x0, x1, z0, z1, top = h, y0 = 0) => { W.boxes.push({ x0, x1, z0, z1, h: top, y0 }); };
  K.fence = (...a) => { solid(...a); W.boxes[W.boxes.length - 1].see = 1; };
  const round = K.round = (x, z, r, top = 1) => W.circles.push({ x, z, r, h: top });
  K.wall = (mat, x0, x1, z0, z1, y0, y1, uv = 0.5, collide = true) => { B.add(mat, box(x1 - x0, y1 - y0, z1 - z0, uv), T((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); if (collide) solid(x0, x1, z0, z1, y1, y0); };
  const pool = K.pool = (x, z, r, i, c = '255,196,128') => W.pools.push({ x, z, r, i, c }), shade = K.shade = s => W.shades.push(s);
  const plane = K.plane = (mat, pw, ph, m, at) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat); me.applyMatrix4(m); scene.add(me); nose.set(0, 0, 0.35).applyMatrix4(m); return track(me, ...(at || [nose.x, nose.z])); };
  const signMat = K.signMat = (c, k = 1.7) => { const m = new THREE.MeshBasicMaterial({ map: X.tex(c), transparent: true, depthWrite: false }); m.color.setScalar(k); return m; };
  const live = K.live = (t, k = 1.15) => { const m = new THREE.MeshBasicMaterial({ map: t }); m.color.setScalar(k); return m; };

  // ---------- floors ----------
  const floorMeshes = [], polished = [];
  const patch = K.patch = (geo, mat, y, uvScale) => {
    const p = geo.attributes.position, uv = new Float32Array(p.count * 2), uv1 = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); uv[i * 2] = uvScale ? x * uvScale : (x + 40) / 80; uv[i * 2 + 1] = uvScale ? -z * uvScale : 1 - (z + 30) / 60; uv1[i * 2] = (x + hw) / w; uv1[i * 2 + 1] = 1 - (z + hd) / d; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); const over = Math.round((y % 0.15) * 200) || 0; let f = floorMeshes.find(q => q.mat === mat && q.over === over); if (!f) { const own = mat.clone(); own.userData = { ...mat.userData }; own.shine = floorFx(own, mat); if (over) { own.polygonOffset = true; own.polygonOffsetFactor = -over; own.polygonOffsetUnits = -over * 2; } floorMeshes.push(f = { mat, own, over }); }
    polished.push({ geo, y, v: f.own.shine }); const m = new THREE.Mesh(geo, f.own); m.position.y = y; m.receiveShadow = true; scene.add(m); geo.computeBoundingBox(); const c = geo.boundingBox; track(m, (c.min.x + c.max.x) / 2 + 0.01, (c.min.z + c.max.z) / 2 + 0.01); return m;
  };
  const rect = K.rect = (x0, x1, z0, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); return g; };
  K.ringGeo = (r0, r1, x, z) => { const g = new THREE.RingGeometry(r0, r1, 72); g.rotateX(-Math.PI / 2); g.translate(x, 0, z); return g; };
  K.ringTrim = (r, x, z, t = 0.05) => B.add(M.trim, RING(r, t), T(x, 0.022, z));
  K.walk = (a, b, c, e) => {
    patch(rect(a, b, c, e), M.floorCream, 0.012, 0.5);
    for (const [x0, x1, z0, z1] of [[a, b, c - 0.05, c + 0.05], [a, b, e - 0.05, e + 0.05], [a - 0.05, a + 0.05, c, e], [b - 0.05, b + 0.05, c, e]]) B.add(M.trim, box(x1 - x0, 0.014, z1 - z0), T((x0 + x1) / 2, 0.009, (z0 + z1) / 2));
    W.map.push({ k: 'walk', x0: a, x1: b, z0: c, z1: e });
  };

  const chandelier = K.chandelier = (x, y, z, r, ring = false) => { const m = new Model(ring ? 'chand_ring' : 'chand_classic', M), bb = new THREE.Box3(); for (const g of m.merged().values()) { g.computeBoundingBox(); bb.union(g.boundingBox); } m.instance(scene, [T(x, y, z, 0, r)], { cut: 12, cast: false }); const top = y + bb.max.y * r; if (h - top > 0.05) { B.add(M.gold, cyl(0.025, 0.025, h - top, 8), T(x, (h + top) / 2, z)); B.add(M.gold, lathe([[0, 0], [0.22, 0.02], [0.26, 0.08], [0.05, 0.14]], 24), T(x, h - 0.14, z)); } };
  K.columns = list => { new Model('column', M).instance(scene, list.map(([x, z, k = 1]) => T(x, W.groundY?.(x, z) || 0, z, 0, k, h / 9, k)), { cut: 7 }); for (const [x, z, k = 1] of list) { solid(x - 0.58 * k, x + 0.58 * k, z - 0.58 * k, z + 0.58 * k); shade({ x, z, r: 0.95, a: 0.6 }); W.map.push({ k: 'dot', x, z, r: 0.6 }); } };

  // ---------- gaming tables ----------
  const models = {}, chairs = { hi: [], lo: [] };
  // spec: a game such as 'roulette', or 'blackjack:free' for a variant
  K.table = (spec, x, z, tierKey, y = 0) => {
    const [kind, variant = 'classic'] = spec.split(':'), dark = tierKey === 'vip' || tierKey === 'crown', D = KINDS[kind], tier = TIERS[tierKey], label = kind === 'blackjack' ? VARIANTS[variant].label : D.label, H = high(x, z), key = spec + dark + (H - y);
    if (!models[key]) models[key] = { p: makeTable(kind, M, { variant, dark, top: H - y - 0.2 }), at: [] }; models[key].at.push(T(x, y, z));
    const [ax, back, front] = D.half, t = { id: `${W.floor || 1}-${W.tables.length}`, kind, variant, label, tier, tierKey, x, y, z, h: D.h, seats: [], group }; W.tables.push(t);
    solid(x - ax, x + ax, z - back, z + front, y + D.h + (D.rail || 0.05), y); shade({ x0: x - ax - 0.3, x1: x + ax + 0.3, z0: z - back - 0.2, z1: z + front + 0.3, a: 0.55 });
    pool(x + D.lamp[0], z + D.lamp[1], 4.3, 0.85, glow); W.lamps.push({ x: x + D.lamp[0], y: y + 3.3, z: z + D.lamp[1] }); W.map.push({ k: 'table', x0: x - ax, x1: x + ax, z0: z - back, z1: z + front, kind });
    D.seats.forEach(([sx, sz, yaw], i) => {
      const s = { kind, label, table: t, n: i + 1, of: D.seats.length, x: x + sx, y, z: z + sz, yaw, h: D.seat, top: y + D.h, reach: 0.4, look: [x, y + D.h, z + 0.1], stand: !!D.stand };
      if (kind === 'blackjack' || kind === 'baccarat' || kind === 'war' || kind === 'threecard' || kind === 'dragon') s.look = [x, y + D.h + 0.14, z + 0.05]; if (kind === 'roulette') s.look = [x - 0.25, y + D.h, z]; if (kind === 'bigsix') s.look = [x, y + 1.35, z - 0.9];
      if (!s.stand) { const list = D.seat > 0.6 ? chairs.hi : chairs.lo; s.chair = { list, i: list.length }; list.push(T(s.x, y, s.z, yaw)); round(s.x, s.z, 0.25, y + 0.9); } t.seats.push(s); W.seats.push(s);
    });
    const [dx, dz, dyaw, sit] = D.dealer; W.spots.dealers.push({ x: x + dx, y, z: z + dz, yaw: dyaw, sit, h: D.seat, table: t }); round(x + dx, z + dz, 0.3, 1.7); if (sit) chairs.lo.push(T(x + dx, y, z + dz, 0));
    // limit sign on a brass post beside the dealer
    const [gx, gz] = { roulette: [0.95, -0.62], poker: [0.62, -0.55], baccarat: [0.56, -0.06], sicbo: [-1.18, -0.5], craps: [1.05, -0.5], bigsix: [-1.12, -0.24] }[kind] || [0.5, -0.06], sx = x + gx, sz = z + gz, by = y + D.h + (kind === 'craps' ? 0.02 : 0);
    B.add(M.gold, cyl(0.008, 0.008, 0.14, 8), T(sx, by + 0.07, sz)); B.add(M.gold, cyl(0.045, 0.05, 0.012, 20), T(sx, by + 0.006, sz));
    const plate = () => X.limitSign(label === "Texas Hold'em" ? "Hold'em" : label.replace(' Blackjack', '').replace('Blackjack Switch', 'Switch'), t.tier, t.tier.min, t.tier.max); (K.limits ||= []).push([plate, T(sx, by + 0.23, sz + 0.0085), T(sx, by + 0.23, sz - 0.0085, Math.PI)]); B.add(M.gold, box(0.25, 0.19, 0.014), T(sx, by + 0.23, sz)); 
    if (kind === 'roulette') { const r = makeRotor(M); r.position.set(x - 1.22, y + D.h - 0.01, z); scene.add(r); track(r, x, z); t.rotor = r; t.rate = 0.55; W.update.push((tm, dt) => { r.rotation.y += dt * t.rate; }); }
    if (kind === 'bigsix') { const r = makeBigWheel(M); r.position.set(x + D.hub[0], y + D.hub[1], z + D.hub[2]); scene.add(r); t.rotor = r; solid(x - 0.95, x + 0.95, z - 1.25, z - 0.7, y + 2.6, y); }
    if (kind === 'sicbo') t.dome = [0.62, -0.47]; return t;
  };
  K.seatChairs = () => { for (const { p, at } of Object.values(models)) p.instance(scene, at, { cut: 6.5, edge: 15 }); W.chairMeshes = { hi: makeChair(M, true).instance(scene, chairs.hi, { cut: 5 }), lo: makeChair(M, false).instance(scene, chairs.lo, { cut: 5 }) }; W.chairBase = chairs; };

  // ---------- slot machines: rows of machines back to back ----------
  const slots = X.SLOT_THEMES.map(() => ({ at: [], s: [], t: [] })), stools = []; let rowN = 0;
  K.slotRow = (x0, z0, count, tierKey, name, colour) => {
    const b = rowN++, bets = X.SLOT_BETS[tierKey], x1 = x0 + (count - 1) * 1.02, mid = (x0 + x1) / 2, len = x1 - x0 + 1.2;
    for (const s of [-1, 1]) for (let i = 0; i < count; i++) {
      const x = x0 + i * 1.02, z = z0 + s * 0.36, ry = s > 0 ? 0 : Math.PI, m = T(x, 0, z, ry), th = (b * 2 + (s > 0 ? 1 : 0) + Math.floor(i / 3)) % 6, S = X.SLOT_THEMES[th];
      slots[th].at.push(m); slots[th].s.push(m.clone().multiply(SLOT_SCREEN)); slots[th].t.push(m.clone().multiply(SLOT_TOP));
      W.seats.push({ kind: 'slot', label: S.name, n: 1, of: 1, x, y: 0, z: z0 + s * 1.3, yaw: s > 0 ? Math.PI : 0, h: 0.56, top: 0.77, reach: 0.44, look: [x, 1.1, z], machine: { kind: 'slot', id: `s${W.floor || 1}-${b}${s > 0 ? 'a' : 'b'}${i}`, label: S.name, x, y: 0, z, ry, h: 0.79, theme: th, model: S.model, tierKey, tier: { name: TIERS[tierKey].name, min: bets[0], max: bets[3] }, bets, group } });
      stools.push(T(x, 0, z0 + s * 1.3, s > 0 ? Math.PI : 0)); round(x, z0 + s * 1.3, 0.2, 0.85);
    }
    solid(x0 - 0.6, x1 + 0.6, z0 - 0.7, z0 + 0.7, 2.05); shade({ x0: x0 - 0.8, x1: x1 + 0.8, z0: z0 - 0.8, z1: z0 + 0.8, a: 0.75 }); W.map.push({ k: 'slot', x0: x0 - 0.6, x1: x1 + 0.6, z0: z0 - 0.7, z1: z0 + 0.7 });
    // a lit sign over the row, held up on brass posts
    B.add(M.gloss, box(len, 0.5, 0.44), T(mid, 2.62, z0)); for (const y of [2.35, 2.89]) B.add(M.gold, box(len + 0.1, 0.035, 0.52), T(mid, y, z0)); for (const e of [-1, 1]) B.add(M.gold, cyl(0.03, 0.03, 2.4, 12), T(mid + e * (len / 2 - 0.05), 1.2, z0));
    const nm = signMat(X.neonSign(name, colour, { w: 2048, h: 128, size: 92 })), pw = Math.min(9, len * 0.9); plane(nm, pw, pw / 16, T(mid, 2.62, z0 + 0.226)); plane(nm, pw, pw / 16, T(mid, 2.62, z0 - 0.226, Math.PI));
    const c = new THREE.Color(colour), rgb = [c.r, c.g, c.b].map(v => Math.round(90 + 165 * v ** 0.45)).join(); for (const s of [-1, 1]) { pool(x0 + len * 0.25, z0 + s * 1.5, 2.8, 0.34, rgb); pool(x0 + len * 0.72, z0 + s * 1.5, 2.8, 0.34, '255,190,130'); }
  };
  K.seatSlots = () => {
    const inst = (g, mat, all) => { const by = new Map(); for (const m of all) { const r = W.roomOf ? W.roomOf(m.elements[12], m.elements[14]) : 0; if (!by.has(r)) by.set(r, []); by.get(r).push(m); } for (const [r, at] of by) { const im = new THREE.InstancedMesh(g, mat, at.length); at.forEach((m, k) => im.setMatrixAt(k, m)); im.computeBoundingSphere(); scene.add(im); track(im, at[0].elements[12], at[0].elements[14], r); } }, screens = [];
    slots.forEach((o, i) => { if (!o.at.length) return; const th = X.SLOT_THEMES[i], sc = new X.SlotScreen(th, i + 1); makeSlot(M, i % 2, th.c).instance(scene, o.at, { cut: 5 }); inst(new THREE.PlaneGeometry(0.68, 0.51), live(sc.t, 0.62), o.s); inst(new THREE.PlaneGeometry(0.69, 0.46), live(X.tex(X.slotTopper(th)), 0.8), o.t); screens.push(sc); });
    if (stools.length) makeStool(M, false).instance(scene, stools, { cut: 5 }); let k = 0, halls = null; W.update.push((t, dt, f, pos) => { if (!screens.length) return; if (W.sees && W.roomOf) { halls ||= [...new Set(W.map.filter(o => o.k === 'slot').map(o => W.roomOf((o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2)))]; const open = W.sees(pos); if (!halls.some(h => open[h])) return; } if (W.map.some(o => o.k === 'slot' && Math.hypot((o.x0 + o.x1) / 2 - pos.x, (o.z0 + o.z1) / 2 - pos.z) < 26)) screens[k = (k + 1) % screens.length].draw(t); });
  };

  // ---------- soft seating ----------
  const soft = { sofa: { m: 'sofa', n: 3, w: 1.95, at: [] }, arm: { m: 'armchair', n: 1, w: 0.95, at: [] }, tub: { m: 'tub', n: 1, w: 0.86, at: [] }, chaise: { m: 'chaise', n: 1, w: 1.8, at: [] } }, tables = [];
  for (const [k, c] of [['teal', 0x0e3b44], ['cream', 0xcdbb98], ['black', 0x1d1a1c], ['tan', 0x7a4a26]]) for (const b of ['sofa', 'arm', 'tub', 'chaise']) soft[b + '-' + k] = { ...soft[b], at: [], over: c };
  K.place = (k, x, z, yaw, label, y = 0) => {
    const s = soft[k]; s.at.push(T(x, y, z, yaw)); const c = Math.cos(yaw), q = Math.sin(yaw), cw = (s.w - 0.36) / s.n;
    for (let i = 0; i < s.n; i++) { const o = (i - (s.n - 1) / 2) * cw, px = x + c * o + q * 0.06, pz = z - q * o + c * 0.06; W.seats.push({ kind: 'lounge', label, n: i + 1, of: s.n, x: px, y, z: pz, yaw, h: 0.45, top: null, reach: 0.3, look: null }); }
    const ex = Math.abs(c) * s.w / 2 + Math.abs(q) * 0.42, ez = Math.abs(q) * s.w / 2 + Math.abs(c) * 0.42; solid(x - ex, x + ex, z - ez, z + ez, y + 0.8, y); shade({ x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez }); W.map.push({ k: 'soft', x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez });
  };
  const lamps = [], palms = [], urns = [];
  K.coffee = (x, z, y = 0, lamp = false) => { tables.push(T(x, y, z)); round(x, z, 0.5, y + 0.45); shade({ x, z, r: 0.6 }); W.map.push({ k: 'dot', x, z, r: 0.5 }); if (lamp) B.add(M.lamp, lathe([[0.03, 0], [0.06, 0.02], [0.05, 0.1], [0.02, 0.14]], 16), T(x, y + 0.45, z)); };
  K.lampAt = (x, z, y = 0) => { lamps.push(T(x, y, z)); round(x, z, 0.2, y + 1.6); }; K.palm = (x, z, y = 0, k = 1) => { palms.push(T(x, y, z, palms.length * 1.3, (0.92 + (palms.length % 4) * 0.07) * k)); round(x, z, 0.36, y + 1.9); shade({ x, z, r: 0.6 }); W.map.push({ k: 'palm', x, z, r: 0.95 * k }); }; K.urn = (x, z, y = 0) => { urns.push(T(x, y, z)); round(x, z, 0.4, y + 1.6); shade({ x, z, r: 0.6 }); };
  // Any other model from the Blender files: K.put('fireplace', x, z, yaw, { y, box: [half width, back, front, height] or round: [radius, height] })
  const more = {}; K.put = (n, x, z, yaw = 0, { y = 0, box: b, round: r, over, k = 1 } = {}) => { const id = n + (over ? JSON.stringify(Object.keys(over)) + Object.values(over).map(m => m.uuid) : ''); (more[id] ||= { n, over, at: [] }).at.push(T(x, y, z, yaw, k)); if (r) { round(x, z, r[0], y + r[1]); shade({ x, z, r: r[0] * 1.25 }); } if (b) { const c = Math.cos(yaw), s = Math.sin(yaw), px = [[-b[0], -b[1]], [b[0], -b[1]], [b[0], b[2]], [-b[0], b[2]]].map(([a, f]) => [x + c * a + s * f, z - s * a + c * f]), xs = px.map(p => p[0]), zs = px.map(p => p[1]), q = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; solid(...q, y + b[3], y); shade({ x0: q[0], x1: q[1], z0: q[2], z1: q[3] }); W.map.push({ k: 'soft', x0: q[0], x1: q[1], z0: q[2], z1: q[3] }); } return T(x, y, z, yaw, k); };
  K.furnish = () => { for (const s of Object.values(soft)) if (s.at.length) { let over = {}; if (s.over) { const u = M.kit.uph.clone(); u.color.set(s.over); over = { uph: u }; } new Model(s.m, M, over).instance(scene, s.at, { cut: 7 }); } for (const [n, l] of [['coffee', tables], ['lamp', lamps], ['planter', palms], ['urn', urns]]) if (l.length) new Model(n, M).instance(scene, l, { cut: 7 }); for (const { n, over, at } of Object.values(more)) new Model(n, M, over).instance(scene, at, { cut: 7 }); };
  K.ropes = lists => { const posts = []; for (const pts of lists) pts.forEach(([x, z], i) => { posts.push(T(x, 0, z)); round(x, z, 0.12, 1); if (i) { const [px, pz] = pts[i - 1], c = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => { const t = k / 8; return new THREE.Vector3(px + (x - px) * t, 0.84 - 0.2 * Math.sin(t * Math.PI), pz + (z - pz) * t); })); B.add(M.velvet, new THREE.TubeGeometry(c, 20, 0.02, 10)); const n = Math.ceil(Math.hypot(x - px, z - pz) / 0.3); for (let k = 1; k < n; k++) round(px + (x - px) * k / n, pz + (z - pz) * k / n, 0.06, 0.8); } }); if (posts.length) new Model('stanchion', M).instance(scene, posts); };

  // ---------- a round bar with a tower of bottles ----------
  K.bar = (BX, BZ, name, colour) => {
    B.add(M.oxblood, cyl(3.72, 3.72, 0.94, 64, true), T(BX, 0.55, BZ)); B.add(M.walnut, cyl(3.74, 3.74, 0.1, 64, true), T(BX, 0.05, BZ));
    for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; B.add(M.gold, box(0.03, 0.9, 0.03), T(BX + Math.cos(a) * 3.735, 0.55, BZ + Math.sin(a) * 3.735, -a)); }
    B.add(M.noir, lathe([[3.0, 1.04], [3.98, 1.04], [4.01, 1.06], [4.01, 1.095], [3.98, 1.115], [3.0, 1.115], [2.98, 1.09], [2.98, 1.06], [3.0, 1.04]], 72), T(BX, 0, BZ)); const hoop = (mat, r, t, y) => B.add(mat, new THREE.TorusGeometry(r, t, 8, 90), T(BX, y, BZ, 0, 1, 1, 1, Math.PI / 2));
    hoop(M.strip, 3.8, 0.014, 1.025); hoop(M.gold, 4.02, 0.028, 0.22); B.add(M.dark, cyl(3.05, 3.05, 1.0, 48, true), T(BX, 0.5, BZ)); { const g = cyl(3.04, 3.04, 1, 48, true); g.scale(-1, 1, 1); B.add(M.dark, g, T(BX, 0.5, BZ)); }
    B.add(M.walnut, cyl(1.45, 1.45, 0.95, 32), T(BX, 0.475, BZ)); B.add(M.noir, cyl(1.52, 1.52, 0.05, 48), T(BX, 0.97, BZ)); B.add(M.gloss, cyl(0.62, 0.7, 3.2, 24), T(BX, 2.5, BZ));
    const bottle = lathe([[0, 0], [0.036, 0], [0.038, 0.01], [0.038, 0.17], [0.03, 0.2], [0.013, 0.235], [0.012, 0.3], [0.015, 0.302], [0.015, 0.325]], 9), bots = [], bc = [], cols = ['#7a3b0a', '#b56a12', '#143d1c', '#d8d2c0', '#5c0b18', '#0d2f52', '#c79a2e', '#20110a', '#8fb7c7'];
    [[1.32, 0.995], [1.2, 1.5], [1.08, 1.98], [0.96, 2.44], [0.86, 2.88]].forEach(([r, y], k) => { if (k) { B.add(M.glassFrost, cyl(r + 0.1, r + 0.1, 0.02, 40), T(BX, y - 0.012, BZ)); hoop(M.strip, r + 0.1, 0.009, y - 0.012); } for (const q of [0, 0.12]) { const n = Math.floor((r - q) * TAU / 0.105); for (let i = 0; i < n; i++) { const a = (i + q * 4) / n * TAU; bots.push(T(BX + Math.cos(a) * (r - q), y, BZ + Math.sin(a) * (r - q), a, 1 + R() * 0.2, 0.85 + R() * 0.35, 1 + R() * 0.2)); bc.push(new THREE.Color(cols[Math.floor(R() * cols.length)])); } } });
    { const im = new THREE.InstancedMesh(bottle, M.bottle, bots.length); bots.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, bc[i]); }); im.computeBoundingSphere(); scene.add(im); track(im, BX, BZ); const lite = lathe([[0.037, 0], [0.038, 0.18], [0.013, 0.235], [0.014, 0.325]], 5); W.update.push((t, dt, f, pos) => { im.geometry = Math.hypot(pos.x - BX, pos.z - BZ) < 7.5 ? bottle : lite; }); }
    B.add(M.gold, lathe([[0.6, 0], [1.0, 0.06], [1.1, 0.16], [0.9, 0.24], [0.5, 0.5], [0.2, 0.62], [0.06, 0.95], [0, 0.98]], 40), T(BX, 3.35, BZ)); B.add(M.walnut, lathe([[3.05, 0], [4.0, 0], [4.06, 0.05], [4.06, 0.42], [4.0, 0.48], [3.05, 0.48], [3.0, 0.42], [3.0, 0.05], [3.05, 0]], 72), T(BX, 3.0, BZ)); for (const y of [3.03, 3.45]) hoop(M.gold, 4.07, 0.02, y);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, c = new THREE.CircleGeometry(0.07, 14); c.rotateX(Math.PI / 2); B.add(M.lamp, c, T(BX + Math.cos(a) * 3.52, 2.99, BZ + Math.sin(a) * 3.52)); } for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; B.add(M.gold, cyl(0.018, 0.018, h - 3.45, 8), T(BX + Math.cos(a) * 3.5, (h + 3.45) / 2, BZ + Math.sin(a) * 3.5)); }
    const nm = signMat(X.neonSign(name, colour, { w: 1024, h: 160, size: 120 }), 2); for (let i = 0; i < 4; i++) { const me = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.1, 0.44, 24, 1, true, i * Math.PI / 2 - 0.36, 0.72), nm); me.position.set(BX, 3.24, BZ); scene.add(me); }
    const st = [], label = name.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, x = BX + Math.cos(a) * 4.42, z = BZ + Math.sin(a) * 4.42, yaw = Math.atan2(BX - x, BZ - z); st.push(T(x, 0, z, yaw)); round(x, z, 0.21, 0.95); W.seats.push({ kind: 'bar', label, n: i + 1, of: 18, x, y: 0, z, yaw, h: 0.76, top: 1.115, reach: 0.42, look: [BX, 1.35, BZ] }); }
    makeStool(M, true).instance(scene, st, { cut: 6 }); round(BX, BZ, 3.98, 1.12); solid(BX - 1.1, BX + 1.1, BZ - 1.1, BZ + 1.1, 4); pool(BX, BZ, 7.5, 0.6, '255,170,95'); shade({ x: BX, z: BZ, r: 4.05, a: 0.6 }); W.map.push({ k: 'bar', x: BX, z: BZ, r: 4 }); W.bar = { x: BX, z: BZ };
    for (const a of [0.9, 4.0]) W.lamps.push({ x: BX + Math.cos(a) * 3.4, y: 2.95, z: BZ + Math.sin(a) * 3.4 }); for (const a of [1.2, 3.9]) W.spots.staff.push({ role: 'bartender', x: BX + 2.2 * Math.cos(a), z: BZ + 2.2 * Math.sin(a), y: 0, yaw: Math.PI / 2 - a });
  };

  // Close the floor: merge what never moves, paint the light on the ground.
  const limits = () => {
    const L = K.limits, cols = 4, rows = Math.ceil(L.length / cols), P = [], U = [], I = [], v = new THREE.Vector3(); const paint = g => L.forEach(([s], i) => g.drawImage(s(), i % cols * 384, Math.floor(i / cols) * 288)), c = X.canvas(cols * 384, rows * 288, paint), tex = X.tex(c); W.reprice = key => { for (const t of W.tables) { t.tierKey = key; t.tier = TIERS[key]; } const bets = X.SLOT_BETS[key]; for (const s of W.seats) if (s.machine) Object.assign(s.machine, { tierKey: key, tier: { name: TIERS[key].name, min: bets[0], max: bets[3] }, bets }); paint(c.getContext('2d')); tex.needsUpdate = true; W.resign?.(); };
    L.forEach(([, ...sides], i) => { const x = i % cols, y = Math.floor(i / cols); for (const m of sides) { const b = P.length / 3; for (const [a, d] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { v.set((a - 0.5) * 0.236, (d - 0.5) * 0.177, 0).applyMatrix4(m); P.push(v.x, v.y, v.z); U.push((x + a) / cols, 1 - (y + 1 - d) / rows); } I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); scene.add(new THREE.Mesh(g, live(tex, 0.95)));
  };
  K.finish = () => { if (K.limits) limits(); if (K.rails?.length) new Model('rail', M).instance(scene, K.rails, { cut: 8 }); B.build(scene, W.roomOf); W.polish = X.tex(X.polish(w, d, polished), { srgb: false }); W.polish.minFilter = W.polish.magFilter = THREE.NearestFilter; W.polish.generateMipmaps = false; W.glow = X.tex(X.floorLight(w, d, W.pools, [], 6)); W.glow.wrapS = W.glow.wrapT = THREE.ClampToEdgeWrapping; const lm = X.tex(X.floorLight(w, d, W.pools, W.shades, w > 100 ? 15 : 20)); lm.channel = 1; lm.wrapS = lm.wrapT = THREE.ClampToEdgeWrapping; for (const { own } of floorMeshes) { own.lightMap = lm; own.lightMapIntensity = 3.4; own.needsUpdate = true; } return W; };
  return K;
}
export { Parts };
