// Small pieces the screens are built from: elements, drawn emblems, chips, medals, rings and faces.
const NS = 'http://www.w3.org/2000/svg';
export const $ = id => document.getElementById(id);
export const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null && k !== false)); return e; };
export const press = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
export const set = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; } };
// Shapes only: every string that goes in here is written in these files, never something a player typed.
const svg = (box, inside, cls) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', box); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls); s.innerHTML = inside; return s; };

const pip = (x, y) => `M${x} ${y - 1.7}a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z`;
export const EMBLEMS = {
  spade: ['Spade', 'M12 2C9 6.2 4 9.2 4 13.4c0 2.5 1.9 4.2 4.1 4.2 1.3 0 2.3-.5 3-1.4-.2 2-.9 3.9-2.6 5.8h7c-1.7-1.9-2.4-3.8-2.6-5.8.7.9 1.7 1.4 3 1.4 2.2 0 4.1-1.7 4.1-4.2C20 9.2 15 6.2 12 2z'],
  heart: ['Heart', 'M12 21C7 16.6 3 13.2 3 8.8 3 6 5.1 4 7.6 4c1.8 0 3.4 1 4.4 2.7C13 5 14.6 4 16.4 4 18.9 4 21 6 21 8.8c0 4.4-4 7.8-9 12.2z'],
  diamond: ['Diamond', 'M12 1.8l7.2 10.2L12 22.2 4.8 12z'],
  club: ['Club', 'M12 2a4.4 4.4 0 0 0-3.7 6.8 4.4 4.4 0 1 0 2.8 6.4c-.2 2.3-1 4.5-2.6 6.8h7c-1.6-2.3-2.4-4.5-2.6-6.8a4.4 4.4 0 1 0 2.8-6.4A4.4 4.4 0 0 0 12 2z'],
  crown: ['Crown', 'M3.2 17.8L2 6.8l5.5 4.3L12 3.6l4.5 7.5L22 6.8l-1.2 11zM3.5 19.4h17v2h-17z'],
  star: ['Star', 'M12 1.8l3 6.7 7.2.8-5.4 4.9 1.5 7.2-6.3-3.7-6.3 3.7 1.5-7.2L1.8 9.3l7.2-.8z'],
  dice: ['Dice', `M5 2.5h14A2.5 2.5 0 0 1 21.5 5v14a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 19V5A2.5 2.5 0 0 1 5 2.5z${pip(7.5, 7.5)}${pip(16.5, 7.5)}${pip(12, 12)}${pip(7.5, 16.5)}${pip(16.5, 16.5)}`],
  seven: ['Seven', 'M4.5 3h15v3.6c-4.2 4.2-5.9 8.4-6.3 14.4H8.3c.5-5.5 2.5-9.5 5.9-13.2H8v2.4H4.5z'],
  moon: ['Moon', 'M14.8 2.2a10 10 0 1 0 7 14.7A8.4 8.4 0 0 1 14.8 2.2z'],
  shoe: ['Horseshoe', 'M7.2 2.6H3.7C2.8 5 2.3 7.5 2.3 10c0 6.6 4.2 11.7 9.7 11.7s9.7-5.1 9.7-11.7c0-2.5-.5-5-1.4-7.4h-3.5c1 2.4 1.5 4.7 1.5 7 0 4.7-2.6 8.2-6.3 8.2S5.7 14.3 5.7 9.6c0-2.3.5-4.6 1.5-7z'],
};
// A line drawing on a 24 x 24 grid.
export const stroke = (d, cls = 'line-ic') => svg('0 0 24 24', `<path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`, cls);
export const emblem = (id, cls = 'emblem') => svg('0 0 24 24', `<path fill="currentColor" fill-rule="evenodd" d="${(EMBLEMS[id] || EMBLEMS.spade)[1]}"/>`, cls);

// ---------- a chip ----------
export function chipArt(colour, label) {
  const n = String(label), size = n.length < 3 ? 16 : n.length < 4 ? 13.5 : n.length < 5 ? 11.5 : 9.5, spots = [0, 60, 120, 180, 240, 300].map(a => `<path d="M26.6 2.6a30 30 0 0 1 10.8 0l-1.7 8.6a21.3 21.3 0 0 0-7.4 0z" transform="rotate(${a} 32 32)"/>`).join('');
  return svg('0 0 64 69', `<ellipse cx="32" cy="37.5" rx="30" ry="30" fill="${colour}"/><ellipse cx="32" cy="37.5" rx="30" ry="30" fill="#000" opacity=".5"/><g fill="#f7edd6" opacity=".55"><path d="M26.6 63.2l1 3.8h8.8l1-3.8zM4.5 45l-1 4 5 8 3-3zM59.5 45l1 4-5 8-3-3z"/></g>
    <circle cx="32" cy="32" r="30" fill="${colour}"/><g fill="#f7edd6">${spots}</g><circle cx="32" cy="32" r="20.7" fill="none" stroke="#f7edd6" stroke-opacity=".7" stroke-width="1.1" stroke-dasharray="1.3 2.95"/><circle cx="32" cy="32" r="18" fill="#15100d"/><circle cx="32" cy="32" r="17.4" fill="none" stroke="#dcb566" stroke-width="1.1"/><circle cx="32" cy="32" r="30" fill="url(#chip-light)"/>
    <g font-family="Outfit,sans-serif" font-weight="700" font-size="${size}" text-anchor="middle"><text x="32" y="${32 + size * .35 - .7}" fill="#000">${n}</text><text x="32" y="${32 + size * .35 + .4}" fill="#ffe7b3">${n}</text></g>`, 'art');
}

// ---------- a ring that fills or drains ----------
export function ring(r = 26, width = 3) { const s = svg(`0 0 ${2 * r + width + 2} ${2 * r + width + 2}`, '', 'round'), c = r + width / 2 + 1; for (const k of ['back', 'on']) { const o = document.createElementNS(NS, 'circle'); for (const [a, v] of [['cx', c], ['cy', c], ['r', r], ['fill', 'none'], ['stroke-width', width], ['class', k], ['pathLength', 100], ['transform', `rotate(-90 ${c} ${c})`]]) o.setAttribute(a, v); s.append(o); } s.lastChild.setAttribute('stroke-dasharray', '100 100'); return s; }
export const fill = (s, k) => { const v = (100 - Math.max(0, Math.min(1, k)) * 100).toFixed(1); if (s._v !== v) { s._v = v; s.lastChild.setAttribute('stroke-dashoffset', v); } };

// ---------- faces ----------
const hash = t => { let h = 7; for (const c of String(t)) h = Math.imul(h, 31) + c.charCodeAt(0) >>> 0; return h; };
const TONES = [['#4b2230', '#8c4258'], ['#1f3a4d', '#3f6f8c'], ['#23402f', '#4d8061'], ['#4a3417', '#94702f'], ['#35264f', '#6c5296'], ['#4d2a1c', '#9a5a3a'], ['#2b3340', '#606f86'], ['#43203f', '#8a4a80']];
// A plain figure in evening dress: head, hair and shoulders, in one tone. Used for guests, and for you until there is a photo.
export function figure(c, { seed = 'x', female = false, tones } = {}) {
  const g = c.getContext('2d'), w = c.width, h = c.height, k = hash(seed), [a, b] = tones || TONES[k % TONES.length], bg = g.createRadialGradient(w * .5, h * .3, w * .05, w * .5, h * .5, h * .8); bg.addColorStop(0, b); bg.addColorStop(1, a); g.fillStyle = bg; g.fillRect(0, 0, w, h); const s = w / 100, y = (h / w - 1) * 38;
  g.save(); g.scale(s, s); g.translate(0, y); const skin = ['#e9c4a3', '#c99570', '#f0d3b6', '#9a6a4a', '#dcae88'][(k >> 3) % 5], hair = ['#1c1310', '#3a2416', '#0f0d0e', '#6b4a26', '#2a1a14'][(k >> 6) % 5];
  if (female) { g.fillStyle = hair; g.beginPath(); g.ellipse(50, 45, 23, 29, 0, 0, 7); g.fill(); if (k & 1) { g.beginPath(); g.roundRect(27, 42, 46, 36, 14); g.fill(); } }
  g.fillStyle = '#100b0c'; g.beginPath(); g.moveTo(8, 130); g.bezierCurveTo(9, 82, 26, 76, 41, 72); g.lineTo(59, 72); g.bezierCurveTo(74, 76, 91, 82, 92, 130); g.closePath(); g.fill();
  g.fillStyle = skin; g.beginPath(); g.moveTo(42, 56); g.lineTo(58, 56); g.lineTo(59, 73); g.quadraticCurveTo(50, female ? 92 : 84, 41, 73); g.closePath(); g.fill(); if (!female) { g.fillStyle = '#f3ead8'; g.beginPath(); g.moveTo(41, 71); g.lineTo(50, 82); g.lineTo(59, 71); g.lineTo(62, 78); g.lineTo(52, 104); g.lineTo(48, 104); g.lineTo(38, 78); g.closePath(); g.fill(); g.fillStyle = '#100b0c'; g.beginPath(); g.moveTo(43, 80); g.lineTo(50, 84); g.lineTo(57, 80); g.lineTo(57, 88); g.lineTo(50, 85); g.lineTo(43, 88); g.closePath(); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(50, 62, 9, 5, 0, 0, 7); g.fill(); g.fillStyle = skin; g.beginPath(); g.ellipse(50, 43, 15.5, 19.5, 0, 0, 7); g.fill();
  g.fillStyle = hair; g.beginPath(); if (female) { g.moveTo(33, 46); g.bezierCurveTo(33, 20, 67, 20, 67, 46); g.bezierCurveTo(64, 34, 56, 31, 46, 30); g.bezierCurveTo(40, 33, 36, 38, 33, 46); } else { g.moveTo(33.5, 42); g.bezierCurveTo(30, 18, 70, 16, 66.5, 42); g.bezierCurveTo(65, 34, 62, 31, 58, 31); g.bezierCurveTo(50, 33, 42, 30, 38, 32); g.bezierCurveTo(35, 34, 34.5, 38, 33.5, 42); } g.fill(); if (!female && k & 2) { g.globalAlpha = .55; g.beginPath(); g.moveTo(35, 47); g.bezierCurveTo(36, 68, 64, 68, 65, 47); g.bezierCurveTo(62, 57, 57, 54, 50, 54); g.bezierCurveTo(43, 54, 38, 57, 35, 47); g.fill(); g.globalAlpha = 1; }
  g.restore(); const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(.55, 'rgba(8,4,4,0)'); v.addColorStop(1, 'rgba(8,4,4,.5)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
}

// ---------- medals ----------
const METAL = { bronze: ['#f0b48a', '#8a4a24'], silver: ['#f4f6fa', '#7d8794'], gold: ['#fff0bd', '#b57f24'] };
export function medal(kind, sign, on) {
  const [a, b] = on ? METAL[kind] : ['#5a4d40', '#2a221c'], id = 'm' + (medal.n = (medal.n || 0) + 1), teeth = Array.from({ length: 24 }, (_, i) => { const t = i * Math.PI / 12, r = i % 2 ? 26.5 : 29; return `${(32 + Math.sin(t) * r).toFixed(1)},${(32 - Math.cos(t) * r).toFixed(1)}`; }).join(' ');
  return svg('0 0 64 64', `<defs><linearGradient id="${id}" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><polygon points="${teeth}" fill="url(#${id})"/><circle cx="32" cy="32" r="22" fill="#17100d"/><circle cx="32" cy="32" r="22" fill="none" stroke="url(#${id})" stroke-width="1.6"/><path transform="translate(18.8 18.8) scale(1.1)" fill="url(#${id})" fill-rule="evenodd" d="${(EMBLEMS[sign] || EMBLEMS.star)[1]}"/>`, 'medal');
}

// ---------- numbers that roll like a reel ----------
// n as text, like 12,500 or 3.42B: every digit turns past the others and stops, from left to right.
export function reel(text) {
  const box = el('span', 'reel'); box.setAttribute('aria-label', text); let k = 0; for (const ch of text) { if (!/\d/.test(ch)) { const s = el('span', 'still', ch); s.setAttribute('aria-hidden', 'true'); box.append(s); continue; } const strip = el('i'), turns = 1 + (k % 2); for (let i = 0; i <= turns * 10 + +ch; i++) strip.append(el('b', '', String(i % 10))); const d = el('span', 'digit', strip); d.setAttribute('aria-hidden', 'true'); strip.style.setProperty('--n', turns * 10 + +ch); strip.style.setProperty('--w', (0.9 + k * 0.16).toFixed(2) + 's'); k++; box.append(d); } return box;
}
