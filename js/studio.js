// The wardrobe and the boutique: your character in front of you, with a panel to change how they look.
import * as THREE from 'three';
import { clamp, damp } from './util.js';
import { armFrame } from './body.js';
import { dress, makeItem, SKIN, HAIR, EYE, STYLES, BEARDS, BUILDS, FIGS } from './dress.js';
import { BY_ID, ITEMS, STOCK, SLOTS, SLOT_ONE, TIERS, colourOf, sellPrice, statusOf, wear, tidy, rank } from './items.js';
import { Photo } from './photo.js';
import { fmt } from './save.js';
import { keyed } from './keys.js';

const $ = id => document.getElementById(id);
const h = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) { if (k === 'class') e.className = v; else if (k === 'on') e.onclick = v; else if (k === 'css') e.style.cssText = v; else if (k in e && k !== 'role') e[k] = v; else e.setAttribute(k, v); } e.append(...kids.filter(k => k != null)); return e; };
// [height to look at, distance, pose, how far to the side]
const SHOT = { full: [.93, 4.3], body: [.93, 4.3], face: [1.63, 1.3], top: [1.27, 2.1], jacket: [1.2, 2.5], bottom: [.62, 2.7], dress: [.86, 4], shoes: [.16, 1.5], hat: [1.7, 1.55], glasses: [1.65, 1.05], watch: [1.22, 1.0, 'L', .17], ring: [1.22, .85, 'R', -.054], necklace: [1.43, 1.15], lighter: [1.16, .85, 'R', -.115] };
const OPTIONAL = new Set(['jacket', 'dress', 'hat', 'glasses', 'watch', 'ring', 'necklace']);

export class Studio {
  constructor({ player, purse, renderer, scene, camera, say, changed }) { Object.assign(this, { player, purse, renderer, scene, cam: camera, say, changed }); this.on = null; this.spin = 0; this.zoomBy = 1; this.shot = 'full'; this.slot = 'jacket'; this.tab = 'Clothes'; this.el = $('studio'); this.tmp = new THREE.Vector3(); }
  // Which room are you close enough to use?
  near() { const p = this.player.pos; if (this.player.mode !== 'walk') return null; for (const k of ['wardrobe', 'shop']) { const z = this.player.W.at[k]?.zone; if (z && p.x > z[0] && p.x < z[1] && p.z > z[2] && p.z < z[3]) return k; } return null; }
  open(kind) {
    const pl = this.player, s = pl.W.at[kind]; this.photo ||= new Photo(this.renderer, this.scene.environment); this.on = kind; pl.mode = 'studio'; pl.vel.set(0, 0); pl.speed = 0; pl.keys.clear(); pl.pos.set(s.x, 0.1, s.z); pl.yaw = -Math.PI / 2; this.spin = 0; this.zoomBy = 1; this.trial = null; this.pick = null; this.sure = null; this.at = null; this.tab = kind === 'shop' ? 'Shop' : 'Clothes'; this.shot = 'full'; pl.p.setHead(true); pl.group.visible = true;
    document.body.classList.add('studio'); this.el.hidden = false; document.exitPointerLock?.(); this.draw(); (this.el.querySelector('.card[aria-pressed=true]') || this.el.querySelector('.card') || this.el.querySelector('button'))?.focus({ preventScroll: true });
  }
  // Pictures of clothes can also be taken for the inventory, anywhere in the casino.
  pictures() { this.photo ||= new Photo(this.renderer, this.scene.environment); this.photo.clear(); }
  portrait(c) { this.photo ||= new Photo(this.renderer, this.scene.environment); return this.photo.portrait(c, this.purse.d.look, this.purse.d.worn); }
  close() { if (!this.on) return; this.photo.clear(); if (this.trial) this.show(); this.hold(null); this.on = null; this.el.hidden = true; document.body.classList.remove('studio'); const pl = this.player; pl.mode = 'walk'; pl.group.rotation.y = pl.yaw; pl.camYaw = Math.PI / -2; pl.camPitch = .12; pl.curDist = 2.2; this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); document.activeElement?.blur(); this.changed(); }
  turn(dx) { this.spin += dx * .009; } zoom(d) { this.zoomBy = clamp(this.zoomBy + d * .35, .45, 1.45); }
  // Put clothes on the character: the ones being tried, or the ones really worn.
  show(worn = this.purse.d.worn) { dress(this.player.p, this.purse.d.look, worn, { big: true }); this.changed(worn); }
  hold(id) { const b = this.player.p.b.haR; if (this.prop) { b.remove(this.prop); this.prop = null; } if (!id) return; const f = armFrame(-1), e = this.prop = makeItem(BY_ID[id]); e.position.set(f.v[0] * .1 + f.n[0] * .012, f.v[1] * .1 + f.n[1] * .012, .01); e.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...f.v).negate(), new THREE.Vector3(...f.u), new THREE.Vector3(...f.n))); b.add(e); this.player.p.fresh = true; }
  pose(dt) { const P = this.player.p, k = SHOT[this.shot][2]; P.stand(); P.tgt.hyaw = P.tgt.hp = 0; P.handRate = 7; for (const s of [1, -1]) P.arm(s, s * .285, .91, .06, [s * .06, -1, .18], [-s, 0, .25], [s * .4, -.1, -1]); if (k) { const s = k === 'L' ? 1 : -1, open = this.shot === 'lighter'; if (open) P.want[1] = .5; P.arm(s, s * .13, open ? 1.17 : 1.23, .3, open ? [-s * .55, .55, .45] : [-s * .95, .12, .1], open ? [-s * .2, .1, 1] : [0, -.25, -1], [s, -.8, -.2]); } P.group.rotation.y = this.player.yaw + this.spin; P.apply(dt, 9); }
  camera(dt) {
    const [y, d, , side = 0] = SHOT[this.shot], p = this.player.pos, c = this.cam, s = this.player.p.scale, wide = innerWidth > 820, W = innerWidth, H = innerHeight, pw = wide ? Math.min(460, W * .46) : 0, ph = wide ? 0 : H * .56, room = Math.min(1, (W - pw) / (H - ph) / .62); const t = { y: y * s, d: Math.min(d * this.zoomBy / Math.max(.55, room), 6.1) }; this.at ||= { y: 1.2, d: 4.6, z: 0 }; this.at.z = damp(this.at.z, side * s, 6, dt); this.at.y = damp(this.at.y, t.y, 6, dt); this.at.d = damp(this.at.d, t.d, 6, dt);
    // in the wardrobe the camera stands a little to the side, so the mirror shows your back
    const lift = this.at.d > 2 ? .22 : .05; c.fov = 27; const a = this.on === 'wardrobe' ? .24 * clamp((this.at.d - 2.4) / 1.4, 0, 1) : 0; c.position.set(p.x - this.at.d * Math.cos(a), this.at.y + lift, p.z + this.at.z + this.at.d * Math.sin(a)); c.lookAt(p.x, this.at.y, p.z + this.at.z); c.setViewOffset(W, H, pw / 2, ph / 2, W, H); this.wait = (this.wait || 0) + 1; if (this.wait % 3 === 0) this.photo.tick();
  }

  // ---------- panel ----------
  draw() {
    const shop = this.on === 'shop', d = this.purse.d; this.photo.clear(); const st = statusOf(d.worn), body = h('div', { class: 'body' }), tabs = shop ? null : h('div', { class: 'tabs', role: 'tablist' }, ...['Clothes', 'Body', 'Face', 'Outfits'].map((t, i) => keyed(h('button', { role: 'tab', 'aria-selected': t === this.tab, on: () => { this.tab = t; this.shot = t === 'Face' ? 'face' : t === 'Body' ? 'body' : 'full'; this.hold(null); this.again(`[data-k=Digit${i + 1}]`); } }, t), 'Digit' + (i + 1), true)));
    this.el.replaceChildren(h('header', {}, h('div', {}, h('h2', {}, shop ? 'Boutique' : 'Wardrobe'), h('p', { class: 'sum' }, h('span', {}, h('b', {}, fmt(this.purse.free)), ' chips'), h('span', {}, h('b', {}, fmt(st)), ` Status (${rank(st)})`))), keyed(h('button', { class: 'plain', on: () => this.close() }, 'Done'), 'Escape')), ...(tabs ? [tabs] : []), body);
    if (shop) this.shopTab(body); else ({ Clothes: () => this.clothesTab(body), Body: () => this.bodyTab(body), Face: () => this.faceTab(body), Outfits: () => this.fitsTab(body) })[this.tab]();
  }
  again(sel) { const b = this.el.querySelector('.scroll')?.scrollTop, r = this.el.querySelector('.slots')?.scrollLeft; this.draw(); const e = this.el.querySelector('.scroll'); if (e && b) e.scrollTop = b; const q = this.el.querySelector('.slots'); if (q && r) q.scrollLeft = r; (sel && this.el.querySelector(sel))?.focus({ preventScroll: true }); }
  slots(count) { const r = h('div', { class: 'slots', role: 'group', 'aria-label': 'Type of item' }, ...SLOTS.map(([id, name]) => h('button', { 'aria-pressed': id === this.slot, 'data-slot': id, on: () => { this.slot = id; this.shot = id; this.sure = this.pick = null; if (this.trial) { this.trial = null; this.show(); } this.hold(id === 'lighter' ? this.purse.d.worn.lighter : null); this.again(`[data-slot=${id}]`); this.el.querySelector('.scroll')?.scrollTo(0, 0); } }, name, h('i', {}, String(count(id)))))); return r; }
  card(i, { price, on, act, worn }) {
    const im = h('span', { class: 'pic' }), st = i.tier === 'House' ? null : h('span', { class: 'st' }, `${fmt(i.status)} Status`), c = h('button', { class: 'card', 'aria-pressed': on, 'data-id': i.id, css: `--t:${colourOf(i)}`, on: act }, im, h('span', { class: 'tier' }, i.tier), h('span', { class: 'nm' }, i.name), price ? h('span', { class: 'pr' }, price) : null, st, worn ? h('span', { class: 'flag' }, worn) : null);
    this.photo.want(i, this.purse.d.look, u => { im.style.backgroundImage = `url(${u})`; im.classList.add('in'); }); return c;
  }
  clothesTab(b) {
    const d = this.purse.d, own = ITEMS.filter(i => d.own.includes(i.id)), list = own.filter(i => i.slot === this.slot).sort((a, c) => a.status - c.status || a.price - c.price), set = id => { this.purse.wear(wear(d.worn, this.slot, id)); this.shot = this.slot; this.show(); this.hold(this.slot === 'lighter' ? id : null); this.again(id ? `[data-id="${id}"]` : '[data-none]'); };
    const grid = h('div', { class: 'grid' }); if (OPTIONAL.has(this.slot)) grid.append(h('button', { class: 'card none', 'data-none': '', 'aria-pressed': !d.worn[this.slot], on: () => set(null) }, h('span', { class: 'pic' }), h('span', { class: 'nm' }, `No ${SLOT_ONE[this.slot]}`))); for (const i of list) grid.append(this.card(i, { on: d.worn[this.slot] === i.id, worn: d.worn[this.slot] === i.id ? 'Wearing' : null, act: () => set(i.id) }));
    b.append(this.slots(id => own.filter(i => i.slot === id).length), h('div', { class: 'scroll' }, grid, list.length ? null : h('p', { class: 'hint' }, `You do not own any ${SLOTS.find(s => s[0] === this.slot)[1].toLowerCase()} yet. The Boutique next door sells them.`)), h('p', { class: 'keys-note' }, 'Arrow keys move and Enter picks. A and D turn you round.'));
  }
  choose(label, list, now, fn, swatch) { return h('fieldset', {}, h('legend', {}, label), h('div', { class: swatch ? 'dots' : 'opts' }, ...list.map(([v, t], n) => h('button', { 'aria-pressed': v === now, 'data-o': label + v, title: swatch ? `${label} ${n + 1}` : '', 'aria-label': swatch ? `${label} ${n + 1}` : t, css: swatch ? `--c:${t}` : '', on: () => { fn(v); this.show(this.trial || undefined); this.again(`[data-o="${label + v}"]`); } }, swatch ? '' : t)))); }
  set(k) { return v => { this.purse.d.look[k] = v; this.purse.save(); }; }
  bodyTab(b) { const l = this.purse.d.look; b.append(h('div', { class: 'scroll' }, this.choose('Body type', BUILDS, l.build, this.set('build')), this.choose('Figure', FIGS, l.fig, this.set('fig')), this.choose('Skin tone', SKIN.map((c, i) => [i, c]).sort((a, c) => parseInt(c[1].slice(1, 3), 16) - parseInt(a[1].slice(1, 3), 16)), l.skin, this.set('skin'), true))); }
  faceTab(b) { const l = this.purse.d.look; b.append(h('div', { class: 'scroll' }, this.choose('Face', ['Classic', 'Square', 'Heart', 'Narrow', 'Strong', 'Round', 'Fine', 'Bold'].map((t, i) => [i, t]), l.face, this.set('face')), this.choose('Eye colour', EYE.map((c, i) => [i, c]), l.eye, this.set('eye'), true), this.choose('Hair', STYLES, l.hair, this.set('hair')), this.choose('Hair colour', HAIR.map((c, i) => [i, c]), l.hairCol, this.set('hairCol'), true), this.choose('Facial hair', BEARDS, l.beard, this.set('beard')))); }
  fitsTab(b) {
    const d = this.purse.d; const row = (f, n) => {
      const w = f && tidy(f, id => d.own.includes(id)), im = h('span', { class: 'pic wide' }); if (w) { const key = { id: 'fit' + JSON.stringify(w), slot: 'fit', worn: w }; this.photo.want(key, d.look, u => { im.style.backgroundImage = `url(${u})`; im.classList.add('in'); }); }
      const names = w ? SLOTS.map(([s]) => w[s] && s !== 'lighter' && BY_ID[w[s]].name).filter(Boolean).join(', ') : 'Empty. Save what you are wearing now to keep it here.', sure = this.sure === n;
      return h('li', {}, im, h('div', {}, h('strong', {}, `Outfit ${n + 1}`), h('p', {}, names), w ? h('p', { class: 'st' }, `${fmt(statusOf(w))} Status`) : null, h('div', { class: 'pair' }, w ? h('button', { class: 'gold', 'data-wear': n, on: () => { this.purse.wear(w); this.show(); this.sure = null; this.again(`[data-wear="${n}"]`); } }, 'Wear') : null, h('button', { class: 'plain', 'data-save': n, on: () => { if (w && !sure) { this.sure = n; return this.again(`[data-save="${n}"]`); } d.fits[n] = { ...d.worn }; this.sure = null; this.purse.save(); this.again(`[data-save="${n}"]`); this.say(`Saved as outfit ${n + 1}.`); } }, !w ? 'Save this outfit' : sure ? 'Replace it?' : 'Replace'))));
    }; b.append(h('div', { class: 'scroll' }, h('ol', { class: 'fits' }, ...d.fits.map(row))));
  }
  shopTab(b) {
    const d = this.purse.d, list = STOCK.filter(i => i.slot === this.slot).sort((a, c) => a.price - c.price), own = id => d.own.includes(id), sel = this.pick && BY_ID[this.pick];
    const pick = i => { this.sure = null; this.shot = i.slot; if (this.pick === i.id) { this.pick = this.trial = null; this.show(); this.hold(null); } else { this.pick = i.id; this.trial = wear(d.worn, i.slot, i.id); this.show(i.slot === 'top' ? { ...this.trial, jacket: null } : this.trial); this.hold(i.slot === 'lighter' ? i.id : null); } this.again(`[data-id="${i.id}"]`); };
    const grid = h('div', { class: 'grid' }, ...list.map(i => this.card(i, { price: `${fmt(i.price)} chips`, on: this.pick === i.id, act: () => pick(i), worn: own(i.id) ? (d.worn[i.slot] === i.id ? 'Wearing' : 'Owned') : null }))); let foot = h('footer', {}, h('p', {}, 'Pick something to try it on: arrow keys and Enter, or click. A and D turn you round, plus and minus zoom.'));
    if (sel) {
      const now = statusOf(d.worn), then = statusOf(this.trial), can = this.purse.free >= sel.price, buy = () => { if (!this.purse.buy(sel)) return; this.purse.wear(wear(d.worn, sel.slot, sel.id)); this.pick = this.trial = null; this.show(); this.again(`[data-id="${sel.id}"]`); this.say(`${sel.name} is yours. ${rank(statusOf(d.worn)) !== rank(now) ? `You are now ${/^[AEIOU]/.test(rank(statusOf(d.worn))) ? 'an' : 'a'} ${rank(statusOf(d.worn))}.` : `Status ${fmt(statusOf(d.worn))}.`}`); }, sell = () => { if (this.sure !== sel.id) { this.sure = sel.id; return this.again('[data-sell]'); } const n = this.purse.sell(sel); this.pick = this.trial = this.sure = null; this.show(); this.hold(null); this.again(`[data-id="${sel.id}"]`); this.say(`Sold for ${fmt(n)} chips.`); }, put = () => { this.purse.wear(this.trial); this.pick = this.trial = null; this.show(); this.again(`[data-id="${sel.id}"]`); };
      foot = h('footer', { css: `--t:${TIERS[sel.tier].c}` }, h('div', { class: 'hd' }, h('strong', {}, sel.name), h('span', { class: 'tier' }, sel.tier)), h('p', {}, sel.note), h('p', { class: 'now' }, own(sel.id) && d.worn[sel.slot] === sel.id ? `Adds ${fmt(sel.status)} to your Status.` : `Status ${fmt(now)} would become ${fmt(then)}${rank(then) !== rank(now) ? `: ${rank(then)}` : ''}.`), h('div', { class: 'pair' }, own(sel.id) ? (d.worn[sel.slot] === sel.id ? null : keyed(h('button', { class: 'gold', on: put }, 'Wear it'), 'KeyW')) : keyed(h('button', { class: 'gold', 'data-buy': '', disabled: !can, on: buy }, can ? `Buy for ${fmt(sel.price)}` : `${fmt(sel.price - this.purse.free)} chips short`), 'KeyB'), own(sel.id) ? keyed(h('button', { class: 'plain', 'data-sell': '', on: sell }, this.sure === sel.id ? 'Sell it for good?' : `Sell for ${fmt(sellPrice(sel))}`), 'KeyS') : keyed(h('button', { class: 'plain', on: () => pick(sel) }, 'Put it back'), 'KeyP')));
    }
    b.append(this.slots(id => STOCK.filter(i => i.slot === id).length), h('div', { class: 'scroll' }, grid), foot);
  }
}
