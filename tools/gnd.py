import numpy as np,cv2
from planes import *
# ground intensity + low-object height maps, 0.25 m grid over the village
x0,y0,x1,y1=-90,-112,165,130; r=.25; W,H=int((x1-x0)/r),int((y1-y0)/r)
m=(P[:,0]>x0)&(P[:,0]<x1)&(P[:,1]>y0)&(P[:,1]<y1)&(P[:,4]!=18)&(P[:,4]!=7); q=P[m]; h=q[:,2]-ground(q[:,0],q[:,1])
j=((q[:,0]-x0)/r).astype(int); i=((y1-q[:,1])/r).astype(int)
g=(h<.25)&(q[:,5]==q[:,6])&(q[:,6]==1); s=np.zeros((H,W));n=np.zeros((H,W)); np.add.at(s,(i[g],j[g]),q[g,3]); np.add.at(n,(i[g],j[g]),1)
k=cv2.GaussianBlur(n,(0,0),1.2); I=cv2.GaussianBlur(s,(0,0),1.2)/np.maximum(k,1e-3); I[k<.02]=0
print(np.percentile(I[I>0],[1,10,30,50,70,90,99]))
v=(np.clip((I-np.percentile(I[I>0],2))/(np.percentile(I[I>0],97)-np.percentile(I[I>0],2)),0,1)*255).astype('u1')
mx=np.zeros((H,W)); np.maximum.at(mx,(i,j),h); im=np.dstack([v,v,v]); lo=(mx>.5)&(mx<2.6); hi=mx>=2.6; im[lo]=im[lo]//3+[0,60,160]; im[hi]=im[hi]//3+np.array([20,70,20])
import common
for w,t,p in WAYS:
    pp=np.c_[(p[:,0]-x0)/r,(y1-p[:,1])/r].astype('i4')
    if 'building' in t: cv2.polylines(im,[pp],0,(255,255,0),1)
    elif 'highway' in t: cv2.polylines(im,[pp],0,(0,255,255) if t['highway'] in('footway','path','cycleway','steps') else (0,140,255),1)
cv2.imwrite('int.png',cv2.resize(im,None,fx=1.6,fy=1.6))
for w,t,p in WAYS:
    if 'highway' in t and (np.abs(p[:,0]-20)<130).any() and (np.abs(p[:,1])<100).any(): print(w,{k:v for k,v in t.items() if k in('highway','surface','service','width','name','footway','covered','handrail','step_count','lit','incline')},len(p))
