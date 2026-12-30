// Finding your way: the table finder, your private suite, and the big map with every room you can go to.
import { $, el, press, set } from './bits.js';
import { codeOf, keyed } from './keys.js';
import { feltOf, compass, frame, pin, plan, stone, you } from './atlas.js';
import { ICONS } from './dock.js';
import { fmt } from './save.js';
import { VIP, needs } from './items.js';
import { KINDS, TIERS, VARIANTS } from './tables.js';
import { keepOut } from './util.js';
import { GAME } from './floors.js';

const brief = n => (n < 1e4 ? fmt(n) : n < 1e6 ? n / 1e3 + 'K' : fmt(n).length < 6 ? fmt(n) : n / 1e6 + 'M');
const PI = Math.PI, digit = n => (n < 10 ? codeOf(String((n + 1) % 10)) : null), SUITE = 6;
const SIGNS = { ...ICONS, wheel: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3v18M3 12h18M5.600 5.600l12.800 12.800M18.400 5.600L5.600 18.400', crown: 'M4 18.500L2.800 7.500 8 11.500 12 5l4 6.500 5.200-4L20 18.500zM4 21h16', sofa: 'M5 11.500V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3.500M3 11.500a2 2 0 0 1 4 0V14h10v-2.500a2 2 0 0 1 4 0V18H3zM5.500 18v2M18.500 18v2', slot: 'M5 4h14v16H5zM8 7.500h8v5H8zM10.700 7.500v5M13.300 7.500v5M9 16h6', lift: 'M8 3v18M8 3L4.500 7M8 3l3.500 4M16 21V3M16 21l-3.500-4M16 21l3.500-4', leaf: 'M5 19c0-9 5-14 15-14 0 10-5 15-14 15M5 21c1-5 4-8 9-10', coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9z' }, PATH = {};
const path = k => (PATH[k] ||= new Path2D(SIGNS[k]));
const sign = n => (/bar$/i.test(n) ? 'glass' : /boutique/i.test(n) ? 'bag' : /wardrobe/i.test(n) ? 'hanger' : /prize/i.test(n) ? 'wheel' : /vip|salon/i.test(n) ? 'crown' : /lift/i.test(n) ? 'lift' : /garden|terrace/i.test(n) ? 'leaf' : /lounge|library|fireside/i.test(n) ? 'sofa' : /slot/i.test(n) ? 'slot' : /cashier/i.test(n) ? 'coin' : /card|fortune/i.test(n) ? 'table' : null);

export class Finder {
  // on: floors, trip(n, where, note), suite, close(), say(text), room() what is open now
  constructor(purse, player, W, on) { Object.assign(this, { purse, pl: player, W, on }); this.game = 'all'; this.map = $('plan'); this.map.onclick = e => this.click(e); this.map.onpointermove = e => { this.over = this.near(e); this.map.style.cursor = this.over ? 'pointer' : ''; }; this.map.onpointerleave = () => { this.over = null; }; }

  // ---------- find a table ----------
  // Every kind of table there is: on a floor nobody has visited yet the list comes from its plan.
  stock() {
    const G = new Map(), add = (f, key, label, tier, felt, seats, free) => { const k = `${key}|${tier}|${f}`, o = G.get(k) || { f, key, label, tier, felt, n: 0, free: 0 }; o.n++; o.free += free; void seats; G.set(k, o); };
    for (const F of this.on.floors) {
      if (F.own) continue; const W = this.on.made(F.n); if (W) { for (const t of W.tables) add(F.n, t.kind === 'blackjack' ? `blackjack:${t.variant}` : t.kind, t.label, t.tierKey, feltOf(t), t.seats.length, t.seats.filter(s => !s.taken).length); for (const s of W.seats) if (s.machine) add(F.n, 'slot', 'Slot machines', s.machine.tierKey, '#a03a86', 1, s.taken ? 0 : 1); continue; }
      [...F.tables].forEach((c, i) => { const [kind, variant = 'classic'] = GAME[c].split(':'), n = KINDS[kind].seats.length; add(F.n, kind === 'blackjack' ? `blackjack:${variant}` : kind, kind === 'blackjack' ? VARIANTS[variant].label : KINDS[kind].label, F.tiers[i < 14 ? 0 : 1], feltOf({ kind, variant }), n, Math.ceil(n * .7)); }); for (const t of [F.tiers[0], F.tiers[1], F.tiers[0]]) for (let i = 0; i < 18; i++) add(F.n, 'slot', 'Slot machines', t, '#a03a86', 1, .8);
    }
    return [...G.values()];
  }
  tables() {
    const all = this.stock(), chips = this.purse.free, st = this.pl.status, kinds = [...new Map(all.map(o => [o.key, o])).values()].sort((a, b) => (b.key === 'blackjack:classic') - (a.key === 'blackjack:classic') || a.label.localeCompare(b.label)), pick = (k, name, felt) => { const b = press('', name, () => { this.game = k; this.tables(); $('find-games').querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); }); b.setAttribute('aria-pressed', this.game === k); if (felt) { const i = el('u'); i.style.background = felt; b.prepend(i); } return b; };
    $('find-games').replaceChildren(pick('all', 'Every game'), ...kinds.map(o => pick(o.key, o.label, o.felt)));
    // with every game shown, the ones you can afford best come first: your chips cover about fifty bets
    const list = all.filter(o => this.game === 'all' || o.key === this.game).sort((a, b) => (this.game === 'all' ? this.rate(a) - this.rate(b) : 0) || TIERS[a.tier].min - TIERS[b.tier].min || a.f - b.f || a.label.localeCompare(b.label)), now = this.W.floor;
    $('find-list').replaceChildren(...list.map((o, i) => { const T = TIERS[o.tier], F = this.on.floors[o.f - 1], dress = needs(o.key === 'slot' ? null : o.tier), short = chips < T.min, bar = st < dress, shut = o.tier === 'vip' && st < VIP, free = Math.round(o.free), b = el('button', short || bar ? 'dim' : '', el('u'), el('strong', '', o.label), el('b', '', T.name, el('small', '', o.key === 'slot' ? this.spin(o) : `${fmt(T.min)} to ${fmt(T.max)}`)), el('span', '', `${F.name}, floor ${o.f}${o.f === now ? ' (you are here)' : ''}`), el('em', '', bar ? `Needs ${dress} Status` : short ? 'Not enough chips yet' : `${o.n === 1 ? '1 table' : o.key === 'slot' ? `${o.n} machines` : `${o.n} tables`}, ${this.on.made(o.f) ? '' : 'about '}${free} free seats`)); b.type = 'button'; b.style.setProperty('--c', T.color); b.firstChild.style.background = o.felt; b.disabled = shut || free < 1; b.onclick = () => this.sit(o); if (digit(i)) keyed(b, digit(i), true); return el('li', '', b); }));
    $('find-list').parentElement.scrollTop = 0;
  }
  spin(o) { const W = this.on.made(o.f), s = W?.seats.find(s => s.machine?.tierKey === o.tier); return s ? `${fmt(s.machine.tier.min)} to ${fmt(s.machine.tier.max)} a spin` : `From ${fmt(TIERS[o.tier].min)} a spin`; }
  rate(o) { const T = TIERS[o.tier], c = this.purse.free, bad = c < T.min || this.pl.status < needs(o.key === 'slot' ? null : o.tier); return (bad ? 100 : 0) + Math.round(Math.abs(Math.log10(Math.max(1, c) / T.min / 50)) * 2) * 2 + (o.f === this.W.floor ? 0 : 1); }
  // Go to a table of this kind: the one with the most room, and there you stand behind a free seat.
  sit(o) {
    const v = this.pl.pos.clone(), spot = W => {
      const mine = s => (o.key === 'slot' ? s.machine?.tierKey === o.tier : s.table && s.table.tierKey === o.tier && (s.table.kind === 'blackjack' ? `blackjack:${s.table.variant}` : s.table.kind) === o.key), here = W.floor === this.at?.f ? this.at : null; let best = null, bs = 1e9;
      for (const s of W.seats) { if (s.taken || !mine(s)) continue; const f = [Math.sin(s.yaw), Math.cos(s.yaw)]; v.set(s.x - f[0] * .92, s.y, s.z - f[1] * .92); keepOut(W, v, .3, s.y); const off = Math.hypot(v.x - s.x + f[0] * .92, v.z - s.z + f[1] * .92); if (off > .5) continue; const crowd = W.seats.filter(q => q.taken && Math.hypot(q.x - s.x, q.z - s.z) < 1.1).length, front = s.table ? Math.abs(s.x - s.table.x) * .4 - (s.z - s.table.z) * .3 : 0, d = here ? Math.hypot(s.x - here.x, s.z - here.z) * .08 : 0, sc = off * 3 + crowd * 1.5 + front + d; if (sc < bs) { bs = sc; best = [v.x, v.z, Math.atan2(s.x - v.x, s.z - v.z)]; } }
      return best || [...W.at.spawn];
    }; this.at = { f: this.W.floor, x: this.pl.pos.x, z: this.pl.pos.z }; this.on.trip(o.f, spot, o.label);
  }

  // ---------- the private suite ----------
  suite() {
    const o = this.purse.d.suite, guest = this.on.suite.guest, here = this.on.suite.here, chips = this.purse.free, up = this.pl.mode !== 'walk', seat = up || !!guest, T = TIERS[o.tier];
    set($('suite-now'), guest ? `You are a guest in the suite of ${guest}. The tables are ${(this.W.tables[0]?.tier.name || 'low stakes').toLowerCase()}, and only ${guest} can change that.` : here ? `You are in your suite now: ${T.name.toLowerCase()}, ${o.company ? 'with company' : 'just you'}.` : 'Eight tables and sixteen slot machines on a floor of your own. Nobody can walk in unless you let friends visit.');
    for (const e of $('suite').querySelectorAll('h3, #suite-tiers, #suite-who, #suite-open')) e.style.display = guest ? 'none' : '';
    $('suite-tiers').replaceChildren(...Object.entries(TIERS).filter(([k]) => k !== 'vip').map(([k, t], i) => { const b = el('button', '', el('strong', '', t.name.replace(' stakes', '')), el('span', '', `${brief(t.min)} to ${brief(t.max)}`)); b.type = 'button'; b.style.setProperty('--c', t.color); b.setAttribute('aria-pressed', k === o.tier); b.disabled = seat || (chips < t.min && k !== o.tier); b.title = chips < t.min ? `You need ${fmt(t.min)} chips to play for these stakes` : ''; b.onclick = () => { this.on.suite.set(k); this.again(`[data-t="${k}"]`); }; b.dataset.t = k; return keyed(b, digit(i)); }));
    const who = (v, name, note, code) => { const b = el('button', '', el('strong', '', name), el('span', '', note)); b.type = 'button'; b.disabled = seat; b.setAttribute('aria-pressed', o.company === v); b.dataset.t = 'w' + v; b.onclick = () => { this.on.suite.set(null, v); this.again(`[data-t="w${v}"]`); }; return keyed(b, code); }; $('suite-who').replaceChildren(who(false, 'Just me', 'Only you and the dealers', 'KeyA'), who(true, 'With company', 'Some guests join your tables', 'KeyG')); const open = el('button', '', el('strong', '', 'Friends may visit'), el('span', '', o.open ? 'On. Friends can come in and play with you.' : 'Off. Friends cannot come in.')); open.type = 'button'; open.dataset.t = 'open'; open.disabled = !!guest; open.setAttribute('role', 'switch'); open.setAttribute('aria-checked', !!o.open); open.onclick = () => { this.on.suite.let(!o.open); this.again('[data-t="open"]'); }; $('suite-open').replaceChildren(keyed(open, 'KeyF'));
    const go = here && !guest ? press('plain', 'Back to the Grand Hall', () => this.on.suite.exit()) : press('gold', 'Go to my suite', () => this.on.suite.enter()); go.disabled = up; $('suite-go').replaceChildren(keyed(go, here && !guest ? 'KeyB' : 'Enter')); if (guest) { const b = keyed(press('plain', 'Back to the Grand Hall', () => this.on.suite.exit()), 'KeyB'); b.disabled = up; $('suite-go').append(b); } if (up) $('suite-go').append(el('span', 'small', 'Stand up first.'));
  }
  again(sel) { this.suite(); $('suite').querySelector(sel)?.focus({ preventScroll: true }); }

  // ---------- the map ----------
  open(n = this.W.floor) {
    this.n = n; const F = this.on.floors[n - 1], W = this.on.made(n), here = n === this.W.floor, walk = this.pl.mode === 'walk'; set($('map-name'), F.name); set($('map-note'), n === SUITE ? 'Your own floor' : `Floor ${n} · ${F.tiers.map(k => TIERS[k].name).join(' and ')} · ${F.note}`);
    $('map-floors').replaceChildren(...this.on.floors.map(f => { const b = press('', f.n === SUITE ? 'Suite' : String(f.n), () => { this.open(f.n); $('map-floors').querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); }); b.title = f.name; b.setAttribute('aria-label', f.n === SUITE ? f.name : `Floor ${f.n}, ${f.name}`); b.setAttribute('aria-pressed', f.n === n); return keyed(b, codeOf(String(f.n))); }));
    this.places = W ? this.rooms(W, F) : []; const keys = [...'ABCDEFGHIJKLNOPQRSTUVW'], st = this.pl.status, item = (name, go, note, off) => { const b = el('button', '', el('strong', '', name), note ? el('span', '', note) : null), k = keys.shift(); b.type = 'button'; b.disabled = off || !walk; b.onclick = go; if (k) keyed(b, 'Key' + k, true); return el('li', '', b); };
    $('map-go').replaceChildren(...(W ? this.places.map(p => { const shut = /vip/i.test(p.name) && st < VIP; p.off = shut || !walk; const li = item(p.name, () => this.travel(p), shut ? `Opens at ${VIP} Status` : null, shut); li.onpointerenter = () => { this.over = p; }; li.onpointerleave = () => { this.over = null; }; li.firstChild.onfocus = () => { this.over = p; }; li.firstChild.onblur = () => { this.over = null; }; return li; }) : [item(n === SUITE ? 'Go to my suite' : 'Go to the Lift Lobby', () => (n === SUITE ? this.on.suite.enter() : this.on.trip(n, W => W.at.spawn, F.name)))])); set($('map-hint'), !walk ? 'Stand up to go somewhere.' : W ? 'Pick a place to go there.' : ''); $('map-none').hidden = !!W; set($('map-none'), W ? '' : n === SUITE ? 'Your suite is drawn here after your first visit.' : `${F.name} is drawn here after your first visit.`); void here; this.sheet = null;
  }
  // The rooms of a floor, each with a place to stand that is clear of furniture.
  rooms(W, F) {
    if (W.places) return W.places; const at = [...(W.nav?.p || []), ...(W.navVip?.p || [])], out = [], v = this.pl.pos.clone(), put = (name, x, z, near) => { const l = near.length ? near : [[x, z]]; let b = l[0], bd = 1e9; for (const p of l) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; b = p; } } v.set(b[0], W.groundY?.(b[0], b[1]) || 0, b[1]); keepOut(W, v, .35, v.y); const dx = x - v.x, dz = z - v.z; out.push({ name, x, z, stand: [v.x, v.z, Math.hypot(dx, dz) < .4 ? PI : Math.atan2(dx, dz)] }); };
    const bar = W.areas.find(a => / bar$/i.test(a.name)); if (bar && W.bar) put(bar.name, W.bar.x, W.bar.z - 4.5, at.filter(p => { const d = Math.hypot(p[0] - W.bar.x, p[1] - W.bar.z); return d > 5 && d < 10; }));
    for (const r of W.rooms) { if (!r || /promenade|gallery|walk$|arcade/i.test(r.name)) continue; const x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, l = at.filter(([a, b]) => a > r.x0 + .4 && a < r.x1 - .4 && b > r.z0 + .4 && b < r.z1 - .4), T = /boutique/i.test(r.name) ? W.at.shop : /wardrobe/i.test(r.name) ? W.at.wardrobe : /prize/i.test(r.name) ? { x: W.at.wheel.x, z: W.at.wheel.z + 6 } : null; put(r.name, x, r.name === F.name ? r.z1 - 5 : z, T ? [[T.x - (T.zone ? 3.2 : 0), T.z]] : r.name === F.name && at.length ? l.filter(p => Math.hypot(p[0], p[1]) > 9) : l); }
    return W.places = out;
  }
  travel(p) { if (p.off) return; this.on.trip(this.n, () => p.stand, p.name); }
  near(e) { const c = this.map, r = c.getBoundingClientRect(), k = c.width / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k; let b = null, bd = 34 * k; for (const p of this.places || []) { if (!p.px) continue; const d = Math.hypot(p.px[0] - x, (p.px[1] - y) * 1.3); if (d < bd) { bd = d; b = p; } } return b; }
  click(e) { const p = this.near(e); if (p) this.travel(p); }
  // Drawn while the map is open: the sheet once, you and the marks every time.
  draw(marks) {
    const c = this.map, W = this.on.made(this.n), k = Math.min(2, devicePixelRatio || 1) * (devicePixelRatio > 1.3 ? 1 : 1.5), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (!w || !h) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; this.sheet = null; } const g = c.getContext('2d'), F = this.on.floors[this.n - 1]; if (!this.sheet || this.sheetOf !== this.n) this.paint(W, F, w, h, k);
    g.drawImage(this.sheet, 0, 0); if (!W) return; const z = this.zoom, X = x => w / 2 + this.dx + x * z, Z = q => h / 2 + q * z; for (const p of this.places) if (p.sign && p.px) pin(g, p.px[0], p.px[1], 12 * k * (p === this.over ? 1.2 : 1), path(p.sign), p === this.over); if (this.over && !this.over.sign && this.over.px) { g.strokeStyle = '#ffdc93'; g.lineWidth = 2 * k; g.beginPath(); g.arc(this.over.px[0], this.over.px[1], 16 * k, 0, 7); g.stroke(); }
    if (this.n === this.W.floor) { marks(g, X, Z, 8 * k); you(g, X(this.pl.pos.x), Z(this.pl.pos.z), this.pl.camYaw, 10 * k, 46 * k); }
  }
  // The tables of this floor, with the colour of their felt, and what the marks mean.
  legend(g, W, k, h) {
    const kinds = [...new Map(W.tables.map(t => [t.label, feltOf(t)])).entries()].sort((a, b) => a[0].localeCompare(b[0])), rows = [...kinds.map(([n, c]) => [n, c]), ['Slot machines', 'slot'], ['Lift', 'lift'], ...(this.n === 1 ? [['Has a quest or a reward', '!'], ['Your quest', 'goal']] : [])], step = Math.min(21 * k, (h - 86 * k) / rows.length); let y = 46 * k; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ffdc93'; g.font = `400 ${17 * k}px Limelight, Georgia, serif`; g.fillText('On this floor', 26 * k, y); y += step * 1.25; g.font = `400 ${13 * k}px Outfit, sans-serif`;
    for (const [n, c] of rows) { const x = 33 * k, r = 5.5 * k; g.lineWidth = 1.3 * k; g.strokeStyle = '#e2b965'; if (c === 'slot') { g.fillStyle = '#17101a'; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.fillStyle = '#ff4fa3'; g.fillRect(x - r * .6, y - r * .5, r * 1.2, r); } else if (c === 'lift') { g.fillStyle = '#f0cb78'; g.fillRect(x - r, y - r, 2 * r, 2 * r); } else if (c === '!') { g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#160609'; g.font = `700 ${9 * k}px Outfit, sans-serif`; g.textAlign = 'center'; g.fillText('!', x, y + .5 * k); g.textAlign = 'left'; g.font = `400 ${13 * k}px Outfit, sans-serif`; } else if (c === 'goal') { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#c0203c'; g.beginPath(); g.arc(x, y, r * .5, 0, 7); g.fill(); } else { g.fillStyle = c; g.beginPath(); g.moveTo(x - r * 1.25, y - r * .55); g.lineTo(x + r * 1.25, y - r * .55); g.ellipse(x, y - r * .55, r * 1.25, r * 1.4, 0, 0, PI); g.fill(); g.stroke(); } g.fillStyle = '#f1e4c8'; g.fillText(n, x + 14 * k, y); y += step; }
  }
  paint(W, F, w, h, k) {
    const s = this.sheet = document.createElement('canvas'), g = s.getContext('2d'); s.width = w; s.height = h; this.sheetOf = this.n; g.fillStyle = stone(g, 7 * k); g.fillRect(0, 0, w, h); const glow = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .6); glow.addColorStop(0, F.glow + '30'); glow.addColorStop(1, F.glow + '00'); g.fillStyle = glow; g.fillRect(0, 0, w, h);
    if (W) {
      const z = this.zoom = Math.min((w - 40 * k) / W.size.w, (h - 40 * k) / W.size.d), left = w - W.size.w * z; this.dx = left > 250 * k ? Math.min(left / 2 - 22 * k, 92 * k) : 0; const px = Math.max(8, Math.min(30, Math.ceil(z))), p = plan(W, F, px); g.imageSmoothingQuality = 'high'; g.save(); g.shadowColor = '#000'; g.shadowBlur = 18 * k; g.drawImage(p, w / 2 + this.dx - W.size.w * z / 2, h / 2 - W.size.d * z / 2, W.size.w * z, W.size.d * z); g.restore();
      // names, each under its sign; in a narrow room on two lines, and one that would cover another moves
      const X = x => w / 2 + this.dx + x * z, Z = q => h / 2 + q * z, taken = []; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const font = u => { g.font = `400 ${u}px Limelight, Georgia, serif`; }, len = l => Math.max(...l.map(t => g.measureText(t).width));
      for (const o of this.places) {
        o.sign = sign(o.name); const r = W.rooms.find(r => r?.name === o.name), wide = r ? (r.x1 - r.x0) * z - 12 * k : 200 * k; let u = 15 * k, l = [o.name]; font(u); if (len(l) > wide * 1.12 && / /.test(o.name)) l = o.name.split(/ (?=[^ ]+$)/); if (len(l) > wide) { u = Math.max(9.5 * k, u * wide / len(l)); font(u); } const half = len(l) / 2 + 2 * k, tall = l.length * u * 1.05, x = X(o.x), H = (o.sign ? 26 * k : 0) + tall; let y = Z(o.z) - H / 2;
        for (const dy of [0, 14, -14, 28, -28, 42, -42]) { const t = y + dy * k; if (!taken.some(q => Math.abs(q[0] - x) < q[2] + half && t < q[3] + 2 * k && t + H > q[1] - 2 * k)) { y = t; break; } } taken.push([x, y, half, y + H]); o.px = [x, y + 12 * k]; const top = y + (o.sign ? 26 * k : 0); g.lineWidth = u * .34; g.strokeStyle = '#130c0ad8'; g.fillStyle = '#fff0cd'; l.forEach((t, i) => { const ty = top + (i + .5) * u * 1.05; g.strokeText(t, x, ty); g.fillText(t, x, ty); });
      }
      if (this.dx) this.legend(g, W, k, h);
    } frame(g, w, h, k); compass(g, w - 38 * k, 50 * k, 17 * k);
  }
}
