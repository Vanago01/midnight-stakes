// Every texture in the game is painted here at load time: no image downloads.
import * as THREE from 'three';
import { TAU, rng, lerp, clamp, smooth } from './util.js';
import { PRIZES, RED, WHEEL } from './rules.js';

export const DISPLAY = '"Limelight", "Georgia", serif';
export const NEON = '"Tilt Neon", "Trebuchet MS", sans-serif';
export const SANS = '"Outfit", "Segoe UI", sans-serif';

// A picture that changes while you play: kept in ordinary memory, from where it reaches the graphics chip without a wait.
export const lively = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; };
export function canvas(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); if (paint) paint(g, w, h); // in ordinary memory: painted on the graphics chip, a thousand pictures at once can hang it
  return c;
}
export function tex(c, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

// Tileable value noise.
const LAT = (() => { const r = rng(77), a = new Float32Array(65536); for (let i = 0; i < a.length; i++) a[i] = r(); return a; })();
function vnoise(x, y, p) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const m = n => ((n % p) + p) % p;
  const g = (a, b) => LAT[(m(a) * 157 + m(b) * 7919 + p * 31) & 65535];
  return lerp(lerp(g(xi, yi), g(xi + 1, yi), u), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), u), v);
}
export function fbm(u, v, period, oct = 4) {
  let s = 0, a = 0.5, p = period, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(u * p, v * p, p); n += a; a *= 0.5; p *= 2; }
  return s / n;
}
function pixels(w, h, fn) {
  return canvas(w, h, g => {
    const im = g.createImageData(w, h), d = im.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = fn(x / w, y / h, x, y), i = (y * w + x) * 4;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
}
export function grain(g, w, h, amount, seed = 5) {
  const im = g.getImageData(0, 0, w, h), d = im.data, r = rng(seed);
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amount; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
}
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function marble(base, vein, seed, strength = 1, tiles = true) {
  return pixels(512, 512, (u, v, x, y) => {
    const s = seed * 0.137;
    const wx = fbm(u + s, v, 3, 4), wy = fbm(u, v + s, 3, 4);
    const n = fbm(u + wx * 0.55 + s, v + wy * 0.55, 4, 5);
    const line = 1 - Math.abs(n - 0.5) * 2;
    const k = Math.pow(line, 16) * strength + Math.pow(1 - Math.abs(fbm(u + wy * 0.4, v - wx * 0.4 + s, 6, 4) - 0.5) * 2, 30) * strength * 0.5;
    let c = mix(base, vein, clamp(k, 0, 1));
    const cloud = (wx - 0.5) * 26;
    c = [c[0] + cloud, c[1] + cloud, c[2] + cloud];
    if (tiles && (x < 2 || y < 2 || Math.abs(x - 256) < 1.5 || Math.abs(y - 256) < 1.5)) c = mix(c, [70, 55, 40], 0.55);
    return c;
  });
}
export function wood(dark, light, seed) {
  return pixels(512, 512, (u, v) => {
    const warp = fbm(u, v + seed * 0.21, 3, 3);
    const rings = fbm(u * 1 + warp * 0.06, v * 0.0 + seed * 0.31 + Math.floor(u * 4) * 0.17, 32, 3);
    const long = fbm(u, v * 0.25 + seed, 64, 2);
    const g = clamp(rings * 0.7 + long * 0.35 + (warp - 0.5) * 0.5 - 0.05, 0, 1);
    return mix(dark, light, g);
  });
}

// Vegas carpet: one 4 m tile of burgundy with gold and teal scrollwork.
export function carpet({ ground = '#430c18', deep = '#10262c', mid = '#5c1220', petal = '#701a28', line = '#a27a36', pale = '#c39f5c', cool = '#1c414a' } = {}) {
  return canvas(1024, 1024, (g, S) => {
    g.fillStyle = ground; g.fillRect(0, 0, S, S);
    const petals = (cx, cy, n, r1, r2, w, fill, stroke) => {
      for (let i = 0; i < n; i++) {
        g.save(); g.translate(cx, cy); g.rotate((i / n) * TAU);
        g.beginPath(); g.moveTo(0, -r1); g.bezierCurveTo(w, -lerp(r1, r2, 0.3), w, -lerp(r1, r2, 0.75), 0, -r2);
        g.bezierCurveTo(-w, -lerp(r1, r2, 0.75), -w, -lerp(r1, r2, 0.3), 0, -r1);
        if (fill) { g.fillStyle = fill; g.fill(); const s = g.createLinearGradient(0, -r1, 0, -r2); s.addColorStop(0, 'rgba(0,0,0,.5)'); s.addColorStop(0.55, 'rgba(0,0,0,.05)'); s.addColorStop(1, 'rgba(255,225,170,.16)'); g.fillStyle = s; g.fill(); }
        if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3.5; g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -lerp(r1, r2, 0.12)); g.lineTo(0, -lerp(r1, r2, 0.8)); g.stroke(); }
        g.restore();
      }
    };
    const ring = (cx, cy, r, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); };
    const scroll = (cx, cy, rot, dir) => {
      g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(dir, 1);
      g.strokeStyle = line; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath();
      for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU * 1.35, r = 8 + i * 1.5; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke(); g.restore();
    };
    const medallion = (cx, cy, big) => {
      const k = big ? 1 : 0.62;
      g.fillStyle = big ? deep : mid; g.beginPath(); g.arc(cx, cy, 238 * k, 0, TAU); g.fill();
      ring(cx, cy, 238 * k, 8, line); ring(cx, cy, 228 * k, 2, ground); ring(cx, cy, 215 * k, 2.5, pale); for (let i = 0; i < 48; i++) { g.fillStyle = pale; g.beginPath(); g.arc(cx + Math.cos(i / 48 * TAU) * 222 * k, cy + Math.sin(i / 48 * TAU) * 222 * k, 2.6 * k, 0, TAU); g.fill(); }
      petals(cx, cy, 12, 80 * k, 208 * k, 30 * k, petal, line);
      petals(cx, cy, 12, 30 * k, 130 * k, 20 * k, big ? line : cool, null);
      g.fillStyle = pale; g.beginPath(); g.arc(cx, cy, 34 * k, 0, TAU); g.fill();
      g.fillStyle = ground; g.beginPath(); g.arc(cx, cy, 18 * k, 0, TAU); g.fill();
    };
    for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S]]) medallion(x, y, true);
    medallion(S / 2, S / 2, true);
    for (const [x, y] of [[S / 2, 0], [S / 2, S], [0, S / 2], [S, S / 2]]) medallion(x, y, false);
    for (const [x, y] of [[256, 256], [768, 256], [256, 768], [768, 768]]) {
      petals(x, y, 8, 8, 62, 18, line, null);
      for (let i = 0; i < 4; i++) scroll(x + Math.cos(i * Math.PI / 2 + 0.78) * 0, y, i * Math.PI / 2, i % 2 ? 1 : -1);
    }
    grain(g, S, S, 34);
    g.globalAlpha = 0.12; g.strokeStyle = '#000'; g.lineWidth = 1;
    for (let y = 0; y < S; y += 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
  });
}

// One 5 m wide by 9 m tall wall bay, plus the glow its sconce throws on it.
export function wallBay() {
  const W = 640, H = 1152, m = H / 9;
  const map = canvas(W, H, g => {
    const wd = wood([38, 18, 10], [98, 52, 28], 3);
    const pat = g.createPattern(wd, 'repeat');
    g.fillStyle = pat; g.fillRect(0, 0, W, H);
    const Y = y => H - y * m;
    const frame = (x0, y0, x1, y1, w, col = '#b98c42') => {
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x0 - 3, Y(y1) - 3, x1 - x0 + 10, (y1 - y0) * m + 10);
      g.fillStyle = col; g.fillRect(x0, Y(y1), x1 - x0, (y1 - y0) * m);
      g.fillStyle = '#e8c67c'; g.fillRect(x0, Y(y1), x1 - x0, 2);
      return [x0 + w, Y(y1) + w, x1 - x0 - 2 * w, (y1 - y0) * m - 2 * w];
    };
    for (let i = 0; i < 3; i++) { const a = frame(24 + i * 200, 0.32, 216 + i * 200, 1.15, 5); g.fillStyle = pat; g.fillRect(...a); }
    g.fillStyle = '#c19a4e'; g.fillRect(0, Y(1.36), W, 9);
    // damask silk panel
    const a = frame(36, 1.65, W - 36, 6.7, 10);
    g.save(); g.beginPath(); g.rect(...a); g.clip();
    g.fillStyle = '#5b1322'; g.fillRect(...a);
    for (let r = 0; r < 12; r++) for (let q = -1; q < 7; q++) {
      const x = q * 100 + (r % 2) * 50 + 20, y = a[1] + r * 60 + 10;
      g.fillStyle = 'rgba(158,58,72,.42)';
      for (let k = 0; k < 6; k++) { g.save(); g.translate(x, y); g.rotate(k * TAU / 6); g.beginPath(); g.ellipse(0, -16, 6, 14, 0, 0, TAU); g.fill(); g.restore(); }
      g.beginPath(); g.ellipse(x, y + 32, 4, 14, 0, 0, TAU); g.fill();
    }
    g.restore();
    const b = frame(36, 7.0, W - 36, 8.1, 6); g.fillStyle = '#24100b'; g.fillRect(...b);
    g.fillStyle = '#c19a4e'; for (let i = 0; i < 9; i++) { g.save(); g.translate(76 + i * 61, Y(7.55)); g.rotate(Math.PI / 4); g.fillRect(-14, -14, 28, 28); g.fillStyle = '#24100b'; g.fillRect(-8, -8, 16, 16); g.fillStyle = '#c19a4e'; g.restore(); }
    g.fillStyle = '#c19a4e'; g.fillRect(0, Y(8.45), W, 12);
    grain(g, W, H, 12);
  });
  const glow = canvas(W, H, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const spot = (x, y, rx, ry, c) => { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, c); q.addColorStop(0.35, c.replace(/[\d.]+\)$/, '.35)')); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
    const y = H - 3.1 * m;
    spot(W / 2, y - 60, 180, 330, 'rgba(255,176,96,.85)');
    spot(W / 2, y + 50, 130, 200, 'rgba(255,170,90,.6)');
    spot(W / 2, H - 8.6 * m, 460, 120, 'rgba(255,150,70,.4)');
    // multiply by the panel so the light picks up the material's own colour
    g.globalCompositeOperation = 'multiply'; g.drawImage(map, 0, 0);
  });
  return { map, glow };
}

export function ceilingTile() {
  return canvas(512, 512, (g, S) => {
    g.fillStyle = '#17100d'; g.fillRect(0, 0, S, S);
    const q = g.createRadialGradient(S / 2, S / 2, 20, S / 2, S / 2, 330); q.addColorStop(0, '#3a2417'); q.addColorStop(1, '#120b09');
    g.fillStyle = q; g.fillRect(28, 28, S - 56, S - 56);
    g.strokeStyle = '#a67c39'; g.lineWidth = 7; g.strokeRect(28, 28, S - 56, S - 56);
    g.lineWidth = 3; g.strokeRect(52, 52, S - 104, S - 104);
    g.translate(S / 2, S / 2);
    for (let i = 0; i < 16; i++) { g.save(); g.rotate(i * TAU / 16); g.fillStyle = i % 2 ? '#8a642c' : '#b98c42'; g.beginPath(); g.ellipse(0, -84, 13, 50, 0, 0, TAU); g.fill(); g.restore(); }
    g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.fillStyle = '#d9b468'; g.fill();
    g.beginPath(); g.arc(0, 0, 150, 0, TAU); g.strokeStyle = '#a67c39'; g.lineWidth = 5; g.stroke();
  });
}

export function felt(g, w, h, col) {
  g.fillStyle = col; g.fillRect(0, 0, w, h);
  const q = g.createRadialGradient(w / 2, h * 0.45, 50, w / 2, h * 0.45, w * 0.62);
  q.addColorStop(0, 'rgba(255,255,255,.09)'); q.addColorStop(1, 'rgba(0,0,0,.28)');
  g.fillStyle = q; g.fillRect(0, 0, w, h);
}
export function arcText(g, text, cx, cy, rx, ry, mid, size, font, col, spread = 1) {
  g.font = `${size}px ${font}`; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
  const widths = [...text].map(c => g.measureText(c).width * spread), total = widths.reduce((a, b) => a + b, 0);
  const r = (rx + ry) / 2;
  let a = mid + total / r / 2;
  [...text].forEach((c, i) => {
    a -= widths[i] / r / 2;
    g.save(); g.translate(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); g.rotate(a - Math.PI / 2); g.fillText(c, 0, 0); g.restore();
    a -= widths[i] / r / 2;
  });
}

// Table layouts. Each canvas covers the felt's bounding box; canvas top = dealer side.
export function layoutBlackjack(col, a, b, back, { top = 'BLACKJACK PAYS 3 TO 2', rule = 'Dealer must stand on all 17s', low = 'INSURANCE PAYS 2 TO 1', twin = false } = {}) {
  const W = 1664, k = W / (2 * a), H = Math.round((b + back) * k);
  return canvas(W, H, g => {
    felt(g, W, H, col);
    const cx = W / 2, cy = back * k, gold = '#e6c675', white = '#f3ecd9';
    arcText(g, top, cx, cy, a * k * 0.52, b * k * 0.5, Math.PI / 2, top.length > 24 ? 58 : 74, DISPLAY, gold, 1.12);
    arcText(g, rule, cx, cy, a * k * 0.40, b * k * 0.375, Math.PI / 2, 34, SANS, white, 1.1);
    g.strokeStyle = gold; g.lineWidth = 4;
    for (const r of [0.585, 0.65]) { g.beginPath(); g.ellipse(cx, cy, a * k * r, b * k * (r - 0.015), 0, 0.12, Math.PI - 0.12); g.stroke(); }
    arcText(g, low, cx, cy, a * k * 0.617, b * k * 0.602, Math.PI / 2, 30, SANS, white, 1.5);
    for (let i = 0; i < 7; i++) {
      const t = (14 + i * 152 / 6) * Math.PI / 180;
      const x = cx + Math.cos(t) * a * k * 0.79, y = cy + Math.sin(t) * b * k * 0.775;
      for (const e of twin ? [-1, 1] : [0]) {
      g.save(); g.translate(x, y); g.rotate(t - Math.PI / 2); g.translate(e * 0.085 * k, 0);
      g.lineWidth = 6; g.strokeStyle = gold; g.beginPath(); g.arc(0, 0, 50, 0, TAU); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 40, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fill();
      g.fillStyle = gold; g.font = `38px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♠', 0, 2);
      g.restore(); }
    }
    grain(g, W, H, 16);
  });
}
export function layoutRoulette(col, w, d) {
  const W = 2048, k = W / w, H = Math.round(d * k);
  return canvas(W, H, g => {
    felt(g, W, H, col);
    const X = x => (x + w / 2) * k, Z = z => (z + d / 2) * k, line = '#c9bd9c';
    const x0 = -0.50, cw = 0.158, y0 = -0.52, ch = 0.235;
    const cell = (x, y, ww, hh, fill, label, size, rot = 0) => {
      g.fillStyle = fill || 'transparent'; if (fill) g.fillRect(X(x), Z(y), ww * k, hh * k);
      g.strokeStyle = line; g.lineWidth = 4; g.strokeRect(X(x), Z(y), ww * k, hh * k);
      g.save(); g.translate(X(x + ww / 2), Z(y + hh / 2)); g.rotate(rot); g.fillStyle = '#ddd3bd'; g.font = `${size}px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 0, 3); g.restore();
    };
    for (let n = 1; n <= 36; n++) { const c = Math.floor((n - 1) / 3), r = 2 - ((n - 1) % 3); cell(x0 + c * cw, y0 + r * ch, cw, ch, RED.has(n) ? '#8c1020' : '#15120f', String(n), 54, -Math.PI / 2); }
    cell(x0 - 0.17, y0, 0.17, ch * 1.5, '#0c6b3c', '00', 54, -Math.PI / 2); cell(x0 - 0.17, y0 + ch * 1.5, 0.17, ch * 1.5, '#0c6b3c', '0', 54, -Math.PI / 2);
    for (let r = 0; r < 3; r++) cell(x0 + 12 * cw, y0 + r * ch, 0.16, ch, null, '2 to 1', 30, -Math.PI / 2);
    ['1st 12', '2nd 12', '3rd 12'].forEach((t, i) => cell(x0 + i * 4 * cw, y0 + 3 * ch, 4 * cw, 0.17, null, t, 46));
    ['1 to 18', 'EVEN', 'RED', 'BLACK', 'ODD', '19 to 36'].forEach((t, i) => cell(x0 + i * 2 * cw, y0 + 3 * ch + 0.17, 2 * cw, 0.17, t === 'RED' ? '#8c1020' : t === 'BLACK' ? '#15120f' : null, t, 38));
    grain(g, W, H, 14);
  });
}
export function layoutPoker(col, w, d) {
  const W = 1792, k = W / w, H = Math.round(d * k);
  return canvas(W, H, g => {
    felt(g, W, H, col);
    const cx = W / 2, cy = H / 2, gold = '#dfbf72';
    const stadium = (hw, hh) => { g.beginPath(); g.roundRect(cx - hw, cy - hh, hw * 2, hh * 2, hh); g.stroke(); };
    g.strokeStyle = gold; g.lineWidth = 6; stadium(W * 0.375, H * 0.29); g.lineWidth = 2; stadium(W * 0.366, H * 0.27);
    g.lineWidth = 4;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.roundRect(cx - 270 + i * 112, cy - 105, 92, 130, 9); g.stroke(); }
    g.fillStyle = gold; g.textAlign = 'center'; g.font = `64px ${DISPLAY}`; g.fillText('MIDNIGHT STAKES', cx, cy + 105);
    g.font = `30px ${SANS}`; g.fillText("Texas Hold'em", cx, cy + 148);
    grain(g, W, H, 15);
  });
}
export function layoutBaccarat(col, a, b, back) {
  const W = 1792, k = W / (2 * a), H = Math.round((b + back) * k);
  return canvas(W, H, g => {
    felt(g, W, H, col);
    const cx = W / 2, cy = back * k, gold = '#e8ca7e';
    g.strokeStyle = gold; g.lineWidth = 4;
    for (const r of [0.42, 0.535, 0.66, 0.79]) { g.beginPath(); g.ellipse(cx, cy, a * k * r, b * k * r, 0, 0.1, Math.PI - 0.1); g.stroke(); }
    for (let i = 0; i <= 7; i++) { const t = (3 + i * 174 / 7) * Math.PI / 180; g.beginPath(); g.moveTo(cx + Math.cos(t) * a * k * 0.42, cy + Math.sin(t) * b * k * 0.42); g.lineTo(cx + Math.cos(t) * a * k * 0.9, cy + Math.sin(t) * b * k * 0.9); g.stroke(); }
    const row = (txt, r, size, c) => { for (let i = 0; i < 7; i++) arcText(g, txt, cx, cy, a * k * r, b * k * r, (3 + (i + 0.5) * 174 / 7) * Math.PI / 180, size, DISPLAY, c); };
    row('TIE', 0.478, 30, '#9fe0b0'); row('BANKER', 0.598, 33, '#ff9a8c'); row('PLAYER', 0.725, 36, '#a9d0ff');
    for (let i = 0; i < 7; i++) { const t = (3 + (i + 0.5) * 174 / 7) * Math.PI / 180; g.fillStyle = gold; g.font = `46px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(7 - i), cx + Math.cos(t) * a * k * 0.85, cy + Math.sin(t) * b * k * 0.85); }
    for (const [t, s, c] of [['PLAYER', -1, '#a9d0ff'], ['BANKER', 1, '#ff9a8c']]) { const x0 = cx + (s * 0.35 - 0.115 + Math.min(0, s * 0.14)) * k; g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.roundRect(x0, cy + 0.112 * k, 0.37 * k, 0.176 * k, 12); g.stroke(); g.font = `42px ${DISPLAY}`; g.fillStyle = c; g.globalAlpha = 0.75; g.fillText(t, x0 + 0.185 * k, cy + 0.202 * k); g.globalAlpha = 1; }
    g.font = `34px ${DISPLAY}`; g.fillStyle = gold; g.fillText('BACCARAT', cx, cy + 0.185 * k); g.font = `20px ${SANS}`; g.fillText('Tie pays 8 to 1', cx, cy + 0.232 * k); g.fillText('Banker pays 0.95 to 1', cx, cy + 0.268 * k);
    grain(g, W, H, 14);
  });
}
export function wheelNumbers() {
  return canvas(1024, 1024, (g, S) => {
    g.translate(S / 2, S / 2);
    WHEEL.forEach((n, i) => {
      const a0 = (i / 38) * TAU, a1 = ((i + 1) / 38) * TAU;
      g.fillStyle = n === '0' || n === '00' ? '#0b7a42' : RED.has(+n) ? '#b0162a' : '#120f0d';
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, S / 2, a0, a1); g.fill();
      g.strokeStyle = '#d9b468'; g.lineWidth = 3; g.beginPath(); g.moveTo(Math.cos(a0) * 250, Math.sin(a0) * 250); g.lineTo(Math.cos(a0) * S / 2, Math.sin(a0) * S / 2); g.stroke();
      g.save(); g.rotate((a0 + a1) / 2 + Math.PI / 2); g.fillStyle = '#fff'; g.font = `bold 44px ${SANS}`; g.textAlign = 'center'; g.fillText(n, 0, -S / 2 + 58); g.restore();
    });
    g.fillStyle = 'rgba(0,0,0,.38)'; g.beginPath(); g.arc(0, 0, 420, 0, TAU); g.fill();
    g.strokeStyle = '#d9b468'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 422, 0, TAU); g.stroke();
    g.fillStyle = '#4a2412'; g.beginPath(); g.arc(0, 0, 300, 0, TAU); g.fill();
    g.beginPath(); g.arc(0, 0, 300, 0, TAU); g.stroke();
  });
}

// Large amounts in short form: 25K, 1.5M, 100B, 1T.
export const big = n => { for (const [v, s] of [[1e15, 'Q'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M']]) if (n >= v) return String(Math.floor(n / v * 100) / 100) + s; return n >= 1e5 ? String(Math.floor(n / 10) / 100) + 'K' : n.toLocaleString('en-US'); };
export function limitSign(title, tier, min, max) {
  return canvas(384, 288, (g, W, H) => {
    g.fillStyle = '#0b0908'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#d9b468'; g.lineWidth = 8; g.strokeRect(8, 8, W - 16, H - 16);
    g.textAlign = 'center'; g.fillStyle = '#ffe2a0'; g.font = `46px ${DISPLAY}`; g.fillText(title, W / 2, 70, W - 50);
    g.fillStyle = tier.color; g.fillRect(40, 90, W - 80, 38); g.fillStyle = '#0b0908'; g.font = `600 26px ${SANS}`; g.fillText(tier.name, W / 2, 118);
    g.fillStyle = '#fff'; g.font = `600 46px ${SANS}`; g.fillText('Min ' + big(min), W / 2, 185); g.fillText('Max ' + big(max), W / 2, 245);
  });
}

export function neonSign(text, color, { w = 1024, h = 256, font = NEON, size = 150, sub } = {}) {
  return canvas(w, h, g => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${size}px ${font}`;
    const y = sub ? h * 0.42 : h * 0.52;
    let s = size; while (g.measureText(text).width > w * 0.9 && s > 20) { s -= 4; g.font = `${s}px ${font}`; }
    g.shadowColor = color; g.fillStyle = color;
    for (const b of [60, 30, 12]) { g.shadowBlur = b; g.globalAlpha = 0.55; g.fillText(text, w / 2, y); }
    g.globalAlpha = 1; g.shadowBlur = 6; g.fillStyle = '#fff'; g.fillText(text, w / 2, y);
    g.globalAlpha = 0.45; g.fillStyle = color; g.shadowBlur = 0; g.fillText(text, w / 2, y); g.globalAlpha = 1;
    if (sub) { g.font = `${Math.round(size * 0.32)}px ${SANS}`; g.fillStyle = '#ffe7b5'; g.shadowBlur = 8; g.fillText(sub, w / 2, h * 0.8); }
  });
}

export function chipSide(col) {
  return canvas(256, 32, (g, W, H) => {
    g.fillStyle = col; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f5efe0'; for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 4, 0, 12, H);
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, W, 2); g.fillRect(0, H - 2, W, 2);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 4, W, 3);
  });
}
// All 52 cards in a 13 x 4 grid, with the card back in the fifth row.
export function cardSheet() {
  const cw = 240, ch = 337, S = ['♠', '♥', '♦', '♣'], N = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], serif = 'Georgia, "Times New Roman", serif', glyph = '"Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols 2", serif';
  const L = 0.29, M = 0.5, RR = 0.71, P = { 2: [[M, .2], [M, .8]], 3: [[M, .2], [M, .5], [M, .8]], 4: [[L, .2], [RR, .2], [L, .8], [RR, .8]], 5: [[L, .2], [RR, .2], [M, .5], [L, .8], [RR, .8]], 6: [[L, .2], [RR, .2], [L, .5], [RR, .5], [L, .8], [RR, .8]], 7: [[L, .2], [RR, .2], [L, .5], [RR, .5], [L, .8], [RR, .8], [M, .35]], 8: [[L, .2], [RR, .2], [L, .5], [RR, .5], [L, .8], [RR, .8], [M, .35], [M, .65]], 9: [[L, .2], [RR, .2], [L, .4], [RR, .4], [L, .6], [RR, .6], [L, .8], [RR, .8], [M, .5]], 10: [[L, .2], [RR, .2], [L, .4], [RR, .4], [L, .6], [RR, .6], [L, .8], [RR, .8], [M, .3], [M, .7]] };
  return canvas(cw * 13, ch * 5, g => {
    g.fillStyle = '#e9e4d9'; g.fillRect(0, 0, cw * 13, ch * 5); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let c = 0; c < 52; c++) {
      const s = Math.floor(c / 13), r = c % 13, red = s === 1 || s === 2, ink = red ? '#b01226' : '#15131a', x = r * cw, y = s * ch, put = (t, px, py, size, font, flip) => { g.save(); g.translate(x + px * cw, y + py * ch); if (flip) g.rotate(Math.PI); g.font = font.startsWith('bold ') ? `bold ${size}px ${font.slice(5)}` : `${size}px ${font}`; g.fillText(t, 0, 0); g.restore(); };
      g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip(); g.fillStyle = '#ece8de'; g.fillRect(x, y, cw, ch); g.fillStyle = ink;
      for (const f of [0, 1]) { put(N[r], f ? 0.83 : 0.17, f ? 0.88 : 0.13, r === 9 ? 76 : 90, `bold ${serif}`, f); put(S[s], f ? 0.83 : 0.17, f ? 0.695 : 0.315, 58, glyph, f); }
      if (r === 0) put(S[s], 0.5, 0.5, 150, glyph);
      else if (r < 10) for (const [px, py] of P[r + 1]) put(S[s], px === M ? M : px < M ? 0.4 : 0.6, 0.14 + (py - 0.2) * 1.2, 40, glyph, py > 0.5);
      else {
        // court cards: a mirrored art deco portrait
        const X0 = x + cw * 0.31, Y0 = y + ch * 0.07, W0 = cw * 0.38, H0 = ch * 0.86, robe = red ? '#a3182c' : '#1f2f63', gold = '#c8963c';
        g.fillStyle = '#f5e6bf'; g.fillRect(X0, Y0, W0, H0); g.strokeStyle = gold; g.lineWidth = 4; g.strokeRect(X0, Y0, W0, H0);
        for (const f of [0, 1]) {
          g.save(); g.translate(x + cw / 2, y + ch / 2); if (f) g.rotate(Math.PI); g.beginPath(); g.rect(-W0 / 2 + 2, -H0 / 2 + 2, W0 - 4, H0 / 2 - 2); g.clip();
          g.strokeStyle = '#e0c37e'; g.lineWidth = 2; for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(0, -64); g.lineTo(i * 22, -H0 / 2); g.stroke(); }
          g.fillStyle = robe; g.beginPath(); g.moveTo(-60, 0); g.lineTo(-50, -34); g.lineTo(-18, -50); g.lineTo(18, -50); g.lineTo(50, -34); g.lineTo(60, 0); g.fill();
          g.fillStyle = gold; g.beginPath(); g.moveTo(-14, -52); g.lineTo(0, 0); g.lineTo(14, -52); g.fill(); g.strokeStyle = gold; g.lineWidth = 4; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 50, -34); g.lineTo(k * 26, 0); g.stroke(); }
          const hair = r === 11 ? '#8a4a1c' : r === 12 ? '#4a4038' : '#c08a3a'; g.fillStyle = hair; g.beginPath(); g.ellipse(0, -72, r === 11 ? 27 : 23, r === 11 ? 31 : 26, 0, 0, TAU); g.fill();
          g.fillStyle = '#f0cda8'; g.beginPath(); g.ellipse(0, -70, 16, 21, 0, 0, TAU); g.fill(); g.fillRect(-7, -54, 14, 10);
          g.fillStyle = '#2a1a14'; for (const k of [-1, 1]) { g.beginPath(); g.arc(k * 6, -74, 2.2, 0, TAU); g.fill(); g.fillRect(k * 6 - 5, -81, 10, 2); } g.fillStyle = '#a02234'; g.fillRect(-4, -60, 8, 2.5);
          if (r === 12) { g.fillStyle = hair; g.beginPath(); g.moveTo(-15, -64); g.quadraticCurveTo(0, -58, 15, -64); g.lineTo(9, -46); g.lineTo(-9, -46); g.fill(); g.fillStyle = '#a02234'; g.fillRect(-4, -59, 8, 2.5); }
          g.fillStyle = gold; g.beginPath(); if (r === 10) { g.moveTo(-24, -90); g.lineTo(-20, -106); g.lineTo(22, -110); g.lineTo(24, -90); } else { g.moveTo(-24, -90); g.lineTo(-28, -118); g.lineTo(-12, -102); g.lineTo(0, -124); g.lineTo(12, -102); g.lineTo(28, -118); g.lineTo(24, -90); } g.fill(); g.fillStyle = robe; g.fillRect(-24, -94, 48, 5);
          g.restore();
        }
        g.strokeStyle = gold; g.lineWidth = 3; g.beginPath(); g.moveTo(X0, y + ch / 2); g.lineTo(X0 + W0, y + ch / 2); g.stroke();
      }
      g.restore();
    }
    // the back: gold fans on burgundy
    const y = ch * 4; g.save(); g.beginPath(); g.rect(0, y, cw, ch); g.clip(); g.fillStyle = '#ece8de'; g.fillRect(0, y, cw, ch); g.fillStyle = '#5a0d1d'; g.fillRect(14, y + 14, cw - 28, ch - 28); g.beginPath(); g.rect(14, y + 14, cw - 28, ch - 28); g.clip(); g.strokeStyle = '#cf9f4e'; g.lineWidth = 2;
    for (let j = -1; j < 9; j++) for (let i = -1; i < 7; i++) for (const q of [8, 18, 28]) { g.beginPath(); g.arc(14 + i * 42 + (j % 2 ? 21 : 0), y + 34 + j * 42, q, Math.PI, TAU); g.stroke(); }
    g.lineWidth = 5; g.strokeRect(20, y + 20, cw - 40, ch - 40); g.fillStyle = '#5a0d1d'; g.beginPath(); g.arc(cw / 2, y + ch / 2, 44, 0, TAU); g.fill(); g.lineWidth = 4; g.stroke(); g.fillStyle = '#efc877'; g.font = `62px ${DISPLAY}`; g.fillText('M', cw / 2, y + ch / 2 + 3); g.restore();
  });
}
export function chipFace(col, label = 'M') {
  return canvas(128, 128, (g, S) => {
    g.translate(64, 64); g.fillStyle = col; g.beginPath(); g.arc(0, 0, 64, 0, TAU); g.fill();
    g.fillStyle = '#f5efe0'; for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * TAU / 8); g.fillRect(-7, -64, 14, 18); g.restore(); }
    g.strokeStyle = '#f5efe0'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 40, 0, TAU); g.stroke();
    g.font = label === 'M' ? `34px ${DISPLAY}` : `600 ${label.length > 2 ? 32 : 38}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f5efe0'; g.fillText(label, 0, 2);
  });
}

// ---- slot screens: six live canvases that keep spinning ----
// Stakes of each row, and the four bets its machines take.
export const SLOT_BETS = { low: [10, 20, 50, 100], medium: [50, 100, 250, 500], high: [250, 500, 1000, 2500], platinum: [5e3, 1e4, 25e3, 5e4], sapphire: [5e4, 1e5, 25e4, 5e5], emerald: [5e5, 1e6, 25e5, 5e6], ruby: [5e6, 1e7, 25e6, 5e7], onyx: [5e7, 1e8, 25e7, 5e8], diamond: [5e8, 1e9, 25e8, 5e9], crown: [5e9, 1e10, 25e9, 5e10] };
export const SLOT_THEMES = [
  { name: 'Lucky Comet', model: 'classic', a: '#1b1464', b: '#5b2bd6', c: '#6fd3ff' },
  { name: 'Desert Gold', model: 'steady', a: '#5a2503', b: '#d98a1f', c: '#ffd35c' },
  { name: 'Ruby Nights', model: 'bold', a: '#4b0415', b: '#c3123c', c: '#ff7a9a' },
  { name: 'Wild Mustang', model: 'steady', a: '#0e3b2c', b: '#1f9c6a', c: '#9dffd0' },
  { name: 'Neon Sevens', model: 'classic', a: '#170226', b: '#b012c4', c: '#ff62f0' },
  { name: 'Pharaoh', model: 'bold', a: '#06303f', b: '#0e8fb0', c: '#ffe08a' },
];
// Seven, diamond, bell, clover, bar, plum, lemon, cherry, star (wild) and moon (free spins).
export function slotSymbol(g, i, x, y, s) {
  const k = [0, 4, 3, 6, 1, 7, 8, 2, 5, 9][i], ball = (c, a, b, e) => { const q = g.createRadialGradient(-10, -10, 3, 0, 0, 44); q.addColorStop(0, a); q.addColorStop(0.45, b); q.addColorStop(1, e); g.fillStyle = q; }, word = (t, c, y0) => { g.font = `700 25px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = c; g.strokeText(t, 0, y0); g.fillStyle = '#fff'; g.fillText(t, 0, y0); };
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.lineJoin = 'round';
  if (k === 0) { g.font = `96px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e31b2f'; g.strokeStyle = '#ffd76a'; g.lineWidth = 9; g.strokeText('7', 0, 4); g.fillText('7', 0, 4); }
  else if (k === 1) { g.fillStyle = '#111'; g.strokeStyle = '#ffd76a'; g.lineWidth = 6; g.beginPath(); g.roundRect(-44, -20, 88, 40, 8); g.fill(); g.stroke(); g.fillStyle = '#ffe9b0'; g.font = `bold 32px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BAR', 0, 2); }
  else if (k === 2) { g.strokeStyle = '#2c7a2c'; g.lineWidth = 6; g.beginPath(); g.moveTo(-18, 14); g.quadraticCurveTo(-5, -30, 22, -36); g.quadraticCurveTo(14, -8, 20, 14); g.stroke(); for (const cx of [-20, 20]) { const q = g.createRadialGradient(cx - 6, 14, 2, cx, 20, 22); q.addColorStop(0, '#ff9a9a'); q.addColorStop(0.4, '#e0152f'); q.addColorStop(1, '#7c0414'); g.fillStyle = q; g.beginPath(); g.arc(cx, 20, 20, 0, TAU); g.fill(); } }
  else if (k === 3) { const q = g.createLinearGradient(-30, 0, 30, 0); q.addColorStop(0, '#a86a08'); q.addColorStop(0.5, '#ffe48a'); q.addColorStop(1, '#a86a08'); g.fillStyle = q; g.beginPath(); g.moveTo(-38, 26); g.quadraticCurveTo(-26, 10, -26, -8); g.quadraticCurveTo(-22, -38, 0, -38); g.quadraticCurveTo(22, -38, 26, -8); g.quadraticCurveTo(26, 10, 38, 26); g.fill(); g.beginPath(); g.arc(0, 32, 9, 0, TAU); g.fill(); }
  else if (k === 4) { g.fillStyle = '#7fe9ff'; g.beginPath(); g.moveTo(-24, -28); g.lineTo(24, -28); g.lineTo(42, -6); g.lineTo(0, 40); g.lineTo(-42, -6); g.fill(); g.fillStyle = '#d8fbff'; g.beginPath(); g.moveTo(-24, -28); g.lineTo(0, -6); g.lineTo(24, -28); g.fill(); g.fillStyle = '#37b4dc'; g.beginPath(); g.moveTo(-42, -6); g.lineTo(0, -6); g.lineTo(0, 40); g.fill(); }
  else if (k === 6) { g.strokeStyle = '#176b34'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 4); g.quadraticCurveTo(4, 28, 18, 40); g.stroke(); for (let j = 0; j < 4; j++) { g.save(); g.rotate(j * Math.PI / 2 + Math.PI / 4); const q = g.createLinearGradient(0, -42, 0, 0); q.addColorStop(0, '#5fe38a'); q.addColorStop(1, '#0f8a3c'); g.fillStyle = q; g.beginPath(); g.moveTo(0, -2); g.bezierCurveTo(-32, -18, -24, -46, 0, -33); g.bezierCurveTo(24, -46, 32, -18, 0, -2); g.fill(); g.restore(); } }
  else if (k === 7) { ball(0, '#d9a4ff', '#8a35c9', '#3d0f66'); g.beginPath(); g.ellipse(0, 6, 31, 35, 0.12, 0, TAU); g.fill(); g.strokeStyle = 'rgba(50,8,90,.55)'; g.lineWidth = 4; g.beginPath(); g.moveTo(3, -28); g.quadraticCurveTo(15, 5, 3, 38); g.stroke(); g.fillStyle = '#2f9a45'; g.beginPath(); g.ellipse(16, -34, 17, 8, -0.5, 0, TAU); g.fill(); g.strokeStyle = '#6b4a1e'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -27); g.lineTo(-3, -42); g.stroke(); }
  else if (k === 8) { g.rotate(-0.45); ball(0, '#fffbd0', '#ffe13a', '#d99a06'); g.beginPath(); g.moveTo(-44, 0); g.quadraticCurveTo(-34, -7, -29, -14); g.quadraticCurveTo(0, -44, 29, -14); g.quadraticCurveTo(34, -7, 44, 0); g.quadraticCurveTo(34, 7, 29, 14); g.quadraticCurveTo(0, 44, -29, 14); g.quadraticCurveTo(-34, 7, -44, 0); g.fill(); }
  else if (k === 9) { g.fillStyle = '#4b27b5'; g.beginPath(); g.arc(0, 0, 45, 0, TAU); g.fill(); g.strokeStyle = '#ffd76a'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(-4, -9, 25, 0.5, 5.2); g.arc(7, -13, 20, 4.9, 0.8, true); g.fill(); word('FREE', '#2a1170', 27); }
  else { g.fillStyle = '#ffd23f'; g.strokeStyle = '#c0770a'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 21 : 47, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); g.fill(); word('WILD', '#a3182c', 14); }
  g.restore();
}
export class SlotScreen {
  constructor(theme, seed) {
    this.th = theme; this.r = rng(seed * 91 + 3);
    this.c = lively(384, 288); this.g = this.c.getContext('2d'); this.t = tex(this.c, { aniso: 4 });
    this.sym = lively(10 * 72, 72); ((g => { for (let k = 0; k < 10; k++) slotSymbol(g, k, k * 72 + 36, 36, 62); }))(this.sym.getContext('2d'));
    this.reels = Array.from({ length: 5 }, () => ({ off: Math.floor(this.r() * 6), strip: Array.from({ length: 12 }, () => Math.floor(this.r() * 9.4)), stop: 0 }));
    this.phase = this.r() * 6; this.credit = 200 + Math.floor(this.r() * 4000);
    this.draw(0);
  }
  draw(t) {
    const { g, th } = this, cyc = (t + this.phase) % 6.5;
    const bg = g.createLinearGradient(0, 0, 0, 288); bg.addColorStop(0, th.b); bg.addColorStop(1, th.a);
    g.fillStyle = bg; g.fillRect(0, 0, 384, 288);
    this.reels.forEach((r, i) => {
      const stopAt = 2 + i * 0.35;
      if (cyc < stopAt) { r.off += 0.9; r.spin = true; } else if (r.spin) { r.spin = false; r.off = Math.round(r.off); }
      const x = 14 + i * 72;
      g.fillStyle = '#fff8e6'; g.fillRect(x, 18, 68, 208);
      g.save(); g.beginPath(); g.rect(x, 18, 68, 208); g.clip();
      const f = r.off - Math.floor(r.off);
      for (let k = -1; k < 4; k++) { const s = r.strip[(Math.floor(r.off) - k + 1200) % 12]; g.drawImage(this.sym, s * 72, 0, 72, 72, x - 2, 18 + (k + f) * 69, 72, 72); }
      const sh = g.createLinearGradient(0, 18, 0, 226); sh.addColorStop(0, 'rgba(0,0,0,.45)'); sh.addColorStop(0.2, 'rgba(0,0,0,0)'); sh.addColorStop(0.8, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.45)');
      g.fillStyle = sh; g.fillRect(x, 18, 68, 208); g.restore();
    });
    g.strokeStyle = th.c; g.lineWidth = 5; g.strokeRect(10, 15, 364, 214);
    if (cyc > 3.6) { g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 12); g.strokeStyle = '#fff'; g.strokeRect(10, 15, 364, 214); g.globalAlpha = 1; }
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(10, 238, 364, 40);
    g.fillStyle = th.c; g.font = `600 22px ${SANS}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('Credit ' + this.credit, 20, 259); g.textAlign = 'right'; g.fillText('243 ways', 364, 259);
    this.t.needsUpdate = true;
  }
}
export function slotTopper(th) {
  return canvas(384, 256, (g, W, H) => {
    const q = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 240); q.addColorStop(0, th.c); q.addColorStop(0.35, th.b); q.addColorStop(1, th.a);
    g.fillStyle = q; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.25; g.fillStyle = '#fff'; for (let i = 0; i < 24; i += 2) { g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, 300, i * TAU / 24, (i + 1) * TAU / 24); g.fill(); } g.globalAlpha = 1;
    const [l1, l2] = th.name.includes(' ') ? th.name.split(' ') : [th.name, ''];
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = th.a; g.lineWidth = 16; g.fillStyle = '#fff6d8'; g.font = `${l2 ? 84 : 78}px ${DISPLAY}`;
    if (l2) { g.strokeText(l1, W / 2, 84); g.fillText(l1, W / 2, 84); g.strokeText(l2, W / 2, 174); g.fillText(l2, W / 2, 174); } else { g.strokeText(l1, W / 2, H / 2); g.fillText(l1, W / 2, H / 2); }
    g.strokeStyle = '#ffd76a'; g.lineWidth = 8; g.strokeRect(6, 6, W - 12, H - 12);
  });
}

// Big wall screens.
export class JackpotScreen {
  constructor() { this.c = lively(1024, 512); this.g = this.c.getContext('2d'); this.t = tex(this.c, { aniso: 4 }); this.back = lively(1024, 512); this.board(this.back.getContext('2d')); this.draw(0, 1000000); }
  // what never changes is painted once
  board(g) {
    const W = 1024, H = 512;
    const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, '#2b0310'); q.addColorStop(0.5, '#8c0f2b'); q.addColorStop(1, '#2b0310'); g.fillStyle = q; g.fillRect(0, 0, W, H);
    g.save(); g.translate(W / 2, H / 2 + 20); g.globalAlpha = 0.16; g.fillStyle = '#ffcf6b';
    for (let i = 0; i < 18; i++) { g.rotate(TAU / 18); g.beginPath(); g.moveTo(0, 0); g.lineTo(700, -60); g.lineTo(700, 60); g.fill(); } g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe2a0'; g.font = `96px ${DISPLAY}`; g.fillText('GRAND JACKPOT', W / 2, 140);
    g.fillStyle = '#ffcf6b'; g.font = `44px ${SANS}`; g.fillText('chips · on every slot machine', W / 2, 400);
  }
  draw(t, value) {
    const g = this.g, W = 1024, H = 512; g.drawImage(this.back, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `700 150px ${SANS}`; g.fillText(value.toLocaleString('en-US'), W / 2, 290, 900);
    for (let i = 0; i < 40; i++) { const on = (i + Math.floor(t * 5)) % 4 < 2; g.fillStyle = on ? '#fff2c4' : '#7a4a12'; const x = i < 20 ? 26 + i * 51 : 26 + (i - 20) * 51, y = i < 20 ? 24 : H - 24; g.beginPath(); g.arc(x, y, 10, 0, TAU); g.fill(); }
    this.t.needsUpdate = true;
  }
}
export function poster(title, sub, c1, c2, glyph) {
  return canvas(1024, 512, (g, W, H) => {
    const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.28; g.fillStyle = '#fff'; g.font = `480px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(glyph, W * 0.8, H * 0.55); g.globalAlpha = 1;
    g.textAlign = 'left'; g.fillStyle = '#fff3d2'; g.font = `104px ${DISPLAY}`; g.fillText(title, 60, 210); g.font = `44px ${SANS}`; g.fillText(sub, 64, 320);
  });
}
export function prizeWheel() {
  return canvas(1024, 1024, (g, S) => {
    g.translate(S / 2, S / 2);
    let a = -Math.PI / 2;
    for (const { label, pct, col } of PRIZES) {
      const b = a + (pct / 100) * TAU, m = (a + b) / 2;
      const q = g.createRadialGradient(0, 0, 60, 0, 0, S / 2); q.addColorStop(0, '#0009'); q.addColorStop(0.45, '#0000'); q.addColorStop(0.9, '#0000'); q.addColorStop(1, '#0006');
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, S / 2, a, b); g.fill(); g.fillStyle = q; g.fill();
      g.strokeStyle = '#ffdf94'; g.lineWidth = 7; g.stroke();
      g.save(); g.rotate(m); g.fillStyle = '#fff8e2'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = `${pct < 4 ? 34 : pct < 9 ? 44 : 66}px ${DISPLAY}`; g.fillText(label, S / 2 - 30, 0); g.restore();
      a = b;
    }
  });
}

// Damask: the raised pattern of a woven wall cloth, as bumps and as shine and shade.
export function damask(n = 512) {
  const h = canvas(n, n, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.scale(n / 512, n / 512); g.lineCap = g.lineJoin = 'round';
    const leaf = (x, y, a, l, w, c = 0.35) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -l * 0.25, w * (1 + c), -l * 0.7, 0, -l); g.bezierCurveTo(-w * (1 - c), -l * 0.7, -w, -l * 0.25, 0, 0); g.fill(); g.restore(); };
    const unit = (cx, cy) => { g.save(); g.translate(cx, cy); g.fillStyle = g.strokeStyle = '#fff';
      for (const s of [-1, 1]) { g.lineWidth = 9; g.beginPath(); g.moveTo(0, -236); g.bezierCurveTo(s * 30, -150, s * 128, -110, s * 118, 0); g.bezierCurveTo(s * 128, 110, s * 30, 150, 0, 236); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(0, -212); g.bezierCurveTo(s * 24, -140, s * 108, -100, s * 101, 0); g.bezierCurveTo(s * 108, 100, s * 24, 140, 0, 212); g.stroke();
        for (const [x, y, r, l, w] of [[14, 60, 1.15, 62, 15], [12, 34, 0.92, 74, 16], [10, 8, 0.66, 82, 16], [7, -18, 0.4, 88, 15], [10, 84, 1.5, 48, 12], [112, -46, 0.5, 40, 9], [120, 10, 1.9, 40, 9], [104, 70, 2.5, 38, 9], [70, -112, 0.1, 34, 8]]) leaf(s * x, y, s * r, l, w, s * 0.35); g.lineWidth = 6; g.beginPath(); g.moveTo(s * 5, 128); g.bezierCurveTo(s * 40, 150, s * 62, 118, s * 40, 100); g.bezierCurveTo(s * 26, 92, s * 18, 108, s * 30, 114); g.stroke(); }
      leaf(0, 84, 0, 190, 21, 0); leaf(0, 88, Math.PI, 64, 16, 0); g.beginPath(); g.arc(0, 92, 13, 0, TAU); g.fill(); g.fillStyle = '#000'; leaf(0, 66, 0, 148, 9, 0); g.fillStyle = '#fff'; leaf(0, 50, 0, 108, 4, 0); g.restore(); };
    for (const [cx, cy] of [[256, 256], [0, 0], [512, 0], [0, 512], [512, 512]]) unit(cx, cy);
  });
  const at = h.getContext('2d').getImageData(0, 0, n, n).data, H = (x, y) => { x = (x + n) % n; y = (y + n) % n; const v = at[(y * n + x) * 4] / 255; return v * 1.6 + (v > 0.5 ? (y % 3) * 0.12 : (x % 3) * 0.16 + ((y >> 1) % 2) * 0.05); };
  const bump = pixels(n, n, (u, v, x, y) => { const dx = H(x - 1, y) - H(x + 1, y), dy = H(x, y + 1) - H(x, y - 1), l = Math.hypot(dx, dy, 1.6); return [128 + dx / l * 127, 128 + dy / l * 127, 128 + 1.6 / l * 127]; });
  return [bump, pixels(n, n, (u, v, x, y) => { const k = at[(y * n + x) * 4] / 255, t = ((k > 0.5 ? y : x) % 3) * 7; return [168 - k * 78 + t, 92 + k * 74 - t, 0]; })];
}
// Which floors are polished, seen from above: red is how much, green is their height.
export function polish(W, D, list, k = 4) {
  return canvas(W * k, D * k, g => { g.fillStyle = '#000'; g.fillRect(0, 0, W * k, D * k); for (const { geo, y, v } of [...list].sort((a, b) => a.y - b.y)) { const p = geo.attributes.position, ix = geo.index?.array, n = ix ? ix.length : p.count; g.fillStyle = g.strokeStyle = `rgb(${Math.round(v * 255)},${Math.round(y * 100)},0)`; g.beginPath(); for (let i = 0; i < n; i += 3) for (let j = 0; j < 3; j++) { const q = ix ? ix[i + j] : i + j, X = (p.getX(q) + W / 2) * k, Y = (p.getZ(q) + D / 2) * k; j ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.fill(); g.lineWidth = 1; g.stroke(); } });
}

// Floor light: pools under lamps, contact shading under furniture.
export function floorLight(W, D, pools, shades, k = 24) {
  const w = W * k, h = D * k;
  return canvas(w, h, g => {
    g.fillStyle = 'rgb(33,27,24)'; g.fillRect(0, 0, w, h);
    const X = x => (x + W / 2) * k, Z = z => (z + D / 2) * k;
    g.globalCompositeOperation = 'lighter';
    for (const { x, z, r, c, i } of pools) {
      const q = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * k);
      q.addColorStop(0, `rgba(${c},${i})`); q.addColorStop(0.45, `rgba(${c},${i * 0.5})`); q.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = q; g.fillRect(X(x - r), Z(z - r), r * 2 * k, r * 2 * k);
    }
    g.globalCompositeOperation = 'multiply';
    for (const s of shades) { // each blur only looks at the place around its own shadow: over the whole floor it takes seconds, and could hang the graphics chip
      const x0 = Math.floor(X(s.r ? s.x - s.r : s.x0)) - 24, z0 = Math.floor(Z(s.r ? s.z - s.r : s.z0)) - 24, x1 = Math.ceil(X(s.r ? s.x + s.r : s.x1)) + 24, z1 = Math.ceil(Z(s.r ? s.z + s.r : s.z1)) + 24;
      g.save(); g.beginPath(); g.rect(x0, z0, x1 - x0, z1 - z0); g.clip(); g.filter = 'blur(7px)';
      g.fillStyle = `rgba(20,12,10,${s.a ?? 0.8})`; g.beginPath();
      if (s.r) g.arc(X(s.x), Z(s.z), s.r * k, 0, TAU); else g.rect(X(s.x0), Z(s.z0), (s.x1 - s.x0) * k, (s.z1 - s.z0) * k);
      g.fill(); g.restore();
    }
  });
}
