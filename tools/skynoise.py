# Tiling noise volume for the clouds: red = billows with holes (Perlin-Worley), green = fine cells.
import numpy as np, numba as nb
N=128; rng=np.random.default_rng(7)
def worley(f,N=N):
    P=rng.random((f,f,f,3)).astype('f4')
    return _w(P,f,N)
@nb.njit(parallel=True,fastmath=True)
def _w(P,f,N):
    o=np.empty((N,N,N),np.float32)
    for k in nb.prange(N):
        for j in range(N):
            for i in range(N):
                x=i*f/N;y=j*f/N;z=k*f/N;a=int(x);b=int(y);c=int(z);m=9.
                for u in range(-1,2):
                    for v in range(-1,2):
                        for w in range(-1,2):
                            q=P[(c+w)%f,(b+v)%f,(a+u)%f];d=(a+u+q[0]-x)**2+(b+v+q[1]-y)**2+(c+w+q[2]-z)**2
                            if d<m:m=d
                o[k,j,i]=max(0.,1-np.sqrt(m))
    return o
def perlin(f,N=N):
    G=rng.normal(size=(f,f,f,3)).astype('f4');G/=np.linalg.norm(G,axis=-1,keepdims=True);return _p(G,f,N)
@nb.njit(parallel=True,fastmath=True)
def _p(G,f,N):
    o=np.empty((N,N,N),np.float32)
    s=lambda t:t*t*t*(t*(t*6-15)+10)
    for k in nb.prange(N):
        for j in range(N):
            for i in range(N):
                x=i*f/N;y=j*f/N;z=k*f/N;a=int(x);b=int(y);c=int(z);x-=a;y-=b;z-=c;r=0.
                for w in range(2):
                    for v in range(2):
                        for u in range(2):
                            g=G[(c+w)%f,(b+v)%f,(a+u)%f]
                            r+=(g[0]*(x-u)+g[1]*(y-v)+g[2]*(z-w))*(s(x) if u else 1-s(x))*(s(y) if v else 1-s(y))*(s(z) if w else 1-s(z))
                o[k,j,i]=r
    return o
fb=lambda F,fs:sum(F(f)*.5**i for i,f in enumerate(fs))/sum(.5**i for i in range(len(fs)))
p=fb(perlin,(4,8,16,32));p=(p-p.min())/(p.max()-p.min());w=fb(worley,(5,10,20))
r=(p-(1-w)*0)/(1);r=np.clip((p-(w-1))/(1-(w-1)),0,1)
g=fb(worley,(10,20,40))
n=lambda a:np.clip((a-np.quantile(a,.002))/(np.quantile(a,.998)-np.quantile(a,.002)),0,1)
o=np.stack([n(r),n(g)],-1);(o*255).round().astype('u1').tofile('sky/noise.bin');print(o.mean((0,1,2)),o.std((0,1,2)))
