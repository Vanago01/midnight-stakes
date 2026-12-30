// Painted felts for the newer games, and the face of the big wheel.
import * as X from './textures.js';
import { SICBO, CRAPS, BIGSIX, SIX, STOPS, SEATED, place } from './areas.js';

const TAU = Math.PI * 2, GOLD = '#e6c675', CREAM = '#f3ecd9';
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
export function die(g, n, x, y, s, bg = '#f4efe4', ink = '#7c0f1e') { g.fillStyle = bg; g.beginPath(); g.roundRect(x - s / 2, y - s / 2, s, s, s * 0.18); g.fill(); g.fillStyle = ink; for (const [a, b] of PIPS[n]) { g.beginPath(); g.arc(x + a * s * 0.26, y + b * s * 0.26, s * (n === 1 ? 0.13 : 0.09), 0, TAU); g.fill(); } }
const text = (g, t, x, y, size, col = CREAM, font = X.SANS, w) => { g.fillStyle = col; g.font = `${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y, w); };

// Boxes on a rectangular felt.
function boxes(col, w, d, areas, W, extra) {
  const k = W / w, H = Math.round(d * k), P = x => (x + w / 2) * k, Q = z => (z + d / 2) * k;
  return X.canvas(W, H, g => {
    X.felt(g, W, H, col);
    for (const a of areas) {
      const x = P(a.x0), y = Q(a.z0), bw = (a.x1 - a.x0) * k, bh = (a.z1 - a.z0) * k, cx = x + bw / 2, cy = y + bh / 2;
      g.fillStyle = a.red ? 'rgba(140,14,32,.62)' : a.big ? 'rgba(0,0,0,.24)' : 'rgba(0,0,0,.12)'; g.fillRect(x, y, bw, bh); g.strokeStyle = GOLD; g.lineWidth = 3; g.strokeRect(x, y, bw, bh);
      if (a.dice) { const n = a.dice.length, s = Math.min(bh * (a.wide ? 0.5 : 0.42), bw / (n + 0.7)); a.dice.forEach((v, i) => die(g, v, cx + (i - (n - 1) / 2) * s * 1.18, y + bh * (a.wide ? 0.4 : 0.38), s)); text(g, a.pay, cx, y + bh * 0.82, Math.min(22, bh * 0.2), GOLD, X.SANS, bw - 8); }
      else if (a.num) { text(g, a.num === 6 ? 'SIX' : a.num === 9 && areas === CRAPS ? 'NINE' : String(a.num), cx, y + bh * 0.4, Math.min(64, bh * 0.42), GOLD, X.DISPLAY, bw - 10); text(g, a.pay, cx, y + bh * 0.8, Math.min(22, bh * 0.18), CREAM, X.SANS, bw - 8); }
      else if (a.colour) { g.fillStyle = a.colour; g.globalAlpha = 0.85; g.fillRect(x + 8, y + 8, bw - 16, bh - 16); g.globalAlpha = 1; text(g, a.name, cx, y + bh * 0.42, a.name.length > 2 ? 48 : 96, '#fff8e6', X.DISPLAY, bw - 26); text(g, a.pay, cx, y + bh * 0.8, 24, '#fff8e6', X.SANS, bw - 24); }
      else { const two = a.note || bh > 60, s = Math.min(a.big ? 60 : 46, bh * (two ? 0.44 : 0.6)); text(g, a.name.toUpperCase(), cx, y + bh * (two ? 0.4 : 0.54), s, GOLD, X.DISPLAY, bw - 16); if (two) text(g, a.note ? `${a.note}${bw > 400 ? '' : ''}` : a.pay, cx, y + bh * 0.8, Math.min(22, bh * 0.2), CREAM, X.SANS, bw - 12); }
    }
    extra?.(g, P, Q, k); X.grain(g, W, H, 13);
  });
}
export const sicbo = (col, w, d) => boxes(col, w, d, SICBO, 2048, (g, P, Q, k) => { text(g, 'SIC BO', P(0), Q(-0.33), 62, GOLD, X.DISPLAY); text(g, 'Small and Big lose on any triple', P(0), Q(0.49), 24, CREAM); });
export const craps = (col, w, d) => boxes(col, w, d, CRAPS, 2048, (g, P, Q) => { text(g, 'MIDNIGHT CRAPS', P(-0.45), Q(-0.41), 58, GOLD, X.DISPLAY); text(g, 'ONE ROLL BETS & HARD WAYS', P(0.95), Q(-0.37), 28, CREAM); });
export const bigsix = (col, w, d) => boxes(col, w, d, BIGSIX, 1792, (g, P, Q) => { text(g, 'BIG SIX WHEEL', P(0), Q(-0.235), 34, GOLD, X.DISPLAY); });

// Seven places round a half circle.
function round(col, a, b, back, draw) {
  const W = 1664, k = W / (2 * a), H = Math.round((b + back) * k), P = x => W / 2 + x * k, Q = z => (z + back) * k;
  return X.canvas(W, H, g => { X.felt(g, W, H, col); draw(g, P, Q, k); X.grain(g, W, H, 15); });
}
const spots = (g, P, Q, k, kind, paint) => { for (let n = 1; n <= 7; n++) for (const [id, [out, side]] of Object.entries(SEATED[kind])) { const p = place(n, out, side); g.save(); g.translate(P(p.x), Q(p.z)); g.rotate(-p.ry); paint(id, k); g.restore(); } };
const ring = (g, r, label, col, size, fill = 'rgba(0,0,0,.2)') => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = fill; g.fill(); g.strokeStyle = GOLD; g.lineWidth = 4; g.stroke(); text(g, label, 0, 2, size, col, X.DISPLAY, r * 1.8); };
const tile = (g, w, h, label, col, size, fill) => { g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 9); g.fillStyle = fill; g.fill(); g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke(); text(g, label, 0, 2, size, col, X.DISPLAY, w - 8); };
export const threecard = (col, a, b, back) => round(col, a, b, back, (g, P, Q, k) => {
  X.arcText(g, 'THREE CARD POKER', P(0), Q(0), a * k * 0.5, b * k * 0.47, Math.PI / 2, 66, X.DISPLAY, GOLD, 1.12); X.arcText(g, 'Dealer plays with queen high or better', P(0), Q(0), a * k * 0.39, b * k * 0.36, Math.PI / 2, 32, X.SANS, CREAM, 1.08);
  spots(g, P, Q, k, 'threecard', id => (id === 'pair' ? ring(g, 0.043 * k, 'PAIR+', '#ffd9a0', 22, 'rgba(120,14,34,.55)') : id === 'ante' ? tile(g, 0.11 * k, 0.082 * k, 'ANTE', CREAM, 30, 'rgba(0,0,0,.25)') : tile(g, 0.11 * k, 0.082 * k, 'PLAY', CREAM, 30, 'rgba(0,0,0,.12)')));
});
export const war = (col, a, b, back) => round(col, a, b, back, (g, P, Q, k) => {
  X.arcText(g, 'CASINO WAR', P(0), Q(0), a * k * 0.5, b * k * 0.47, Math.PI / 2, 88, X.DISPLAY, GOLD, 1.14); X.arcText(g, 'High card wins · go to war on a tie', P(0), Q(0), a * k * 0.375, b * k * 0.34, Math.PI / 2, 32, X.SANS, CREAM, 1.08);
  spots(g, P, Q, k, 'war', id => (id === 'main' ? ring(g, 0.05 * k, 'BET', GOLD, 36) : ring(g, 0.036 * k, 'TIE', '#9fe0b0', 24, 'rgba(10,80,46,.5)')));
});
export const dragon = (col, a, b, back) => round(col, a, b, back, (g, P, Q, k) => {
  X.arcText(g, 'DRAGON TIGER', P(0), Q(0), a * k * 0.55, b * k * 0.52, Math.PI / 2, 62, X.DISPLAY, GOLD, 1.1);
  for (const [t, x, c] of [['DRAGON', -0.24, '#ffb08c'], ['TIGER', 0.24, '#a9d0ff']]) { g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.roundRect(P(x) - 0.13 * k, Q(0.17), 0.26 * k, 0.2 * k, 12); g.stroke(); text(g, t, P(x), Q(0.27), 40, c, X.DISPLAY); }
  spots(g, P, Q, k, 'dragon', id => ({ dragon: () => tile(g, 0.142 * k, 0.112 * k, 'DRAGON', '#ffd2b8', 25, 'rgba(140,30,12,.5)'), tiger: () => tile(g, 0.142 * k, 0.112 * k, 'TIGER', '#d6e8ff', 25, 'rgba(18,54,120,.5)'), tie: () => tile(g, 0.142 * k, 0.112 * k, 'TIE 11:1', '#c9f5d3', 22, 'rgba(10,80,46,.45)'), suited: () => tile(g, 0.142 * k, 0.112 * k, 'SUITED 50:1', '#f1d9ff', 18, 'rgba(70,24,110,.5)') }[id])());
});
// The big wheel: 54 slices, the first centred at the top, clockwise.
export const wheel = () => X.canvas(1536, 1536, (g, S) => {
  g.translate(S / 2, S / 2); const info = Object.fromEntries(SIX.map(([id, , , c]) => [id, c]));
  STOPS.forEach((id, i) => { const a = i / 54 * TAU - Math.PI / 2, h = TAU / 108; g.fillStyle = info[id]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, S / 2, a - h, a + h); g.fill(); g.strokeStyle = '#f0d48c'; g.lineWidth = 3; g.stroke(); g.save(); g.rotate(a + Math.PI / 2); text(g, id === 'crown' ? '♛' : id === 'star' ? '★' : id, 0, -S * 0.43, id.length > 2 ? 60 : 58, id === '1' ? '#3a2410' : '#fff6df', id.length > 2 ? X.SANS : X.DISPLAY, S * 0.054); g.restore(); });
  const q = g.createRadialGradient(0, 0, 40, 0, 0, S * 0.36); q.addColorStop(0, '#5a1424'); q.addColorStop(1, '#24070e'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, S * 0.36, 0, TAU); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 10; g.stroke();
  for (let i = 0; i < 18; i++) { g.save(); g.rotate(i * TAU / 18); g.fillStyle = i % 2 ? 'rgba(230,198,117,.5)' : 'rgba(230,198,117,.85)'; g.beginPath(); g.moveTo(0, -S * 0.12); g.quadraticCurveTo(26, -S * 0.2, 0, -S * 0.335); g.quadraticCurveTo(-26, -S * 0.2, 0, -S * 0.12); g.fill(); g.restore(); }
});
