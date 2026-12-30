// What your Status does: the rope at the VIP steps, turned heads, and what people say to you.
import * as THREE from 'three';
import { lathe } from './util.js';
import { BY_ID, RANKS, VIP, rank } from './items.js';
import { el } from './bits.js';
import { NAMES } from './live.js';
import { CAST } from './quests.js';

export class Gate {
  constructor(scene, W, M) {
    this.W = W; this.box = { x0: -3.05, x1: 3.05, z0: -26.53, z1: -26.37, h: 1.1, y0: 0 }; const g = this.g = new THREE.Group(), post = lathe([[0, 0], [.16, 0], [.16, .02], [.05, .045], [.024, .06], [.022, .86], [.04, .88], [.045, .92], [.03, .96], [0, .98]], 16), xs = [-2.85, -.95, .95, 2.85];
    xs.forEach((x, i) => { const p = new THREE.Mesh(post, M.gold); p.position.set(x, 0, -26.45); p.castShadow = true; g.add(p); if (!i) return; const a = xs[i - 1], c = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => new THREE.Vector3(a + (x - a) * k / 8, .84 - .22 * Math.sin(k / 8 * Math.PI), -26.45))); const r = new THREE.Mesh(new THREE.TubeGeometry(c, 18, .022, 8), M.velvet); r.castShadow = true; g.add(r); }); scene.add(g); this.shut = false; this.set(0);
  }
  set(status) { const shut = status < VIP, b = this.W.boxes; if (shut === this.shut) return; this.shut = this.g.visible = shut; if (shut) b.push(this.box); else b.splice(b.indexOf(this.box), 1); }
  near(p) { return this.shut && Math.abs(p.x) < 3.4 && p.z < -24.6 && p.z > -27.2; }
}

const SAY = {
  staff: { Newcomer: ['Good evening.', 'Welcome to Midnight Stakes.', 'Enjoy the tables.'], Regular: ['Good to see you again.', 'Looking sharp tonight.'], 'High Roller': ['Good evening. The high tables are open for you.', 'A pleasure to have you with us.'], VIP: ['Welcome back. The VIP room is ready.', 'Anything you need, just ask.'], Whale: ['An honour, as always.', 'The whole house is at your service.'], Legend: ['We kept the best table for you.', 'It is a privilege to serve you.'], Icon: ['The whole floor knows you are here.', 'Your usual, whatever that is tonight.'], Tycoon: ['The owner sends their regards.', 'We can open any table you like.'], Titan: ['Should we close the street for you?', 'The crown tables are yours.'], Immortal: ['We named a floor after you. Almost.', 'It is an honour just to stand here.'] },
  security: { Newcomer: ['Evening. Enjoy yourself.'], Regular: ['Evening. Nice outfit.'], 'High Roller': ['Have a good night at the high tables.'], VIP: ['Go right ahead, the rope is open.'], Whale: ['Make way, please.', 'Right this way.'], Legend: ['Clear a path, please.'], Icon: ['No photos, please.'], Tycoon: ['Step back, everyone.'], Titan: ['Nobody touches the coat.'], Immortal: ['Please, do not stare at the light.'] },
  guest: { Regular: ['Nice look.', 'Good luck tonight.'], 'High Roller': ['Someone is doing well tonight.', 'Now that is style.', 'Love the {item}.'], VIP: ['Is that the {item}? Wow.', 'You must know the owner.', 'I need to win more.'], Whale: ['Look, over there. The {item}.', 'Who is that?', 'I have only seen the {item} in photos.'], Legend: ['It is really them.', 'The {item}. It is real.', 'Can I stand next to you for luck?'], Icon: ['I saw the {item} on a poster.', 'My friends will never believe this.'], Tycoon: ['They could buy this place.', 'The {item} costs more than my town.'], Titan: ['Is it glowing?', 'I think I need to sit down.'], Immortal: ['Is this a dream?', 'The {item}. There is only one in the world.'] },
};
const REACH = [0, 1.3, 2.4, 3.6, 5, 7, 8, 9, 10, 12];
const STAFF = { security: 'Security', host: 'Host', bartender: 'Bartender', waiter: 'Waiter', dealer: 'Dealer', sommelier: 'Sommelier', pianist: 'Pianist' };
// Who is talking: a name and what they are doing here.
export function whoIs(p) {
  if (p.who) return [CAST[p.who].name, CAST[p.who].role]; p.nick ||= (l => l[(p.row * 13 + 5) % l.length])(NAMES[p.sex === 'f' ? 'f' : 'm']); const s = p.seat;
  return [p.nick, STAFF[p.role] || (!s ? 'Guest' : s.table ? `At ${s.table.label}` : s.kind === 'slot' ? 'At the slots' : s.kind === 'bar' ? 'At the bar' : 'Relaxing')];
}
export class Social {
  constructor(player, crowd, box) { this.pl = player; this.crowd = crowd; this.el = box; this.note = document.getElementById('toast'); this.next = 3; this.show = 0; this.v = new THREE.Vector3(); this.last = new Map(); this.n = 0; box.replaceChildren(el('div', 'line'), el('p', '', this.name = el('b'), this.job = el('i'), this.words = el('span'))); }
  set(status, worn) { this.rank = rank(status); this.crowd.fame = REACH[RANKS.findIndex(r => r[1] === this.rank)]; const best = Object.values(worn).map(i => BY_ID[i]).filter(i => i?.status).sort((a, b) => b.price - a.price)[0]; this.item = best ? best.name.replace(/^(House|The) /, '') : null; if (this.item && !/^(Midnight|Star|Comet|Crown|Neon)/.test(this.item)) this.item = this.item[0].toLowerCase() + this.item.slice(1); }
  // Let somebody speak: the words come one by one, and their mouth moves with them.
  say(p, text, wait = 0) {
    const [name, job] = whoIs(p), words = text.split(' '); this.name.textContent = name; this.job.textContent = job; this.words.replaceChildren(...words.flatMap((w, i) => { const s = el('span', '', w); s.style.animationDelay = (wait + .12 + i * .13).toFixed(2) + 's'; return i ? [' ', s] : [s]; })); this.el.setAttribute('aria-label', `${name}: ${text}`);
    this.who = p; this.wait = wait; this.talk = words.length * .16 + .1; this.show = wait + 2.4 + words.length * .22; this.last.set(p, this.n); this.next = Math.max(this.next, this.show + 4 + Math.random() * 6); this.fresh = true;
  }
  update(dt) {
    const pl = this.pl, v = this.v; this.next -= dt; this.show -= dt;
    if (this.next <= 0 && pl.mode === 'walk') {
      this.next = .5; const r = Math.max(2.1, Math.min(3.2, this.crowd.fame || 0)); let best = null, bd = r;
      for (const p of this.crowd.list) { if (!p.group.visible || p.role === 'friend' || (p.live && p.role === 'player') || (p.who && !this.news?.(p.who))) continue; const g = p.group.position, d = Math.hypot(g.x - pl.pos.x, g.z - pl.pos.z); if (d < bd && Math.abs(g.y - pl.pos.y) < .5 && !((this.last.get(p) || -99) > this.n - 60)) { v.copy(g).setY(g.y + 1.6).project(pl.cam); if (v.z > 1 || Math.abs(v.x) > .85 || Math.abs(v.y) > .85) continue; bd = d; best = p; } }
      this.n++; if (best) { const kind = best.role === 'security' ? 'security' : ['walker', 'stander', 'player'].includes(best.role) ? 'guest' : best.role === 'pianist' ? null : 'staff', list = best.who ? ['Do you have a moment?', 'Come here a second.'] : (SAY[kind]?.[this.rank] || []).filter(t => this.item || !t.includes('{item}')); if (list.length) { this.say(best, list[Math.floor(Math.random() * list.length)].replace('{item}', this.item)); this.next = 7 + Math.random() * 7; best.gaze = 3; if (!best.emote && Math.random() < .5 && (best.role === 'stander' || best.role === 'host')) best.emote = { id: 'wave', t: -.2 }; } }
    }
    const w = this.who, e = this.el; if (this.show <= 0 || !w || this.shut?.() || pl.mode === 'studio' || pl.mode === 'wheel') { if (!e.hidden) e.hidden = true; return; }
    if (this.wait > 0) this.wait -= dt; else if (this.talk > 0) { this.talk -= dt; w.speak = w.t + .2; }
    // the line starts beside the head, on the side with the most room
    const g = w.group.position, m = pl.cam.matrixWorld.elements; w.b.head.getWorldPosition(v); if (Math.hypot(v.x - g.x, v.z - g.z) > 1) v.set(g.x, g.y + (w.seat ? 1.2 : 1.6), g.z); v.y += .13; const c = v.clone().project(pl.cam); this.left = this.fresh ? c.x > .3 : c.x > (this.left ? .1 : .5); const k = this.left ? -.15 : .15; v.x += m[0] * k; v.y += m[1] * k; v.z += m[2] * k; v.project(pl.cam);
    const off = v.z > 1 || Math.abs(v.x) > .98 || v.y > 1.05 || v.y < -.95; if (e.hidden !== off) e.hidden = off; if (off) return; const cls = (this.left ? 'left' : '') + (this.show < .35 ? ' out' : ''); if (e.className !== cls) e.className = cls; if (this.fresh) { this.fresh = false; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; }
    e.style.transform = `translate(${Math.max(innerWidth > 680 ? 178 : 62, (v.x + 1) / 2 * innerWidth).toFixed(1)}px,${Math.max(this.note?.offsetHeight ? 252 : pl.mode === 'seated' ? 156 : 112, (1 - v.y) / 2 * innerHeight).toFixed(1)}px)`;
  }
}
