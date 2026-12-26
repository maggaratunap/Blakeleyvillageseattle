# Indoor materials for the flats: loop carpet, vinyl tile, orange-peel paint, bath tile, cloth (made here) and oak veneer (Poly Haven, CC0).
import numpy as np,cv2
rg=np.random.default_rng(11);O='site/tex/i_';N=1024
g=lambda s,a=1.:(lambda x:(x-x.mean())/x.std()*a)(cv2.GaussianBlur(np.pad(rg.normal(0,1,(N,N)).astype('f4'),64,mode='wrap'),(0,0),s)[64:-64,64:-64])
def nrm(h,k): gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;n=np.dstack([-gx,gy,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True);return ((n*.5+.5)*255).astype('u1')
def out(n,c,h,k,size=N):
    r=lambda a:cv2.resize(a,(size,size),interpolation=cv2.INTER_AREA) if size!=N else a
    cv2.imwrite(O+n+'_c.jpg',r((np.clip(c,0,1)[...,::-1]*255).astype('u1')),[1,85]);cv2.imwrite(O+n+'_n.jpg',r(nrm(h,k)[...,::-1]),[1,86])
one=lambda v,t=(1,1,1):np.dstack([v*t[0],v*t[1],v*t[2]])
# carpet, 0.8 m: tufts on a jittered grid
M=160;y,x=np.mgrid[:M,:M];p=np.stack([(x+.5+rg.uniform(-.35,.35,(M,M)))*N/M,(y+.5+rg.uniform(-.35,.35,(M,M)))*N/M],-1);h=np.zeros((N,N),'f4');c=np.zeros((N,N),'f4');Y,X=np.mgrid[-5:6,-5:6]
tone=rg.normal(0,.07,(M,M));fleck=rg.random((M,M))<.10
for j in range(M):
    for i in range(M):
        cx,cy=p[j,i];a=rg.uniform(0,3.14);u=X*np.cos(a)+Y*np.sin(a);v=-X*np.sin(a)+Y*np.cos(a);b=np.clip(1-(u/4.6)**2-(v/3.2)**2,0,1);ys=(int(cy)+Y)%N;xs=(int(cx)+X)%N;m=b>h[ys,xs];h[ys[m],xs[m]]=b[m];c[ys[m],xs[m]]=tone[j,i]-(.16 if fleck[j,i] else 0)
v=.60+.24*np.sqrt(h)+c+g(40,.012);out('carpet',one(v),h+g(1,.05),1.5)
# vinyl composition tile, 1.22 m = 4 x 4 one-foot tiles with chips
y,x=np.mgrid[:N,:N];q=N//4;t=rg.normal(0,.012,(4,4))[y//q,x//q];s=g(3);s2=g(5);v=.86+t-.07*(s>1.35)+.05*(s2>1.6)+g(1,.006);j=((x%q<2)|(y%q<2)).astype('f4');out('vinyl',one(v-.20*j,(1,.985,.95)),-j*1.5+g(30,.6),.25)
# orange-peel paint, 0.9 m
h=np.clip(g(4),-.4,2)+.4*g(9);out('wall',one(.955+g(60,.006)+.004*h),h,.16,768)
# glazed 4 1/4 inch bath tile, 0.88 m = 8 x 8
q=N//8;d=np.minimum(np.minimum(x%q,q-1-x%q),np.minimum(y%q,q-1-y%q)).astype('f4');t=rg.normal(0,.008,(8,8))[y//q,x//q];gr=np.clip(1-d/2.2,0,1);out('tile',one(.94+t-.20*gr),np.clip(d/7,0,1)*3+g(40,.8),.5,768)
# plain weave, 0.25 m
f=N/64;w=np.maximum(np.abs(np.sin(np.pi*x/f)),np.abs(np.sin(np.pi*y/f)));o=((x//f+y//f)%2);h=np.where(o>0,np.abs(np.sin(np.pi*x/f)),np.abs(np.sin(np.pi*y/f)));out('cloth',one(.80+.14*h+g(2,.02)),h.astype('f4'),1.2,512)
for k,s in(('Diffuse','c'),('nor_gl','n')): cv2.imwrite(O+f'oak_{s}.jpg',cv2.imread(f'/home/user/ph/tex/oak_veneer_01/{k}.jpg'),[1,84])
