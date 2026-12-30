// What you see while you play: the bar at the bottom with your own seat, the plates over the other seats, and the badges on the cards.
import { CHIPS, short } from './props.js';
import { colourOf } from './rules.js';
import { fmt } from './save.js';
import { $, chipArt, el, figure, fill, ring, set } from './bits.js';

// Where a button goes: the small tools beside the chips, or the quiet line below. Everything else is a main button.
const SMALL = new Set(['min', 'half', 'pot', 'all', 'back']), QUIET = new Set(['lean', 'watch', 'skip']), SWITCH = { auto: 9, quick: 9, stand17: 8, big: 8, floor: 7 };
const art = new Map(), chipFor = v => { if (!art.has(v)) art.set(v, chipArt(CHIPS.find(x => x.v === v).c, short(v))); return art.get(v).cloneNode(true); };

export class Bar {
  // hooks: name() yours, face(canvas) draws your picture, card() opens the players card
  constructor(player, hooks) {
    this.pl = player; this.hooks = hooks; this.sig = null; this.dots = []; this.seats = []; this.v = player.pos.clone(); this.w = player.pos.clone(); this.ring = ring(27, 3); $('me-ring').append(this.ring); $('me').onclick = e => { if (e.detail) e.currentTarget.blur(); hooks.card(); }; this.touch = matchMedia('(max-width:680px)');
  }
  // Your picture and name, drawn again when they change.
  refresh() { this.hooks.face($('me-face')); set($('me-name'), this.hooks.name() || 'You'); }

  draw(game, chips) {
    const bar = $('play'), st = game?.human && this.pl.mode === 'seated' ? game.look?.() || game.state() : null; bar.hidden = !st; $('how').hidden = !st; if (!st) { if (this.sig) { this.sig = null; this.tags([]); this.plates([]); } return; }
    set($('say'), st.say || ''); set($('sub'), st.sub || ''); set($('me-chips'), fmt(chips)); this.clock(game.timer);
    // how much you have on the table, or how far the auto spin is
    const n = game.myBet || 0, m = st.meter, box = $('bet'), tools = [...(st.tools || []), ...st.acts.filter(a => SMALL.has(a.id))]; box.hidden = !m && !n && !tools.length; box.classList.toggle('run', !!m); $('bet-line').hidden = !m && !n; set($('bet-label'), m ? m.label : 'Your bet'); set($('bet-n'), m ? m.text : fmt(n)); $('bet-part').hidden = m?.part == null; if (m?.part != null) $('bet-part').firstElementChild.style.width = (m.part * 100).toFixed(1) + '%';
    const sig = JSON.stringify([st.chips, st.acts, st.past, st.tools, st.switches, st.steps]); if (sig !== this.sig || game !== this.game) { this.game = game; this.build(game, st, tools, sig); } this.tags(game.labels()); this.plates(game.plates?.() || [], game);
  }
  build(game, st, tools, sig) {
    this.sig = sig; const bar = $('play'), kept = bar.contains(document.activeElement) ? document.activeElement.dataset.id : null, go = id => e => { if (e.detail) e.currentTarget.blur(); game.do(id); };
    const button = (a, cls) => { const b = el('button', cls); b.type = 'button'; b.dataset.id = a.id; b.disabled = !!a.off; b.onclick = go(a.id); if (a.tip) b.title = a.tip; return b; }, key = a => a.key && el('kbd', 'under', String(a.key)); this.used = new Set([...st.acts, ...tools].filter(a => !a.off && a.key).map(a => String(a.key)));
    const chips = $('chips-row'), steps = st.steps || []; chips.hidden = !st.chips.length && !steps.length; chips.className = steps.length ? 'steps' : ''; chips.setAttribute('aria-label', steps.length ? 'Bet a spin' : 'Chips');
    chips.replaceChildren(...st.chips.map((c, i) => { const b = button(c, 'chip'); if (c.on !== undefined) b.setAttribute('aria-pressed', !!c.on); b.setAttribute('aria-label', `${fmt(c.v)} chip`); b.append(chipFor(c.v), key({ key: i + 1 })); return b; }), ...steps.map(s => { const b = button(s, 'step'); b.setAttribute('aria-pressed', !!s.on); b.setAttribute('aria-label', s.name); b.append(s.label); if (s.key) b.append(el('kbd', '', String(s.key))); return b; }));
    $('bet-tools').replaceChildren(...tools.map(a => { const b = button(a, 'tool'), k = key(a); b.append(a.label); if (k) b.append(k); if (a.tip) b.title = a.tip; return b; }));
    const main = st.acts.filter(a => !SMALL.has(a.id) && !QUIET.has(a.id) && !a.off), acts = $('acts'); acts.hidden = !main.length; acts.replaceChildren(...main.map(a => { const b = button(a, a.gold ? 'gold' : 'plain'); if (a.on !== undefined) b.setAttribute('aria-pressed', !!a.on); b.append(a.label); const k = key(a); if (k) b.append(k); return b; }));
    const quiet = st.acts.filter(a => QUIET.has(a.id) && !a.off); $('quiet').replaceChildren(...(st.switches || []).map(s => { const b = button(s, 'switch'); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', !!s.on); b.append(el('i'), s.label); if (SWITCH[s.id]) { b.dataset.k = 'Digit' + SWITCH[s.id]; b.append(key({ key: SWITCH[s.id] })); } return b; }), ...quiet.map(a => { const b = button(a, 'plainer'), k = key(a); b.append(a.label); if (k) b.append(k); return b; }));
    const past = $('past'); past.hidden = !st.past?.length; past.setAttribute('aria-label', st.pastName || 'Last results, newest first'); past.replaceChildren(...(st.past || []).map(n => { const l = el('li'); if (n.t) { l.className = n.c; l.textContent = n.t; l.title = n.n; } else { l.className = colourOf(n); l.textContent = n; } return l; }));
    if (kept) (bar.querySelector(`[data-id="${kept}"]:not(:disabled)`) || acts.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
  }
  // The gold ring round your picture drains while the clock runs, and turns amber, then red, in the last five seconds.
  clock(t) { const me = $('me'), s = $('me-secs'); s.hidden = !t; if (!t) { fill(this.ring, 1); if (me.className) me.className = ''; return; } fill(this.ring, t.left / t.full); const c = t.left <= 2.5 ? 'run red' : t.left <= 5 ? 'run amber' : 'run'; if (me.className !== c) me.className = c; set(s, String(Math.ceil(t.left))); }

  // ---------- on the table ----------
  see(at) { const v = this.v.copy(at).project(this.pl.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, off: v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05, near: v.z < 1 && Math.abs(v.x) < 1.5 && Math.abs(v.y) < 1.05 }; }
  // Messages that lie over the table for a moment. Badges and plates keep clear of them.
  above() { return ['toast', 'strip', 'seatbar', 'dock'].map($).filter(e => e && !e.hidden && e.offsetWidth).map(e => e.getBoundingClientRect()); }
  // Totals and results, pinned to the cards.
  tags(list) {
    const box = $('tags'); while (this.dots.length < list.length) { const e = el('span', '', el('b'), el('i')); box.append(e); this.dots.push(e); }
    const put = this.shown = [], over = this.above(); this.dots.forEach((e, i) => {
      const t = list[i]; if (!t) { e.hidden = true; return; } const p = this.see(t.at); e.hidden = p.off; if (p.off) return; const [n, w] = e.children, has = t.n !== undefined; n.hidden = !has; if (has) { set(n, t.soft ? `${t.n - 10}/${t.n}` : String(t.n)); n.className = t.soft ? 'soft' : ''; } w.hidden = !t.text; set(w, t.text || '');
      const c = [t.me ? 'me' : t.dealer ? 'dealer' : 'other', t.on && 'on', has && 'hand', t.win ? 'win' : t.kind].filter(Boolean).join(' '); if (e.className !== c) e.className = c; const key = c + n.textContent + w.textContent; if (e._key !== key) { e._key = key; e._w = e.offsetWidth; e._h = e.offsetHeight; } const m = e._w / 2 + 5; if (!t.me && !t.dealer && (p.x < 0 || p.x > innerWidth)) { e.hidden = true; e._key = null; return; } p.x = Math.max(m, Math.min(innerWidth - m, p.x)); put.push([t.me ? 0 : t.dealer ? 1 : 2, e, p]);
    });
    // Yours comes first, then the dealer's. Every badge takes the nearest free height, so none covers another one or a message.
    const no = over.map(r => [r.left, r.top, r.right, r.bottom]); put.sort((a, b) => a[0] - b[0]); for (const [who, e, p] of put) { const w = e._w / 2 + 3, h = e._h / 2 + 3, side = no.filter(r => p.x + w > r[0] && p.x - w < r[2]), free = y => side.every(r => y + h <= r[1] + 0.5 || y - h >= r[3] - 0.5); const y = [p.y, ...side.flatMap(r => [r[1] - h, r[3] + h])].filter(y => y > h && y < innerHeight - h && free(y)).sort((i, k) => Math.abs(i - p.y) - Math.abs(k - p.y))[0]; if (who === 2 && (y === undefined || Math.abs(y - p.y) > 90)) { e.hidden = true; e._key = null; continue; } if (y !== undefined) p.y = y; no.push([p.x - e._w / 2, p.y - e._h / 2, p.x + e._w / 2, p.y + e._h / 2]); e.style.transform = `translate(-50%,-50%) translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; }
  }
  // Where cards lie on the screen, as boxes. Looked up a few times a second; cards on the move do not count.
  cards(game) {
    const now = performance.now(); if (this.zones && now - this.zoned < 120) return this.zones; this.zoned = now; const l = this.zones = []; if (!game?.g) return l; const fly = new Set(game.moves.map(m => m.o)), eye = this.pl.cam.position, f = innerHeight / 2 / Math.tan(this.pl.cam.fov * Math.PI / 360);
    for (const o of game.g.children) { if (o.rotation.order !== 'YXZ' || o.children.length !== 2 || o.userData.h || !o.visible || fly.has(o)) continue; const w = game.g.localToWorld(this.w.copy(o.position)), d = w.distanceTo(eye), q = this.see(w); if (q.off || d < 0.1) continue; const r = 0.07 * o.scale.x * f / d; l.push([q.x - r, q.y - r * 0.85, q.x + r, q.y + r * 0.85]); } return l;
  }
  // One plate at every other seat: who sits there, their chips, what they bet, whose turn it is and how the round went.
  plates(list, game) {
    const box = $('plates'); while (this.seats.length < list.length) { const f = el('canvas'); f.width = f.height = 72; const e = el('div', 'plate', el('span', 'bust', f), el('span', 'who', el('strong'), el('span')), el('em', 'stake'), el('em', 'mark')); box.append(e); this.seats.push(e); }
    const eye = this.pl.cam.position, small = this.touch.matches, W = small ? 42 : 64, H = small ? 32 : 44, low = ($('play').getBoundingClientRect().top || innerHeight) - 8, top = small ? 118 : 74, over = this.above(), put = [], menu = $('dock').getBoundingClientRect();
    this.seats.forEach((e, i) => {
      const p = list[i], far = p && Math.hypot(p.at.x - eye.x, p.at.z - eye.z), q = p && far < 4.6 && this.see(p.at); if (!q || !q.near || q.y > low || q.y < top) { e.hidden = true; return; } e.hidden = false; q.x = Math.min(Math.max(q.x, W + 10), innerWidth - W - 10); if (q.y > menu.top && q.y - H < menu.bottom + 8) q.x = Math.max(q.x, menu.right + W); put.push([e, q]);
      if (e._who !== p.who) { e._who = p.who; e._pw = 0; e._go = null; figure(e.querySelector('canvas'), { seed: p.name, female: p.who.sex === 'f' }); set(e.querySelector('strong'), p.name); } const bank = fmt(p.bank); if (e._b !== bank.length) { e._b = bank.length; e._pw = 0; } set(e.querySelector('.who span'), bank); const s = e.querySelector('.stake'), m = e.querySelector('.mark'); s.hidden = !p.bet || !!p.badge; set(s, fmt(p.bet)); m.hidden = !p.badge; if (p.badge) { set(m, p.badge.text); const k = 'mark ' + p.badge.kind; if (m.className !== k) m.className = k; } e.classList.toggle('on', !!p.on); e.classList.toggle('out', !!p.out);
    });
    // Each one looks for the nearest free place: not over a card, a badge, a message or another plate. If there is none, it stays away.
    const no = [...over.map(r => [r.left, r.top, r.right, r.bottom]), ...(this.shown || []).filter(([, e]) => !e.hidden).map(([, e, p]) => [p.x - e._w / 2, p.y - e._h / 2, p.x + e._w / 2, p.y + e._h / 2]), ...this.cards(game)], free = (x, y, w) => x >= w + 4 && x <= innerWidth - w - 4 && y - H >= top - 30 && y <= low && !no.some(r => x + w > r[0] && x - w < r[2] && y > r[1] && y - H - 14 < r[3]);
    put.sort((a, b) => b[1].y - a[1].y); for (const [e, q] of put) { const w = (e._pw ||= e.offsetWidth) / 2 + 2, at = [e._go || [0, 0], [0, 0], [0, -1], [-1, 0], [1, 0], [0, -2], [0, 1], [-1, -1], [1, -1]].find(([i, k]) => free(q.x + i * w * 1.1, q.y + k * (H * 0.6), w)); if (!at) { e.hidden = true; e._go = null; continue; } e._go = at; const x = q.x + at[0] * w * 1.1, y = q.y + at[1] * H * 0.6; no.push([x - w, y - H - 14, x + w, y]); e.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  }
}
