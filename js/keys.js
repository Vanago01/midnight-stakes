// The keyboard for everything on the screen: a key printed under each button, and arrow keys that move from button to button.
import { el } from './bits.js';

const NAME = { Escape: 'Esc', Comma: ',', Slash: '?', Space: 'Space', Enter: 'Enter' };
export const keyName = code => NAME[code] || code.replace(/^(Key|Digit)/, '');
export const codeOf = k => (k === 'Space' || k === 'Enter' ? k : /^\d$/.test(k) ? 'Digit' + k : 'Key' + k);
// Print a key on a button and let that key press it. The badge hangs under the button; in a list it stands at the end of the row.
export function keyed(b, code, row) { b.dataset.k = code; const k = el('kbd', row ? '' : 'under', keyName(code)); b.append(k); if (!row) b.classList.add('keyed'); b.setAttribute('aria-keyshortcuts', keyName(code)); return b; }

const seen = e => e.getClientRects().length > 0 && !e.closest('[inert]'), free = e => !e.disabled && e.tabIndex >= 0 && seen(e);
// Press the button in here that carries this key.
export function hit(root, code) { const b = [...root.querySelectorAll(`[data-k="${code}"]`)].find(b => !b.disabled && seen(b)); if (!b) return false; b.click(); return true; }

const DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
// Move the focus to the nearest button that way. Sliders and text fields keep their own left and right.
export function steer(root, code) {
  const d = DIR[code]; if (!d) return false; const now = root.contains(document.activeElement) && document.activeElement !== root ? document.activeElement : null; if (d[0] && now && (now.type === 'range' || now.type === 'text' || now.type === 'radio')) return false;
  const all = [...root.querySelectorAll('button,input,select,a[href]')].filter(free); if (!all.length) return false; if (!now) { all[0].focus({ preventScroll: true }); return true; }
  const box = e => { const r = (e.type === 'radio' || e.type === 'checkbox' ? e.closest('label') || e : e).getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2, r.width / 2, r.height / 2]; }, a = box(now); let best = null, bs = 1e9;
  for (const e of all) { if (e === now) continue; const b = box(e), dx = b[0] - a[0], dy = b[1] - a[1], on = (dx * d[0] + dy * d[1]) - (d[0] ? a[2] + b[2] : a[3] + b[3]) * .8, off = Math.max(0, Math.abs(d[0] ? dy : dx) - (d[0] ? a[3] + b[3] : a[2] + b[2]) * .8); if ((d[0] ? dx * d[0] : dy * d[1]) < 4 || on < -8 || (d[0] && off > 4)) continue; const s = Math.max(0, on) + off * 2.2 + Math.abs(d[0] ? dy : dx) * .06; if (s < bs) { bs = s; best = e; } }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return true; }
  if (d[1]) { let p = now; while (p && p !== root.parentElement && !(p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement; (p || root).scrollBy({ top: d[1] * 90 }); return true; }
  return false;
}
