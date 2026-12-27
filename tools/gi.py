# Light bake: how much sky every half-metre cell of air can see and from where, and the light that bounces off walls, paving and grass: from the sky, from the lamps, and from the sun at every hour of one day per season.
# Each part is kept for light of strength 1, so the page can mix any weather out of them. Reads gi.f32 / gi.json (gidump.cjs), sun.json (suns.mjs), scene.json and the ground plan; writes site/tex/gi_*.webp and site/data/gi.js.
import sunlib
import numpy as np,cv2,json,math,time
from numba import njit,prange
from planes import ground
C=.5; X0,Y0,Z0=-80.,-4.5,-76.; NX,NY,NZ=424,48,368; T0=time.time(); lap=lambda s:print(f'{time.time()-T0:5.1f}s {s}',flush=True)
S=json.load(open('scene.json')); J=json.load(open('gi.json')); T=np.fromfile('gi.f32','f4').reshape(-1,13); lin=lambda a:np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4)
def tex(n): return lin(cv2.imread(f'site/tex/{n}_c.jpg')[...,::-1]/255.).mean((0,1))
MT=np.array([tex('siding'),[1]*3,[.25]*3,tex('concrete'),tex('brick'),tex('plaster'),[.6]*3,tex('shingle'),[1]*3,[1]*3])
@njit(cache=True)
def vox(T,col,wt,A,N,K,nx,ny,nz):
    for i in range(T.shape[0]):
        a=T[i,0:3];b=T[i,3:6]-a;c=T[i,6:9]-a;n=np.cross(b,c);ar=np.sqrt((n*n).sum())/2
        if ar<1e-5: continue
        n=n/(2*ar);ar*=wt[i];u=max(np.sqrt((b*b).sum()),np.sqrt((c*c).sum()));m=int(max(1,np.ceil(u/.17)));w=ar/(m*m)
        for p in range(m):
            for q in range(m-p):
                for f in range(2 if q<m-p-1 else 1):
                    s=(p+(1+f)/3)/m;t=(q+(1+f)/3)/m;x=int((a[0]+b[0]*s+c[0]*t-X0)/C);y=int((a[1]+b[1]*s+c[1]*t-Y0)/C);z=int((a[2]+b[2]*s+c[2]*t-Z0)/C)
                    if 0<=x<nx and 0<=y<ny and 0<=z<nz:
                        A[z,y,x]+=w;K[z,y,x]+=col[i]*w; g=1. if (N[z,y,x]*n).sum()>=0 else -1.;N[z,y,x]+=n*w*g
A=np.zeros((NZ,NY,NX),'f4');N=np.zeros((NZ,NY,NX,3),'f4');K=np.zeros((NZ,NY,NX,3),'f4')
col=(T[:,9:12]*MT[T[:,12].astype(int)]).astype('f4');vox(T[:,:9],col,np.where(T[:,12]==9,.35,1.).astype('f4'),A,N,K,NX,NY,NZ);K/=np.maximum(A,1e-6)[...,None];al=np.clip(1.5*A/C**2,0,1);lap('walls')
# ground: solid below the surface, coloured by the plan; stair pits stay open
m=cv2.imread('site/tex/mask.png')[...,::-1]/255.;x0,y0,x1,y1=S['ext'];xs=X0+C*(np.arange(NX)+.5);zs=Z0+C*(np.arange(NZ)+.5);XX,ZZ=np.meshgrid(xs,zs);h=ground(XX.ravel(),-ZZ.ravel()).reshape(XX.shape)-12
u=((XX-x0)/(x1-x0)*m.shape[1]).astype(int).clip(0,m.shape[1]-1);v=((y1+ZZ)/(y1-y0)*m.shape[0]).astype(int).clip(0,m.shape[0]-1);k=m[v,u]
gc=k[...,:1]*[.11,.11,.115]+k[...,1:2]*[.23,.215,.19]+k[...,2:]*[.09,.06,.04]+(1-k.sum(2,keepdims=True)).clip(0,1)*[.10,.15,.045]
for p in J['pits']:
    d0,d1=XX-p['x'][0],ZZ-p['x'][1];s=(abs(d0*p['e'][0]-d1*p['e'][1])<p['a']+.1)&(abs(d0*p['f'][0]-d1*p['f'][1])<p['b']+.1);h[s]-=1.6
ys=Y0+C*(np.arange(NY)+.5);sol=ys[None,:,None]<h[:,None,:];gn=np.dstack([-np.gradient(h,C,axis=1),np.ones_like(h),-np.gradient(h,C,axis=0)]);gn/=np.linalg.norm(gn,axis=2,keepdims=True)
top=sol&~np.roll(sol,-1,1);mix=sol&(al<.5);al[sol]=1;N[mix]=np.broadcast_to(gn[:,None],N.shape)[mix];K[mix]=np.broadcast_to(gc[:,None].astype('f4'),K.shape)[mix];N/=np.maximum(np.linalg.norm(N,axis=3,keepdims=True),1e-6);wall=al.copy()
# plants: bare crowns let most light through, evergreens and shrubs little
def ell(x,y,z,rx,ry,a,c):
    i0,i1=int((x-rx-X0)/C),int((x+rx-X0)/C)+1;j0,j1=int((y-ry-Y0)/C),int((y+ry-Y0)/C)+1;k0,k1=int((z-rx-Z0)/C),int((z+rx-Z0)/C)+1
    i0,j0,k0=max(i0,0),max(j0,0),max(k0,0)
    if i0>=min(i1,NX) or j0>=min(j1,NY) or k0>=min(k1,NZ): return
    s=np.s_[k0:k1,j0:j1,i0:i1];d=((xs[i0:i1]-x)/rx)[None,None]**2+((ys[j0:j1]-y)/ry)[None,:,None]**2+((zs[k0:k1]-z)/rx)[:,None,None]**2;q=(d<1)&(al[s]<a);al[s]=np.where(q,a,al[s]);K[s]=np.where(q[...,None],np.array(c,'f4'),K[s]);N[s]=np.where(q[...,None],0,N[s])
for t in S['trees']:
    x,y,H,r,b,pen=t[:6];g=float(ground([x],[y])[0])-12;ev=pen<.3;ell(x,g+H*(.58 if not ev else .55),-y,r*1.05,H*(.42 if not ev else .45),.14 if ev else .022,(.05,.08,.03) if ev else (.16,.14,.12))
for q in S['shrubs']: s=max(.6,q[2]*.5); ell(q[0],float(ground([q[0]],[q[1]])[0])-12+.4,-q[1],s,s,.45,(.09,.13,.04))
for q in S['beds']: ell(q[0],float(ground([q[0]],[q[1]])[0])-12+.3,-q[1],q[2]*.7,q[2]*.7,.45,(.09,.13,.04))
for x,y,th,L,tp in S['cars']: ell(x,float(ground([x],[y])[0])-12+.7,-y,1.5,.8,.8,(.25,.25,.26))
lap('ground and plants')
@njit(parallel=True,cache=True,fastmath=True)
def march(al,Ep,Em,N,K,L,sky,w0,w1,w2,sg,s1,s2):
    # L[a,b,c,ch]: light arriving from direction w. Slices are walked from the source side; each reads the slice before it, shifted by the slope.
    na,nb,ncc=al.shape;i1=int(np.floor(s1));i2=int(np.floor(s2));f1=s1-i1;f2=s2-i2;nc=L.shape[3];W=np.array([(1-f1)*(1-f2),f1*(1-f2),(1-f1)*f2,f1*f2],dtype=np.float32)
    for q in range(na):
        a=na-1-q if sg>0 else q;a1=a+sg
        for b in prange(nb):
            r=np.zeros(4,np.float32)
            for c in range(ncc):
                r[:]=0
                for e in range(4):
                    we=W[e]
                    if we<1e-4: continue
                    b1=np.int64(b)+i1+(e&1);c1=c+i2+(e>>1)
                    if a1<0 or a1>=na or b1<0 or b1>=nb or c1<0 or c1>=ncc:
                        for ch in range(nc): r[ch]+=we*sky[ch]
                        continue
                    t=al[a1,b1,c1]
                    if t<1:
                        for ch in range(nc): r[ch]+=we*(1-t)*L[a1,b1,c1,ch]
                    if t>0 and nc>1:
                        g=N[a1,b1,c1,0]*w0+N[a1,b1,c1,1]*w1+N[a1,b1,c1,2]*w2
                        for ch in range(1,nc): r[ch]+=we*t*K[a1,b1,c1,ch-1]*(Ep[a1,b1,c1,ch-1] if g<0 else Em[a1,b1,c1,ch-1])
                for ch in range(nc): L[a,b,c,ch]=r[ch]
def sweep(w,al,Ep,Em,N,K,sky,L):
    d=(w[2],w[1],w[0]);ax=int(np.argmax(np.abs(d)));P=(ax,(ax+1)%3,(ax+2)%3);tr=lambda F:F.transpose(*P,3) if F.shape[0]>1 else F
    march(al.transpose(P),tr(Ep),tr(Em),tr(N),tr(K),tr(L),np.array(sky,'f4'),*w,1 if d[ax]>0 else -1,d[P[1]]/abs(d[ax]),d[P[2]]/abs(d[ax]))
@njit(parallel=True,cache=True,fastmath=True)
def add(V,L,w):
    for z in prange(V.shape[0]):
        for y in range(V.shape[1]):
            for x in range(V.shape[2]):
                l=L[z,y,x,0];V[z,y,x,0]+=l;V[z,y,x,1]+=l*w[0];V[z,y,x,2]+=l*w[1];V[z,y,x,3]+=l*w[2]
nd=72;i=np.arange(nd)+.5;ph=np.arccos(1-2*i/nd);tt=np.pi*(1+5**.5)*i;DIR=np.c_[np.sin(ph)*np.cos(tt),np.cos(ph),np.sin(ph)*np.sin(tt)].astype('f4')
E0=np.zeros((1,1,1,3),'f4');L1=np.zeros((NZ,NY,NX,1),'f4');V=np.zeros((NZ,NY,NX,4),'f4')
for w in DIR: sweep(tuple(map(float,w)),al,E0,E0,N,K,(float(min(1,max(0,w[1]*8+.5))),0.,0.,0.),L1);add(V,L1,w)
V/=nd;lap('sky')
# cells that open air reaches; everything else (rooms, walls, soil) borrows from its open neighbours so surfaces never pick up a dark inside
from scipy import ndimage as ndi
lb,_=ndi.label(wall<.55);op=lb==lb[5,NY-2,5];lap(f'open air {op.mean():.2f}')
def fill(F,it=4):
    F=np.where(op[...,None],F,0).astype('f4');w=op.astype('f4')
    for _ in range(it):
        a=ndi.uniform_filter(w,3);G=np.stack([ndi.uniform_filter(F[...,c],3) for c in range(F.shape[3])],-1)/np.maximum(a,1e-5)[...,None];n=(w==0)&(a>1e-4);F[n]=G[n];w[n]=1
    return F
VF=fill(V)
@njit(parallel=True,cache=True,fastmath=True)
def surf(V,B,L,N,al,sd,sun,S,Ep,Em): # irradiance on both sides of every surface cell
    nz,ny,nx=al.shape
    for z_ in prange(1,nz-1):
        z=np.int64(z_)
        for y in range(1,ny-1):
            for x in range(1,nx-1):
                if al[z,y,x]<=.01: continue
                n=N[z,y,x];leaf=abs(n[0])+abs(n[1])+abs(n[2])<.1
                for s in range(2):
                    g=1. if s==0 else -1.;dx=int(round(n[0]*g*1.25));dy=int(round(n[1]*g*1.25));dz=int(round(n[2]*g*1.25));a=min(max(x+dx,0),nx-1);b=min(max(y+dy,0),ny-1);c=min(max(z+dz,0),nz-1);v=V[c,b,a];k=(n[0]*sd[0]+n[1]*sd[1]+n[2]*sd[2])*g
                    if leaf: k=.35
                    o=max(0.,v[0]+2*g*(v[1]*n[0]+v[2]*n[1]+v[3]*n[2]));q=max(0.,k)*L[c,b,a,0]
                    for ch in range(3):
                        e=sun[ch]*q/np.pi+S[ch]*o+B[c,b,a,ch]
                        if s==0: Ep[z,y,x,ch]=e
                        else: Em[z,y,x,ch]=e
out={}
def atlas(n,im,q): cv2.imwrite(f'site/tex/{n}.webp',im[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,q])
def tile(F): F=F.transpose(1,0,2,3);return np.vstack([np.hstack(list(F[r*8:r*8+8])) for r in range(6)])
b8=lambda a:(a.clip(0,1)*255).round().astype('u1');atlas('gi_dir',tile(b8(VF[...,1:]*1.6+.5)),92);v0=tile(b8(VF[...,:1]));atlas('gi_sky',np.repeat(v0,3,2),92)
@njit(parallel=True,cache=True)
def lamp(B,al,P,op):
    for z_ in prange(B.shape[0]):
        z=np.int64(z_)
        for y in range(B.shape[1]):
            for x in range(B.shape[2]):
                for i in range(P.shape[0]):
                    dx=P[i,0]-(X0+C*(x+.5));dy=P[i,1]-(Y0+C*(y+.5));dz=P[i,2]-(Z0+C*(z+.5));d2=dx*dx+dy*dy+dz*dz
                    if d2>90: continue
                    d=np.sqrt(d2);m=int(d/.35);t=1.
                    for s in range(2,m-1):
                        f=s/m;t*=1-al[int((dz*f)/C+z+.5),min(B.shape[1]-1,max(0,int((dy*f)/C+y+.5))),int((dx*f)/C+x+.5)]
                        if t<.02: break
                    g=.16*t/(d2+.35)*max(0.,1-d2/90)
                    B[z,y,x,0]+=g;B[z,y,x,1]+=g*.60;B[z,y,x,2]+=g*.27
def gray(n,F,q): t=F.transpose(1,0,2);cv2.imwrite(f'site/tex/{n}.webp',cv2.merge([np.vstack([np.hstack(list(t[r*8:r*8+8])) for r in range(6)])]*3),[cv2.IMWRITE_WEBP_QUALITY,q])
# light of an even white sky, bounced
L4=np.zeros((NZ,NY,NX,4),'f4');B=np.zeros((NZ,NY,NX,3),'f4');Ep=np.zeros_like(B);Em=np.zeros_like(B);one=np.ones(3)
for it in range(2):
    surf(VF,B,L1*0,N,al,(0.,1.,0.),one*0,one,Ep,Em);B2=np.zeros_like(B);D=DIR if it else DIR[::2]
    for w in D: sweep(tuple(map(float,w)),al,Ep,Em,N,K,(0.,*(np.array([.12,.13,.08])*(w[1]<0)).tolist()),L4);B2+=L4[...,1:]
    B=fill(B2/len(D))
q=float(np.quantile(B[op],.9995));out['sky']=round(q,4);atlas('gi_b',tile(b8(np.sqrt(np.maximum(B,0)/q))),88);lap(f'sky bounce {q:.3f}')
# lamps: a warm glow where the lamp can be seen; the colour is always the same, so one channel is enough
G0=np.zeros((NZ,NY,NX,3),'f4');L_=np.array(J['lamps'],'f4');L_=L_[(L_[:,0]>X0+10)&(L_[:,0]<X0+NX*C-10)&(L_[:,2]>Z0+10)&(L_[:,2]<Z0+NZ*C-10)];lamp(G0,wall,L_,op);F=fill(G0)[...,0];q=float(np.quantile(F[op],.9995));out['lamp']=round(q,4);gray('gi_l',b8(np.sqrt(np.maximum(F,0)/q)),88);lap('lamps');del L4,Ep,Em,B2,G0
# the sun, hour by hour, a dozen hours at a time
SUN=json.load(open('sun.json'));H=[(s,h,el,az) for s in SUN for h,el,az in SUN[s]];Kg=(K@np.array([.3,.6,.1],'f4')).astype('f4');out['sun']={s:{} for s in SUN}
for p in range(0,len(H),12):
    P=H[p:p+12];n=len(P);S_=np.zeros((2,NZ,NY,NX,n),'f4');E=np.zeros_like(S_);B=np.zeros((NZ,NY,NX,n),'f4');L=np.zeros_like(B)
    for i,(s,h,el,az) in enumerate(P): e,a=math.radians(el),math.radians(az);sd=(math.sin(a)*math.cos(e),math.sin(e),-math.cos(a)*math.cos(e));sweep(sd,al,E0,E0,N,K,(1.,0.,0.,0.),L1);sunlib.direct(S_,L1,N,al,np.array(sd,'f4'),i,True)
    for it in range(2):
        sunlib.surf(S_,B,N,al,E);B[:]=0;D=DIR if it else DIR[::2]
        for w in D: sunlib.sweep(tuple(map(float,w)),al,E[0],E[1],N,Kg,(0.,)*n,L);sunlib.add(B,L,1./len(D))
        if it==0: B=fill(B)
    for i,(s,h,el,az) in enumerate(P): F=fill(B[...,i:i+1])[...,0];q=max(1e-4,float(np.quantile(F[op],.9995)));out['sun'][s][h]=round(q,5);gray(f'gi_{s}_{h}',b8(np.sqrt(np.maximum(F,0)/q)),80)
    lap(f'sun {P[0][:2]} to {P[-1][:2]}')
open('site/data/gi.js','w').write('// Written by gi.py: grid of the light bake and the scale of each of its pictures.\nexport const GI='+json.dumps({'o':[X0,Y0,Z0],'c':C,'n':[NX,NY,NZ],**out},separators=(',',':'))+';\n')
