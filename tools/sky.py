# Bakes the skies of every daylight hour: site/data/sky_<season>_<part>.bin, three hours in one file.
import numpy as np,cv2,json,subprocess,struct,sys
from concurrent.futures import ThreadPoolExecutor
C='sky/';W,H=4096,1024
COV={'spring':.47,'summer':.38,'autumn':.48,'winter':.46};LM=3.0;LO={'spring':.20,'summer':.13,'autumn':.26,'winter':.24}
def fill(a,op):
    w=np.clip(op,0,1)+1e-6;o=a.copy();n=a*w;d=w.copy()
    out=np.zeros_like(a);left=np.ones_like(a)
    for s in (1.2,4,14,50):
        q=cv2.GaussianBlur(n,(0,0),s,borderType=cv2.BORDER_REPLICATE);p=cv2.GaussianBlur(w,(0,0),s,borderType=cv2.BORDER_REPLICATE)
        k=left*np.clip(p*12,0,1) if s>1.3 else left*np.clip(p*3,0,1);out+=k*q/np.maximum(p,1e-7);left-=k
    return out+left*a[op>.3].mean()
def sky(tag,kind,el,az,cov,seed,wx,wz,cir,q=78,steps=144):
    subprocess.run([C+'cloud',C+tag+'.f',str(kind),str(el),str(az),str(W),str(H),str(steps),str(cov),str(seed),str(wx),str(wz),str(cir)],check=True)
    o=np.fromfile(C+tag+'.f','f4').reshape(H,W,3);import os;os.remove(C+tag+'.f');op=o[...,0]
    small=lambda a:cv2.resize(a,(W//2,H//2),interpolation=cv2.INTER_AREA)
    L=fill(small(o[...,1]),small(op));A=fill(small(o[...,2]),small(op))
    im=np.vstack([op,np.hstack([np.sqrt(np.clip(L/LM,0,1)),np.clip(A,0,1)])]).astype('f4')
    b=cv2.imencode('.webp',(im*255).round().astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,q])[1].tobytes();return b,o
def pack(name,blobs): open(f'site/data/{name}.bin','wb').write(struct.pack('<I',len(blobs))+b''.join(struct.pack('<I',len(b)) for b in blobs)+b''.join(blobs))
if __name__=='__main__':
    sun=json.load(open('sun.json'));tot=0;mean=[]
    for n,(s,hs) in enumerate(sun.items()):
        blobs=[]
        for i,(h,el,az) in enumerate(hs):
            seed=.13+.27*n
            for c in (COV[s],COV[s]-.06,COV[s]-.12,COV[s]-.2,COV[s]-.3):
                r=subprocess.run([C+'cloud','-','0',str(el),str(az),'0','0','0',str(c),str(seed),'0','0','1',str(LO[s]),str(LO[s]+.10),str(i*137+n*53)],capture_output=True,text=True)
                if r.returncode==0:break
            else: print('sun hidden',s,h);r.stdout='0 0'
            wx,wz=map(float,r.stdout.split());b,o=sky('x',0,el,az,c,seed,wx,wz,1);blobs.append(b);op=o[...,0]
            e=1.5707963*((np.arange(H)+.5)/H)**1.5;w=np.cos(e)*np.sqrt((np.arange(H)+.5)/H);w=(w/w.sum())[:,None]*np.ones((1,W))/W
            mean.append((s,h,round(float((op*w).sum()),2),round(float((op*o[...,1]*w).sum()/(op*w).sum()),2),round(float((op*o[...,2]*w).sum()/(op*w).sum()),2),c))
        for k in range(0,len(blobs),3): pack(f'sky_{s}_{k//3}',blobs[k:k+3])
        tot+=sum(map(len,blobs))
    print(*mean,sep='\n')
    b,_=sky('x',0,42,200,.42,.7,0,0,.6);out=[b]
    for kind,seed,g in ((1,.13,.5),(2,.4,.75),(2,.8,.55)):
        _,o=sky('x',kind,60,200,.5,seed,0,0,0);a=o[...,2]+.10*o[...,1];m=cv2.GaussianBlur(a,(0,0),180,borderType=cv2.BORDER_REPLICATE);im=np.clip(.5+g*(a/m-1)*2,0,1).astype('f4');print(kind,im.mean(),im.std(),np.quantile(im,[.01,.99]))
        out.append(cv2.imencode('.webp',(np.vstack([im,np.zeros((H//2,W),'f4')])*255).round().astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,82])[1].tobytes())
    pack('sky_rest',out);print(tot/1e6,sum(map(len,out))/1e6)
