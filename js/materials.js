// The casino's material library.
import * as THREE from 'three';
import * as X from './textures.js';
import { surface, look } from './models.js';
import { chipMats } from './tables.js';
import { rng } from './util.js';

// The biggest matt surfaces use the cheaper Lambert model.
const L = (o, u) => { const m = new THREE.MeshLambertMaterial(o); Object.assign(m.userData, u); return m; };
const S = (o, u) => { const m = new THREE.MeshStandardMaterial(o); Object.assign(m.userData, u); return m; };
// Emissive surfaces go above 1.0 so the bloom pass picks them up.
const E = (r, g, b, o = {}) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), ...o }); m.userData.cast = false; return m; };

// A runner woven in deep red (or a floor's own colours) with a small gold trellis.
function rug(a = '#4a0f1c', b = '#5e1626', line = '#b98d45') {
  return X.tex(X.canvas(512, 512, (g, w) => { g.fillStyle = a; g.fillRect(0, 0, w, w); const n = 4, s = w / n; for (let i = -1; i <= n; i++) for (let j = -1; j <= n * 2; j++) { const x = (i + (j % 2 ? 0.5 : 0) + 0.5) * s, y = j * s / 2; g.fillStyle = (i + j) % 2 ? b : a; g.beginPath(); g.moveTo(x, y - s / 2); g.lineTo(x + s / 2, y); g.lineTo(x, y + s / 2); g.lineTo(x - s / 2, y); g.fill(); g.strokeStyle = line; g.lineWidth = 3; g.stroke(); g.fillStyle = line; for (let k = 0; k < 4; k++) { g.save(); g.translate(x, y); g.rotate(k * Math.PI / 2); g.beginPath(); g.ellipse(0, -s * 0.13, s * 0.045, s * 0.1, 0, 0, 7); g.fill(); g.restore(); } g.beginPath(); g.arc(x, y, s * 0.045, 0, 7); g.fillStyle = a; g.fill(); } const R = rng(3); for (let i = 0; i < 9000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,225,190,.05)' : 'rgba(0,0,0,.09)'; g.fillRect(R() * w, R() * w, 2, 3); } }), { repeat: true });
}
// A herringbone floor cut from the photographed walnut.
function parquet() {
  const im = surface('walnut_d', 1).image, L = 256, S = 64, plank = (g, seed) => { const R = rng(seed + 11), sx = R() * (im.width - 260), sy = R() * (im.height - 70); g.drawImage(im, sx, sy, L, S, 1, 1, L - 2, S - 2); g.fillStyle = `rgba(${R() < 0.5 ? '255,190,120' : '20,6,2'},${R() * 0.18})`; g.fillRect(1, 1, L - 2, S - 2); };
  const c = X.canvas(1024, 1024, (g, w) => { g.fillStyle = '#1a0d07'; g.fillRect(0, 0, w, w); for (let row = -4; row < 20; row++) for (let i = -3; i < 3; i++) { const x = i * L * 2 + row * S, y = row * S, id = ((row + 16) % 16) * 8 + ((i + 8) % 2) * 2; g.save(); g.translate(x, y); plank(g, id); g.restore(); g.save(); g.translate(x + L + S, y - L + S); g.rotate(Math.PI / 2); plank(g, id + 1); g.restore(); } });
  return X.tex(c, { repeat: true });
}
// Wall cloth and panelling of a room that differs from the rest of its floor.
const TONES = { plum: ['#43263f', 1.4], green: ['#1b3f31', 1.4], navy: ['#1e2f58', 1.5], teal: ['#18424a', 1.4], ivory: ['#8f7a5c', 0.62], black: ['#2a211d', 1.7], wine: ['#5a0f28', 1.2] }, RUGS = { plum: ['#241029', '#33163a', '#b08a4c'], green: ['#0c261c', '#123628', '#b98d45'], navy: ['#0d1636', '#13214e', '#b99a5c'], wine: ['#3a0c18', '#4c1120', '#b98d45'], violet: ['#2c1140', '#3c1a56', '#c79a4a'] };
export function toned(M, tone) {
  const own = M.tones ||= {}; if (own[tone]) return own[tone]; const [c, lift] = TONES[tone], wall = new THREE.Color(c), K = M.kit, d = K.damask.clone(), p = K.panel.clone(); d.userData = { ...K.damask.userData }; p.userData = { ...K.panel.userData };
  d.color.copy(wall).multiplyScalar(1.15); d.emissive.copy(wall).multiplyScalar(0.3 * lift); p.color.copy(wall).multiplyScalar(0.55); return own[tone] = { damask: d, panel: p };
}
export function rugged(M, tone) { const own = M.rugs ||= {}; if (own[tone]) return own[tone]; const r = M.runner.clone(); r.userData = { cast: false }; r.map = rug(...RUGS[tone]); return own[tone] = r; }
// Carpets get the depth of a real pile, polished floors a place in the reflections.
let PILE = null; const pile = s => {
  if (!PILE) { PILE = X.tex(look('carpet'), { srgb: false, repeat: true }); } s.uniforms.tPile = { value: PILE };
  s.vertexShader = 'varying vec3 vSpot;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSpot = (modelMatrix * vec4(transformed, 1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot; uniform sampler2D tPile;')
    .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 q = vSpot.xz; float f = texture2D(tPile, q * 1.9).g * 2., c = texture2D(tPile, q * .13 + .3).g * 2., t = texture2D(tPile, q * .021).g * 2.; diffuseColor.rgb *= mix(.55, 1.45, clamp(f * .5, 0., 1.)) * (.8 + .2 * c) * (.82 + .18 * t); }')
    .replace('#include <opaque_fragment>', '{ float e = 1. - saturate(dot(normalize(vViewPosition), normal)); outgoingLight *= 1. + .55 * e * e * e; }\n#include <opaque_fragment>');
};
export function floorFx(own, mat) { if (mat.normalMap && mat.normalMap.source === surface('carpet_n').source) own.onBeforeCompile = pile; return mat.userData.gloss ?? (mat.isMeshStandardMaterial && mat.roughness < 0.3 ? 1 : 0); }
// Glass: nearly nothing seen straight on, bright where it catches the light and along its edges.
export function clear(m, edge = 0.4) {
  m.transparent = true; m.depthWrite = false; m.fog = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float gf = pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.); gl_FragColor = vec4((totalDiffuse + totalEmissiveRadiance) * diffuseColor.a + totalSpecular * (1. + 1.5 * gf) + diffuse * gf * .06, clamp(diffuseColor.a + gf * ${edge.toFixed(2)}, 0., 1.));`); }; m.customProgramCacheKey = () => 'clear' + edge; return m;
}
export function makeMaterials() {
  const cream = surface('calacatta_d', 0.8), black = surface('portoro_d', 0.8), plain = surface('calacatta_s_d', 0.9), noir = surface('portoro_s_d', 0.9);
  const carpet = X.tex(X.carpet(), { repeat: true });
  carpet.repeat.set(38, 28.5);
  const N = k => new THREE.Vector2(k, k);

  const M = {
    carpet: S({ map: carpet, normalMap: surface('carpet_n', 110, 82), normalScale: N(0.9), roughness: 1, envMapIntensity: 0.25 }, { cast: false }),
    runner: S({ map: rug(), normalMap: surface('carpet_n', 3), normalScale: N(0.9), roughness: 1, envMapIntensity: 0.25 }, { cast: false }),
    vipCarpet: S({ color: 0x4a1f63, normalMap: surface('carpet_n', 3), normalScale: N(0.9), roughness: 1, envMapIntensity: 0.3 }, { cast: false }),
    floorCream: S({ map: cream, color: 0xe2d6c4, roughness: 0.12, envMapIntensity: 0.55 }, { cast: false }),
    floorBlack: S({ map: black, color: 0xffffff, roughness: 0.09, envMapIntensity: 0.7 }, { cast: false }),
    floorWood: S({ map: parquet(), normalMap: surface('walnut_n', 0.7), normalScale: N(0.18), roughness: 0.24, envMapIntensity: 0.7 }, { cast: false, gloss: 0.6 }),
    show: clear(S({ color: 0x0c0d0e, roughness: 0.02, metalness: 0, opacity: 0.012, envMapIntensity: 0.22 }, { cast: false }), 0.1), suede: S({ color: 0x2c0f1a, normalMap: surface('velvet_n', 3), normalScale: N(0.6), roughness: 0.85, envMapIntensity: 0.4 }),
    pane: clear(S({ color: 0x9fb4c4, roughness: 0.02, metalness: 0, opacity: 0.05, envMapIntensity: 1.5 }, { cast: false }), 0.25),
    marble: S({ map: plain, color: 0xe6dccb, roughness: 0.16 }),
    noir: S({ map: noir, roughness: 0.1 }),
    walnut: S({ map: surface('walnut_d', 1), normalMap: surface('walnut_n', 1), normalScale: N(0.35), color: 0xb0745a, roughness: 0.27, envMapIntensity: 1.1 }),
    beam: L({ color: 0x3a2116 }, { cast: false, receive: false }),
    trim: S({ color: 0xc79a4b, metalness: 1, roughness: 0.3 }, { cast: false }),
    gold: S({ color: 0xd8a951, metalness: 1, roughness: 0.22 }),
    brass: S({ color: 0xb98f4a, metalness: 1, roughness: 0.35 }),
    chrome: S({ color: 0xd9dde0, metalness: 1, roughness: 0.14 }),
    gloss: S({ color: 0x0c0b0d, roughness: 0.12, metalness: 0.2 }),
    dark: S({ color: 0x17130f, roughness: 0.6 }),
    leather: S({ color: 0x2a1a12, normalMap: surface('leather_n', 5), normalScale: N(0.7), roughness: 0.42 }),
    oxblood: S({ color: 0x5e1018, normalMap: surface('leather_n', 4), normalScale: N(0.7), roughness: 0.4 }),
    velvet: S({ color: 0x8c1028, normalMap: surface('velvet_n', 3), normalScale: N(0.6), roughness: 0.82, envMapIntensity: 0.5 }),
    teal: S({ color: 0x0e3b44, normalMap: surface('velvet_n', 3), normalScale: N(0.6), roughness: 0.82, envMapIntensity: 0.5 }),
    cream: S({ color: 0xd9c8a8, normalMap: surface('boucle_n', 4), normalScale: N(0.6), roughness: 0.85 }),
    white: S({ color: 0xf1ebdf, roughness: 0.5 }),
    leaf: S({ color: 0x1f5a2b, roughness: 0.42, envMapIntensity: 0.55, side: THREE.DoubleSide }), leaf2: S({ color: 0x3f7f35, roughness: 0.45, envMapIntensity: 0.55, side: THREE.DoubleSide }),
    trunk: L({ color: 0x5a3d22 }),
    crystal: S({ color: 0xfff3dc, metalness: 0.25, roughness: 0.04, emissive: 0xffc98a, emissiveIntensity: 0.55 }, { cast: false }),
    glass: clear(S({ color: 0xffffff, roughness: 0.03, metalness: 0, opacity: 0.07, envMapIntensity: 1.7 }, { cast: false })),
    glassFrost: clear(S({ color: 0xcfe0ff, roughness: 0.35, opacity: 0.3 }, { cast: false })),
    whiskey: S({ color: 0xb4580f, roughness: 0.05, emissive: 0x5a2400, emissiveIntensity: 0.5 }),
    bottle: S({ color: 0xffffff, roughness: 0.08, metalness: 0.05, emissive: 0x33200f, emissiveIntensity: 0.4 }),
    bulb: E(5, 3.4, 1.7), lamp: E(3.6, 2.6, 1.5), strip: E(2.6, 1.5, 0.55), night: E(0.16, 0.2, 0.42),
    glowStrip: E(0.85, 0.82, 0.75), btn: E(0.62, 0.36, 0.1), spin: E(1.05, 0.08, 0.06),
  };
  M.trim.userData.receive = false;
  return dressRoom(M, {});
}
// Materials used only by the Blender models, in the colours of a floor.
// t: { uph, wall, ceil, led, wood, metal, carpet, stone }
export function dressRoom(base, t) {
  if (t.lift && t.ceil) t = { ...t, ceil: '#' + new THREE.Color(t.ceil).multiplyScalar(1.35).getHexString() };
  const M = Object.create(base), N = k => new THREE.Vector2(k, k), side = [1 / (Math.PI * 2 * 0.0205), 1 / 0.0036];
  if (t.metal) { const was = [base.gold, base.brass, base.trim]; ['gold', 'brass', 'trim'].forEach((k, i) => { M[k] = was[i].clone(); M[k].color.set(t.metal).multiplyScalar([1, 0.85, 0.92][i]); M[k].userData = { ...was[i].userData }; }); }
  if (t.wood) { M.walnut = base.walnut.clone(); if (t.wood === 'rosewood') { M.walnut.map = surface('rosewood_d', 1); M.walnut.color.set(0xb06a5c); } else M.walnut.color.set(t.wood); }
  if (t.carpet) { M.carpet = base.carpet.clone(); M.carpet.userData = { ...base.carpet.userData }; M.carpet.map = X.tex(X.carpet(t.carpet), { repeat: true }); M.carpet.map.repeat.set(38, 28.5); M.runner = base.runner.clone(); M.runner.userData = { cast: false }; M.runner.map = rug(t.carpet.deep, t.carpet.mid, t.carpet.line); M.vipCarpet = base.vipCarpet.clone(); M.vipCarpet.userData = { cast: false }; M.vipCarpet.color.set(t.uph || '#6a1022').multiplyScalar(0.55); }
  if (t.stone) { M.floorCream = base.floorCream.clone(); M.floorCream.userData = { cast: false }; M.floorCream.color.set(t.stone[0]); }
  const wall = new THREE.Color(t.wall || '#6b1626');
  M.kit = {
    uph: S({ color: t.uph || '#6a1022', normalMap: surface('velvet_n', 2.5), normalScale: N(0.55), roughness: 0.74, envMapIntensity: 0.6 }),
    panel: S({ color: wall.clone().multiplyScalar(0.55), roughness: 0.35 }),
    damask: S({ color: wall.clone().multiplyScalar(1.15), roughness: 0.55, envMapIntensity: 0.7, emissive: wall.clone().multiplyScalar(0.3 * (t.lift || 1)) }, { cast: false, receive: false, grain: 'damask', grainScale: 1.1, bump: 0.9, weave: 100 }),
    damask2: S({ color: wall.clone().multiplyScalar(1.5), normalMap: surface('jacquard_n', 1), normalScale: N(0.8), roughness: 0.6 }), mirror: S({ color: 0x7d5636, metalness: 1, roughness: 0.42, envMapIntensity: 0.7 }, { cast: false }),
    ceil: S({ color: t.ceil || '#2b1a12', roughness: 0.7, emissive: t.ceil || '#2b1a12', emissiveIntensity: 0.6 * (t.lift || 1) }, { cast: false, receive: false }),
    shade: S({ color: 0xffe3b8, roughness: 0.8, emissive: 0xffa75a, emissiveIntensity: 1.5, side: THREE.DoubleSide }), shade2: S({ color: 0xf6d9a8, roughness: 0.8, emissive: 0xff9a4a, emissiveIntensity: 1.1, side: THREE.DoubleSide }),
    led: E(1.6, 0.6, 0.25), strip2: E(1.5, 0.95, 0.45), lens: S({ color: 0xffffff, roughness: 0.2, emissive: 0xffe0a8, emissiveIntensity: 1.3 }), felt2: S({ color: 0x0c3d28, roughness: 0.95 }), dome: base.glass, glow: base.lamp, screen: base.gloss, topper: base.gloss,
  };
  chipMats().forEach((c, i) => { const m = c.side.clone(); m.map = c.side.map.clone(); m.map.repeat.set(...side); M.kit['chips' + i] = m; });
  return M;
}
