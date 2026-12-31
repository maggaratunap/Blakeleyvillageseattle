# Contact shade, worked out once: how much of its surroundings (up to 1.6 m away) blocks the light at every spot of the outside of the buildings, and of the ground around them.
# Buildings: for each 1/3 m cell of air near a surface, the shade of the nearest spot of that surface, so an open wall is always 1. Ground: a plan, four points a metre.
# Reads gi.f32 (gidump.cjs); writes site/tex/ao.webp (layers side by side), site/tex/ao_g.webp and site/data/ao.js.
import numpy as np,cv2,json,time
from numba import njit,prange
from scipy import ndimage as ndi
T0=time.time(); lap=lambda s:print(f'{time.time()-T0:5.1f}s {s}',flush=True)
S=json.load(open('scene.json')); T=np.fromfile('gi.f32','f4').reshape(-1,13); kind=T[:,12].astype(int); T=T[kind!=99,:9].reshape(-1,3,3).astype('f4')
C=1/3; LO=np.array([-76,-3.0,-62.]); N=(np.array([98+76,14,86+62])/C).round().astype(int); N[0]=(N[0]+3)//4*4; R=1.6 # box of the village
from scipy import ndimage as _nd
_e=S['ext']; _g=np.fromfile('gi_ground.f32','f4').reshape(round(_e[3]-_e[1])+1,-1)
def ground(x,y): return _nd.map_coordinates(_g,[_e[3]-np.asarray(y),np.asarray(x)-_e[0]],order=1,mode='nearest')+12
# the ground belongs to what blocks light: two triangles a metre
x0,y0,x1,y1=S['ext']; gx=np.arange(LO[0]-3,LO[0]+N[0]*C+3.5); gz=np.arange(LO[2]-3,LO[2]+N[2]*C+3.5); GX,GZ=np.meshgrid(gx,gz); GH=ground(GX.ravel(),-GZ.ravel()).reshape(GX.shape)-12
P=np.dstack([GX,GH,GZ]).astype('f4'); g=np.concatenate([np.stack([P[:-1,:-1],P[1:,:-1],P[1:,1:]],2).reshape(-1,3,3),np.stack([P[:-1,:-1],P[1:,1:],P[:-1,1:]],2).reshape(-1,3,3)])
hi=LO+N*C+3; lo=LO-3; A=T[((T.max(1)>lo)&(T.min(1)<hi)).all(1)]; e=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]); A=A[np.linalg.norm(e,axis=1)>2e-5]; NB=len(A); A=np.concatenate([A,g]).astype('f4'); lap(f'{NB} triangles of buildings, {len(g)} of ground')
G=.5; NG=np.ceil((hi-lo)/G).astype(int)
@njit(cache=True)
def put(A,lo,NG,start,items,count): # which triangles touch each half-metre cell
    cnt=np.zeros(NG[0]*NG[1]*NG[2]+1,np.int64)
    for t in range(A.shape[0]):
        a=np.zeros(3,np.int64);b=np.zeros(3,np.int64)
        for k in range(3): a[k]=max(0,int((min(A[t,0,k],A[t,1,k],A[t,2,k])-lo[k]-.01)/G));b[k]=min(NG[k]-1,int((max(A[t,0,k],A[t,1,k],A[t,2,k])-lo[k]+.01)/G))
        u=A[t,1]-A[t,0];v=A[t,2]-A[t,0];n0=u[1]*v[2]-u[2]*v[1];n1=u[2]*v[0]-u[0]*v[2];n2=u[0]*v[1]-u[1]*v[0];rr=(abs(n0)+abs(n1)+abs(n2))*G*.52;d=n0*(A[t,0,0]-lo[0])+n1*(A[t,0,1]-lo[1])+n2*(A[t,0,2]-lo[2])
        for z in range(a[2],b[2]+1):
            for y in range(a[1],b[1]+1):
                for x in range(a[0],b[0]+1):
                    if abs(n0*(x+.5)*G+n1*(y+.5)*G+n2*(z+.5)*G-d)>rr: continue
                    c=(z*NG[1]+y)*NG[0]+x;
                    if not count: items[start[c]+cnt[c]]=t
                    cnt[c]+=1
    return cnt
start=np.r_[0,np.cumsum(put(A,lo,NG,np.zeros(1,'i8'),np.zeros(1,'i4'),True)[:-1])]; items=np.zeros(start[-1],'i4'); put(A,lo,NG,start,items,False); lap(f'{len(items)} entries')
@njit(cache=True,fastmath=True)
def hit(A,lo,NG,start,items,o,d,R): # distance to the first thing along a ray, at most R
    best=R;x=int((o[0]-lo[0])/G);y=int((o[1]-lo[1])/G);z=int((o[2]-lo[2])/G);t=0.
    c=np.array([x,y,z]);st=np.zeros(3,np.int64);tm=np.zeros(3);dt=np.zeros(3)
    for k in range(3):
        if d[k]>1e-9: st[k]=1;tm[k]=(lo[k]+(c[k]+1)*G-o[k])/d[k];dt[k]=G/d[k]
        elif d[k]<-1e-9: st[k]=-1;tm[k]=(lo[k]+c[k]*G-o[k])/d[k];dt[k]=-G/d[k]
        else: tm[k]=1e9;dt[k]=1e9
    while t<best:
        if c[0]<0 or c[1]<0 or c[2]<0 or c[0]>=NG[0] or c[1]>=NG[1] or c[2]>=NG[2]: break
        q=(c[2]*NG[1]+c[1])*NG[0]+c[0]
        for i in range(start[q],start[q+1]):
            a=A[items[i]];e0=a[1,0]-a[0,0];e1=a[1,1]-a[0,1];e2=a[1,2]-a[0,2];f0=a[2,0]-a[0,0];f1=a[2,1]-a[0,1];f2=a[2,2]-a[0,2]
            p0=d[1]*f2-d[2]*f1;p1=d[2]*f0-d[0]*f2;p2=d[0]*f1-d[1]*f0;det=e0*p0+e1*p1+e2*p2
            if abs(det)<1e-12: continue
            s0=o[0]-a[0,0];s1=o[1]-a[0,1];s2=o[2]-a[0,2];u=(s0*p0+s1*p1+s2*p2)/det
            if u<0 or u>1: continue
            r0=s1*e2-s2*e1;r1=s2*e0-s0*e2;r2=s0*e1-s1*e0;v=(d[0]*r0+d[1]*r1+d[2]*r2)/det
            if v<0 or u+v>1: continue
            w=(f0*r0+f1*r1+f2*r2)/det
            if w>1e-4 and w<best: best=w
        k=0 if tm[0]<tm[1] and tm[0]<tm[2] else (1 if tm[1]<tm[2] else 2);t=tm[k];tm[k]+=dt[k];c[k]+=st[k]
    return best
@njit(cache=True,fastmath=True)
def shade(A,lo,NG,start,items,p,n,D,R): # share of light that gets in, weighted by the angle; near things count more
    a=np.array([0.,1.,0.]) if abs(n[1])<.9 else np.array([1.,0.,0.]);u=np.cross(a,n);u/=np.sqrt((u*u).sum());v=np.cross(n,u);s=0.;o=p+n*.012
    for i in range(D.shape[0]):
        d=u*D[i,0]+v*D[i,1]+n*D[i,2];h=hit(A,lo,NG,start,items,o,d,R)
        if h<R: q=1-h/R;s+=q**.8
    return 1-s/D.shape[0]
@njit(cache=True,fastmath=True)
def closest(a,p): # nearest spot of a triangle
    ab=a[1]-a[0];ac=a[2]-a[0];ap=p-a[0];d1=(ab*ap).sum();d2=(ac*ap).sum()
    if d1<=0 and d2<=0: return a[0].copy()
    bp=p-a[1];d3=(ab*bp).sum();d4=(ac*bp).sum()
    if d3>=0 and d4<=d3: return a[1].copy()
    vc=d1*d4-d3*d2
    if vc<=0 and d1>=0 and d3<=0: return a[0]+ab*(d1/(d1-d3))
    cp=p-a[2];d5=(ab*cp).sum();d6=(ac*cp).sum()
    if d6>=0 and d5<=d6: return a[2].copy()
    vb=d5*d2-d1*d6
    if vb<=0 and d2>=0 and d6<=0: return a[0]+ac*(d2/(d2-d6))
    va=d3*d6-d5*d4
    if va<=0 and d4-d3>=0 and d5-d6>=0: return a[1]+(a[2]-a[1])*((d4-d3)/((d4-d3)+(d5-d6)))
    q=1/(va+vb+vc);return a[0]+ab*(vb*q)+ac*(vc*q)
@njit(parallel=True,cache=True,fastmath=True)
def air(A,NB,lo,NG,start,items,LO,N,D,R,V):
    for z_ in prange(N[2]):
        z=np.int64(z_);p=np.zeros(3)
        for y in range(N[1]):
            for x in range(N[0]):
                p[0]=LO[0]+(x+.5)*C;p[1]=LO[1]+(y+.5)*C;p[2]=LO[2]+(z+.5)*C;best=.72**2;bt=-1;q=np.zeros(3);I=((p-lo)/G)
                for c2 in range(int(I[2]-1.45),int(I[2]+1.45)+1):
                    for c1 in range(max(0,int(I[1]-1.45)),int(I[1]+1.45)+1):
                        if c1>=NG[1]: continue
                        for c0 in range(int(I[0]-1.45),int(I[0]+1.45)+1):
                            k=(c2*NG[1]+c1)*NG[0]+c0
                            for i in range(start[k],start[k+1]):
                                t=items[i]
                                if t>=NB: continue
                                w=closest(A[t].astype(np.float64),p);d=((w-p)**2).sum()
                                if d<best: best=d;bt=t;q[:]=w
                if bt<0: continue
                a=A[bt];n=np.cross((a[1]-a[0]).astype(np.float64),(a[2]-a[0]).astype(np.float64));n/=np.sqrt((n*n).sum())
                if ((p-q)*n).sum()<0: n=-n
                V[z,y,x]=shade(A,lo,NG,start,items,q,n,D,R)
@njit(parallel=True,cache=True,fastmath=True)
def floor(A,lo,NG,start,items,P,D,R,F):
    for j_ in prange(P.shape[0]):
        j=np.int64(j_)
        for i in range(P.shape[1]):
            p=P[j,i]
            if p[0]<lo[0]+2 or p[2]<lo[2]+2 or p[0]>lo[0]+NG[0]*G-2 or p[2]>lo[2]+NG[2]*G-2: continue
            F[j,i]=shade(A,lo,NG,start,items,p,np.array([0.,1.,0.]),D,R)
nd=64; i=np.arange(nd)+.5; r=np.sqrt(i/nd); a=i*2.39996; D=np.c_[r*np.cos(a),r*np.sin(a),np.sqrt(1-r*r)] # even over the cosine
W,H=round((x1-x0)*4),round((y1-y0)*4); X,Z=np.meshgrid(x0+(np.arange(W)+.5)/4,-(y0+(np.arange(H)+.5)/4)); F=np.ones((H,W)); PF=np.dstack([X,ground(X.ravel(),-Z.ravel()).reshape(X.shape)-12+.03,Z]); lap('plan'); floor(A[:],lo,NG,start,items,PF,D,2.2,F); lap(f'ground {F.min():.2f}')
V=np.ones((N[2],N[1],N[0]),'f4'); air(A,NB,lo,NG,start,items,LO,N,D,R,V); V=np.maximum(V,ndi.median_filter(V,3)-.12); # tiny pieces of trim would leave dark specks
lap(f'air {V.min():.2f} {(V<.98).mean():.3f}')
b8=lambda a:(np.clip(a,0,1)*255).round().astype('u1'); F=cv2.GaussianBlur(F,(3,3),.6); cv2.imwrite('site/tex/ao_g.webp',b8(F[::-1]),[cv2.IMWRITE_WEBP_QUALITY,90]) # north up
COLS=6; t=V.transpose(1,0,2); t=np.concatenate([t,np.ones((-len(t)%COLS,)+t.shape[1:],'f4')]); cv2.imwrite('site/tex/ao.webp',b8(np.vstack([np.hstack(list(t[k:k+COLS])) for k in range(0,len(t),COLS)])),[cv2.IMWRITE_WEBP_QUALITY,88])
open('site/data/ao.js','w').write('// Written by ao.py: the grid of the contact shade.\nexport const AO='+json.dumps({'o':LO.tolist(),'c':C,'n':N.tolist(),'cols':COLS})+';\n'); np.save('/tmp/g/aoF.npy',F); lap('written')
