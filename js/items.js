// Everything you can own, wear, drink or smoke, and what Status it is worth.
import { MORE } from './couture.js';
export const TIERS = {
  Common: { min: 500, max: 2000, s0: 1, s1: 5, c: '#cfc6b4' }, Classy: { min: 2500, max: 10000, s0: 8, s1: 25, c: '#7fc4e8' },
  Luxury: { min: 15000, max: 75000, s0: 40, s1: 150, c: '#d79bff' }, Legendary: { min: 100000, max: 1000000, s0: 250, s1: 2000, c: '#ffc53d' },
  Mythic: { min: 2e6, max: 75e6, s0: 3000, s1: 12000, c: '#ff7566', log: 1 }, Celestial: { min: 1e8, max: 7.5e9, s0: 20000, s1: 80000, c: '#6ff0d4', log: 1 },
  Cosmic: { min: 1e10, max: 7.5e11, s0: 120000, s1: 500000, c: '#a58bff', log: 1 }, Eternal: { min: 1e12, max: 1e14, s0: 1e6, s1: 1e7, c: '#fff1c2', log: 1 },
};
// Status follows price inside each tier, so a dearer item is always worth more.
const tierOf = p => Object.keys(TIERS).find(k => p >= TIERS[k].min && p <= TIERS[k].max);
const worth = p => { const t = TIERS[tierOf(p)], k = t.log ? Math.log(p / t.min) / Math.log(t.max / t.min) : (p - t.min) / (t.max - t.min), s = t.s0 + k * (t.s1 - t.s0), q = s < 3000 ? 1 : 10 ** (Math.floor(Math.log10(s)) - 2); return Math.round(s / q) * q; };

export const SLOTS = [['top', 'Tops'], ['jacket', 'Jackets'], ['bottom', 'Trousers and skirts'], ['dress', 'Dresses'], ['shoes', 'Shoes'], ['hat', 'Hats'], ['glasses', 'Glasses'], ['watch', 'Watches'], ['ring', 'Rings'], ['necklace', 'Necklaces'], ['lighter', 'Lighters']];
export const SLOT_ONE = { top: 'top', jacket: 'jacket', bottom: 'trousers or skirt', dress: 'dress', shoes: 'shoes', hat: 'hat', glasses: 'glasses', watch: 'watch', ring: 'ring', necklace: 'necklace', lighter: 'lighter' };

// v: how it is drawn. style/cut choose the shape; c, c2, c3 the colours; r roughness, m metal; p a pattern; fx an effect in the air, from Legendary up.
const I = (id, slot, name, price, v, note = '') => ({ id, slot, name, price, v, note, tier: price ? tierOf(price) : 'House', status: price ? worth(price) : 0 });
// Quest rewards: never for sale, so they have no price and cannot be sold.
const X = (id, slot, name, status, v, note) => ({ id, slot, name, price: 0, v, note, tier: 'Exclusive', status });
export const ITEMS = [
  // the starter outfit: yours to keep, not for sale
  I('s-shirt', 'top', 'House shirt and tie', 0, { style: 'formal', c: '#f3efe7', tie: '#8a1226', r: .7 }, 'What every new guest wears.'),
  I('s-jacket', 'jacket', 'House black jacket', 0, { style: 'suit', c: '#12141c', lapel: '#20222c', square: '#f3efe7', r: .78 }, 'Plain, black and tidy.'),
  I('s-trousers', 'bottom', 'House black trousers', 0, { cut: 'straight', c: '#12141c', r: .78 }, 'They match the jacket.'),
  I('s-dress', 'dress', 'House black dress', 0, { cut: 'pencil', c: '#17151b', r: .78 }, 'Simple and knee length.'),
  I('s-shoes', 'shoes', 'House black shoes', 0, { kind: 'oxford', c: '#0d0a09', r: .5 }, 'Polished once a week.'),
  I('s-heels', 'shoes', 'House black heels', 0, { kind: 'heel', c: '#0d0a09', r: .5 }, 'Good for a long night.'),
  I('s-lighter', 'lighter', 'Steel lighter', 0, { c: '#a9adb2', r: .35, m: 1 }, 'It lights first time, mostly.'),

  I('tee', 'top', 'White tee', 500, { style: 'tee', c: '#ece8e0', r: .92, short: .16, loose: 1 }, 'Plain cotton.'),
  I('breton', 'top', 'Breton tee', 850, { style: 'tee', c: '#ece6d8', c2: '#1f2f55', p: 'stripe', r: .92, short: .16, loose: 1 }, 'Navy stripes on cream.'),
  I('roll', 'top', 'Black roll neck', 1500, { style: 'turtle', c: '#1a191d', r: .95, p: 'rib' }, 'Fine ribbed knit.'),
  I('hawaii', 'top', 'Hibiscus shirt', 1900, { style: 'shirt', c: '#0f6a72', c2: '#f0566a', c3: '#ffd98a', p: 'floral', r: .85, short: .2, loose: 1 }, 'The holiday never ended.'),
  I('silk', 'top', 'Ivory silk shirt', 3500, { style: 'shirt', c: '#efe4cd', r: .34 }, 'Soft shine, open collar.'),
  I('waistcoat', 'top', 'Burgundy waistcoat', 6500, { style: 'waist', c: '#5c1022', c2: '#f4f0e8', tie: '#0d0b0d', r: .5, p: 'pin', pc: '#8d2c42' }, 'Gold buttons, white shirt, black bow tie.'),
  I('tuxshirt', 'top', 'Tuxedo shirt', 9000, { style: 'formal', c: '#fbf8f2', bow: '#0b0a0c', pleat: 1, studs: '#e6c06a', r: .5 }, 'Pleated front with gold studs.'),
  I('sequintop', 'top', 'Gold sequin top', 24000, { style: 'cami', c: '#a77b2c', p: 'sequin', r: .4, m: .5 }, 'Thousands of hand-sewn sequins.'),
  I('dragon', 'top', 'Dragon silk shirt', 52000, { style: 'shirt', c: '#14101c', c2: '#e6b552', p: 'dragon', r: .3 }, 'A dragon in real gold thread.'),
  I('liquid', 'top', 'Liquid gold shirt', 160000, { style: 'shirt', c: '#d99a32', p: 'molten', r: .16, m: 1, fx: 'glint', fc: '#ffcf6b' }, 'It moves like molten metal and throws off sparks of light.'),

  I('denim', 'jacket', 'Denim jacket', 1200, { style: 'denim', c: '#35516f', c2: '#c98d45', p: 'denim', r: .9 }, 'Copper stitching, worn in.'),
  I('blazer', 'jacket', 'Grey blazer', 1800, { style: 'suit', c: '#5a5e66', p: 'check', pc: '#6d727b', r: .88 }, 'Soft wool check.'),
  I('pin', 'jacket', 'Navy pinstripe jacket', 5500, { style: 'suit', c: '#161f38', p: 'pin', pc: '#8d9ac0', square: '#f2efe8', r: .68 }, 'Cut for a banker, worn by a gambler.'),
  I('biker', 'jacket', 'Leather biker jacket', 8500, { style: 'biker', c: '#17130f', c2: '#c9ccd1', p: 'leather', r: .34 }, 'Heavy hide with steel zips.'),
  I('ivory', 'jacket', 'Ivory dinner jacket', 10000, { style: 'tux', c: '#e9dfc8', lapel: '#f3ead6', square: '#7c0f22', r: .5, lr: .25 }, 'Satin shawl collar.'),
  I('velvet', 'jacket', 'Ruby velvet jacket', 30000, { style: 'tux', c: '#6a0c22', lapel: '#0f0a0c', square: '#e8c46d', p: 'velvet', r: .82, lr: .18, gold: 1 }, 'Deep velvet, black satin, gold buttons.'),
  I('brocade', 'jacket', 'Gold brocade jacket', 72000, { style: 'tux', c: '#1b1410', c2: '#dba94a', lapel: '#0c090a', p: 'brocade', r: .5, lr: .16, gold: 1 }, 'Woven with metal thread from collar to cuff.'),
  I('aurora', 'jacket', 'Midnight Aurora coat', 480000, { style: 'tux', c: '#070a1c', lapel: '#101637', p: 'aurora', r: .3, lr: .12, gold: 1, fx: 'aurora', fc: '#7fe8ff' }, 'Northern lights drift across the cloth.'),

  I('jeans', 'bottom', 'Dark jeans', 700, { cut: 'straight', c: '#1d2a3e', c2: '#b57f3c', p: 'denim', r: .92 }, 'Straight cut.'),
  I('chinos', 'bottom', 'Sand chinos', 950, { cut: 'slim', c: '#a58d66', r: .9 }, 'Light cotton.'),
  I('pleats', 'bottom', 'Pleated skirt', 1100, { skirt: 'flare', c: '#3a4a35', p: 'pleat', r: .88 }, 'Swings when you walk.'),
  I('pencil', 'bottom', 'Pencil skirt', 4000, { skirt: 'pencil', c: '#1b1a22', r: .55, p: 'pin', pc: '#3c3a4c' }, 'Sharp tailoring.'),
  I('pintrous', 'bottom', 'Navy pinstripe trousers', 4500, { cut: 'straight', c: '#161f38', p: 'pin', pc: '#8d9ac0', r: .68 }, 'The other half of the suit.'),
  I('leathers', 'bottom', 'Leather trousers', 9500, { cut: 'slim', c: '#15110e', p: 'leather', r: .32 }, 'Glossy and close fitting.'),
  I('velvtrous', 'bottom', 'Satin stripe trousers', 21000, { cut: 'straight', c: '#120f16', c2: '#d6b36a', p: 'side', r: .6 }, 'Gold satin down each leg.'),
  I('sequinskirt', 'bottom', 'Champagne sequin skirt', 32000, { skirt: 'pencil', c: '#b99a68', p: 'sequin', r: .4, m: .5 }, 'Catches every light in the room.'),
  I('stardust', 'bottom', 'Stardust trousers', 190000, { cut: 'straight', c: '#0b0d1f', p: 'stars', r: .34, fx: 'glint', fc: '#bcd0ff' }, 'Set with tiny stars that really shine.'),

  I('sun', 'dress', 'Summer dress', 1600, { cut: 'flare', c: '#d9a441', c2: '#fff3d6', c3: '#b8461f', p: 'floral', r: .9 }, 'Cotton with a wide skirt.'),
  I('red', 'dress', 'Red cocktail dress', 5000, { cut: 'pencil', c: '#9a0f28', r: .5 }, 'It has never gone unnoticed.'),
  I('emerald', 'dress', 'Emerald satin dress', 9800, { cut: 'gown', c: '#0c5a43', r: .24, p: 'drape' }, 'Floor length, with a liquid shine.'),
  I('goldgown', 'dress', 'Gold sequin gown', 46000, { cut: 'gown', c: '#a87a2a', p: 'sequin', r: .36, m: .55 }, 'Sequins from shoulder to floor.'),
  I('crystalgown', 'dress', 'Black crystal gown', 75000, { cut: 'gown', c: '#0c0a12', p: 'crystal', r: .5 }, 'Crystals falling like rain on velvet.'),
  I('phoenix', 'dress', 'Phoenix gown', 620000, { cut: 'gown', c: '#a3170c', p: 'phoenix', r: .3, fx: 'ember', fc: '#ff8a2a' }, 'Feathers of fire. Embers rise as you walk.'),

  I('trainers', 'shoes', 'White trainers', 600, { kind: 'sneaker', c: '#e9e7e2', c2: '#f7f6f2', r: .8 }, 'Comfortable on marble.'),
  I('loafers', 'shoes', 'Tan loafers', 1400, { kind: 'oxford', c: '#7a4520', r: .5 }, 'Slip on, sit down.'),
  I('redheels', 'shoes', 'Red heels', 3200, { kind: 'heel', c: '#a8122c', r: .25 }, 'You hear them coming.'),
  I('patent', 'shoes', 'Patent oxfords', 4800, { kind: 'oxford', c: '#08070a', r: .07 }, 'Shiny enough to see the chandeliers in.'),
  I('chelsea', 'shoes', 'Chelsea boots', 7200, { kind: 'boot', c: '#2a160d', r: .28 }, 'Hand-waxed leather.'),
  I('goldkicks', 'shoes', 'Gold trainers', 20000, { kind: 'sneaker', c: '#d9a441', c2: '#fbf6ea', r: .2, m: 1 }, 'Plated, not painted.'),
  I('crystalheels', 'shoes', 'Crystal heels', 38000, { kind: 'heel', c: '#dfe6f2', p: 'crystal', r: .1, m: .8 }, 'Covered in cut crystal.'),
  I('comet', 'shoes', 'Comet shoes', 260000, { kind: 'oxford', c: '#0c1130', c2: '#8fd3ff', glow: '#58b8ff', r: .1, fx: 'steps', fc: '#7cc8ff' }, 'Every step leaves a trail of starlight.'),

  I('cap', 'hat', 'Casino cap', 500, { kind: 'cap', c: '#6b1020', c2: '#e2b965' }, 'Embroidered with a gold spade.'),
  I('flat', 'hat', 'Tweed flat cap', 1000, { kind: 'flat', c: '#5b5142' }, 'For quiet nights at the slots.'),
  I('fedora', 'hat', 'Grey fedora', 3800, { kind: 'fedora', c: '#4b4d54', c2: '#17161a' }, 'Tilted just enough.'),
  I('brim', 'hat', 'Wide-brim hat', 6000, { kind: 'wide', c: '#141216', c2: '#b48a45' }, 'Drama, and privacy.'),
  I('tophat', 'hat', 'Silk top hat', 18000, { kind: 'top', c: '#0c0b10', c2: '#7c0f22' }, 'Brushed silk with a satin band.'),
  I('crown', 'hat', 'Crown of Fortune', 1000000, { kind: 'crown', c: '#f0b944', fx: 'glint', fc: '#ffe39a' }, 'Solid gold, rubies and diamonds. There is only one.'),

  I('readers', 'glasses', 'Round glasses', 750, { kind: 'round', c: '#1b1614', lens: '#dfe9f2', o: .16 }, 'Clear lenses, thin frame.'),
  I('shades', 'glasses', 'Black sunglasses', 900, { kind: 'square', c: '#0d0c0e', lens: '#0a0a0c', o: .92 }, 'Nobody will read your eyes.'),
  I('aviator', 'glasses', 'Gold aviators', 4200, { kind: 'aviator', c: '#d8a951', m: 1, lens: '#5a3a16', o: .72 }, 'Gold frame, amber lenses.'),
  I('diamondrims', 'glasses', 'Diamond rims', 42000, { kind: 'square', c: '#e8ecf4', m: 1, lens: '#251a3a', o: .8, gems: 1 }, 'Pavé diamonds all the way round.'),
  I('oracle', 'glasses', 'Neon Oracle visor', 130000, { kind: 'visor', c: '#0b0b12', lens: '#ff3fd0', o: .85, fx: 'glint', fc: '#ff7be4' }, 'One glowing lens that shifts colour.'),

  I('steelwatch', 'watch', 'Steel watch', 1500, { band: '#b7bbc0', bm: 1, face: '#1b2735', rim: '#c9cdd2' }, 'Reliable. Not that anyone checks the time here.'),
  I('dresswatch', 'watch', 'Dress watch', 5000, { band: '#3a1d10', bm: 0, face: '#f3ead8', rim: '#d8a951' }, 'Leather strap, cream dial.'),
  I('goldwatch', 'watch', 'Gold chronograph', 34000, { band: '#e0ae52', bm: 1, face: '#0c1a14', rim: '#f0c263', subs: 1 }, 'Solid gold, three dials.'),
  I('midnightwatch', 'watch', 'Midnight Tourbillon', 360000, { band: '#dfe5f0', bm: 1, face: '#070a22', rim: '#eef3ff', gems: 1, subs: 1, fx: 'glint', fc: '#d6e4ff' }, 'A ring of diamonds around a moving night sky.'),

  I('band', 'ring', 'Silver band', 800, { c: '#c9cdd2' }, 'Plain and polished.'),
  I('signet', 'ring', 'Gold signet ring', 3000, { c: '#e0ae52', seal: 1 }, 'Engraved with a spade.'),
  I('ruby', 'ring', 'Ruby ring', 27000, { c: '#e0ae52', gem: '#c30a2c', size: 1 }, 'A deep red stone in a gold setting.'),
  I('star', 'ring', 'Star of Vegas', 520000, { c: '#e8edf6', gem: '#eaf4ff', size: 1.7, halo: 1, fx: 'glint', fc: '#ffffff' }, 'The biggest diamond on the Strip.'),

  I('chain', 'necklace', 'Silver chain', 1000, { kind: 'chain', c: '#c9cdd2', w: .0018 }, 'Fine links.'),
  I('pearls', 'necklace', 'Pearl strand', 7500, { kind: 'beads', c: '#f3ece2', w: .0042 }, 'Matched pearls.'),
  I('rope', 'necklace', 'Gold rope chain', 19000, { kind: 'chain', c: '#e8b34e', w: .0042 }, 'Thick, heavy gold.'),
  I('collar', 'necklace', 'Diamond collar', 66000, { kind: 'beads', c: '#eef4ff', w: .0046, gems: 1 }, 'Two carats a stone, all the way round.'),
  I('heart', 'necklace', "Comet's Heart", 820000, { kind: 'pendant', c: '#e9eef7', gem: '#3aa8ff', w: .002, fx: 'glint', fc: '#8fd0ff' }, 'A blue diamond with its own light.'),

  I('brasslighter', 'lighter', 'Brass lighter', 650, { c: '#b98a3e', r: .4, m: 1 }, 'Warm brass, soft click.'),
  I('goldlighter', 'lighter', 'Gold lighter', 16000, { c: '#f0bb52', r: .14, m: 1, gems: 1 }, 'Engraved gold with a ruby on the lid.'),

  ...MORE.map(a => I(...a)),

  X('q-seven', 'ring', 'Lucky Seven ring', 5, { c: '#e0ae52', gem: '#1fae62', size: .9 }, 'A green stone in a gold setting. From your first night.'),
  X('q-rose', 'glasses', 'Rose glasses', 10, { kind: 'round', c: '#d8a951', m: 1, lens: '#d0486c', o: .5 }, 'Left at the host desk a year ago. Everything looks better through them.'),
  X('q-watch', 'watch', "Host's rose gold watch", 15, { band: '#dc9d7c', bm: 1, face: '#101a2c', rim: '#eeb090', subs: 1 }, 'Vivian had it engraved with your first win.'),
  X('q-emerald', 'jacket', 'Emerald dinner jacket', 45, { style: 'tux', c: '#0a5240', lapel: '#06100c', square: '#e8c46d', p: 'velvet', r: .8, lr: .16, gold: 1 }, 'One a year leaves the tailor upstairs.'),
  X('q-tophat', 'hat', "Founder's top hat", 80, { kind: 'top', c: '#0d1428', c2: '#d9a441' }, 'Midnight blue silk with a gold band. The founder wore one like it.'),
  X('q-copper', 'lighter', "Marco's copper lighter", 12, { c: '#c8632c', r: .2, m: 1 }, 'Ten years behind the bar, and it still lights first time.'),
  X('q-waist', 'top', 'Midnight Bar waistcoat', 30, { style: 'waist', c: '#12224a', c2: '#f4f0e8', tie: '#d9a441', r: .45, p: 'pin', pc: '#b08a45' }, 'Only the bar team wears it. And you.'),
  X('q-smoke', 'glasses', "Dorian's smoked glasses", 25, { kind: 'aviator', c: '#e4e8ee', m: 1, lens: '#1d1430', o: .82 }, 'White gold frame. They hide a grin well.'),
  X('q-fedora', 'hat', "Dorian's silver fedora", 60, { kind: 'fedora', c: '#c9ced8', c2: '#2a1740' }, 'Lost to you fairly, in a bet.'),
  X('q-vale', 'ring', 'The Vale diamond', 400, { c: '#2a2c36', gem: '#9a5cff', size: 1.7, halo: 1, fx: 'glint', fc: '#d3b4ff' }, 'A violet diamond, ninety years in one family.'),
];
export const RARE = '#5fe0b0';
export const colourOf = i => (i.tier === 'Exclusive' ? RARE : TIERS[i.tier]?.c || '#8b7a62');
export const BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));
export const STOCK = ITEMS.filter(i => i.price);
export const sellPrice = i => Math.floor(i.price / 2);

// ---------- what you are wearing ----------
export const STARTER = { owned: ITEMS.filter(i => i.tier === 'House').map(i => i.id), worn: { top: 's-shirt', jacket: 's-jacket', bottom: 's-trousers', shoes: 's-shoes', lighter: 's-lighter' } };
export const LOOK = { build: 'm', fig: 'regular', skin: 1, face: 0, eye: 1, hair: 'side', hairCol: 1, beard: 'none' };
// Fix up a set of clothes so it can always be worn: a dress replaces top and bottom, and nothing essential is missing.
export function tidy(worn, has = () => true) {
  const o = {}; for (const [s] of SLOTS) if (worn?.[s] && BY_ID[worn[s]]?.slot === s && has(worn[s])) o[s] = worn[s];
  if (o.dress) { delete o.top; delete o.bottom; } else { o.top ||= 's-shirt'; o.bottom ||= 's-trousers'; } o.shoes ||= o.dress ? 's-heels' : 's-shoes'; o.lighter ||= 's-lighter'; return o;
}
// Put one item on (or take a slot off with id = null).
export function wear(worn, slot, id) { const o = { ...worn, [slot]: id }; if (id && (slot === 'top' || slot === 'bottom')) delete o.dress; if (id && slot === 'dress') delete o.jacket; if (!id) delete o[slot]; return tidy(o); }
export const statusOf = worn => Object.values(worn).reduce((a, id) => a + (BY_ID[id]?.status || 0), 0);

// ---------- what Status opens ----------
export const HIGH = 25, VIP = 100;
export const RANKS = [[0, 'Newcomer'], [8, 'Regular'], [HIGH, 'High Roller'], [VIP, 'VIP'], [500, 'Whale'], [2000, 'Legend'], [10000, 'Icon'], [100000, 'Tycoon'], [1e6, 'Titan'], [1e7, 'Immortal']];
export const rank = s => [...RANKS].reverse().find(r => s >= r[0])[1];
export const nextRank = s => RANKS.find(r => r[0] > s);
export const needs = tier => (tier === 'vip' ? VIP : !tier || tier === 'low' || tier === 'medium' ? 0 : HIGH);

// ---------- the bar ----------
export const DRINKS = [
  { id: 'water', name: 'Iced water', price: 0, note: 'Always on the house', sip: .16 }, { id: 'coffee', name: 'Coffee', price: 15, note: 'Fresh and strong', sip: .2 }, { id: 'beer', name: 'Cold beer', price: 25, note: 'Lager with a good head', sip: .14 },
  { id: 'whiskey', name: 'Whiskey', price: 60, note: 'Twelve years old, one big ice cube', sip: .2 }, { id: 'cosmo', name: 'Cosmopolitan', price: 80, note: 'Cranberry, lime and a twist', sip: .2 }, { id: 'fizz', name: 'Midnight Fizz', price: 80, note: 'The house cocktail, deep blue', sip: .16 },
  { id: 'martini', name: 'Martini', price: 90, note: 'Very cold, two olives', sip: .2 }, { id: 'champagne', name: 'Champagne', price: 150, note: 'By the glass', sip: .17 },
];
export const SMOKES = [{ id: 'cig', name: 'Cigarettes', price: 120, count: 10, note: 'Pack of 10', one: 'Cigarette', drag: .085 }, { id: 'cigar', name: 'Cigar', price: 250, count: 1, note: 'Hand-rolled, lasts a long time', one: 'Cigar', drag: .04 }];
export const drinkOf = id => DRINKS.find(d => d.id === id), smokeOf = id => SMOKES.find(d => d.id === id);
