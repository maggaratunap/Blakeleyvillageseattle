# The scan and the splat as standalone files.
import numpy as np,laspy,os
from pyproj import Transformer,CRS
from common import cx,cy,c
D='/mnt/project-files/blakeley-village/'; os.makedirs(D,exist_ok=True)
a=np.load('cloud.npz'); X,C,q=a['X'],a['C'],a['q']; E,N=Transformer.from_crs(3857,32610,always_xy=True).transform(X[:,0]/c+cx,X[:,1]/c+cy)
h=laspy.LasHeader(point_format=7,version='1.4'); h.offsets=[np.floor(E.min()),np.floor(N.min()),0]; h.scales=[.01]*3; h.add_crs(CRS.from_epsg(32610)); l=laspy.LasData(h); l.x,l.y,l.z=E,N,X[:,2]; l.intensity=q[:,3].astype('u2'); l.classification=q[:,4].astype('u1'); l.return_number=q[:,5].astype('u1'); l.number_of_returns=q[:,6].astype('u1'); rgb=(np.clip(C,0,1)*65535).astype('u2'); l.red,l.green,l.blue=rgb.T; l.write('scan.laz')
w=np.load('walls.npz'); keep=lambda P:(P[:,0]>-75)&(P[:,0]<158)&(P[:,1]>-108)&(P[:,1]<102)
k=keep(X); j=keep(w['X']); P=np.r_[X[k],w['X'][j]]; Cc=np.clip(np.r_[C[k],w['C'][j]],0,1); n=np.r_[a['n'][k],w['n'][j]].astype('f8'); r=np.r_[a['rad'][k],w['rad'][j]]
p=np.c_[-P[:,0],-(P[:,2]-12),-P[:,1]]; m=np.c_[-n[:,0],-n[:,2],-n[:,1]]; m/=np.linalg.norm(m,axis=1,keepdims=True); m*=np.where(m[:,2:]<0,-1,1); Q=np.c_[1+m[:,2],-m[:,1],m[:,0],np.zeros(len(m))]; Q/=np.linalg.norm(Q,axis=1,keepdims=True)
F=np.c_[p,(Cc-.5)/.28209479,np.full(len(p),3.),np.log(r*.55),np.log(r*.55),np.full(len(p),np.log(.012)),Q].astype('<f4'); names='x y z f_dc_0 f_dc_1 f_dc_2 opacity scale_0 scale_1 scale_2 rot_0 rot_1 rot_2 rot_3'.split()
with open('splat.ply','wb') as f: f.write(('ply\nformat binary_little_endian 1.0\nelement vertex %d\n'%len(F)+''.join('property float %s\n'%v for v in names)+'end_header\n').encode()); f.write(F.tobytes())
import shutil; shutil.copy('scan.laz',D+'blakeley-village-2021-scan.laz'); shutil.copy('splat.ply',D+'blakeley-village-2021-splat.ply'); print(len(X),len(F),[os.path.getsize(D+f)>>20 for f in sorted(os.listdir(D)) if '.' in f])
