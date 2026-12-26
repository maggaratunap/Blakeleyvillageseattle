import numpy as np
from scipy import ndimage as nd
P=np.load('loc.npy'); X0,Y1=-215,221; R=.5; W=int(460/R); H=int(402/R)
def g(m,f,init):
    q=P[m]; i=((Y1-q[:,1])/R).astype(int); j=((q[:,0]-X0)/R).astype(int); k=(i>=0)&(i<H)&(j>=0)&(j<W); a=np.full((H,W),init); f.at(a,(i[k],j[k]),q[k,2]); a[np.abs(a)>1e8]=np.nan; return a
def fill(a): return a[tuple(nd.distance_transform_edt(np.isnan(a),return_distances=False,return_indices=True))]
G=P[:,4]==2; s=g(G,np.add,0.); n=np.zeros((H,W)); q=P[G]; np.add.at(n,(((Y1-q[:,1])/R).astype(int).clip(0,H-1),((q[:,0]-X0)/R).astype(int).clip(0,W-1)),1); a=np.where(n>0,s/np.maximum(n,1),np.nan)
hole=np.isnan(a); f=fill(a); sm=nd.gaussian_filter(f,8); w=nd.gaussian_filter(hole.astype(float),2); d=nd.gaussian_filter(f,.8)
big=nd.binary_opening(hole,iterations=5); w=np.clip(nd.gaussian_filter(big.astype(float),2)*1.5,0,1); d=d*(1-w)+sm*w
np.save('dtm.npy',d.astype('f4')); print(d.min(),d.max(),hole.mean())
