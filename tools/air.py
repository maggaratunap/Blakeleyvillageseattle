# line the public-domain NAIP photo (USDA, 15 Aug 2017, 1 m) up with the scan, using building outlines; writes air.png on the scan grid
import cv2,numpy as np
from common import *
a=cv2.imread('naip/n17.png'); r=.25; H,W=a.shape[:2]; G=[cv2.GaussianBlur(c,(0,0),2.5) for c in cv2.split(cv2.cvtColor(a,cv2.COLOR_BGR2LAB).astype('f4'))]
E_=sum(np.hypot(cv2.Sobel(c,5,1,0),cv2.Sobel(c,5,0,1)) for c in G); E_=np.minimum(E_,np.percentile(E_,97)); E_=E_/E_.mean(); S=[];D=[];Q=[]
for w,t,p in WAYS:
    if 'building' not in t or cv2.contourArea(p.astype('f4'))<90: continue
    q=np.concatenate([a_+(b-a_)*np.linspace(0,1,max(2,int(np.hypot(*(b-a_))/.5)))[:,None] for a_,b in zip(p,p[1:])]); j=(q[:,0]+200)/r; i=(210-q[:,1])/r
    if j.min()<45 or i.min()<45 or j.max()>W-46 or i.max()>H-46: continue
    m=np.array([[E_[(i+dy).astype(int),(j+dx).astype(int)].mean() for dx in range(-40,41)] for dy in range(-40,41)]); y,x=np.unravel_index(m.argmax(),m.shape); z=(m.max()-m.mean())/m.std(); S.append([j.mean(),i.mean()]);D.append([x-40,y-40]);Q.append(z)
S,D,Q=map(np.array,(S,D,Q)); med=np.median(D[Q>2.8],0); ok=(Q>2.8)&(np.hypot(*(D-med).T)<9); print(len(S),ok.sum(),'median shift m',med*r)
A,inl=cv2.estimateAffine2D(S[ok].astype('f4'),(S+D)[ok].astype('f4'),ransacReprojThreshold=5)
res=np.hypot(*((S[ok]@A[:,:2].T+A[:,2])-(S+D)[ok]).T)*r; print(A.round(4),'residual m',np.percentile(res,[50,90]).round(2))
out=cv2.warpAffine(a,A,(W,H),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE); cv2.imwrite('air.png',out)
for w,t,p in WAYS:
    if 'building' in t: cv2.polylines(out,[np.c_[(p[:,0]+200)/r,(210-p[:,1])/r].round().astype('i4')],True,(0,255,255),1)
cv2.imwrite('naip/v2.jpg',out[250:1250,480:1450])
# ---- colour: take the haze out, balance on the white roofs, lift the shadows; then roof and crown tints for the model
import json
from planes import P,ground
s=json.load(open('scene.json')); x0,y0,x1,y1=s['ext']; f=cv2.cvtColor(cv2.imread('air.png'),cv2.COLOR_BGR2RGB).astype('f4')/255
lo=np.percentile(f.reshape(-1,3),.5,0); hi=np.percentile(f.reshape(-1,3),99.3,0); f=np.clip((f-lo)/(hi-lo),0,1)*.93; f=f**.72; g_=f.mean(2,keepdims=True); f=np.clip(g_+(f-g_)*.92,0,1)
cv2.imwrite('air_c.png',(f[...,::-1]*255).round().astype('u1'))
q=P[(P[:,4]!=18)&(P[:,4]!=7)&(P[:,0]>x0)&(P[:,0]<x1)&(P[:,1]>y0)&(P[:,1]<y1)]; top=np.full((H,W),-99.,'f4'); np.maximum.at(top,(((y1-q[:,1])/r).astype(int).clip(0,H-1),((q[:,0]-x0)/r).astype(int).clip(0,W-1)),q[:,2]); top=cv2.dilate(top,np.ones((3,3),'u1')); np.save('top.npy',top)
px=lambda p:np.c_[(np.asarray(p)[:,0]-x0)/r,(y1-np.asarray(p)[:,1])/r].round().astype('i4'); green=(f[...,1]>f[...,0]*1.06)&(f[...,1]>f[...,2]*1.06); hx=lambda c:'#%02x%02x%02x'%tuple((np.clip(c,0,1)*255).round().astype(int))
def tint(p,er=5):
    m=np.zeros((H,W),'u1'); cv2.fillPoly(m,[px(p)],1); e=cv2.erode(m,np.ones((er,er),'u1')); m=(e if e.sum()>40 else m)>0; k=m&~green
    if k.sum()<30: return None
    c_=f[k]; l=c_.mean(1); return np.median(c_[(l>=np.percentile(l,40))&(l<=np.percentile(l,92))],0)
byid={i:p for i,t,p in WAYS}; s['roof']={}
for b in s['village']: c0=tint(byid[b['id']],9); s['roof'][b['id']]=hx(c0)
nn=0
for b in s['near']:
    c0=tint(b['fp']); b['c']=hx(c0) if c0 is not None else None; nn+=c0 is not None; cs=[]
    for z in b['r']: c1=tint([v[:2] for v in z],3) if c0 is not None and cv2.contourArea(np.array(z)[:,:2].astype('f4'))>25 else None; cs.append(hx(c1) if c1 is not None else None)
    b['rc']=cs
tt=[]
for t in s['trees']:
    m=np.zeros((H,W),'u1'); cv2.circle(m,tuple(px([t[:2]])[0].tolist()),max(3,int(t[3]*.7/r)),1,-1); k=(m>0)&green; tt.append(hx(np.percentile(f[k],62,axis=0)) if k.sum()>25 else None)
# crowns: keep the photo's hue and half of its light/dark differences, at the brightness the leaf texture expects
raw=np.array([[int(x[i:i+2],16) for i in(1,3,5)] if x else [0,0,0] for x in tt])/255; has=raw.max(1)>.14; med_=np.median(raw[has].max(1)); tt=[hx(np.clip(.27*c_/c_.max()*(c_.max()/med_)**.5+.55*np.array([.56,.61,.33])*(c_.max()/med_)**.3,.2,.78)) if h_ else None for c_,h_ in zip(raw,has)]
s['tint']=tt; json.dump(s,open('scene.json','w'),separators=(',',':')); print('village roofs',s['roof'],'\nneighbours coloured',nn,len(s['near']),'trees',sum(x is not None for x in tt),len(tt),tt[:12])
v=(f[250:1250,480:1450,::-1]*255).astype('u1'); cv2.imwrite('naip/v3.jpg',v)
