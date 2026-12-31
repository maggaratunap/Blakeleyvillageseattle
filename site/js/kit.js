// Building kit: shapes are merged into one mesh per material and grid cell. Metres; x east, y up, z south.
import * as THREE from 'three';
import { SCENE, TERRAIN } from '../data/scene.js';
import { LITE, TOUCH, weld } from './lite.js';
import { LEAN, LEANED, leans } from './lean.js';
export const BASE = 12, V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 7; export const rnd = () => (seed = seed * 16807 % 2147483647, (seed - 1) / 2147483646), range = (a, b) => a + (b - a) * rnd(), pick = a => a[Math.floor(rnd() * a.length)];
export const reseed = s => { seed = (Math.abs(s | 0) % 2147483646) + 1; };
const H = new Int16Array(Uint8Array.from(atob(TERRAIN.d), c => c.charCodeAt(0)).buffer), [EX0, EY0, EX1, EY1] = SCENE.ext;
export const EXT = SCENE.ext, cellHeight = (i, j) => H[j * TERRAIN.w + i] / 200;
export function groundAt(x, z) { const u = Math.max(0, Math.min(TERRAIN.w - 1.001, x - EX0)), v = Math.max(0, Math.min(TERRAIN.h - 1.001, z + EY1)), i = u | 0, j = v | 0, a = u - i, b = v - j; return (cellHeight(i, j) * (1 - a) + cellHeight(i + 1, j) * a) * (1 - b) + (cellHeight(i, j + 1) * (1 - a) + cellHeight(i + 1, j + 1) * a) * b; }

// Presses the ground down to a height inside a rectangle of a building, so it never shows through a floor.
export function sink(p, [a0, a1, v0, v1], y) { const c = [[a0, v0], [a1, v0], [a1, v1], [a0, v1]].map(q => p.xz(...q)), cl = (v, m) => Math.max(0, Math.min(m, v)), i0 = cl(Math.floor(Math.min(...c.map(q => q[0])) - EX0), TERRAIN.w - 1), i1 = cl(Math.ceil(Math.max(...c.map(q => q[0])) - EX0), TERRAIN.w - 1), j0 = cl(Math.floor(Math.min(...c.map(q => q[1])) + EY1), TERRAIN.h - 1), j1 = cl(Math.ceil(Math.max(...c.map(q => q[1])) + EY1), TERRAIN.h - 1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = i + EX0 - p.o[0], Y = -(j - EY1) - p.o[1], a = X * p.e[0] + Y * p.e[1], v = X * p.f[0] + Y * p.f[1]; if (a > a0 - .1 && a < a1 + .1 && v > v0 - .1 && v < v1 + .1) H[j * TERRAIN.w + i] = Math.min(H[j * TERRAIN.w + i], y * 200); } }
// Brings the lawn up to the patios in front of the line v (p's -f side) from a0 to a1: y at the line, falling gently away from it. The scan's ground is a smoothed one there; in the photos the grass meets the slabs.
export function bank(p, a0, a1, v, y) { for (let j = 0; j < TERRAIN.h; j++) for (let i = 0; i < TERRAIN.w; i++) { const X = i + EX0 - p.o[0], Y = -(j - EY1) - p.o[1], a = X * p.e[0] + Y * p.e[1], f = X * p.f[0] + Y * p.f[1], out = v - f, d = Math.max(0, a0 - a, a - a1); if (out < -2 || out > 3 || d > 1.5) continue; const k = j * TERRAIN.w + i, t = (y - Math.max(0, out) * .16 - d * .7) * 200, up = t - H[k]; if (up > 0 && up < 140) H[k] += up * Math.min(1, Math.max(0, 3 - out) / 1.6); } }

export const manager = new THREE.LoadingManager(), loader = new THREE.TextureLoader(manager);
export function image(n, srgb = true) { const t = loader.load('tex/' + n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
export const wind = { value: 0 };
// Every surface gets slow colour drift so tiling never reads; walls also darken a little near the ground.
export function weather(m, vary = .16) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nvW=(modelMatrix*w).xyz;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; float hh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float nz(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}')
      .replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb*=1.+${vary.toFixed(3)}*(nz(vW*.7)+nz(vW*2.3+9.)-1.);`);
  }; m.customProgramCacheKey = () => 'w' + vary; return m;
}
export function scan(name, size, o = {}) {
  const { vary, bump = 1, r = true, ...rest } = o, set = t => { t.repeat.set(1 / size, 1 / size); return t; };
  const p = { vertexColors: true, roughness: .92, map: set(image(name + '_c.jpg')), normalMap: set(image(name + '_n.jpg', false)), normalScale: new THREE.Vector2(bump, bump), ...rest };
  if (r && !LITE) { p.roughnessMap = set(image(name + '_r.jpg', false)); p.roughness = 1; }
  return weather(new THREE.MeshStandardMaterial(p), vary);
}
export const fine = { value: 1 }; // share of the finest twigs that is drawn, see cull.js
export const pixel = { value: .002 }; // size of one pixel at 1 m, kept up to date by the renderer
// Branches that would reach into rooms are cut off at the walls. The boxes nearest the viewer are kept here (homes.js): centre, first axis; half sizes, top.
export const CUTS = LITE ? 4 : 8, cutA = { value: Array.from({ length: CUTS }, () => new THREE.Vector4(1e5, 1e5, 1, 0)) }, cutB = { value: Array.from({ length: CUTS }, () => new THREE.Vector4(0, 0, -1e3, 0)) };
const CLEAR = `\n for(int i=0;i<${CUTS};i++){ vec4 A=cutA[i], B=cutB[i]; vec2 q=vCut.xz-A.xy; if(vCut.y<B.z&&abs(dot(q,A.zw))<B.x&&abs(dot(q,vec2(-A.w,A.z)))<B.y) discard; }`, CDEF = `\nuniform vec4 cutA[${CUTS}], cutB[${CUTS}];`;
// Screens without multisampling (phones) can't fade a twig by coverage, so there the finest ones are blended instead.
const BLEND = TOUCH;
// What the bark picture does to a trunk's colour, on average: twigs have no picture, so they are toned down by the same amount and match the limb they grow from.
const TWIG = 'vec3(.56,.51,.44)';
// Bark and twigs. A twig never gets thinner than a pixel; past that it fades instead, so bare crowns stay fine and calm.
function woody(m, thin) { weather(m, .14); const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); leans(s); s.uniforms.pixel = pixel; s.uniforms.t = wind; s.uniforms.cutA = cutA; s.uniforms.cutB = cutB;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float thick; varying float vThin, vUp; uniform float pixel, t;' + LEAN).replace('#include <begin_vertex>', `#include <begin_vertex>
    { mat4 im=mat4(1.);\n#ifdef USE_INSTANCING\nim=instanceMatrix;\n#endif\nfloat sc=length(im[0].xyz), d=length((modelViewMatrix*im*vec4(position,1.)).xyz), r=thick*sc, need=pixel*d*.62; vThin=clamp(r/need,0.,1.); vUp=9.;\n#ifdef USE_INSTANCING\nvUp=position.y*length(im[1].xyz)-.12;\n#endif\ntransformed+=objectNormal*(max(r,need)-r)/sc;
      float k=smoothstep(.05,.0,thick)*position.y*.004; transformed.x+=sin(t*1.3+im[3].x+position.y*.6+position.z)*k; transformed.z+=cos(t*1.1+im[3].z+position.x*.7)*k; }` + LEANED);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vThin, vUp;' + CDEF).replace('#include <map_fragment>', CLEAR.replaceAll('vCut', 'vW') + '\n#include <map_fragment>').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + (thin && !BLEND ? 'gl_FragColor.a=vThin;' : '')); if (!thin) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if(vUp<4.){ // the foot of a trunk: soil splashed up from the ground, and moss on the side away from the sun
        float n=nz(vW*7.)*.6+nz(vW*23.)*.4, soil=smoothstep(.34,-.02,vUp-(n-.5)*.42), l=dot(diffuseColor.rgb,vec3(.35,.5,.15)); vec3 wn=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz);
        float moss=smoothstep(.42,.75,nz(vW*2.6+3.)*.55+n*.3+.28*clamp(-wn.z,-.6,1.))*smoothstep(3.6,.3,vUp); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.52,.13)*(l*1.1+.008),moss*.75); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.068,.040)*(.45+1.1*n),soil*.85); }`); if (thin) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=' + TWIG + ';'); }; m.customProgramCacheKey = () => 'wood' + thin; if (thin && !BLEND) { m.alphaToCoverage = true; m.alphaTest = .001; } return m; }
function ribbon() { const m = new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide, ...BLEND ? { transparent: true, depthWrite: false, forceSinglePass: true } : { alphaToCoverage: true, alphaTest: .001 } }); m.onBeforeCompile = s => { leans(s); s.uniforms.pixel = pixel; s.uniforms.t = wind; s.uniforms.cutA = cutA; s.uniforms.cutB = cutB;
    s.uniforms.fine = fine; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float thick, side, rank, dim; varying float vThin, vDim; varying vec3 vCut; uniform float pixel, t, fine;' + LEAN).replace('#include <beginnormal_vertex>', `mat4 iM=mat4(1.);\n#ifdef USE_INSTANCING\niM=instanceMatrix;\n#endif
      vec3 T=normalize(mat3(iM)*normal), W=(iM*vec4(position,1.)).xyz, E=normalize(cameraPosition-W), S=normalize(cross(T,E)+vec3(1e-5)); vec3 Nf=normalize(cross(S,T)+S*side*.7+vec3(0.,.25,0.)); vec3 objectNormal=normalize(transpose(mat3(iM))*Nf);`)
      .replace('#include <begin_vertex>', `float d=length(cameraPosition-W), r=thick*length(iM[0].xyz), need=pixel*d*.62; { float share=fine*16./max(1.,length(cameraPosition-iM[3].xyz)); if(rank>=0.&&share<1.){ r*=clamp((share*1.15-rank)/(share*.3),0.,1.)*pow(share,-.35); } } vThin=clamp(r/need,0.,1.); W+=S*side*(r<=0.?0.:max(r,need)); float k=W.y*.004; W.x+=sin(t*1.3+iM[3].x+position.y*.6+position.z)*k; W.z+=cos(t*1.1+iM[3].z+position.x*.7)*k; W+=lean(W,iM[3].xz); vCut=W; vDim=dim; vec3 transformed=(inverse(iM)*vec4(W,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vThin, vDim; varying vec3 vCut;' + CDEF).replace('#include <map_fragment>', CLEAR + '\n#include <map_fragment>\ndiffuseColor.rgb*=' + TWIG + '*vDim;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=vThin;'); }; m.customProgramCacheKey = () => 'ribbon'; return m; }
export function foliage(map, cut = .42) {
  const m = new THREE.MeshPhysicalMaterial({ map, alphaTest: cut, alphaToCoverage: !BLEND, side: THREE.DoubleSide, roughness: .72, specularIntensity: .35, vertexColors: true });
  m.onBeforeCompile = s => { s.uniforms.t = wind; s.uniforms.cutA = cutA; s.uniforms.cutB = cutB;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float t; varying vec3 vCut;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec4 w=vec4(position,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nvCut=(modelMatrix*w).xyz; }\n{float k=position.y*.006; vec3 o=vec3(0.);\n#ifdef USE_INSTANCING\no=instanceMatrix[3].xyz;\n#endif\ntransformed.x+=sin(t*1.3+o.x+position.y*.6+position.z)*k; transformed.z+=cos(t*1.1+o.z+position.x*.7)*k;}');
    // Leaves keep the crown's own normal on both faces and let sunlight through from behind.
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCut;' + CDEF).replace('#include <map_fragment>', CLEAR + '\n#include <map_fragment>').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { vec3 L=directionalLights[0].direction; float th=pow(clamp(dot(normalize(-vViewPosition),L)*.5+.5,0.,1.),3.)*.5+.22*clamp(-dot(normal,L)*.6+.4,0.,1.); reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(.9,1.05,.45)*th*.32; }
      #endif`); };
  m.customProgramCacheKey = () => 'leaf'; return m;
}
// Grass with the sun behind it: light comes through the blades, most when you look toward the sun and it stands low. k: how much of it.
export const THROUGH = k => `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { vec3 L=directionalLights[0].direction; float b=clamp(-dot(normalize(vViewPosition),L)*.5+.5,0.,1.); reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.12,1.10,.40)*b*b*b*.55*(${k})
#ifdef SNOWY
*(1.-snowM) // not through the snow on it
#endif
; }
      #endif`;
// Leaves of the trees: each spray's own little slopes play over the round light of its clump, sun comes through from behind, and far copies keep their body.
export function crown(map, slopes, cut = .4, keep = '.16') {
  const m = new THREE.MeshPhysicalMaterial({ map, alphaTest: cut, alphaToCoverage: !BLEND, side: THREE.DoubleSide, roughness: .75, specularIntensity: .22, vertexColors: true });
  m.onBeforeCompile = s => { leans(s); s.uniforms.t = wind; s.uniforms.cutA = cutA; s.uniforms.cutB = cutB; if (slopes) s.uniforms.slopes = { value: slopes };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float t; varying vec3 vCut;' + LEAN).replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec4 w=vec4(position,1.); vec3 o=vec3(0.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w; o=instanceMatrix[3].xyz;\n#endif\nvCut=(modelMatrix*w).xyz;
  float k=position.y*.004, gust=.6+.4*sin(t*.37+o.x*.05+o.z*.08); transformed.x+=(sin(t*1.3+o.x+position.y*.6+position.z)*k+sin(t*4.1+position.x*3.+position.z*5.+uv.y*2.)*.012)*gust; transformed.z+=cos(t*1.1+o.z+position.x*.7)*k*gust; transformed.y+=sin(t*3.3+position.z*4.+position.x*2.)*.014*gust; }` + LEANED + 'if(gone>.5) vCut.y=-1e5;\n');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCut;' + (slopes ? ' uniform sampler2D slopes;' : '') + CDEF)
      .replace('#include <map_fragment>', '\nif(vCut.y<-500.) discard;' + CLEAR + `\n{ vec4 px=texture2D(map,vMapUv); vec2 g=vMapUv*vec2(textureSize(map,0)); float lod=.5*log2(max(dot(dFdx(g),dFdx(g)),dot(dFdy(g),dFdy(g)))); px.a*=1.+max(0.,lod)*${keep}; diffuseColor*=px; }`)
      .replace('#include <normal_fragment_begin>', slopes ? `vec3 normal=normalize(vNormal); { vec3 dp1=dFdx(vViewPosition), dp2=dFdy(vViewPosition), F=normalize(cross(dp1,dp2)); vec2 d1=dFdx(vMapUv), d2=dFdy(vMapUv); vec3 a2=cross(dp2,F), a1=cross(F,dp1), T=a2*d1.x+a1*d2.x, B=a2*d1.y+a1*d2.y; float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); vec3 m=texture2D(slopes,vMapUv).xyz*2.-1.; vec3 L=normalize(mat3(-T*k,-B*k,F)*m); if(dot(L,normal)<0.) L=-L; normal=normalize(normal+L*.75); } vec3 nonPerturbedNormal=normal;` : 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.indirectDiffuse*=1.45;
      #if NUM_DIR_LIGHTS > 0
      { vec3 L=directionalLights[0].direction, E=normalize(vViewPosition); float to=clamp(-dot(E,L)*.5+.5,0.,1.), back=to*to*(.6+.9*to*to*to*to), th=(.95*back+.34*clamp(.5-dot(normal,L)*.6,0.,1.))*smoothstep(.15,.8,vColor.g); reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*mix(vec3(1.,1.12,.42),vec3(1.22,1.24,.30),back)*th*.72; }
      #endif`); };
  m.customProgramCacheKey = () => 'crown' + !!slopes + keep; return m;
}
// Window glass. Pale panes are blinds just behind the glass; dark ones show a small made-up room, worked out per pixel, and some rooms have a light on after dark.
export const night = { value: 0 };
// Pictures of the real rooms, taken by peep.js. A pane walks along the line of sight until it is behind what the picture shows there.
export const PEEP = { peepT: { value: null }, peepD: { value: null }, peepE: { value: 1 } };
const LOOKIN = `vec2 pu(vec3 h){ return h.xy/sqrt(h.xy*h.xy+h.z*h.z)*0.55556+.5; } float pz(vec3 h,float k){ return .15*exp(texture(peepT,vec3(pu(h),k)).a*5.11600); }
vec3 lookin(vec3 o,vec3 d,float k){ float a=max(0.,.16-o.z)/d.z, b=a, t=a; bool hit=false; for(int i=1;i<=10;i++){ b=a; t=(.16*pow(56.,float(i)*.1)-o.z)/d.z; vec3 h=o+d*t; if(pz(h,k)<=h.z){ hit=true; break; } a=t; } if(hit){ a=b; for(int i=0;i<4;i++){ float m=(a+t)*.5; vec3 h=o+d*m; if(pz(h,k)<=h.z) t=m; else a=m; } } vec3 c=texture(peepT,vec3(pu(o+d*t),k)).rgb; return c*c*4./peepE; }
float shown=0.;
bool peep(out vec4 A,out float f){ if(vW<999.) return false; int w=int(vW-999.5); A=texelFetch(peepD,ivec2(w,0),0); f=texelFetch(peepD,ivec2(w,1),0).x; shown=A.w>=0.?f:0.; return shown>0.; }`;
export function windowGlass() { const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .04, metalness: 0, clearcoat: LITE ? 0 : 1, clearcoatRoughness: .02, envMapIntensity: 1.35, ...LITE && { ior: 1.9 } }); m.onBeforeCompile = s => { s.uniforms.night = night; Object.assign(s.uniforms, PEEP);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vF; flat varying float vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position; vF=normal; vW=uv.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vF; flat varying float vW; uniform float night, peepE; uniform highp sampler2DArray peepT; uniform highp sampler2D peepD; float hr(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}\n' + LOOKIN)
      .replace('#include <color_fragment>', `vec3 pane=vColor.rgb, F=normalize(vF), tx=normalize(cross(vec3(0.,1.,0.),F)), glow=vec3(0.); float along=dot(vP,tx), dark=step(max(pane.r,pane.g),.25);
        if(dark<.5){ float sl=abs(fract(along/.085)-.5)*2.; diffuseColor.rgb=pane*mix(.62,.95,smoothstep(.0,.45,sl)); glow=vec3(.9,.55,.26)*pane*night*step(.45,hr(floor(vec3(along/3.4,vP.y/2.72,dot(vP,F)))))*.55;  vec4 A; float f; if(peep(A,f)){ /* slats stand half open */ vec3 q=vP-A.xyz, v=normalize(vP-cameraPosition), r=lookin(vec3(dot(q,tx),q.y,-dot(q,F)),vec3(dot(v,tx),v.y,max(-dot(v,F),.02)),A.w)*.68; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.32,f); glow=mix(glow,glow*.32+r*.68,f); } }
        else { vec3 R=vec3(3.4,2.72,3.6), v=normalize(vP-cameraPosition), d=vec3(dot(v,tx),v.y,-dot(v,F)); vec3 o=vec3(along,vP.y+.35,0.), id=floor(vec3(o.xy/R.xy,dot(vP,F)*.5)); o.xy-=id.xy*R.xy; vec3 far=vec3(d.x>0.?R.x:0.,d.y>0.?R.y:0.,R.z), tt=(far-o)/(d+vec3(1e-5)); float t1=min(tt.x,min(tt.y,tt.z)); vec3 h=o+d*t1; float r1=hr(id), r2=hr(id+3.);
          vec3 wl=mix(vec3(.62,.58,.50),vec3(.50,.54,.55),r1), c=tt.y==t1?(d.y>0.?vec3(.70):mix(vec3(.26,.17,.10),vec3(.30,.28,.25),r2)):wl; if(tt.z==t1){ vec2 q=(h.xy-vec2(.6+r2*1.2,.0)); if(q.x>0.&&q.x<.9&&q.y<2.05) c*=.45; vec2 pc=h.xy-vec2(2.+r1*.5,1.55); if(abs(pc.x)<.35&&abs(pc.y)<.25) c=mix(vec3(.20,.25,.32),vec3(.45,.25,.15),r2); } if(h.y<.85&&(tt.x==t1)&&h.z>.6&&h.z<2.6) c=mix(vec3(.12,.13,.16),vec3(.30,.20,.13),r2);
          float day=mix(.15,.022,smoothstep(0.,R.z*.8,h.z))*(1.-night*.93), on=step(.52,hr(id+7.)); glow=c*(vec3(.80,.90,1.)*day+on*night*vec3(1.25,.80,.42)*mix(.7,1.,h.y/R.y)); diffuseColor.rgb=vec3(.004);
          vec4 A; float f; if(peep(A,f)){ vec3 q=vP-A.xyz; glow=mix(glow,lookin(vec3(dot(q,tx),q.y,-dot(q,F)),vec3(d.xy,max(d.z,.02)),A.w)*.68,f); } }`)
      .replace('#include <opaque_fragment>', '{ float hold=1.-.5*shown; outgoingLight*=hold; reflectedLight.directDiffuse*=hold; reflectedLight.directSpecular*=hold; reflectedLight.indirectDiffuse*=hold;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect*=hold;\n#endif\n} outgoingLight+=glow*(1.-.6*pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.));\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'glass'; return m; }
// How each material grows old outdoors, see age.js.
const AGE = { siding: 1, paint: 2, timber: 3, concrete: 4, plaster: 4, brick: 4, shingle: 6, metal: 7 };
export const wearT = { value: null };
export function makeMaterials() { const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), all = {
  siding: scan('siding', 2.4, { side: THREE.DoubleSide, shadowSide: THREE.FrontSide, r: false, vary: .22, bump: 1.1, roughness: .85 }), shingle: scan('shingle', 2, { r: false, vary: .3, bump: 1, roughness: .97 }),
  concrete: scan('concrete', 2.5, { vary: .2 }), brick: scan('brick', 1.8), plaster: scan('plaster', 3), asphalt: scan('asphalt', 4), bark: woody(scan('bark', 1, { bump: 1.6, r: false, roughness: .95 }), false), twig: woody(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), true), soil: scan('soil', 2.4),
  // painted or stained boards: the grain only, the colour comes from the piece
  timber: scan('i_oak', .8, { r: false, color: new THREE.Color(2.36, 4.02, 8.66), vary: .3, bump: .9, roughness: .82 }),
  paint: std({ roughness: .55 }), metal: std({ roughness: .4, metalness: .7 }), glass: windowGlass(), pane: new THREE.MeshPhysicalMaterial({ color: '#0b1210', roughness: .03, envMapIntensity: 2.2, transparent: true, opacity: .34, depthWrite: false }),
  lamp: std({ roughness: .4, emissive: '#ffd9a0', emissiveIntensity: 0 }), rubber: std({ roughness: .95 }), hair: ribbon(), leaf: crown(image('leaves_c.webp'), LITE ? null : image('leaves_n.webp', false)), needle: crown(image('needles_c.webp'), LITE ? null : image('needles_n.webp', false), .34, '.05') };
  wearT.value = image('wear.webp', false); for (const k in AGE) all[k].userData.age = AGE[k];
  return all; }

const CELL = 60;
export class World {
  constructor(m) { this.mats = m; this.b = new Map(); this.walls = []; this.posts = []; this.group = new THREE.Group(); this.lamps = []; this.pads = []; this.pits = []; this.roofed = []; this.floors = []; this.noGround = []; this.toys = []; this.blocks = []; this.doors = []; }
  add(mat, col, p, n, u, tag = '') { const cx = p[0], cz = p[2], S = mat === 'glass' ? 24 : CELL, k = `${mat}|${Math.floor(cx / S)}|${Math.floor(cz / S)}|${tag}`; let b = this.b.get(k); if (!b) this.b.set(k, b = { mat, p: [], n: [], u: [], c: [] }); const c = new THREE.Color(col); for (let i = 0; i < p.length; i++) { b.p.push(p[i]); b.n.push(n[i]); } for (const x of u) b.u.push(x); for (let i = 0; i < p.length; i += 3) b.c.push(c.r, c.g, c.b); }
  geo(mat, col, g, m) { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); this.add(mat, col, g.attributes.position.array, g.attributes.normal.array, g.attributes.uv.array); }
  // copies shapes already drawn somewhere else
  take(o) { const k = 'take' + o.mat; let b = this.b.get(k); if (!b) this.b.set(k, b = { mat: o.mat, p: [], n: [], u: [], c: [] }); for (const j of 'pnuc') for (const x of o[j]) b[j].push(x); }
  wall(ax, az, bx, bz, top = 1e3) { this.walls.push([ax, az, bx, bz, top]); }
  build() { for (const b of this.b.values()) { const g = LITE || TOUCH ? weld(b) : new THREE.BufferGeometry(); if (!g.index) for (const [k, a, s] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['color', b.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); const m = new THREE.Mesh(g, this.mats[b.mat]); m.castShadow = b.mat !== 'pane'; m.receiveShadow = true; m.name = b.mat; if (b.mat === 'pane') m.renderOrder = 2; this.group.add(m); } this.b.clear(); return this.group; }
}
// A pen draws in a local frame: a along, y up (metres above sea level minus BASE), f towards the front.
export class Pen {
  constructor(w, o, e, f) { this.w = w; this.o = o; this.e = e; this.f = f; const R = e[0] * f[1] - e[1] * f[0]; this.flip = R > 0; }
  xz(a, f) { return [this.o[0] + this.e[0] * a + this.f[0] * f, -(this.o[1] + this.e[1] * a + this.f[1] * f)]; }
  P(a, y, f) { const [x, z] = this.xz(a, f); return V(x, y, z); }
  // Flat polygon from local points [a,y,f]; it is turned to face away from `from` when given.
  poly(mat, col, pts, out, uo) {
    let P = pts.map(p => this.P(...p)); const n = V(0, 0, 0); for (let i = 1; i < P.length - 1; i++) n.add(P[i].clone().sub(P[0]).cross(P[i + 1].clone().sub(P[0]))); n.normalize();
    if (out) { const o = this.P(...out).sub(this.P(0, 0, 0)); if (n.dot(o) < 0) { P = P.reverse(); n.negate(); } }
    let h = V(0, 1, 0).cross(n); if (h.lengthSq() < 1e-6) h = V(this.e[0], 0, -this.e[1]); h.normalize(); const v = n.clone().cross(h), p = [], N = [], u = [];
    for (let i = 1; i < P.length - 1; i++) for (const q of [P[0], P[i], P[i + 1]]) { p.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); u.push(q.dot(h) + (uo || 0), q.dot(v)); }
    this.w.add(mat, col, p, N, u); return this;
  }
  // Box between two local corners.
  box(mat, col, a0, a1, y0, y1, f0, f1) {
    const q = (pts, out) => this.poly(mat, col, pts, out);
    q([[a0, y0, f1], [a1, y0, f1], [a1, y1, f1], [a0, y1, f1]], [0, 0, 1]); q([[a0, y0, f0], [a1, y0, f0], [a1, y1, f0], [a0, y1, f0]], [0, 0, -1]);
    q([[a0, y0, f0], [a0, y0, f1], [a0, y1, f1], [a0, y1, f0]], [-1, 0, 0]); q([[a1, y0, f0], [a1, y0, f1], [a1, y1, f1], [a1, y1, f0]], [1, 0, 0]);
    q([[a0, y1, f0], [a1, y1, f0], [a1, y1, f1], [a0, y1, f1]], [0, 1, 0]); q([[a0, y0, f0], [a1, y0, f0], [a1, y0, f1], [a0, y0, f1]], [0, -1, 0]); return this;
  }
  // Sawn board or post from A to B with the grain along it: w wide (level), h high. No two show the same piece of grain.
  beam(col, A, B, w, h, ends = true) { const a = this.P(...A), b = this.P(...B), d = b.clone().sub(a), L = d.length(); d.divideScalar(L); const x = V(0, 1, 0).cross(d); if (x.lengthSq() < 1e-4) x.set(this.e[0], 0, -this.e[1]); x.normalize(); const y = d.clone().cross(x), k = Math.abs(Math.sin(a.x * 12.99 + a.y * 78.2 + a.z * 37.7) * 43758.5) % 1, C = new THREE.Color(col).multiplyScalar(.88 + .24 * k), at = (o, i, j) => o.clone().addScaledVector(x, i * w / 2).addScaledVector(y, j * h / 2), p = [], N = [], u = [];
    const quad = (c, n, uv) => { for (const i of [0, 1, 2, 0, 2, 3]) { p.push(c[i].x, c[i].y, c[i].z); N.push(n.x, n.y, n.z); u.push(uv[i][0] + k * 7, uv[i][1] + k * 13); } };
    for (const [i0, j0, i1, j1, n, s] of [[1, -1, 1, 1, x, h], [1, 1, -1, 1, y, w], [-1, 1, -1, -1, x.clone().negate(), h], [-1, -1, 1, -1, y.clone().negate(), w]]) quad([at(a, i0, j0), at(a, i1, j1), at(b, i1, j1), at(b, i0, j0)], n, [[0, 0], [s, 0], [s, L], [0, L]]);
    if (ends) { quad([at(b, -1, -1), at(b, 1, -1), at(b, 1, 1), at(b, -1, 1)], d, [[0, 0], [w, 0], [w, .02], [0, .02]]); quad([at(a, 1, -1), at(a, -1, -1), at(a, -1, 1), at(a, 1, 1)], d.clone().negate(), [[0, 0], [w, 0], [w, .02], [0, .02]]); } this.w.add('timber', C, p, N, u); return this; }
  rod(mat, col, A, B, r = .03, seg = 6) { const a = this.P(...A), b = this.P(...B), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(...a.add(b).multiplyScalar(.5).toArray()); this.w.geo(mat, col, g); return this; }
  wall(a0, f0, a1, f1) { this.w.wall(...this.xz(a0, f0), ...this.xz(a1, f1)); return this; }
}
// A drawn picture on a wall: middle at (a, y, f) of the pen's frame, looking along n.
// A drawn picture as plain pixels. Phones may throw a canvas away before it is first seen, and the picture then comes out black.
export const pen2d = c => c.getContext('2d', { willReadFrequently: true });
export function stillPic(c) { const { width: w, height: h } = c, t = new THREE.DataTexture(new Uint8Array(pen2d(c).getImageData(0, 0, w, h).data.buffer), w, h); t.flipY = true; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
export function decal(p, c, w, h, a, y, f, n) { const t = stillPic(c); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .7, transparent: true, alphaTest: .4 })); m.position.copy(p.P(a, y, f)); m.rotation.y = Math.atan2(n[0], -n[1]); m.name = 'sign'; p.w.group.add(m); }
