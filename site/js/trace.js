// Ray tracing for the highest graphics level. The village's solid parts are sorted into a tree of boxes (bvh.js) that the shaders walk themselves; a browser gives no access to the ray tracing cores of a graphics card.
// The village is drawn into three pictures: everything else, the sunlight as it would be without shadow, and the light from all around. Rays then find out how much of the last two really arrives:
// one a pixel toward a random spot of the sun's disc, three for every four pixels in random directions, and mirrored ones in windows, car paint and puddles. What they find is gathered over the last pictures and smoothed.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { sorted } from './bvh.js';
const W = 2048, one = (v = 255) => { const t = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1); t.needsUpdate = true; return t; };
export const RT = { rtOn: { value: 0 }, bN: { value: null }, bT: { value: null }, vsT: { value: one() }, vsM: { value: new THREE.Matrix4() }, rtSun: { value: new THREE.Vector3() }, rtS: { value: new THREE.Vector3(0, 1, 0) } };
// Every shader of the page gets the two extra outputs; a material that says nothing about its light leaves them empty.
export function outputs(gl) { const f = gl.shaderSource, mark = 'layout(location = 0) out highp vec4 pc_fragColor;'; gl.shaderSource = (s, t) => { if (t.includes(mark) && !t.includes('rtNone')) { const i = t.lastIndexOf('void main'); t = (t.slice(0, i) + t.slice(i).replace(/void main\s*\(\s*(void)?\s*\)/, 'void rtMain()')).replace(mark, `${mark}\nlayout(location = 1) out highp vec4 rtA;\nlayout(location = 2) out highp vec4 rtB;`) + '\nvoid main(){ rtA=vec4(0.); rtB=vec4(0.); rtMain(); rtB.a=pc_fragColor.a; rtA.a=pc_fragColor.a*(1.-rtA.a); }'; } f.call(gl, s, t); }; }
// Walking the tree. kind 0: anything solid in the way; 1: the nearest solid thing; 2: the nearest thing, cars too.
export const WALK = `
uniform highp sampler2D bN, bT, vsT; uniform mat4 vsM; uniform vec3 rtSun, rtS;
#define FETCH(t,i) texelFetch(t,ivec2((i)&${W - 1},(i)>>${Math.log2(W)}),0)
bool walk(vec3 o,vec3 d,float most,int kind,out float far,out int tri){ vec3 inv=1./(d+vec3(lessThan(abs(d),vec3(1e-7)))*1e-6); int st[32], sp=0, cur=0; far=most; tri=-1;
  for(int it=0;it<600;it++){
    if(cur>=0){ int a=cur*4; vec4 A=FETCH(bN,a), B=FETCH(bN,a+1), C=FETCH(bN,a+2), D=FETCH(bN,a+3); vec3 p=(A.xyz-o)*inv, q=(B.xyz-o)*inv, l=min(p,q), h=max(p,q); float l0=max(max(l.x,l.y),max(l.z,0.)), l1=min(min(h.x,h.y),min(h.z,far)); p=(C.xyz-o)*inv; q=(D.xyz-o)*inv; l=min(p,q); h=max(p,q); float r0=max(max(l.x,l.y),max(l.z,0.)), r1=min(min(h.x,h.y),min(h.z,far)); bool L=l0<=l1, R=r0<=r1; int a0=int(A.w), b0=int(B.w);
      if(L&&R){ bool first=l0<=r0; if(sp<32) st[sp++]=first?b0:a0; cur=first?a0:b0; continue; } if(L){ cur=a0; continue; } if(R){ cur=b0; continue; } }
    else { int c=-cur-1, n=(c&7)+1, s=c>>3; for(int k=0;k<n;k++){ int i=(s+k)*3; vec4 e2=FETCH(bT,i+2); if(kind<2&&e2.w>.5) continue; vec3 v=FETCH(bT,i).xyz, e1=FETCH(bT,i+1).xyz, p=cross(d,e2.xyz); float q=dot(e1,p); if(abs(q)<1e-12) continue; q=1./q; vec3 z=o-v; float u=dot(z,p)*q; if(u<0.||u>1.) continue; vec3 x=cross(z,e1); float w=dot(d,x)*q, t=dot(e2.xyz,x)*q; if(w<0.||u+w>1.||t<1e-4||t>=far) continue; far=t; tri=s+k; if(kind==0) return true; } }
    if(sp==0) break; cur=st[--sp]; }
  return tri>=0; }
// Light at a point in the open, as the bake has it: from all around, and the share of sky in a direction.
void baked(vec3 p,vec3 n,out vec3 E,out float w,out vec4 v,out vec3 b){ vec3 g=(p+n*.38-giO.xyz)/(giO.w*giN), e=smoothstep(vec3(0.),vec3(.03),g)*smoothstep(vec3(1.),vec3(.97),g); w=e.x*e.z*step(0.,g.y)*smoothstep(1.,.97,g.y); v=textureLod(giV,g,0.); b=textureLod(giB,g,0.).rgb; b*=b*giK*(1.+snow*1.6); vec3 M=(v.rgb-.502)/1.6; float oc=clamp(v.a+2.*dot(M,n),0.,1.); oc+=.075*(1.-oc); E=mix(giS*2.6,3.14159265*(giS*oc+b*(1.-.55*n.y)),w); }
float shaded(vec3 p){ vec3 c=(vsM*vec4(p,1.)).xyz; if(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.)))) return 1.; return step(c.z-.0009,dot(textureLod(vsT,c.xy,0.),vec4(255./256.,255./65536.,255./16777216.,1./16777216.))); }
vec3 hitLight(int tri,vec3 p,vec3 d){ int i=tri*3; vec4 e1=FETCH(bT,i+1), e2=FETCH(bT,i+2); vec3 n=normalize(cross(e1.xyz,e2.xyz)); if(dot(n,d)>0.) n=-n; int c=int(e1.w); vec3 a=vec3(c&255,(c>>8)&255,c>>16)/255.; a*=a; a=mix(a,vec3(.76),snow*smoothstep(.4,.75,n.y)); a*=1.-wet*.45*smoothstep(.4,.75,n.y); vec3 E, b; float w; vec4 v; baked(p,n,E,w,v,b); float s=max(dot(n,rtS),0.); if(s>0.) E+=rtSun*s*shaded(p+n*.12); return a*E/3.14159265; }
`;
// In the shaders of windows and car paint: what the glass or lacquer mirrors, as far as it is solid. Trees and sky come from the picture of the surroundings, as on the other levels.
export const MIRRORED = `
#ifdef RTGLASS
if(rtOn>.5){ vec3 pR=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz; if(dot(vViewPosition,vViewPosition)<8100.){ vec3 nR=normalize((vec4(nonPerturbedNormal,0.)*viewMatrix).xyz), dR=normalize((vec4(reflect(-geometryViewDir,nonPerturbedNormal),0.)*viewMatrix).xyz); float f; int t; if(walk(pR+nR*RTGLASS,dR,160.,2,f,t)){ vec3 l=hitLight(t,pR+dR*f,dR); radiance=mix(l,radiance,smoothstep(.1,.5,material.roughness));
  #ifdef USE_CLEARCOAT
  clearcoatRadiance=l;
  #endif
  } } }
#endif`;
// At the end of a material's shader: hands over its light in parts. D: straight from the sun, I: from all around.
export const PARTS = `
#ifndef RTROOM
if(rtOn>.5){ vec3 D=reflectedLight.directDiffuse+reflectedLight.directSpecular, I=reflectedLight.indirectDiffuse;
  #ifdef USE_CLEARCOAT
  { float q=1.-material.clearcoat*max(Fcc.r,max(Fcc.g,Fcc.b)); D=D*q+clearcoatSpecularDirect*material.clearcoat; I*=q; }
  #endif
  #ifdef RTLEAF
  I=vec3(0.);
  #endif
  gl_FragColor.rgb=max(gl_FragColor.rgb-D-I,vec3(0.)); rtA.rgb=D; rtB.rgb=I;
  #ifdef PAVE
  rtA.a=pudM;
  #endif
}
#endif
`;
const VERT = 'varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }', HEAD = `precision highp float; precision highp int; precision highp sampler3D; varying vec2 at; uniform highp sampler2D zT; uniform mat4 invV, oldPV; uniform vec3 eye, oldEye; uniform vec2 px; uniform float turn;
vec3 ray(vec2 u){ vec4 p=invV*vec4(u*2.-1.,1.,1.); return p.xyz/p.w; }
vec3 spot(vec2 u,float z){ vec4 p=invV*vec4(vec3(u,z)*2.-1.,1.); return p.xyz/p.w; }
float zAt(vec2 u){ return textureLod(zT,u,0.).r; }
vec3 facing(vec2 u,vec3 P){ vec2 x=vec2(px.x,0.), y=vec2(0.,px.y); vec3 l=P-spot(u-x,zAt(u-x)), r=spot(u+x,zAt(u+x))-P, d=P-spot(u-y,zAt(u-y)), t=spot(u+y,zAt(u+y))-P; vec3 n=normalize(cross(dot(l,l)<dot(r,r)?l:r,dot(d,d)<dot(t,t)?d:t)); return dot(n,P)>0.?-n:n; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec2 dice(vec2 p,float k){ return fract(vec2(ign(p+k*17.3),ign(p.yx*vec2(1.,-1.)+vec2(43.7+k*9.1,91.3)))+turn*vec2(.7548776662,.5698402910)); }
`, LIGHT = 'uniform sampler3D giV, giB; uniform vec4 giO; uniform vec3 giN, giS; uniform float giK, giF, snow, wet;\n#include <packing>\n';
const SUN = `${HEAD}${LIGHT}${WALK} uniform sampler2D aT, hT; uniform float soft, keep;
void main(){ float z=zAt(at); if(z>=1.||max(rtSun.r,rtSun.g)<.004){ gl_FragColor=vec4(1.,0.,0.,0.); return; } vec3 P=spot(at,z); float D=length(P); vec3 n=facing(at,P), a=textureLod(aT,at,0.).rgb; float V=1., f=0.; 
  if(max(a.r,max(a.g,a.b))<2e-4){ gl_FragColor=vec4(1.,-1.,D,0.); return; }
  vec2 k=dice(gl_FragCoord.xy,0.); float r=sqrt(k.x)*soft, q=k.y*6.2831853; vec3 x=normalize(cross(rtS,vec3(.31,.2,.93))), y=cross(rtS,x), d=normalize(rtS+(x*cos(q)+y*sin(q))*r); int t; if(walk(eye+P+n*(.004+D*.0006)+d*.004,d,260.,0,f,t)) V=0.; else f=0.;
  // what the last pictures found at this spot
  vec4 o=vec4(V,f,D,1.); vec4 w=oldPV*vec4(P+eye-oldEye,1.); vec2 u=w.xy/w.w*.5+.5; if(keep>.5&&all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){ vec4 h=textureLod(hT,u,0.); float was=length(P+eye-oldEye); if(h.y>=0.&&h.w>.5&&abs(h.z-was)<.012*was+.01){ float n=min(h.w+1.,28.), m=1./n; o=vec4(mix(h.x,V,m),V<.5?(h.y>0.?mix(h.y,f,.2):f):h.y,D,n); } }
  gl_FragColor=o; }`;
const AROUND = `#define RAYS 3
${HEAD}${LIGHT}${WALK} uniform sampler2D bT0, hT, hG; uniform float keep; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 u0=(floor(gl_FragCoord.xy)*2.+.5+vec2(mod(turn,2.),mod(floor(turn*.5),2.)))*px; float z=zAt(u0); o0=vec4(1.,1.,1.,0.); o1=vec4(1e4,0.,0.,0.); if(z>=1.) return; vec3 P=spot(u0,z), n=facing(u0,P), p=eye+P, a=textureLod(bT0,u0,0.).rgb; float D=length(P); o1=vec4(D,n); if(max(a.r,max(a.g,a.b))<1e-5) return;
  float f, w; int t; vec3 E, b, L=vec3(0.); vec4 v; const float FAR=12.; vec3 x=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))), y=cross(n,x);
  for(int i=0;i<RAYS;i++){ vec2 k=fract(dice(gl_FragCoord.xy,3.)+float(i)*vec2(.3819660,.6180340)); float r=sqrt(k.x), q=k.y*6.2831853; vec3 d=normalize(x*cos(q)*r+y*sin(q)*r+n*sqrt(max(0.,1.-k.x)));
    if(walk(p+n*(.008+D*.001),d,FAR,1,f,t)) L+=hitLight(t,p+d*f,d); else { baked(p+d*FAR,vec3(0.),E,w,v,b); float so=clamp((v.a+2.*dot((v.rgb-.502)/1.6,d))*1.2,0.,1.); L+=mix(giS*.83,giS*so+b*(1.-so),w); } } L/=float(RAYS);
  baked(p,n,E,w,v,b); vec3 m=clamp(3.14159265*L/max(E,vec3(1e-4)),0.,5.); m=mix(vec3(1.),m,w); o0=vec4(m,1.);
  vec4 s=oldPV*vec4(p-oldEye,1.); vec2 u=s.xy/s.w*.5+.5; if(keep>.5&&all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){ vec4 g=textureLod(hG,u,0.), h=textureLod(hT,u,0.); float was=length(p-oldEye); if(h.w>.5&&abs(g.x-was)<.02*was+.02&&dot(g.yzw,n)>.6){ float c=min(h.w+1.,40.); o0=vec4(mix(h.rgb,m,1./c),c); } } }`;
// Smooths the light from all around: neighbours count when they lie in the same plane.
const CALM = `${HEAD} uniform sampler2D iT, gT; uniform float gap; void main(){ vec4 g=textureLod(gT,at,0.), c=textureLod(iT,at,0.); if(g.x>5e3){ gl_FragColor=c; return; } vec2 s=px*2.*gap; vec3 P=normalize(ray(at))*g.x, sum=c.rgb*4.; float n=4.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ if(i==0&&j==0) continue; vec2 u=at+vec2(i,j)*s; vec4 q=textureLod(gT,u,0.); vec4 e=textureLod(iT,u,0.); if(e.a<.5) continue; float off=abs(dot(g.yzw,normalize(ray(u))*q.x-P)), w=(i==0||j==0?2.:1.)*exp(-off/(.006*g.x+.01)*1.5)*pow(max(dot(g.yzw,q.yzw),0.),8.); sum+=e.rgb*w; n+=w; } gl_FragColor=vec4(sum/n,c.a); }`;
const JOIN = `${HEAD}${LIGHT}${WALK} uniform sampler2D cT, aT, bT0, sT, iT, gT, topT; uniform vec4 topO; uniform float point, soft, wxT, show; uniform vec3 hzA;
float wh(vec2 p){ return fract(sin(dot(p,vec2(41.7,289.3)))*45758.5); } float wn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+1.),f.x),f.y); }
void main(){ vec4 c=textureLod(cT,at,0.), a=textureLod(aT,at,0.), b=textureLod(bT0,at,0.); float z=zAt(at); if(z>=1.){ gl_FragColor=vec4(c.rgb+a.rgb+b.rgb,1.); return; } vec3 P=spot(at,z), n=facing(at,P); float D=length(P), V=1.; 
  if(max(a.r,max(a.g,a.b))>2e-4){ vec4 s=textureLod(sT,at,0.); float far=max(s.y,0.), k=1.; { float m=far>0.?1.:0.; for(int i=0;i<4;i++){ vec4 e=textureLod(sT,at+vec2(i<2?float(i*2-1):0.,i<2?0.:float(i*2-5))*px*5.,0.); if(e.y>0.){ far+=e.y; m+=1.; } } if(m>0.) far/=m; } float R=clamp(far*soft/(D*point),1.2,14.); V=s.x; float turn0=ign(gl_FragCoord.xy)*6.28;
    for(int i=0;i<14;i++){ float r=sqrt((float(i)+.5)/14.)*R, q=float(i)*2.39996+turn0; vec2 u=at+vec2(cos(q),sin(q))*r*px; vec4 e=textureLod(sT,u,0.); if(e.y<0.||e.w<.5) continue; float w=exp(-abs(dot(n,normalize(ray(u))*e.z-P))/(.002*D+.004)); V+=e.x*w; k+=w; } V/=k; }
  vec3 I=vec3(0.); float k=0.; if(max(b.r,max(b.g,b.b))>1e-5){ vec2 t=at/px*.5-.5, f=fract(t), o=floor(t); for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec2 u=(o+vec2(i,j)+.5)*px*2.; vec4 g=textureLod(gT,u,0.), e=textureLod(iT,u,0.); float w=((i==0?1.-f.x:f.x)*(j==0?1.-f.y:f.y)+.02)*exp(-abs(dot(n,normalize(ray(u))*g.x-P))/(.004*D+.01))*step(.5,e.a)+1e-6; I+=e.rgb*w; k+=w; } I=k>1e-4?I/k:vec3(1.); }
  vec3 o=c.rgb+a.rgb*V+b.rgb*I; float pud=clamp(1.-a.a,0.,1.)*step(.9,n.y);
  // puddles mirror the solid parts of the village
  if(pud>.02&&D<70.){ vec3 p=eye+P, d=normalize(P); float near=smoothstep(22.,7.,D); vec2 sway=vec2(wn(p.xz*9.+wxT*1.3),wn(p.xz*9.+40.-wxT*1.1))-.5; vec3 m=normalize(n+vec3(sway.x,0.,sway.y)*.018*near), r=reflect(d,m), l; float f; int t; if(walk(p+n*.03,r,160.,2,f,t)) l=hitLight(t,p+r*f,r)*1.7+giS*.16; // rain between here and there scatters light into the picture
    else l=giS*1.1*mix(vec3(.30,.315,.28),vec3(1.1),smoothstep(-.03,.07,r.y-.12-.22*wn(vec2(atan(r.x,r.z)*7.+p.x*.05,3.))-.07*wn(vec2(atan(r.x,r.z)*38.,9.)))); // no trees among the triangles: an uneven dark line above the horizon stands for them
    o+=l*(.05+.95*pow(1.-max(dot(-d,m),0.),5.))*exp(-hzA.x*D-hzA.z*hzA.z*D*D)*pud; }
  if(show>3.5){ float f; int t; vec3 d=normalize(P); o=vec3(0.,0.,1.); if(walk(eye,d,300.,2,f,t)){ o=hitLight(t,eye+d*f,d); if(any(isnan(o))) o=vec3(1.,0.,1.); } } else if(show>.5) o=show<1.5?vec3(V*step(2e-4,a.r)):show<2.5?I*.5:n*.5+.5; gl_FragColor=vec4(o,1.); }`;
export class Trace {
  constructor({ renderer, scene, camera, light, shade, wx, hz }) { Object.assign(this, { renderer, scene, camera, light, shade, wx, hz }); this.ready = false; this.turn = 0; this.keep = 0; this.show = 0; this.half = 2; }
  // Puts the solid parts into one list. `skip` tells what moves, bends or is seen through.
  async build(list, tint) { let n = 0; const M = new THREE.Matrix4(), v = new THREE.Vector3(), C = new THREE.Color(), size = o => { const g = o.geo || o.m.geometry; return (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.m.isInstancedMesh ? o.m.count : 1) | 0; }; for (const o of list) n += size(o); const V = new Float32Array(n * 9), K = new Float32Array(n), F = new Uint8Array(n); let t = 0, spent = performance.now(); const mean = new Map();
    const average = map => { if (!map?.image) return [1, 1, 1]; if (!mean.has(map)) { let r = [1, 1, 1]; try { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(map.image, 0, 0, 4, 4); const d = x.getImageData(0, 0, 4, 4).data; r = [0, 1, 2].map(k => { let s = 0; for (let i = 0; i < 16; i++) s += (d[i * 4 + k] / 255) ** 2.2; return s / 16; }); } catch { } mean.set(map, r); } return mean.get(map); };
    for (const o of list) { const { m, geo = m.geometry, car } = o, g = geo, P = g.attributes.position, I = g.index, col = m.material.vertexColors && g.attributes.color, base = average(m.material.map), cnt = I ? I.count : P.count, own = m.material.color; m.updateWorldMatrix(true, false);
      for (let q = 0; q < (m.isInstancedMesh ? m.count : 1); q++) { if (m.isInstancedMesh) { m.getMatrixAt(q, M); M.premultiply(m.matrixWorld); } else M.copy(m.matrixWorld); const ic = m.instanceColor ? (m.getColorAt(q, C), [C.r, C.g, C.b]) : [1, 1, 1];
        for (let i = 0; i + 2 < cnt; i += 3) { let r = 0, G = 0, b = 0; for (let k = 0; k < 3; k++) { const j = I ? I.getX(i + k) : i + k; v.fromBufferAttribute(P, j).applyMatrix4(M); V[t * 9 + k * 3] = v.x; V[t * 9 + k * 3 + 1] = v.y; V[t * 9 + k * 3 + 2] = v.z; if (col) { r += col.getX(j); G += col.getY(j); b += col.getZ(j); } } let c = col ? [r / 3, G / 3, b / 3] : [1, 1, 1]; c = tint?.(m, V, t) || c.map((x, k) => x * base[k] * ic[k] * own.toArray()[k]); const s = x => Math.min(255, Math.max(0, Math.round(Math.sqrt(x) * 255))); K[t] = s(c[0]) + s(c[1]) * 256 + s(c[2]) * 65536; F[t] = car ? 1 : 0; t++; }
        if (performance.now() - spent > 30) { await new Promise(r => setTimeout(r)); spent = performance.now(); } } }
    const { nodes, order } = await sorted(V, t), put = (d, texels) => { const h = Math.ceil(texels / W), a = new Float32Array(W * h * 4); a.set(d); const x = new THREE.DataTexture(a, W, h, THREE.RGBAFormat, THREE.FloatType); x.needsUpdate = true; return x; }, T = new Float32Array(t * 12);
    for (let i = 0; i < t; i++) { const a = order[i] * 9, o = i * 12; for (let k = 0; k < 3; k++) { T[o + k] = V[a + k]; T[o + 4 + k] = V[a + 3 + k] - V[a + k]; T[o + 8 + k] = V[a + 6 + k] - V[a + k]; } T[o + 7] = K[order[i]]; T[o + 11] = F[order[i]]; }
    RT.bN.value = put(nodes, nodes.length / 4); RT.bT.value = put(T, t * 3); this.count = t; this.make(); await this.warm(Object.values(this.q).map(q => q._mesh)); this.ready = true; }
  // Has the shaders translated for the graphics card in the background, while the village is still drawn the usual way.
  async warm(meshes, lights) { const { renderer: R } = this, s = new THREE.Scene(), old = R.getRenderTarget(); this.stand ||= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }); s.add(...meshes); R.setRenderTarget(this.stand); const done = R.compileAsync(s, this.camera, lights || s); R.setRenderTarget(old); await done; s.remove(...meshes); }
  make() { const { light, wx, hz } = this, m = (frag, u, glsl3) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: '//rtNone\n' + frag, uniforms: { ...this.all, ...u }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...glsl3 && { glslVersion: THREE.GLSL3, vertexShader: VERT.replace('varying', 'out'), fragmentShader: '//rtNone\n' + frag.replace(/varying/g, 'in') } }), tex = () => ({ value: null });
    this.all = { ...light, ...RT, snow: wx.snow, wet: wx.wet, wxT: wx.wxT, hzA: hz.hzA, zT: tex(), invV: { value: new THREE.Matrix4() }, oldPV: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, oldEye: { value: new THREE.Vector3() }, px: { value: new THREE.Vector2() }, turn: { value: 0 }, soft: { value: .0047 }, keep: { value: 0 }, point: { value: .001 }, show: { value: 0 }, aT: tex(), bT0: tex(), cT: tex() };
    const Q = mat => new FullScreenQuad(mat); this.q = { sun: Q(m(SUN, { hT: tex() })), around: Q(m(AROUND, { hT: tex(), hG: tex() }, true)), calm: Q(m(CALM, { iT: tex(), gT: tex(), gap: { value: 1 } })), join: Q(m(JOIN, { sT: tex(), iT: tex(), gT: tex() })) }; }
  size(w, h, samples) { if (this.w === w && this.h === h && this.G) return; this.free(); Object.assign(this, { w, h }); const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, near = { ...o, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2);
    this.G = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, count: 3, samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); this.sun = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, o)); this.around = [0, 1].map(() => new THREE.WebGLRenderTarget(w2, h2, { ...near, count: 2 })); this.calm = [0, 1].map(() => new THREE.WebGLRenderTarget(w2, h2, near)); this.keep = 0; }
  free() { for (const t of [this.G, ...this.sun || [], ...this.around || [], ...this.calm || []]) { t?.depthTexture?.dispose(); t?.dispose(); } this.G = null; }
  stop() { RT.rtOn.value = 0; this.free(); this.w = 0; }
  // Draws the village, traces, and leaves the finished light in `to`. stamp: whatever makes what was gathered so far out of date.
  render(to, stamp, samples) { const { renderer: R, camera, all: U, q } = this, dim = to || R.getDrawingBufferSize(new THREE.Vector2()); this.size(to ? to.width : dim.x, to ? to.height : dim.y, samples); if (this.stamp !== stamp) { this.keep = 0; this.stamp = stamp; } const G = this.G, auto = R.autoClear;
    const s = this.shade, v = s.slots.village; if (v) { const now = s.now === v, map = now ? s.sun.shadow.map : v.map; if (map) { RT.vsT.value = map.texture; RT.vsM.value.copy(now ? s.sun.shadow.matrix : v.matrix); } }
    RT.rtOn.value = 1; R.setRenderTarget(G); R.render(this.scene, camera); RT.rtOn.value = 0; if (s.now?.name === 'village' && s.sun.shadow.map) { RT.vsT.value = s.sun.shadow.map.texture; RT.vsM.value.copy(s.sun.shadow.matrix); }
    this.turn = (this.turn + 1) % 1024; U.turn.value = this.turn; U.keep.value = this.keep; U.show.value = this.show; U.zT.value = G.depthTexture; U.cT.value = G.textures[0]; U.aT.value = G.textures[1]; U.bT0.value = G.textures[2]; U.px.value.set(1 / this.w, 1 / this.h); U.eye.value.setFromMatrixPosition(camera.matrixWorld); U.point.value = 2 * Math.tan(camera.fov * Math.PI / 360) / this.h;
    const rot = this.rot ||= new THREE.Matrix4(), PV = this.PV ||= new THREE.Matrix4(); rot.copy(camera.matrixWorld).setPosition(0, 0, 0).invert(); PV.multiplyMatrices(camera.projectionMatrix, rot); U.invV.value.copy(PV).invert();
    const pass = (quad, target) => { R.setRenderTarget(target); quad.render(R); }; const [sa, sb] = this.sun, [aa, ab] = this.around, [ca, cb] = this.calm;
    q.sun.material.uniforms.hT.value = sa.texture; pass(q.sun, sb); q.around.material.uniforms.hT.value = aa.textures[0]; q.around.material.uniforms.hG.value = aa.textures[1]; pass(q.around, ab);
    const c = q.calm.material.uniforms; c.gT.value = ab.textures[1]; let from = ab.textures[0], out = ca, spare = cb; for (const gap of [1, 2, 4, 8]) { c.iT.value = from; c.gap.value = gap; pass(q.calm, out); from = out.texture; [out, spare] = [spare, out]; }
    const j = q.join.material.uniforms; j.sT.value = sb.texture; j.iT.value = from; j.gT.value = ab.textures[1]; pass(q.join, to); R.autoClear = auto; this.sun = [sb, sa]; this.around = [ab, aa]; U.oldPV.value.copy(PV); U.oldEye.value.copy(U.eye.value); this.keep = 1; }
}
