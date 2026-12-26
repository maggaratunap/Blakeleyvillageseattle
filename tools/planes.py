import numpy as np,cv2,pickle,sys
from common import *
from scipy.spatial import cKDTree
from scipy import ndimage as nd
from matplotlib.path import Path
P=np.load('loc.npy'); G=np.load('dtm.npy'); X0,Y1=-215,221
def ground(x,y): return nd.map_coordinates(G,[(Y1-np.asarray(y))/.5-.5,(np.asarray(x)-X0)/.5-.5],order=1,mode='nearest')
R=.25
def seg(way,buf=1.0,minA=3.5,maxn=24,seed=1):
    i,t,p=way; a=angle(p); ca,sa=np.cos(a),np.sin(a); M=np.array([[ca,sa],[-sa,ca]])
    q=p@M.T; lo,hi=q.min(0)-buf-1,q.max(0)+buf+1
    s=(P[:,0]>p[:,0].min()-3)&(P[:,0]<p[:,0].max()+3)&(P[:,1]>p[:,1].min()-3)&(P[:,1]<p[:,1].max()+3)&(P[:,4]!=18)&(P[:,4]!=7)
    pts=P[s]; uv=pts[:,:2]@M.T; W,H=np.ceil((hi-lo)/R).astype(int)
    poly=np.zeros((H,W),'u1'); cv2.fillPoly(poly,[((q-lo)/R).astype('i4')],1); near=cv2.dilate(poly,np.ones((2*int(buf/R)+1,)*2,'u1'))
    c=((uv-lo)/R).astype(int); ok=(c>=0).all(1)&(c[:,0]<W)&(c[:,1]<H); pts,uv,c=pts[ok],uv[ok],c[ok]
    g=ground(pts[:,0],pts[:,1]); k=(near[c[:,1],c[:,0]]>0)&(pts[:,2]>g+1.9)&(pts[:,5]==pts[:,6]); 
    Q=np.c_[uv[k],pts[k,2]]; T=cKDTree(Q); _,ix=T.query(Q,k=12); B=Q[ix]-Q[ix].mean(1,keepdims=True); w,v=np.linalg.eigh(np.einsum('nki,nkj->nij',B,B)); n=v[:,:,0]; n*=np.sign(n[:,2:]+1e-9); flat=w[:,0]/12<.004
    un=flat&(n[:,2]>.55); rg=np.random.default_rng(seed); planes=[]; lab=np.full(len(Q),-1)
    fails=0
    while len(planes)<maxn and un.sum()>30 and fails<4:
        I=np.flatnonzero(un); best=None; S=Q[I]; Sn=n[I]
        for j in rg.choice(len(I),min(90,len(I)),False):
            d=np.abs((S-S[j])@Sn[j]); inn=(d<.09)&((Sn@Sn[j])>.97)
            if best is None or inn.sum()>best.sum(): best=inn
        for _ in range(2):
            A=np.c_[S[best][:,:2],np.ones(best.sum())]; co=np.linalg.lstsq(A,S[best][:,2],rcond=None)[0]; nn=np.array([-co[0],-co[1],1]);nn/=np.linalg.norm(nn)
            best=(np.abs(np.c_[S[:,:2],np.ones(len(S))]@co-S[:,2])<.1)&((Sn@nn)>.96)
            if best.sum()<10: break
        m=np.zeros((H,W),'u1'); cc=((S[best][:,:2]-lo)/R).astype(int); m[cc[:,1],cc[:,0]]=1; m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((3,3),'u1')); L,nl=nd.label(m); sz=np.bincount(L.ravel(),minlength=nl+1); sz[0]=0
        got=False
        for l in np.flatnonzero(sz*R*R>=minA):
            sel=np.flatnonzero(best)[L[cc[:,1],cc[:,0]]==l]; planes.append(co); lab[I[sel]]=len(planes)-1; un[I[sel]]=False; got=True
        if not got: un[I[best]]=False; fails+=1
    # cell labels: majority of nearest labelled points
    res=np.full((H,W),-1)
    if planes:
        yy,xx=np.mgrid[:H,:W]; ce=np.c_[(xx.ravel()+.5)*R+lo[0],(yy.ravel()+.5)*R+lo[1]]; J=np.flatnonzero(lab>=0); d,ii=cKDTree(Q[J,:2]).query(ce,k=5); ll=lab[J][ii]; ll[d>.45]=-1
        r=np.full(len(ce),-1); 
        cnt=np.stack([(ll==z).sum(1) for z in range(len(planes))],1); r=np.where(cnt.max(1)>=2,cnt.argmax(1),-1); res=r.reshape(H,W); res[near==0]=-1
    return dict(id=i,tags=t,a=a,lo=lo,W=W,H=H,poly=poly,near=near,planes=np.array(planes),lab=res,M=M)
if __name__=='__main__':
    out={}
    for w in WAYS:
        if w[0] in VILLAGE: out[w[0]]=seg(w); print(w[0],np.degrees(out[w[0]]['a']).round(1),out[w[0]]['W']*R,out[w[0]]['H']*R,len(out[w[0]]['planes']))
    pickle.dump(out,open('vill.pkl','wb')); ims=[]
    pal=np.random.default_rng(5).integers(70,255,(40,3)); 
    for i in VILLAGE:
        s=out[i]; im=pal[s['lab']]; im[s['lab']<0]=0; im=cv2.resize(im.astype('u1'),None,fx=4,fy=4,interpolation=0)
        for z,co in enumerate(s['planes']):
            m=s['lab']==z
            if m.sum()<20: continue
            y,x=np.nonzero(m); u=(x.mean()+.5)*R+s['lo'][0]; v=(y.mean()+.5)*R+s['lo'][1]; h=co@[u,v,1]; gx,gy=co[:2]
            cv2.putText(im,f'{h:.1f}',(int(x.mean()*4)-14,int(y.mean()*4)),0,.4,(0,0,0),1); cv2.arrowedLine(im,(int(x.mean()*4),int(y.mean()*4)+8),(int(x.mean()*4-gx*50),int(y.mean()*4+8-gy*50)),(255,255,255),2)
        cv2.polylines(im,[((s['poly']*0).nonzero()[0]).reshape(-1,1,1).astype('i4')] if 0 else [],1,(255,0,0)); ct,_=cv2.findContours(cv2.resize(s['poly'],None,fx=4,fy=4,interpolation=0),0,2); cv2.drawContours(im,ct,-1,(255,255,255),1)
        im=im[::-1].copy(); cv2.putText(im,str(i)[-3:],(5,18),0,.6,(255,255,0),2); ims.append(im)
    # pack
    Wm=1700; rows=[];x=y=0;hh=0;can=np.zeros((2600,Wm,3),'u1')
    for im in ims:
        if x+im.shape[1]>Wm: x=0;y+=hh+6;hh=0
        can[y:y+im.shape[0],x:x+im.shape[1]]=im; x+=im.shape[1]+6; hh=max(hh,im.shape[0])
    cv2.imwrite('planes.png',can[:y+hh,:,::-1])
