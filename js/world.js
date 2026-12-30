// Floor 1, the Grand Hall: 120 x 90 m in seventeen rooms. +x is east, +z is south (the entrance).
import * as THREE from 'three';
import { Mirror } from './mirror.js';
import { T, box, cyl, lathe, slab, TAU, STATICS } from './util.js';
import * as X from './textures.js';
import { floorKit, LIVE } from './build.js';
import { layout, dais, routes } from './plan.js';
import { rugged } from './materials.js';
import { waterMaterial, jets, fire, fallMaterial, aquarium, flow } from './scenery.js';
import { fittings, drape, sky } from './art.js';
import { stock } from './stock.js';

export const VIP_Y = 0.75;
const PI = Math.PI;
// The floor the player is on answers these.
export const areaAt = (x, z) => LIVE.areas.find(a => x >= a.x0 && x < a.x1 && z >= a.z0 && z < a.z1) || LIVE.areas[LIVE.areas.length - 1];
export const floorY = (x, z) => LIVE.groundY ? LIVE.groundY(x, z) : 0;

const ROOMS = [
  { name: 'Grand Lobby', x0: -15, x1: 15, z0: 25, z1: 45, tall: 1, floor: 'cream' },
  { name: 'South Promenade', x0: -60, x1: 60, z0: 20, z1: 25, floor: 'black', bright: 0.36 },
  { name: 'Grand Hall', x0: -30, x1: 30, z0: -20, z1: 20, tall: 1 },
  { name: 'Lucky Walk', x0: -35, x1: -30, z0: -20, z1: 20, floor: 'black', bright: 0.36 },
  { name: 'Slot Parlour', x0: -60, x1: -35, z0: -20, z1: 20, tone: 'plum', light: '255,176,140', bright: 0.26 },
  { name: 'Arcade', x0: 30, x1: 35, z0: -20, z1: 20, floor: 'black', bright: 0.36 },
  { name: 'Cashier', x0: 35, x1: 50, z0: -20, z1: -10, tone: 'green', floor: 'cream' },
  { name: 'Wardrobe', x0: 35, x1: 55, z0: -10, z1: 0, tone: 'ivory', floor: 'wood', light: '255,220,180', bright: 0.6 },
  { name: 'Boutique', x0: 35, x1: 60, z0: 0, z1: 20, tone: 'ivory', floor: 'cream', light: '255,220,180', bright: 0.62 },
  { name: 'North Promenade', x0: -60, x1: 60, z0: -25, z1: -20, floor: 'black', bright: 0.36 },
  { name: 'VIP Room', x0: -15, x1: 15, z0: -45, z1: -25, tone: 'plum', tall: 1, floor: 'black' },
  { name: 'Velvet Lounge', x0: -60, x1: -25, z0: -45, z1: -25, tone: 'plum', floor: 'plum', light: '255,150,105', bright: 0.24 },
  { name: 'Library', x0: -25, x1: -15, z0: -45, z1: -25, tone: 'green', floor: 'wood', light: '255,180,110', bright: 0.4 },
  { name: 'Prize Theatre', x0: 15, x1: 45, z0: -45, z1: -25, floor: 'wine', tall: 1 },
  { name: 'Screen Lounge', x0: 45, x1: 60, z0: -45, z1: -25, tone: 'navy', floor: 'navy', light: '170,190,255', bright: 0.26 },
  { name: 'Winter Garden', x0: 15, x1: 60, z0: 25, z1: 45, tone: 'teal', sky: 1, tall: 1, floor: 'cream' },
  { name: 'Card Room', x0: -60, x1: -30, z0: 25, z1: 45, tone: 'green', floor: 'green', bright: 0.3 },
  { name: 'Lift Lobby', x0: -30, x1: -15, z0: 25, z1: 45, floor: 'cream', bright: 0.5 },
];

export function buildWorld(M) {
  const K = floorKit(M, { w: 120, d: 90, seed: 2024 }), { B, W, R, solid, round, pool, shade, plane, signMat, live, patch, rect, ringGeo, ringTrim, walk, chandelier, table, place, coffee, put } = K, { art, runner, screen, poster, hang } = fittings(K);
  W.areas = [{ name: 'Midnight Bar', x0: -7.6, x1: 7.6, z0: -7.6, z1: 7.6 }, ...ROOMS, { name: 'Grand Hall', x0: -60, x1: 60, z0: -45, z1: 45 }];
  W.at = { spawn: [0.75, 41.6, PI], wheel: { x: 30, z: -43.3 }, wardrobe: { x: 52.35, z: -5, zone: [35.6, 54.6, -9.6, -0.4] }, shop: { x: 56.95, z: 10, zone: [35.6, 59.6, 0.6, 19.6] }, vip: { x: 0, z: -26.45 }, host: [9.6, 30.2], cashier: [40.6, -15], bar: [0, 5.9], theatre: [30, -38], champagne: [-10.4, -43.2] };
  const both = l => l.flatMap(([x, z]) => [[x, z], [-x, z]]);
  layout(K, { rooms: ROOMS, name: 'Grand Hall',
    doors: [...both([[2.5, 20], [2.5, 25], [2.5, -20], [2.5, -25], [17.5, 20], [17.5, -20], [32.5, 20], [32.5, -20], [47.5, 20]]).filter(([x, z]) => !(x === 47.5 && z === 20)), [-47.5, -20], [-15, 32.5], [15, 32.5], [-22.5, 25], [-37.5, 25], [-47.5, 25], [22.5, 25], [37.5, 25], [52.5, 25], [-30, -2.5], [-30, 2.5], [30, -2.5], [30, 2.5], [-35, -2.5], [-35, 2.5], [35, 7.5], [35, 12.5], [35, -2.5], [35, -7.5], [35, -12.5], [35, -17.5], [-47.5, -25], [-37.5, -25], [-17.5, -25], [-25, -37.5], [22.5, -25], [37.5, -25], [52.5, -25], [45, -32.5]],
    lifts: [[-27.5, 45], [-17.5, 45]], bare: [[-2.5, 45], [2.5, 45]], plain: [[-57.5, -35], [-15, -42.5], [27.5, -45], [32.5, -45], [22.5, -45], [37.5, -45], [57.5, -45], [52.5, -45], [47.5, -45], [30, 7.5], [30, 12.5]],
    pics: [[-12.5, 20], [-7.5, 20], [7.5, 20], [12.5, 20], [-27.5, 20], [27.5, 20], [-42.5, 20], [42.5, 20], [-52.5, 20], [52.5, 20]].map(([x, z], i) => [x, z, 1, art(i)]).concat([[-12.5, -20], [-7.5, -20], [7.5, -20], [12.5, -20], [-27.5, -20], [27.5, -20], [-57.5, -20], [-42.5, -20], [42.5, -20]].map(([x, z], i) => [x, z, -1, art(i + 10)]), [[-32.5, -45], [-22.5, 45], [-60, -27.5], [-30, 32.5], [-45, 45], [-60, 35], [-55, 45], [-35, 45]].slice(1, 2).map(([x, z], i) => [x, z, -1, art(i + 20)]), [[-60, 32.5, 1, art(3)], [-60, 37.5, 1, art(12)], [-30, 37.5, -1, art(7)], [-30, 32.5, 1, art(16)], [-15, 42.5, -1, art(5)]]) });

  // ---------- floors: runners along the promenades, inlaid rings and walks ----------
  runner(-58.8, 58.8, 21.2, 23.8); runner(-58.8, 58.8, -23.8, -21.2); runner(-33.8, -31.2, -18.8, 18.8); runner(31.2, 33.8, -18.8, 18.8);
  for (const a of [[-2.4, 2.4, 7.5, 19.6], [-2.4, 2.4, -19.6, -7.5], [-29.6, -7.5, -2.4, 2.4], [7.5, 29.6, -2.4, 2.4]]) walk(...a);
  patch(ringGeo(3.8, 7.6, 0, 0), M.floorBlack, 0.03, 0.5); W.map.push({ k: 'ring', x: 0, z: 0, r: 7.6 }); for (const r of [7.6, 5.4]) ringTrim(r, 0, 0);
  for (const [r0, r1] of [[4.6, 5.8], [2.9, 3.6]]) patch(ringGeo(r0, r1, 0, 34), M.floorBlack, 0.015, 0.5); for (const r of [5.8, 4.6, 3.6]) ringTrim(r, 0, 34, 0.035);
  K.columns([...both([[8.0, -5.4], [8.0, 17.6], [28.2, 17.8], [28.2, 5.4]]), ...both([[10.4, 28.2], [10.4, 40.6]]), ...both([[10.5, -29.6, 0.72], [4.3, -29.4, 0.72]].map(a => a)).map(([x, z]) => [x, z, 0.72]), [18.4, 28.4], [56.6, 28.4], [18.4, 41.6], [56.6, 41.6]]);

  chandelier(0, 6.7, 34, 2.8); for (const s of [-1, 1]) { chandelier(s * 18, 6.6, -12, 1.7, true); chandelier(s * 18, 6.6, 10.6, 1.7, true); chandelier(s * 18, 6.9, 0, 1.3); } chandelier(0, 6.8, 13.6, 1.5); chandelier(0, 6.8, -13.6, 1.5); chandelier(0, 6.9, -36, 2.1); chandelier(30, 7.2, -32, 1.6);
  pool(0, 34, 11, 0.8); pool(0, 13.6, 7, 0.5); pool(0, -13.6, 7, 0.5); for (const s of [-1, 1]) { pool(s * 18, 0, 8, 0.5); pool(s * 18, 10.6, 9, 0.25); pool(s * 18, -12, 9, 0.25); pool(s * 12, 29, 5, 0.4); pool(s * 12, 40, 5, 0.4); }

  // ---------- gaming tables. The medium stakes stand on two raised floors; cards have a room of their own ----------
  const P = 0.45;
  for (const s of [-1, 1]) dais(K, { x0: s < 0 ? -27 : 9, x1: s < 0 ? -9 : 27, z0: -17.4, z1: -7, y: 0.45, steps: [['s', s < 0 ? -20.4 : 15.6, s < 0 ? -15.6 : 20.4], [s < 0 ? 'e' : 'w', -14, -10.4]] });
  dais(K, { x0: -57, x1: -33, z0: 35.6, z1: 44.2, y: P, mat: rugged(M, 'wine'), uv: 0.4, steps: [['n', -47.4, -42.6]] });
  for (const a of [['baccarat', -24, 10.4, 'low'], ['blackjack', -11.8, 10.4, 'low'], ['roulette', 11.4, 10.4, 'low'], ['poker', -55.6, 30.1, 'low'],
    ['threecard', -23.9, -15.4, 'medium', P], ['blackjack', -12.4, -15.4, 'medium', P], ['craps', 12.4, -15.3, 'medium', P], ['blackjack:free', 23.9, -15.4, 'medium', P],
    ['war', -17.9, 10.4, 'low'], ['blackjack:madness', -18.1, -15.4, 'medium', P], ['sicbo', 17.7, 10.4, 'low'], ['bigsix', 24, 10.2, 'low']]) table(...a);
  // more rows in the hall: along the walk, by the south wall and at the front of the raised floors
  for (const a of [['blackjack', -24, 4.9, 'low'], ['dragon', -17.9, 4.9, 'low'], ['blackjack:free', -11.8, 4.9, 'low'], ['blackjack:madness', 11.6, 4.9, 'low'], ['blackjack', 17.6, 4.9, 'low'], ['roulette', 23.4, 5.2, 'low'],
    ['roulette', -24, 15.9, 'low'], ['blackjack', -12, 15.6, 'low'], ['threecard', 12, 15.6, 'low'], ['blackjack', 24, 15.6, 'low'],
    ['poker', -25, -4.7, 'low'], ['blackjack', -12.6, -4.9, 'low'], ['war', 12.6, -4.9, 'low'], ['baccarat', 25, -4.9, 'low'],
    ['blackjack', -23.9, -10.5, 'medium', P], ['roulette', -18.4, -10.3, 'medium', P], ['baccarat', -12.5, -10.5, 'medium', P], ['blackjack:madness', 12.4, -10.5, 'medium', P], ['threecard', 18.2, -10.5, 'medium', P], ['blackjack', 23.9, -10.5, 'medium', P]]) table(...a);
  const VY = VIP_Y; table('blackjack', -10.2, -38.6, 'vip', VY); table('baccarat', -3.4, -38.6, 'vip', VY); table('roulette', 3.3, -38.8, 'vip', VY); table('poker', 10.2, -38.6, 'vip', VY);
  for (const a of [['roulette', 18.2, -15.2, 'medium', P], ['poker', -54, 40.2, 'medium', P], ['blackjack:exposure', -45.2, 29.8, 'low'], ['blackjack:spanish', -40, 29.8, 'low'], ['dragon', -42, 39.8, 'medium', P], ['blackjack:switch', -48, 39.8, 'medium', P],
    ['blackjack', -50.4, 29.8, 'low'], ['threecard', -34.8, 29.8, 'low'], ['baccarat', -36, 39.8, 'medium', P]]) table(...a);
  table('threecard', 3.4, -42.9, 'vip', VY); table('blackjack', 9.6, -42.9, 'vip', VY);
  K.seatChairs();
  [['LUCKY STREAK', '#ff4fa3', 'low'], ['HIGH ROLLERS ROW', '#ffc04a', 'high'], ['NEON SEVENS', '#b26bff', 'low'], ['GOLD RUSH', '#ffd35c', 'medium'], ['STARLIGHT SPINS', '#58c9ff', 'low'], ['JACKPOT ALLEY', '#ff5a4a', 'medium'], ['WILD DIAMONDS', '#7df0c8', 'low'], ['MIDNIGHT REELS', '#ff9a3c', 'medium']].forEach(([n, c, tier], i) => K.slotRow(i % 2 ? -46.2 : -58, [15, 8.4, -8.4, -15][i >> 1], 10, tier, n, c)); K.seatSlots();
  K.bar(0, 0, 'MIDNIGHT BAR', '#ff8a3c');
  // the middle of the parlour: a ring of sofas round a golden jackpot tower
  { const x = -47.5, z = 0; put('bed', x, z, 0, { round: [1.25, 0.9] }); for (const a of [0, PI / 2, PI, -PI / 2]) place('sofa', x + Math.sin(a) * 2.6, z + Math.cos(a) * 2.6, a, 'Slot Parlour'); pool(x, z, 5, 0.5, '255,190,120'); }

  lobby(K, art); vip(K); eastRooms(K); theatre(K); lounge(K, art); library(K, art); garden(K);

  // ---------- lift lobby, card room, screen lounge ----------
  place('sofa', -22.5, 43.9, PI, 'Lift Lobby'); K.palm(-24.4, 43.9); K.palm(-20.6, 43.9); for (const z of [28.6, 36.4]) { place('tub-tan', -28.9, z, PI / 2, 'Lift Lobby'); place('tub-tan', -28.9, z + 1.9, PI / 2, 'Lift Lobby'); coffee(-28.7, z + 0.95); } K.urn(-16.1, 27); K.urn(-16.1, 38.4); put('bed', -22.5, 33.6, 0, { round: [1.25, 0.9] }); pool(-22.5, 33.6, 5, 0.5);
  for (const z of [27.6, 43]) K.palm(-31.2, z); K.palm(-58.8, 26.4); K.palm(-58.8, 34.2); K.palm(-31.2, 35.4);
  for (const x of [48.6, 52.5, 56.4]) for (const z of [-37.2, -33.6, -30]) place(z === -37.2 ? 'tub-cream' : 'arm-cream', x, z, PI, 'Screen Lounge'); for (const x of [50.5, 54.5]) for (const z of [-37, -33.4, -29.8]) coffee(x, z); K.palm(46.2, -26.4); K.palm(58.8, -26.4); pool(52.5, -41, 6, 0.6, '150,180,255');

  // ---------- big screens ----------
  const jack = new X.JackpotScreen(), jm = live(jack.t, 1.1); let jf = 0; W.update.push(t => { flow(t); if (++jf % 10 === 0) jack.draw(t, LIVE.jackpot?.() || 1000000); });
  screen(jm, 4.6, 2.3, -59.6, 2.75, 0, PI / 2); screen(jm, 7.4, 3.7, 52.5, 2.75, -44.55, 0); for (const s of [-1, 1]) screen(jm, 6, 3, s * 29.45, 6.2, 0, -s * PI / 2);
  screen(poster('Show Tonight', 'Live piano in the Velvet Lounge', '#1b0b33', '#7a1f6b', '♪'), 4.6, 2.3, 59.5, 2.75, -35, -PI / 2); screen(poster('Dress the part', 'New arrivals in the Boutique', '#3a1405', '#c4741f', '♦'), 5.4, 2.7, -20, 6.2, 19.45, PI); screen(poster('Table games', 'Five floors, stakes to a trillion', '#04231c', '#0e7a55', '♣'), 5.4, 2.7, 20, 6.2, 19.45, PI); screen(poster('Winter Garden', 'Rest by the water', '#04202c', '#127a8a', '❄'), 5.4, 2.7, 20, 6.2, -19.45, 0); screen(poster('Prize Wheel', 'One free spin a day', '#2c0a1c', '#b0402a', '★'), 5.4, 2.7, -20, 6.2, -19.45, 0);

  // ---------- overhead direction signs ----------
  hang([['↑', 'Grand Hall'], ['←', 'Lifts'], ['→', 'Garden']], 0, 22.5, 0); hang([['↑', 'VIP Room'], ['←', 'Lounge'], ['→', 'Theatre']], 0, -22.5, 0); hang([['↑', 'Lobby'], ['←', 'Garden'], ['→', 'Lifts']], 0, 21.6, PI);
  hang([['←', 'Slots'], ['↑', 'Lounge']], -32.5, 16, 0); hang([['→', 'Boutique'], ['↑', 'Cashier']], 32.5, 16, 0); hang([['←', 'Boutique'], ['↑', 'Garden']], 32.5, -9.6, PI); hang([['→', 'Slots'], ['↑', 'Lifts']], -32.5, -10, PI);
  hang([['↑', 'Card Room'], ['→', 'Slots']], -27.4, 22.5, PI / 2); hang([['↑', 'Garden'], ['←', 'Boutique']], 27.4, 22.5, -PI / 2);

  // ---------- greenery and ropes ----------
  for (const [x, z] of both([[5.4, 24.1], [25.4, 24.1], [5.4, -24.1], [13.2, 21], [57.8, 21.1], [57.8, -24], [28.6, 7.6], [28.6, -5.6], [6.2, 18.8], [6.2, -18.8]])) K.palm(x, z); for (const [x, z] of [[-34.1, 8], [-34.1, -8], [-31, 14], [-31, -14], [31, 8.6], [31, -8.6], [-12.6, -24.2], [12.6, -24.2], [42.6, 24.1], [-42.6, 24.1], [42.5, -24.1]]) K.urn(x, z);
  for (const [x, z, y] of [[34.4, 2.6, -PI / 2], [34.4, 17.4, -PI / 2], [34.4, 0.0, -PI / 2]]) W.displays.push({ kind: 'tower', m: put('tower', x, z, y, { box: [0.47, 0.32, 0.32, 2.5], over: { glass: M.show, velvet: M.suede } }), n: W.displays.length });
  K.ropes([...[-1, 1].map(s => [[s * 1.75, 43.4], [s * 1.75, 41.8]]), [[24, -38.4], [26.8, -38.2], [28.4, -38.2]], [[31.6, -38.2], [33.2, -38.2], [36, -38.4]], [[38.6, -13.6], [40.2, -13.6]], [[38.6, -16.4], [40.2, -16.4]]]); stock(K); K.furnish(); K.finish();

  // ---------- walking routes and standing groups ----------
  W.nav = routes(K, [[0, 28.6], [-4.6, 34], [4.6, 34], [0, 39.8], [-8, 34], [8, 34], ...both([[13, 32.5], [6.4, 6.4], [0.01, 9.4], [6.4, -6.4], [9.2, 0.01], [14.8, 1.4], [20.7, 1.4], [27, 1.6], [14.8, -1.6], [20.7, -1.6], [8.2, 8], [14.8, 8], [20.8, 8], [27.2, 8], [8.4, 13.6], [14.8, 13.6], [20.8, 13.6], [27, 13.6], [17.6, 16.6], [6.6, 12], [15.2, -5.2], [20.6, -5.2]]), [-32.5, 0], [-32.5, 10], [-32.5, -12], [32.5, 0], [32.5, 10], [32.5, -10], [0, 22.5], [-10, 22.5], [10, 22.5], [-26, 22.5], [26, 22.5], [-32.5, 22.5], [32.5, 22.5], [-42, 22.5], [45, 22.5], [0, -22.5], [-10, -22.5], [10, -22.5], [-20, -22.5], [20, -22.5], [-32.5, -22.5], [32.5, -22.5], [-42, -22.5], [45, -22.5],
    [-38, 4], [-38, -4], [-42.6, 0], [-47.5, 5], [-47.5, -5], [-52.6, 0], [-47.3, 11.7], [-47.3, -11.7], [-47.3, 18.4], [-47.3, -18.4], [-22.5, 28.4], [-19, 33.6], [-26, 33.6], [-22.5, 38.6], [-41.5, 27.4], [-48.5, 27.4], [-41.4, 34], [-48.6, 34], [-33, 33.4], [38, 5], [44, 6.2], [44, 14], [38, 15], [52, 14], [38, -5], [47, -5], [37.4, -15], [22.5, -28], [30, -27.4], [37.5, -28], [47.4, -32], [52.5, -27.6], [22, 29.4], [30, 29.4], [37.5, 29.2], [46, 29.4], [54, 30], [55, 36], [21, 36], [30, 42.4], [45, 42.4], [-20, -30], [-20, -37], [-30, -37.5], [-37, -29], [-47, -29], [-41.8, -34.8], [-52.4, -34.8], [-33, -33]], { skip: [11] });
  W.navVip = routes(K, [[-6.8, -34.6], [0, -33.6], [6.8, -34.6], [0, -30.6], [-6.8, -41.6], [0, -42], [6.8, -41.6], [-13.4, -36], [13.4, -36]], { rooms: [11] });
  W.spots.standers = [[-7.6, 38.2, 0.4], [-6.8, 39, -2.4], [7.6, 37.8, -0.9], [8.5, 38.5, -2.2], [-6.9, 6.7, 1.1], [-6.0, 7.3, -2.0], [27.6, -35.4, PI], [29.3, -35.7, PI + 0.2], [33, -35.2, PI - 0.3], [39.8, -13.2, PI / 2], [39.8, -17, PI / 2], [-34, -31.6, -1.9], [-34.7, -32.3, 0.9], [4, -22, 2.3], [-8.6, 3.6, 1.9], [-7.6, 3.2, -1.2], [8.2, -3.7, -2.1], [7.4, -4.4, 0.8], [43.6, 9.9, 1.2], [44.6, -4.6, 1.0], [21.7, 18.8, -1.9], [20.7, 18.4, 1.24], [-21.6, 18.4, 0.95], [-20.7, 18.9, -2.19], [6.5, 8.3, 0.785], [7.3, 9.1, -2.356], [6.9, -33.2, 2.03], [7.7, -33.6, -1.11], [24, 30.6, 0.5], [24.7, 31.6, -2.6], [48, 30.6, -0.4], [47.2, 31.5, 2.4], [-41.4, -30.4, 0.7], [-40.6, -29.5, -2.4], [-19.2, 29.4, 2.6], [-20, 28.4, -0.5]];
  W.spots.staff.push({ role: 'security', x: 4.6, y: 0, z: -25.95, yaw: 0.05 }, { role: 'security', x: 6.4, y: 0, z: 43.4, yaw: PI + 0.2 }, { role: 'security', x: 36.4, y: 0, z: -10.9, yaw: -2.4 }, { role: 'security', x: 22.4, y: 0, z: -38.8, yaw: 0.8 });
  return W;
}

// ---------- entrance and lobby ----------
function lobby(K) {
  const { B, W, M, R, plane, signMat, pool, solid, round, shade, place } = K;
  for (let i = 0; i < 4; i++) { const x = -3.6 + i * 2.4; B.add(M.night, box(2.2, 3.5, 0.03), T(x, 1.78, 44.86)); B.add(M.glassFrost, box(2.2, 3.5, 0.04), T(x, 1.78, 44.8)); B.add(M.gold, box(0.1, 3.7, 0.18), T(x - 1.2, 1.85, 44.76)); B.add(M.gold, box(0.05, 3.5, 0.1), T(x, 1.78, 44.76)); for (const s of [-1, 1]) B.add(M.gold, cyl(0.02, 0.02, 1.1, 10), T(x + s * 0.12, 1.2, 44.68)); }
  B.add(M.gold, box(0.1, 3.7, 0.18), T(4.8, 1.85, 44.76)); B.add(M.gold, box(10, 0.3, 0.34), T(0, 3.75, 44.7)); B.add(M.strip, box(9.6, 0.03, 0.03), T(0, 3.58, 44.55)); B.add(M.noir, box(10, 0.72, 0.3, 0.5), T(0, 4.25, 44.74)); B.add(M.noir, box(10, 0.02, 1.4, 0.5), T(0, 0.012, 44.0));
  const big = signMat(X.neonSign('Midnight Stakes', '#ffb545', { w: 2048, h: 384, size: 280, font: X.DISPLAY }), 1.9); plane(big, 9.6, 1.8, T(0, 6.3, 44.35, PI));
  // hanging marquee over the way in
  B.add(M.gloss, box(10.4, 1.7, 0.22), T(0, 6.4, 27.4)); for (const y of [5.52, 7.28]) { B.add(M.gold, box(10.6, 0.08, 0.34), T(0, y, 27.4)); for (let i = 0; i < 34; i++) for (const s of [-1, 1]) B.add(M.bulb, new THREE.SphereGeometry(0.04, 6, 4), T(-5.1 + i * 0.309, y, 27.4 + s * 0.19)); }
  for (const x of [-4.4, 4.4]) B.add(M.gold, cyl(0.02, 0.02, 1.5, 8), T(x, 8.05, 27.4)); for (const s of [0, 1]) plane(big, 9.6, 1.8, T(0, 6.4, 27.4 + (s ? -0.12 : 0.12), s * PI));
  // fountain: a marble basin of moving water with a gilded spire and falling jets
  const fz = 34; B.add(M.marble, lathe([[2.42, 0.3], [2.42, 0.05], [2.75, 0], [2.75, 0.08], [2.6, 0.12], [2.6, 0.42], [2.8, 0.47], [2.82, 0.52], [2.8, 0.58], [2.5, 0.58], [2.44, 0.54], [2.42, 0.3]], 96), T(0, 0, fz)); B.add(M.strip, new THREE.TorusGeometry(2.43, 0.014, 6, 90), T(0, 0.5, fz, 0, 1, 1, 1, PI / 2));
  const wg = new THREE.CircleGeometry(2.43, 72); wg.rotateX(-PI / 2); const water = new THREE.Mesh(wg, waterMaterial({ drops: [[0, fz + 1.15], [1, fz - 0.6], [-1, fz - 0.6], [0, fz]] })); water.position.set(0, 0.46, fz); K.group.add(water); K.track(water, 0, fz);
  B.add(M.gold, lathe([[0, 0.4], [0.62, 0.4], [0.5, 0.58], [0.2, 0.82], [0.15, 1.15], [0.25, 1.32], [0.95, 1.52], [1.02, 1.6], [0.93, 1.6], [0.26, 1.42], [0.13, 1.5], [0.1, 1.9], [0.19, 2.02], [0.54, 2.14], [0.6, 2.2], [0.13, 2.16], [0.06, 2.5], [0.12, 2.6], [0.06, 2.7], [0, 3.2]], 48), T(0, 0, fz));
  const J = []; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; J.push([Math.sin(a) * 0.98, 1.58, fz + Math.cos(a) * 0.98, 0.9, 0.85, a]); } for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.2; J.push([Math.sin(a) * 0.56, 2.18, fz + Math.cos(a) * 0.56, 0.8, 0.5, a]); } jets(K, J, { per: 20 });
  round(0, fz, 2.82, 0.62); shade({ x: 0, z: fz, r: 3, a: 0.5 }); W.map.push({ k: 'pond', x: 0, z: fz, r: 2.8 });
  // host desk
  const [hx, hz] = W.at.host; B.add(M.walnut, box(1.7, 1.02, 0.6, 0.5), T(hx, 0.51, hz)); B.add(M.noir, box(1.8, 0.05, 0.7, 0.5), T(hx, 1.045, hz)); B.add(M.gold, box(1.72, 0.03, 0.62), T(hx, 0.12, hz)); solid(hx - 0.9, hx + 0.9, hz - 0.35, hz + 0.35, 1.07); shade({ x0: hx - 1, x1: hx + 1, z0: hz - 0.4, z1: hz + 0.4 }); W.spots.staff.push({ role: 'host', x: hx, y: 0, z: hz - 0.65, yaw: 0 }); B.add(M.lamp, lathe([[0.03, 0], [0.12, 0], [0.07, 0.14], [0.03, 0.14]], 18), T(hx + 0.6, 1.3, hz)); B.add(M.gold, cyl(0.01, 0.05, 0.26, 12), T(hx + 0.6, 1.18, hz)); W.map.push({ k: 'soft', x0: hx - 0.9, x1: hx + 0.9, z0: hz - 0.35, z1: hz + 0.35 });
  for (const s of [-1, 1]) { place('sofa-teal', s * 13.6, 37.6, -s * PI / 2, 'Grand Lobby'); place('sofa-teal', s * 13.6, 41.4, -s * PI / 2, 'Grand Lobby'); K.coffee(s * 12.2, 37.6, 0, true); K.palm(s * 13.8, 43.6); K.palm(s * 13.8, 35.4); K.urn(s * 7.2, 43.6); K.urn(s * 5.4, 26.4); } W.lamps.push({ x: 0, y: 6, z: 38 }, { x: 0, y: 6, z: 30 }); void R; void pool;
}

// ---------- VIP room: a raised salon behind velvet ropes ----------
function vip(K) {
  const { B, W, M, plane, signMat, solid, pool, patch, rect, place } = K, y = VIP_Y, zf = -28.2; W.levels.push({ x0: -15, x1: 15, z0: -45, z1: zf, y, steps: [{ side: 's', g0: -3.05, g1: 3.05, run: 1.45 }] });
  B.add(M.noir, box(29.4, y - 0.02, 16.6, 0.5), T(0, (y - 0.02) / 2, zf - 8.3)); patch(rect(-14.8, 14.8, -44.8, zf - 1), rugged(M, 'violet'), y, 0.4); patch(K.ringGeo(1.9, 2.7, 0, -36.2), M.floorBlack, y + 0.015, 0.5); K.put('bed', 0, -36.2, 0, { y, round: [1.25, 0.9] }); K.palm(0, -36.2, y + 0.32, 1.4); patch(rect(-14.8, 14.8, zf - 1, zf), M.floorBlack, y, 0.5); B.add(M.gold, box(29.4, 0.05, 0.05), T(0, y - 0.03, zf + 0.02)); W.map.push({ k: 'dais', x0: -14.8, x1: 14.8, z0: -44.8, z1: zf });
  for (let i = 0; i < 5; i++) { const h = y * (4 - i) / 5; if (h > 0) { B.add(M.noir, box(6.1, h, 0.32, 0.5), T(0, h / 2, zf + 0.17 + i * 0.32)); B.add(M.strip, box(6.0, 0.012, 0.012), T(0, h - 0.03, zf + 0.34 + i * 0.32)); B.add(M.gold, box(6.1, 0.012, 0.04), T(0, h + 0.002, zf + 0.31 + i * 0.32)); } }
  const rails = K.rails ||= []; for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) rails.push(T(s * (3.05 + 1.17 + i * 2.34), y, zf - 0.06, 0, 2.34 / 2.5, 1, 1)); K.fence(s > 0 ? 3.05 : -14.8, s > 0 ? 14.8 : -3.05, zf - 0.15, zf + 0.05, y + 1); solid(s > 0 ? 3.05 : -3.2, s > 0 ? 3.2 : -3.05, zf, zf + 1.6, 1.2);
    // the rail that leads from the ropes to the wall
    for (let i = 0; i < 5; i++) rails.push(T(s * (3.35 + 1.13 + i * 2.27), 0, -26.45, 0, 2.27 / 2.5, 1, 1)); solid(s > 0 ? 3.35 : -14.8, s > 0 ? 14.8 : -3.35, -26.55, -26.35, 1); K.palm(s * 13.6, -27.4); K.urn(s * 5.2, -27.3);
    B.add(M.gold, box(0.05, 0.05, 1.7), T(s * 3.12, 1.28, zf + 0.8, 0, 1, 1, 1, 0.44)); for (let i = 0; i < 4; i++) B.add(M.gold, cyl(0.014, 0.014, 0.9, 8), T(s * 3.12, y * (1 - i / 4) + 0.42, zf + 0.05 + i * 0.45)); for (const cx of [4.3, 10.5]) solid(s * cx - 0.42, s * cx + 0.42, zf - 1.65, zf - 0.75, 9);
    const l = 'VIP Lounge'; place('sofa', s * 11.4, -30.4, PI, l, y); place('tub', s * 13.4, -32, -s * PI / 2, l, y); place('tub', s * 9.4, -32, s * PI / 2, l, y); K.coffee(s * 11.4, -31.8, y, true); pool(s * 11.4, -31.4, 3.6, 0.5, '225,160,255'); K.palm(s * 13.6, -43.6, y); }
  { const cx = W.at.champagne[0], cz = W.at.champagne[1], green = new THREE.MeshStandardMaterial({ color: 0x0d2b16, roughness: 0.18, metalness: 0.1 }), bot = lathe([[0, 0], [0.042, 0], [0.044, 0.015], [0.044, 0.17], [0.034, 0.215], [0.014, 0.265], [0.014, 0.31], [0, 0.31]], 14), foil = lathe([[0.0165, 0.235], [0.0165, 0.318], [0, 0.322]], 12), flute = lathe([[0, 0], [0.032, 0], [0.032, 0.004], [0.004, 0.008], [0.004, 0.09], [0.022, 0.12], [0.026, 0.17], [0.022, 0.23]], 14);
    for (const h of [0.34, 0.88]) { B.add(M.noir, box(1.3, 0.03, 0.52), T(cx, y + h, cz)); B.add(M.gold, box(1.34, 0.018, 0.56), T(cx, y + h - 0.025, cz)); } for (const a of [-1, 1]) for (const b of [-1, 1]) { B.add(M.gold, cyl(0.014, 0.014, 0.86, 10), T(cx + a * 0.62, y + 0.47, cz + b * 0.23)); B.add(M.dark, new THREE.TorusGeometry(0.045, 0.014, 6, 16), T(cx + a * 0.62, y + 0.05, cz + b * 0.23)); }
    for (const [bx, n] of [[-0.36, 3], [0.36, 3]]) { B.add(M.chrome, lathe([[0, 0], [0.11, 0], [0.145, 0.2], [0.155, 0.205], [0.14, 0.205], [0.105, 0.01], [0, 0.01]], 28), T(cx + bx, y + 0.9, cz)); for (let i = 0; i < n; i++) { const a = i * TAU / n + 0.4, m = T(cx + bx + Math.cos(a) * 0.055, y + 0.95, cz + Math.sin(a) * 0.055, 0, 1, 1, 1, Math.sin(a) * 0.2, -Math.cos(a) * 0.2); B.add(green, bot, m); B.add(M.gold, foil, m.clone()); } }
    for (let i = 0; i < 6; i++) B.add(M.glass, flute, T(cx - 0.1 + (i % 3) * 0.1, y + 0.897, cz - 0.08 + Math.floor(i / 3) * 0.16)); for (let i = 0; i < 5; i++) { B.add(green, bot, T(cx - 0.44 + i * 0.22, y + 0.357, cz)); B.add(M.gold, foil, T(cx - 0.44 + i * 0.22, y + 0.357, cz)); }
    solid(cx - 0.68, cx + 0.68, cz - 0.3, cz + 0.3, y + 0.95, y); W.spots.staff.push({ role: 'sommelier', x: cx, y, z: cz - 0.72, yaw: 0 }, { role: 'security', x: 13.6, y, z: -35, yaw: -1.4 }); pool(cx, cz, 2.6, 0.5, '235,200,255'); W.map.push({ k: 'dot', x: cx, z: cz, r: 0.6 }); }
  // drapes across the middle of the back wall
  const g = drape(19.4, 5.4, 360, 0.1); B.add(M.velvet, g, T(0, y + 2.72, -44.36)); B.add(M.gold, box(19.8, 0.18, 0.26), T(0, y + 5.42, -44.36)); B.add(M.strip, box(19.2, 0.03, 0.03), T(0, y + 5.54, -44.22)); solid(-9.8, 9.8, -45, -44.15, 6.5);
  B.add(M.gloss, box(5.2, 1.2, 0.14), T(0, 6.4, -27.4)); B.add(M.gold, box(5.32, 0.05, 0.2), T(0, 7.02, -27.4)); B.add(M.gold, box(5.32, 0.05, 0.2), T(0, 5.78, -27.4)); plane(signMat(X.neonSign('VIP ROOM', '#c77dff', { w: 1024, h: 256, size: 170 }), 1.9), 5, 1.2, T(0, 6.4, -27.32)); for (const x of [-2, 2]) B.add(M.gold, cyl(0.012, 0.012, 1.8, 8), T(x, 7.92, -27.4));
  pool(0, -27, 4.5, 0.6, '210,150,255'); pool(0, -36, 9, 0.35, '225,170,255'); for (const x of [-3, 3]) W.lamps.push({ x, y: 5.6, z: -36 });
}

// ---------- cashier, wardrobe, Boutique ----------
function eastRooms(K) {
  const { B, W, M, plane, signMat, solid, pool, shade, put, round } = K, wall = K.wall; W.displays = [];
  // cashier: a barred counter across the room, the vault behind it
  { const cx = 42.4, z0 = -19.7, z1 = -10.3, mid = -15, len = z1 - z0; wall(M.noir, cx - 0.3, cx + 0.3, z0, z1, 0, 1.12); B.add(M.gold, box(0.8, 0.05, len), T(cx, 1.145, mid)); wall(M.walnut, cx - 0.25, cx + 0.25, z0, z1, 2.75, 4.58, 0.5, false); solid(cx - 0.3, cx + 0.3, z0, z1, 4.5);
    for (let z = z0 + 0.1; z <= z1; z += 0.13) { const q = z - mid; if (![-3, 0, 3].some(c => Math.abs(q - c) < 0.36)) B.add(M.gold, cyl(0.011, 0.011, 1.62, 6), T(cx, 1.95, z)); else B.add(M.gold, cyl(0.011, 0.011, 1.1, 6), T(cx, 2.2, z)); }
    for (const c of [-3, 0, 3]) { B.add(M.gold, new THREE.TorusGeometry(0.36, 0.02, 8, 24, PI), T(cx, 1.62, mid + c, PI / 2)); W.spots.staff.push({ role: 'cashier', x: cx + 0.85, y: 0, z: mid + c, yaw: -PI / 2 }); pool(cx - 1.4, mid + c, 2.4, 0.5); } B.add(M.gold, box(0.06, 0.05, len), T(cx, 1.62, mid));
    B.add(M.chrome, lathe([[1.36, 0], [1.32, 0.08], [1.2, 0.08], [1.15, 0.16], [0.55, 0.16], [0.5, 0.22], [0, 0.22]], 56), T(49.62, 1.75, mid, 0, 1, 1, 1, 0, PI / 2)); for (let i = 0; i < 5; i++) B.add(M.gold, cyl(0.022, 0.022, 0.9, 10), T(49.3, 1.75, mid, 0, 1, 1, 1, i * TAU / 10)); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; B.add(M.gold, new THREE.SphereGeometry(0.05, 12, 8), T(49.42, 1.75 + Math.sin(a) * 0.98, mid + Math.cos(a) * 0.98)); }
    plane(signMat(X.neonSign('CASHIER', '#ffd36b', { w: 1024, h: 224, size: 165 }), 1.8), 4.6, 1.0, T(cx - 0.27, 3.55, mid, -PI / 2)); shade({ x0: cx - 0.5, x1: cx + 0.5, z0, z1 }); K.place('tub-tan', 36.4, -14.2, PI / 2, 'Cashier'); K.place('tub-tan', 36.4, -15.8, PI / 2, 'Cashier'); W.lamps.push({ x: 40, y: 4.3, z: mid }); }
  const over = (name, col, z) => { plane(signMat(X.neonSign(name, col, { w: 1024, h: 224, size: 160 }), 1.9), 3.6, 0.79, T(34.4, 4.12, z, -PI / 2)); }; over('BOUTIQUE', '#ffb14a', 10); over('WARDROBE', '#ff6fa8', -5);
  // Wardrobe: a long dressing room with a mirror wall at the end
  { const { x, z } = W.at.wardrobe, mir = new Mirror(3.6, 2.9); mir.position.set(54.6, 1.62, z); mir.rotation.y = -PI / 2; K.group.add(mir); W.mirror = mir; W.mirrorZone = [35, 55, -10, 0];
    B.add(M.gold, box(0.1, 3.14, 3.84), T(54.68, 1.62, z)); solid(54.4, 55, -10, 0, 3.3); for (let i = 0; i < 10; i++) for (const s of [-1, 1]) B.add(M.bulb, new THREE.SphereGeometry(0.045, 10, 8), T(54.56, 0.35 + i * 0.285, z + s * 1.98));
    B.add(M.noir, cyl(1.15, 1.2, 0.1, 64), T(x, 0.05, z)); B.add(M.strip, new THREE.TorusGeometry(1.18, 0.01, 6, 64), T(x, 0.09, z, 0, 1, 1, 1, PI / 2)); (W.levels ||= []).push({ x0: x - 0.85, x1: x + 0.85, z0: z - 0.85, z1: z + 0.85, y: 0.1, steps: [] });
    // open wardrobes along both walls, filled by stock.js
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) W.displays.push({ kind: 'closet', m: T(39.8 + i * 3.1, 0, z + s * 4.34, s > 0 ? PI : 0), n: i + (s > 0 ? 4 : 0) }); for (const s of [-1, 1]) { solid(38, 51.2, z + s * 4.3 - 0.5, z + s * 4.3 + 0.5, 3); shade({ x0: 38, x1: 51.2, z0: z + s * 4.3 - 0.5, z1: z + s * 4.3 + 0.5 }); }
    put('pouf', 43.5, z, 0, { round: [0.5, 0.45] }); put('pouf', 47.4, z, 0, { round: [0.5, 0.45] }); W.lamps.push({ x: 50, y: 4.3, z }, { x: 42, y: 4.3, z }); }
  // Boutique: jewellery under glass, cabinets of shoes and hats, rails of clothes, figures by the door
  { const D = W.displays, show = { glass: M.show, velvet: M.suede }, at = (kind, n, x, z, yaw, o) => D.push({ kind, n, m: put(kind, x, z, yaw, { ...o, over: show }) }), cb = { box: [0.96, 0.41, 0.41, 1.38] }, tb = { box: [0.48, 0.33, 0.33, 2.5] };
    [[41, 6.3], [41, 13.7], [45.5, 6.3], [45.5, 13.7], [43.2, 10]].forEach(([x, z], i) => at('case', i, x, z, i === 4 ? PI / 2 : PI / 2, cb)); for (const z of [2.6, 4.6, 15.4, 17.4]) at('tower', D.length, 59.2, z, -PI / 2, tb);
    for (const [z, y] of [[0.68, 0], [19.32, PI]]) for (let i = 0; i < 3; i++) D.push({ kind: 'closet', n: 8 + i + (y ? 3 : 0), m: T(40.8 + i * 3.1, 0, z, y) }); for (const z of [0.55, 19.45]) { solid(39.2, 48.6, z - 0.5, z + 0.5, 3); shade({ x0: 39.2, x1: 48.6, z0: z - 0.45, z1: z + 0.45 }); }
    for (const [x, z] of [[50.5, 4.2], [50.5, 15.8]]) at('rack', D.length, x, z, 0, { box: [1.15, 0.3, 0.3, 1.8] }); for (const [x, z, y] of [[36.7, 4.2, -PI / 2], [36.7, 15.8, -PI / 2], [48.6, 10, -PI / 2]]) { B.add(M.noir, cyl(0.55, 0.58, 0.16, 44), T(x, 0.08, z)); B.add(M.strip, new THREE.TorusGeometry(0.56, 0.008, 6, 48), T(x, 0.15, z, 0, 1, 1, 1, PI / 2)); round(x, z, 0.55, 1.9); W.spots.mannequins.push({ x, y: 0.16, z, yaw: y }); pool(x, z, 1.8, 0.7); }
    const { x, z } = W.at.shop; B.add(M.noir, cyl(1.15, 1.2, 0.1, 64), T(x, 0.05, z)); B.add(M.strip, new THREE.TorusGeometry(1.18, 0.01, 6, 64), T(x, 0.09, z, 0, 1, 1, 1, PI / 2)); W.levels.push({ x0: x - 0.85, x1: x + 0.85, z0: z - 0.85, z1: z + 0.85, y: 0.1, steps: [] }); const g = drape(5.6, 3.7, 160, 0.07); B.add(M.velvet, g, T(59.5, 1.95, z, -PI / 2)); B.add(M.gold, box(0.2, 0.12, 5.8), T(59.5, 3.84, z)); solid(59.3, 60, z - 2.9, z + 2.9, 4); pool(x, z, 3, 0.8);
    B.add(M.walnut, box(0.7, 1.0, 2.4, 0.5), T(54, 0.5, 18.2)); B.add(M.noir, box(0.8, 0.05, 2.5), T(54, 1.03, 18.2)); solid(53.6, 54.4, 17, 19.4, 1.1); W.spots.staff.push({ role: 'clerk', x: 54.9, y: 0, z: 18.2, yaw: -PI / 2 }); K.place('sofa-cream', 53.6, 1.2, 0, 'Boutique'); K.palm(51.6, 1.2); K.palm(58.9, 1); W.lamps.push({ x: 43, y: 4.3, z: 10 }, { x: 54.5, y: 4.3, z: 10 }); }
}

// ---------- prize wheel theatre ----------
function theatre(K) {
  const { B, W, M, plane, live, signMat, solid, shade, pool, place } = K, scene = K.group, { x: cx, z } = W.at.wheel;
  B.add(M.noir, box(14, 0.4, 5.6, 0.5), T(cx, 0.2, -41.9)); B.add(M.gold, box(14.1, 0.05, 0.05), T(cx, 0.39, -39.08)); for (let i = 0; i < 47; i++) B.add(M.bulb, new THREE.SphereGeometry(0.035, 6, 4), T(cx - 6.9 + i * 0.3, 0.22, -39.07)); solid(cx - 7, cx + 7, -45, -39.1, 0.45); shade({ x0: cx - 7.1, x1: cx + 7.1, z0: -45, z1: -38.9 }); W.map.push({ k: 'dais', x0: cx - 7, x1: cx + 7, z0: -44.8, z1: -39.1 });
  B.add(M.velvet, drape(16.4, 7.4, 320, 0.13), T(cx, 3.9, -44.4)); B.add(M.gold, box(16.6, 0.24, 0.34), T(cx, 7.65, -44.4)); for (const s of [-1, 1]) { B.add(M.velvet, drape(2.4, 7.0, 60, 0.18), T(cx + s * 7.6, 3.7, -43.2, 0)); B.add(M.gold, new THREE.TorusGeometry(0.62, 0.035, 8, 30), T(cx + s * 7.6, 2.2, -43.16, 0, 1.6, 1, 1, PI / 2)); }
  const wheel = new THREE.Group(); wheel.position.set(cx, 3.15, z); const disc = new THREE.Mesh(new THREE.CircleGeometry(2.1, 96), live(X.tex(X.prizeWheel()), 1.05)); disc.position.z = 0.1; wheel.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.16, 0.1, 14, 96), M.gold); rim.position.z = 0.06; const hub = new THREE.Mesh(lathe([[0, 0], [0.36, 0], [0.34, 0.05], [0.25, 0.08], [0.22, 0.13], [0.12, 0.19], [0, 0.2]], 40), M.gold); hub.rotation.x = PI / 2; hub.position.z = 0.1; wheel.add(rim, hub); scene.add(wheel); K.track(wheel, cx, z + 1); W.wheel = wheel;
  const back = cyl(2.24, 2.24, 0.12, 64); back.rotateX(PI / 2); B.add(M.gloss, back, T(cx, 3.15, z - 0.02));
  const bulbs = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; bulbs.push(T(cx + Math.cos(a) * 2.42, 3.15 + Math.sin(a) * 2.42, z + 0.02)); } const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial(), 48); bulbs.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color(4, 3, 1.5)); }); im.computeBoundingSphere(); scene.add(im); K.track(im, cx, z + 1);
  let last = -1; const on = new THREE.Color(5, 3.6, 1.8), off = new THREE.Color(0.5, 0.25, 0.08); W.update.push(t => { const k = Math.floor(t * (LIVE.wheelFast ? 15 : 6)); if (k === last || !im.visible) return; last = k; for (let i = 0; i < 48; i++) im.setColorAt(i, (i + k) % 4 < 2 ? on : off); im.instanceColor.needsUpdate = true; });
  B.add(M.gold, new THREE.ConeGeometry(0.15, 0.42, 4), T(cx, 5.42, z + 0.22, 0, 1, 1, 0.5, PI)); for (const s of [-1, 1]) B.add(M.gold, box(0.18, 3.4, 0.2), T(cx + s * 1.25, 1.6, z - 0.14, 0, 1, 1, 1, 0, s * 0.33)); B.add(M.gold, box(3.6, 0.14, 1.1), T(cx, 0.46, z));
  plane(signMat(X.neonSign('SPIN TO WIN', '#ffcf4a', { w: 1024, h: 200, size: 150 }), 2), 6.6, 1.29, T(cx, 6.75, -44.0)); pool(cx, -40.6, 7.5, 0.9); W.lamps.push({ x: cx, y: 7.4, z: -39.6 });
  // rows of seats facing the stage, with an aisle down the middle
  for (const s of [-1, 1]) for (const [i, zz] of [[0, -34], [1, -31.6]]) for (let k = 0; k < 4 + i; k++) place('tub', cx + s * (2.4 + k * 1.15), zz, PI, 'Prize Theatre'); for (const s of [-1, 1]) { K.palm(cx + s * 13.6, -43.4); K.palm(cx + s * 13.6, -26.6); K.urn(cx + s * 9.4, -43.4); pool(cx + s * 10, -32, 6, 0.35, '255,170,150'); }
}

// ---------- the Velvet Lounge: fire, a piano, an aquarium, and somewhere soft to sit ----------
function lounge(K) {
  const { B, W, M, solid, pool, place, put, coffee, patch, rect } = K, l = 'Velvet Lounge', warm = '255,150,110';
  { const f = put('fireplace', -59.72, -35, PI / 2, { box: [1.55, 0.02, 0.62, 2.2] }); fire(K, f.clone().multiply(T(0, 0.16, 0.22)), 1.35, 0.95); pool(-57.6, -35, 4.6, 0.95, '255,120,50'); W.lamps.push({ x: -57, y: 2.2, z: -35 }); W.fires = [[-59.4, -35]]; }
  const group = (x, z, k, a = 0) => { const c = Math.cos(a), s = Math.sin(a), q = (dx, dz) => [x + c * dx + s * dz, z - s * dx + c * dz]; place('sofa' + k, ...q(0, -1.45), a, l); place('sofa' + k, ...q(0, 1.45), a + PI, l); place('tub' + k, ...q(-1.85, 0), a + PI / 2, l); place('tub' + k, ...q(1.85, 0), a - PI / 2, l); coffee(x, z, 0, true); pool(x, z, 3.6, 0.55, warm); };
  patch(rect(-57.2, -51, -38.4, -31.6), M.runner, 0.015, 0.4); place('sofa-tan', -54.4, -32.6, PI, l); place('sofa-tan', -54.4, -37.4, 0, l); place('chaise-tan', -52, -35, -PI / 2, l); coffee(-55, -35, 0); put('arclamp', -56.4, -31.9, PI * 0.75, { round: [0.22, 1] });
  group(-46.6, -32.6, ''); group(-38.8, -39.4, '-teal'); group(-31, -31.4, ''); group(-55.4, -42.2 + 0.6, '-black', 0); K.lampAt(-49.6, -31); K.lampAt(-34.2, -42.6);
  aquarium(K, T(-45, 0, -44.72), { w: 8.4, h: 2.7, y: 0.62, count: 44 }); place('chaise-black', -47.2, -41.2, PI, l); place('chaise-black', -43, -41.2, PI, l); coffee(-45.1, -41.4);
  // grand piano on a low round stage
  const px = -30.4, pz = -39.6, o = [[-0.72, 0.75], [0.72, 0.75], [0.74, 0.2], [0.62, -0.3], [0.42, -0.75], [0.1, -1.05], [-0.3, -1.12], [-0.62, -0.95], [-0.74, -0.6]], c = new THREE.CatmullRomCurve3(o.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal').getPoints(60).map(v => [v.x, v.z]), disc = r => Array.from({ length: 56 }, (_, i) => [Math.cos(i / 56 * TAU) * r, Math.sin(i / 56 * TAU) * r]);
  B.add(M.gold, slab(disc(2.45), 0.04), T(px, 0, pz + 0.2)); B.add(M.noir, slab(disc(2.38), 0.055), T(px, 0, pz + 0.2)); B.add(M.gloss, slab(c, 0.3, 0.015), T(px, 0.7, pz)); B.add(M.gloss, slab(c, 0.03, 0.008), T(px - 0.42, 1.4, pz - 0.05, 0, 1, 1, 1, 0, -0.62)); B.add(M.gloss, box(1.4, 0.06, 0.3), T(px, 0.72, pz + 0.86)); B.add(M.white, box(1.22, 0.02, 0.14), T(px, 0.765, pz + 0.9));
  for (let i = 0; i < 36; i++) if (![2, 6].includes(i % 7)) B.add(M.gloss, box(0.018, 0.016, 0.085), T(px - 0.6 + i * 0.034, 0.782, pz + 0.875)); for (const [x, z] of [[-0.6, 0.6], [0.6, 0.6], [-0.2, -0.85]]) B.add(M.gloss, cyl(0.055, 0.035, 0.66, 14), T(px + x, 0.375, pz + z)); B.add(M.leather, box(0.7, 0.09, 0.34), T(px, 0.47, pz + 1.42)); for (const s of [-1, 1]) B.add(M.gloss, box(0.04, 0.4, 0.3), T(px + s * 0.3, 0.25, pz + 1.42));
  solid(px - 0.75, px + 0.75, pz - 1.1, pz + 1.65, 1.1); pool(px, pz, 4, 0.8); W.map.push({ k: 'soft', x0: px - 0.75, x1: px + 0.75, z0: pz - 1.1, z1: pz + 1 }); W.spots.staff.push({ role: 'pianist', x: px, y: 0.05, z: pz + 1.45, yaw: PI, sit: 0.5 }); W.lamps.push({ x: px, y: 4.0, z: pz + 0.4 }); W.at.piano = [px, pz];
  for (const [x, z] of [[-26.4, -26.4], [-58.8, -26.4], [-26.4, -43.6], [-42.4, -26.4], [-35.6, -44]]) K.palm(x, z);
}

// ---------- the Library: books, leather and a quiet fire ----------
function library(K) {
  const { W, pool, place, put, coffee, patch, rect, M } = K, l = 'Library'; for (const z of [-42.5, -31.3, -28.8]) put('bookcase', -24.72, z, PI / 2, { box: [1.25, 0, 0.46, 3.3] }); for (const z of [-42.4, -39.8, -37.2, -34.6, -32, -29.4]) put('bookcase', -15.28, z, -PI / 2, { box: [1.25, 0, 0.46, 3.3] });
  const f = put('fireplace', -20, -44.72, 0, { box: [1.55, 0.02, 0.62, 2.2] }); fire(K, f.clone().multiply(T(0, 0.16, 0.22)), 1.35, 0.95); pool(-20, -42.8, 4.2, 0.9, '255,125,55'); W.fires.push([-20, -44.4]); W.lamps.push({ x: -20, y: 2.2, z: -42.6 });
  patch(rect(-22.6, -17.4, -43.4, -36.4), M.runner, 0.015, 0.4); place('arm-tan', -21.8, -41.4, PI * 0.62, l); place('arm-tan', -18.2, -41.4, -PI * 0.62, l); place('sofa-tan', -20, -38.4, PI, l); coffee(-20, -40.4, 0, false); K.lampAt(-22.4, -42.8); K.lampAt(-17.6, -42.8); place('arm-tan', -21.4, -32.6, PI / 2, l); place('arm-tan', -18.4, -32.6, -PI / 2, l); coffee(-19.9, -32.6, 0, true); put('arclamp', -21.8, -31.2, PI * 0.6, { round: [0.22, 1] }); pool(-19.9, -32.6, 3, 0.6, '255,190,120');
}

// ---------- the Winter Garden: a long pool under a glass roof ----------
function garden(K) {
  const { B, W, M, plane, solid, pool, place, put, coffee } = K, l = 'Winter Garden', x0 = 25, x1 = 50, z0 = 33, z1 = 39, cx = 37.5, cz = 36;
  const ring = (a, b, c, e, mat, y, h) => { for (const [p, q, r, s] of [[x0 - a, x1 + a, z0 - a, z0 - b], [x0 - a, x1 + a, z1 + b, z1 + a], [x0 - a, x0 - b, z0 - b, z1 + b], [x1 + b, x1 + a, z0 - b, z1 + b]]) B.add(mat, box(q - p, h, s - r, 0.5), T((p + q) / 2, y + h / 2, (r + s) / 2)); void c; void e; };
  ring(0.55, 0, 0, 0, M.marble, 0, 0.42); ring(0.62, 0.02, 0, 0, M.noir, 0.42, 0.05); ring(0.5, 0.46, 0, 0, M.strip, 0.36, 0.02);
  const im = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2), waterMaterial({ depth: 0.8, drops: [[29, cz], [cx, cz], [46, cz]], deep: '#05414f', tile: '#1f8f98' })); im.position.set(cx, 0.36, cz); K.group.add(im); K.track(im, cx, cz); solid(x0 - 0.6, x1 + 0.6, z0 - 0.6, z1 + 0.6, 0.5); W.map.push({ k: 'water', x0, x1, z0, z1 });
  const J = []; for (const x of [29, cx, 46]) { B.add(M.gold, lathe([[0, 0], [0.34, 0], [0.3, 0.1], [0.1, 0.2], [0.08, 0.5], [0.42, 0.72], [0.45, 0.76], [0.1, 0.7], [0.05, 0.85], [0, 0.9]], 32), T(x, 0.3, cz)); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; J.push([x + Math.sin(a) * 0.42, 1.06, cz + Math.cos(a) * 0.42, 1.5, 1.0, a]); } J.push([x, 1.2, cz, 4.2, 0.12, 0], [x, 1.2, cz, 3.8, 0.12, 2]); } for (const s of [-1, 1]) for (let i = 0; i < 9; i++) J.push([26.6 + i * 2.72, 0.5, cz + s * 2.8, 3.4, 1.5, s > 0 ? PI : 0]); jets(K, J, { per: 14, size: 0.007, near: 24 });
  // glass roof on brass ribs under a night sky
  plane(new THREE.MeshBasicMaterial({ map: X.tex(sky()), fog: false }), 45, 20, T(cx, 10.6, 35, 0, 1, 1, 1, PI / 2), [cx, cz]); for (let x = 15; x <= 60; x += 2.5) B.add(M.gold, box(0.07, 0.16, 20), T(x, 8.86, 35)); for (let z = 25; z <= 45; z += 2.5) B.add(M.gold, box(45, 0.1, 0.05), T(cx, 8.88, z)); B.add(M.pane, box(45, 0.02, 20), T(cx, 8.98, 35));
  for (const [x, z] of [[20.4, 31.4], [20.4, 40.4], [54.6, 33], [54.6, 41]]) { put('bed', x, z, 0, { round: [1.25, 0.9] }); K.palm(x, z, 0.32, 1.35); pool(x, z, 3, 0.45, '190,255,210'); }
  for (const x of [28.6, 34, 41, 46.4]) { place(x < 38 ? 'chaise-cream' : 'sofa-cream', x, 42.6, PI, l); coffee(x + 1.8, 42.6); } for (const x of [28, 33, 42, 47]) place('tub-cream', x, 30.6, 0, l); for (const x of [30.5, 44.5]) coffee(x, 30.7);
  // a wall of falling water at the far end
  const fm = fallMaterial(); plane(fm, 9.2, 4.0, T(59.42, 2.25, 35, -PI / 2)); B.add(M.noir, box(0.5, 0.34, 9.8, 0.5), T(59.3, 0.17, 35)); B.add(M.noir, box(0.5, 0.3, 9.8, 0.5), T(59.4, 4.38, 35)); for (const s of [-1, 1]) B.add(M.gold, box(0.4, 4.2, 0.1), T(59.45, 2.3, 35 + s * 4.75)); solid(58.9, 60, 30, 40, 4.5); pool(57.6, 35, 5, 0.7, '140,215,255');
  for (const x of [22, 30, 45, 53]) pool(x, 28.6, 5, 0.5, '255,215,170'); pool(29, cz, 5, 0.5, '130,235,230'); pool(46, cz, 5, 0.5, '130,235,230'); pool(cx, 43, 9, 0.4, '255,215,170'); W.lamps.push({ x: 29, y: 6.5, z: 41 }, { x: 46, y: 6.5, z: 41 }, { x: 37, y: 6.5, z: 30 });
}
