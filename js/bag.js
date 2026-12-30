// Your inventory and your saved outfits, from anywhere in the casino.
import { $, el, press, set, stroke } from './bits.js';
import { codeOf, keyed } from './keys.js';
import { ICONS } from './dock.js';
import { BY_ID, ITEMS, SLOTS, drinkOf, rank, statusOf, tidy, wear } from './items.js';
import { fmt } from './save.js';

const OPTIONAL = new Set(['jacket', 'dress', 'hat', 'glasses', 'watch', 'ring', 'necklace']);
const SIGN = { ...ICONS, smoke: 'M2.500 15h14v3.500h-14zM18.500 15v3.500M21.500 15v3.500M18.500 12c0-2-2-2-2-4s2-2 2-4M21.500 12c0-3-1.500-3-1.500-5', wheel: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3v18M3 12h18M5.600 5.600l12.800 12.800M18.400 5.600L5.600 18.400', gift: 'M3.500 8.500h17V12h-17zM5 12h14v8.500H5zM12 8.500v12M12 8.500C9 8.500 7 7.300 7.500 5.300 8 3.400 11 3.700 12 8.500zM12 8.500c3 0 5-1.200 4.500-3.200C16 3.400 13 3.700 12 8.500z' };

export class Bag {
  // on: held, say(text), close(), trip(n, where, note), studio(room), done() after the clothes changed
  constructor(purse, player, studio, on) { Object.assign(this, { purse, pl: player, studio, on }); this.slot = 'all'; }
  get d() { return this.purse.d; }
  // You are never undressed or dressed while you sit: a table may ask for a dress code.
  get locked() { return this.pl.mode !== 'walk'; }
  tick() { this.studio.photo?.tick(); }
  put(worn) { if (this.locked) { this.on.say('Stand up first, then change your clothes.'); return false; } this.purse.wear(worn); this.studio.show(); return true; }

  // ---------- inventory ----------
  bag() {
    this.studio.pictures(); const d = this.d, own = ITEMS.filter(i => d.own.includes(i.id)), st = statusOf(d.worn); set($('bag-sum'), `${fmt(this.purse.free)} chips · ${fmt(st)} Status (${rank(st)}) · ${own.length} pieces of clothing`); this.pockets();
    $('bag-slots').replaceChildren(...[['all', 'Everything'], ...SLOTS].map(([id, name]) => { const n = id === 'all' ? own.length : own.filter(i => i.slot === id).length; if (!n) return null; const b = press('', name, () => { this.slot = id; this.bag(); $('bag-slots').querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); $('bag-grid').parentElement.scrollTop = 0; }); b.append(el('i', '', String(n))); b.setAttribute('aria-pressed', id === this.slot); return b; }).filter(Boolean));
    const list = own.filter(i => this.slot === 'all' || i.slot === this.slot).sort((a, b) => (d.worn[b.slot] === b.id) - (d.worn[a.slot] === a.id) || b.status - a.status || b.price - a.price);
    $('bag-grid').replaceChildren(...list.map(i => { const on = d.worn[i.slot] === i.id; return this.studio.card(i, { on, worn: on ? 'Wearing' : null, act: () => this.pick(i) }); }));
  }
  pick(i) {
    const w = this.d.worn, on = w[i.slot] === i.id, top = $('bag-grid').parentElement.scrollTop; if (on && !OPTIONAL.has(i.slot)) return this.on.say(`You are wearing ${i.name}. Pick another one to change it.`); if (!this.put(wear(w, i.slot, on ? null : i.id))) return; this.bag(); $('bag-grid').parentElement.scrollTop = top; $('bag-grid').querySelector(`[data-id="${i.id}"]`)?.focus({ preventScroll: true });
  }
  // What you carry: drinks, smokes and free things, each with what you can do with it right now.
  pockets() {
    const d = this.d, h = this.on.held, at = h.where(), seat = this.pl.mode === 'seated', wait = this.purse.wheelWait(), away = 'At the bar, from a waiter or at a seat', out = [];
    const act = (icon, name, note, fn, n) => { const b = el('button', 'item', el('i', 'ic', stroke(SIGN[icon])), el('strong', '', name), el('span', '', note)); b.type = 'button'; b.disabled = !fn; if (n != null) b.append(el('b', 'n', String(n))); if (fn) b.onclick = fn; keyed(b, codeOf(String(out.length + 1))); out.push(b); }, run = f => () => { this.on.close(); f(); };
    if (d.drink) act('glass', drinkOf(d.drink.id).name, d.drink.left > 0 ? `${Math.round(d.drink.left * 100)}% left. Take a sip` : 'Empty. Give the glass back', run(() => (d.drink.left > 0 ? h.sip() : h.putDown())));
    act('glass', d.free.drink ? 'Free drink' : 'Order a drink', at ? 'Open the drinks menu' : away, at ? () => this.on.drinks() : null, d.free.drink || null);
    act('smoke', 'Cigarettes', d.lit ? 'You are smoking' : d.smokes.cig ? 'Light one' : 'None left. ' + away, d.smokes.cig && !d.lit ? run(() => { d.smokes.pick = 'cig'; h.drag(); }) : null, d.smokes.cig);
    act('smoke', 'Cigars', d.lit ? 'You are smoking' : d.smokes.cigar ? 'Light one' : 'None left. ' + away, d.smokes.cigar && !d.lit ? run(() => { d.smokes.pick = 'cigar'; h.drag(); }) : null, d.smokes.cigar);
    act('wheel', d.free.spin ? 'Free wheel spin' : 'Prize wheel', wait ? 'You had today\u2019s spin' : seat ? 'Stand up to go there' : 'Ready. Go to the wheel', wait || seat ? null : () => this.on.trip(1, W => [W.at.wheel.x, W.at.wheel.z + 6.2, Math.PI], 'Prize Theatre'), wait ? null : 1); $('bag-pocket').replaceChildren(...out);
  }

  // ---------- outfits ----------
  fits() {
    this.studio.pictures(); const d = this.d, st = statusOf(d.worn), sum = `You are wearing ${fmt(st)} Status (${rank(st)}). `; set($('fits-sum'), this.locked ? sum + 'Stand up to change your clothes.' : sum + 'Press a number to wear a saved outfit, or to save this one in an empty place.');
    $('fits-list').replaceChildren(...d.fits.map((f, n) => {
      const w = f && tidy(f, id => d.own.includes(id)), on = w && JSON.stringify(Object.entries(w).sort()) === JSON.stringify(Object.entries(d.worn).sort()), im = el('span', 'pic'); if (w) this.studio.photo.want({ id: 'fit' + JSON.stringify(w), slot: 'fit', worn: w }, d.look, u => { im.style.backgroundImage = `url(${u})`; im.classList.add('in'); });
      const b = el('button', 'fit' + (w ? '' : ' empty'), im, el('strong', '', `Outfit ${n + 1}`), el('span', '', w ? `${fmt(statusOf(w))} Status` : 'Save what you wear')); b.type = 'button'; b.dataset.n = n; b.setAttribute('aria-pressed', !!on); keyed(b, codeOf(String(n + 1))); if (w) b.title = SLOTS.map(([s]) => w[s] && s !== 'lighter' && BY_ID[w[s]].name).filter(Boolean).join(', ');
      b.onclick = () => { if (w) { if (!this.put(w)) return; } else this.keep(n); this.again(`[data-n="${n}"]`); }; const sure = this.sure === n, r = w && !on ? press('tool', sure ? 'Replace it?' : 'Save here', () => { if (!sure) { this.sure = n; return this.again(`[data-r="${n}"]`); } this.keep(n); this.again(`[data-n="${n}"]`); }) : null; if (r) r.dataset.r = n; return el('li', '', b, r);
    }));
  }
  again(sel) { this.fits(); $('fits').querySelector(sel)?.focus({ preventScroll: true }); }
  keep(n) { this.d.fits[n] = { ...this.d.worn }; this.sure = null; this.purse.save(); this.on.say(`Saved as outfit ${n + 1}.`); }
  // Something new from your own clothes: a dress or a top with trousers, and now and then a hat, glasses and jewellery.
  mix() {
    const d = this.d, own = s => ITEMS.filter(i => i.slot === s && d.own.includes(i.id)), any = l => l[Math.floor(Math.random() * l.length)]?.id, some = (s, k) => (Math.random() < k ? any(own(s)) : null); let w = { lighter: d.worn.lighter }; const dresses = own('dress'), fem = d.look.build === 'f', gown = dresses.length && Math.random() < (fem ? .5 : 0);
    w = gown ? wear(w, 'dress', any(dresses)) : wear(wear(w, 'top', any(own('top'))), 'bottom', any(own('bottom').filter(i => fem || !/skirt/i.test(i.name)))); w = wear(w, 'shoes', any(own('shoes').filter(i => (fem ? true : i.v?.kind !== 'heel')))); if (!gown) { const j = some('jacket', .75); if (j) w = wear(w, 'jacket', j); } for (const [s, k] of [['hat', .3], ['glasses', .3], ['watch', .7], ['ring', .6], ['necklace', fem ? .6 : .2]]) { const i = some(s, k); if (i) w = wear(w, s, i); } if (this.put(w)) { this.sure = null; this.fits(); }
  }
}
