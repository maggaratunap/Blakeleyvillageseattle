// Rain, snow and falling leaves. A picture of the village from straight above, holding only heights, tells which spots are under a roof.
import * as THREE from 'three';
import { pixel, wind } from './kit.js';
import { LITE } from './lite.js';
const SMALL = LITE || matchMedia('(pointer:coarse)').matches;
const X0 = -90, Z0 = -100, SX = 230, SZ = 220;
export const WX = { wet: { value: 0 }, snow: { value: 0 }, topT: { value: null }, topO: { value: new THREE.Vector4(X0, Z0, 1 / SX, 1 / SZ) }, wxT: wind };
export const WXHEAD = 'uniform float wet, snow, wxT; uniform sampler2D topT; uniform vec4 topO; float wh(vec2 p){ return fract(sin(dot(p,vec2(41.7,289.3)))*45758.5); } float wn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+1.),f.x),f.y); }\n';
// Wet surfaces turn darker and shinier, paving gets puddles, snow lies on whatever faces up in the open.
export const WXBODY = `
#define SNOWY
float pudM=0., filmM=0., snowM=0.; if(wet+snow>0.){ vec3 pX=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz, gX=normalize((vec4(nonPerturbedNormal,0.)*viewMatrix).xyz), nX=normalize((vec4(normal,0.)*viewMatrix).xyz); vec2 tq=(pX.xz-topO.xy)*topO.zw; float inside=step(0.,min(min(tq.x,tq.y),1.-max(tq.x,tq.y)));
  float off=(wn(pX.xz*7.)-.5)*.3, open=mix(1.,smoothstep(.5,.2,texture2D(topT,tq+off*topO.zw).r-pX.y),inside);
  #ifdef CAR
  open*=1.-vSurf.w;
  #endif
  #ifdef BARE
  open=0.;
  #endif
  if(wet>0.){ float w=wet*open, up=smoothstep(.15,.85,gX.y), soak=mix(.24,.50,up), rough=mix(roughnessFactor,min(roughnessFactor,.42),up), soft_=0., far=length(vViewPosition);
    #ifdef PLANT
    soak=.50; rough=min(roughnessFactor,.32); soft_=1.;
    #endif
    #ifdef BARK
    soak=.46; rough=min(roughnessFactor,.44);
    #endif
    #ifdef PAVE
    soft_=clamp(1.-W.r-W.g,0.,1.); soak=mix(.62,.56,soft_); rough=mix(.40,.50,soft_);
    #endif
    // Water fills the pores: darker, and the colour deeper.
    { vec3 c=diffuseColor.rgb; diffuseColor.rgb=max(mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.+.22*w),0.)*(1.-soak*w); roughnessFactor=mix(roughnessFactor,rough,w); }
    // Drops hang in the leaves and the grass and catch the light of the sky.
    #if defined(PLANT) || defined(PAVE)
    if(soft_>.5&&far<9.){ vec3 dq=pX*62., di=floor(dq); float dh=fract(sin(dot(di,vec3(41.7,289.3,113.1)))*45758.5); if(dh>.962) totalEmissiveRadiance+=giS*w*smoothstep(9.,3.,far)*smoothstep(.42,.12,length(dq-di-.5+(fract(dh*vec3(913.,1717.,2531.))-.5)*.3))*(.25+.9*fract(dh*377.)); }
    #endif
    #ifdef PAVE
    { float pn=wn(pX.xz*.37+7.)*.52+wn(pX.xz*1.1)*.33+wn(pX.xz*3.7)*.15, flat_=smoothstep(.985,.997,gX.y), k=PAVE*w*flat_, pd=smoothstep(.612,.632,pn)*smoothstep(.45,.6,k), rim=smoothstep(.50,.62,pn)*k; pudM=pd; filmM=PAVE*w*smoothstep(.93,.99,gX.y)*(.40+.55*rim)*(.75+.5*wn(pX.xz*2.3+9.)); diffuseColor.rgb*=1.-.25*rim-.30*pd; roughnessFactor=mix(mix(roughnessFactor,.17,clamp(filmM,0.,1.)),.03,pd); normal=normalize(mix(normal,nonPerturbedNormal,.55*filmM));
      vec2 c=floor(pX.xz*3.2), f=fract(pX.xz*3.2)-.5; float ph=fract(wxT*1.4+wh(c)), rr=length(f), ring=sin((rr-ph*.45)*70.)*smoothstep(.06,.0,abs(rr-ph*.45))*(1.-ph)*.2, near=smoothstep(22.,7.,far); vec2 sway=vec2(wn(pX.xz*9.+wxT*1.3),wn(pX.xz*9.+40.-wxT*1.1))-.5; vec3 fl=(viewMatrix*vec4(normalize(vec3(f.x/max(rr,.01)*ring*near+sway.x*.018,1.,f.y/max(rr,.01)*ring*near+sway.y*.018)),0.)).xyz; normal=normalize(mix(normal,fl,pd)); }
    #endif
  }
  if(snow>0.){ float keep=1.; 
    #ifdef PAVE
    keep=mix(1.,smoothstep(.30,.62,wn(pX.xz*.55)*.6+wn(pX.xz*2.6)*.4+.12),TRAFFIC);
    #endif
    float s=snow*open*keep*smoothstep(.34,.62,mix(gX.y,nX.y,.35)+(wn(pX.xz*5.+pX.y*3.)-.5)*.22); snowM=s; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.78,.84)*(.93+.1*wn(pX.xz*1.7)),s); roughnessFactor=mix(roughnessFactor,.85,s); metalnessFactor*=1.-s;
    #ifdef CAR
    bare=1.-s;
    #endif
    normal=normalize(mix(normal,nonPerturbedNormal,s*.7));
    // Snow is never quite smooth: low sun shows its ripples, and single crystals flash close by.
    { float d=length(vViewPosition), k=s*smoothstep(26.,8.,d)*smoothstep(.5,.9,gX.y); if(k>.01){ vec2 q=pX.xz; float a=wn(q*4.3)*.6+wn(q*13.)*.25, e=.05; vec2 g=vec2(wn((q+vec2(e,0.))*4.3)*.6+wn((q+vec2(e,0.))*13.)*.25-a,wn((q+vec2(0.,e))*4.3)*.6+wn((q+vec2(0.,e))*13.)*.25-a); normal=normalize(normal-(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*k*1.1);
      vec2 c=floor(q*120.); float h=wh(c); if(d<7.&&h>.988) totalEmissiveRadiance+=giS*k*smoothstep(7.,2.,d)*smoothstep(.45,.1,length(fract(q*120.)-.5))*pow(abs(sin(h*4000.+dot(cameraPosition.xz,vec2(9.,7.)))),6.)*2.; } } }
}
#include <lights_physical_fragment>`;
// Puddles mirror the sky, and the buildings: the mirrored ray is followed over the picture of heights until it runs into something. The trees are not in that picture; an uneven dark line above the horizon stands for them.
export const PUDDLE = `
#ifdef PAVE
${LITE ? 'filmM=0.;' : 'filmM=min(filmM,1.);'} if(max(pudM,filmM)>.01){ vec3 pW=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz, rW=normalize((vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz); rW.y=max(rW.y,.02); float s=.5, was=0., hit=0.; for(int i=0;i<${SMALL ? 8 : 13};i++){ vec3 a=pW+rW*s; if(texture2D(topT,(a.xz-topO.xy)*topO.zw).r>a.y+.15){ hit=1.; break; } was=s; s*=${SMALL ? 1.75 : 1.4}; }
  float wall=hit*smoothstep(60.,30.,s); radiance=mix(radiance,mix(giS*mix(vec3(.30,.315,.28),vec3(1.1),smoothstep(-.03,.07,rW.y-.16-.26*wn(vec2(atan(rW.x,rW.z)*7.+pW.x*.05,3.))-.08*wn(vec2(atan(rW.x,rW.z)*38.,9.)))),giS*vec3(.20,.195,.19),wall)*1.15,max(pudM,filmM)); }${SMALL ? '' : ' if(rtOn>.5) radiance*=1.-pudM;'}
#endif
`;
const HGT = `uniform sampler2D topT; uniform vec4 topO; float roof(vec2 p){ vec2 q=(p-topO.xy)*topO.zw; return min(min(q.x,q.y),1.-max(q.x,q.y))<0.?-50.:textureLod(topT,q,0.).r; }\n`, OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const seeds = n => { const a = new Float32Array(n * 4); let s = 12345; for (let i = 0; i < a.length; i++) a[i] = (s = s * 16807 % 2147483647) / 2147483647; return new THREE.InstancedBufferAttribute(a, 4); };
function flock(n, more, mat) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('r', seeds(n)); for (const k in more) g.setAttribute(k, more[k]); g.instanceCount = n; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; return m; }

export class Weather {
  constructor(scene, light) { this.scene = scene; this.k = light ? .4 : 1; const n = light ? 2600 : 8000, eye = this.eye = { value: new THREE.Vector3() }, col = this.col = { value: new THREE.Vector3(1, 1, 1) }, sunC = this.sunC = { value: new THREE.Vector3() }, u = { t: wind, eye, col, sunC, pixel, topT: WX.topT, topO: WX.topO }, M = o => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, ...o });
    this.rain = flock(n, {}, M({ uniforms: u, vertexShader: HGT + `attribute vec4 r; uniform float t, pixel; uniform vec3 eye; varying float a; varying vec2 q; void main(){ vec3 B=vec3(24.,13.,24.), vel=vec3(.9,-8.6-2.*r.w,.35), p=eye+mod(r.xyz*B+vel*t-eye,B)-B*.5; float d=length(p-cameraPosition); vec3 ax=normalize(vel), s=normalize(cross(ax,p-cameraPosition)); float w=.0016+.0012*r.w, need=pixel*d*.55; a=clamp(w/need,.12,1.)*smoothstep(12.,8.,length(p.xz-eye.xz))*smoothstep(.25,.7,d); q=position.xy; if(p.y<roof(p.xz)) a=0.; p+=s*position.x*max(w,need)*(a>0.?1.:0.)-ax*position.y*(.30+.25*r.w); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying float a; varying vec2 q; uniform vec3 col; void main(){ float f=a*(1.-q.x*q.x)*sin(q.y*3.14); if(f<.01) discard; gl_FragColor=vec4(col*1.15,f*.32);${OUT}}` }));
    this.drops = flock(light ? 300 : 900, {}, M({ uniforms: u, vertexShader: HGT + `attribute vec4 r; uniform float t; uniform vec3 eye; varying float a; varying vec2 q; void main(){ float ph=t*(1.6+r.w)+r.z*7., k=fract(ph), c=floor(ph); vec2 B=vec2(15.), p=eye.xz+mod(fract(r.xy+vec2(c*.618,c*.367))*B-eye.xz,B)-B*.5; float y=roof(p); q=vec2(position.x,position.y*2.-1.); a=y<-40.||y>eye.y-.4?0.:(1.-k)*smoothstep(7.5,5.,length(p-eye.xz)); float R=(.012+.055*k)*(a>0.?1.:0.); gl_Position=projectionMatrix*viewMatrix*vec4(p.x+q.x*R,y+.012,p.y+q.y*R,1.); }`,
      fragmentShader: `varying float a; varying vec2 q; uniform vec3 col; void main(){ float d=length(q), f=a*smoothstep(.55,.8,d)*smoothstep(1.,.85,d); if(f<.01) discard; gl_FragColor=vec4(col*1.2,f*.4);${OUT}}` , side: THREE.DoubleSide }));
    this.flakes = flock(light ? 3000 : 9000, {}, M({ uniforms: u, vertexShader: HGT + `attribute vec4 r; uniform float t, pixel; uniform vec3 eye; varying float a; varying vec2 q; void main(){ vec3 B=vec3(22.,12.,22.), vel=vec3(.45,-.75-.6*r.w,.2), p=r.xyz*B+vel*t; p.x+=sin(t*(.8+r.y)+r.z*40.)*.22; p.z+=cos(t*(.7+r.x)+r.y*40.)*.22; p=eye+mod(p-eye,B)-B*.5; float d=length(p-cameraPosition), s=.0045+.0055*r.w*r.w, need=pixel*d*.9; a=clamp(s/need,.2,1.)*smoothstep(11.,7.,length(p.xz-eye.xz))*smoothstep(.2,.6,d); if(p.y<roof(p.xz)) a=0.; q=vec2(position.x,position.y*2.-1.); vec4 v=viewMatrix*vec4(p,1.); v.xy+=q*max(s,need)*(a>0.?1.:0.); gl_Position=projectionMatrix*v; }`,
      fragmentShader: `varying float a; varying vec2 q; uniform vec3 col; uniform vec3 sunC; void main(){ float f=a*smoothstep(1.,.35,length(q)); if(f<.02) discard; gl_FragColor=vec4(col*2.1+sunC*.28,f*.92);${OUT}}` }));
    this.flakes.userData.n = this.flakes.geometry.instanceCount; scene.add(this.rain, this.drops, this.flakes); this.u = u; this.light = light; }
  // Leaves come loose in the crowns of the deciduous trees and sail down, onto a roof if one is in the way.
  leaves(SEASON) { const C = [], P = [], K = [], m4 = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion(), each = this.light ? 9 : 26; for (const [m, , autumn] of SEASON) { m.geometry.boundingBox || m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; autumn.forEach((c, i) => { m.getMatrixAt(i, m4); m4.premultiply(m.matrixWorld).decompose(v, q, s); if (v.x < -85 || v.x > 120 || v.z < -90 || v.z > 95) return; for (let k = 0; k < each; k++) { P.push(v.x, v.y, v.z); K.push(b.max.y * s.y, (b.max.x - b.min.x) * .5 * s.x); const g = .75 + .5 * ((k * .618 + i * .37) % 1); C.push(c.r * g, c.g * g, c.b * g); } }); } const A = (a, n) => new THREE.InstancedBufferAttribute(new Float32Array(a), n);
    this.fall = flock(P.length / 3, { at: A(P, 3), crown: A(K, 2), tint: A(C, 3) }, new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: false, uniforms: this.u, vertexShader: HGT + `attribute vec4 r; attribute vec3 at, tint; attribute vec2 crown; uniform float t, pixel; uniform vec3 eye, col, sunC; varying vec3 c; varying vec2 q;
      mat3 turn(vec3 a,float g){ float s=sin(g),k=cos(g),o=1.-k; return mat3(o*a.x*a.x+k,o*a.x*a.y-a.z*s,o*a.z*a.x+a.y*s,o*a.x*a.y+a.z*s,o*a.y*a.y+k,o*a.y*a.z-a.x*s,o*a.z*a.x-a.y*s,o*a.y*a.z+a.x*s,o*a.z*a.z+k); }
      void main(){ float g=r.x*6.283, R=crown.y*sqrt(r.y)*.95, H=crown.x*(.35+.55*r.z), T=H/(.75+.5*r.w), ph=t/(T*1.35)+r.w*13., c0=floor(ph), k=fract(ph)*1.35; g+=c0*2.4; float f=min(k,1.); vec3 p=at+vec3(cos(g)*R,H*(1.-f),sin(g)*R); float w=f*T; p.x+=.55*w*.35+sin(w*2.1+r.z*30.)*.32; p.z+=.25*w*.35+cos(w*1.7+r.x*30.)*.32; float y0=max(roof(p.xz),at.y-.4)+.02; float lie=step(p.y,y0+.01); p.y=max(p.y,y0); float d=length(p-cameraPosition), s=(.030+.022*r.y)*step(d,60.)*smoothstep(1.35,1.25,k); s=max(s,min(s*4.,pixel*d*.8)*step(.001,s));
      vec3 ax=normalize(vec3(r.x-.5,.35,r.z-.5)); mat3 M=lie>.5?mat3(1.,0.,0.,0.,0.,1.,0.,1.,0.)*turn(vec3(0.,0.,1.),r.x*6.3):turn(ax,w*(2.5+3.*r.y)+r.w*6.); q=vec2(position.x,position.y*2.-1.); vec3 n=M*vec3(0.,0.,1.); c=tint*(col*2.3*(.65+.35*abs(n.y))+sunC*.30*(.35+.65*abs(dot(n,normalize(vec3(.4,.7,.5)))))); gl_Position=projectionMatrix*viewMatrix*vec4(p+M*vec3(q*s,abs(q.x)*s*.35),1.); }`,
      fragmentShader: `varying vec3 c; varying vec2 q; void main(){ float a=atan(q.x,-q.y), d=length(q); if(d>.62+.36*pow(abs(cos(a*2.5)),.7)*(q.y>.0?1.:.75)) discard; gl_FragColor=vec4(c*(.8+.25*smoothstep(.06,.0,abs(q.x))),1.);${OUT}}` })); this.fall.renderOrder = 0; this.scene.add(this.fall); }
  // Heights seen from above: buildings and ground, no plants.
  roofs(renderer, meshes) { const N = 1536, rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter }), s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-SX / 2, SX / 2, SZ / 2, -SZ / 2, 1, 200), mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float y; void main(){ vec4 w=modelMatrix*vec4(position,1.); y=w.y; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying float y; void main(){ gl_FragColor=vec4(y,0.,0.,1.); }' });
    cam.position.set(X0 + SX / 2, 100, Z0 + SZ / 2); cam.up.set(0, 0, 1); cam.lookAt(cam.position.x, 0, cam.position.z); cam.scale.x = 1; for (const m of meshes) { const k = new THREE.Mesh(m.geometry, mat); k.matrixAutoUpdate = false; m.updateWorldMatrix(true, false); k.matrix.copy(m.matrixWorld); s.add(k); } const old = renderer.getRenderTarget(), c = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(), tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0, 1); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, cam); renderer.setRenderTarget(old); renderer.setClearColor(c, a); renderer.toneMapping = tone; WX.topT.value = rt.texture; this.rt = rt;
    // which way the picture lies: x may run right to left when looking down
    const r = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); WX.topO.value.set(r.x > 0 ? X0 : X0 + SX, up.z > 0 ? Z0 : Z0 + SZ, r.x > 0 ? 1 / SX : -1 / SX, up.z > 0 ? 1 / SZ : -1 / SZ); }
  set(kind, season, s, white) { WX.wet.value = kind === 'rain' ? 1 : 0; WX.snow.value = white ? 1 : 0; this.rain.visible = this.drops.visible = kind === 'rain'; this.flakes.visible = white; this.flakes.geometry.instanceCount = this.flakes.userData.n * (kind === 'clear' ? .4 : 1); /* under a clear sky only a few come down */ if (this.fall) this.fall.visible = season === 'autumn'; this.col.value.set(...s.sky); this.sunC.value.set(...s.sun); }
  step(p) { this.eye.value.copy(p); }
}
