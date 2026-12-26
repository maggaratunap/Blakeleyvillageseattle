# Light bouncing from many sun positions at once: like the walker in gi.py, but each channel is one hour and the surfaces have a single gray value.
import numpy as np
from numba import njit,prange
@njit(parallel=True,cache=True,fastmath=True)
def march(al,Ep,Em,N,G,L,sky,w0,w1,w2,sg,s1,s2):
    na,nb,ncc=al.shape;i1=int(np.floor(s1));i2=int(np.floor(s2));f1=s1-i1;f2=s2-i2;nc=L.shape[3];W=np.array([(1-f1)*(1-f2),f1*(1-f2),(1-f1)*f2,f1*f2],dtype=np.float32)
    for q in range(na):
        a=na-1-q if sg>0 else q;a1=a+sg
        for b in prange(nb):
            for c in range(ncc):
                r=L[a,b,c]
                for ch in range(nc): r[ch]=0
                for e in range(4):
                    we=W[e]
                    if we<1e-4: continue
                    b1=np.int64(b)+i1+(e&1);c1=c+i2+(e>>1)
                    if a1<0 or a1>=na or b1<0 or b1>=nb or c1<0 or c1>=ncc:
                        for ch in range(nc): r[ch]+=we*sky[ch]
                        continue
                    t=al[a1,b1,c1]
                    if t<1:
                        u=np.float32(we*(1-t));s=L[a1,b1,c1]
                        for ch in range(nc): r[ch]+=u*s[ch]
                    if t>0:
                        g=N[a1,b1,c1,0]*w0+N[a1,b1,c1,1]*w1+N[a1,b1,c1,2]*w2;u=np.float32(we*t*G[a1,b1,c1]);s=Ep[a1,b1,c1] if g<0 else Em[a1,b1,c1]
                        for ch in range(nc): r[ch]+=u*s[ch]
def sweep(w,al,Ep,Em,N,G,sky,L):
    d=(w[2],w[1],w[0]);ax=int(np.argmax(np.abs(d)));P=(ax,(ax+1)%3,(ax+2)%3);tr=lambda F:F.transpose(*P,3)
    march(al.transpose(P),tr(Ep),tr(Em),tr(N),G.transpose(P),tr(L),np.array(sky,'f4'),*w,1 if d[ax]>0 else -1,d[P[1]]/abs(d[ax]),d[P[2]]/abs(d[ax]))
@njit(parallel=True,cache=True,fastmath=True)
def direct(S,L,N,al,sd,ch,leaf): # what the sun itself gives both sides of every surface cell, for sunlight of strength 1
    nz,ny,nx=al.shape
    for z_ in prange(1,nz-1):
        z=np.int64(z_)
        for y in range(1,ny-1):
            for x in range(1,nx-1):
                if al[z,y,x]<=.01: continue
                n=N[z,y,x];soft=abs(n[0])+abs(n[1])+abs(n[2])<.1
                for s in range(2):
                    g=1. if s==0 else -1.;a=min(max(x+int(round(n[0]*g*1.25)),0),nx-1);b=min(max(y+int(round(n[1]*g*1.25)),0),ny-1);c=min(max(z+int(round(n[2]*g*1.25)),0),nz-1);k=(n[0]*sd[0]+n[1]*sd[1]+n[2]*sd[2])*g
                    if soft and leaf: k=.35
                    S[s,z,y,x,ch]=max(0.,k)*L[c,b,a,0]/np.pi
@njit(parallel=True,cache=True,fastmath=True)
def surf(S,B,N,al,E): # direct light plus the bounced light just in front of the surface
    nz,ny,nx=al.shape
    for z_ in prange(1,nz-1):
        z=np.int64(z_)
        for y in range(1,ny-1):
            for x in range(1,nx-1):
                if al[z,y,x]<=.01: continue
                n=N[z,y,x]
                for s in range(2):
                    g=1. if s==0 else -1.;a=min(max(x+int(round(n[0]*g*1.25)),0),nx-1);b=min(max(y+int(round(n[1]*g*1.25)),0),ny-1);c=min(max(z+int(round(n[2]*g*1.25)),0),nz-1);e=E[s,z,y,x];v=B[c,b,a];u=S[s,z,y,x]
                    for ch in range(B.shape[3]): e[ch]=u[ch]+v[ch]
@njit(parallel=True,cache=True,fastmath=True)
def add(B,L,w):
    for z in prange(B.shape[0]):
        for y in range(B.shape[1]):
            for x in range(B.shape[2]):
                b=B[z,y,x];l=L[z,y,x]
                for ch in range(B.shape[3]): b[ch]+=l[ch]*w
