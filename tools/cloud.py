# scan -> coloured, oriented points for the browser. 12 bytes each: xyz u16, colour 565 u16, normal oct 2xi8, laser u8, radius u8
import numpy as np,cv2,json,sys,base64
from planes import *
from common import *
s=json.load(open('scene.json')); x0,y0,x1,y1=s['ext']; r=.25; W,H=int((x1-x0)/r),int((y1-y0)/r)
def enc(xyz,rgb,n,I,rad):
    a=np.zeros(len(xyz),dtype=[('p','<u2',3),('c','<u2'),('n','i1',2),('i','u1'),('r','u1')]); q=np.c_[xyz[:,0]-x0,xyz[:,2]-0,y1-xyz[:,1]]/np.array([430,80,380]); a['p']=(q*65535).clip(0,65535).round()
    c=(np.clip(rgb,0,1)*[31,63,31]).round().astype('u2'); a['c']=c[:,0]<<11|c[:,1]<<5|c[:,2]; m=np.c_[n[:,0],n[:,2],-n[:,1]]; o=m/np.abs(m).sum(1,keepdims=True); f=o[:,1]<0; oc=np.where(f[:,None],(1-np.abs(o[:,[2,0]]))*np.where(o[:,[0,2]]>=0,1,-1),o[:,[0,2]]); a['n']=(oc*127).round(); a['i']=I; a['r']=(rad*400).clip(1,255); return a
hexc=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)])/255
if __name__=='__main__':
    m=(P[:,4]!=18)&(P[:,4]!=7)&(P[:,0]>x0)&(P[:,0]<x1)&(P[:,1]>y0)&(P[:,1]<y1); q=P[m]; rg=np.random.default_rng(1)
    far=(q[:,0]<-125)|(q[:,0]>200)|(q[:,1]>140)|(q[:,1]<-140); q=q[~far|(rg.random(len(q))<.55)]; q=q[rg.permutation(len(q))]; X=q[:,:3]
    from scipy.spatial import cKDTree
    T=cKDTree(X); D,ix=T.query(X,k=10,workers=4); A=X[ix]-X[ix].mean(1,keepdims=True); w,v=np.linalg.eigh(np.einsum('nki,nkj->nij',A,A)); n=v[:,:,0]; n*=np.where(n[:,2:]<0,-1,1); curv=w[:,0]/w.sum(1)
    h=X[:,2]-ground(X[:,0],X[:,1]); j=((X[:,0]-x0)/r).astype(int).clip(0,W-1); i=((y1-X[:,1])/r).astype(int).clip(0,H-1)
    I=np.clip((q[:,3]-3000)/62000,0,1); mask=cv2.imread('mask.png')[...,::-1].astype('f4')/255; M=mask[i,j]
    px=lambda p:np.c_[(np.asarray(p)[:,0]-x0)/r,(y1-np.asarray(p)[:,1])/r].round().astype('i4'); bm=np.zeros((H,W),'i4'); cols=[np.zeros(3)]; tint={}
    for k,(w_,t,p) in enumerate(WAYS):
        if 'building' in t: cv2.fillPoly(bm,[px(p)],k+1)
    wide=cv2.dilate(bm.astype('f4'),np.ones((7,7),'u1')).astype(int)
    b=wide[i,j]; ids=np.array([0]+[w_[0] for w_ in WAYS]); vil=np.isin(ids[b],VILLAGE)
    nl=lambda sc:cv2.resize(rg.random((max(2,int(H*r/sc)),max(2,int(W*r/sc)))).astype('f4'),(W,H),interpolation=cv2.INTER_CUBIC)[i,j]
    L=(.72+.55*I)[:,None]; g=(hexc('#5f7a35')*(1-nl(9)[:,None]*.5)+hexc('#8a9148')*nl(9)[:,None]*.5)*(.8+.35*I[:,None])
    asp=hexc('#5d5d5f')*(.62+1.1*I)[:,None]; con=hexc('#a7a094')*L; soi=hexc('#6b5542')*L; ga=np.maximum(0,1-M.sum(1,keepdims=True)); C=asp*M[:,:1]+con*M[:,1:2]+soi*M[:,2:3]+g*ga
    # plants
    big=np.isin(b,[k+1 for k,(w_,t,p) in enumerate(WAYS) if 'building' in t and cv2.contourArea(p.astype('f4'))>450]); core=(bm[i,j]>0)&big
    veg=((h>.35)&(curv>.035)&~core)|((h>.35)&(b==0)); hue=nl(7)[:,None]; hv=hexc('#4f6b2c')*(1-hue)+hexc('#86984a')*hue; C[veg]=(hv*(.55+.6*I[:,None])*(.7+.3*np.clip(h[:,None]/10,0,1)))[veg]
    low=veg&(h<.35*np.maximum(3,cv2.dilate(np.zeros(1),None).sum()+6))&(curv<.05)&(np.abs(n[:,2])<.35)&(b==0); C[low]=hexc('#6d6052')
    roof=(h>1.8)&(b>0)&((curv<.035)|core); wall=roof&(np.abs(n[:,2])<.45); rn=np.random.default_rng(3).random((len(ids),3))
    pal=np.array([hexc(c) for c in('#8b8a86','#77736d','#9a968e','#6b655e')]); flat=np.abs(n[:,2])>.985; C[roof]=np.where(flat[:,None],pal[(b*7)%2*2],pal[1+(b*5)%2*2])[roof]*(.75+.5*I[roof][:,None]); C[roof&vil]=hexc('#6a645d')*(.7+.65*I[roof&vil][:,None]); wc=np.array([hexc(c) for c in('#c9c3b4','#8c9aa0','#a0705c','#b9a88c')])[(b*3)%4]; C[wall]=wc[wall]; WC={633:'#80614e',641:'#94806c',634:'#715446',636:'#83604f',640:'#83604f',639:'#aab0ad',648:'#a8a598',637:'#959a93',642:'#8f958f',635:'#7f8385',638:'#959a93'}; wv=np.array([hexc(WC.get(int(z)%1000,'#000000')) for z in ids]); C[wall&vil]=wv[b[wall&vil]]
    # photo colours (air.py) where the photo sees the point: roofs, paving, crowns. Lawns keep their spring green (the photo is from a dry August); walls and ground under trees stay estimated.
    air=cv2.imread('air_c.png')[...,::-1]; top=np.load('top.npy'); green=((air[...,1]>air[...,0]*1.06)&(air[...,1]>air[...,2]*1.06)).astype('f4'); A0=air[i,j]/255.; gr0=cv2.GaussianBlur(green,(0,0),2)[i,j]; dep=top[i,j]-X[:,2]; seen=dep<1.2
    li=I/np.maximum(cv2.GaussianBlur(cv2.imread('inten.jpg',0).astype('f4')/255,(0,0),10)[i,j],.08); det=np.clip(.82+.18*li,.75,1.2)[:,None]
    tnt={**{int(k):v for k,v in s['roof'].items()},**{n_['id']:n_['c'] for n_ in s['near'] if n_['c']}}; tc=np.array([hexc(tnt[z]) if z in tnt else np.full(3,-1.) for z in ids]); ot=roof&~wall&(tc[b,0]>=0); C[ot]=(tc[b]*det)[ot] # parts hidden by branches: the building's own roof colour
    rf=roof&~wall&(dep<2.5)&(gr0<.45)&(~vil|(A0.max(1)<.5)); C[rf]=(A0*det)[rf]
    # paving: wide median of the photo over paved cells, so the photo's own cars and shadows drop out
    pv=(mask[...,0]>.6)&(bm==0)&(green<.5)&(np.ptp(air.astype(int),axis=2)<45); lum=air.mean(2); pv&=(lum>70)&(lum<190); wgt=cv2.GaussianBlur(pv.astype('f4'),(0,0),14); base=cv2.GaussianBlur((air/255.*pv[...,None]).astype('f4'),(0,0),14)/np.maximum(wgt,1e-4)[...,None]; base[wgt<.02]=np.median(air[pv],0)/255.
    pg=(M[:,0]>.5)&(h<.35)&(b==0); C[pg]=(base[i,j]*.88*np.clip(.7+.3*li,.7,1.5)[:,None])[pg]
    vg=veg&~low&(gr0>.4); sh=np.clip(1.12-.035*np.maximum(dep,0),.6,1.12)[:,None]; C[vg]=((A0*.8+C*.35)*sh*(.8+.45*I[:,None]))[vg]
    print('photo colour on %.0f%% of points'%(100*(rf|pg|vg).mean()))
    # cars
    pc=[hexc(c) for c in('#d9dbdb','#2f3336','#8f979c','#7c1f1c','#27405e','#c2c4c2','#4b4f52')]
    for k,(cx_,cy_,th,ln,top) in enumerate(s['cars']):
        d=(np.abs(X[:,0]-cx_)<3)&(np.abs(X[:,1]-cy_)<3); ii=np.flatnonzero(d); u=(X[ii,0]-cx_)*np.cos(th)+(X[ii,1]-cy_)*np.sin(th); v_=-(X[ii,0]-cx_)*np.sin(th)+(X[ii,1]-cy_)*np.cos(th); on=ii[(np.abs(u)<2.45)&(np.abs(v_)<1.1)&(h[ii]>.25)&(h[ii]<2.4)]; C[on]=pc[k%7]*(.8+.3*rg.random((len(on),1)))
    C=C*(1+rg.normal(0,.05,(len(C),1))); rad=np.clip(D[:,6]*.62,.06,.34); rad[h<.3]=np.clip(rad[h<.3]*1.3,.1,.42); rad[veg]*=.8
    np.savez('cloud.npz',X=X,C=C.astype('f4'),n=n.astype('f4'),I=I.astype('f4'),rad=rad.astype('f4'),veg=veg&(h>.35),q=q); a=enc(X,C,n,(I*255).astype('u1'),rad); k=len(a)//2
    a[:k].tofile('site/data/scan1.bin'); a[k:].tofile('site/data/scan2.bin'); print(len(a),a.nbytes/1e6,rad.mean())
