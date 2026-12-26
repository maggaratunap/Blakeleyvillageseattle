# Clouds without their sun, from the two Poly Haven sky photos: site/tex/clouds.webp. Red: how much cloud covers a spot on a fair day; green: how bright that cloud is; blue: brightness of an overcast sky. The page colours them for the hour (air.js).
import numpy as np,cv2,sys
lin=lambda a:np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4);W,H=2048,520
def load(n): return lin(cv2.resize(cv2.imread(f'{sys.argv[1]}/sky_{n}.jpg'),(W,H),interpolation=cv2.INTER_AREA)[...,::-1].astype('f4')/255)
def patch(F,cx,cy,rx,ry,shift): # hides the sun behind another part of the same sky
    y,x=np.mgrid[:H,:W];d=np.hypot((x-cx*W)/(rx*W),(y-cy*H)/(ry*H));m=np.clip(1.6-1.6*d,0,1)[...,None] if F.ndim==3 else np.clip(1.6-1.6*d,0,1);m=m*m*(3-2*m);return F*(1-m)+np.roll(F,int(shift*W),1)*m
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
n=load('noon');L=n@np.array([.3,.6,.1]);r=n[...,0]/np.maximum(n[...,2],1e-4);a=sm(.34,.62,r);print('ratio',np.quantile(r,[.05,.25,.5,.75,.95]).round(2));low=np.arange(H)[:,None]/H;a=a*(1-.55*sm(.86,1.,low))
g=np.clip(L/np.quantile(L[a>.8],.97),0,1)**.5;a=cv2.GaussianBlur(a.astype('f4'),(0,0),1.6);a=np.clip(a*(.55+.9*sm(.25,.62,g)),0,1);a=patch(a,.5,.46,.12,.30,.175);g=patch(g,.5,.44,.14,.34,.175)
o=load('cloudy')@np.array([.3,.6,.1]);o=np.minimum(o,np.quantile(o,.96));o=o/cv2.GaussianBlur(o,(0,0),70);o=patch(o,.505,.74,.11,.24,.24);o=np.clip(.5+(o-1)*.62,0,1)
im=np.dstack([a,g,o]);s=16;f=np.linspace(0,1,s)[None,:,None];im[:,-s:]=im[:,-s:]*(1-f)+im[:,:1]*f
cv2.imwrite('site/tex/clouds.webp',(im.clip(0,1)*255).round().astype('u1')[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,90]);v=[cv2.cvtColor((im[...,i]*255).astype('u1'),cv2.COLOR_GRAY2BGR) for i in range(3)];cv2.imwrite('/tmp/cl.jpg',np.vstack(v))
