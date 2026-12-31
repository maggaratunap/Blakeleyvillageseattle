(()=>{const L=level,S=L.snow,out={},V=(x,y,z)=>new L.camera.position.constructor(x,y,z);const o=S.begin(30,-40);if(!o)return 'no';for(let k=0;k<70;k++)S.roll(o,o.x+.5,o.z+.3*Math.sin(k/9),.1);S.loose.push(o);out.o=[o.x,o.z,o.r];
const h=V(o.x,o.ground+1.6,o.z+1),st=(p,on)=>S.hands({right:{at:p,on,free:true}},h,.05).right;let X=o.x+1.2,Z=o.z+1.6,g=o.ground;
const make=(r)=>{st(V(X,g+.4,Z),false);for(let k=0;k<50;k++)st(V(X-k*.06,g+.4,Z),true);const b=S.ball;const rolled=b&&[+b.r.toFixed(2),+(b.x-X).toFixed(2)];if(!b)return 'noball';b.r=r;const x=b.x,z=b.z;for(let k=0;k<40;k++)st(V(x+(o.x-x)*k/39,g+.4+k*.035,z+(o.z-z)*k/39),true);const up=b.up;st(V(o.x,g+1.8,o.z),false);return [rolled,up!==undefined,S.men.map(q=>q.balls.length)]};
out.a=make(.3);out.b=make(.2);const m=S.men[0];if(m){for(let i=0;i<6;i++){st(V(m.x+.3,g+1,m.z),false);st(V(m.x+.3,g+1,m.z),true);st(V(m.x+.3,g+1,m.z),false)}out.parts=m.parts;out.stray=S.loose.length;window.VIEW=[m.x-1.2,-(m.z+3),-.3,-.3]}
// asphalt refuses
out.lot=S.begin(31,107)===null;return out})()
