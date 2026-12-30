// The quick menu on the left side of the screen, and the tray of emotes that slides out of it.
import { $, el, stroke } from './bits.js';
import { codeOf, keyed } from './keys.js';
import { EMOTES } from './emotes.js';

export const ICONS = {
  bag: 'M5.800 8.500h12.400l1.300 12H4.500zM9 8.500V6.700a3 3 0 0 1 6 0v1.800M9 12a3 3 0 0 0 6 0',
  hanger: 'M12 9V7.700c1.500-.3 2.200-1.400 2-2.500a2.100 2.100 0 0 0-4.100-.2M12 9l9.300 7c1 .8.500 2.300-.8 2.300h-17c-1.300 0-1.800-1.500-.8-2.300z',
  smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM7.700 13.300c.8 2.100 2.400 3.200 4.300 3.200s3.500-1.100 4.300-3.200M9 9.200v.6M15 9.200v.6',
  table: 'M2.500 8.500h19c0 5-4.300 8-9.500 8s-9.500-3-9.500-8zM12 16.500V21M8 21h8M8 11.700h1.500M11.300 12.700h1.500M14.600 11.700h1.500M12 5.500V3M8 5.500l-.8-2M16 5.500l.8-2',
  key: 'M7.500 16.200a4.200 4.200 0 1 0 0-8.400 4.200 4.200 0 0 0 0 8.400zM11.700 12h9.800v3.600M17.600 12v2.700M7.500 12v.1',
  map: 'M3.500 6.500l5.500-2.600 6 2.600 5.500-2.600v13.600L15 20.100l-6-2.600-5.500 2.600zM9 3.900v13.600M15 6.500v13.600',
  friends: 'M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 19.500c.4-3.600 2.900-5.500 6.500-5.500s6.100 1.900 6.500 5.500M15.500 4.800a3.300 3.300 0 0 1 0 6.400M17.300 14.300c2.500.5 4 2.300 4.200 5.200',
  glass: 'M4.500 4h15L12 12.500zM12 12.500V20M8 20.500h8M7.300 7h9.400M15.500 7l3-5',
};
// id, name, key, icon, when: 'walk', 'seat' or both
const ITEMS = [['friends', 'Friends', 'KeyY', 'friends'], ['bag', 'Inventory', 'KeyI', 'bag'], ['fits', 'Outfits', 'KeyO', 'hanger', 'walk'], ['emotes', 'Emotes', 'KeyU', 'smile'], ['drinks', 'Order a drink', 'KeyE', 'glass', 'seat'], ['find', 'Find a table', 'KeyL', 'table', 'walk'], ['suite', 'Private suite', 'KeyK', 'key', 'walk'], ['map', 'Map', 'KeyM', 'map', 'walk']];

export class Dock {
  // on: open(id) a panel, emote(id), drinks()
  constructor(player, on) {
    this.pl = player; this.on = on; this.box = $('dock'); this.tray = $('emotes'); this.list = ITEMS.map(([id, name, code, icon, when]) => { const b = el('button', '', el('i', 'ic', stroke(ICONS[icon])), el('span', 'nm', name)); b.type = 'button'; keyed(b, code); b.onclick = e => { if (e.detail) b.blur(); this.go(id); }; return { id, b, when }; }); this.box.append(...this.list.map(x => x.b));
    this.tray.replaceChildren(el('h2', '', 'Emotes'), this.tiles = el('div', 'tiles'), el('p', 'small', 'Press a number, or click. People close by answer you.')); this.tiles.append(...EMOTES.map((e, i) => { const b = el('button', '', el('i', 'ic', stroke(e.icon)), el('span', 'nm', e.name)); b.type = 'button'; b.dataset.e = e.id; b.onclick = v => { if (v.detail) b.blur(); this.show(false); this.on.emote(e.id); }; return keyed(b, codeOf(String((i + 1) % 10))); }));
  }
  go(id) { if (id === 'emotes') return this.show(!this.open); this.show(false); id === 'drinks' ? this.on.drinks() : this.on.open(id); }
  get open() { return !this.tray.hidden; }
  // The game goes on while the tray is open.
  show(on) { if (on === this.open) return; this.tray.hidden = !on; this.list.find(x => x.id === 'emotes').b.setAttribute('aria-expanded', on); if (on) this.mark(); else if (this.tray.contains(document.activeElement)) document.activeElement.blur(); }
  // How many friends are here, and whether they said something you have not read.
  crowd(n, news) { const b = this.list.find(x => x.id === 'friends').b, t = news ? String(Math.min(99, news)) : n ? String(n) : ''; if (this.told === t + !!news) return; this.told = t + !!news; let k = b.querySelector('.dot'); if (!k) b.querySelector('.ic').append(k = el('b', 'dot')); k.hidden = !t; k.textContent = t; k.classList.toggle('news', !!news); b.setAttribute('aria-label', news ? `Friends, ${news} new messages` : n ? `Friends, ${n} here now` : 'Friends'); }
  mark() { const seat = this.pl.mode === 'seated'; this.seat = seat; for (const b of this.tiles.children) { const e = EMOTES.find(e => e.id === b.dataset.e); b.disabled = !!e.feet && seat; b.title = b.disabled ? 'Stand up for this one' : ''; } }
  update(modal) {
    const m = this.pl.mode, seat = m === 'seated', off = !!modal || !(seat || m === 'walk'); if (this.box.hidden !== off) this.box.hidden = off; if (off) { this.show(false); return; } if (this.open && seat !== this.seat) this.mark(); if (seat === this.was) return; this.was = seat; this.box.classList.toggle('seat', seat); for (const x of this.list) x.b.hidden = x.when ? x.when !== (seat ? 'seat' : 'walk') : false;
  }
}
