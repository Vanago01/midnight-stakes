// Small soft particles: smoke, steam and the shimmer of Legendary clothes.
import * as THREE from 'three';
import { CLOCK } from './tailor.js';

export class Puffs {
  constructor(scene, n, glow) {
    this.n = n; this.next = 0; this.live = 0; this.v = new Float32Array(n * 3); this.age = new Float32Array(n).fill(9); this.life = new Float32Array(n).fill(1); this.s = new Float32Array(n * 2); this.a0 = new Float32Array(n); this.wob = new Float32Array(n);
    const g = this.g = new THREE.BufferGeometry(); for (const [k, q] of [['position', 3], ['tint', 3], ['look', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * q), q).setUsage(THREE.DynamicDrawUsage)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.u = { h: { value: 800 } };
    this.o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: this.u,
      vertexShader: 'attribute vec3 tint;attribute vec2 look;uniform float h;varying vec4 c;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(420.,look.x*h*projectionMatrix[1][1]/max(.05,-m.z));c=vec4(tint,look.y*smoothstep(.05,.3,-m.z));}',
      fragmentShader: glow ? 'varying vec4 c;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p),s=max(0.,1.-r);float cross=max(0.,1.-abs(p.x)*9.)*max(0.,1.-abs(p.y))+max(0.,1.-abs(p.y)*9.)*max(0.,1.-abs(p.x));' + (glow === 'fire' ? 'cross=0.;' : '') + 'gl_FragColor=vec4(c.rgb*(s*s*s*1.5+cross*.9)*c.a,1.);}' : 'varying vec4 c;void main(){float r=length(gl_PointCoord*2.-1.);float a=smoothstep(1.,.0,r);gl_FragColor=vec4(c.rgb,a*a*c.a);}' }));
    this.o.frustumCulled = false; this.o.renderOrder = 5; this.o.visible = false; scene.add(this.o);
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, c, a) { const i = this.next; this.next = (i + 1) % this.n; const P = this.g.attributes; P.position.setXYZ(i, x, y, z); P.tint.setXYZ(i, c.r, c.g, c.b); this.v.set([vx, vy, vz], i * 3); this.age[i] = 0; this.life[i] = life; this.s[i * 2] = s0; this.s[i * 2 + 1] = s1; this.a0[i] = a; this.wob[i] = Math.random() * 6; P.tint.needsUpdate = true; }
  update(dt, drag = 0.6, rise = 0, lift = drag, sway = .012) {
    const { position: p, look: l } = this.g.attributes, v = this.v; let on = 0; const k = Math.exp(-drag * dt), ky = Math.exp(-lift * dt);
    for (let i = 0; i < this.n; i++) { const t = (this.age[i] += dt) / this.life[i]; if (t >= 1) { if (l.getY(i)) l.setXY(i, 0, 0); continue; } on++; const w = this.wob[i] + this.age[i] * 2; v[i * 3] *= k; v[i * 3 + 2] *= k; v[i * 3 + 1] = v[i * 3 + 1] * ky + rise * dt; p.setXYZ(i, p.getX(i) + (v[i * 3] + Math.sin(w) * sway) * dt, p.getY(i) + v[i * 3 + 1] * dt, p.getZ(i) + (v[i * 3 + 2] + Math.cos(w * 1.3) * sway) * dt); l.setXY(i, this.s[i * 2] + (this.s[i * 2 + 1] - this.s[i * 2]) * Math.sqrt(t), this.a0[i] * Math.min(1, t * 8) * (1 - t)); }
    this.o.visible = on > 0; if (on || this.live) { p.needsUpdate = l.needsUpdate = true; } this.live = on;
  }
}
const w = new THREE.Vector3(), rnd = () => Math.random() - 0.5;
const COSMOS = ['#ff9fe0', '#8fd0ff', '#fff3d6', '#c79bff'].map(c => new THREE.Color(c));
const PAPER = ['#ffd36b', '#ff5f7e', '#6fd3ff', '#fff3d6', '#b98cff'].map(c => new THREE.Color(c));
// Gold and coloured paper in the air after a big win.
export class Confetti {
  constructor(scene) { this.p = new Puffs(scene, 240, true); }
  burst(at, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 0.25 + Math.random() * 0.75; this.p.emit(at.x + rnd() * 0.3, at.y + rnd() * 0.1, at.z + rnd() * 0.2, Math.cos(a) * s, 0.9 + Math.random() * 1.3, Math.sin(a) * s, 1.3 + Math.random() * 1.1, 0.02, 0.008, PAPER[i % 5], 1.5); } }
  update(dt, h) { this.p.u.h.value = h; this.p.update(dt, 0.8, -2.2, 0.25); }
}
export class Shimmer {
  constructor(scene) { this.p = new Puffs(scene, 220, true); this.t = 0; }
  // person.sparks says which worn items shine, and where
  update(dt, person, speed, shown) {
    this.t += dt; CLOCK.value = this.t; if (person.tint) { const hue = person.tint.userData.hue; person.tint.emissive.setHSL(hue == null ? (.86 + this.t * .07) % 1 : hue + Math.sin(this.t * .8) * .04, 1, .5); person.tint.color.copy(person.tint.emissive); }
    if (shown) for (const s of person.sparks || []) {
      if (s.at[0] === 'head' && person.headOn === false) continue;
      const walk = s.kind === 'steps'; s.t += dt * { glint: 5, aurora: 11, ember: 15, snow: 13, bolt: 7, cosmos: 14, halo: 15, steps: speed > .3 ? 26 : 5 }[s.kind]; while (s.t > 1) {
        s.t--; const [, x, y, z, r, h] = s.at; w.set(x + rnd() * r * 1.7, y + rnd() * h, z + rnd() * r * 1.1); s.bone.localToWorld(w); if (walk) w.y = person.group.position.y + .02 + Math.random() * .07; const hand = r <= .05;
        if (s.kind === 'glint') this.p.emit(w.x, w.y, w.z, 0, .01, 0, .55, hand ? .012 : .028, hand ? .02 : .05, s.c, 1.6); else if (s.kind === 'aurora') this.p.emit(w.x, w.y, w.z, rnd() * .05, .05, rnd() * .05, 1.8, .012, .03, s.c, .8); else if (s.kind === 'snow') this.p.emit(w.x + rnd() * .1, w.y + .05, w.z + rnd() * .1, rnd() * .08, -.12, rnd() * .08, 2, hand ? .008 : .014, .01, s.c, 1.3); else if (s.kind === 'bolt') { const n = hand ? 2 : 4, dx = rnd() * .07, dy = rnd() * .09; for (let i = 0; i < n; i++) this.p.emit(w.x + dx * i + rnd() * .02, w.y + dy * i + rnd() * .02, w.z + rnd() * .03, 0, 0, 0, .22, hand ? .016 : .036, .008, s.c, 2.4); }
        else if (s.kind === 'cosmos') this.p.emit(w.x, w.y, w.z, rnd() * .06, .03 + rnd() * .05, rnd() * .06, 1.7, hand ? .008 : .012 + Math.random() * .022, .004, COSMOS[Math.floor(Math.random() * 4)], 1.7); else if (s.kind === 'halo') { const a = this.t * 1.6 + Math.random() * 6.283, q = hand ? .03 : .2 + r * .5; w.set(x, y + rnd() * h, z); s.bone.localToWorld(w); this.p.emit(w.x + Math.cos(a) * q, w.y, w.z + Math.sin(a) * q, -Math.sin(a) * .12, .09, Math.cos(a) * .12, 1.6, hand ? .01 : .022, .008, s.c, 1.5); }
        else if (s.kind === 'ember') this.p.emit(w.x, w.y, w.z, rnd() * .14, .16 + Math.random() * .2, rnd() * .14, 1.5, .014, .006, s.c, 2); else this.p.emit(w.x, w.y, w.z, rnd() * .1, .05, rnd() * .1, 1.2, .018, .04, s.c, 1.1);
      }
    }
    this.p.update(dt, 1.2, .02);
  }
}
