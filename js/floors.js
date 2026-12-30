// The five floors, the private suite, and the lift that swaps them. Everything but the first floor is built the first time you go there.
import * as THREE from 'three';
import { T, box, lathe, TAU } from './util.js';
import * as X from './textures.js';
const { SLOT_BETS } = X, PI = Math.PI;
import { dressRoom } from './materials.js';
import { floorKit, LIVE } from './build.js';
import { jackScale } from './games.js';
import { buildWorld } from './world.js';
import { hangSigns } from './signs.js';
import { layout, dais, routes } from './plan.js';
import { waterMaterial, jets, fire, fallMaterial, aquarium, skyline, flow } from './scenery.js';
import { fittings, drape, sky } from './art.js';
import { buildSuite } from './suite.js';

export const FLOORS = [
  { n: 1, name: 'Grand Hall', tiers: ['low', 'medium'], note: 'Bar, Boutique, prize wheel, Winter Garden and the VIP room', glow: '#e8b45c' },
  { n: 2, name: 'Platinum Floor', tiers: ['high', 'platinum'], bar: 'PLATINUM BAR', lounge: 'Cascade Lounge', note: 'A wall of falling water', glow: '#cfd9e6', light: '232,226,255', seed: 71, theme: { uph: '#2c3648', lift: 3.2, wall: '#2a3344', ceil: '#141922', metal: '#d6dce4', wood: '#6b5a52', stone: ['#c9ccd2', '#7f8794'], carpet: { ground: '#151b28', deep: '#0b0f17', mid: '#222e44', petal: '#2e3f5e', line: '#aeb8c8', pale: '#e2e8f0', cool: '#3a4a68' } },
    tables: 'bsrbcfbtxpbkbdbrabctsbbcrbmbtibcw' },
  { n: 3, name: 'Sapphire Floor', tiers: ['sapphire', 'emerald'], bar: 'SAPPHIRE BAR', lounge: 'Reef Lounge', note: 'An aquarium ten metres long', glow: '#6fa8ff', light: '196,214,255', seed: 113, theme: { uph: '#12347a', lift: 2.6, wall: '#1b3160', ceil: '#0a1530', carpet: { ground: '#0d2350', deep: '#07142f', mid: '#143a7c', petal: '#1c4c9e', line: '#c9a24a', pale: '#ecca7c', cool: '#0f5a5c' } },
    tables: 'bfrxcbtbpxbkbwbrcbabdfcbrbsgbtbcd' },
  { n: 4, name: 'Ruby Floor', tiers: ['ruby', 'onyx'], bar: 'RUBY BAR', lounge: 'Ember Lounge', note: 'Two open fires', glow: '#ff6f86', light: '255,196,170', seed: 157, theme: { uph: '#7a0c22', lift: 2, wall: '#521522', ceil: '#240c12', wood: 'rosewood', carpet: { ground: '#1a0a0e', deep: '#520a1a', mid: '#7a0f26', petal: '#a01632', line: '#d0a04c', pale: '#f0cd84', cool: '#38101a' } },
    tables: 'bmrbtbcspfbkbtbcrbabxdrbcbmbtibcw' },
  { n: 5, name: 'Crown Penthouse', tiers: ['diamond', 'crown'], bar: 'CROWN BAR', lounge: 'Golden Garden', note: 'Palms, gold and a quiet pool', glow: '#ffdf8a', light: '255,218,150', seed: 199, theme: { uph: '#1d1712', lift: 3.4, wall: '#3a2a12', ceil: '#17110a', wood: '#4e3a30', stone: ['#cdb489', '#a98a4e'], carpet: { ground: '#0f0c0a', deep: '#1d1610', mid: '#2c2115', petal: '#3d2d18', line: '#d9b054', pale: '#ffe09a', cool: '#4a3617' } },
    tables: 'bsrbcmbfxpbkbdbcrbabtmcbrbxbtgbcs' },
  { n: 6, name: 'Private Suite', tiers: ['low', 'crown'], own: true, note: 'Your own tables, at the stakes you choose', glow: '#c9a0ff', light: '255,206,150', seed: 233, theme: { uph: '#34104a', lift: 2.6, wall: '#2c1a3c', ceil: '#140c1c', wood: '#5a3a34', carpet: { ground: '#170d22', deep: '#0f0817', mid: '#2a1640', petal: '#43235f', line: '#d2a652', pale: '#f3d592', cool: '#3b1d55' } } },
];
// one letter per kind of table in the lists above
export const GAME = { b: 'blackjack', s: 'blackjack:switch', f: 'blackjack:free', p: 'blackjack:spanish', x: 'blackjack:exposure', m: 'blackjack:madness', r: 'roulette', k: 'poker', c: 'baccarat', a: 'craps', i: 'sicbo', g: 'bigsix', t: 'threecard', w: 'war', d: 'dragon' };

// An upper floor: 90 x 70 m in thirteen rooms. A tall hall with the bar, two raised gaming decks, a private salon,
// card rooms, a slot room, a lounge of its own kind, and two rooms with the city outside the windows.
const deck = (x, z) => [x, z, 0.45], CARDS = [[-40.9, -30.9], [-35.4, -30.9], [-24.6, -30.9], [-19.1, -30.9], [-38.1, -25.3], [-21.9, -25.3]], SPOT = [[-19.2, 5], [-11.8, 5], [11.8, 5], [18.8, 5], [-19.2, 10.9], [-11.8, 10.9], [11.8, 10.9], [18.8, 10.9], ...CARDS, deck(-20.4, -11.9), deck(-12.1, -11.9), deck(12.1, -11.9), deck(20.1, -11.9), deck(-20.4, -7.4), deck(-12.1, -7.4), deck(12.1, -7.4), deck(20.1, -7.4), deck(-8.3, -31.6), deck(0, -31), deck(8.3, -31.6), deck(-8.3, -26.8), deck(8.3, -26.8), ...CARDS.map(([x, z]) => [-x, z])], LOWER = 14;
function buildUpper(F, base) {
  const M = dressRoom(base, F.theme), K = floorKit(M, { w: 90, d: 70, seed: F.seed, glow: F.light, floor: F.n }), { W, B, pool, place, coffee, patch, rect, ringGeo, ringTrim, walk, chandelier, plane, signMat, live, put } = K, [low, top] = F.tiers, L = F.light, { art, hang, runner, screen, poster } = fittings(K);
  const R = (name, x0, x1, z0, z1, o) => ({ name, x0, x1, z0, z1, light: L, ...o }), rooms = [R('Lift Lobby', -10, 10, 20, 35, { floor: 'cream', bright: 0.5 }), R('South Gallery', -45, 45, 15, 20, { floor: 'black', bright: 0.4 }), R(F.name, -25, 25, -15, 15, { tall: 1 }), R('West Walk', -30, -25, -15, 15, { floor: 'black', bright: 0.4 }), R('East Walk', 25, 30, -15, 15, { floor: 'black', bright: 0.4 }), R('Slot Room', -45, -30, -15, 15, { bright: 0.28, tone: 'black' }), R('Sky Lounge', 30, 45, -15, 15, { tall: 1, floor: 'wood' }), R('North Gallery', -45, 45, -20, -15, { floor: 'black', bright: 0.4 }), R('Card Room', -45, -15, -35, -20, { bright: 0.34 }), R('Salon Privé', -15, 15, -35, -20, { tall: 1, floor: 'black' }), R('Fortune Room', 15, 45, -35, -20, { bright: 0.34 }), R(F.lounge, -45, -10, 20, 35, { bright: 0.28 }), R('Sky Terrace', 10, 45, 20, 35, { tall: 1, floor: 'cream' })];
  const both = l => l.flatMap(([x, z]) => [[x, z], [-x, z]]), lr = l => l.flatMap(([x, z]) => [[x, z], [-x, z], [x, -z], [-x, -z]]);
  W.at = { spawn: [0, 31, PI], bar: [0, 5.9] };
  layout(K, { rooms, name: F.name, lifts: [[-2.5, 35], [2.5, 35]],
    doors: [...both([[2.5, 20], [2.5, 15], [17.5, 15], [2.5, -15], [27.5, 15], [27.5, -15], [37.5, 15], [37.5, -15], [2.5, -20], [22.5, -20], [37.5, -20], [27.5, 20], [37.5, 20]]), ...lr([[25, 2.5], [30, 2.5]]), [-10, 27.5], [10, 27.5]],
    windows: [...[-12.5, -7.5, -2.5, 2.5, 7.5, 12.5, 22.5, 27.5, 32.5].map(z => [45, z]), ...[12.5, 17.5, 22.5, 27.5, 32.5, 37.5, 42.5].map(x => [x, 35])],
    plain: [[-45, 27.5], [-45, 22.5], [-45, 32.5], [-27.5, 35], [-22.5, 35], [-32.5, 35], [-12.5, -35], [-7.5, -35], [-2.5, -35], [2.5, -35], [7.5, -35], [12.5, -35], [-25, -7.5], [25, -7.5]],
    pics: [[-7.5, 20, -1], [7.5, 20, -1], [-17.5, 20, -1], [17.5, 20, -1], [-7.5, -20, 1], [7.5, -20, 1], [-12.5, 15, 1], [12.5, 15, 1], [-22.5, -35, 1], [-37.5, -35, 1], [22.5, -35, 1], [37.5, -35, 1], [-15, -27.5, -1], [15, -27.5, 1], [-10, 32.5, 1]].map(([x, z, s], i) => [x, z, s, art(i * 3 + F.n * 7)]) });
  W.areas = [{ name: W.bar?.name || F.bar.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()), x0: -7, x1: 7, z0: -7, z1: 7 }, ...rooms, { name: F.name, x0: -45, x1: 45, z0: -35, z1: 35 }];
  // floors
  runner(-43.8, 43.8, 16.2, 18.8); runner(-43.8, 43.8, -18.8, -16.2); for (const s of [-27.5, 27.5]) runner(s - 1.3, s + 1.3, -13.8, 13.8);
  for (const a of [[-2.4, 2.4, 7.3, 14.6], [-2.4, 2.4, -14.6, -7.3], [-24.6, -7.3, -2.2, 2.2], [7.3, 24.6, -2.2, 2.2]]) walk(...a); patch(ringGeo(3.8, 7.4, 0, 0), M.floorCream, 0.03, 0.5); patch(ringGeo(5.3, 6.5, 0, 0), M.floorBlack, 0.045, 0.5); W.map.push({ k: 'ring', x: 0, z: 0, r: 7.4 }); for (const r of [7.4, 6.5, 5.3]) ringTrim(r, 0, 0);
  patch(ringGeo(2.2, 3.6, 0, 27.4), M.floorBlack, 0.015, 0.5); for (const r of [3.6, 2.2]) ringTrim(r, 0, 27.4, 0.035);
  K.columns([...both([[7.8, 12.8], [7.8, -12.9], [23.4, 13.4]]), ...both([[13.6, -22]])].map(([x, z]) => [x, z, 0.72]));
  chandelier(0, 7.0, -12.4, 1.2); chandelier(0, 7.0, 12, 1.4); for (const s of [-1, 1]) for (const z of [8.6, -9.4]) chandelier(s * 15.6, 6.7, z, 1.7, true); chandelier(0, 6.8, -28.6, 2);
  for (const s of [-1, 1]) for (const z of [8.6, -9.4]) pool(s * 15.6, z, 8, 0.3, L); pool(0, 12, 6, 0.5, L); pool(0, -12, 6, 0.5, L); pool(0, -28.6, 9, 0.4, L); pool(0, 27.4, 6, 0.4, L);
  // raised decks, the salon, and the tables
  for (const s of [-1, 1]) dais(K, { x0: s < 0 ? -23.6 : 8.8, x1: s < 0 ? -8.8 : 23.6, z0: -13.9, z1: -4.6, steps: [['s', s < 0 ? -18.4 : 14, s < 0 ? -14 : 18.4], [s < 0 ? 'e' : 'w', -11.4, -8]] });
  dais(K, { x0: -12.4, x1: 12.4, z0: -34.2, z1: -24.2, mat: M.vipCarpet, uv: 0.25, steps: [['s', -3, 3]] });
  [...F.tables].forEach((c, i) => { const [x, z, y] = SPOT[i]; K.table(GAME[c], x, z, i < LOWER ? low : top, y || 0); }); K.seatChairs();
  [[['PLATINUM REELS', 'BLUE DIAMOND', 'RED DRAGON', 'GOLDEN CROWN'], low], [['HIGH ROLLER REELS', 'EMERALD CITY', 'BLACK ONYX', 'TRILLION ROW'], top], [['SILVER BELLS', 'OCEAN SPINS', 'FIRE REELS', 'ROYAL SPINS'], low]].forEach(([n, tier], i) => K.slotRow(-42, [-9.8, 0, 9.8][i], 9, tier, n[F.n - 2], F.glow)); K.seatSlots();
  K.bar(0, 0, F.bar, F.glow); plane(signMat(X.neonSign(F.name, F.glow, { w: 2048, h: 320, size: 230, font: X.DISPLAY }), 1.8), 9.4, 1.47, T(0, 6.4, -14.6)); B.add(M.kit.uph, drape(20, 6.4, 320, 0.1), T(0, 3.65, -34.55)); B.add(M.gold, box(20.4, 0.18, 0.26), T(0, 6.85, -34.55)); plane(signMat(X.neonSign('SALON PRIVÉ', F.glow, { w: 1024, h: 224, size: 150 }), 1.8), 4.6, 1.0, T(0, 5.3, -20.6, PI));
  // lift lobby
  for (const s of [-1, 1]) { place('sofa', s * 8.9, 22.6, -s * PI / 2, 'Lift Lobby'); K.palm(s * 8.9, 24.6); K.palm(s * 6.4, 34); K.palm(s * 9, 34); K.urn(s * 5, 34.2); place('tub', s * 8.9, 31.8, -s * PI / 2, 'Lift Lobby'); } put('bed', 0, 27.4, 0, { round: [1.25, 0.9] }); K.palm(0, 27.4, 0.32, 1.2);
  lounge(K, F); skyRooms(K, F);
  // card rooms: somewhere to wait for a seat
  for (const s of [-1, 1]) { const l = s < 0 ? 'Card Room' : 'Fortune Room'; place('sofa', s * 30, -34, 0, l); place('tub', s * 27.4, -32.8, s < 0 ? PI / 2 : PI / 2, l); place('tub', s * 32.6, -32.8, -PI / 2, l); coffee(s * 30, -32.4, 0, true); pool(s * 22, -28.4, 6, 0.3, L); pool(s * 38, -28.4, 6, 0.3, L); for (const x of [16, 44]) for (const z of [-34, -21]) K.palm(s * x, z); K.urn(s * 30, -20.9); }
  for (const s of [-1, 1]) { K.palm(s * 23.9, 3.4); K.palm(s * 23.9, 8); K.palm(s * 6, 13.9); K.palm(s * 6, -14); K.palm(s * 44, 19.1); K.palm(s * 44, -19.1); K.palm(s * 12.8, -20.9); K.urn(s * 12.6, 19.2); K.urn(s * 32.5, 19.2); K.urn(s * 12.6, -15.8); K.urn(s * 32.5, -15.8); K.urn(s * 25.9, 7.6); K.urn(s * 25.9, -7.6); }
  // screens and signs
  const jack = new X.JackpotScreen(), jm = live(jack.t, 1.1); let jf = 0; W.update.push(t => { flow(t); if (++jf % 10 === 0) jack.draw(t, (LIVE.jackpot?.() || 1000000) * jackScale(SLOT_BETS[top][3])); }); screen(jm, 4.6, 2.3, -44.55, 2.75, 0, PI / 2); for (const s of [-1, 1]) screen(jm, 5.6, 2.8, s * 24.5, 6.2, 0, -s * PI / 2);
  screen(poster('Sky Lounge', 'The city, from above', '#0a1230', '#3a4fa0', '★'), 4.8, 2.4, 17.5, 6.4, 14.5, PI); screen(poster(F.lounge, F.note, '#1b0b1c', '#6a2a5a', '♦'), 4.8, 2.4, -17.5, 6.4, 14.5, PI);
  hang([['↑', 'Tables'], ['←', F.n === 5 ? 'Garden' : 'Lounge'], ['→', 'Terrace']], 0, 17.5, 0); hang([['↑', 'Salon Privé'], ['←', 'Cards'], ['→', 'Fortune']], 0, -17.5, 0); hang([['↑', 'Lifts']], 0, 16, PI); hang([['←', 'Slots'], ['↑', 'Cards']], -27.5, 12, 0); hang([['→', 'Sky Lounge'], ['↑', 'Fortune']], 27.5, 12, 0);
  K.furnish(); K.finish();
  W.nav = routes(K, [...both([[4.6, 12.4], [5.8, 5.8], [5.8, -5.8], [8.2, 0.01], [15.3, 1.4], [22.4, 1.4], [15.3, -1.6], [22, -1.6], [15.3, 8.4], [22.2, 8.4], [8.4, 8.4], [15.3, 13.8], [21.6, 13.8]]), [0, 9.4], [0, -9.4], [0, 13], [0, -13.2], [0, 17.5], [-10, 17.5], [10, 17.5], [-20, 17.5], [20, 17.5], [-27.5, 17.5], [27.5, 17.5], [-37.5, 17.5], [37.5, 17.5], [0, -17.5], [-12, -17.5], [12, -17.5], [-22.5, -17.5], [22.5, -17.5], [-37.5, -17.5], [37.5, -17.5], [-27.5, 9], [-27.5, 0], [-27.5, -9], [27.5, 9], [27.5, 0], [27.5, -9],
    [0, 22.8], [-4.6, 27.4], [4.6, 27.4], [0, 32], [-31.4, 4.9], [-31.4, -4.9], [-37.8, 4.9], [-37.8, -4.9], [-37.8, 13.4], [-37.8, -13.4], [-31.4, 12.6], [-31.4, -12.6], [-43.8, 4.9], [-43.8, -4.9], ...both([[30, -22], [22.5, -22], [37.5, -22], [30, -26], [30, -29.4], [27.6, -28], [32.4, -28], [38.2, -28], [21.8, -28], [43.7, -28], [17, -27.4]]), [-14, 27.5], [-20, 23], [-27.5, 22.4], [-37.5, 22.6], [-27, 28], [-33.6, 27.4], [14, 27.5], [20, 22.4], [27.5, 22.4], [37.5, 22.4], [42.6, 28], [33, 32.4], [20, 32.4], [32, 0], [35, 8], [35, -8], [37.5, 12], [37.5, -12], [0, -22.4], [-8, -22.4], [8, -22.4]]);
  W.spots.standers = [[-5.4, 24.6, 0.9], [-4.6, 25.3, -2.2], [5.8, 9.6, 0.8], [6.6, 10.4, -2.3], [-7.6, -5.8, 1.2], [-6.7, -5.4, -1.9], [32.6, 8.6, 1.3], [33.4, 8.9, -1.8], [43.2, -4.4, PI / 2], [43.2, 5.6, PI / 2], [-20, 26.4, 0.7], [-19.2, 27.1, -2.4], [40.4, 32.6, 0.4], [33, -22, 1.1], [33.9, -21.6, -2], [-26.4, -22, 0.3], [14.4, 17.4, 1.4], [15.3, 17.5, -1.7]];
  W.spots.staff.push({ role: 'security', x: -4.4, y: 0, z: 21.2, yaw: 0.3 }, { role: 'host', x: 5.6, y: 0, z: 30.6, yaw: -2.0 }, { role: 'security', x: 4.6, y: 0, z: -21.4, yaw: 0.2 }, { role: 'security', x: 24.2, y: 0, z: -14, yaw: -0.6 });
  return W;
}

// Every floor has a lounge of its own.
function lounge(K, F) {
  const { B, W, M, solid, pool, place, put, coffee, patch, rect } = K, l = F.lounge, c = F.light, tone = F.n === 5 ? '-black' : F.n === 2 ? '-cream' : '';
  const group = (x, z, k = tone, a = 0) => { const co = Math.cos(a), s = Math.sin(a), q = (dx, dz) => [x + co * dx + s * dz, z - s * dx + co * dz]; place('sofa' + k, ...q(0, -1.45), a, l); place('sofa' + k, ...q(0, 1.45), a + PI, l); place('tub' + k, ...q(-1.85, 0), a + PI / 2, l); place('tub' + k, ...q(1.85, 0), a - PI / 2, l); coffee(x, z, 0, true); pool(x, z, 3.6, 0.5, c); };
  group(-20, 31.4); group(-32.6, 23.4 + 0.6); group(-16.4, 23.2 + 0.4); for (const [x, z] of [[-11, 34], [-44, 34], [-44, 21], [-25, 34], [-22.4, 21]]) K.palm(x, z);
  if (F.n === 2) { const x = -44.72; K.plane(fallMaterial({ stone: '#1a222e', light: '#cfe6ff' }), 9.6, 3.9, T(x + 0.1, 2.3, 27.5, PI / 2)); B.add(M.noir, box(0.7, 0.36, 10.6, 0.5), T(x + 0.35, 0.18, 27.5)); B.add(M.gold, box(0.74, 0.03, 10.64), T(x + 0.35, 0.37, 27.5)); B.add(M.noir, box(0.5, 0.36, 10.2, 0.5), T(x + 0.2, 4.4, 27.5)); solid(-45, -43.9, 22.2, 32.8, 4.5); pool(-42.6, 27.5, 6, 0.9, '190,225,255'); for (const z of [25, 30]) place('chaise-cream', -40.6, z, -PI / 2, l); coffee(-40.8, 27.5); group(-33, 30.8); W.lamps.push({ x: -41.5, y: 4.2, z: 27.5 }); }
  if (F.n === 3) { aquarium(K, T(-33.6, 0, 34.72, PI), { w: 10, h: 2.8, y: 0.6, seed: 12, count: 60 }); for (const x of [-36.6, -33.6, -30.6]) place('chaise-teal', x, 30.6, 0, l); coffee(-35.1, 30.4); coffee(-32.1, 30.4); group(-40.8, 25.4, '-teal'); W.lamps.push({ x: -33.6, y: 4.2, z: 32 }); }
  if (F.n === 4) { for (const [x, z, y] of [[-44.72, 27.5, PI / 2], [-32.6, 34.72, PI]]) { const f = put('fireplace', x, z, y, { box: [1.55, 0.02, 0.62, 2.2] }); fire(K, f.clone().multiply(T(0, 0.16, 0.22)), 1.35, 0.95); const e = new THREE.Vector3(0, 0, 2.4).applyMatrix4(f); pool(e.x, e.z, 4.6, 0.95, '255,115,55'); W.lamps.push({ x: e.x, y: 2.2, z: e.z }); (W.fires ||= []).push([x, z]); } patch(rect(-43.4, -38.4, 24, 31), M.runner, 0.015, 0.4); place('sofa-black', -41, 24.6, 0, l); place('sofa-black', -41, 30.4, PI, l); place('chaise-black', -39.2, 27.5, -PI / 2, l); coffee(-41.4, 27.5); place('sofa-black', -35.6, 31.4, PI / 2, l); place('sofa-black', -29.6, 31.4, -PI / 2, l); coffee(-32.6, 31.2); }
  if (F.n === 5) { const x = -36, z = 29.6; B.add(M.marble, lathe([[2.4, 0.3], [2.4, 0.05], [2.7, 0], [2.7, 0.08], [2.56, 0.12], [2.56, 0.4], [2.76, 0.46], [2.78, 0.5], [2.4, 0.5], [2.4, 0.3]], 72), T(x, 0, z)); const g = new THREE.CircleGeometry(2.42, 60); g.rotateX(-PI / 2); const m = new THREE.Mesh(g, waterMaterial({ drops: [[x, z]], deep: '#1c1206', tile: '#7a5a22', light: '#ffe2a0' })); m.position.set(x, 0.4, z); K.group.add(m); K.track(m, x, z); K.round(x, z, 2.8, 0.6); K.shade({ x, z, r: 3 }); B.add(M.gold, lathe([[0, 0.3], [0.4, 0.32], [0.16, 0.6], [0.1, 0.95], [0.5, 1.2], [0.54, 1.26], [0.1, 1.2], [0.05, 1.6], [0, 1.9]], 40), T(x, 0, z)); jets(K, Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU; return [x + Math.sin(a) * 0.5, 1.24, z + Math.cos(a) * 0.5, 0.9, 0.8, a]; }), { per: 18 }); pool(x, z, 4.4, 0.7, '255,215,130'); W.map.push({ k: 'bar', x, z, r: 2.8 });
    for (const [a, b] of [[-41.6, 24.4], [-28.4, 31.6], [-42.4, 33], [-26.2, 25.6]]) { put('bed', a, b, 0, { round: [1.25, 0.9] }); K.palm(a, b, 0.32, 1.35); pool(a, b, 2.6, 0.4, '255,225,150'); } place('chaise-black', -36, 25.6, 0, l); place('chaise-black', -31.6, 28.4, -PI / 2, l); place('chaise-black', -40.6, 29.6, PI / 2, l); W.lamps.push({ x, y: 4.2, z }); }
}

// Two rooms high above the city.
function skyRooms(K, F) {
  const { B, W, M, solid, pool, place, coffee, put } = K, l = 'Sky Lounge', t = 'Sky Terrace', c = F.light, k = F.n === 5 ? '-black' : F.n === 3 ? '-teal' : '-cream';
  skyline(K, 45, 10, PI / 2, 50, [0, 0, 0]); skyline(K, 27.5, 35, 0, 35, [0, 0, 0]);
  for (const z of [-11.4, -4.6, 4.6, 11.4]) { place('sofa' + k, 40.4, z, PI / 2, l); place('tub' + k, 42.4, z - 1.6, Math.abs(z) > 9 ? PI * 0.3 : PI * 0.3, l); coffee(42.2, z); pool(41.4, z, 3.4, 0.5, c); } put('bed', 36.4, 0, 0, { round: [1.25, 0.9] }); K.palm(36.4, 0, 0.32, 1.35); for (const z of [-13.9, 13.9]) { K.palm(31, z); K.palm(44, z); } for (const [x, z] of [[33, 6], [33, -6]]) K.lampAt(x + 5.6, z * 1.32); K.chandelier(37.5, 7, 0, 1.6, true); W.lamps.push({ x: 40, y: 5.6, z: 5 }, { x: 40, y: 5.6, z: -5 });
  // the terrace: a long pool in front of the glass
  const x0 = 18, x1 = 38, z0 = 25.6, z1 = 29.8, cx = 28, cz = 27.7; for (const [a, b, e, f] of [[x0 - 0.5, x1 + 0.5, z0 - 0.5, z0], [x0 - 0.5, x1 + 0.5, z1, z1 + 0.5], [x0 - 0.5, x0, z0, z1], [x1, x1 + 0.5, z0, z1]]) { B.add(M.noir, box(b - a, 0.4, f - e, 0.5), T((a + b) / 2, 0.2, (e + f) / 2)); B.add(M.gold, box(b - a, 0.02, f - e), T((a + b) / 2, 0.41, (e + f) / 2)); }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2), waterMaterial({ depth: 0.7, drops: [[22, cz], [28, cz], [34, cz]], deep: F.n === 4 ? '#2a0c14' : '#06283f', tile: F.n === 4 ? '#8a3040' : F.n === 5 ? '#8a6a2c' : '#2a78a8', light: F.n > 3 ? '#ffd9a0' : '#9fe0ff' })); water.position.set(cx, 0.33, cz); K.group.add(water); K.track(water, cx, cz); solid(x0 - 0.55, x1 + 0.55, z0 - 0.55, z1 + 0.55, 0.45); W.map.push({ k: 'water', x0, x1, z0, z1 });
  const J = []; for (const x of [22, 28, 34]) J.push([x, 0.45, cz, 4.4, 0.1, 0], [x, 0.45, cz, 4.0, 0.12, 2], [x, 0.45, cz, 3.6, 0.14, 4]); jets(K, J, { per: 14, size: 0.007, near: 24 });
  for (const x of [15, 21.4, 27.8, 34.2]) { place('chaise' + k, x, 33.4, PI * 0.02, t); coffee(x + 1.9, 33.4); } for (const x of [21, 25.4, 30.6, 35]) place('tub' + k, x, 23.4, 0, t); for (const x of [23.2, 32.8]) coffee(x, 23.2); for (const [x, z] of [[11.4, 21.4], [11.4, 33.8], [43.6, 21.4], [43.6, 33.8], [40.6, 24.4]]) K.palm(x, z); for (const x of [16, 28, 40]) pool(x, 31.8, 5, 0.45, c); pool(22, 23, 5, 0.4, c); pool(35, 23, 5, 0.4, c); K.chandelier(20, 7, 27.7, 1.3); K.chandelier(36, 7, 27.7, 1.3); W.lamps.push({ x: 20, y: 6, z: 32 }, { x: 34, y: 6, z: 32 }, { x: 28, y: 6, z: 23 }); void sky;
}

const EVERY = ['floor', 'group', 'boxes', 'circles', 'seats', 'tables', 'lamps', 'update', 'spots', 'map', 'size', 'areas', 'groundY', 'nav', 'navVip', 'chairMeshes', 'chairBase', 'bar', 'mirror', 'wheel', 'lift', 'lifts', 'glow', 'roomOf', 'sees', 'rooms', 'portals', 'levels', 'at', 'displays', 'mirrorZone', 'polish', 'fires', 'over', 'reprice'];
// The pictures of a floor nobody is on leave the graphics card; they go back when the lift returns there.
function rest(group) { group.traverse(o => { for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) if (v?.isTexture && !v.isRenderTargetTexture && v.image) v.dispose(); }); }
export class Building {
  constructor(scene, M) { this.scene = scene; this.M = M; this.made = {}; this.go(1); }
  has(n) { return !!this.made[n]; }
  go(n) { let w = this.made[n]; if (!w) { w = this.made[n] = n === 1 ? buildWorld(this.M) : (FLOORS[n - 1].own ? buildSuite : buildUpper)(FLOORS[n - 1], this.M); hangSigns(w, this.depth ||= { tD: { value: null }, corner: { value: new THREE.Vector2() }, scale: { value: new THREE.Vector4() }, range: { value: new THREE.Vector2() } }); } if (LIVE.group) { LIVE.group.visible = false; this.scene.remove(LIVE.group); if (LIVE.group !== w.group) rest(LIVE.group); } for (const k of EVERY) LIVE[k] = w[k]; w.group.visible = true; this.scene.add(w.group); this.scene.updateMatrixWorld(true); this.scene.matrixAutoUpdate = w.group.matrixAutoUpdate = false; return LIVE; }
}
