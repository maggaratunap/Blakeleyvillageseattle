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
# conifer branch card with needles, transparent
im=np.zeros((512,512,4),'u1'); S=8
def ln(p,q,c,w): cv2.line(im,tuple(int(a*S) for a in p),tuple(int(a*S) for a in q),(*c,255),w,cv2.LINE_AA,3)
def twig(p,a,L,d):
    q=(p[0]+np.cos(a)*L,p[1]+np.sin(a)*L); ln(p,q,(52,70,84),3 if d==0 else 2)
    n=int(L/3.4)
    for i in range(n):
        f=(i+.5)/n; s=(p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f)
        for sg in(-1,1):
            b=a+sg*rg.uniform(.6,1.1); l=rg.uniform(7,11)*(1-.45*f); g=rg.integers(95,170); ln(s,(s[0]+np.cos(b)*l,s[1]+np.sin(b)*l),(int(g*.50),int(g*.95),int(g*.70)),2)
    if d<2:
        k=13 if d==0 else 5
        for i in range(k):
            f=.12+.8*i/k; s=(p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f)
            for sg in(-1,1): twig(s,a+sg*rg.uniform(.6,.85),L*(.52 if d==0 else .42)*(1-.6*f)*rg.uniform(.85,1.1),d+1)
twig((256,506),-np.pi/2,470,0)
a=im[...,3]; b=im[...,:3].astype('f4'); k=(a>60).astype('f4')[...,None]; f=b*k
for s in(5,15,61,201): q=cv2.blur(k,(s,s))[...,None]; f=np.where(k>0,b,np.where((f.sum(2,keepdims=True)>0),f,cv2.blur(b*k,(s,s))/np.maximum(q,1e-3)*(q>.002)))
cv2.imwrite(O+'needle.webp',np.dstack([f.clip(0,255),a]).astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,86]); print((a>128).mean())
# bare spring twigs with a few buds, transparent
im=np.zeros((512,512,4),'u1'); rg=np.random.default_rng(3)
def spray(p,a,L,d):
    n=5; P=[p]
    for i in range(n): a+=rg.normal(0,.09); P.append((P[-1][0]+np.cos(a)*L/n,P[-1][1]+np.sin(a)*L/n))
    g=int(rg.integers(105,150)); [ln(u,v,(int(g*.88),int(g*.94),g),[5,3,2,1][d]) for u,v in zip(P,P[1:])]
    if d==3: return
    for i in range(1,n+1):
        for sg in(-1,1):
            if rg.random()<.85: spray(P[i],a+sg*rg.uniform(.45,.85),L*rg.uniform(.42,.6)*(1-.09*i),d+1)
spray((256,508),-np.pi/2,330,0); a=im[...,3]; f=np.full((512,512,3),(108,114,120),'u1'); f[a>90]=im[...,:3][a>90]; cv2.imwrite(O+'twig.webp',np.dstack([f,a]),[cv2.IMWRITE_WEBP_QUALITY,88]); print((a>90).mean())
# leaf cards, near white so each plant can be tinted: 'leaf' = lobed maple-like leaves on a spray, 'sprig' = small oval evergreen leaves
def card(name,n,shape,size,seed,spread,q=84):
    global im; rg=np.random.default_rng(seed); M=1024; im=np.zeros((M,M,4),'u1'); Z=8
    def poly(P,c): cv2.fillPoly(im,[np.round(P*Z).astype('i4')],(*[int(v) for v in np.clip(c,0,255)],255),cv2.LINE_AA,3)
    st=[]
    for k in range(9 if spread else 14):
        a=-np.pi/2+((k*.618)%1-.5)*2.5+rg.normal(0,.05); L=rg.uniform(.55,.98)*M*(.86-.32*abs(((k*.618)%1-.5)*2)); p=np.array([M/2,M*.93]); P=[p]
        for s in range(10): a+=rg.normal(0,.09); p=p+np.array([np.cos(a),np.sin(a)])*L/10; P.append(p.copy())
        st.append(P); cv2.polylines(im,[np.round(np.array(P)*Z).astype('i4')],False,(70,84,96,255),4,cv2.LINE_AA,3)
    it=[]
    for k in range(n):
        P=st[rg.integers(len(st))]; j=rg.uniform(1.2,9.99); q0=P[int(j)]+(P[int(j)+1]-P[int(j)])*(j%1); it.append((rg.random(),q0+rg.normal(0,spread,2)))
    for z,c in sorted(it,key=lambda v:v[0]):
        a=rg.uniform(0,6.28); s=size*rg.uniform(.7,1.2); sq=rg.uniform(.45,1.); R=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]]); P=(shape*s*[1,sq])@R.T+c; b=(95+150*z)*rg.uniform(.85,1.08); w=rg.normal(0,.03); col=np.array([b*(.90-w),b,b*(.95+w)])
        poly(P,col); mid=len(P)//2
        half=np.vstack([P[:mid+1]]); poly(half,col*.86)
        for t in (shape[mid],)+((shape[mid-4],shape[mid+4]) if len(shape)>14 else ()): e=(t*s*[1,sq]*.85)@R.T+c; o=(shape[0]*s*[1,sq])@R.T+c; cv2.line(im,tuple(np.round(o*Z).astype(int).tolist()),tuple(np.round(e*Z).astype(int).tolist()),(*[int(v) for v in np.clip(col*1.12,0,255)],255),2,cv2.LINE_AA,3)
    a=cv2.resize(im[...,3],(512,512),interpolation=cv2.INTER_AREA); b=im[...,:3].astype('f4'); k=(im[...,3]>60).astype('f4')[...,None]; f=b*k
    for s in(9,31,121,401): q_=cv2.blur(k,(s,s))[...,None]; f=np.where((f.sum(2,keepdims=True)>0),f,cv2.blur(b*k,(s,s))/np.maximum(q_,1e-3)*(q_>.002))
    r=np.dstack([cv2.resize(f.clip(0,255),(512,512),interpolation=cv2.INTER_AREA),a]).astype('u1'); cv2.imwrite(O+name+'.webp',r,[cv2.IMWRITE_WEBP_QUALITY,q]); print(name,(a>128).mean()); return r
lobes=np.array([[0,1],[.10,.55],[.42,.62],[.36,.38],[.78,.30],[.66,.08],[1.0,-.22],[.60,-.24],[.62,-.52],[.28,-.44],[0,-1.05]]); mp=np.vstack([lobes,lobes[-2:0:-1]*[-1,1]])
th=np.linspace(0,2*np.pi,13)[:-1]+np.pi/2; ov=np.c_[np.cos(th)*.42,np.sin(th)*(1+.0*th)]; ov=np.vstack([ov])
A=card('leaf',300,mp,42,5,42); B_=card('sprig',1300,ov,25,9,30)
im0=np.hstack([v[...,:3]*(v[...,3:]>110) for v in(A,B_)]); cv2.imwrite('ref/leaf.png',im0)
can=np.vstack([np.hstack([cv2.imread(O+'siding_c.jpg'),cv2.imread(O+'shingle_c.jpg')])]); cv2.imwrite('tx.png',np.hstack([cv2.resize(can,(1000,500)),cv2.resize(im0[:, :512],(500,500))]))
