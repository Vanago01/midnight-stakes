// Takes the little product pictures used in the shop and the wardrobe, from the real 3D items.
import * as THREE from 'three';
import { Person } from './people.js';
import { flushUber } from './uber.js';
import { dress, makeItem } from './dress.js';
import { BY_ID, LOOK, tidy } from './items.js';

const W = 132, H = 164, FRAME = { top: [1.18, .62, .1], jacket: [1.16, .74, .1], bottom: [.52, 1.1, .1], dress: [.78, 1.62, .1], shoes: [.1, .36, .55], fit: [.9, 2.02, .12], face: [1.55, .5, .1] };
const VIEW = { hat: [.35, .35, 1], glasses: [.3, .2, 1], watch: [.25, .45, -1], ring: [.45, .5, -1], necklace: [.1, .3, 1], lighter: [.45, .2, 1] };
const curve = x => { x *= .86; const y = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), c = Math.min(1, Math.max(0, y)); return c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055; };
export class Photo {
  constructor(renderer, env) {
    this.r = renderer; this.done = new Map(); this.queue = []; const s = this.scene = new THREE.Scene(); s.environment = env; s.environmentIntensity = 1; s.background = new THREE.Color(0x140c0a);
    s.add(new THREE.HemisphereLight(0xffeedd, 0x40281c, 1.7)); const k = new THREE.DirectionalLight(0xfff0dc, 2.6); k.position.set(-1.6, 2.6, 3); s.add(k); const b = new THREE.DirectionalLight(0xffb060, 1.6); b.position.set(2, 1.5, -2.4); s.add(b);
    this.cam = new THREE.PerspectiveCamera(24, W / H, .01, 20); this.rt = new THREE.WebGLRenderTarget(W * 2, H * 2, { type: THREE.HalfFloatType, samples: 4 }); this.buf = new Uint16Array(W * H * 16);
  }
  key(item, look) { return item.slot === 'fit' ? item.id + JSON.stringify(look) : FRAME[item.slot] ? item.id + look.build + look.skin : item.id; }
  // Ask for a picture; done(url) is called when it is ready.
  want(item, look, done) { const k = this.key(item, look), u = this.done.get(k); if (u) return done(u); this.queue.push({ item, look, k, done }); }
  clear() { this.queue.length = 0; }
  // One picture per frame keeps the game smooth.
  tick() { const q = this.queue.shift(); if (!q) return; if (!this.done.has(q.k)) this.done.set(q.k, this.shoot(q.item, q.look)); q.done(this.done.get(q.k)); }
  shoot(item, look) { return this.take(item, look).toDataURL('image/jpeg', .86); }
  // Head and shoulders of the player, for the players card.
  portrait(c, look, worn) { const k = JSON.stringify([look, worn]); if (this.mine !== k) { this.mine = k; this.face = this.take({ slot: 'face', worn }, look); } const f = this.face, s = Math.max(c.width / f.width, c.height / f.height), w = f.width * s, h = f.height * s; c.getContext('2d').drawImage(f, (c.width - w) / 2, (c.height - h) * .3, w, h); return true; }
  take(item, look) {
    const f = FRAME[item.slot], c = this.cam; let extra = null, alone = null;
    if (f) {
      const p = this.p ||= new Person(this.scene, { level: 2 }); p.group.visible = true; const w = item.slot === 'jacket' ? { jacket: item.id, top: 's-shirt' } : item.slot === 'shoes' && item.v.kind === 'heel' ? { shoes: item.id, dress: 's-dress' } : { [item.slot]: item.id, ...(item.slot === 'dress' ? { shoes: 's-heels' } : {}) };
      if (item.slot === 'fit' || item.slot === 'face') dress(p, look, item.worn); else dress(p, { ...LOOK, build: look.build, skin: look.skin, hair: look.build === 'f' ? 'bun' : 'side' }, tidy(w)); p.stand(); for (const s of [1, -1]) p.arm(s, s * .3, .93, .06, [s * .1, -1, .18], [-s, 0, .25], [s * .4, -.1, -1]); p.apply(1, 60); p.fresh = true;
      const [y, h, turn] = f, d = h / 2 / Math.tan(12 * Math.PI / 180) * 1.02; p.group.rotation.y = 0; c.position.set(Math.sin(turn * 2.4) * d, y + (item.slot === 'shoes' ? .42 : .06), Math.cos(turn * 2.4) * d); c.lookAt(0, y, item.slot === 'shoes' ? .05 : 0);
    } else {
      if (this.p) this.p.group.visible = false; alone = makeItem(item); this.scene.add(alone); alone.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(alone, true), m = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2; const v = VIEW[item.slot], d = new THREE.Vector3(...v).normalize().multiplyScalar(r / Math.sin(12 * Math.PI / 180) * ({ glasses: 1.12, necklace: .9, hat: 1.02 }[item.slot] || .92)); c.position.copy(m).add(d); c.lookAt(m);
    }
    c.near = .005; c.updateProjectionMatrix(); const R = this.r, keep = R.getRenderTarget(); flushUber(R); const auto = R.shadowMap.needsUpdate; R.shadowMap.needsUpdate = false; R.setRenderTarget(this.rt); R.render(this.scene, c); R.readRenderTargetPixels(this.rt, 0, 0, W * 2, H * 2, this.buf); R.setRenderTarget(keep); R.shadowMap.needsUpdate = auto;
    if (alone) { this.scene.remove(alone); alone.traverse(q => q.geometry?.dispose()); }
    const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2; const g = cv.getContext('2d'), id = g.createImageData(W * 2, H * 2), o = id.data, h = THREE.DataUtils.fromHalfFloat, n = W * 2; if (!Photo.lut) { Photo.lut = new Uint8Array(65536); for (let i = 0; i < 31744; i++) Photo.lut[i] = curve(h(i)) * 255; Photo.lut.fill(255, 31744, 32768); }
    for (let y = 0; y < H * 2; y++) for (let x = 0; x < n; x++) { const a = ((H * 2 - 1 - y) * n + x) * 4, e = (y * n + x) * 4; o[e] = Photo.lut[this.buf[a]]; o[e + 1] = Photo.lut[this.buf[a + 1]]; o[e + 2] = Photo.lut[this.buf[a + 2]]; o[e + 3] = 255; } g.putImageData(id, 0, 0); return cv;
  }
}
