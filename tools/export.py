import numpy as np,cv2,json,pickle
from planes import *
from skimage.segmentation import watershed
from skimage.feature import peak_local_max
V=pickle.load(open('vill.pkl','rb')); out={}
S=.415
# ---- village buildings: gable modules fitted to the scan. spec: orientation, type, [u splits]
SPEC={220911634:('n','A',[2.4,13.9,24.6,35.9]),220911639:('n','A',[3,20,28.5,37,45.5,54.6]),220911640:('n','A',[3.4,36,47.6]),220911642:('n','A',[2,10.8,19.4,27.8,36.8]),
220911637:('n','A',[3.1,14.3,25.1,47.9]),220911633:('w','A',[2,13.1,24.7]),220911638:('w','A',[1.7,10.5,19.7]),
220911635:('n','B',[5.6,14.1,31.5]),220911636:('n','B',[5.1,13.7,31.9,40]),220911648:('n','B',[2.9,21,29.4])}
B=[]
for i in VILLAGE:
    s=V[i]; lo=s['lo']; A=s['M']; co=s['planes']; lab=s['lab']; H,W=lab.shape
    Z=np.full((H,W),np.nan); yy,xx=np.mgrid[:H,:W]; u=(xx+.5)*R; v=(yy+.5)*R
    for z,c0 in enumerate(co): m=lab==z; Z[m]=c0[0]*(u[m]+lo[0])+c0[1]*(v[m]+lo[1])+c0[2]
    # frame: e = along ridge, f = towards the lean-to (front)
    if i==220911641:
        o=A.T@lo; gs=ground(*(A.T@np.array([lo[0]+13,lo[1]+1.])),)if 0 else 12.5
        B.append(dict(id=i,type='C',o=[*map(float,A.T@lo)],e=[*map(float,A[0])],f=[*map(float,A[1])],g=12.55,m=[])); continue
    ori,typ,cuts=SPEC[i]
    if ori=='n': E,F,o=A[0],A[1],A.T@lo; ZZ,LL=Z,lab
    else: # ridge runs along v, front looks to -u : along=v, front=-u
        E,F=A[1],-A[0]; o=A.T@(lo+np.array([W*R,0])); ZZ=Z.T[:,::-1].T if 0 else Z[:, ::-1].T; LL=lab[:, ::-1].T
        # keep a right-handed frame: e x f must point up
    H2,W2=ZZ.shape; uu=(np.arange(W2)+.5)*R; vv=(np.arange(H2)+.5)*R; mods=[]
    for a,b in zip(cuts,cuts[1:]):
        c=(uu>a+.6)&(uu<b-.6); D=ZZ[:,c]; best=None
        for vr in np.arange(4,20,.1):
            g=-S*np.abs(vv-vr); d=D-g[:,None]; ok=~np.isnan(d)
            if ok.sum()<50: continue
            zr=np.median(d[ok][d[ok]>np.percentile(d[ok],35)]); inl=(np.abs(d-zr)<.22)
            n=(inl&(vv[:,None]>vr)).sum(); n2=(inl&(vv[:,None]<=vr)).sum(); q=min(n,n2)*3+n+n2
            if best is None or q>best[0]: best=(q,vr,zr,inl)
        _,vr,zr,inl=best; row=inl.mean(1); on=np.flatnonzero(row>.3); v0,v1=vv[on[0]]-R/2,vv[on[-1]]+R/2
        low=~np.isnan(D)&(D<(zr-S*np.abs(vv-vr))[:,None]-.6)&(vv[:,None]>vr+2)
        m=dict(u=[a,b],v=[float(v0),float(v1)],r=float(vr),z=float(zr))
        if typ=='A' and low.sum()>20:
            lz=np.median((D+S*vv[:,None])[low]); on=np.flatnonzero(low.mean(1)>.12); ve=vv[on[-1]]+R/2
            cu=(uu>a)&(uu<b); occ=(~np.isnan(ZZ))[(vv>ve-1.3)&(vv<ve-.3)][:,cu].mean(0)>.4; w=[];st=None; U=uu[cu]
            for k,x in enumerate(np.r_[occ,False]):
                if x and st is None: st=U[k]-R/2
                if not x and st is not None:
                    if U[k-1]+R/2-st>1.2: w.append([float(st),float(U[k-1]+R/2)])
                    st=None
            m['lean']=dict(z=float(lz-S*v1),v=float(ve),w=w)
        # floor level from the ground along the front
        pts=np.array([o+E*x+F*(v1+3.2) for x in np.linspace(a+1,b-1,6)]); back=np.array([o+E*x+F*(v0-1.) for x in np.linspace(a+1,b-1,6)])
        m['gf']=float(np.median(ground(*pts.T))); m['gb']=float(np.median(ground(*back.T))); mods.append(m)
    flats=[]
    if typ=='B':
        for z,c0 in enumerate(co):
            if abs(c0[1])<.1 and abs(c0[0])<.1:
                y,x=np.nonzero(lab==z); 
                if len(x)>40: flats.append([float(np.percentile(x,1)*R),float(np.percentile(x,99)*R+R),float(np.percentile(y,1)*R),float(np.nanmedian(Z[lab==z]))])
        # gaps in the front slope: lower stair roofs
        for m in mods:
            c=(uu>m['u'][0])&(uu<m['u'][1]); r=(vv>m['r']+1)&(vv<m['v'][1]-.6); d=np.nanmedian(np.where(np.isnan(ZZ),np.nan,ZZ-(m['z']-S*np.abs(vv-m['r']))[:,None])[r][:,c],axis=0); lowc=uu[c][d<-.8]
            m['stair']=[float(lowc.min()-.12),float(lowc.max()+.12)] if len(lowc)>3 else None
    B.append(dict(id=i,type=typ,o=[*map(float,o)],e=[*map(float,E)],f=[*map(float,F)],m=mods,flats=flats))
    print(i,typ,[(m['u'],np.round(m['v'],1).tolist(),round(m['r'],1),round(m['z'],1),round(m['gf'],1),round(m['gb'],1),m.get('stair'),m.get('lean') and (round(m['lean']['z'],1),round(m['lean']['v'],1),np.round(m['lean']['w'],1).tolist())) for m in mods],flats and np.round(flats,1).tolist())
out['village']=B
# ---- neighbours
NB=[]
for w in WAYS:
    i,t,p=w
    if 'building' not in t or i in VILLAGE or len(p)<4: continue
    if p[:,0].min()<-206 or p[:,0].max()>236 or p[:,1].min()<-174 or p[:,1].max()>214: continue
    A=cv2.contourArea(p.astype('f4'))
    if A<14: continue
    try: s=seg(w,buf=.5,minA=max(6,A*.02),maxn=10)
    except Exception as e: print('skip',i,e); continue
    g=ground(*p.T); rg=[]
    for z,c0 in enumerate(s['planes']):
        m=(s['lab']==z).astype('u1'); m=cv2.morphologyEx(cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),'u1')),cv2.MORPH_OPEN,np.ones((3,3),'u1')); ct,_=cv2.findContours(m,0,2)
        for c1 in ct:
            if cv2.contourArea(c1)*R*R<5: continue
            q=cv2.approxPolyDP(c1,1.8,True)[:,0].astype(float)
            if len(q)<3: continue
            uv=(q+.5)*R+s['lo']; z3=uv@c0[:2]+c0[2]; xy=uv@s['M']; rg.append([[round(float(a),2) for a in r] for r in np.c_[xy,z3]])
    if A>500:
        rg=[q for q in rg if cv2.contourArea(np.array(q)[:,:2].astype('f4'))>30]
        for q in rg:
            z=np.array(q)[:,2]
            if cv2.contourArea(np.array(q)[:,:2].astype('f4'))>.55*A and np.ptp(z)<1.2: h=round(float(np.median(z)),2); q[:]=[[round(float(a),2),round(float(b),2),h] for a,b in p[:-1]]
    if not rg:
        q=P[Path(p).contains_points(P[:,:2])]; h=np.median(q[:,2]) if len(q)>10 else g.max()+3
        if h<g.max()+1.8: continue
        rg=[[[round(float(a),2),round(float(b),2),round(float(h),2)] for a,b in p[:-1]]]
    eave=float(np.percentile([a[2] for r in rg for a in r],15)); lv=max(1,round((eave-g.mean())/3))
    NB.append(dict(id=i,k=t.get('building'),fp=np.round(p[:-1],2).tolist(),eave=round(eave,2),g=[round(float(g.min()),2),round(float(g.max()),2)],r=rg))
out['near']=NB; print('neighbours',len(NB))
# ---- low and high vegetation, cars
x0,y0,x1,y1=-200,-170,230,210; r=.25; W,H=int((x1-x0)/r),int((y1-y0)/r)
m=(P[:,4]!=18)&(P[:,4]!=7)&(P[:,0]>x0)&(P[:,0]<x1)&(P[:,1]>y0)&(P[:,1]<y1); q=P[m]; h=q[:,2]-ground(q[:,0],q[:,1]); j=((q[:,0]-x0)/r).astype(int); i=((y1-q[:,1])/r).astype(int)
px=lambda p:np.c_[(np.asarray(p)[:,0]-x0)/r,(y1-np.asarray(p)[:,1])/r].round().astype('i4')
bm=np.zeros((H,W),'u1')
for w,t,p in WAYS:
    if 'building' in t: cv2.fillPoly(bm,[px(p)],1)
bd=cv2.dilate(bm,np.ones((7,7),'u1'))
g=(h<.25)&(q[:,6]==1); s_=np.zeros((H,W),'f4');n=np.zeros((H,W),'f4'); np.add.at(s_,(i[g],j[g]),q[g,3]); np.add.at(n,(i[g],j[g]),1)
def norm(sig): k=cv2.GaussianBlur(n,(0,0),sig); return cv2.GaussianBlur(s_,(0,0),sig)/np.maximum(k,1e-6),k
I,k=norm(1.0)
for sg in (3,8,25): I2,k2=norm(sg); I=np.where(k<.05,I2,I); k=np.where(k<.05,k2,k)
np.save('int.npy',I)
hm=np.zeros((H,W),'f4'); np.maximum.at(hm,(i,j),h)
# cars: 0.9 to 2.3 m tall blobs on dark (paved) ground
asp=(cv2.GaussianBlur(I,(0,0),4)<41000); veg=np.zeros((H,W),'f4'); mm=q[:,6]>1; np.add.at(veg,(i[mm],j[mm]),1); veg=cv2.GaussianBlur(veg,(0,0),3)
lowp=h<2.35; hl=np.zeros((H,W),'f4'); np.maximum.at(hl,(i[lowp],j[lowp]),h[lowp]); cm=((hl>.7)&(cv2.dilate(bm,np.ones((3,3),'u1'))==0)&(cv2.GaussianBlur(I,(0,0),5)<44000)).astype('u1'); cars=[]; carm=np.zeros((H,W),'u1'); cm=cv2.morphologyEx(cm,cv2.MORPH_CLOSE,np.ones((3,3),'u1')); C=cm.astype('f4'); rej=[0,0]; best=np.full((H,W),-9.,'f4'); arg=np.zeros((H,W),int); AN=np.arange(0,180,7.5)
for z,an in enumerate(AN):
    k=np.zeros((41,41),'f4'); f=lambda L_,W_,ox,oy:cv2.boxPoints(((20+ox*np.cos(np.radians(an))-oy*np.sin(np.radians(an)),20+ox*np.sin(np.radians(an))+oy*np.cos(np.radians(an))),(L_/r,W_/r),an)).round().astype('i4')
    pos=np.zeros((41,41),'u1'); cv2.fillPoly(pos,[f(4.4,1.7,0,0)],1); neg=np.zeros((41,41),'u1')
    for t_ in ((4.4,.45,0,1.25/r),(4.4,.45,0,-1.25/r),(.6,1.7,2.75/r,0),(.6,1.7,-2.75/r,0)): cv2.fillPoly(neg,[f(*t_)],1)
    neg[pos>0]=0; k=pos/pos.sum()-.8*neg/neg.sum(); sc=cv2.filter2D(C,-1,k,borderType=cv2.BORDER_CONSTANT); fill=cv2.filter2D(C,-1,pos.astype('f4')/pos.sum()); sc[fill<.62]=-9; up=sc>best; best[up]=sc[up]; arg[up]=z
while True:
    y,x=np.unravel_index(best.argmax(),best.shape)
    if best[y,x]<.42: break
    an=AN[arg[y,x]]; box=lambda e:cv2.boxPoints(((float(x),float(y)),((4.5+e)/r,(1.8+e)/r),float(an))).round().astype('i4'); mk=np.zeros((H,W),'u1'); cv2.fillPoly(mk,[box(0)],1)
    top=float(np.percentile(hl[mk>0],85)); solid=(veg[mk>0].mean()); cv2.fillPoly(carm,[box(0)],1)
    rej[0]+=solid>=2.5; rej[1]+=not(1.0<top<2.36)
    if solid<2.5 and 1.0<top<2.36: cars.append([round(float(v),2) for v in (x0+(x+.5)*r,y1-(y+.5)*r,-np.radians(an),4.5,top)])
    cv2.circle(best,(int(x),int(y)),int(2.1/r),-9.,-1); near_=cv2.boxPoints(((float(x),float(y)),(8.2/r,3.1/r),float(an))).round().astype('i4'); cv2.fillPoly(best,[near_],-9.)
SEG=[(a,b) for w,t,p in WAYS if t.get('highway') in('service','secondary','residential') for a,b in zip(p,p[1:])]
for c4 in cars:
    p0=np.array(c4[:2]); d=[]
    for a,b in SEG: L2=((b-a)**2).sum(); t0=np.clip(((p0-a)@(b-a))/max(L2,1e-6),0,1); d.append(np.hypot(*(p0-a-(b-a)*t0)))
    a,b=SEG[int(np.argmin(d))]; ro=np.arctan2(*(b-a)[::-1]); df=(c4[2]-ro+np.pi/4)%(np.pi/2)-np.pi/4
    if min(d)<14: c4[2]=round(float(c4[2]-df),3)
print('cars',len(cars),rej)
carm=cv2.dilate(carm,np.ones((5,5),'u1')); out['cars']=cars; print('cars',len(cars))
# trees
hs=np.where(bd>0,0,hm); hs[hs<2.6]=0; ch=cv2.GaussianBlur(cv2.dilate(hs,np.ones((3,3),'u1')),(0,0),3.2)
pk=peak_local_max(ch,min_distance=8,threshold_abs=1.8); mk=np.zeros((H,W),int); mk[tuple(pk.T)]=np.arange(len(pk))+1; ws=watershed(-ch,mk,mask=ch>1.3)
key=ws[i,j]; T=[]; order=np.argsort(key); ks=key[order]; b0=np.searchsorted(ks,np.arange(1,len(pk)+2))
for z in range(len(pk)):
    ii=order[b0[z]:b0[z+1]]; hh=h[ii]; up=hh>1.5
    if up.sum()<25: continue
    area=(ws==z+1).sum()*r*r if len(pk)<1 else 0
    X,Y=q[ii][up][:,0],q[ii][up][:,1]; top=np.percentile(hh[up],99); cxx,cyy=np.median(X),np.median(Y); rad=np.percentile(np.hypot(X-cxx,Y-cyy),88)
    if top<2.8 or rad<.6: continue
    pen=1-up.mean(); base=np.percentile(hh[up],6); hi=hh>top*.75; rt=np.percentile(np.hypot(q[ii][hi][:,0]-cxx,q[ii][hi][:,1]-cyy),85)/max(rad,.1)
    T.append([round(float(a),2) for a in (cxx,cyy,top,rad,base,pen,rt)])
out['trees']=T; T=np.array(T); print('trees',len(T),np.percentile(T[:,2:],[10,50,90],axis=0).round(2))
# shrubs
pl_=np.zeros((H,W),'u1')
for w,t,p in WAYS:
    if t.get('leisure')=='playground': cv2.fillPoly(pl_,[px(p)],1)
pv=np.zeros((H,W),'u1')
for w,t,p in WAYS:
    d={'footway':1.8,'path':1.8,'cycleway':3.4,'service':5,'residential':7.5,'secondary':10}.get(t.get('highway'))
    if d: cv2.polylines(pv,[px(p)],False,1,int(d/r))
sh=((hm>.45)&(hm<2.8)&(bm==0)&(carm==0)&(cv2.dilate(pl_,np.ones((5,5),'u1'))==0)&(pv==0)).astype('u1'); sh&=(cv2.boxFilter(sh.astype('f4'),-1,(5,5))>.35).astype('u1')
ys,xs=np.nonzero(sh); rg=np.random.default_rng(2).permutation(len(xs)); taken=np.zeros((H//4+2,W//4+2),bool); Sx=[]
for z in rg:
    a,b=ys[z]//4,xs[z]//4
    if taken[a,b]: continue
    taken[a,b]=True; Sx.append([round(x0+(xs[z]+.5)*r,2),round(y1-(ys[z]+.5)*r,2),round(float(np.max(hm[max(0,ys[z]-1):ys[z]+2,max(0,xs[z]-1):xs[z]+2][lambda a:a<2.9] if 0 else hm[ys[z],xs[z]])),2)])
out['shrubs']=Sx; print('shrubs',len(Sx))
# ---- ground cover from laser brightness and the mapped paths
def lines(sel,wid):
    a=np.zeros((H,W),'u1')
    for w,t,p in WAYS:
        d=sel(w,t)
        if d: cv2.polylines(a,[px(p)],bool(0),1,max(1,int(round((d if d!=True else wid)/r))))
    return a
hw=lambda t:t.get('highway')
road=lines(lambda w,t:{'residential':7.5,'secondary':9.5,'primary':9.5,'tertiary':8,'service':4.5}.get(hw(t)),7); trail=lines(lambda w,t:3.4 if hw(t)=='cycleway' else 0,3); foot=lines(lambda w,t:1.7 if hw(t) in('footway','path','steps') and t.get('surface') not in('dirt','fine_gravel') and t.get('footway')!='crossing' else 0,2); dirt=lines(lambda w,t:1.3 if t.get('surface') in('dirt','fine_gravel') else 0,1)
J=cv2.GaussianBlur(I,(0,0),1.2); as_=np.clip((33500-J)/4000,0,1); co_=np.clip(1-np.abs(J-37500)/5500,0,1)
as_=np.maximum(as_,np.maximum(road,trail)); as_[(I>46000)&(road==1)]*=.0
play=np.zeros((H,W),'u1')
for w,t,p in WAYS:
    if t.get('leisure')=='playground': cv2.fillPoly(play,[px(p)],1)
near_v=cv2.GaussianBlur(((hm>.45)&(bm==0)&(carm==0)).astype('f4'),(0,0),2.5)
soil=np.clip(near_v*2.2-.35,0,1)*(1-np.clip((J-52000)/8000,0,1)); co_=np.where((near_v>.25)|(play>0),0,co_)
as_=np.where((near_v>.55)&(road==0)&(trail==0),0,as_); vx0,vy0,vx1,vy1=[int(v) for v in ((-66-x0)/r,(y1-95)/r,(150-x0)/r,(y1+98)/r)]; co_[vy0:vy1,vx0:vx1]=foot[vy0:vy1,vx0:vx1]*(1-road[vy0:vy1,vx0:vx1])
lot=cv2.dilate(lines(lambda w,t:4 if hw(t)=='service' else 0,4),np.ones((45,45),'u1')); as_=np.where((lot>0)&(J<43500)&(near_v<.5),1,as_); co_=np.where(lot>0,0,co_)
co_=np.maximum(co_*(1-road)*(1-trail),foot*(1-road)); as_=as_*(1-np.minimum(1,foot*(1-road))); soil=np.maximum(np.maximum(soil*(1-foot),dirt),play)
soil=soil*(1-np.maximum(as_,co_))
M=np.dstack([as_,co_,soil]).astype('f4'); M=cv2.GaussianBlur(M,(0,0),.7); cv2.imwrite('mask.png',(M[...,::-1]*255).clip(0,255).astype('u1'))
Il=np.clip((I-14000)/(65000-14000),0,1); cv2.imwrite('inten.jpg',(Il*255).astype('u1'),[1,88])
out['paths']=[dict(k=hw(t),n=t.get('name'),p=np.round(p,1).tolist()) for w,t,p in WAYS if hw(t) in('residential','secondary','service','footway','cycleway') and (np.abs(p[:,0])<240).any()]
out['play']=[np.round(p,2).tolist() for w,t,p in WAYS if t.get('leisure')=='playground' and np.abs(p).max()<100]
out['ext']=[x0,y0,x1,y1]
json.dump(out,open('scene.json','w'),separators=(',',':')); import os; print(os.path.getsize('scene.json'))
dbg=(M[...,::-1]*200).astype('u1'); dbg[bm>0]=90
for c1 in cars:
    a,b=np.cos(c1[2]),np.sin(c1[2]); z=np.array([[c1[0]+a*u*c1[3]/2-b*v,c1[1]+b*u*c1[3]/2+a*v] for u,v in((-1,-.9),(1,-.9),(1,.9),(-1,.9))]); cv2.polylines(dbg,[px(z)],1,(255,255,255),1)
for t in T: cv2.circle(dbg,tuple(px([t[:2]])[0].tolist()),int(t[3]/r),(0,255,255) if t[5]<.35 else (0,160,0),1)
cv2.imwrite('dbg.png',dbg[250:1350,350:1500])
