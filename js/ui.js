// HUD, minimap, full map, settings and prompts.
import { areaAt } from './world.js';
import { fmt, START } from './save.js';
import { PRIZES } from './rules.js';
import { DRINKS, SMOKES, drinkOf, rank, smokeOf } from './items.js';
import { CAST, reward } from './quests.js';
import { guideFor, writeGuide, GUIDE } from './guide.js';
import { TIERS } from './tables.js';
import { FREE, JACKPOT, MODELS, SYMBOLS, returnOf } from './games.js';
import * as T from './textures.js';
import { $, el, press, reel, set } from './bits.js';
import { Bar } from './bar.js';
import { PlayersCard, typing } from './card.js';
import { QuestLog, meter } from './questlog.js';
import { cleanName, count, earned } from './stats.js';
import { choose, fillPrefs, onKeep, prefs } from './prefs.js';
import { keyed, keyName } from './keys.js';
import { Dock } from './dock.js';
import { Bag } from './bag.js';
import { Finder } from './finder.js';
import { plan, stone, you } from './atlas.js';

const KEY = 'midnight-stakes.settings';
export function loadSettings() { const d = { quality: 'medium', sens: 1, fps: false }; try { return { ...d, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return d; } }
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }

const on = ui => (ui.noLock ? 'Drag to look around' : 'Click to look around with the mouse') + ', or use the arrow keys';
// The keys printed under the fixed buttons.
const KEYS = { purse: 'KeyP', quest: 'KeyJ', 'btn-menu': 'KeyN', how: 'Slash', stand: 'KeyQ', me: 'Digit0', 'host-take': 'Enter', forfeit: 'KeyF', reset: 'KeyR', 'reset-yes': 'KeyY', 'reset-no': 'KeyN', mix: 'KeyR', 'quests-close': 'Escape' };
// Panels that a key opens and closes from anywhere, and what is picked first when a panel opens.
export const PANELS = { KeyM: 'map', KeyH: 'help', KeyJ: 'quests', KeyP: 'card', KeyN: 'menu', KeyI: 'bag', KeyO: 'fits', KeyL: 'find', KeyK: 'suite', KeyY: 'friends', Comma: 'settings' };
const FIRST = { bag: '#bag-pocket button:not(:disabled)', fits: '#fits-list button', find: '#find-list button:not(:disabled)', suite: '#suite-tiers [aria-pressed=true]', friends: '#friends-list button:not(:disabled)', map: '#map-go button:not(:disabled)', lift: '#lift-list button:not(:disabled)', drinks: '#drink-list button:not(:disabled)', menu: '#menu nav button', settings: '#settings input:checked' };
const spins = m => `${m.tier.name} · ${fmt(m.tier.min)} to ${fmt(m.tier.max)} a spin`;

export class UI {
  constructor(W, player, settings, on, purse) {
    fillPrefs(settings.table); settings.table = prefs; onKeep(() => saveSettings(settings));
    // every round, drink and spin is counted here, once, before anyone else hears of it
    const tell = purse.tell; purse.tell = (t, e = {}) => { count(purse.d, t, e); if (t === 'round' || t === 'forfeit') purse.save(); if (t === 'round' && e.net >= 1000 && e.net >= (e.bet || 0) * 8) this.prize(e.net, e.jack ? 'Grand jackpot' : 'You win'); if (t === 'wheel') { const w = PRIZES.find(p => p.id === e.prize); if (w?.chips >= 2000) this.prize(w.chips, 'Prize wheel'); } if (t === 'outfit') this.fresh = false; tell?.(t, e); };
    this.quests = on.quests; this.purse = purse; this.on = on; this.pl = player; this.portrait = null; this.tick = this.clocked = 0; this.modal = null;
    this.card = new PlayersCard(purse, player, { portrait: () => this.portrait, changed: () => { this.fresh = false; } }); this.table = new Bar(player, { name: () => this.card.name, face: c => this.card.face(c), card: () => this.open('card') }); this.book = new QuestLog(on.quests, purse, player, { free: () => !this.busy && $('toast').hidden, claimed: r => { this.toast(r.text + (r.q.item ? ' It is in your wardrobe.' : ''), 6); if (r.q.chips >= 1000) this.prize(r.q.chips, r.q.name); } });
    $('purse').onclick = e => { if (e.detail) e.currentTarget.blur(); this.open('card'); }; for (const i of [$('new-name')]) { typing(i); i.oninput = () => { const v = cleanName(i.value); if (v !== i.value) i.value = v; purse.d.card.name = v.trim(); purse.save(); this.fresh = false; }; i.onkeydown = e => { if (e.key === 'Enter') this.close(); }; }
    for (const r of document.querySelectorAll('input[name=timer]')) { r.checked = r.value === prefs.timer; r.onchange = () => choose('timer', r.value); } const quick = $('fast-on'); quick.checked = prefs.fast; quick.onchange = () => choose('fast', quick.checked);
    this.queue = []; for (const [id, c] of Object.entries(KEYS)) keyed($(id), c); for (const b of document.querySelectorAll('[data-close]')) keyed(b, b.classList.contains('gold') ? 'Enter' : 'Escape'); for (const b of document.querySelectorAll('#menu [data-open]')) keyed(b, Object.keys(PANELS).find(k => PANELS[k] === b.dataset.open), true);
    this.dock = new Dock(player, { open: id => this.toggle(id), emote: id => on.emote(id), drinks: () => on.menu() }); this.bag = new Bag(purse, player, on.studio, { held: on.held, say: t => this.toast(t, 5), close: () => this.close(), trip: on.trip, drinks: () => { this.close(); on.menu(); } }); this.find = new Finder(purse, player, W, { floors: on.floors, made: on.made, trip: on.trip, suite: on.suite }); $('mix').onclick = () => this.bag.mix();
    this.names = Object.keys(CAST).map(who => { const s = el('span', '', el('b', '', '!'), el('strong', '', CAST[who].name), el('i', '', CAST[who].role), el('u')); $('cast').append(s); return { who, s, p: on.person(who) }; });
    $('host-take').onclick = e => { purse.loan(); if (e.detail) e.target.blur(); this.toast('Vivian slides 500 chips across to you.'); };
    $('forfeit').onclick = () => { this.close(); on.forfeit(); }; $('how').onclick = () => { const t = on.game()?.table, k = t && guideFor(t); if (k) { $('guide-name').textContent = `How to play ${GUIDE[k][0]}`; writeGuide($('guide-text'), k); this.open('rules-guide'); } else if (t) this.open('rules-' + t.kind); };
    const row = $('reset-row'), ask = $('reset'); const back = () => { row.hidden = true; ask.hidden = false; }; ask.onclick = () => { row.hidden = false; ask.hidden = true; $('reset-no').focus(); }; $('reset-no').onclick = () => { back(); ask.focus(); }; $('reset-yes').onclick = () => { const ok = on.reset(); back(); this.close(); this.toast(ok ? `Fresh start: you have ${fmt(START)} chips and the House outfit.` : 'Stand up from your seat first, then reset.'); };
    this.W = W; this.pl = player; this.floor(); this.mini = $('mini').getContext('2d'); this.s = settings;
    $('sit').onclick = () => on.act(); $('stand').onclick = () => on.stand(); $('mini').onclick = () => this.open('map');
    $('btn-menu').onclick = () => this.toggle('menu'); for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => this.open(b.dataset.open);
    for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => this.close();
    for (const p of document.querySelectorAll('.panel')) p.addEventListener('pointerdown', e => { if (e.target === p) this.close(); });
    for (const r of document.querySelectorAll('input[name=quality]')) { r.checked = r.value === settings.quality; r.onchange = () => { settings.quality = r.value; saveSettings(settings); on.quality(r.value); }; }
    const sens = $('sens'); sens.value = settings.sens; $('sens-out').textContent = Number(settings.sens).toFixed(1); player.sens = +settings.sens; sens.oninput = () => { settings.sens = player.sens = +sens.value; $('sens-out').textContent = player.sens.toFixed(1); saveSettings(settings); };
    for (const k of ['master', 'music', 'crowd', 'effects']) { const r = $('vol-' + k), out = $('vol-' + k + '-out'), show = () => { out.textContent = Math.round(settings.sound[k] * 100) + '%'; }; r.value = settings.sound[k]; show(); r.oninput = () => { settings.sound[k] = +r.value; show(); on.sound.levels(); saveSettings(settings); }; r.onchange = () => { if (k === 'effects' || k === 'master') on.sound.play('chips'); }; }
    const f = $('fps-on'); f.checked = settings.fps; $('fps').hidden = !settings.fps; f.onchange = () => { settings.fps = f.checked; $('fps').hidden = !f.checked; saveSettings(settings); };
  }
  // The open panel. The quest drawer counts as one for the keys, but the game goes on behind it.
  get panel() { return this.modal || (this.book.on ? 'quests' : null); }
  get busy() { return !!this.modal || this.on.wheel.on || document.body.classList.contains('studio'); }
  floor() { this.plan = plan(this.on.made(this.W.floor), this.on.floors[this.W.floor - 1], 12); }
  // The lift: one button per floor, with what you need to play there.
  lift() {
    const s = this.purse.d.suite; $('lift-list').replaceChildren(...[...this.on.floors].reverse().map(f => { const b = keyed(document.createElement('button'), 'Digit' + f.n, true), here = f.n === this.W.floor, lo = TIERS[f.tiers[0]].min, hi = TIERS[f.tiers[1]].max; b.style.setProperty('--c', f.glow); b.disabled = here; b.prepend(el('i', '', String(f.n)), el('strong', '', f.name), el('span', '', f.own ? `${s.open ? 'Open to your friends' : 'Only for you'}: ${TIERS[s.tier].name.toLowerCase()}, ${s.company ? 'with company' : 'no other guests'}${here ? '. You are here.' : ''}` : `Tables from ${fmt(lo)} to ${fmt(hi)}${here ? '. You are here.' : this.purse.free < lo ? '. You can visit, but not bet yet.' : ''}`)); b.onclick = () => this.on.ride(f.n); const l = document.createElement('li'); l.append(b); return l; }));
  }
  // The drinks menu: at the bar, from a waiter, or at your seat.
  menu() {
    const d = this.purse.d, at = this.on.held.where(), row = (i, n0) => {
      const gift = i.sip && i.price && (this.on.held.vip || d.free.drink > 0), b = document.createElement('button'), n = document.createElement('strong'), t = document.createElement('span'), p = document.createElement('b'); n.textContent = i.name; t.textContent = i.note + (i.count && d.smokes[i.id] ? `. You have ${d.smokes[i.id]}.` : ''); p.textContent = gift || !i.price ? 'Free' : fmt(i.price); b.append(n, t, p); keyed(b, 'Digit' + (n0 + 1 + (i.sip ? 0 : DRINKS.length)) % 10, true); b.disabled = !gift && i.price > this.purse.free;
      b.onclick = () => { const e = this.on.held.order(i.id); this.close(); this.toast(e || (i.count ? `${i.name}: you have ${d.smokes[i.id]}. Press G to light one.` : `${i.name}${at === 'seat' ? ' is on its way' : ', coming up'}. Press F to sip.`)); }; const l = document.createElement('li'); l.append(b); return l;
    };
    this.set($('drinks-note'), (this.on.held.vip ? 'In the VIP room every drink is on the house. ' : d.free.drink > 0 ? `You have ${d.free.drink === 1 ? 'a free drink' : d.free.drink + ' free drinks'}. Pick any drink you like. ` : '') + 'Drinks and smokes are only for show and never change the odds.'); $('drink-list').replaceChildren(...DRINKS.map(row)); $('smoke-list').replaceChildren(...SMOKES.map(row));
  }
  // What you are holding, with the keys to use it.
  hands() {
    const d = this.purse.d, h = this.on.held, at = h.where(), out = [], box = $('hands'); if (d.drink) out.push(['sip', 'F', d.drink.left > 0 ? `Sip ${drinkOf(d.drink.id).name.toLowerCase()}` : 'Empty glass']);
    const live = this.pl.mode === 'seated' && (this.pl.seat?.table || this.pl.seat?.machine), s = d.lit?.id || (d.smokes[d.smokes.pick] ? d.smokes.pick : ['cig', 'cigar'].find(i => d.smokes[i] > 0)); if (s) out.push(['drag', 'G', d.lit ? (d.lit.on ? 'Take a drag' : 'Light it') : `Light a ${smokeOf(s).one.toLowerCase()} (${d.smokes[s]} left)`]);
    if (d.lit || d.drink) out.push(['putDown', live ? 'W' : 'X', d.lit ? 'Put it out' : 'Give back the glass']); const who = this.on.near(), sit = $('sit'); if (who && (sit.hidden || this.pl.focus)) out.push(['talk', 'T', `Talk to ${CAST[who].short}`]); if (at && at !== 'seat' && this.pl.mode === 'walk') out.push(['menu', 'B', at === 'waiter' ? 'Order from the waiter' : 'Order a drink']);
    const sig = JSON.stringify(out); if (sig !== this.handSig) { this.handSig = sig; box.replaceChildren(...out.map(([id, key, text]) => { const b = document.createElement('button'), k = document.createElement('kbd'); b.className = 'plain'; k.textContent = key; b.dataset.k = 'Key' + key; b.append(k, text); b.onclick = e => { if (e.detail) b.blur(); id === 'menu' ? this.on.menu() : id === 'talk' ? this.on.talk() : h[id](); }; return b; })); } box.hidden = !out.length; $('level').hidden = !d.drink; if (d.drink) $('level').firstElementChild.style.width = Math.round(d.drink.left * 100) + '%';
  }
  open(id) {
    if (id === 'quests') { this.book.back = false; if (this.modal) this.close(); return this.book.toggle(true); } this.on.game()?.halt?.('You opened a menu'); this.close(true); this.book.update(this.pl.mode === 'seated', true); $('toast').hidden = true; clearTimeout(this.pt); $('prize').hidden = true; if (id === 'card') this.card.open(); if (id === 'welcome') $('new-name').value = this.card.name;
    if (id === 'bag') this.bag.bag(); if (id === 'fits') this.bag.fits(); if (id === 'find') this.find.tables(); if (id === 'suite') this.find.suite(); if (id === 'friends') { $('friends').hidden = false; this.on.lobby().fill(); } if (id === 'map') { $('map').hidden = false; this.find.open(); } if (id === 'drinks') this.menu(); if (id === 'lift') this.lift(); if (id === 'rules-slot') this.paytable(this.on.game()); if (id === 'settings') { const s = this.purse.d.stats; $('reset-row').hidden = true; $('reset').hidden = false; const line = (name, n, one, many, won) => (n ? `${name}: ${fmt(n)} ${n === 1 ? one : many}, ${fmt(won)} won.` : ''), l = [line('Blackjack', s.hands, 'hand', 'hands', s.handsWon), line('Roulette', s.spins, 'spin', 'spins', s.spinsWon), line('Baccarat', s.baccarat.n, 'round', 'rounds', s.baccarat.won), line('Poker', s.poker.n, 'hand', 'hands', s.poker.won), line('Slots', s.slots.n, 'spin', 'spins', s.slots.won), line('Other tables', s.other.n, 'round', 'rounds', s.other.won)].filter(Boolean); $('record').textContent = l.length ? `${l.join(' ')} Best win: ${fmt(s.best)} chips.` : 'No hands or spins played yet.'; $('record').textContent += ` Quests finished: ${this.purse.d.quests.sum}. Prize wheel spins: ${this.purse.d.wheel.n}.`; } this.modal = id; $(id).hidden = false; (FIRST[id] && document.querySelector(FIRST[id]) || $(id).querySelector('button:not([tabindex="-1"])'))?.focus({ preventScroll: true }); this.on.pause(true);
  }
  close(silent) { if (!this.modal) { if (!silent && this.book.on) this.book.toggle(false); return; } if (this.modal === 'bag' || this.modal === 'fits') this.on.studio.photo?.clear(); $(this.modal).hidden = true; this.modal = null; document.activeElement?.blur(); if (!silent) this.on.pause(false); }
  // What the machine you sit at pays, for the bet that is set now.
  paytable(m) {
    if (!m?.th) return; const M = MODELS[m.table.model], r = returnOf(m.table.model), pct = x => (x * 100).toFixed(1) + '%', cell = v => { const c = el('td', '', fmt(v)); return c; }, icon = i => { const c = T.canvas(88, 88, g => T.slotSymbol(g, i, 44, 44, 80)); c.setAttribute('aria-hidden', 'true'); return c; };
    $('pay-name').textContent = `${m.table.label}: what it pays for a bet of ${fmt(m.bet)}`; $('pay-rows').replaceChildren(...M.pays.map((p, i) => el('tr', '', el('th', '', icon(i), SYMBOLS[i].name), ...p.map(v => cell(v * m.bet / 10)))));
    $('pay-return').textContent = `${M.note}. Over a very long time this machine pays back ${pct(r.total)} of all bets, plus the grand jackpot, which is worth about 2.5% to 4.4% more depending on how high it stands. Of that, ${pct(r.free)} comes from free spins.`;
    $('pay-jack').textContent = `The grand jackpot stands at ${fmt(m.jackpot)} chips. Every paid spin can win it, whatever the reels show: each chip you bet is one ticket out of ${fmt(JACKPOT * m.scale)}, so a bet of ${fmt(m.bet)} wins it once in ${fmt(JACKPOT * m.scale / m.bet)} spins on average.`; $('pay-free').textContent = `Three moons anywhere give ${FREE[3]} free spins, four give ${FREE[4]} and five give ${FREE[5]}. More moons during free spins add more. Free spins use the same bet and cannot win the jackpot.`;
  }
  toggle(id) { if (id === 'quests') { const on = this.book.on && !this.modal; this.book.back = false; if (this.modal) this.close(); return this.book.toggle(!on); } this.modal === id ? this.close() : this.open(id); }
  // ---------- quests ----------
  gauge(q) { const v = this.quests.value(q); return el('div', 'how', meter(v / q.goal), el('span', '', `${fmt(v)} of ${fmt(q.goal)}`)); }
  log() { this.book.log(); }
  strip(q, done) { this.book.strip(q, done); }
  talk(who, said) {
    const Z = this.quests, t = Z.talk(who), c = CAST[who], q = t.q, acts = $('talk-acts'), box = $('talk-quest'); $('talk-name').textContent = c.name; $('talk-role').textContent = c.role; $('talk-line').textContent = said || t.line; box.hidden = !q || !!said; if (q) box.replaceChildren(...[el('strong', '', q.name), el('p', '', q.text), t.kind === 'offer' ? null : this.gauge(q), el('p', 'win', reward(q))].filter(Boolean));
    const bye = keyed(press('plain', 'Leave', () => this.close()), 'Escape'); acts.replaceChildren(...(said ? [Z.offer(who) || Z.talk(who).kind === 'ready' ? press('gold', 'What is next?', () => this.talk(who)) : null, bye] : t.kind === 'offer' ? [press('gold', 'Take the quest', () => { Z.accept(q.id); this.on.fresh(); this.close(); this.toast(`New quest: ${q.name}. ${q.text}`, 6); }), keyed(press('plain', 'Not now', () => this.close()), 'Escape')] : t.kind === 'ready' ? [press('gold', 'Claim your reward', () => this.book.claim(q.id, () => this.talk(who, q.end))), bye] : [bye]).filter(Boolean)); { const g = acts.querySelector('.gold'); if (g) keyed(g, 'Enter'); } if (this.modal !== 'talk') this.open('talk'); acts.querySelector('button').focus({ preventScroll: true });
  }
  // Where your current quest takes you, and the names over the people who give quests.
  now() {
    this.goal = this.book.update(this.pl.mode === 'seated', this.busy);
    const Z = this.quests;
    const v = this.v || (this.v = this.pl.pos.clone()), walk = this.pl.mode === 'walk'; for (const n of this.names) { const g = n.p.group.position, d = Math.hypot(g.x - this.pl.pos.x, g.z - this.pl.pos.z); v.set(g.x, g.y + 1.96, g.z).project(this.pl.cam); const off = !walk || this.W.floor !== 1 || d > 14 || v.z > 1 || Math.abs(v.x) > .98 || Math.abs(v.y) > .98 || (this.on.speaker() === n.p && !$('speech').hidden); n.s.hidden = off; n.news = Z.news(n.who); if (off) continue; n.s.classList.toggle('news', n.news); n.s.style.opacity = Math.min(1, (14 - d) / 3).toFixed(2); n.s.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px) scale(${Math.max(.74, Math.min(1, 1.12 - d * .035)).toFixed(3)})`; }
  }
  // Marks on the map: people with something for you, and where the current quest takes you.
  marks(g, X, Z, r, edge) {
    if (this.W.floor !== 1) return;
    const dot = (x, y, t) => { if (edge) { const dx = x - edge, dy = y - edge, d = Math.hypot(dx, dy), m = edge - r - 3; if (d > m) { if (t) return; x = edge + dx / d * m; y = edge + dy / d * m; } } g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = t ? '#ffd36b' : '#fff'; g.strokeStyle = '#160609'; g.lineWidth = r * .32; g.fill(); g.stroke(); if (t) { g.fillStyle = '#160609'; g.font = `700 ${r * 1.6}px Outfit, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', x, y + r * .1); } else { g.beginPath(); g.arc(x, y, r * .45, 0, 7); g.fillStyle = '#c0203c'; g.fill(); } };
    for (const n of this.names) if (n.news) dot(X(n.p.group.position.x), Z(n.p.group.position.z), true); if (this.goal) dot(X(this.goal[0]), Z(this.goal[1]), false);
  }
  // News that waits its turn, so it never replaces a message you are still reading.
  later(t, secs = 5, still) { this.queue.push([t, secs, still]); }
  toast(t, secs = 4) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(this.tt); this.tt = setTimeout(() => { e.hidden = true; }, secs * 1000); }
  // A big reward turns over like the reels of a machine.
  prize(n, title) { const box = $('prize'); set($('prize-t'), title); $('prize-n').replaceChildren(reel(fmt(n))); box.className = ''; box.hidden = false; void box.offsetWidth; box.className = 'in'; clearTimeout(this.pt); this.pt = setTimeout(() => { box.className = ''; this.pt = setTimeout(() => { box.hidden = true; }, 420); }, 3400); }
  // Your chips count up when you win.
  worth(now) { const n = this.purse.free, s = this.sum ||= { from: n, to: n, at: 0 }; if (n !== s.to) { s.from = n > s.to ? this.seen ?? s.to : n; s.to = n; s.at = now; } const k = Math.min(1, (now - s.at) / 700), e = 1 - (1 - k) ** 3; return this.seen = k >= 1 ? n : Math.round(s.from + (n - s.from) * e); }
  // Time played, the most you ever had, and what you have earned with it. Looked at once a second.
  record(now) {
    const s = this.purse.d.stat, dt = Math.min(1.5, (now - this.tick) / 1000); if (dt < 1 && this.tick) return; if (this.tick && !document.hidden) s.time += dt; this.tick = now; s.peak = Math.max(s.peak, this.purse.chips); s.status = Math.max(s.status, this.pl.status); if (this.W.floor < 6 && !s.floors.includes(this.W.floor)) s.floors.push(this.W.floor);
    const won = earned(this.purse.d); for (const a of won) this.book.won(a); if (won.length) this.on.sound.play('quest'); if (won.length || now - this.clocked > 30000) { this.clocked = now; this.purse.save(); }
  }
  set(e, t) { set(e, t); }
  update(locked, game) {
    const now = performance.now(), sum = this.worth(now); this.record(now); if (!this.fresh) { this.fresh = true; this.table.refresh(); this.card.face($('face')); this.set($('your-name'), this.card.name || 'Your card'); } this.table.draw(game, sum); this.set($('chips'), fmt(sum)); this.set($('status'), fmt(this.pl.status)); this.set($('rank'), rank(this.pl.status)); this.hands(); $('host').hidden = !(this.purse.broke && !this.purse.staged) || !!this.modal; this.set($('host-text'), 'You cannot cover the lowest bet of 10. Vivian, your host, has 500 chips for you, on the house.'); this.now(); if (this.queue.length && $('toast').hidden && !this.busy) { const [t, secs, still] = this.queue.shift(); if (!still || still()) this.toast(t, secs); }
    const p = this.pl, seated = p.mode === 'seated', walking = p.mode === 'walk', a = areaAt(p.pos.x, p.pos.z).name;
    if (a !== this.area) { this.area = a; const e = $('area'); this.set(e, a); e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); }
    const f = p.focus, tk = p.taken, sit = $('sit'), who = walking && !f && this.on.near(), big = walking && !f && !who && this.on.wheel.near(), up = walking && !f && !who && this.on.lift(), own = walking && !f && !who && this.on.suite.near(), room = walking && !f && (who || up || big || own || this.on.room()), vip = walking && !f && this.on.vip(), bar = f && p.bars(f); sit.hidden = !(walking && (f || room)); $('taken').hidden = !(walking && !f && !room && (tk || vip)); this.set($('taken'), vip ? `The VIP room opens at ${vip} Status. You have ${fmt(p.status)}.` : 'This seat is taken'); if (who) { this.set($('sit-name'), `Talk to ${CAST[who].name}`); this.set($('sit-seat'), CAST[who].role); this.set($('sit-sub'), this.quests.news(who) ? (this.quests.talk(who).kind === 'ready' ? 'Has a reward for you' : 'Has a quest for you') : 'Say hello'); } else if (up) { this.set($('sit-name'), 'Take the lift'); this.set($('sit-seat'), 'Five floors with stakes up to 1 trillion, and your private suite'); this.set($('sit-sub'), this.W.floor === 6 ? 'You are in your suite' : `You are on floor ${this.W.floor}`); } else if (own) { this.set($('sit-name'), 'Set up your suite'); this.set($('sit-seat'), 'Choose the stakes and who plays with you'); this.set($('sit-sub'), 'Your host takes care of the rest'); } else if (big) { const w = this.on.wheel.wait; this.set($('sit-name'), w ? 'Prize wheel' : 'Spin the prize wheel'); this.set($('sit-seat'), w ? `Next spin in ${w}` : this.purse.d.free.spin ? 'Your free welcome spin is ready' : 'Your daily spin is ready'); this.set($('sit-sub'), 'One spin every 24 hours'); } else if (room) { const w = room === 'wardrobe'; this.set($('sit-name'), w ? 'Open the wardrobe' : 'Shop at the Boutique'); this.set($('sit-seat'), w ? 'Change your clothes, hair and face' : 'Try on and buy clothes with chips'); this.set($('sit-sub'), w ? 'Save up to 5 outfits' : 'Everything can be sold back for half price'); }
    if (f) { const t = f.table; this.set($('sit-name'), bar ? `Needs ${bar} Status` : 'Press E to sit'); this.set($('sit-seat'), t ? `${f.label}, seat ${f.n} of ${f.of}` : f.kind === 'slot' ? `${f.label} slot machine` : `${f.label} seat`); this.set($('sit-sub'), t ? `${t.tier.name} · min ${fmt(t.tier.min)}, max ${fmt(t.tier.max)}` : f.machine ? spins(f.machine) : 'Free seat'); }
    $('seatbar').hidden = !seated; $('area').hidden = seated; $('purse').hidden = seated && !$('play').hidden; if (seated) { const s = p.seat, t = s.table || s.machine; this.set($('seat-name'), s.label); this.set($('seat-sub'), t ? `${t.tier.name}${s.table ? `, seat ${s.n} of ${s.of}` : ''}` : `Seat ${s.n} of ${s.of}`); $('limit').hidden = !t; if (t) { this.set($('lim-lo'), fmt(t.tier.min)); this.set($('lim-hi'), fmt(t.tier.max)); } }
    $('mini-wrap').hidden = seated; const live = seated && !!(p.seat.table || p.seat.machine); this.set($('look'), live ? 'Drag to look around' : on(this)); $('look').hidden = locked || p.looked > 260 || !!this.modal || !(walking || seated);
    this.dock.update(this.modal || this.on.wheel.on); { const c = this.table.used?.has('N') && live ? 'Escape' : 'KeyN', m = $('btn-menu'); if (m.dataset.k !== c) { m.dataset.k = c; m.querySelector('kbd').textContent = keyName(c); } }
    if (this.modal === 'map') this.find.draw((...a) => this.marks(...a)); else if (this.modal === 'bag' || this.modal === 'fits') { if ((this.shots = (this.shots || 0) + 1) % 2) this.bag.tick(); }
    else if (!seated) this.around(p);
  }
  // The round map: the floor around you, with every free seat at a table.
  around(p) {
    const g = this.mini, w = $('mini').width, R = 15, k = w / (R * 2), S = 12, P = this.plan; g.fillStyle = this.stone ||= stone(g, k); g.fillRect(0, 0, w, w); g.imageSmoothingQuality = 'high'; g.drawImage(P, (p.pos.x + this.W.size.w / 2 - R) * S, (p.pos.z + this.W.size.d / 2 - R) * S, R * 2 * S, R * 2 * S, 0, 0, w, w);
    for (const s of this.W.seats) if (!s.taken && s.table) { const x = (s.x - p.pos.x) * k + w / 2, y = (s.z - p.pos.z) * k + w / 2; if (x > 0 && x < w && y > 0 && y < w) { g.fillStyle = '#7dffb2'; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); } }
    this.marks(g, x => (x - p.pos.x) * k + w / 2, z => (z - p.pos.z) * k + w / 2, 14, w / 2); you(g, w / 2, w / 2, p.camYaw, 15, w * .42);
  }
}
