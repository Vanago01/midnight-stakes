// The players card: the card itself, how it looks, your statistics and your achievements.
import { HIGH, RANKS, nextRank, rank } from './items.js';
import { fmt } from './save.js';
import { KINDS, VARIANTS } from './tables.js';
import { rng } from './util.js';
import { $, EMBLEMS, el, emblem, figure, medal, press, set } from './bits.js';
import { meter } from './questlog.js';
import { keyed } from './keys.js';
import { ACCENTS, ACHIEVEMENTS, MATERIALS, canUse, cleanMotto, cleanName, earned, goalText, progress, ranksOf, titles } from './stats.js';

const W = 1000, H = 630, matOf = id => MATERIALS.find(m => m.id === id) || MATERIALS[0], pct = (a, b) => (b ? Math.round(a / b * 100) + '%' : '0%');
const label = k => (k === 'other' ? 'Other tables' : k === 'slots' ? 'Slots' : k === 'blackjack' ? 'Blackjack' : VARIANTS[k]?.label || KINDS[k]?.label || k);
const span = s => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h} h ${m} min` : `${m} min`; }, day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

// ---------- what a card is made of, all drawn here ----------
function facets(g, r, a, b, light, cols = 9, rows = 6) { // cut stone: flat triangles that catch the light differently
  const p = []; for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) p.push([(x + (x && x < cols ? (r() - .5) * .8 : 0)) * W / cols, (y + (y && y < rows ? (r() - .5) * .8 : 0)) * H / rows]); const mix = (u, v, t) => u.map((c, i) => Math.round(c + (v[i] - c) * t));
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const i = y * (cols + 1) + x, q = [p[i], p[i + 1], p[i + cols + 2], p[i + cols + 1]]; for (const t of r() < .5 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) { const c = mix(mix(a, b, r()), light, r() ** 5 * .3); g.fillStyle = g.strokeStyle = `rgb(${c})`; g.lineWidth = 1; g.beginPath(); t.forEach((k, n) => g[n ? 'lineTo' : 'moveTo'](...q[k])); g.closePath(); g.fill(); g.stroke(); } }
}
function veins(g, r, colour, n, width) { g.lineCap = 'round'; for (let i = 0; i < n; i++) { let x = r() * W * 1.2 - W * .1, y = -20, a = 1.1 + r() * .7; g.strokeStyle = colour; g.globalAlpha = .15 + r() * .5; for (let k = 0; k < 60 && y < H + 30; k++) { const nx = x + Math.cos(a) * 18, ny = y + Math.sin(a) * 18; g.lineWidth = width * (.3 + r() * 1.3); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); a += (r() - .5) * .7; a = Math.max(.25, Math.min(2.6, a)); x = nx; y = ny; } } g.globalAlpha = 1; }
const PAINT = {
  obsidian(g, r) { const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, '#26201f'); q.addColorStop(.45, '#0d0a0b'); q.addColorStop(1, '#1c1615'); g.fillStyle = q; g.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(255,232,196,${.02 + r() * .035})`; g.lineWidth = 1 + r() * 26; const y = r() * H * 1.4 - H * .2; g.beginPath(); g.moveTo(-20, y); g.bezierCurveTo(W * .3, y - 90 + r() * 90, W * .6, y + r() * 90, W + 20, y - 60 + r() * 60); g.stroke(); } },
  ivory(g, r) { const q = g.createLinearGradient(0, 0, W * .4, H); q.addColorStop(0, '#fbf4e2'); q.addColorStop(1, '#e8dabb'); g.fillStyle = q; g.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(150,118,70,${.02 + r() * .05})`; g.lineWidth = .6 + r() * 1.6; const x = r() * W; g.beginPath(); g.moveTo(x, -10); g.bezierCurveTo(x + 26 * r(), H * .3, x - 26 * r(), H * .7, x + 14, H + 10); g.stroke(); } },
  marble(g, r) { const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, '#f6f4f0'); q.addColorStop(1, '#dcd9d4'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.filter = 'blur(14px)'; veins(g, r, '#a9a6a4', 8, 26); g.filter = 'blur(1px)'; veins(g, r, '#77706c', 9, 2.4); g.filter = 'none'; veins(g, r, '#b08c4c', 3, 1.6); },
  emerald(g, r) { facets(g, r, [5, 45, 32], [12, 104, 72], [130, 230, 180]); }, ruby(g, r) { facets(g, r, [58, 4, 18], [150, 14, 42], [255, 150, 160]); }, sapphire(g, r) { facets(g, r, [6, 18, 62], [22, 66, 158], [150, 200, 255]); },
  gold(g, r) { const q = g.createLinearGradient(0, 0, W, H); for (const [t, c] of [[0, '#f7e3a6'], [.3, '#d6a748'], [.5, '#fbeebd'], [.75, '#c48f33'], [1, '#efd388']]) q.addColorStop(t, c); g.fillStyle = q; g.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { const y = r() * H, x = r() * W; g.strokeStyle = r() < .5 ? `rgba(255,250,225,${r() * .16})` : `rgba(92,58,8,${r() * .13})`; g.lineWidth = .5 + r(); g.beginPath(); g.moveTo(x - 260, y); g.lineTo(x + 260, y); g.stroke(); } },
  ice(g, r) { facets(g, r, [196, 218, 232], [246, 251, 255], [255, 255, 255], 11, 7); const q = g.createLinearGradient(0, 0, W, H); for (const [t, c] of [[0, 'rgba(255,170,210,.2)'], [.35, 'rgba(160,220,255,.22)'], [.65, 'rgba(190,255,225,.18)'], [1, 'rgba(225,190,255,.24)']]) q.addColorStop(t, c); g.fillStyle = q; g.fillRect(0, 0, W, H); },
};
export function material(c, id) { const g = c.getContext('2d'); g.save(); g.scale(c.width / W, c.height / H); (PAINT[id] || PAINT.obsidian)(g, rng(id.length * 131 + id.charCodeAt(0))); const q = g.createLinearGradient(0, 0, W * .75, H); q.addColorStop(0, 'rgba(255,255,255,.17)'); q.addColorStop(.38, 'rgba(255,255,255,.03)'); q.addColorStop(.4, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,0,.16)'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.restore(); return c; }

export class PlayersCard {
  // hooks: portrait(canvas) your photo, if the engine has one; changed() after every change of the card
  constructor(purse, player, hooks) {
    this.purse = purse; this.pl = player; this.hooks = hooks; this.tab = 'look'; const box = $('card'); [...box.querySelectorAll('[role=tab]')].forEach((b, i) => keyed(b, 'Digit' + (i + 1), true)); for (const b of box.querySelectorAll('[role=tab]')) { b.onclick = () => this.show(b.dataset.tab); b.onkeydown = e => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; const l = [...box.querySelectorAll('[role=tab]')], n = l[(l.indexOf(b) + (e.key === 'ArrowRight' ? 1 : 2)) % 3]; n.click(); n.focus(); e.preventDefault(); }; }
    this.front();
  }
  get d() { return this.purse.d; }
  get c() { return this.d.card; }
  get name() { return this.c.name; }
  get title() { const t = this.c.title; return t && titles(this.d).includes(t) ? t : rank(this.pl.status); }
  // Your photo if there is one, else a drawn figure.
  face(c) { let ok = false; try { const f = this.hooks.portrait(); if (f) ok = f(c) !== false; } catch (e) { console.warn('No portrait', e); } if (!ok) figure(c, { seed: 'you' + (this.d.look.build || ''), female: this.d.look.build === 'f', tones: ['#2b1a0c', '#b88a42'] }); return c; }
  save() { this.purse.save(); this.paint(); this.hooks.changed(); }

  // ---------- the front of the card ----------
  front() {
    const t = (tag, cls) => (this[cls] = el(tag, cls)); this.bg = el('canvas', 'bg'); this.bg.width = W; this.bg.height = H; this.photo = el('canvas', 'photo'); this.photo.width = 300; this.photo.height = 372;
    $('pass').replaceChildren(this.bg, el('div', 'brand', el('b', '', 'Midnight Stakes'), el('span', '', 'Players card')), t('span', 'sign'), el('div', 'who', this.photo, el('div', '', t('strong', 'nm'), t('span', 'ttl'), t('q', 'motto'))), el('dl', 'facts', el('div', '', el('dt', '', 'Card number'), t('dd', 'no')), el('div', '', el('dt', '', 'Member since'), t('dd', 'since')), el('div', '', el('dt', '', 'Chips'), t('dd', 'chips'))), el('div', 'stand', t('b', 'rk'), t('span', 'to'), this.level = meter(0)));
  }
  paint() {
    const c = this.c, m = matOf(c.mat), pass = $('pass'), s = this.pl.status, n = nextRank(s), was = [...RANKS].reverse().find(r => s >= r[0])[0]; if (this.shown !== m.id) { this.shown = m.id; material(this.bg, m.id); } pass.className = m.ink; pass.style.setProperty('--accent', c.accent); if (this.mark !== c.sign) { this.mark = c.sign; this.sign.replaceChildren(emblem(c.sign)); }
    set(this.nm, c.name || 'Guest of the house'); set(this.ttl, this.title); set(this.motto, c.motto); this.motto.hidden = !c.motto; set(this.no, c.no); set(this.since, new Date(c.since).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })); set(this.chips, fmt(this.purse.free)); set(this.rk, rank(s)); set(this.to, n ? `${fmt(s)} Status. ${n[1]} at ${fmt(n[0])}` : `${fmt(s)} Status. The highest rank`); this.level.firstChild.style.width = (n ? Math.max(2, (s - was) / (n[0] - was) * 100) : 100).toFixed(1) + '%';
  }
  open() { this.face(this.photo); this.paint(); this.show(this.tab); }
  show(tab) { this.tab = tab; for (const b of $('card').querySelectorAll('[role=tab]')) { const on = b.dataset.tab === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; } const box = $('card-body'); box.replaceChildren(...this[tab]()); box.scrollTop = 0; box.setAttribute('aria-labelledby', 'tab-' + tab); }

  // ---------- customise ----------
  look() {
    const c = this.c, d = this.d, field = (id, text, max, clean, note) => { const i = el('input'); i.id = 'card-' + id; i.type = 'text'; i.maxLength = max; i.value = c[id]; i.autocomplete = 'off'; i.spellcheck = false; i.placeholder = note; typing(i); i.oninput = () => { const v = clean(i.value); if (v !== i.value) i.value = v; c[id] = v.trim(); this.save(); }; const l = el('label', 'lab', text); l.htmlFor = i.id; return el('div', 'field', l, i); };
    const pick = el('select'); pick.id = 'card-title'; const own = titles(d); for (const [v, t] of [['', `Your rank: ${rank(this.pl.status)}`], ...own.map(t => [t, t])]) { const o = el('option', '', t); o.value = v; o.selected = v === (own.includes(c.title) ? c.title : ''); pick.append(o); } typing(pick); pick.onchange = () => { c.title = pick.value; this.save(); }; const pl = el('label', 'lab', 'Title'); pl.htmlFor = pick.id;
    const group = (title, cls, list) => el('div', 'group', el('h3', '', title), Object.assign(el('div', cls, ...list), { role: 'group', ariaLabel: title })), mark = (b, k, v) => { b.setAttribute('aria-pressed', c[k] === v); b.onclick = () => { c[k] = v; for (const o of b.parentElement.children) o.setAttribute('aria-pressed', o === b); this.save(); }; return b; };
    const mats = MATERIALS.map(m => { const k = el('canvas'); k.width = 176; k.height = 111; material(k, m.id); const ok = canUse(m, d), b = el('button', 'mat', k, el('strong', '', m.name), el('span', '', ok ? (m.need ? 'Unlocked' : 'Yours from the start') : `${rank(m.need)}: ${fmt(m.need)} Status`)); b.type = 'button'; if (!ok) { b.disabled = true; b.title = `Reach ${fmt(m.need)} Status once to unlock this. You have reached ${fmt(d.stat.status)}.`; } return mark(b, 'mat', m.id); });
    const signs = Object.entries(EMBLEMS).map(([k, [name]]) => { const b = el('button', 'pick', emblem(k)); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); return mark(b, 'sign', k); }), dots = ACCENTS.map(([v, name]) => { const b = el('button'); b.type = 'button'; b.style.setProperty('--c', v); b.title = name; b.setAttribute('aria-label', name); return mark(b, 'accent', v); });
    return [el('div', 'fields', field('name', 'Name', 16, cleanName, 'Up to 16 letters'), el('div', 'field', pl, pick), field('motto', 'Motto', 32, cleanMotto, 'A short line, if you like')), group('Material', 'mats', mats), group('Emblem', 'picks', signs), group('Accent colour', 'dots', dots)];
  }
  // ---------- statistics ----------
  stats() {
    const s = this.d.stat, G = Object.entries(s.games).filter(([, g]) => g.n || g.bet).sort((a, b) => b[1].n - a[1].n), fav = G[0], tile = (v, t, note, wide) => el('div', wide ? 'tile two' : 'tile', el('strong', '', v), el('span', '', t), note ? el('small', '', note) : null);
    const cell = (t, cls) => el('td', cls || '', t), net = v => (v > 0 ? '+' : v < 0 ? '-' : '') + fmt(Math.abs(v)), rows = G.map(([k, g]) => el('tr', '', el('th', '', label(k)), cell(fmt(g.n)), cell(fmt(g.won)), cell(pct(g.won, g.n), 'wide'), cell(g.bet ? net(g.net) : 'Not kept', g.net > 0 ? 'up' : '')));
    return [el('div', 'tiles', tile(fmt(s.n), 'Rounds played'), tile(fmt(s.won), 'Rounds won'), tile(pct(s.won, s.n), 'Win rate'), tile(fmt(s.top), 'Biggest single win'), tile(fmt(s.bet), 'Total wagered', '', true), tile(fav ? label(fav[0]) : 'None yet', 'Favourite game', '', true), tile(fmt(s.best), 'Best streak', s.streak > 1 ? `Now at ${s.streak}` : ''), tile(fmt(s.natural), 'Blackjacks'), tile(fmt(s.jack), 'Jackpots'), tile(span(s.time), 'Time played')),
      el('h3', '', 'Game by game'), rows.length ? el('table', 'games', el('thead', '', el('tr', '', el('th', '', 'Game'), cell('Played'), cell('Won'), cell('Win rate', 'wide'), cell('Result'))), el('tbody', '', ...rows)) : el('p', '', 'Play your first round and it will show up here.'), el('p', 'small', 'Free spins belong to the spin that won them. Money bet, results and streaks are counted since the players card opened.')];
  }
  // ---------- achievements ----------
  medals() {
    const d = this.d, n = ACHIEVEMENTS.filter(a => d.medals[a.id]).length, amount = (a, v) => (a.time ? `${span(v)} of ${span(a.goal)}` : `${fmt(v)} of ${fmt(a.goal)}`);
    return [el('p', 'tally', el('b', '', `${n} of ${ACHIEVEMENTS.length}`), ' earned'), el('ul', 'medals', ...[...ACHIEVEMENTS].sort((a, b) => !!d.medals[b.id] - !!d.medals[a.id]).map(a => { const t = d.medals[a.id], v = progress(a, d); return el('li', t ? 'got' : '', medal(a.kind, a.sign, !!t), el('div', '', el('strong', '', a.name), el('p', '', a.text), t ? el('p', 'win', `Earned ${day(t)}${a.title ? `. Title: ${a.title}` : ''}`) : el('div', 'how', meter(v / a.goal), el('span', '', amount(a, v))))); }))];
  }
}
// Keys typed into a field must not reach the game, or a name with an M in it would open the map. Escape still closes the panel.
export const typing = i => i.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
