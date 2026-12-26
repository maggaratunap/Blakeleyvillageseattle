// Point cloud and splat drawing. Points are 12 bytes each, see cloud.py. The splat view draws every point as an
// oriented soft disc: one pass for depth, one that adds up weighted colour, and a last one that divides by the weight.
import * as THREE from 'three';
import { EXT, BASE } from './kit.js';
const FILES = ['scan1', 'scan2', 'walls'], SIZE = { scan1: 9.4e6, scan2: 9.4e6, walls: 2e7 }, POINT = `
  attribute vec3 p; attribute float c; attribute vec2 n; attribute vec2 e; uniform float H, near_, mode, pass; uniform vec3 lo; varying vec3 vC, vN; varying float vR;
  vec3 oct(vec2 f){ vec3 m=vec3(f.x,1.-abs(f.x)-abs(f.y),f.y); if(m.y<0.) m.xz=(1.-abs(m.zx))*vec2(m.x>=0.?1.:-1.,m.z>=0.?1.:-1.); return normalize(m); }
  vec3 ramp(float t){ return clamp(vec3(1.6*t-.25,1.15-abs(t-.55)*1.9,1.15-2.1*t)+vec3(max(0.,t-.8)*2.),0.,1.); }
  void main(){ vec3 w=p*vec3(430.,80.,380.)+lo; vec3 N=oct(n); float r=e.y*.6375; vec3 col=vec3(floor(c/2048.)/31.,floor(mod(c,2048.)/32.)/63.,mod(c,32.)/31.);
    if(mode>.5) col=mode<1.5?mix(vec3(.10,.05,.16),vec3(1.,.93,.70),pow(e.x,1.1))*vec3(1.,mix(.55,1.,e.x),mix(.7,1.,e.x)):ramp(clamp((w.y+4.)/30.,0.,1.));
    if(pass>.5){ if(dot(N,cameraPosition-w)<0.) N=-N; col*=.74+.36*max(0.,dot(N,normalize(vec3(-.45,.8,.4)))); }
    vC=col; vec4 v=modelViewMatrix*vec4(w,1.); float zc=-v.z; vN=normalMatrix*N; vR=r; gl_Position=projectionMatrix*v;
    if(pass>.5&&pass<1.5){ v.xyz+=normalize(v.xyz)*(r*.9+.05-v.z*.002); gl_Position.z=(projectionMatrix*v).z/(projectionMatrix*v).w*gl_Position.w; }
    float s=H*projectionMatrix[1][1]/max(.05,-v.z); gl_PointSize=pass<.5?clamp(s*.065,near_,16.):clamp(s*r*2.,near_*1.5,220.); if(zc<(pass<.5?.25:1.1)) gl_Position=vec4(2.,2.,2.,1.); }`, FRAG = `
  uniform float pass; varying vec3 vC, vN; varying float vR;
  void main(){ vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; if(pass<.5){ if(dot(q,q)>1.) discard; gl_FragColor=vec4(vC,1.); return; }
    float z=max(.3,abs(vN.z)); float d=-(vN.x*q.x+vN.y*q.y)/z; float k=dot(q,q)+d*d; if(k>(pass<1.5?.6:1.)) discard; if(pass<1.5){ gl_FragColor=vec4(0.); return; } float w=exp(-k*3.2)*.5; gl_FragColor=vec4(vC*w,w); }`;
export class Cloud {
  constructor(renderer) {
    this.r = renderer; this.parts = []; this.mode = 0; this.scene = new THREE.Scene(); const lo = { value: new THREE.Vector3(EXT[0], -BASE, -EXT[3]) }; this.u = { H: { value: 1 }, near_: { value: 1.5 }, mode: { value: 0 }, lo };
    const mat = (pass, o) => new THREE.ShaderMaterial({ vertexShader: POINT, fragmentShader: FRAG, uniforms: { ...this.u, pass: { value: pass } }, ...o });
    this.dots = mat(0); this.depth = mat(1, { colorWrite: false }); this.soft = mat(2, { depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    // Last pass: divide by weight, shade edges by depth so shapes read, and paint the background.
    this.out = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: this.rt.texture }, z: { value: this.rt.depthTexture }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() }, splat: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D a,z; uniform vec2 px,nf; uniform float splat; float L(vec2 q){ float d=texture2D(z,q).r; return d>=1.?1e4:nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }
      void main(){ vec4 c=texture2D(a,u); float d=L(u); vec3 bg=mix(vec3(.80,.83,.83),vec3(.45,.60,.72),smoothstep(.35,1.,u.y)); if(splat<.5) bg=mix(vec3(.10,.055,.04),vec3(.19,.10,.07),u.y); float s=0.; for(int i=0;i<8;i++){ float t=float(i)*.785; vec2 o=vec2(cos(t),sin(t))*px*(i%2==0?1.3:2.6); s+=clamp(log2(d)-log2(L(u+o)),0.,splat>.5?.035:.5); }
      vec3 k=c.a>.004?c.rgb/c.a:bg; if(splat>.5&&d>9e3) k=mix(bg,k,smoothstep(.01,.2,c.a)); float e=exp(-s*(splat>.5?.45:1.15)); k*=c.a>.004?e:1.; if(splat>.5&&c.a>.004) k=mix(k,vec3(.80,.83,.83),d>9e3?0.:1.-exp(-d*.0009)); gl_FragColor=vec4(k,1.); }` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.out); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
  }
  resize() { const s = this.r.getDrawingBufferSize(new THREE.Vector2()); this.rt.setSize(s.x, s.y); this.u.H.value = s.y; this.u.near_.value = 1.2 * this.r.getPixelRatio(); this.out.uniforms.px.value.set(1 / s.x, 1 / s.y); }
  paint(m) { this.u.mode.value = m; }
  // The scan is enough for the point view; the wall fill is only fetched for the splat view.
  load(all, cb) { this.got ||= {}; const want = all ? FILES : FILES.slice(0, 2), tell = () => cb(Math.min(.99, want.reduce((a, f) => a + (this.got[f] || 0), 0) / want.reduce((a, f) => a + SIZE[f], 0)));
    this.jobs ||= {}; return Promise.all(want.map(f => this.jobs[f] ||= (async () => { const r = await fetch(`data/${f}.bin`); if (!r.ok) { delete this.jobs[f]; throw Error(f + ' ' + r.status); } const rd = r.body.getReader(), bits = []; this.got[f] = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); this.got[f] += value.length; this.tell?.(); }
      const buf = new Uint8Array(this.got[f]); let o = 0; for (const b of bits) { buf.set(b, o); o += b.length; } this.add(buf, f === 'walls'); })()).concat((this.tell = tell, tell()))).then(() => cb(1)); }
  add(buf, wall) { const n = buf.length / 12 | 0, g = new THREE.BufferGeometry(), a16 = new THREE.InterleavedBuffer(new Uint16Array(buf.buffer, 0, n * 6), 6), i8 = new THREE.InterleavedBuffer(new Int8Array(buf.buffer, 0, n * 12), 12), u8 = new THREE.InterleavedBuffer(new Uint8Array(buf.buffer, 0, n * 12), 12);
    g.setAttribute('p', new THREE.InterleavedBufferAttribute(a16, 3, 0, true)); g.setAttribute('c', new THREE.InterleavedBufferAttribute(a16, 1, 3, false)); g.setAttribute('n', new THREE.InterleavedBufferAttribute(i8, 2, 8, true)); g.setAttribute('e', new THREE.InterleavedBufferAttribute(u8, 2, 10, true)); g.setDrawRange(0, n);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); const m = new THREE.Points(g, this.dots); m.frustumCulled = false; m.userData.wall = wall; this.scene.add(m); this.parts.push(m); }
  render(cam, view, fill) {
    const r = this.r, tm = r.toneMapping, splat = view === 'splat', all = m => this.parts.forEach(p => { p.material = m; p.visible = !p.userData.wall || (splat && fill); }); r.toneMapping = THREE.NoToneMapping; const auto = r.autoClear; r.autoClear = false; const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
    r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); if (splat) { all(this.depth); r.render(this.scene, cam); all(this.soft); r.render(this.scene, cam); } else { all(this.dots); r.render(this.scene, cam); }
    const u = this.out.uniforms; u.nf.value.set(cam.near, cam.far); u.splat.value = splat ? 1 : 0; r.setRenderTarget(null); r.setClearColor(cc, ca); r.render(this.qs, this.qc); r.autoClear = auto; r.toneMapping = tm;
  }
}
