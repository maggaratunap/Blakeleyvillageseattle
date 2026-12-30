# Wear of paint, wood and concrete as one repeating picture, 4 m wide (site/tex/wear.webp). Made up, not photographed.
# Red: broad blotches, where paint has faded or dirt settled. Green: dirt that rain has washed down in streaks. Blue: how easily paint flakes off there; long along the boards.
import numpy as np,cv2
N=1024; R=np.random.default_rng(8)
def fbm(kx,ky,o=5,g=.55): # noise that repeats, kx by ky cells across
    s=np.zeros((N,N),'f4'); a=1.; t=0
    for i in range(o):
        n=R.random((ky<<i,kx<<i)).astype('f4') if (ky<<i)<=N and (kx<<i)<=N else None
        if n is None: break
        n=np.tile(n,(3,3)); n=cv2.resize(n,(3*N,3*N),interpolation=cv2.INTER_CUBIC)[N:2*N,N:2*N]; s+=a*n; t+=a; a*=g
    s=(s-s.mean())/s.std(); return s
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
red=sm(-2.1,2.1,fbm(3,3,7,.62)+.25*fbm(40,40,3))
g=np.zeros((N,N),'f4'); Y=np.arange(N)
for _ in range(420):
    x=R.random()*N; y=R.random()*N; L=R.uniform(.25,1.9)*N/4; w=R.uniform(.004,.028)*N/4*(1 if R.random()<.8 else 2.2); s=R.uniform(.25,.9); d=(Y-y)%N; e=np.where(d<L,np.minimum(d/(.03*N),1)*(1-d/L)**1.1,0); wob=x+1.6*np.sin(Y/N*2*np.pi*R.integers(1,4)+R.random()*6)
    for j in np.nonzero(e)[0]:
        xs=np.arange(int(wob[j]-3*w-1),int(wob[j]+3*w+2)); g[j,xs%N]+=s*e[j]*np.exp(-((xs-wob[j])/w)**2)
g=np.clip(1-np.exp(-g),0,1)*(.6+.4*sm(-1.5,1.5,fbm(60,12,3)))
b=fbm(14,56,5,.62)+.55*fbm(4,5,4); b=sm(-2.6,3.0,b)
im=np.clip(np.dstack([b,g,red])*255,0,255).astype('u1'); cv2.imwrite('site/tex/wear.webp',im,[cv2.IMWRITE_WEBP_QUALITY,101]); print([np.percentile(c,[5,50,95,99]).round(2).tolist() for c in (red,g,b)])
import os; print(os.path.getsize('site/tex/wear.webp'))
