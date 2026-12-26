# Copied from gi.py by rooms.py: the light walker both bakes share.
import numpy as np
from numba import njit,prange
@njit(parallel=True,cache=True,fastmath=True)
def march(al,Ep,Em,N,K,L,sky,w0,w1,w2,sg,s1,s2):
    # L[a,b,c,ch]: light arriving from direction w. Slices are walked from the source side; each reads the slice before it, shifted by the slope.
    na,nb,ncc=al.shape;i1=int(np.floor(s1));i2=int(np.floor(s2));f1=s1-i1;f2=s2-i2;nc=L.shape[3];W=np.array([(1-f1)*(1-f2),f1*(1-f2),(1-f1)*f2,f1*f2],dtype=np.float32)
    for q in range(na):
        a=na-1-q if sg>0 else q;a1=a+sg
        for b in prange(nb):
            r=np.zeros(4,np.float32)
            for c in range(ncc):
                r[:]=0
                for e in range(4):
                    we=W[e]
                    if we<1e-4: continue
                    b1=np.int64(b)+i1+(e&1);c1=c+i2+(e>>1)
                    if a1<0 or a1>=na or b1<0 or b1>=nb or c1<0 or c1>=ncc:
                        for ch in range(nc): r[ch]+=we*sky[ch]
                        continue
                    t=al[a1,b1,c1]
                    if t<1:
                        for ch in range(nc): r[ch]+=we*(1-t)*L[a1,b1,c1,ch]
                    if t>0 and nc>1:
                        g=N[a1,b1,c1,0]*w0+N[a1,b1,c1,1]*w1+N[a1,b1,c1,2]*w2
                        for ch in range(1,nc): r[ch]+=we*t*K[a1,b1,c1,ch-1]*(Ep[a1,b1,c1,ch-1] if g<0 else Em[a1,b1,c1,ch-1])
                for ch in range(nc): L[a,b,c,ch]=r[ch]
def sweep(w,al,Ep,Em,N,K,sky,L):
    d=(w[2],w[1],w[0]);ax=int(np.argmax(np.abs(d)));P=(ax,(ax+1)%3,(ax+2)%3);tr=lambda F:F.transpose(*P,3) if F.shape[0]>1 else F
    march(al.transpose(P),tr(Ep),tr(Em),tr(N),tr(K),tr(L),np.array(sky,'f4'),*w,1 if d[ax]>0 else -1,d[P[1]]/abs(d[ax]),d[P[2]]/abs(d[ax]))
