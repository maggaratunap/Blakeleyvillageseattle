(async()=>{const L=level,S=L.snow,out={};L.setMode('walk');L.start();const P=L.pl;const spots=[[-5.7,-25.3,'start'],[31,107,'street'],[-20,-2,'lawn?'],[0,20,'?']];out.may=spots.map(([x,z,n])=>[n,x,z,L.yard(x,z),L.lot(x,z)]);
let n=0,a=0,y=0;for(let x=-80;x<110;x+=2)for(let z=-80;z<90;z+=2){n++;if(L.yard(x,z)){y++;if(!L.lot(x,z))a++}}out.share=[n,y,a];
const tick=()=>{S.beat=0;S.step(.05,P,L.camera.position,new L.camera.position.constructor(0,0,-1).transformDirection(L.camera.matrixWorld),true)};
// roll three balls and dress
const go=(x,z,yaw,pitch)=>{Object.assign(P,{x,z,yaw,pitch,vx:0,vz:0});P.y=L.support(x,z,L.support(x,z,99));L.place();L.camera.updateMatrixWorld();tick()};
const log=[];const words=()=>{tick();return S.words()};const walk=(k,s)=>{for(const c in L.keys)L.keys[c]=0;L.keys[k]=1;for(let i=0;i<s*20;i++){L.step(.05);L.camera.updateMatrixWorld();S.step(.05,P,L.camera.position,new L.camera.position.constructor(0,0,-1).transformDirection(L.camera.matrixWorld),true)}L.keys[k]=0;for(let i=0;i<10;i++)L.step(.05)};

go(-5.7,-25.3,2.6,-.7);log.push(words());S.act();walk('KeyW',3);log.push([S.ball&&S.ball.r,P.x,P.z]);P.yaw+=2.2;walk('KeyW',2.5);log.push([S.ball&&S.ball.r,S.ball&&S.ball.x,S.ball&&S.ball.z,S.hint()]);tick();log.push(S.words());S.act();const b=S.loose[0];
for(const r of [.3,.21]){const o=S.begin(b.x+1,b.z+.2);if(!o){log.push('nobegin');break}o.r=r;o.way=0;S.ball=o;S.by='feet';const yaw=Math.atan2(o.x-b.x,o.z-b.z);Object.assign(P,{x:o.x+Math.sin(yaw)*1,z:o.z+Math.cos(yaw)*1,yaw});L.place();walk('KeyW',.5);log.push([S.words(),S.ball&&[S.ball.r,S.ball.x-b.x,S.ball.z-b.z]]);S.act();}
log.push(S.men.length,S.men[0]?.balls.length);const m=S.men[0];if(m){Object.assign(P,{x:m.x+1.6,z:m.z,yaw:Math.PI/2,pitch:-.2});L.place();L.camera.updateMatrixWorld();for(let i=0;i<5;i++){S.beat=0;S.step(.05,P,L.camera.position,new L.camera.position.constructor(0,0,-1).transformDirection(L.camera.matrixWorld),true);log.push(S.words());S.act()}}
out.log=log;out.m=m&&[m.x,m.z,m.parts,m.top,m.yaw];
if(m){const q=[m.x+Math.sin(m.yaw)*2.1,m.z+Math.cos(m.yaw)*2.1];const o=S.begin(m.x+2.2,m.z-1.2);for(let k=0;k<60;k++)S.roll(o,o.x+.5,o.z+.25*Math.sin(k/9),.1);S.loose.push(o);m.seed=m.seed|1;S.build(m);out.o=[o.x-m.x,o.z-m.z,o.r,o.way,S.laid];
// a headset: pinch low, push, lift, let go over another ball; then dress it
const h=new L.camera.position.constructor(o.x,o.ground+1.6,o.z+1),pt=(x,y,z)=>new L.camera.position.constructor(x,y,z),vr=[];const st=(p,on)=>vr.push(S.hands({right:{at:p,on,free:true}},h,.05).right);const X=o.x+1.5,Z=o.z+1.2,g=o.ground;st(pt(X,g+.4,Z),false);for(let k=0;k<60;k++)st(pt(X+k*.05,g+.4,Z),true);const bb=S.ball;out.vr=[bb&&bb.r,bb&&bb.x-X];if(bb){bb.r=.3;for(let k=0;k<30;k++)st(pt(bb.x+(o.x-bb.x)*k/29,g+.4+k*.04,bb.z+(o.z-bb.z)*k/29),true);out.up=bb.up;st(pt(o.x,g+1.5,o.z),false);out.men=S.men.map(q=>q.balls.length)}
window.VIEW=[m.x+1.5,-(m.z+2.6),-.35,-.30];}
return out})()
