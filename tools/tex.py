import numpy as np,cv2
rg=np.random.default_rng(7); O='site/tex/'
def noise(h,w,fy,fx): 
    a=rg.random((fy,fx)).astype('f4'); a=np.pad(a,1,mode='wrap'); b=cv2.resize(a,(int(w*(fx+2)/fx),int(h*(fy+2)/fy)),interpolation=cv2.INTER_CUBIC); y,x=int(h/fy),int(w/fx); return b[y:y+h,x:x+w]
def nrm(h,k):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k; n=np.dstack([-gx,gy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True); return ((n*.5+.5)*255).astype('u1')
def out(n,rgb,h,k,q=86): cv2.imwrite(O+n+'_c.jpg',(rgb[...,::-1]*255).clip(0,255).astype('u1'),[1,q]); cv2.imwrite(O+n+'_n.jpg',nrm(h,k)[...,::-1],[1,88])
# lap siding, 2.4 m square, 16 boards of 15 cm; neutral light so it can be tinted
N=1024; y,x=np.mgrid[:N,:N].astype('f4'); B=16; row=(y//(N/B)).astype(int); t=(y%(N/B))/(N/B)
tone=rg.normal(0,.018,B)[row]; grain=(noise(N,N,512,10)-.5)*.045+(noise(N,N,300,40)-.5)*.03; blot=(noise(N,N,6,8)-.5)*.04
v=.80+tone+grain+blot; joint=np.zeros((N,N),'f4')
for b in range(B):
    for jx in rg.integers(0,N,1): joint[(row==b)&(np.abs(x-jx)<1.3)]=1
    for k in range(3): cx,cy=rg.integers(0,N),b*N/B+rg.uniform(.25,.8)*N/B; v-=.03*np.exp(-(((x-cx)/5)**2+((y-cy)/3)**2))
sh=np.clip(1-t/.10,0,1); v=v*(1-.62*sh)*(1-.12*joint)*(1.0-.12*np.clip((t-.86)/.14,0,1))
c=np.dstack([v*1.0,v*(.985+.03*blot),v*(.96+.06*blot)]); out('siding',c,t*9+grain*4-joint*1,.55)
# laminated asphalt shingles, 2 m square, 14 courses
B=14; h=np.zeros((N,N),'f4'); v=np.zeros((N,N),'f4'); ch=N/B; r=(y//ch).astype(int).clip(0,B-1); t=(y-r*ch)/ch
for b in range(B):
    e=np.sort(rg.integers(0,N,13)); id_=np.searchsorted(e,x[0]); id_%=13; tn=rg.normal(0,.09,13)[id_]; hh=(rg.random(13)<.55)[id_].astype('f4'); m=r==b; v[m]=np.broadcast_to(tn,(N,N))[m]; h[m]=np.broadcast_to(hh,(N,N))[m]
g=rg.normal(0,.10,(N,N)).astype('f4'); g=cv2.GaussianBlur(g,(0,0),.8)*1.6; mo=np.clip(noise(N,N,9,7)-.62,0,1)*.8
v=.55+v+g+(noise(N,N,4,5)-.5)*.14; edge=np.clip(1-t/.13,0,1); v*=1-.5*edge; c=np.dstack([v*1.0,v*.985+mo*.05,v*.95-mo*.06]); out('shingle',c,h*3*(1-edge)+t*3+g*6,.5)
# leaves and needles: leaves.py
can=np.vstack([np.hstack([cv2.imread(O+'siding_c.jpg'),cv2.imread(O+'shingle_c.jpg')])]); cv2.imwrite('tx.png',np.hstack([cv2.resize(can,(1000,500)),cv2.resize(im0[:, :512],(500,500))]))
