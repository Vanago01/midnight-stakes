// Where every bet lies on the newer tables, in metres from the table's centre. The painted felts and the games share these.
const RAD = Math.PI / 180;
const cell = (id, x0, x1, z0, z1, name, pay, o) => ({ id, x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2, name, pay, ...o });
// A row of equal boxes from x0 to x1.
const row = (list, x0, x1, z0, z1) => { const w = (x1 - x0) / list.length; return list.map(([id, name, pay, o], i) => cell(id, x0 + i * w, x0 + (i + 1) * w, z0, z1, name, pay, o)); };
export const inside = (areas, x, z) => areas.find(a => x >= a.x0 && x < a.x1 && z >= a.z0 && z < a.z1) || null;

// The seven places round a half-circle table: the betting circle, and steps towards the dealer (out) or sideways.
export const place = (n, out = 0, side = 0) => { const t = (14 + (n - 1) * 152 / 6) * RAD, x = Math.cos(t) * 1.3 * 0.79, z = Math.sin(t) * 1.15 * 0.775, l = Math.hypot(x, z - 0.05), fx = -x / l, fz = (0.05 - z) / l; return { x: x + fx * out - fz * side, z: z + fz * out + fx * side, ry: Math.atan2(fx, fz) - Math.PI, t }; };

export const TOTALS = { 4: 60, 17: 60, 5: 30, 16: 30, 6: 17, 15: 17, 7: 12, 14: 12, 8: 8, 13: 8, 9: 6, 12: 6, 10: 6, 11: 6 };
export const SICBO = [
  cell('small', -1.25, -0.85, -0.22, 0.02, 'Small', '1 to 1', { big: 1, note: '4 to 10' }), cell('big', 0.85, 1.25, -0.22, 0.02, 'Big', '1 to 1', { big: 1, note: '11 to 17' }),
  ...row([1, 2, 3, 4, 5, 6].map(n => ['d' + n, `Double ${n}`, '10 to 1', { dice: [n, n] }]), -0.85, 0.85, -0.22, -0.1),
  ...row([...[1, 2, 3, 4, 5, 6].map(n => ['t' + n, `Triple ${n}`, '180 to 1', { dice: [n, n, n] }]), ['any', 'Any triple', '30 to 1', {}]], -0.85, 0.85, -0.1, 0.02),
  ...row(Array.from({ length: 14 }, (_, i) => ['s' + (i + 4), `Total ${i + 4}`, `${TOTALS[i + 4]} to 1`, { num: i + 4 }]), -1.25, 1.25, 0.02, 0.17),
  ...row([[1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [2, 3], [2, 4], [2, 5], [2, 6], [3, 4], [3, 5], [3, 6], [4, 5], [4, 6], [5, 6]].map(([a, b]) => [`c${a}${b}`, `${a} and ${b}`, '5 to 1', { dice: [a, b] }]), -1.25, 1.25, 0.17, 0.28),
  ...row([1, 2, 3, 4, 5, 6].map(n => ['n' + n, `Any ${n}`, '1, 2 or 3 to 1', { dice: [n], wide: 1 }]), -1.25, 1.25, 0.28, 0.42),
];

export const CRAPS = [
  cell('dontcome', -1.35, -1.05, -0.3, -0.04, "Don't Come", '1 to 1', { note: 'Bar 12' }),
  ...row([[4, '9 to 5'], [5, '7 to 5'], [6, '7 to 6'], [8, '7 to 6'], [9, '7 to 5'], [10, '9 to 5']].map(([n, p]) => ['p' + n, `Place ${n}`, p, { num: n }]), -1.05, 0.45, -0.3, -0.04),
  cell('come', -1.35, 0.45, -0.04, 0.12, 'Come', '1 to 1', { big: 1, red: 1 }),
  cell('field', -1.35, 0.45, 0.12, 0.26, 'Field', '1 to 1', { note: '2 · 3 · 4 · 9 · 10 · 11 · 12     2 pays double, 12 pays triple' }),
  cell('dont', -1.35, 0.45, 0.26, 0.36, "Don't Pass", '1 to 1', { note: 'Bar 12' }),
  cell('pass', -1.35, 0.45, 0.36, 0.49, 'Pass Line', '1 to 1', { big: 1 }), cell('odds', -1.35, 0.45, 0.49, 0.6, 'Odds', 'true odds', { note: 'up to 3, 4 or 5 times your line bet' }),
  ...row([['h4', 'Hard 4', '7 to 1', { dice: [2, 2] }], ['h6', 'Hard 6', '9 to 1', { dice: [3, 3] }]], 0.55, 1.35, -0.3, -0.12), ...row([['h8', 'Hard 8', '9 to 1', { dice: [4, 4] }], ['h10', 'Hard 10', '7 to 1', { dice: [5, 5] }]], 0.55, 1.35, -0.12, 0.06),
  cell('seven', 0.55, 1.35, 0.06, 0.17, 'Any Seven', '4 to 1', { red: 1 }),
  ...row([['two', 'Two', '30 to 1', { dice: [1, 1] }], ['three', 'Three', '15 to 1', { dice: [1, 2] }], ['eleven', 'Eleven', '15 to 1', { dice: [5, 6] }], ['twelve', 'Twelve', '30 to 1', { dice: [6, 6] }]], 0.55, 1.35, 0.17, 0.34),
  cell('craps', 0.55, 1.35, 0.34, 0.45, 'Any Craps', '7 to 1', {}),
];

export const SIX = [['1', '1 to 1', 24, '#d9c48a'], ['2', '2 to 1', 15, '#2f7d4f'], ['5', '5 to 1', 7, '#a11c30'], ['10', '10 to 1', 4, '#24529c'], ['20', '20 to 1', 2, '#5b2a86'], ['crown', '40 to 1', 1, '#1a1a1f'], ['star', '40 to 1', 1, '#c98a1a']];
export const BIGSIX = row(SIX.map(([id, pay, n, c]) => ['w' + id, { crown: 'Crown', star: 'Star' }[id] || id, pay, { colour: c, count: n }]), -1.12, 1.12, -0.17, 0.17);
// The 54 stops, clockwise from the top, spread so equal symbols never sit together more than the numbers force.
export const STOPS = (() => { const l = []; SIX.forEach(([id, , n], s) => { for (let i = 0; i < n; i++) l.push([(i + (s * 0.37 + 0.21) % 1) / n, id]); }); return l.sort((a, b) => a[0] - b[0]).map(x => x[1]); })();

// Bets that belong to one seat: step towards the dealer, and sideways.
export const SEATED = {
  threecard: { ante: [0.0, 0], play: [-0.105, 0], pair: [0.11, 0] },
  war: { main: [0, 0], tie: [0.0, 0.135] },
  dragon: { dragon: [0.105, -0.075], tiger: [0.105, 0.075], tie: [-0.02, -0.075], suited: [-0.02, 0.075] },
};
