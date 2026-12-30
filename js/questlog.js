// Your quests: a round button with a progress ring, a slim drawer that unfolds from it, and a strip that slides out when something moves on.
import { CAST, QUESTS, reward } from './quests.js';
import { fmt } from './save.js';
import { clock } from './wheel.js';
import { $, el, emblem, fill, medal, press, ring, set } from './bits.js';
import { choose, prefs } from './prefs.js';
import { keyed } from './keys.js';

const unit = q => (q.level ? 'Status' : q.chipsWon ? 'chips' : ''), GIVER = { start: 'The house, for your first evening', daily: 'The house, new every day' };
export const meter = k => { const b = el('div', 'meter', el('i')); b.firstChild.style.width = (Math.min(1, k) * 100).toFixed(1) + '%'; return b; };

export class QuestLog {
  // hooks: toast(text, seconds), claimed(result), free(): is there room for a strip now?
  constructor(quests, purse, player, hooks) {
    this.q = quests; this.purse = purse; this.pl = player; this.hooks = hooks; this.on = false; this.wide = new Set(); this.wait = []; this.ring = ring(20, 2.5); $('quest-ring').append(this.ring, emblem('star'));
    $('quest').onclick = e => { if (e.detail) e.currentTarget.blur(); this.toggle(); }; $('quests-close').onclick = () => this.toggle(false); $('strip').onclick = () => { this.hush(); this.show(true); };
  }
  // ---------- open and closed ----------
  // Whether the drawer is open is remembered. At a table it is always folded, unless you open it there yourself.
  toggle(on = !this.on) { choose('drawer', on && this.pl.mode !== 'seated' ? true : on ? prefs.drawer : false); this.show(on); if (on) $('quests').querySelector('button')?.focus({ preventScroll: true }); else if ($('quests').contains(document.activeElement)) document.activeElement.blur(); }
  show(on) { if (on === this.on) return; this.on = on; $('quests').classList.toggle('open', on); $('quests').inert = !on; $('quest').setAttribute('aria-expanded', on); if (on) { this.hush(); this.log(); if (document.pointerLockElement) document.exitPointerLock?.(); } }
  // Called every frame with what is going on: folds the drawer when you sit down and brings it back when you get up.
  update(seated, busy) {
    if (busy && this.busy) { const c = this.cur; this.hush(); if (c && !this.wait.some(w => w.q === c.q && w.a === c.a)) this.wait.unshift(c); }
    if (busy && this.on) { this.back = true; this.show(false); } else if (!busy && this.back) { this.back = false; if (!this.on) this.show(true); }
    if (seated !== this.was) { this.was = seated; if (seated) this.show(false); else if (prefs.drawer && !busy) this.show(true); } const Z = this.q, c = Z.current(), n = Z.claims.length, k = c.q ? Z.value(c.q) / c.q.goal : 0; fill(this.ring, k); $('quest').classList.toggle('ready', n > 0); $('quest-dot').hidden = !n && !c.who; set($('quest-dot'), n ? String(n) : '');
    let name = 'All quests done', sub = 'New daily quests tomorrow', goal = null; if (c.q) { goal = Z.ready(c.q) ? null : c.q.where; name = c.q.name; sub = Z.ready(c.q) ? 'Done. Claim your reward' : c.q.text; } else if (c.who) { goal = CAST[c.who].at; name = `Talk to ${CAST[c.who].short}`; sub = `A new quest is waiting at ${CAST[c.who].place}`; } set($('quest-name'), name); set($('quest-sub'), sub); if (this.on) this.times(); if (this.wait.length && !this.busy && this.hooks.free()) this.next(); return goal;
  }
  // ---------- the drawer ----------
  claim(id, then) { const r = this.q.claim(id); if (!r) return; this.hooks.claimed(r); then?.(r); }
  row(q) {
    const Z = this.q, v = Z.value(q), ready = Z.ready(q), kept = Z.claimed(q), shown = Z.d.track === q.id, open = this.wide.has(q.id), id = 'q-' + q.id, l = el('li', ready ? 'ready' : kept ? 'old' : ''); l.dataset.q = q.id; const again = sel => { this.log(); ($('quest-list').querySelector(sel) || $('quests-close')).focus({ preventScroll: true }); };
    const head = el('button', 'q-head', el('span', 'q-name', q.name), el('span', 'q-n', kept ? 'Claimed' : ready ? 'Done' : `${fmt(v)} / ${fmt(q.goal)}`), kept ? null : meter(v / q.goal)); head.type = 'button'; head.setAttribute('aria-expanded', open); head.setAttribute('aria-controls', id); const more = el('div', 'q-more', el('p', '', q.text), el('p', 'win', `Reward: ${reward(q)}`), el('p', 'from', `From: ${GIVER[q.by] || `${CAST[q.by].name}, ${CAST[q.by].role.toLowerCase()}`}`)); more.id = id; more.hidden = !open;
    if (!kept && !ready) { const b = press('tool', shown ? 'Marked on the map' : 'Mark on the map', () => { Z.track(q.id); again(`[data-q="${q.id}"] .tool`); }); b.setAttribute('aria-pressed', shown); more.append(b); } head.onclick = () => { const on = more.hidden; more.hidden = !on; head.setAttribute('aria-expanded', on); this.wide[on ? 'add' : 'delete'](q.id); };
    l.append(head); if (ready) l.append(press('gold', 'Claim', () => this.claim(q.id, () => again('.gold')))); l.append(more); return l;
  }
  log() {
    const Z = this.q, box = $('quest-list'), top = box.scrollTop, order = l => l.sort((a, b) => Z.ready(b) - Z.ready(a) || Z.claimed(a) - Z.claimed(b)), by = f => order(QUESTS.filter(q => f(q) && Z.active(q))), rows = l => (l.length ? el('ul', 'quests', ...l.map(q => this.row(q))) : null), start = by(q => q.by === 'start'), story = by(q => q.by in CAST);
    const next = Object.keys(CAST).filter(w => Z.offer(w) && !QUESTS.some(q => q.by === w && Z.active(q))).map(w => el('p', 'next', el('strong', '', CAST[w].name), ` has a new quest for you, at ${CAST[w].place}.`)); this.day = el('span', 'left'); this.spin = el('p', 'spin');
    box.replaceChildren(...[start.length ? el('h3', '', 'First steps') : null, rows(start), el('h3', '', 'Today', this.day), rows(order(Z.d.daily.map(id => QUESTS.find(q => q.id === id)))), el('h3', '', 'Story'), rows(story), ...next, !next.length && !story.length ? el('p', 'next', 'You have finished every story quest.') : null, this.spin].filter(Boolean)); box.scrollTop = top; this.times();
    // C claims the first reward. The numbers unfold the quests, but not at a table, where they pick chips.
    const gold = box.querySelector('.quests .gold'); if (gold) keyed(gold, 'KeyC'); if (this.pl.mode !== 'seated') [...box.querySelectorAll('.q-head')].slice(0, 9).forEach((b, i) => { b.dataset.k = 'Digit' + (i + 1); b.querySelector('.q-n').append(el('kbd', '', String(i + 1))); });
  }
  times() { if (!this.day) return; const w = this.purse.wheelWait(); set(this.day, `New in ${clock(this.q.untilNew())}`); set(this.spin, w ? `Prize wheel: next spin in ${clock(w)}` : 'Prize wheel: a spin is ready for you in the Prize Theatre.'); }
  // ---------- the strip ----------
  // One quest at a time, the newest state of it, finished ones first.
  strip(q, done) { this.wait = this.wait.filter(w => w.q !== q); this.wait[done ? 'unshift' : 'push']({ q, done }); if (this.wait.length > 4) this.wait.length = 4; if (this.on) this.log(); }
  won(a) { this.wait.unshift({ a }); }
  next() {
    if (this.on) this.wait = this.wait.filter(w => w.a); const w = this.cur = this.wait.shift(); if (!w) return; const box = $('strip'), Z = this.q, v = w.q && Z.value(w.q);
    box.replaceChildren(...(w.a ? [medal(w.a.kind, w.a.sign, true), el('span', '', el('strong', '', w.a.name), el('span', '', 'Achievement earned'))] : [el('span', '', el('strong', '', w.q.name), el('span', '', w.done ? 'Finished. Claim your reward' : `${fmt(v)} of ${fmt(w.q.goal)} ${unit(w.q)}`.trim())), w.done ? null : meter(v / w.q.goal)].filter(Boolean)), el('kbd', '', 'J')); box.className = 'in' + (w.done || w.a ? ' done' : ''); box.hidden = false; this.busy = true; clearTimeout(this.t); this.t = setTimeout(() => { box.className = ''; this.t = setTimeout(() => { box.hidden = true; this.busy = false; }, 380); }, this.wait.length ? 2600 : 4000);
  }
  hush() { clearTimeout(this.t); $('strip').className = ''; $('strip').hidden = true; this.busy = false; this.wait = this.wait.filter(w => w.a); }
}
