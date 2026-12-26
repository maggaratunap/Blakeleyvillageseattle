import pickle,numpy as np
from planes import *
o=pickle.load(open('vill.pkl','rb'))
for i in VILLAGE:
    s=o[i]; lo=s['lo']; print('\n',i,'ang',np.degrees(s['a']).round(1))
    H,W=s['H'],s['W']; Mi=s['M'].T
    # ground round the footprint, sampled in building frame
    y,x=np.nonzero(cv2.dilate(s['poly'],np.ones((13,13),'u1'))-cv2.dilate(s['poly'],np.ones((7,7),'u1')))
    uv=np.c_[(x+.5)*R+lo[0],(y+.5)*R+lo[1]]; g=ground(*(uv@Mi.T).T); 
    um,vm=uv.mean(0)
    print(' ground S(v-)',np.round([g[(uv[:,1]<vm-3)&(np.abs(uv[:,0]-u)<2.5)].mean() if ((uv[:,1]<vm-3)&(np.abs(uv[:,0]-u)<2.5)).any() else 0 for u in np.arange(lo[0]+3,lo[0]+W*R,6)],1),'N',np.round([g[(uv[:,1]>vm+3)&(np.abs(uv[:,0]-u)<2.5)].mean() if ((uv[:,1]>vm+3)&(np.abs(uv[:,0]-u)<2.5)).any() else 0 for u in np.arange(lo[0]+3,lo[0]+W*R,6)],1))
    for z,co in enumerate(s['planes']):
        m=s['lab']==z
        if m.sum()<30: continue
        y,x=np.nonzero(m); u=(x+.5)*R; v=(y+.5)*R; ub=np.percentile(u,[2,98]);vb=np.percentile(v,[2,98])
        h=lambda U,V: co@[U+lo[0],V+lo[1],1]; um=ub.mean()
        print(f' {z:2d} u {ub[0]:5.1f}-{ub[1]:5.1f} v {vb[0]:5.1f}-{vb[1]:5.1f} slope {co[0]:5.2f} {co[1]:5.2f} z@v0 {h(um,vb[0]):5.1f} z@v1 {h(um,vb[1]):5.1f} area {m.sum()*R*R:4.0f}')
