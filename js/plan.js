// How a floor is divided: rooms on a 5 m grid, walls with a real thickness, archways, raised floors, lifts you walk into,
// what can be seen from where, and the routes guests take.
import * as THREE from 'three';
import { T, box, clamp } from './util.js';
import * as X from './textures.js';
import { Model } from './models.js';
import { toned, rugged } from './materials.js';

const G = 5, HALF = 0.2, PI = Math.PI;
export const TALL = 8.8, LOW = 4.6;
const wrap = a => { a %= PI * 2; return a > PI ? a - PI * 2 : a < -PI ? a + PI * 2 : a; };

// rooms: { name, x0, x1, z0, z1, tall, sky, floor, light, bright }
// doors, bare, windows: the middle of the 5 m wall pieces that are an archway, left open, or a great window; lifts: wall pieces with a lift behind them.
// pics: [x, z, side, canvas]: a framed picture on a wall piece; plain: wall pieces without a lamp.
export function layout(K, { rooms, doors = [], lifts = [], bare = [], windows = [], pics = [], plain = [], name = '' }) {
  const { W, M, B, group } = K, { w, d } = W.size, hw = w / 2, hd = d / 2, nx = Math.round(w / G), nz = Math.round(d / G), cell = new Uint8Array(nx * nz);
  rooms.forEach((r, n) => { for (let j = Math.round((r.z0 + hd) / G); j < Math.round((r.z1 + hd) / G); j++) for (let i = Math.round((r.x0 + hw) / G); i < Math.round((r.x1 + hw) / G); i++) cell[j * nx + i] = n + 1; });
  const at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? 0 : cell[j * nx + i]);
  W.roomOf = (x, z) => cell[clamp(Math.floor((z + hd) / G), 0, nz - 1) * nx + clamp(Math.floor((x + hw) / G), 0, nx - 1)];
  W.rooms = [null, ...rooms]; W.portals = []; W.lifts = [];
  const key = ([x, z]) => { const u = (x + hw) / G, v = (z + hd) / G; return Math.abs(u - Math.round(u)) < 0.01 ? `v${Math.round(u)},${Math.floor(v)}` : `h${Math.floor(u)},${Math.round(v)}`; };
  const kind = new Map(); for (const [k, l] of [['door', doors], ['bare', bare], ['window', windows], ['lift', lifts]]) for (const p of l) kind.set(key(p), k); const dull = new Set([...plain, ...pics].map(key));

  // ---------- floors and ceilings ----------
  const coffers = [], trays = [];
  for (const r of rooms) {
    const f = r.floor || 'carpet', mat = { carpet: M.carpet, cream: M.floorCream, black: M.floorBlack, wood: M.floorWood, vip: M.vipCarpet }[f] || rugged(M, f);
    K.patch(K.rect(r.x0, r.x1, r.z0, r.z1), mat, 0, f === 'carpet' ? 0 : f === 'vip' ? 0.25 : M.rugs?.[f] ? 0.4 : 0.5); W.map.push({ k: 'room', x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, f }); if (f === 'cream' || f === 'black' || f === 'wood') W.map.push({ k: 'hard', x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1 });
    for (let x = r.x0 + 2.5; x < r.x1; x += G) for (let z = r.z0 + 2.5; z < r.z1; z += G) { if (r.sky) continue; (r.tall ? coffers : trays).push(T(x, r.tall ? TALL : LOW, z)); if (!r.tall) { const q = r.bright ?? 0.42; K.pool(x, z, 3.4, q * 0.5, r.light); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.pool(x + a * 1.2, z + c * 1.2, 1.35, q * 1.25, r.light); } }
  }
  if (coffers.length) new Model('coffer', M).instance(group, coffers, { cast: false }); if (trays.length) new Model('tray', M).instance(group, trays, { cast: false });

  // ---------- walls, archways, windows ----------
  const put = { wall: [], bay: [], over: [], arch: [], lift2: [], car: [], sconce: [], pic: [] }, runs = new Map(), lamps = new Set();
  const run = (line, s, e) => { if (!runs.has(line)) runs.set(line, []); runs.get(line).push([s, e]); };
  const edge = (v, i, j) => {
    const a = v ? at(i - 1, j) : at(i, j - 1), b = at(i, j); if (a === b) return; const id = `${v ? 'v' : 'h'}${i},${j}`, k = kind.get(id) || 'wall', x = v ? i * G - hw : i * G - hw + 2.5, z = v ? j * G - hd + 2.5 : j * G - hd, s = v ? z : x, line = (v ? 'v' : 'h') + (v ? i : j);
    for (const [n, sign] of [[a, -1], [b, 1]]) {
      if (!n) continue; const r = W.rooms[n], ry = v ? sign * PI / 2 : sign > 0 ? 0 : PI, m = T(x + (v ? sign * HALF : 0), 0, z + (v ? 0 : sign * HALF), ry);
      if (k === 'wall') { { const o = (r.tall ? 'wall' : 'bay') + (r.tone ? ':' + r.tone : ''); (put[o] ||= []).push(m); } const near = `${v ? 'v' : 'h'}${v ? i : i + 1},${v ? j + 1 : j}`, same = (v ? at(sign < 0 ? i - 1 : i, j + 1) : at(i + 1, sign < 0 ? j - 1 : j)) === n && !kind.has(near) && (v ? at(i - 1, j + 1) !== at(i, j + 1) : at(i + 1, j - 1) !== at(i + 1, j));
        if (r.tall) { if (!dull.has(id) && (v ? j : i) % 2) put.sconce.push(m.clone().multiply(T(0, 2.95, 0.06))); } else if (same && (v ? j : i) % 2 === 0 && !/Boutique|Wardrobe/.test(r.name || '')) put.sconce.push(m.clone().multiply(T(2.5, 2.55, 0.085))); }
      if (r.tall && k !== 'wall' && k !== 'window') (put[r.tone ? 'over:' + r.tone : 'over'] ||= []).push(m);
      if (k === 'window') glass(K, m, r.tall ? TALL : LOW);
      if (k === 'lift') { put.lift2.push(m); put.car.push(m); lift(K, m, x + (v ? sign * HALF : 0), z + (v ? 0 : sign * HALF), ry, name); }
    }
    // the solid core of the wall, well behind the panelling on both sides
    { const hi = (a && W.rooms[a].tall) || (b && W.rooms[b].tall) ? TALL : LOW, lo = k === 'wall' ? 0 : LOW - 0.04, q = a && b ? 0.16 : 0.06, o = a && b ? 0 : a ? 0.06 : -0.06; if (k !== 'window' && hi > lo) B.add(M.kit.panel, box(v ? q : 5, hi - lo, v ? 5 : q, 0.5), T(x + (v ? o : 0), (hi + lo) / 2, z + (v ? 0 : o))); }
    if (k === 'door') {
      put.arch.push(T(x, 0, z, v ? PI / 2 : 0)); run(line, s - 2.5, s - 1.88); run(line, s + 1.88, s + 2.5); W.portals.push({ a, b, x, z, v, ax: v ? x : x - 1.9, az: v ? z - 1.9 : z, bx: v ? x : x + 1.9, bz: v ? z + 1.9 : z }); if (v) W.boxes.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 2.5, z1: z + 2.5, y0: 3.65, h: 9 }); else W.boxes.push({ x0: x - 2.5, x1: x + 2.5, z0: z - 0.3, z1: z + 0.3, y0: 3.65, h: 9 });
      B.add(M.noir, box(v ? 0.6 : 3.8, 0.012, v ? 3.8 : 0.6, 0.5), T(x, 0.008, z)); for (const e of [-0.3, 0.3]) B.add(M.trim, box(v ? 0.02 : 3.8, 0.016, v ? 3.8 : 0.02), T(x + (v ? e : 0), 0.008, z + (v ? 0 : e))); W.map.push({ k: 'door', x, z, v }); K.shade({ x0: x - (v ? 0.3 : 1.9), x1: x + (v ? 0.3 : 1.9), z0: z - (v ? 1.9 : 0.3), z1: z + (v ? 1.9 : 0.3), a: 0.35 });
    } else if (k === 'lift') { run(line, s - 2.5, s - 0.8); run(line, s + 0.8, s + 2.5); } else run(line, s - 2.5, s + 2.5);
  };
  for (let i = 0; i <= nx; i++) for (let j = 0; j < nz; j++) edge(true, i, j); for (let j = 0; j <= nz; j++) for (let i = 0; i < nx; i++) edge(false, i, j);
  for (const [line, list] of runs) { const v = line[0] === 'v', c = +line.slice(1) * G - (v ? hw : hd); list.sort((p, q) => p[0] - q[0]); const out = []; for (const [s, e] of list) { const o = out[out.length - 1]; if (o && s - o[1] < 0.02) o[1] = e; else out.push([s, e]); } for (const [s, e] of out) { if (v) K.solid(c - 0.3, c + 0.3, s, e, 9); else K.solid(s, e, c - 0.3, c + 0.3, 9); W.map.push({ k: 'wall', x0: v ? c : s, x1: v ? c : e, z0: v ? s : c, z1: v ? e : c }); } }
  for (const [x, z, sign, picture] of pics) { const v = key([x, z])[0] === 'v', ry = v ? sign * PI / 2 : sign > 0 ? 0 : PI, r = W.rooms[W.roomOf(x + (v ? sign : 0), z + (v ? 0 : sign))], m = T(x + (v ? sign * (HALF + 0.045) : 0), r.tall ? 3.4 : 2.72, z + (v ? 0 : sign * (HALF + 0.045)), ry); put.pic.push(m); K.plane(picture, 1.6, 1.15, m.clone().multiply(T(0, 0, 0.012))); }
  for (const [n, l] of Object.entries(put)) if (l.length) { const [q, tone] = n.split(':'); new Model(q, M, tone && toned(M, tone)).instance(group, l, { cut: n === 'car' ? 9 : 8, cast: q === 'arch' || q === 'wall' || q === 'bay' }); }
  W.sees = watcher(W, rooms.length); void lamps;
}

// Which rooms can be seen from a point: look through every archway, and from there through the next.
function watcher(W, n) {
  const vis = new Uint8Array(256), of = Array.from({ length: n + 1 }, () => []); for (const p of W.portals) { of[p.a].push([p, p.b]); of[p.b].push([p, p.a]); }
  const go = (room, x, z, a0, a1, depth, from) => {
    for (const [p, to] of of[room]) {
      if (p === from || !to) continue; let b0 = Math.atan2(p.ax - x, p.az - z), dw = wrap(Math.atan2(p.bx - x, p.bz - z) - b0); if (dw < 0) { b0 += dw; dw = -dw; }
      if (Math.hypot(p.x - x, p.z - z) < 2.6) { b0 = b0 + dw / 2 - PI; dw = PI * 2; }
      let lo = b0, hi = b0 + dw; if (from) { const mid = (a0 + a1) / 2, c = mid + wrap(b0 + dw / 2 - mid); lo = Math.max(a0, c - dw / 2); hi = Math.min(a1, c + dw / 2); if (hi - lo < 1e-4) continue; }
      vis[to] = 1; if (depth < 7) go(to, x, z, lo, hi, depth + 1, p);
    }
  };
  let px = 1e9, pz = 1e9; return pos => { if (Math.abs(pos.x - px) + Math.abs(pos.z - pz) < 0.04) return vis; px = pos.x; pz = pos.z; vis.fill(0); vis[0] = 1; const r = W.roomOf(pos.x, pos.z); vis[r] = 1; go(r, pos.x, pos.z, 0, 0, 0, null); return vis; };
}

// A great window: glass from floor to ceiling in a brass grid, with a low sill.
function glass(K, m, h) {
  const { B, M } = K, put = (mat, g, l) => B.add(mat, g, m.clone().multiply(l)); put(M.noir, box(5, 0.34, 0.42, 0.5), T(0, 0.17, -0.02)); put(M.gold, box(5, 0.03, 0.46), T(0, 0.355, -0.02)); put(M.walnut, box(5, 0.5, 0.3), T(0, h - 0.25, -0.05)); put(M.gold, box(5, 0.05, 0.36), T(0, h - 0.5, -0.05));
  for (const x of [-2.5, 2.5]) put(M.walnut, box(0.3, h, 0.3), T(x, h / 2, -0.05)); for (const x of [-1.25, 0, 1.25]) put(M.gold, box(0.045, h - 0.8, 0.09), T(x, h / 2, -0.08)); for (const y of h > 6 ? [2.9, 5.4] : [3.2]) put(M.gold, box(5, 0.045, 0.09), T(0, y, -0.08)); put(M.pane, new THREE.PlaneGeometry(5, h - 0.8), T(0, h / 2, -0.1));
}

// ---------- lifts ----------
// The car stands behind the wall, so walking in is really walking in. Its doors are solid while they are shut.
const dial = n => X.canvas(256, 88, (g, w, h) => { g.fillStyle = '#060403'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb84a'; g.font = `62px ${X.DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n === 6 ? 'P' : n, w * 0.42, h * 0.54); g.beginPath(); g.moveTo(w * 0.72, h * 0.3); g.lineTo(w * 0.79, h * 0.7); g.lineTo(w * 0.65, h * 0.7); g.fill(); });
function lift(K, m, x, z, ry) {
  const { W, M, group } = K, fx = Math.sin(ry), fz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry), n = W.floor || 1, L = { x, z, yaw: ry, at: 0, want: 0, i: W.lifts.length, fx, fz, rx, rz };
  const pos = (a, b) => [x + rx * a + fx * b, z + rz * a + fz * b], rect = (a0, a1, b0, b1, y1, y0 = 0) => { const p = pos(a0, b0), q = pos(a1, b1), o = { x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), z0: Math.min(p[1], q[1]), z1: Math.max(p[1], q[1]), h: y1, y0 }; W.boxes.push(o); return o; };
  rect(-1.5, -1.12, -2.6, -0.2, 3); rect(1.12, 1.5, -2.6, -0.2, 3); rect(-1.5, 1.5, -2.8, -2.4, 3); rect(-0.85, 0.85, -0.45, 0.1, 9, 2.4); L.door = rect(-0.85, 0.85, -0.2, 0, 2.4);
  const leaf = new Model('leaf', M); L.doors = [1, -1].map(k => { const g = leaf.mesh(false); const p = pos(0, -0.1); g.position.set(p[0], 0, p[1]); g.rotation.y = ry + (k < 0 ? PI : 0); group.add(g); return { g, x: p[0], z: p[1], dx: rx * k, dz: rz * k }; });
  const dm = K.live(X.tex(dial(n)), 1.3); K.plane(dm, 0.98, 0.33, m.clone().multiply(T(0, 2.86, 0.101))); K.plane(dm, 0.165, 0.085, m.clone().multiply(T(1.112, 1.67, -0.5, -PI / 2)));
  const nums = X.canvas(96, 320, (g, w, h) => { g.fillStyle = '#ffe2a8'; g.font = `600 34px ${X.SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 6; i++) g.fillText(i === 5 ? 'P' : i + 1, w * 0.17, h - h * (0.225 + i * 0.14375)); }); K.plane(K.signMat(nums, 1.1), 0.24, 0.8, m.clone().multiply(T(1.118, 1.32, -0.5, -PI / 2)));
  // the button of the floor you chose lights up
  L.lit = K.plane(K.live(null, 1), 0.05, 0.05, m.clone().multiply(T(1.1, 1.1, -0.5, -PI / 2))); L.lit.geometry = new THREE.RingGeometry(0.024, 0.036, 24); L.lit.material.color.setRGB(4, 1.8, 0.4); L.lit.visible = false; L.lit.userData.own = true; const y0 = L.lit.position.y; L.press = k => { L.lit.position.y = y0 + (k - 1) * 0.115; L.lit.userData.on = !!k; };
  // are you inside? where are you, seen from the car?
  L.inside = p => { const dx = p.x - x, dz = p.z - z, a = dx * rx + dz * rz, b = dx * fx + dz * fz; return Math.abs(a) < 1.2 && b < -0.28 && b > -2.5; }; L.local = p => { const dx = p.x - x, dz = p.z - z; return [dx * rx + dz * rz, dx * fx + dz * fz]; }; L.world = pos;
  L.near = p => { const [a, b] = L.local(p); return Math.abs(a) < 1.7 && b > -2.5 && b < 2.3; };
  W.update.push((t, dt) => { L.lit.visible = !!L.lit.userData.on; if (Math.abs(L.at - L.want) > 0.001) { L.at += Math.sign(L.want - L.at) * Math.min(Math.abs(L.want - L.at), dt * 0.95); const k = L.at * L.at * (3 - 2 * L.at) * 0.79; for (const o of L.doors) { o.g.position.x = o.x + o.dx * k; o.g.position.z = o.z + o.dz * k; } } L.door.h = L.at > 0.75 ? -5 : 2.4; });
  K.pool(...pos(0, 1.4), 3.4, 0.6); K.pool(...pos(0, -1.2), 2.4, 0.9); W.lamps.push({ x: pos(0, 1.8)[0], y: 4.3, z: pos(0, 1.8)[1] }); W.lifts.push(L); W.lift ??= { x: pos(0, 1.5)[0], z: pos(0, 1.5)[1], yaw: ry };
}

// ---------- raised floors ----------
// steps: [side, from, to] with side n, s, e or w. Everything else gets a railing.
export function dais(K, { x0, x1, z0, z1, y = 0.45, mat, uv = 0, steps = [], rail = true, tread = 0.34 }) {
  const { W, B, M } = K, n = Math.round(y / 0.15), rails = K.rails ||= [], L = { x0, x1, z0, z1, y, steps: [] }; (W.levels ||= []).push(L); W.groundY ||= (x, z) => ground(W.levels, x, z);
  B.add(M.noir, box(x1 - x0, y - 0.02, z1 - z0, 0.5), T((x0 + x1) / 2, (y - 0.02) / 2, (z0 + z1) / 2)); K.patch(K.rect(x0, x1, z0, z1), mat || M.carpet, y, uv); W.map.push({ k: 'dais', x0, x1, z0, z1 });
  for (const [side, len, cx, cz, ry] of [['n', x1 - x0, (x0 + x1) / 2, z0, PI], ['s', x1 - x0, (x0 + x1) / 2, z1, 0], ['w', z1 - z0, x0, (z0 + z1) / 2, -PI / 2], ['e', z1 - z0, x1, (z0 + z1) / 2, PI / 2]]) {
    const along = side === 'n' || side === 's', a0 = along ? x0 : z0, a1 = along ? x1 : z1, base = T(cx, 0, cz, ry), c = (a0 + a1) / 2, flip = side === 'n' || side === 'e' ? -1 : 1; if (rail === false && !steps.some(s => s[0] === side)) continue;
    B.add(M.gold, box(len, 0.05, 0.05), base.clone().multiply(T(0, y - 0.035, 0.012))); B.add(M.strip, box(len, 0.014, 0.014), base.clone().multiply(T(0, y - 0.085, 0.012)));
    const gaps = steps.filter(s => s[0] === side).map(s => [s[1], s[2]]).sort((p, q) => p[0] - q[0]); let s = a0; const free = []; for (const [g0, g1] of gaps) { free.push([s, g0]); s = g1; } free.push([s, a1]);
    if (rail) for (const [f0, f1] of free) { const q = f1 - f0; if (q < 0.2) continue; const k = Math.max(1, Math.round(q / 2.5)), sx = q / k / 2.5, inset = 0.06; for (let i = 0; i < k; i++) { const o = f0 + (i + 0.5) * q / k; rails.push(T(along ? o : cx - Math.sin(ry) * inset, y, along ? cz - Math.cos(ry) * inset : o, ry, sx, 1, 1)); } if (along) K.fence(f0, f1, cz - 0.1, cz + 0.1, y + 1, 0); else K.fence(cx - 0.1, cx + 0.1, f0, f1, y + 1, 0); }
    for (const [g0, g1] of gaps) { const mid = (g0 + g1) / 2, gw = g1 - g0, off = (mid - c) * flip; L.steps.push({ side, g0, g1, run: (n - 1) * tread + 0.02 });
      for (let i = 1; i < n; i++) { const h = y * (n - i) / n; B.add(M.noir, box(gw, h, tread, 0.5), base.clone().multiply(T(off, h / 2, (i - 0.5) * tread + 0.005))); B.add(M.strip, box(gw - 0.1, 0.012, 0.012), base.clone().multiply(T(off, h - 0.03, i * tread + 0.008))); B.add(M.gold, box(gw, 0.012, 0.04), base.clone().multiply(T(off, h + 0.002, i * tread - 0.02))); }
      for (const e of [g0, g1]) if (along) K.solid(e - 0.05, e + 0.05, side === 's' ? cz : cz - (n - 1) * tread, side === 's' ? cz + (n - 1) * tread : cz, 0.5, 0); else K.solid(side === 'e' ? cx : cx - (n - 1) * tread, side === 'e' ? cx + (n - 1) * tread : cx, e - 0.05, e + 0.05, 0.5, 0); }
  }
}
function ground(levels, x, z) {
  for (const L of levels) { if (x >= L.x0 && x <= L.x1 && z >= L.z0 && z <= L.z1) return L.y;
    for (const s of L.steps) { const out = s.side === 'n' ? L.z0 - z : s.side === 's' ? z - L.z1 : s.side === 'w' ? L.x0 - x : x - L.x1, a = s.side === 'n' || s.side === 's' ? x : z; if (out > 0 && out < s.run + 0.15 && a > s.g0 && a < s.g1) return L.y * clamp(1 - out / (s.run + 0.15), 0, 1); } }
  return 0;
}

// ---------- routes ----------
// Join the archways and the given open spots wherever a straight walk is free of furniture.
export function routes(K, points, { rooms = null, skip = [] } = {}) {
  const { W } = K, inn = r => (rooms ? rooms.includes(r) : !skip.includes(r)), p = [], room = []; const add = (x, z, r) => { p.push([x, z]); room.push(r); };
  const free = (a, b, pad = 0.5) => { const y = W.groundY ? Math.max(W.groundY(...a), W.groundY(...b)) : 0, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25); for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; for (const o of W.boxes) if (o.h > y + 0.25 && o.y0 < y + 1.7 && x > o.x0 - pad && x < o.x1 + pad && z > o.z0 - pad && z < o.z1 + pad) return false; for (const o of W.circles) if (o.h > y + 0.2 && Math.hypot(x - o.x, z - o.z) < o.r + pad) return false; } return true; };
  const e = [], link = new Set(), join = (a, b) => { const k = a < b ? a * 1000 + b : b * 1000 + a; if (a !== b && !link.has(k)) { link.add(k); e.push([a, b]); } };
  if (!rooms || rooms.length > 1) for (const q of W.portals) if (inn(q.a) && inn(q.b)) { const s = q.v ? [1.6, 0] : [0, 1.6]; add(q.x - s[0], q.z - s[1], q.a); add(q.x + s[0], q.z + s[1], q.b); join(p.length - 2, p.length - 1); }
  for (const [x, z] of points) { const r = W.roomOf(x, z); if (inn(r) && free([x, z], [x, z])) add(x, z, r); }
  for (let i = 0; i < p.length; i++) { const l = []; for (let j = 0; j < p.length; j++) if (j !== i && room[j] === room[i]) l.push([Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]), j]); l.sort((a, b) => a[0] - b[0]); let n = 0; for (const [q, j] of l) { if (n >= 3 || q > 30) break; if (free(p[i], p[j])) { join(i, j); n++; } } }
  // keep only the largest connected part
  const seen = new Int32Array(p.length).fill(-1); let best = -1, size = 0; for (let i = 0; i < p.length; i++) if (seen[i] < 0) { const st = [i]; let n = 0; seen[i] = i; while (st.length) { const q = st.pop(); n++; for (const [a, b] of e) { const o = a === q ? b : b === q ? a : -1; if (o >= 0 && seen[o] < 0) { seen[o] = i; st.push(o); } } } if (n > size) { size = n; best = i; } }
  const map = new Map(); p.forEach((_, i) => { if (seen[i] === best) map.set(i, map.size); }); return { p: p.filter((_, i) => map.has(i)), e: e.filter(([a]) => map.has(a)).map(([a, b]) => [map.get(a), map.get(b)]), lost: p.filter((_, i) => !map.has(i)) };
}
