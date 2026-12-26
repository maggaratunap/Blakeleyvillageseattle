# Community center materials, drawn to look like the ones in photos of the room: patterned carpet (1.44 m) and knotty wood boards (1.12 m, grain along x).
import numpy as np,cv2
rg=np.random.default_rng(4);O='site/tex/i_';N=1024
g=lambda sx,sy,a=1.,n=N:(lambda x:(x-x.mean())/x.std()*a)(cv2.GaussianBlur(np.pad(rg.normal(0,1,(n,n)).astype('f4'),128,mode='wrap'),(0,0),sigmaX=sx,sigmaY=sy)[128:-128,128:-128])
def out(n,c,h,k,q=88): gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;m=np.dstack([-gx,gy,np.ones_like(h)]);m/=np.linalg.norm(m,axis=2,keepdims=True);cv2.imwrite(O+n+'_c.jpg',(np.clip(c,0,1)[...,::-1]*255).astype('u1'),[1,q]);cv2.imwrite(O+n+'_n.jpg',((m*.5+.5)*255).astype('u1')[...,::-1],[1,86])
# carpet: mottled charcoal ground, blocks of thin slanted pale strokes, each row shifted, with a few short strokes in the gaps
m=np.zeros((N,N),'f4');px=N/1.44
def stroke(x,y0,y1,w,v):
    sl=(y1-y0)*.13;P=np.array([[x+sl,y0],[x+sl+w,y0],[x+w,y1],[x,y1]])
    for dx in(-N,0,N):
        for dy in(-N,0,N): cv2.fillPoly(m,[((P*px+[dx,dy])*8).round().astype('i4')],v,cv2.LINE_AA,3)
for r in range(12):
    for k in range(5):
        x=k*.288+r*.12;y=r*.12
        for j in range(10): stroke(x+j*.0145+rg.uniform(-.001,.001),y+rg.uniform(0,.008),y+.112+rg.uniform(-.006,.006),.0042,rg.uniform(.75,1))
        for j in range(10):
            if rg.random()<.62: a=rg.choice([.0,.035,.075]);stroke(x+.147+j*.0145,y+a,y+a+rg.uniform(.02,.042),.0042,rg.uniform(.45,.85))
m=cv2.GaussianBlur(m,(0,0),.7);tuft=np.abs(np.sin(np.arange(N)*np.pi*180/N))[None]*np.abs(np.sin(np.arange(N)*np.pi*256/N))[:,None];n=g(1.2,1.2,.06)+g(14,8,.07)
A=np.array([.275,.27,.25]);B=np.array([.50,.50,.43]);c=(A+(B-A)*m[...,None])*(1+n[...,None])*(.80+.32*tuft[...,None]);out('patt',c,(tuft*1.2+m*.8+n*2).astype('f4'),.7,90)
# boards: 8 across, two or three lengths, streaky grain, dark oval knots
H=N//8;c=np.zeros((N,N,3),'f4');h=np.zeros((N,N),'f4');fine=g(70,1.0);mid=g(130,5);Y,X=np.mgrid[:N,:N]
kd=np.zeros((N,N),'f4');bend=np.zeros((N,N),'f4')
for b in range(8):
    for _ in range(rg.integers(1,4)):
        cx,cy=rg.uniform(0,N),b*H+rg.uniform(.2,.8)*H;rx,ry=rg.uniform(7,17),rg.uniform(4,9);dx=(X-cx+N/2)%N-N/2;dy=Y-cy;d=np.sqrt((dx/rx)**2+(dy/ry)**2);kd=np.maximum(kd,np.clip(1.35-d,0,1)*(Y//H==b));bend+=np.exp(-(dx/(rx*4.5))**2-(dy/(ry*3))**2)*(Y//H==b)*.9
base=np.array([.64,.48,.295])
v=1+rg.normal(0,.055,8)[Y//H]+fine*.035+mid*.03-.10*np.clip(np.sin((Y%H)/H*17+mid*1.3+bend*5+(Y//H)*2),0,1)**3
c=base*v[...,None]*(1-np.array([.62,.74,.80])*np.clip(kd*1.3,0,1)[...,None])*(1-.16*np.clip(bend,0,1)[...,None]);e=np.minimum(Y%H,H-1-Y%H);gr=np.clip(1-e/2.4,0,1);c*=(1-.62*gr)[...,None];out('pine',c,(-gr*3+fine*.12-kd*.3).astype('f4'),.6,90)

# laundry floor: dark plum rubber with raised rounded studs (.6 m)
P=N//24;yy,xx=np.mgrid[:N,:N];u=np.abs((xx+(yy//P%2)*0)%P-P/2+.5)/(P/2);v=np.abs(yy%P-P/2+.5)/(P/2);d=(u**4+v**4)**.25;h=np.clip((.80-d)*7,0,1);w=g(60,60,.05)+g(1.5,1.5,.025);c=np.array([.36,.265,.275])*(.74+.30*h[...,None])*(1+w[...,None]);out('stud',c,h.astype('f4')*3,.8,88)
