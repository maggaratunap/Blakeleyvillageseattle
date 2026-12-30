// Sun shadows are worked out once and kept: one picture of the whole village and one of the building you are in. They are drawn again only when the sun or the season changes.
import * as THREE from 'three';
import { LITE } from './lite.js';
const UPV = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), M = new THREE.Matrix4();
export class Shade {
  constructor(renderer, sun) { Object.assign(this, { renderer, sun, slots: {}, now: null, drawn: 0 }); }
  // points: corners of what has to be covered. stamp: anything that, when it changes, makes the picture out of date.
  use(name, stamp, dir, points, { size, bias, normal, ball }) { const { sun } = this, sh = sun.shadow, was = this.now; if (was?.name === name && was.stamp === stamp) return false; if (was) { was.map = sh.map; was.matrix.copy(sh.matrix); }
    const s = this.slots[name] ||= { name, stamp: null, map: null, matrix: new THREE.Matrix4(), target: new THREE.Vector3(), box: [1, 1, 1, 1] }, fresh = s.stamp !== stamp; this.now = s; s.stamp = stamp; sh.map = s.map; sh.mapSize.setScalar(size); sh.bias = bias; sh.normalBias = normal;
    if (fresh) { s.target.set(0, 0, 0); if (ball) { s.target.copy(ball.at); s.box = [-ball.r, ball.r, -ball.r, ball.r]; } else { const P = points(); for (const p of P) s.target.addScaledVector(p, 1 / P.length); M.lookAt(v.copy(dir), new THREE.Vector3(), UPV); const e = M.elements, b = [1e9, -1e9, 1e9, -1e9]; for (const p of P) { v.copy(p).sub(s.target); const x = e[0] * v.x + e[1] * v.y + e[2] * v.z, y = e[4] * v.x + e[5] * v.y + e[6] * v.z; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); } s.box = b; } }
    sun.target.position.copy(s.target); sun.position.copy(dir).multiplyScalar(300).add(s.target); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); const c = sh.camera; Object.assign(c, { left: s.box[0], right: s.box[1], bottom: s.box[2], top: s.box[3], near: 1, far: 600 }); c.updateProjectionMatrix();
    if (fresh) { this.renderer.shadowMap.needsUpdate = true; this.drawn++; } else sh.matrix.copy(s.matrix); return fresh; }
  // A second, much finer picture of the sunlight round the walker. It moves along with you in steps; what lies outside it reads the picture of the whole village.
  near(p, stamp, dir, soft, { r, step, size }, make) { const s = this.slots.near; this.at ||= new THREE.Vector3(1e9, 0, 0); if (s?.stamp !== stamp || this.at.distanceTo(p) > step) { this.at.copy(p); if (s) s.stamp = null; this.use('near', stamp, dir, null, { size, bias: 0, normal: 0, ball: { at: p, r } }); gapF.value = 1; make(); gapF.value = 0; NEAR.nrT.value = this.now.map?.texture || this.sun.shadow.map.texture; NEAR.nrM.value.copy(this.sun.shadow.matrix); }
    NEAR.nrK.value.set(1, 1 / size, 2 * r, soft); }
  drop(name) { const s = this.slots[name]; if (!s || s === this.now) return; s.map?.dispose(); delete this.slots[name]; }
  // A picture made ahead of time, in a drawing pass of its own that shows nothing.
  ahead(scene, only) { const { renderer } = this, xr = renderer.xr, on = xr.enabled, rt = renderer.getRenderTarget(), hidden = scene.children.filter(o => o.visible && !o.isLight && o !== this.sun.target); this.rt ||= new THREE.WebGLRenderTarget(1, 1); this.eye ||= new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); for (const o of hidden) o.visible = false; xr.enabled = false; renderer.setRenderTarget(this.rt); this.show = () => { only.visible = true; }; this.hide = () => { only.visible = false; }; renderer.render(scene, this.eye); this.show = this.hide = null; renderer.setRenderTarget(rt); xr.enabled = on; for (const o of hidden) o.visible = true; }
  stale() { for (const k in this.slots) this.slots[k].stamp = null; }
}
// Leaves let the sun through in places. The gaps are cut across the line of the sun, not leaf by leaf, so the whole crown shares them and the light gets down to the ground:
// round spots, as small gaps throw pictures of the sun, closer together where the crown is thinner. Only the shadow changes; the crown looks as full as before.
// The pattern is one repeating picture, SPAN metres wide, worked out while loading; above one half the sun comes through.
const SPAN = 14; let gaps = null; function pattern() { const N = 512, d = new Float32Array(N * N), at = (i, j, p, k) => { const v = Math.sin(((i % p + p) % p) * 127.1 + ((j % p + p) % p) * 311.7 + k * 74.7) * 43758.5; return v - Math.floor(v); }, S = f => f * f * (3 - 2 * f), sm = (a, b, x) => S(Math.max(0, Math.min(1, (x - a) / (b - a))));
  const noise = (u, v, p, k) => { const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y), f = S(x - i), g = S(y - j); return (at(i, j, p, k) * (1 - f) + at(i + 1, j, p, k) * f) * (1 - g) + (at(i, j + 1, p, k) * (1 - f) + at(i + 1, j + 1, p, k) * f) * g; }, thin = (u, v) => sm(.30, .74, noise(u, v, 6, 1) * .6 + noise(u, v, 17, 2) * .4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N; d[j * N + i] = .5 + 6 * (noise(u, v, 27, 3) * .62 + noise(u, v, 75, 4) * .38 - .79 + .13 * thin(u, v)); }
  // cells across, smallest and largest spot as a share of a cell, how many cells have one. A headset has no way to calm spots smaller than a pixel, so it gets larger ones only.
  for (const [n, r0, r1, few, more] of LITE ? [[17, .12, .30, .14, .66], [26, .14, .32, .10, .60]] : [[23, .10, .30, .10, .62], [39, .14, .32, .10, .60], [58, .18, .32, .04, .36]]) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (at(x, y, n, n + 5) > few + more * thin(x / n, y / n)) continue; const c = N / n, r = (r0 + (r1 - r0) * at(x, y, n, n + 7)) * c, cx = x * c + r + (c - 2 * r) * at(x, y, n, n + 1), cy = y * c + r + (c - 2 * r) * at(x, y, n, n + 3);
    for (let b = Math.floor(cy - r - 1); b <= cy + r + 1; b++) for (let a = Math.floor(cx - r - 1); a <= cx + r + 1; a++) { const q = (b % N + N) % N * N + (a % N + N) % N, e = Math.hypot(a - cx, b - cy) * (1 + .22 * Math.sin(Math.atan2(b - cy, a - cx) * 2 + x * 5 + y * 3)); d[q] = Math.max(d[q], .5 + (r - e) * .5); } }
  const t = new THREE.DataTexture(Uint8Array.from(d, v => Math.max(0, Math.min(1, v)) * 255), N, N, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
// The finer picture near the walker can hold spots as small as real ones, about a hand wide.
const gapF = { value: 0 };
export function dapple({ map, alphaTest }) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest }), gapT = { value: gaps ||= pattern() };
  m.onBeforeCompile = s => { s.uniforms.gapT = gapT; s.uniforms.gapF = gapF; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSun;').replace('#include <project_vertex>', `#include <project_vertex>\nvSun=(mvPosition.xy-viewMatrix[3].xy)/${SPAN}.;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSun; uniform sampler2D gapT; uniform float gapF;').replace('void main() {', `void main() { vec2 gs=vSun; if(gapF>.5){ gs=texture2D(gapT,vSun*.31+.17).r>.5?vSun*3.1:mat2(.8,.6,-.6,.8)*vSun*2.3; } if(texture2D(gapT,gs).r>.5) discard;`); };
  m.customProgramCacheKey = () => 'dapple'; return m; }
export const corners = (x0, x1, y0, y1, z0, z1) => [x0, x1].flatMap(x => [y0, y1].flatMap(y => [z0, z1].map(z => new THREE.Vector3(x, y, z))));

// How the finer picture is read. The edge of a shadow is as sharp as the sun allows: crisp where a thing touches the ground, softer the further away the thing is that casts it.
export const NEAR = { nrT: { value: null }, nrM: { value: new THREE.Matrix4() }, nrK: { value: new THREE.Vector4(0, 1, 1, 1) } };
const FEW = !LITE && matchMedia('(pointer:coarse)').matches, SEEK = FEW ? 6 : 12, TAPS = FEW ? 14 : 24;
const READ = `#include <shadowmap_pars_fragment>
uniform sampler2D nrT; uniform mat4 nrM; uniform vec4 nrK; // on, one pixel, width in metres, softness of the light
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
vec2 spread(int k,float n,float turn){ float r=sqrt((float(k)+.5)/n), a=float(k)*2.39996+turn; return r*vec2(cos(a),sin(a)); }
float sunlit(sampler2D far,vec2 size,float inten,float bias,float rad,vec4 co,vec3 L){
  if(nrK.x<.5) return getShadow(far,size,inten,bias,rad,co);
  vec3 F=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))); if(dot(F,vViewPosition)<0.) F=-F; if(dot(F,L)<0.) return getShadow(far,size,inten,bias,rad,co);
  vec3 pW=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz, nW=(vec4(F,0.)*viewMatrix).xyz; vec3 c=(nrM*vec4(pW+nW*(.012+nrK.y*nrK.z),1.)).xyz; vec2 e=abs(c.xy-.5)*2.; float edge=smoothstep(.84,.97,max(e.x,e.y)); if(edge>=1.) return getShadow(far,size,inten,bias,rad,co);
  float turn=0.; // the same spots for every pixel: smooth edges without grain
  float ndl=max(dot(F,L),.05), lean=min(3.,sqrt(1.-ndl*ndl)/ndl), sum=0., n=0., R=.075*nrK.w; 
  for(int k=0;k<${SEEK};k++){ float z=unpackRGBAToDepth(texture2D(nrT,c.xy+spread(k,${SEEK}.,turn)*R/nrK.z)); if(z<c.z-R*lean/599.){ sum+=z; n+=1.; } }
  float s=1.; { float d=n>0.?(c.z-sum/n)*599.:0., q=clamp(d*.0056*nrK.w,nrK.y*nrK.z*1.5,R*1.6), b=q*lean/599.+.000008; s=0.; for(int k=0;k<${TAPS};k++) s+=step(c.z-b,unpackRGBAToDepth(texture2D(nrT,c.xy+spread(k,${TAPS}.,turn)*q/nrK.z))); s/=${TAPS}.; }
  return edge>0.?mix(s,getShadow(far,size,inten,bias,rad,co),edge):s; }
#endif`;
export function finer(s) { Object.assign(s.uniforms, NEAR); s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', READ).replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap', 'sunlit( directionalShadowMap').replace('vDirectionalShadowCoord[ i ] )', 'vDirectionalShadowCoord[ i ], directLight.direction )')); }
