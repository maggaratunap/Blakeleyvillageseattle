# Light for the rooms, in 16 cm cells that follow each building part: sky and sun through the windows, light bouncing between walls, floors and furniture, lamps.
# Each source is kept on its own for light of strength 1 (an even sky; the lamps that burn all day; all lamps; the sun at every hour of one day per season), so the page can mix any hour and weather.
# rooms.py <part>...: reads rd/<part>.f32 / .json (roomdump.cjs) and sun.json; writes site/tex/r_<part>_<source>_l|d.webp, r_<part>_<season>.webp and rd/<part>.out.json. rooms.py join: writes site/data/room.js.
import numpy as np,cv2,json,math,time,sys,glob,os
from numba import njit,prange
from planes import ground
from scipy import ndimage as ndi
C=.16;T0=time.time();lap=lambda s:print(f'{time.time()-T0:5.1f}s {s}',flush=True)
if sys.argv[1]=='join':
    D={os.path.basename(q)[:-9]:json.load(open(q)) for q in sorted(glob.glob('rd/*.out.json'))};open('site/data/room.js','w').write('// Written by rooms.py: grids of the light in the rooms, one per building part.\nexport const ROOM='+json.dumps(D,separators=(',',':'))+';\n');print(len(D));sys.exit()
lin=lambda a:np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4)
tex=lambda n:lin(cv2.imread(f'site/tex/{n}_c.jpg')[...,::-1]/255.).mean((0,1))
MT=np.array([tex('siding'),[1]*3,[.25]*3,tex('concrete'),tex('brick'),tex('plaster'),[.6]*3,tex('shingle'),[1]*3,tex('i_wall'),tex('i_carpet'),tex('i_vinyl'),tex('i_oak'),tex('i_tile'),tex('i_cloth')]+[[1]*3]*2+[[.9]*3,[.5]*3]+[[.8]*3]*2+[[.5]*3]*2+[tex('i_pine'),tex('i_patt'),[.6]*3,tex('i_stud')])
@njit(cache=True)
def vox(T,col,A,N,K):
    nz,ny,nx=A.shape
    for i in range(T.shape[0]):
        a=T[i,0:3];b=T[i,3:6]-a;c=T[i,6:9]-a;n=np.cross(b,c);ar=np.sqrt((n*n).sum())/2
        if ar<1e-7: continue
        n=n/(2*ar);u=max(np.sqrt((b*b).sum()),np.sqrt((c*c).sum()));m=int(max(1,np.ceil(u/.055)));w=ar/(m*m)
        for p in range(m):
            for q in range(m-p):
                for f in range(2 if q<m-p-1 else 1):
                    s=(p+(1+f)/3)/m;t=(q+(1+f)/3)/m;x=int(np.floor((a[0]+b[0]*s+c[0]*t)/C));y=int(np.floor((a[1]+b[1]*s+c[1]*t)/C));z=int(np.floor((a[2]+b[2]*s+c[2]*t)/C))
                    if 0<=x<nx and 0<=y<ny and 0<=z<nz:
                        A[z,y,x]+=w;K[z,y,x]+=col[i]*w;g=1. if (N[z,y,x]*n).sum()>=0 else -1.;N[z,y,x]+=n*w*g
src=open('gi.py').read();i=src.index('@njit(parallel=True,cache=True,fastmath=True)\ndef march');j=src.index('@njit(parallel=True,cache=True,fastmath=True)\ndef add(');open('marchlib.py','w').write('# Copied from gi.py by rooms.py: the light walker both bakes share.\nimport numpy as np\nfrom numba import njit,prange\n'+src[i:j]);from marchlib import sweep
@njit(parallel=True,cache=True,fastmath=True)
def add(V,M,L,w):
    for z in prange(V.shape[0]):
        for y in range(V.shape[1]):
            for x in range(V.shape[2]):
                r,g,b=L[z,y,x,1],L[z,y,x,2],L[z,y,x,3];l=.3*r+.6*g+.1*b;V[z,y,x,0]+=r;V[z,y,x,1]+=g;V[z,y,x,2]+=b
                for c in range(3): M[z,y,x,c]+=l*w[c]
@njit(parallel=True,cache=True,fastmath=True)
def surf(B,M,L,N,al,sd,sun,Ep,Em):
    nz,ny,nx=al.shape
    for z_ in prange(1,nz-1):
        z=np.int64(z_)
        for y in range(1,ny-1):
            for x in range(1,nx-1):
                if al[z,y,x]<=.01: continue
                n=N[z,y,x]
                for s in range(2):
                    g=1. if s==0 else -1.;a=x+int(round(n[0]*g*1.25));b=y+int(round(n[1]*g*1.25));c=z+int(round(n[2]*g*1.25));a=min(max(a,0),nx-1);b=min(max(b,0),ny-1);c=min(max(c,0),nz-1);k=(n[0]*sd[0]+n[1]*sd[1]+n[2]*sd[2])*g
                    v=B[c,b,a];l=.3*v[0]+.6*v[1]+.1*v[2]+1e-9;d=max(0.,1+2*g*(M[c,b,a,0]*n[0]+M[c,b,a,1]*n[1]+M[c,b,a,2]*n[2])/l);q=max(0.,k)*L[c,b,a,0]/np.pi
                    for ch in range(3):
                        E=sun[ch]*q+v[ch]*d
                        if s==0: Ep[z,y,x,ch]=E
                        else: Em[z,y,x,ch]=E
@njit(parallel=True,cache=True)
def lamps(B,M,al,P,day):
    nz,ny,nx=al.shape
    for z_ in prange(nz):
        z=np.int64(z_)
        for y in range(ny):
            for x in range(nx):
                for i in range(P.shape[0]):
                    if day and P[i,4]<.5: continue
                    dx=P[i,0]-C*(x+.5);dy=P[i,1]-C*(y+.5);dz=P[i,2]-C*(z+.5);d2=dx*dx+dy*dy+dz*dz
                    if d2>36 or abs(dy)>2.6: continue
                    d=np.sqrt(d2)+1e-6;m=int(d/(C*.8));t=1.
                    for s in range(1,m-1):
                        f=s/m;t*=1-al[min(nz-1,max(0,int((dz*f)/C+z+.5))),min(ny-1,max(0,int((dy*f)/C+y+.5))),min(nx-1,max(0,int((dx*f)/C+x+.5)))]
                        if t<.02: break
                    g=.045*P[i,3]*t/(d2+.12);B[z,y,x,0]+=g;B[z,y,x,1]+=g*.80;B[z,y,x,2]+=g*.56;l=g*.836;M[z,y,x,0]+=l*dx/d;M[z,y,x,1]+=l*dy/d;M[z,y,x,2]+=l*dz/d
nd=64;i=np.arange(nd)+.5;ph=np.arccos(1-2*i/nd);tt=np.pi*(1+5**.5)*i;DIR=np.c_[np.sin(ph)*np.cos(tt),np.cos(ph),np.sin(ph)*np.sin(tt)].astype('f4')
import sunlib
SUN=json.load(open('sun.json'));HRS=[(a,h,el,az) for a in SUN for h,el,az in SUN[a]]
for key in sys.argv[1:]:
    def loc(P): w=np.c_[P[:,0]-o[0],-P[:,2]-o[1]];return np.c_[w@e-A0,P[:,1]-Y0,w@f-V0]
    J=json.load(open(f'rd/{key}.json'));o,e,f=(np.array(J[k]) for k in 'oef');T=np.fromfile(f'rd/{key}.f32','f4').reshape(-1,15);FT=np.array(J['foot']);AR=np.array(J['air']);A0=FT[:,0].min()-1.6;V0=FT[:,2].min()-2.6;Y0=AR[:,4].min()-.8;n8=lambda v:int(math.ceil(v/C));NX,NZ=n8(FT[:,1].max()+1.6-A0),n8(FT[:,3].max()+2.6-V0);NY=(n8(AR[:,5].max()+.9-Y0)+7)//8*8
    G=np.hstack([loc(T[:,i:i+3]) for i in(0,3,6)]).astype('f4');m=T[:,12].astype(int);K0=T[:,9:12]*MT[m];im=lin(cv2.imread('site/tex/furn_c.webp')[...,::-1]/255.);h_,w_=im.shape[:2];q=m==22;K0[q]=im[((1-T[q,14])*h_).astype(int).clip(0,h_-1),(T[q,13]*w_).astype(int).clip(0,w_-1)]*T[q,9:12]
    A=np.zeros((NZ,NY,NX),'f4');N=np.zeros((NZ,NY,NX,3),'f4');K=np.zeros((NZ,NY,NX,3),'f4');keep=(m!=17)|(np.arange(len(m))%4==0);ab,ac=G[:,3:6]-G[:,:3],G[:,6:9]-G[:,:3];thin=np.linalg.norm(np.cross(ab,ac),axis=1)/np.maximum(1e-6,np.max([np.linalg.norm(v,axis=1) for v in(ab,ac,ab-ac)],axis=0));keep&=~((m==1)&(thin<.07)&(np.arange(len(m))%6>0));vox(G[keep],K0[keep].astype('f4'),A,N,K); # blinds and thin window bars let most daylight past
    K/=np.maximum(A,1e-7)[...,None];al=np.clip(1.25*A/C**2,0,1)
    xs=A0+C*(np.arange(NX)+.5);zs=V0+C*(np.arange(NZ)+.5);ys=Y0+C*(np.arange(NY)+.5);XX,ZZ=np.meshgrid(xs,zs);h=ground(o[0]+XX.ravel()*e[0]+ZZ.ravel()*f[0],o[1]+XX.ravel()*e[1]+ZZ.ravel()*f[1]).reshape(XX.shape)-12
    foot=sum((XX>a)&(XX<b)&(ZZ>c)&(ZZ<d) for a,b,c,d in J['foot'])>0;h=np.where(foot,-9,h)
    for p in J['pits']:
        c=np.array([p['x'][0]-o[0],-p['x'][1]-o[1]]);s=(abs(XX-c@e)<p['a']+.05)&(abs(ZZ-c@f)<p['b']+.05);h[s]-=1.6
    sol=ys[None,:,None]<h[:,None,:];mix=sol&(al<.5);al[sol]=1;N[mix]=(0,1,0);K[mix]=(.11,.13,.06);N/=np.maximum(np.linalg.norm(N,axis=3,keepdims=True),1e-6)
    E=.1;room=np.zeros(al.shape,bool)
    for a,b,c,d,y0,y1 in J['air']: room|=((ZZ>c-E)&(ZZ<d+E)&(XX>a-E)&(XX<b+E))[:,None,:]&((ys>y0-E)&(ys<y1+E))[None,:,None]
    dead=foot[:,None,:]&~room;K[dead&(al<.25)]=.02;al[dead]=1 # attic and floor voids
    lap(f'cells, {len(T)} triangles')
    wall=al.copy();op=wall<.45;rm=foot[:,None,:]&room;inn=op&rm;P=np.array(J['lamps'],'f4');P=np.c_[loc(P[:,:3]),P[:,3:]].astype('f4')
    def fill(F0): # rooms first, so walls never borrow light from outside
        F=np.where((op&rm)[...,None],F0,0).astype('f4');w=(op&rm).astype('f4')
        for i in range(6):
            if i==3: F=np.where((op&~rm)[...,None],F0,F);w=np.maximum(w,op&~rm)
            a=ndi.uniform_filter(w,3);G=np.stack([ndi.uniform_filter(F[...,c],3) for c in range(F.shape[3])],-1)/np.maximum(a,1e-5)[...,None];n=(w==0)&(a>1e-4);F[n]=G[n];w[n]=1
        return F
    def tile(F): F=F.transpose(1,0,2,3);return np.vstack([np.hstack(list(F[r*8:r*8+8])) for r in range(NY//8)])
    b8=lambda a:(a.clip(0,1)*255).round().astype('u1')
    out={};L1=np.zeros((NZ,NY,NX,1),'f4');L4=np.zeros((NZ,NY,NX,4),'f4');E0=np.zeros((1,1,1,3),'f4');one=np.ones(3);none=np.zeros(3)
    for k in('sky','day','eve'):
        Sk=one*(k=='sky');Gd=np.array([.11,.12,.075])*Sk*.75;LB=np.zeros((NZ,NY,NX,3),'f4');LM=np.zeros_like(LB);Ep=np.zeros_like(LB);Em=np.zeros_like(LB)
        if k!='sky': lamps(LB,LM,wall,P,k=='day')
        for it in range(6):
            B=np.zeros_like(LB);M=np.zeros_like(LB)
            for w in DIR: up=float(np.clip(.3+w[1]*1.5,0,1));c=Sk*up if w[1]>0 else Gd+Sk*.10*max(0,1+w[1]*4);sweep(tuple(map(float,w)),al,Ep,Em,N,K,(0.,*map(float,c)),L4);add(B,M,L4,w)
            B=B/nd+LB;M=M/nd+LM
            if it<5: surf(B,M,L1,N,al,np.array((0,1,0),'f4'),none,Ep,Em)
        l=B@np.array([.3,.6,.1],'f4');R=M/np.maximum(l,1e-6)[...,None];B=np.maximum(fill(B),0);R=fill(R);s=max(1e-4,float(np.quantile(B[inn],.992)));out[k]=round(s,5)
        cv2.imwrite(f'site/tex/r_{key}_{k}_l.webp',tile(b8(np.sqrt(B/np.maximum(B.max(3,keepdims=True),s))))[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,95]);cv2.imwrite(f'site/tex/r_{key}_{k}_d.webp',tile(b8(R*.5+.502))[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,90]);lap(f'{k} top {s:.3f} median {np.median(l[inn]):.4f}')
    # the sun: patches it paints on floors and walls, and the glow they give the room
    n=len(HRS);S_=np.zeros((2,NZ,NY,NX,n),'f4');E1=np.zeros_like(S_);B=np.zeros((NZ,NY,NX,n),'f4');L=np.zeros_like(B);Kg=(K@np.array([.3,.6,.1])).astype('f4');Gs=np.zeros(n,'f4')
    for i,(a,h,el,az) in enumerate(HRS):
        el,az=math.radians(el),math.radians(az);d=(math.sin(az)*math.cos(el),math.sin(el),math.cos(az)*math.cos(el));w2=np.array([d[0],d[2]]);sd=(float(w2@e),d[1],float(w2@f));Gs[i]=.11*max(0,d[1])/np.pi*.7;sweep(sd,al,E0,E0,N,K,(1.,0.,0.,0.),L1);sunlib.direct(S_,L1,N,al,np.array(sd,'f4'),i,False)
    for it in range(4):
        sunlib.surf(S_,B,N,al,E1);B[:]=0
        for w in DIR: sunlib.sweep(tuple(map(float,w)),al,E1[0],E1[1],N,Kg,Gs*(w[1]<0),L);sunlib.add(B,L,1./nd)
    out['sun']={};i=0
    for a in SUN: # half as many layers in height; the hours lie in a sheet four across
        T_=[];ks=[]
        for h,_,_ in SUN[a]: F=np.maximum(fill(B[...,i:i+1])[...,0],0);F=(F[:,::2]+F[:,1::2])/2;q=max(1e-5,float(np.quantile(F[inn[:,::2]],.997)));ks.append(round(q,6));t=b8(np.sqrt(F/q)).transpose(1,0,2);T_.append(np.vstack([np.hstack(list(t[r*4:r*4+4])) for r in range(NY//8)]));i+=1
        while len(T_)%4: T_.append(T_[0]*0)
        out['sun'][a]=ks;cv2.imwrite(f'site/tex/r_{key}_{a}.webp',cv2.merge([np.vstack([np.hstack(T_[r:r+4]) for r in range(0,len(T_),4)])]*3),[cv2.IMWRITE_WEBP_QUALITY,72])
    lap('sun');del S_,E1,B,L
    O=o+e*A0+f*V0;json.dump(dict(o=[round(float(O[0]),4),round(float(Y0),4),round(float(-O[1]),4)],e=[float(e[0]),float(-e[1])],f=[float(f[0]),float(-f[1])],n=[NX,NY,NZ],c=C,t=out),open(f'rd/{key}.out.json','w'))
