// The tall mirror in the Wardrobe. Before every picture the room is drawn once more from behind the glass, only as much of it as the mirror shows.
import * as THREE from 'three';

const N = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Vector3(), L = new THREE.Vector3(), U = new THREE.Vector3(), C = new THREE.Vector4(), Q = new THREE.Vector4(), pl = new THREE.Plane(), v = new THREE.Vector3();
export class Mirror extends THREE.Mesh {
  constructor(w, h) {
    super(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: { map: { value: null }, at: { value: new THREE.Matrix4() }, size: { value: new THREE.Vector2(w, h) }, on: { value: 0 } },
      vertexShader: 'uniform mat4 at; varying vec4 q; varying vec2 u; void main() { u = uv; q = at * modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      // silvered glass: a breath of green, a bevel along the edge
      fragmentShader: 'uniform sampler2D map; uniform vec2 size; uniform float on; varying vec4 q; varying vec2 u; void main() { vec2 e = min(u, 1. - u) * size; float b = min(e.x, e.y), r = smoothstep(.034, .030, b); vec2 p = q.xy / q.w, d = (u - .5) * r * .02; vec3 c = mix(vec3(.05, .04, .035), texture2D(map, p + d).rgb, on) * vec3(.93, .96, .94); gl_FragColor = vec4(c * (1. - .25 * smoothstep(.003, .0, abs(b - .032))) + r * .012, 1.); }' }));
    this.w = w; this.h = h; this.eye = new THREE.PerspectiveCamera(); this.matrixAutoUpdate = true; this.rt = null;
  }
  // Draws what the mirror shows. see(camera, point) prepares the room for a view from behind the glass.
  draw(r, scene, cam, W2, H2, see) {
    this.updateMatrixWorld(); const e = this.eye, M = this.matrixWorld; N.set(0, 0, 1).transformDirection(M); P.setFromMatrixPosition(M); E.setFromMatrixPosition(cam.matrixWorld); const far = v.copy(E).sub(P).dot(N); if (far < .02) return false;
    // which part of the screen the glass covers
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1, behind = 0; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { Q.set(a * this.w / 2, b * this.h / 2, 0, 1).applyMatrix4(M).applyMatrix4(cam.matrixWorldInverse); if (Q.z > -.05) { behind++; continue; } Q.applyMatrix4(cam.projectionMatrix); const x = Q.x / Q.w, y = Q.y / Q.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (behind === 4) return false; if (behind) { x0 = y0 = -1; x1 = y1 = 1; } x0 = Math.max(-1, x0); y0 = Math.max(-1, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1); if (x1 <= x0 || y1 <= y0) return false;
    if (!this.rt || this.rt.width !== W2 || this.rt.height !== H2) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(W2, H2, { type: THREE.HalfFloatType, samples: 4 }); this.material.uniforms.map.value = this.rt.texture; }
    // the eye behind the glass, looking at the mirrored point
    e.position.copy(E).addScaledVector(N, -2 * far); L.set(0, 0, -1).transformDirection(cam.matrixWorld).reflect(N).add(e.position); U.set(0, 1, 0).transformDirection(cam.matrixWorld).reflect(N); e.up.copy(U); e.lookAt(L); e.near = cam.near; e.far = cam.far; e.updateMatrixWorld(); e.projectionMatrix.copy(cam.projectionMatrix); see(e, v.copy(P).addScaledVector(N, .4));
    this.material.uniforms.at.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(e.projectionMatrix).multiply(e.matrixWorldInverse);
    // nothing behind the glass may be drawn: the near side of the view becomes the mirror itself
    pl.setFromNormalAndCoplanarPoint(N, P).applyMatrix4(e.matrixWorldInverse); C.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const m = e.projectionMatrix, q = m.elements; Q.set((Math.sign(C.x) + q[8]) / q[0], (Math.sign(C.y) + q[9]) / q[5], -1, (1 + q[10]) / q[14]); C.multiplyScalar(2 / C.dot(Q)); q[2] = C.x; q[6] = C.y; q[10] = C.z + 1 - .003; q[14] = C.w; e.projectionMatrixInverse.copy(m).invert();
    // the picture is the other way round, left and right
    const t = this.rt, X0 = Math.floor((.5 - x1 * .5) * W2) - 3, X1 = Math.ceil((.5 - x0 * .5) * W2) + 3, Y0 = Math.floor((y0 * .5 + .5) * H2) - 3, Y1 = Math.ceil((y1 * .5 + .5) * H2) + 3; t.scissorTest = true; t.scissor.set(Math.max(0, X0), Math.max(0, Y0), Math.min(W2, X1) - Math.max(0, X0), Math.min(H2, Y1) - Math.max(0, Y0));
    const was = r.getRenderTarget(), auto = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; this.material.uniforms.on.value = 1; this.visible = false; r.setRenderTarget(t); r.clear(); r.render(scene, e); r.setRenderTarget(was); this.visible = true; r.shadowMap.needsUpdate = auto; return true;
  }
}
