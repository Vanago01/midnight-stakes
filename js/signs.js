// The signs that hover over every table. Each one turns to face you as you walk around.
import * as THREE from 'three';
import * as X from './textures.js';

// They are drawn over the finished picture (post.js), so their letters are as sharp as the screen allows. depth: what stands in front of them.
const flat = (map, depth) => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, k: { value: 1 }, ...depth }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec2 u; varying float z; void main() { u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); z = -p.z; gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform sampler2D map; uniform highp sampler2D tD; uniform vec4 scale; uniform vec2 range, corner; varying vec2 u; varying float z;
float clear(ivec2 p) { float d = texelFetch(tD, clamp(p, ivec2(0), textureSize(tD, 0) - 1), 0).r; return step(z, range.x * range.y / (range.y - d * (range.y - range.x)) + .06); }
void main() { vec4 c = texture2D(map, u, -.4); vec2 p = (gl_FragCoord.xy * scale.xy + scale.zw) * vec2(textureSize(tD, 0)) - .5, f = fract(p); ivec2 i = ivec2(floor(p));
  c.a *= mix(mix(clear(i), clear(i + ivec2(1, 0)), f.x), mix(clear(i + ivec2(0, 1)), clear(i + ivec2(1, 1)), f.x), f.y) * smoothstep(34., 27., z) * smoothstep(1.7, 2.8, z); vec2 at = gl_FragCoord.xy * scale.xy; c.a *= 1. - .9 * smoothstep(corner.x + .03, corner.x, at.x) * smoothstep(corner.y - .03, corner.y, at.y); if (c.a < .004) discard;
  c.rgb = mix(c.rgb * 12.92, 1.055 * pow(max(c.rgb, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, c.rgb)); gl_FragColor = c; }` });
const made = new Map(), plate = new THREE.PlaneGeometry(1.5, 0.52), DOT = { low: '#5fd39a', medium: '#ffc861', high: '#ff8b5c', vip: '#c79bff', platinum: '#d9e4f2', sapphire: '#6fa8ff', emerald: '#4fe0a0', ruby: '#ff6480', onyx: '#c3b8d6', diamond: '#a8ecff', crown: '#ffd76a' };
function face(name, tier, key, depth) {
  const id = name + key; if (made.has(id)) return made.get(id);
  const c = X.canvas(1024, 356, (g, W, H) => {
    const p = 14; g.clearRect(0, 0, 1024, 356); g.beginPath(); g.roundRect(p, p, 1024 - p * 2, 356 - p * 2, 46); const bg = g.createLinearGradient(0, 0, 0, 356); bg.addColorStop(0, 'rgba(32,20,14,.94)'); bg.addColorStop(1, 'rgba(10,6,6,.94)'); g.fillStyle = bg; g.fill(); const e = g.createLinearGradient(0, 0, 1024, 356); e.addColorStop(0, '#fff0bd'); e.addColorStop(0.35, '#b98436'); e.addColorStop(0.65, '#ffe3a0'); e.addColorStop(1, '#9a6a26'); g.strokeStyle = e; g.lineWidth = 9; g.stroke();
    let s = 124; do { g.font = `${s}px ${X.DISPLAY}`; s -= 4; } while (g.measureText(name).width > 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe2a0'; g.fillText(name, 512, 142);
    const t = `${X.big(tier.min)} to ${X.big(tier.max)}`; g.font = `600 64px ${X.SANS}`; const w = g.measureText(t).width; g.fillStyle = DOT[key] || '#ffe2a0'; g.beginPath(); g.arc(512 - w / 2 - 34, 266, 15, 0, 7); g.fill(); g.fillStyle = '#f6ead2'; g.fillText(t, 512, 268);
  }), m = flat(X.tex(c, { aniso: 8 }), depth); made.set(id, m); return m;
}
// Hang one over each table of a floor, and keep them turned to the camera.
export function hangSigns(W, depth) {
  W.over = new THREE.Group(); const list = W.tables.map((t, i) => { const m = new THREE.Mesh(plate, face(t.label, t.tier, t.tierKey, depth)), y = t.y + (t.kind === 'bigsix' ? 3.35 : 2.52); m.position.set(t.x, y, t.z - (t.kind === 'bigsix' ? 0.7 : 0.1)); m.renderOrder = 4; m.userData = { y, k: i * 1.7 }; W.over.add(m); return m; });
  W.resign = () => W.tables.forEach((t, i) => { list[i].material = face(t.label, t.tier, t.tierKey, depth); });
  W.update.push((t, dt, frame, cam) => { for (const m of list) { const dx = cam.x - m.position.x, dz = cam.z - m.position.z, d = Math.hypot(dx, dz); m.visible = d < 34; if (!m.visible) continue; m.rotation.y = Math.atan2(dx, dz); m.position.y = m.userData.y + Math.sin(t * 1.1 + m.userData.k) * 0.018; m.scale.setScalar(Math.min(1.5, 0.72 + d * 0.035)); } });
  return list;
}
