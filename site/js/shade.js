// Sun shadows are worked out once and kept: one picture of the whole village and one of the building you are in. They are drawn again only when the sun or the season changes.
import * as THREE from 'three';
const UPV = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), M = new THREE.Matrix4();
export class Shade {
  constructor(renderer, sun) { Object.assign(this, { renderer, sun, slots: {}, now: null, drawn: 0 }); }
  // points: corners of what has to be covered. stamp: anything that, when it changes, makes the picture out of date.
  use(name, stamp, dir, points, { size, bias, normal }) { const { sun } = this, sh = sun.shadow, was = this.now; if (was?.name === name && was.stamp === stamp) return false; if (was) { was.map = sh.map; was.matrix.copy(sh.matrix); }
    const s = this.slots[name] ||= { name, stamp: null, map: null, matrix: new THREE.Matrix4(), target: new THREE.Vector3(), box: [1, 1, 1, 1] }, fresh = s.stamp !== stamp; this.now = s; s.stamp = stamp; sh.map = s.map; sh.mapSize.setScalar(size); sh.bias = bias; sh.normalBias = normal;
    if (fresh) { s.target.set(0, 0, 0); const P = points(); for (const p of P) s.target.addScaledVector(p, 1 / P.length); M.lookAt(v.copy(dir), new THREE.Vector3(), UPV); const e = M.elements, b = [1e9, -1e9, 1e9, -1e9]; for (const p of P) { v.copy(p).sub(s.target); const x = e[0] * v.x + e[1] * v.y + e[2] * v.z, y = e[4] * v.x + e[5] * v.y + e[6] * v.z; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); } s.box = b; }
    sun.target.position.copy(s.target); sun.position.copy(dir).multiplyScalar(300).add(s.target); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); const c = sh.camera; Object.assign(c, { left: s.box[0], right: s.box[1], bottom: s.box[2], top: s.box[3], near: 1, far: 600 }); c.updateProjectionMatrix();
    if (fresh) { this.renderer.shadowMap.needsUpdate = true; this.drawn++; } else sh.matrix.copy(s.matrix); return fresh; }
  drop(name) { const s = this.slots[name]; if (!s || s === this.now) return; s.map?.dispose(); delete this.slots[name]; }
  // A picture made ahead of time, in a drawing pass of its own that shows nothing.
  ahead(scene, only) { const { renderer } = this, xr = renderer.xr, on = xr.enabled, rt = renderer.getRenderTarget(), hidden = scene.children.filter(o => o.visible && !o.isLight && o !== this.sun.target); this.rt ||= new THREE.WebGLRenderTarget(1, 1); this.eye ||= new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); for (const o of hidden) o.visible = false; xr.enabled = false; renderer.setRenderTarget(this.rt); this.show = () => { only.visible = true; }; this.hide = () => { only.visible = false; }; renderer.render(scene, this.eye); this.show = this.hide = null; renderer.setRenderTarget(rt); xr.enabled = on; for (const o of hidden) o.visible = true; }
  stale() { for (const k in this.slots) this.slots[k].stamp = null; }
}
export const corners = (x0, x1, y0, y1, z0, z1) => [x0, x1].flatMap(x => [y0, y1].flatMap(y => [z0, z1].map(z => new THREE.Vector3(x, y, z))));
