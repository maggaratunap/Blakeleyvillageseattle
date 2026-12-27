// geometry checks on the layout: every car inside its lines, nothing but cars in a stall, no car touching a wall of the yards, trunks off the paving
const fs=require('fs'),s=fs.readFileSync((process.argv[2]||'site')+'/data/scene.js','utf8'),S=JSON.parse(s.slice(s.indexOf('{'),s.indexOf(';\n//')));
const white=S.stalls.filter(l=>l.length<5); let bad=0,near=0;
const seg=(a,b,c,d)=>{const o=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));return o(a,b,c)!==o(a,b,d)&&o(c,d,a)!==o(c,d,b)};
for(const [x,y,t,,h] of S.cars){ if(Math.hypot(x-25,y+20)>95) continue; const c=Math.cos(t),n=Math.sin(t),P=(u,v)=>[x+c*u-n*v,y+n*u+c*v],q=[P(-2.35,-.93),P(2.35,-.93),P(2.35,.93),P(-2.35,.93)],E=q.map((a,i)=>[a,q[(i+1)%4]]); near++;
 for(const l of white) if(E.some(e=>seg(...e,[l[0],l[1]],[l[2],l[3]]))){bad++;console.log('on a line',x,y)}
 for(const k of S.curbs) for(let i=0;i+1<k.length;i++) if(E.some(e=>seg(...e,k[i],k[i+1]))){bad++;console.log('over a curb',x,y)}
 for(const T of S.trees) if(Math.hypot(T[0]-x,T[1]-y)<1.6){bad++;console.log('tree in car',x,y)}
 for(const T of [...S.shrubs,...S.beds]) {const u=(T[0]-x)*c+(T[1]-y)*n,v=-(T[0]-x)*n+(T[1]-y)*c; if(Math.abs(u)<2.3&&Math.abs(v)<1.1){bad++;console.log('shrub in car',x,y,T)}}}
console.log(near,'cars near the village,',bad,'problems');
