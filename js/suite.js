// The private suite: one floor for you alone, with your own tables at any stakes you like. Guests only come when you ask them to.
import { T, box, cyl, lathe, rng } from './util.js';
import * as X from './textures.js';
import { dressRoom } from './materials.js';
import { floorKit } from './build.js';
import { layout, dais, routes } from './plan.js';
import { fire, skyline } from './scenery.js';
import { fittings } from './art.js';

const PI = Math.PI;
export function buildSuite(F, base) {
  const M = dressRoom(base, F.theme), K = floorKit(M, { w: 40, d: 35, seed: F.seed, glow: F.light, floor: F.n }), { W, B, pool, place, coffee, walk, chandelier, plane, signMat, solid, put } = K, L = F.light, { art, runner } = fittings(K);
  const R = (name, x0, x1, z0, z1, o) => ({ name, x0, x1, z0, z1, light: L, ...o }), rooms = [R('Private Salon', -20, 20, -17.5, 7.5, { tall: 1 }), R('Private Lobby', -5, 5, 7.5, 17.5, { floor: 'cream', bright: 0.5 }), R('Fireside Room', -20, -5, 7.5, 17.5, { floor: 'wood', bright: 0.34 }), R('Slot Corner', 5, 20, 7.5, 17.5, { tone: 'black', bright: 0.3 })];
  W.at = { spawn: [0, 13.2, PI], bar: [-17.2, 12.5], host: [3.5, 13.4] };
  layout(K, { rooms, name: F.name, lifts: [[-2.5, 17.5], [2.5, 17.5]], doors: [[-2.5, 7.5], [2.5, 7.5], [-5, 10], [5, 10], [-12.5, 7.5], [12.5, 7.5]], windows: [-17.5, -12.5, -7.5, -2.5, 2.5, 7.5, 12.5, 17.5].map(x => [x, -17.5]), plain: [[-12.5, 17.5], [-20, 10], [-20, 15]],
    pics: [[-17.5, 7.5, -1], [17.5, 7.5, -1], [-7.5, 7.5, -1], [7.5, 7.5, -1], [-20, -5, 1], [20, -5, -1], [-20, 5, 1], [20, 5, -1], [-7.5, 17.5, -1], [-17.5, 17.5, -1], [20, 12.5, -1]].map(([x, z, s], i) => [x, z, s, art(i * 2 + 5)]) });
  W.areas = [...rooms, { name: F.name, x0: -20, x1: 20, z0: -17.5, z1: 17.5 }];
  walk(-2.4, 2.4, -5.6, 6.9); runner(-17.6, -7.4, 8.9, 11.1);
  dais(K, { x0: -17.2, x1: 17.2, z0: -15.4, z1: -6.4, mat: M.vipCarpet, uv: 0.25, steps: [['s', -3, 3]] });
  // eight tables; the stakes are set by you
  const P = 0.45; for (const a of [['roulette', -13.7, -11.2, P], ['blackjack', -6.9, -11.4, P], ['baccarat', 6.9, -11.4, P], ['craps', 13.6, -11.2, P], ['threecard', -13.4, -0.8, 0], ['blackjack:madness', -6.8, -0.8, 0], ['sicbo', 6.9, -0.6, 0], ['poker', 13.6, -0.6, 0]]) K.table(a[0], a[1], a[2], 'low', a[3]); K.seatChairs();
  K.slotRow(8.9, 12.7, 8, 'low', 'PRIVATE REELS', F.glow); K.seatSlots();
  chandelier(0, 6.8, -11, 2); for (const s of [-1, 1]) { chandelier(s * 10.2, 6.7, -1, 1.7, true); chandelier(s * 10.2, 6.7, -11.2, 1.7, true); pool(s * 10.2, -1, 8, 0.32, L); pool(s * 10.2, -11, 8, 0.32, L); K.palm(s * 18.6, 6.2); K.palm(s * 18.4, -4.6); K.urn(s * 4.1, 6.4); K.palm(s * 4.1, 16.6); K.palm(s * 3.6, -14.4, P); } chandelier(0, 6.8, 2, 1.3); pool(0, -11, 7, 0.5, L); pool(0, 1.4, 6, 0.5, L);
  put('bed', 0, -11.6, 0, { y: P, round: [1.25, 0.9] }); K.palm(0, -11.6, P + 0.32, 1.35); K.columns([[-18.2, -6.0, 0.72], [18.2, -6.0, 0.72], [-3.6, -6.9, 0.6], [3.6, -6.9, 0.6]].slice(0, 2));
  plane(signMat(X.neonSign('PRIVATE SUITE', F.glow, { w: 2048, h: 320, size: 230, font: X.DISPLAY }), 1.8), 8.4, 1.31, T(0, 6.2, 7.1, PI)); skyline(K, 0, -17.5, PI, 40, [0, 0, 0]);
  // the lobby
  for (const s of [-1, 1]) place('tub-cream', s * 4.2, 14.8, -s * PI / 2, 'Private Lobby'); pool(0, 12.5, 5, 0.5, L); W.spots.staff.push({ role: 'host', x: 3.5, y: 0, z: 13.4, yaw: -2.2 });
  // the fireside room, with a bar of its own along the wall
  { const l = 'Fireside Room', f = put('fireplace', -12.5, 17.22, PI, { box: [1.55, 0.02, 0.62, 2.2] }); fire(K, f.clone().multiply(T(0, 0.16, 0.22)), 1.35, 0.95); (W.fires ||= []).push([-12.5, 17.22]); pool(-12.5, 14.8, 4.6, 0.95, '255,115,55'); W.lamps.push({ x: -12.5, y: 2.2, z: 14.8 }, { x: -12.5, y: 4.2, z: 10.5 });
    place('sofa-black', -14.9, 14.2, PI / 2, l); place('sofa-black', -10.1, 14.2, -PI / 2, l); coffee(-12.5, 14, 0, true); place('chaise-black', -12.5, 11.9, 0, l); K.palm(-6, 16.6); K.palm(-19, 16.4);
    B.add(M.oxblood, box(0.62, 0.98, 3.6, 0.5), T(-18, 0.55, 12.5)); B.add(M.walnut, box(0.66, 0.1, 3.64, 0.5), T(-18, 0.05, 12.5)); B.add(M.noir, box(0.86, 0.06, 3.84, 0.5), T(-18, 1.07, 12.5)); for (let i = 0; i < 9; i++) B.add(M.gold, box(0.02, 0.9, 0.03), T(-17.685, 0.55, 10.85 + i * 0.412)); B.add(M.strip, box(0.014, 0.014, 3.6), T(-17.62, 1.02, 12.5)); solid(-18.45, -17.55, 10.55, 14.45, 1.1); K.shade({ x0: -18.5, x1: -17.5, z0: 10.5, z1: 14.5 });
    const bottle = lathe([[0, 0], [0.036, 0], [0.038, 0.01], [0.038, 0.17], [0.03, 0.2], [0.013, 0.235], [0.012, 0.3], [0.015, 0.325], [0, 0.325]], 12), r = rng(12); for (const y of [1.25, 1.7, 2.15]) { B.add(M.walnut, box(0.3, 0.035, 3.5, 0.5), T(-19.62, y, 12.5)); B.add(M.strip, box(0.012, 0.012, 3.4), T(-19.47, y - 0.02, 12.5)); for (let i = 0; i < 22; i++) B.add([M.whiskey, M.glass, M.oxblood, M.gloss][Math.floor(r() * 4)], bottle, T(-19.62 + (r() - 0.5) * 0.08, y + 0.018, 10.95 + i * 0.147, r() * 6, 1, 0.85 + r() * 0.3, 1)); }
    W.bar = { x: -17.2, z: 12.5 }; W.spots.staff.push({ role: 'sommelier', x: -18.85, y: 0, z: 12.5, yaw: PI / 2 }); pool(-17, 12.5, 2.8, 0.7, '255,190,120'); W.map.push({ k: 'bar', x0: -18.5, x1: -17.5, z0: 10.5, z1: 14.5 }); }
  for (const [x, z] of [[19, 8.6], [19, 16.6], [6, 16.6]]) K.palm(x, z);
  K.furnish(); K.finish(); W.nav = routes(K, [[0, 5], [0, 0], [0, -4], [0, 11], [-10, 4], [10, 4]]); void cyl; return W;
}
