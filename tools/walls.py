import numpy as np
from cloud import enc
from planes import ground
t=np.fromfile('walls.f32','f4').reshape(-1,13); A=t[:,:9].reshape(-1,3,3); cr=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]); ar=np.linalg.norm(cr,axis=1)/2; ok=ar>1e-5; t,A,cr,ar=t[ok],A[ok],cr[ok],ar[ok]; n=cr/(2*ar[:,None]); c=A.mean(1); k=t[:,12]
v=(c[:,0]>-68)&(c[:,0]<152)&(-c[:,2]>-98)&(-c[:,2]<96); inv=v&(k!=5)&(k!=4); d=np.where(inv,np.where(k==2,40,np.where(k==1,46,25)),np.where(np.abs(c[:,0]-20)<150,2.6,.9)); rg=np.random.default_rng(4)
cnt=rg.poisson(ar*d); ii=np.repeat(np.arange(len(t)),cnt); a,b=rg.random((2,len(ii))); f=a+b>1; a[f],b[f]=1-a[f],1-b[f]; X=A[ii,0]+a[:,None]*(A[ii,1]-A[ii,0])+b[:,None]*(A[ii,2]-A[ii,0]); W=np.c_[X[:,0],-X[:,2],X[:,1]+12]; g=ground(W[:,0],W[:,1]); s=W[:,2]>g-.05
W,ii,X=W[s],ii[s],X[s]; col=t[ii,9:12]; col=np.where(col<=.0031308,col*12.92,1.055*np.maximum(col,1e-6)**(1/2.4)-.055); kk=k[ii]; m=np.where(kk==0,.86-.12*(((X[:,1]*1/.15)%1)<.2),np.where(kk==3,.8,1.)); col=col*(m*(1+rg.normal(0,.04,len(m))))[:,None]
N=np.c_[n[ii][:,0],-n[ii][:,2],n[ii][:,1]]; rad=np.where(kk==2,.12,np.where(kk==1,.09,.17)); rad=np.where(inv[ii],rad,.46)
E1=[(W,col,N,rad)]
import json,cv2
from PIL import Image
from planes import *
s=json.load(open('scene.json')); x0,y0,x1,y1=s['ext']; vp=next(p for i,t,p in WAYS if i==1202405705); M=cv2.imread('mask.png')[...,::-1].astype('f4')/255; J=cv2.imread('inten.jpg',0)/255.
G=rg.random((900000,2))*[216,193]+[-66,-98]; G=G[Path(vp).contains_points(G)][:260000]; j=((G[:,0]-x0)*4).astype(int); i=((y1-G[:,1])*4).astype(int); mk=M[i,j]; T={k:cv2.resize(cv2.imread(f'site/tex/{k}_c.jpg')[...,::-1],(64,64),interpolation=cv2.INTER_AREA)/255. for k in('asphalt','concrete','grass','soil')}
S=lambda k,sz:T[k][((G[:,1]/sz*64)%64).astype(int),((G[:,0]/sz*64)%64).astype(int)]
mm=np.clip((mk-.36)/.26,0,1); a=mm[:,:1]; c_=mm[:,1:2]*(1-a); so=mm[:,2:3]*(1-np.maximum(a,c_)); gr=np.clip(1-a-c_-so,0,1); L=J[i,j][:,None]; col=S('asphalt',4)*(.78+.5*L)*a*.92+S('concrete',2.5)*[.9,.88,.84]*c_+S('soil',2.4)*[.8,.72,.65]*so+S('grass',2.6)*[.95,1.05,.8]*gr
z=ground(G[:,0],G[:,1]); e=.5; nx=ground(G[:,0]-e,G[:,1])-ground(G[:,0]+e,G[:,1]); ny=ground(G[:,0],G[:,1]-e)-ground(G[:,0],G[:,1]+e); nn=np.c_[nx,ny,np.full(len(G),2*e)]; nn/=np.linalg.norm(nn,axis=1,keepdims=True); E1.append((np.c_[G,z+.03],col,nn,np.full(len(G),.21)))
# parked cars: the car models, sampled
import re,base64 as B
txt=open('site/js/props_cars.js').read(); cars=json.loads(txt[txt.index('{'):txt.rindex('}')+1]); names=['mpv','suvw','suvb','cross','silver','hatch']
for q,(cx_,cy_,th,ln,top) in enumerate(s['cars']):
    if not(-68<cx_<152 and -98<cy_<60): continue
    nm=names[q%6]; pt=cars[nm][0]; dt=lambda k,t:np.frombuffer(B.b64decode(pt[k]),t); V=dt('p','<u2').reshape(-1,3)/65535*pt['sz']+pt['lo']; F=dt('i','<u2' if len(V)<65536 else '<u4').reshape(-1,3); U=dt('u','<f4').reshape(-1,2); im=np.asarray(Image.open(f"site/tex/p_{pt['t']}_c.webp").convert('RGB'))/255.
    A=V[F]; cr=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]); ar=np.linalg.norm(cr,axis=1); f=rg.choice(len(F),3000,p=ar/ar.sum()); a,b=rg.random((2,3000)); fl=a+b>1; a[fl],b[fl]=1-a[fl],1-b[fl]; w=np.c_[1-a-b,a,b][:,:,None]; X=(A[f]*w).sum(1); uv=(U[F[f]]*w).sum(1); h_,w_=im.shape[:2]; cc=im[(uv[:,1]%1*(h_-1)).astype(int),(uv[:,0]%1*(w_-1)).astype(int)]; pc=[(.85,.86,.86),(.19,.2,.21),(.56,.59,.61),(.49,.12,.11),(.15,.25,.37),(.76,.77,.76),(.29,.3,.32)]; lum=cc.mean(1); body=(lum>.3)&(np.ptp(cc,axis=1)<.25) if nm!='hatch' else lum>.15; cc=np.where(body[:,None],np.array(pc[q%7])*(.75+.35*lum[:,None]),cc*.5+.06); n=cr[f]/ar[f][:,None]; ctr=np.array([0,.7,0]); o_=(X-ctr)*[1,1.3,.45]; n*=np.sign((n*o_).sum(1,keepdims=True)); hull=(np.abs(X[:,0])>.68)|(X[:,1]>1.05)|(np.abs(X[:,2])>1.7); X,cc,n=X[hull],cc[hull],n[hull]
    d=np.array([np.cos(th),np.sin(th)]); r_=np.array([-d[1],d[0]]); XY=X[:,2:3]*d+X[:,0:1]*r_+[cx_,cy_]; E1.append((np.c_[XY,X[:,1]+ground([cx_],[cy_])[0]+.03],cc,np.c_[n[:,2:3]*d+n[:,0:1]*r_,n[:,1]],np.full(len(X),.06)))
# leaves: two smaller companions beside each plant return, so crowns read as foliage close up
c0=np.load('cloud.npz'); X0=c0['X']; v0=c0['veg']&(X0[:,0]>-70)&(X0[:,0]<155)&(X0[:,1]>-105)&(X0[:,1]<100); XX=np.repeat(X0[v0],2,0)+rg.normal(0,.17,(2*v0.sum(),3)); nr=np.repeat(c0['n'][v0],2,0)+rg.normal(0,.5,XX.shape); nr/=np.linalg.norm(nr,axis=1,keepdims=True); E1.append((XX,np.repeat(c0['C'][v0],2,0)*rg.uniform(.75,1.3,(len(XX),1)),nr,rg.uniform(.07,.13,len(XX))))
W,col,N,rad=[np.concatenate(v) for v in zip(*E1)]; print([len(e[0]) for e in E1][:2],len(E1)-2); p=rg.permutation(len(W)); W,col,N,rad=W[p],col[p],N[p],rad[p]; o=enc(W,col,N,np.full(len(W),110,'u1'),rad); o.tofile('site/data/walls.bin'); np.savez('walls.npz',X=W,C=col.astype('f4'),n=N.astype('f4'),rad=rad.astype('f4')); print(len(o),o.nbytes/1e6,ar.sum())
