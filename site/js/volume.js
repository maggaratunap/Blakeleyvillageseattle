// Clouds as real volumes, for the highest graphics level: the same noise and light as tools/cloud.c, marched in the graphics chip while you walk, so that the clouds drift with the wind and change.
// A picture of the whole sky is drawn anew about once a second, a tile at a time. Two finished ones are shown over each other, both pushed along with the wind, so no step is seen.
import * as THREE from 'three';
import { skyMat, toward } from './air.js';
import { SKIES, DECKS } from './skies.js';
const N = 128, KINDS = [{ base: 1300, thick: 1700, sig: .045 }, { base: 1100, thick: 750, sig: .02 }, { base: 700, thick: 1300, sig: .018 }], RE = 6371000;
const FRAG = `precision highp sampler3D; uniform sampler3D V; uniform vec3 S, box, shift; uniform vec4 pat; uniform int kind; uniform float flat16[16], gain, turn; uniform vec2 size; varying vec2 at;
const float RE=6371000.; const float PI=3.14159265;
float r(vec3 p){ return textureLod(V,p,0.).r; } float g(vec3 p){ return textureLod(V,p,0.).g; }
float dens(vec3 p,bool fine){ float h=(p.y-box.x)/box.y; if(h<=0.||h>=1.) return 0.; float X=p.x+shift.x, Z=p.z+shift.y, C=pat.x, D=pat.y;
  float c=r(vec3(X/46000.+D,.31+D,Z/46000.))*.40+r(vec3(X/15000.,.77+D,Z/15000.+D))*.60;
  if(kind==0){ c=smoothstep(.62-C*.30,.86-C*.30,c); if(c<=0.) return 0.; float top=.16+.84*c, pr=smoothstep(0.,.05,h)*(1.-smoothstep(top*.35,top,h)); if(pr<=.02) return 0.;
    vec3 q=vec3(X,p.y+shift.z,Z); float n=r(q/4300.)*.68+r(q/1500.+vec3(.3,0.,0.))*.32, d=n*(.45+.55*pr)-(1.-.62*c*(.35+.65*pr))*.78+.02; if(d<=0.) return 0.;
    if(fine){ float e=g(q/820.)*.55+g(q/250.)*.45; e=mix(1.-e,e,clamp(h*5.,0.,1.)); d-=(1.-e)*.23*(1.-clamp(d*1.7,0.,1.)); if(d<=0.) return 0.; } return clamp(d*5.,0.,1.)*(.55+.75*h); }
  float under=kind==1?.34:.20, n=r(vec3(X/3400.,p.y/2400.,Z/3400.))*.6+r(vec3(X,p.y,Z)/1300.)*.4, b=under*(1.-c)*1.3+(1.-n)*under*1.1, pr=smoothstep(b,b+.16,h)*(1.-smoothstep(.8,1.,h)), d=pr*(.35+.65*n); if(fine) d-=(1.-g(vec3(X,p.y,Z)/620.))*.22*(1.-pr); return clamp(d,0.,1.); }
float hg(float c,float k){ return (1.-k*k)/(4.*PI*pow(1.+k*k-2.*k*c,1.5)); }
float hit(float y,float alt){ float b=RE*y, k=2.*RE*alt+alt*alt; return k/(sqrt(b*b+k)+b); }
vec3 up(vec3 d,float t){ return vec3(d.x*t,d.y*t+t*t*(1.-d.y*d.y)/(2.*RE),d.z*t); }
void main(){ float e=PI*.5*pow(at.y,1.5), u=(at.x-.5)*PI*2.; vec3 d=vec3(sin(u)*cos(e),sin(e),-cos(u)*cos(e)); float t0=hit(d.y,box.x), t1=min(hit(d.y,box.x+box.y),t0+26000.), mu=dot(d,S), T=1., L=0., A=0., D=0., WD=0., dt=(t1-t0)/float(STEPS);
  float t=t0+dt*fract(52.9829189*fract(dot(floor(at*size)+5.588238*turn,vec2(.06711056,.00583715)))); vec4 ph=vec4(0.); { float cc=1.; for(int k=0;k<4;k++){ ph[k]=.72*hg(mu,.78*cc)+.28*hg(mu,-.22*cc); cc*=.5; } }
  for(int i=0;i<STEPS;i++){ if(t>=t1||T<.005) break; vec3 p=up(d,t); float s=dens(p,true);
    if(s>0.){ float ex=s*box.z, h=(p.y-box.x)/box.y, tau=0., q=kind==0?45.:60., w=0.; for(int k=0;k<7;k++){ tau+=dens(p+S*(w+q*.5),k<4)*q*box.z; w+=q; q*=1.75; if(tau>30.) break; }
      float l=0., aa=1., bb=1.; for(int k=0;k<4;k++){ l+=bb*exp(-tau*aa)*ph[k]; aa*=.33; bb*=.62; }
      float amb=kind==0?mix(.30,1.,pow(clamp(h*1.5,0.,1.),.8))*(1.-.45*clamp(s*1.2,0.,1.)*(1.-h)):mix(.20,1.,h*h), tr=exp(-ex*dt), k=T*(1.-tr); L+=k*l*PI*1.9; A+=k*amb; D+=k*t; WD+=k; T*=tr; t+=dt; }
    else t+=dens(up(d,t+dt),false)>0.?dt:2.*dt; }
  if(kind==0){ float tc=hit(d.y,9000.), X=d.x*tc+shift.x*.6, Z=d.z*tc+shift.y*.6, x=X*.86+Z*.5, z=Z*.86-X*.5, E=pat.y; z+=r(vec3(x/60000.,.1+E,z/60000.))*2600.; float m=r(vec3(x/90000.,.52+E,z/52000.)), s=r(vec3(x/70000.,.22,z/11000.))*.42+r(vec3(x/26000.,.62,z/3600.))*.33+r(vec3(x/8000.,.82,z/1300.))*.25, k=smoothstep(.46,.86,m*.6+s*.4)*pat.z*.42; k*=min(1.,d.y/.04); float w=T*k; L+=w*(.16+.30*hg(mu,.7))*2.28; A+=w*.75; D+=w*min(tc,60000.); WD+=w; T*=1.-k; }
  float op=1.-T, air=WD>1e-4?exp(-D/WD/45000.):0.;
  if(kind==0) gl_FragColor=vec4(vec3(op,L,A)*air,1.); // light times cover, so that soft edges mix well
  else { float f=clamp(at.y*16.-.5,0.,14.999); int i=int(f); float m=mix(flat16[i],flat16[i+1],fract(f)); gl_FragColor=vec4(clamp(.5+gain*((A+.10*L)/max(op,1e-3)/m-1.)*2.,0.,1.),0.,0.,1.); } }`;
export class Volume {
  constructor(renderer, { W = 6144, H = 1536, steps = 104, cols = 8, rows = 8, wind = [9, 4] } = {}) { Object.assign(this, { renderer, W, H, cols, rows, wind }); this.on = false; this.age = 0; this.open = 1; this.quick = 0;
    this.u = { V: { value: null }, S: { value: new THREE.Vector3(0, 1, 0) }, box: { value: new THREE.Vector3() }, shift: { value: new THREE.Vector3() }, pat: { value: new THREE.Vector4() }, kind: { value: 0 }, flat16: { value: new Array(16).fill(1) }, gain: { value: .5 }, turn: { value: 0 }, size: { value: new THREE.Vector2(W, H) } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, defines: { STEPS: steps }, vertexShader: 'varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FRAG, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.scene = new THREE.Scene(); const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); quad.frustumCulled = false; this.scene.add(quad); this.cam = new THREE.Camera(); }
  // Fetched only when this level is chosen: 4 MB of noise.
  async start() { if (this.on) return; this.on = true; if (!this.noise) try { const r = await fetch('data/cloud_noise.bin'); if (!r.ok) throw new Error(r.status); this.noise = new Uint8Array(await r.arrayBuffer()); } catch (e) { this.on = false; throw e; } if (!this.on || this.t) return;
    const t = new THREE.Data3DTexture(this.noise, N, N, N); Object.assign(t, { format: THREE.RGFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true }); this.u.V.value = t;
    this.t = [0, 1, 2].map(() => { const o = new THREE.WebGLRenderTarget(this.W, this.H, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, depthBuffer: false }); o.scissorTest = true; return o; }); this.tile = 0; this.seen = 0; if (this.was) this.set(...this.was); }
  stop() { this.on = false; skyMat.uniforms.vol.value = 0; this.open = 1; if (this.t) { this.t.forEach(t => t.dispose()); this.u.V.value.dispose(); this.t = null; } }
  // The sky of an hour: the same clouds as the ready-made picture, which stays up until the first new one is done.
  set(s, season, hour, weather) { this.was = [s, season, hour, weather]; this.s = s; const over = weather !== 'clear', D = over && DECKS[['cloudy', 'rain', 'snow'].indexOf(weather)]; let k = 0, pat = [.42, .7, .6], at = [0, 0], dir = s.dir; if (over) { k = D[0]; pat = [.5, D[1], 0]; dir = [60, 200]; this.u.gain.value = D[2]; this.u.flat16.value = D[3]; } else if (!s.moon) { const H = SKIES[season], h = H[hour] ? hour : hour < 12 ? Math.min(...Object.keys(H)) : Math.max(...Object.keys(H)), q = H[h]; pat = [q[0], q[1], 1]; at = [q[2], q[3]]; dir = [Math.max(s.el, .05 * 57.3), s.az]; }
    this.k = k; const K = KINDS[k]; this.u.kind.value = k; this.u.box.value.set(K.base, K.thick, K.sig); this.u.pat.value.set(...pat, 0); toward(dir, this.u.S.value); this.dir = this.u.S.value.clone(); this.at = at; this.age = 0; this.tile = 0; this.seen = 0; this.quick = 1; this.open = 1; skyMat.uniforms.vol.value = 0; }
  // One picture's share of the work, before the village is drawn.
  step(dt) { if (!this.on || !this.t || !this.s) return; this.age += Math.min(dt, .1); const U = skyMat.uniforms, u = this.u, [a, b, c] = this.t, n = this.cols * this.rows, R = this.renderer;
    if (!this.tile) { c.time = this.age; u.shift.value.set(this.at[0] - this.wind[0] * this.age, this.at[1] - this.wind[1] * this.age, -this.age * 1.2); u.turn.value = (u.turn.value + 1) % 64; }
    const old = R.getRenderTarget(), auto = R.autoClear; R.autoClear = false; for (let k = this.quick ? 8 : 1; k-- && this.tile < n; this.tile++) { const i = this.tile % this.cols, j = this.tile / this.cols | 0, w = this.W / this.cols, h = this.H / this.rows; c.scissor.set(i * w, j * h, w, h); R.setRenderTarget(c); R.render(this.scene, this.cam); } R.setRenderTarget(old); R.autoClear = auto;
    if (this.tile >= n) { this.tile = 0; this.t = [b, c, a]; this.seen++; this.quick = 0; }
    // Show the last two, the newer one fading in, each moved on by the wind since it was drawn.
    if (this.seen) { const [p, q] = this.t; U.vol.value = 1; U.volA.value = p.texture; U.volB.value = q.texture; U.volMix.value = this.seen < 2 ? 1 : this.tile / n; for (const [d, t] of [[U.volDa, p], [U.volDb, q]]) d.value.set(-this.wind[0], 0, -this.wind[1]).multiplyScalar(this.age - (t.time || 0)); }
    this.look(dt); }
  // How much sunlight gets through right now, worked out here with the same noise.
  r(x, y, z, c) { const V = this.noise, f = v => { v = v * N - .5; const i = Math.floor(v); return [i & 127, i + 1 & 127, v - i]; }, [a, A, u] = f(x), [b, B, v] = f(y), [k, K, w] = f(z), T = (i, j, l) => V[((l * N + j) * N + i) * 2 + c], m = l => (T(a, b, l) * (1 - u) + T(A, b, l) * u) * (1 - v) + (T(a, B, l) * (1 - u) + T(A, B, l) * u) * v; return (m(k) * (1 - w) + m(K) * w) / 255; }
  dens(x, y, z) { const { x: base, y: thick } = this.u.box.value, h = (y - base) / thick; if (h <= 0 || h >= 1) return 0; const s = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, X = x + this.now[0], Z = z + this.now[1], Y = y + this.now[2], C = this.u.pat.value.x, D = this.u.pat.value.y, cl = v => Math.max(0, Math.min(1, v));
    const c = s(.62 - C * .3, .86 - C * .3, this.r(X / 46000 + D, .31 + D, Z / 46000, 0) * .4 + this.r(X / 15000, .77 + D, Z / 15000 + D, 0) * .6); if (c <= 0) return 0; const top = .16 + .84 * c, pr = s(0, .05, h) * (1 - s(top * .35, top, h)); if (pr <= .02) return 0; const n = this.r(X / 4300, Y / 4300, Z / 4300, 0) * .68 + this.r(X / 1500 + .3, Y / 1500, Z / 1500, 0) * .32; let d = n * (.45 + .55 * pr) - (1 - .62 * c * (.35 + .65 * pr)) * .78 + .02; if (d <= 0) return 0;
    let e = this.r(X / 820, Y / 820, Z / 820, 1) * .55 + this.r(X / 250, Y / 250, Z / 250, 1) * .45; e = (1 - e) * (1 - cl(h * 5)) + e * cl(h * 5); d -= (1 - e) * .23 * (1 - cl(d * 1.7)); return d <= 0 ? 0 : cl(d * 5) * (.55 + .75 * h); }
  through() { if (this.k || !this.noise) return 1; const S = this.dir, y = Math.max(S.y, .03), hit = a => { const b = RE * y, k = 2 * RE * a + a * a; return k / (Math.sqrt(b * b + k) + b); }, t0 = hit(1300), t1 = Math.min(hit(3000), t0 + 26000), n = 48, dt = (t1 - t0) / n; this.now = [this.at[0] - this.wind[0] * this.age, this.at[1] - this.wind[1] * this.age, -this.age * 1.2]; let tau = 0; for (let i = 0; i < n && tau < 6; i++) { const t = t0 + dt * (i + .5); tau += this.dens(S.x * t, y * t + t * t * (1 - y * y) / (2 * RE), S.z * t) * .045 * dt; } return Math.exp(-tau); }
  look(dt) { this.wait = (this.wait || 0) - dt; if (this.wait <= 0) { this.wait = .25; this.goal = .16 + .84 * this.through(); } this.open += ((this.goal ?? 1) - this.open) * Math.min(1, dt * 1.6); }
}
