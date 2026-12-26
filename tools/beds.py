# Close-up ground plan for the village at 12.5 cm: crisp walks (mapped paths plus a walk to every entry), bark beds along the walls and round tree trunks. Reads mask.png (export.py), writes site/tex/mask.png and the bed shrubs in scene.json.
import cv2,json,numpy as np
from common import *
s=json.load(open('scene.json')); x0,y0,x1,y1=s['ext']; r=.125; M=cv2.imread('mask.png')[...,::-1]; H,W=M.shape[0]*2,M.shape[1]*2
M=cv2.resize(M,(W,H),interpolation=cv2.INTER_CUBIC).astype('f4')/255; px=lambda p:(np.c_[(np.asarray(p)[:,0]-x0)/r,(y1-np.asarray(p)[:,1])/r]*8).round().astype('i4'); L=lambda im,p,w,cl=False:cv2.polylines(im,[px(p)],cl,1.,max(1,int(round(w/r))),cv2.LINE_AA,3)
z=lambda:np.zeros((H,W),'f4'); vp=next(p for i,t,p in WAYS if i==1202405705); vil=z(); cv2.fillPoly(vil,[px(vp)],1.,cv2.LINE_AA,3); vil=cv2.GaussianBlur(vil,(0,0),6)
road,foot,bld,play=z(),z(),z(),z(); feet=[]
for i,t,p in WAYS:
    h=t.get('highway')
    if h in('footway','path','steps') and t.get('surface') not in('dirt','fine_gravel') and t.get('footway')!='crossing': L(foot,p,1.75); feet.append(p)
    if 'building' in t: cv2.fillPoly(bld,[px(p)],1.,cv2.LINE_AA,3)
    if t.get('leisure')=='playground': cv2.fillPoly(play,[px(p)],1.,cv2.LINE_AA,3)
beds=z(); shr=[]; rg=np.random.default_rng(8); seg=np.array([(*a,*b) for p in feet for a,b in zip(p,p[1:])])
def near(q):
    a,b=seg[:,:2],seg[:,2:]; t=np.clip(((q-a)*(b-a)).sum(1)/np.maximum(((b-a)**2).sum(1),1e-6),0,1); c=a+(b-a)*t[:,None]; d=np.hypot(*(c-q).T); k=d.argmin(); return c[k],d[k]
isb=lambda q:bld[int(np.clip((y1-q[1])/r,0,H-1)),int(np.clip((q[0]-x0)/r,0,W-1))]>.5
for b in s['village']:
    if not b['m']: continue
    o,e,f=map(np.array,(b['o'],b['e'],b['f'])); P=lambda a,v:o+e*a+f*v
    for m in b['m']:
        a0,a1=m['u']; fe=m['lean']['v'] if 'lean' in m else m['v'][1]+1.3; bk=m['v'][0]
        rooms=[w for w in m['lean']['w']] if 'lean' in m else [[a0,a1]]
        for w in (rooms if 'lean' in m else []): cv2.fillPoly(beds,[px([P(w[0]-.3,fe-1),P(w[1]+.3,fe-1),P(w[1]+.3,fe+1.25),P(w[0]-.3,fe+1.25)])],1.,cv2.LINE_AA,3); n=int((w[1]-w[0])/1.0)+1; shr+=[[*P(np.clip(w[0]+(k+.5)*(w[1]-w[0]+.4)/n,w[0],w[1]),fe+.55),rg.uniform(.6,1.05)] for k in range(n)]
        if 'lean' in m:
            pw=(a1-a0)/max(1,round((a1-a0)/(8.8 if a1-a0<10 or 15<a1-a0<19 else 11.2))); c=a0+pw/2
            while c<a1:
                q=P(c,fe-.3); g,d=near(q+f*1.2)
                for sd in(-1,1): L(foot,[P(c+sd*pw*.22,fe-.5),P(c+sd*pw*.12,fe+1.6),P(c,fe+2.6)],1.25)
                if d<16 and not any(isb(P(c,fe+2.6)*(1-t)+g*t) for t in np.linspace(.05,.9,12)): L(foot,[P(c,fe+2.4),g],1.4)
                c+=pw
    if b['type']=='B': # the lawn runs up to the flats; one loose shrub group beside each stair, and a walk to it
        for t0,t1,q in {635:[(3.2,5.6,13.2),(12.4,15,18.2),(31.5,34,18.1)],636:[(2.9,5.1,17.2),(21.8,24.5,15.5),(40,42.6,14.1)],648:[(11.2,13.6,12.1),(29.4,31.9,14.1)]}[b['id']%1000]:
            c=P((t0+t1)/2,q-.3); g,d=near(P((t0+t1)/2,q+2)); G1=b['id']%1000==635 and t0<4; L(foot,[c,(-18.7,-9.7),(-19.9,-7.9),(-21.7,-6.7),(-24,-6.25),(-27.6,-6.6)] if G1 else [c,P((t0+t1)/2,q+2),g],1.5) # the scan shows this walk curving round the tree to the parking lot
            for k in range(3): shr.append([*P(t0-1-.8*k,q-(1.6 if t0>3.5 else .6)+.3*k%2),rg.uniform(.65,.95)])
        continue
    for m,a,sg in((b['m'][0],b['m'][0]['u'][0],-1),(b['m'][-1],b['m'][-1]['u'][1],1)):
        v0,v1=m['v']; cv2.fillPoly(beds,[px([P(a,v0),P(a,v1+2),P(a+sg*1.35,v1+2),P(a+sg*1.35,v0)])],1.,cv2.LINE_AA,3)
        for v in np.arange(v0+1,v1+1.5,1.25):
            if rg.random()<.75: shr.append([*P(a+sg*.75,v),rg.uniform(.6,1.2)])
ga,gt=np.array([-25.7,-.5]),-.05; cv2.fillPoly(beds,[px([ga+np.array([np.cos(gt),np.sin(gt)])*a+np.array([-np.sin(gt),np.cos(gt)])*f for a,f in((0,0),(12.4,0),(12.4,-4.7),(0,-4.7))])],1.,cv2.LINE_AA,3) # residents' garden (garden.js)
shr=[q for q in shr if not(-23.5<q[0]<-10 and -13<q[1]<-7.5)] # open lawn here in the photos
for t in s['trees']:
    if t[2]>4.5 and t[0]!=-15.96: cv2.circle(beds,tuple(int(v) for v in px([t[:2]])[0]),int((.65+t[2]*.03)/r*8),1.,-1,cv2.LINE_AA,3)
q=next(b for b in s['village'] if b['id']==220911641); o_,e_,f_=map(np.array,(q['o'],q['e'],q['f'])); cv2.fillPoly(foot,[px([o_+e_*a+f_*v for a,v in((3.5,2.7),(-1.5,2.7),(-3.6,6.5),(-2.6,13.6),(.4,14.6),(3.5,14.6))])],1.,cv2.LINE_AA,3) # concrete yard at the community center
A,C,S=[M[...,k] for k in range(3)]; pav=np.maximum(A,foot); C2=np.where(vil>.5,foot,np.maximum(C,foot*vil)); A2=A*(1-foot*vil); nl,lb,stt,_=cv2.connectedComponentsWithStats((A2>.3).astype('u1')); A2[np.isin(lb,np.flatnonzero(stt[:,4]*r*r<40))&(vil>.5)]=0
SM=lambda a,s:cv2.GaussianBlur(a.astype('f4'),(0,0),s); hard=SM(np.clip((SM(A2,7)-.5)*5+.5,0,1),2); A2=np.where(vil>.5,hard,A2); C2=np.where(vil>.5,SM(np.clip((SM(C2,2.6)-.5)*4+.5,0,1),1.4),C2); A2=A2*(1-C2*vil)
S2=np.where(vil>.5,np.maximum(np.maximum(play,beds),np.clip(S-.55,0,1)*.9),S); S2=np.where(vil>.5,SM(S2,1.8),S2)*(1-np.maximum(A2,C2)); out=np.dstack([A2,C2,S2]).clip(0,1); cv2.imwrite('site/tex/mask.png',(out[...,::-1]*255).round().astype('u1'),[cv2.IMWRITE_PNG_COMPRESSION,9])
# curbs: the smoothed edge of the paving, except where a walk or a wall meets it
cur=[]; oc=cv2.dilate((C2>.35).astype('u1'),np.ones((5,5),'u1')); ob=cv2.dilate((bld>.4).astype('u1'),np.ones((5,5),'u1')); cs,_=cv2.findContours(((A2>.5)|((C2>.5)&(SM(A,7)>.5))).astype('u1'),cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE)
for c in cs:
    q=c[:,0].astype('f4'); n=len(q)
    if n<60: continue
    kq=np.stack([np.convolve(np.r_[q[-12:,k],q[:,k],q[:12,k]],np.hanning(27)[1:-1]/np.hanning(27).sum(),'same')[12:-12] for k in(0,1)],1); ii=q.astype(int); good=(vil[ii[:,1],ii[:,0]]>.5)&(oc[ii[:,1],ii[:,0]]==0)&(ob[ii[:,1],ii[:,0]]==0); run=[]
    for j in list(range(n))+[None]:
        if j is not None and good[j]: run.append(kq[j]); continue
        if len(run)>10: p_=cv2.approxPolyDP(np.array(run,'f4')[:,None],.45,False)[:,0]; cur.append([[round(float(x0+(a+.5)*r),2),round(float(y1-(b+.5)*r),2)] for a,b in p_])
        run=[]
s['curbs']=cur; print('curbs',len(cur),sum(np.hypot(*np.diff(np.array(c),axis=0).T).sum() for c in cur))
def ok(q): j,i=int((q[0]-x0)/r),int((y1-q[1])/r); return foot[i,j]<.3 and A2[i,j]<.4
shr=[[round(float(v),2) for v in q] for q in shr if ok(q)]; s['beds']=shr; json.dump(s,open('scene.json','w'),separators=(',',':')); import os; print(len(shr),out.shape,os.path.getsize('site/tex/mask.png')>>10)
cv2.imwrite('naip/mask_v.jpg',cv2.resize((out[...,::-1]*255).astype('u1')[1000:2500,950:2900],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
