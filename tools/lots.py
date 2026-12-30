# The village's parking, laid out from the 2021 scan: which stalls had a car, where the paving ends, planters and bin yards between the rows.
# Runs after beds.py and before pack.py. Works on copies in pre/ (what beds.py wrote), so it can be run again. Writes stalls, cars, curbs, shrubs and trees in scene.json and stamps site/tex/mask.png.
import json,cv2,numpy as np
from planes import P,ground
S=json.load(open('pre/scene.json')); M=cv2.imread('pre/mask.png')[...,::-1].astype('f4')/255; x0,y0,x1,y1=S['ext']; r=.125
rg=np.random.default_rng(4)
class Frame: # a along the row, f across it, with stalls opening to +f (or to -f where the row says so)
    def __init__(s,o,t): s.o=np.array(o,float); s.t=t; s.e=np.array([np.cos(t),np.sin(t)]); s.f=np.array([-s.e[1],s.e[0]])
    def __call__(s,pts): q=np.asarray(pts,float); return s.o+q[...,:1]*s.e+q[...,1:]*s.f
W=Frame((0,0),0); NE=Frame((47.2,3.6),-.837); WE=Frame((26,-19),1.06); TOP=Frame((25,12.5),.25); SE=Frame((8,-37),.9); END=Frame((109,-62),-np.pi/2)
lines=[]; stops=[]; cars=[]; curbs=[]; stamps=[]; clear=[]; ASPH,WALK,BED,GRASS=(1,0,0),(0,1,0),(0,0,1),(0,0,0)
def stamp(poly,kind): stamps.append((np.asarray(poly,float),kind))
def curb(pts): curbs.append(np.asarray(pts,float))
def height(c,u):
    v=np.array([-u[1],u[0]]); d=P[:,:2]-c; m=(abs(d@u)<2.2)&(abs(d@v)<.85)&(P[:,4]!=18)&(P[:,4]!=7); h=P[m,2]-ground(P[m,0],P[m,1]); h=h[(h>.4)&(h<2.7)]; return round(float(np.clip(np.percentile(h,97),1.3,2.3)),2) if len(h)>14 else 1.45
def park(c,u): # nose or tail 25 cm from the curb, as good as people park
    v=np.array([-u[1],u[0]]); p=c+v*rg.uniform(-.1,.1)+u*rg.uniform(-.05,.2); cars.append([round(float(p[0]),2),round(float(p[1]),2),round(float(np.arctan2(u[1],u[0])+rg.uniform(-.018,.018)),3),4.5,height(c,u)])
def row(F,a0,pitch,n,curbf,out,taken,depth=4.9,ends=(1,1)):
    # n stalls from a0; curbf = f of the curb, a number or a function of a; out = +1/-1; taken = which stalls had a car (from 0)
    g=curbf if callable(curbf) else lambda a:curbf; at=lambda a,d:F([a,g(a)+out*d]); u=F.f*out
    for i in range(n+1):
        if (i==0 and not ends[0]) or (i==n and not ends[1]): continue
        a=a0+i*pitch; lines.append([*at(a,.12),*at(a,depth)])
    for i in taken: park(at(a0+(i+.5)*pitch,2.62),u)
    return [at(a0+i*pitch,0) for i in range(n+1)]
# ---- the lot beside building C: ten stalls on the north walk, six on the east side, an island with bin yards at both ends
stamp([(-64.1,-35.7),(-28,-35.7),(-28,0),(-64.1,0)],ASPH)
stamp([(-65.6,-35.7),(-64.1,-35.7),(-64.1,0),(-62.9,0),(-62.9,3),(-65.6,3)],WALK); stamp([(-64.1,0),(-26,0),(-26,1.85),(-64.1,1.85)],WALK); stamp([(-28,-28.4),(-26.1,-28.4),(-26.1,.5),(-28,.5)],WALK)
stamp([(-61.6,-5.3),(-59.1,-5.3),(-59.1,-.05),(-61.6,-.05)],GRASS); stamp([(-32.95,-5.35),(-28,-5.35),(-28,-.05),(-32.95,-.05)],GRASS)
stamp([(-32.4,-23.9),(-28,-23.9),(-28,-28.4),(-32.4,-28.4),(-33.3,-27.5),(-33.3,-24.8)],BED); stamp([(-53.6,-23.35),(-44.15,-23.35),(-44.15,-18.2),(-53.6,-18.2)],GRASS); stamp([(-58.2,-28.2),(-53.6,-28.2),(-53.6,-18.2),(-58.2,-18.2)],WALK); stamp([(-44.15,-23.35),(-39.9,-23.35),(-39.9,-18.2),(-44.15,-18.2)],WALK)
clear.append([(-68,-39),(-26.2,-39),(-26.2,3),(-68,3)])
row(W,-59.05,2.6,10,0,-1,[0,1,2,3,4,6,7,8,9]); curb([(-59.1,-5.3),(-59.1,0),(-32.95,0),(-32.95,-5.35),(-28,-5.35),(-28,-23.9),(-32.4,-23.9),(-33.3,-24.8),(-33.3,-27.5),(-32.4,-28.4),(-26.2,-28.4)]); curb([(-59.1,-5.3),(-61.6,-5.3),(-61.6,-.05)])
E_=Frame((-28,-5.45),-np.pi/2); row(E_,0,2.5,6,0,-1,[0,1,2,3,5])
row(W,-57.48,2.52,7,-18.2,1,[2,4,6]); row(W,-52.44,2.52,5,-23.35,-1,[]); stops+=[[-52.44+2.52*(i+.5),-23.95,0] for i in range(5)]
curb([(-53.6,-18.2),(-44.15,-18.2),(-44.15,-23.35),(-53.6,-23.35),(-53.6,-18.2)])
for i in range(6): # yellow no-parking bars south of the east row
    x=-33+i*.62; lines.append([x,-23.6,x+1.4,-20.75,'y'])
lines.append([-64.1,-28.4,-64.1,-6,'r']) # red fire-lane line along the west walk
lines+=[[-33,-20.6,-28.15,-20.6,'y'],[-33,-20.6,-33,-23.75,'y']]
# ---- the drive: its south side runs straight past the lot (tree crowns had hidden the edge), then turns north past three stalls
sg=[(-64.1,-35.7),(-30,-35.7),(2,-35.6),(9,-35.5),(13.5,-35.2)]; sr=row(SE,7.3,2.8,3,-5.05,1,[0,1,2],ends=(1,1)); side=sg+[tuple(p) for p in sr]+[(23.4,-25.6),(23.5,-24.2),(23,-22.4)]
n=np.array(side); t=np.gradient(n,axis=0); t/=np.hypot(*t.T)[:,None]; off=n+np.c_[t[:,1],-t[:,0]]*1.75
stamp(side+[(17,-20),(12,-28.6),(-28,-28.6)],ASPH); stamp(side+list(off[::-1]),WALK); stamp([(23,-22.5),(24.9,-22.6),(26.8,-20.4),(25.2,-19.2)],WALK); curb(side); clear.append([(-68,-39),(9,-39),(16,-38.5),(25.5,-26),(25,-22.4),(20.5,-22.4),(14,-31.5),(-68,-31.5)])
# ---- west leg of the drive, in front of building K: six straight stalls, then five fanned round the bend
A=row(WE,3.95,2.57,6,-.75,1,[0,1,3,4,5]); fan=[(20.65,1.8,1.47),(23,.6,1.33),(25.5,.3,1.2),(28.15,-.75,1.0),(31.2,-2.45,.66)]; pr=(19.37,1.87,1.571); cs=[]
C=[np.array(c[:2]) for c in fan]; U=[np.array([np.cos(c[2]),np.sin(c[2])]) for c in fan]
for i,(c,u) in enumerate(zip(C,U)): p=WE(c); d=WE(c+u)-p; park(p,d)
for i in range(5):
    if i<4: m=(C[i]+C[i+1])/2; u=U[i]+U[i+1]; u/=np.hypot(*u)
    else: u=U[4]; m=C[4]+1.32*np.array([u[1],-u[0]])
    lines.append([*WE(m-u*2.45),*WE(m+u*2.3)]); cs.append(m-u*2.6)
K_=[(3.95,2.6)]+[(3.95+2.57*i,-.75) for i in range(7)]+[tuple(c) for c in cs]; k=np.array(K_); stamp(WE(k+[0,0]).tolist()+WE([[31,3],[26,8],[3.95,8]]).tolist(),ASPH)
b=k[1:]; t=np.gradient(b,axis=0); t/=np.hypot(*t.T)[:,None]; stamp(WE(b).tolist()+WE(b+np.c_[t[:,1],-t[:,0]]*1.7)[::-1].tolist(),WALK); curb(WE(k)); clear.append(WE([[2.5,-3.2],[20,-3.2],[31.5,-8],[33.2,-4.6],[31,4],[2.5,4]]))
# ---- north-east leg: rows of 9, 4, 3 and 9 with planters between them
ne=lambda a:float(np.interp(a,[0,20,30,37,43,73],[1.0,1.12,1.45,1.95,2.15,2.35])); q=np.arange(.35,72.71,.5)
stamp(NE([(a,ne(a)) for a in q]).tolist()+NE([[72.7,8.2],[72.7,9],[4,9],[.35,6.2]]).tolist(),ASPH); stamp(NE([(a,ne(a)) for a in q]).tolist()+NE([(a,ne(a)-1.75) for a in q[::-1]]).tolist(),WALK); clear.append(NE([[.3,-2.5],[74,-2.5],[74,8],[.3,5.4]]))
row(NE,.35,2.5,9,ne,1,range(9)); row(NE,27.7,2.5,4,ne,1,range(4)); row(NE,39.33,2.57,3,ne,1,range(3)); row(NE,49.3,2.6,9,ne,1,range(9))
isl=lambda a,b_:[(a,ne(a)),(a,ne(a)+3.9),(a+.5,ne(a)+4.6),(b_-.5,ne(b_)+4.6),(b_,ne(b_)+3.9),(b_,ne(b_))]
for a,b_ in((23.05,27.5),(47.2,49.15)): stamp(NE(isl(a,b_)),BED)
curb(NE([(.35,5.2)]+[(a,ne(a)) for a in np.arange(.35,23,3)]+isl(23.05,27.5)+[(a,ne(a)) for a in (31,34,37,40,43.5)]+isl(47.2,49.15)+[(a,ne(a)) for a in (55,63,72.7)]+[(72.7,7.6)]))
# ---- the row across the bend, and the one at the entrance
T_=row(TOP,5.35,2.6,6,5.6,-1,[0,1,2,4,5]); stamp(TOP([[5.35,5.6],[20.95,5.6],[20.95,-1],[5.35,-1]]),ASPH); g=[[5.25,5.6],[5.25,1.2],[4.6,-.2],[3.2,-.6],[2.2,.2],[2,2.6],[2.6,4.4]]; stamp(TOP(g),BED); clear.append(TOP([[.5,-1.5],[21.6,-1.5],[21.6,7.6],[.5,7.6]])); curb(TOP([[5.25,1.2],[5.25,5.6],[20.95,5.6],[21.1,1.1],[21.35,-.2]]))
stamp(TOP([[5.25,5.6],[20.95,5.6],[20.95,7.3],[5.25,7.3]]),WALK)
row(END,3.45,2.53,5,-.2,1,[0,1,2,3]); stamp(END([[3.45,-.2],[16.1,-.2],[16.1,6],[3.45,6]]),ASPH); clear.append(END([[2,-2],[17.5,-2],[17.5,1.5],[2,1.5]])); curb(END([[3.45,4.2],[3.45,-.2],[16.1,-.2],[16.1,3.6]]))
stamp([(24.3,11.6),(31.8,6.4),(30,3.6),(22.9,8.7)],ASPH); stamp([(44.35,17.6),(45.2,17.6),(45.55,10.4),(44.7,10.4)],WALK) # no walk across the drive there; a concrete gutter crosses it further on (photo from above, scan)
# ---- three stalls in front of the community center, a striped aisle and a planter beside them (photo; the scan had two cars here)
CC=Frame((14.01,-3.12),1.02); stamp(CC([[0,0],[10.3,0],[14.2,0],[17,2.5],[17.2,-9],[0,-9]]),ASPH); stamp([(18.2,8),(21,7),(25,9),(25,12),(20.6,13),(18.2,11.6)],ASPH)
stamp(CC([[-3.4,2.1],[4.4,2.1],[4.4,5.5],[-1,5.5]]),BED); stamp(CC([[-3.6,0],[14.2,0],[14.2,2.1],[8.6,2.1],[8.6,6],[4.4,6],[4.4,2.1],[-3.6,2.1]]),WALK); stamp(CC([[8.7,2.1],[13.2,2.1],[13.2,3.6],[8.7,3.6]]),BED)
# the walk's rounded corner at the crossing, bark between it and building G, bark in front of the playground's timber wall (photos)
low=CC([[0,0]]).tolist()+[[13.6,-4.6],[13.7,-6.6],[14.6,-8.2],[15.9,-9.1],[16.5,-9.9],[16.4,-10.9],[15.6,-12.2]]; stamp(low+[[19.5,-8]],ASPH)
stamp(low+[[13.6,-15.3],[12.1,-18.2],[10.6,-20.7],[8.8,-22.7],[7.8,-21.2],[9.7,-18.6],[11.4,-15.6],[13.2,-12.6],[14,-10.4],[12.6,-8],[10.4,-5.2],[10.2,-3.6]],WALK)
stamp([(9.4,-6.4),(10.9,-6.0),(12.4,-8.0),(13.8,-10.3),(13,-12.6),(11.2,-15.6),(9.8,-18),(8.6,-18),(9,-12)],BED); stamp([(3.3,-6.3),(4,-8),(6.1,-7.8),(8.2,-5.6),(9.3,-3.6),(8.7,-2),(7.56,-1.81),(5.61,-5.39),(5.06,-6.06),(3.52,-6.36)],BED)
pl=CC([[10.3,0],[10.3,-4.6],[11,-5.2],[13,-4.9],[14.3,-3.6],[14.7,-1.8],[14.2,0]]); stamp(pl,BED)
row(CC,0,2.9,3,0,-1,[0,2],ends=(0,1)); [lines.append([*CC([8.85+.0*k,-.3-k*.9]),*CC([10.15,-1.1-k*.9])]) for k in range(5)]; curb([[8.0,-23.7],[8.8,-22.7],[10.6,-20.7],[12.1,-18.2],[13.6,-15.3]]+low[::-1][:-1]+CC([[0,0],[10.3,0]]).tolist()+pl.tolist()[1:]); clear.append([(9.5,-17),(5.5,-23.8),(8,-26),(17.5,-11.5),(20.5,-7),(27.2,8),(24.8,12.8),(18,12.5),(15.5,8),(8,1.5)])
# ---- bin yards beside the drive (site/js/yards.js draws their walls): paving inside, weeds and bark around
YT=Frame((28.45,14.65),.25); YZ=Frame((22.25,-21.45),1.06); stamp(TOP([[2.3,4.6],[5.1,4.9],[5.1,-.1],[2.3,-.3]]),GRASS); stamp(YT([[-3.2,-1.35],[1.55,-1.35],[1.55,1.45],[-3.2,1.45]]),ASPH)
stamp(YZ([[-2.6,-2.5],[2.6,-2.5],[2.9,2.6],[-2.4,2.3]]),BED); stamp(YZ([[-3.4,-1.75],[1.75,-1.75],[1.75,1.65],[-3.4,1.65]]),ASPH); clear.append([(19,-15.5),(25.6,-16.2),(25.6,-24.6),(19,-24.6)]); curb(YZ([[2.75,-2.4],[2.9,2.5],[-1.7,2.4]])); XW=Frame((21.2,-18),2.628); stamp(XW([[-4.7,-.1],[2.4,-.1],[2.4,-5.6],[-3.6,-5.6]]),ASPH) # asphalt under the crossing
# ---- Nordheim Court's paved court, west of buildings E and F (site/js/nordheim.js)
stamp([(-93.9,14.9),(-70,14.9),(-66.2,16.6),(-66.2,21.8),(-71,22.9),(-93.9,22.9)],WALK); stamp([(-88,13.3),(-75,13.3),(-75,14.9),(-88,14.9)],BED); stamp([(-93.9,22.9),(-69,22.9),(-69,26.6),(-93.9,26.6)],BED); stamp([(-110,21),(-94,21),(-94,26.5),(-110,26.5)],WALK)
# ---- the blue and yellow playground between H, J, B and A: bark, with a timber edge (site/js/site.js)
FORT=[(68.9,-61.3),(66.4,-60.6),(63.2,-61.0),(61.2,-63.0),(60.9,-66.0),(62.2,-69.0),(65.4,-70.6),(68.6,-69.9),(69.0,-66)]; stamp(FORT,BED); stamp([(71.4,-68.4),(74.5,-68.2),(77,-70.5),(71.4,-72.6)],BED)
# ---- the asphalt walk past building B's retaining wall to that playground (photo)
stamp([(50.2,-31.2),(52.7,-31.0),(53.5,-30.5),(54.3,-33.6),(56.8,-37.4),(58.5,-39.7),(59.9,-41.6),(69.3,-55.6),(68.9,-59.2),(67.2,-57.6),(56.8,-42.4),(53.4,-37.9),(49.3,-33.4)],ASPH)
# ---- the way in from 30th Avenue: planted strips on both sides, trunks out of the drive, yellow centre line (site/js/entry.js)
stamp([(113,-88.8),(117,-92.4),(121,-95),(126,-96.7),(149.6,-96.7),(149.6,-98.1),(110,-98.1),(110.6,-92)],BED); stamp([(122.6,-80.5),(123,-84.8),(127,-87.4),(133,-88.3),(145,-88.4),(149.6,-87.6),(150.4,-82),(146.6,-84),(138,-84),(129,-74),(125,-73)],BED)
for a in range(128,150,1): lines.append([a,-91.55+.03*(a>140),a+1,-91.55+.03*(a+1>140),'y'])
lines+= [[128,-91.55,124.7,-90.9,'y'],[124.7,-90.9,121.6,-89.2,'y'],[121.6,-89.2,118.6,-86.2,'y']]
clear.append([(121,-88.6),(151,-88.6),(151,-82),(128,-74),(121,-79)]); stamp([(152.6,-68),(165.2,-68),(165.2,-94),(152.6,-94)],ASPH)
YK=Frame((110.4,-86.9),-.56); stamp(YK([[-2.2,-1.35],[3.1,-1.35],[3.1,3.4],[-2.2,3.4]]),ASPH); clear.append(YK([[-2.4,-1.5],[3.3,-1.5],[3.3,4.4],[-2.4,4.4]]).tolist())
MOVE={206:(130.6,-86.9),192:(135.2,-86.6),272:(141.4,-87.2),432:(123.6,-81.6),376:(123.2,-84.2),158:(117.6,-94.4),104:(119.9,-97.2),170:(125,-97.4)}
# ---- write it out
inside=lambda poly,x,y:cv2.pointPolygonTest(np.asarray(poly,'f4').reshape(-1,1,2),(float(x),float(y)),False)>=0
px=lambda p:(np.c_[(p[:,0]-x0)/r-.5,(y1-p[:,1])/r-.5]*16).round().astype('i4')
for p,kind in stamps:
    a=np.zeros(M.shape[:2],'u1'); cv2.fillPoly(a,[px(p)],255,cv2.LINE_AA,4); X,Y,w,h=cv2.boundingRect(px(p)//16); X-=8; Y-=8; w+=16; h+=16; k=cv2.GaussianBlur(a[Y:Y+h,X:X+w].astype('f4')/255,(0,0),.7)[...,None]; M[Y:Y+h,X:X+w]=M[Y:Y+h,X:X+w]*(1-k)+np.array(kind,'f4')*k
_y,_x=np.mgrid[0:M.shape[0],0:M.shape[1]].astype('f4'); _x=_x*r+x0; _y=y1-_y*r; _k=np.clip((_x+62.5)/.8,0,1)*np.clip((1.5-_x)/.8,0,1)*np.clip((-37.45-_y)/.25,0,1)*np.clip((_y+40.2)/.25,0,1); M[...,2]=np.maximum(M[...,2],_k); M[...,:2]*=(1-_k)[...,None] # planting bed between the walk and the garage
cv2.imwrite('site/tex/mask.png',(M[...,::-1].clip(0,1)*255).round().astype('u1'),[cv2.IMWRITE_PNG_COMPRESSION,9])
def cut(c): # old curbs, without the parts that the layout draws again
    out,run=[],[]
    d=[]; 
    for a,b in zip(c,c[1:]): n_=max(1,int(np.hypot(b[0]-a[0],b[1]-a[1])/.4)); d+=[(a[0]+(b[0]-a[0])*i/n_,a[1]+(b[1]-a[1])*i/n_) for i in range(n_)]
    for p in d+[c[-1]]:
        if any(inside(z,*p) for z in clear): 
            if len(run)>4: out.append(run)
            run=[]
        else: run.append(p)
    if len(run)>4: out.append(run)
    return [[[round(float(v),2) for v in q] for q in cv2.approxPolyDP(np.array(o,'f4')[:,None],.12,False)[:,0]] for o in out]
S['curbs']=[k for c in S['curbs'] for k in cut(c)]+[[[round(float(v),2) for v in q] for q in c] for c in curbs]
mine=[c for c in cars]; NOT=[(-.62,59.62),(1.12,57.62),(5.88,54.38),(17.62,44.88),(18.88,48.88),(77.5,54.5),(73,33.4),(77.7,-96.3)] # hedges by the trail and the south fence, read as cars before
zone=[[(-66,-37),(-26,-37),(-26,2),(-66,2)],NE([[-6,-1],[74,-1],[74,9],[-6,9]]),WE([[2,-6],[34,-6],[34,8],[2,8]]),TOP([[1,-2],[23,-2],[23,8],[1,8]]),CC([[-1,1],[-1,-7],[10,-7],[10,1]]),SE([[5,-6],[20,-6],[20,2],[5,2]]),END([[2,-2],[18,-2],[18,6],[2,6]])]
old=[c for c in S['cars'] if not (-115<c[0]<-66 and 12<c[1]<27) and not (118<c[0]<136 and -100<c[1]<-93.5) and not any(inside(z,*c[:2]) for z in zone) and not any(np.hypot(c[0]-a,c[1]-b)<2.5 for a,b in NOT)]
hedge=[[round(c[0]+d*np.cos(c[2]),2),round(c[1]+d*np.sin(c[2]),2),c[4]] for c in S['cars'] if any(np.hypot(c[0]-a,c[1]-b)<2.5 for a,b in NOT) for d in(-1.4,0,1.4)]
def box(c): e=np.array([np.cos(c[2]),np.sin(c[2])]); f=np.array([-e[1],e[0]]); return np.array([np.array(c[:2])+e*a*2.25+f*b*.88 for a in(-1,1) for b in(-1,1)]),e,f
def hit(a,b): A,e,f=box(a); B,g,h=box(b); return np.hypot(a[0]-b[0],a[1]-b[1])<6 and all((A@n).max()>(B@n).min() and (B@n).max()>(A@n).min() for n in(e,f,g,h))
keep=[]
for c in mine+old:
    if not any(hit(c,k) for k in keep): keep.append(c)
    elif len(keep)<len(mine): print('!! overlap in a row',c)
print('cars in stalls',len(mine),'others',len(keep)-len(mine),'dropped',len(S['cars'])-(len(keep)-len(mine)))
S['cars']=keep; S['stalls']=[[round(float(v),2) if not isinstance(v,str) else v for v in l] for l in lines]; S['stops']=[[round(float(v),2) for v in q] for q in stops]
paved=lambda x,y:M[int(np.clip((y1-y)/r,0,M.shape[0]-1)),int(np.clip((x-x0)/r,0,M.shape[1]-1)),:2].max()>.4
S['shrubs']=[q for q in S['shrubs'] if not any(inside(z,*q[:2]) for z in clear) or not(paved(*q[:2]) or inside([(-60,-30),(-38,-30),(-38,-13),(-60,-13)],*q[:2]))]+hedge; S['beds']=[q for q in S['beds'] if not paved(*q[:2])]
for a,b_ in((23.05,27.5),(47.2,49.15)): S['shrubs']+=[[*[round(float(v),2) for v in NE([a+.95+k*1.2,ne(a)+d])],h] for k in range(int((b_-a-1.2)/1.2)+1) for d,h in((1.1,.8),(2.4,1.05),(3.6,.7))]
S['shrubs']+=[[*[round(float(v),2) for v in YZ(p)],h] for p,h in(([2.4,.4],.45),)]; S['shrubs']+=[[4.4,-7.3,.62],[5.7,-7.0,.5],[6.9,-5.9,.66],[7.7,-4.6,.5],[8.4,-3.0,.6]]
S['shrubs']+=[[*[round(float(v),2) for v in CC(p)],h] for p,h in(([11.3,-1.2],1.5),([12.6,-2.9],1.7),([11.5,-3.6],1.2),([9.6,2.9],1.4),([11,2.9],1.5),([12.3,2.9],1.3))]; S['trees'].append([*[round(float(v),2) for v in CC([12.9,-1.9])],9.4,2.9,2.8,.5,.9]) # the smaller tree in the planter
S['play']=S['play'][:3]+[[list(q) for q in FORT]]; S['trees'][709][2]=0; S['shrubs']=[q for q in S['shrubs'] if not(107<q[0]<152 and -98.6<q[1]<-84)]+[[150.2,-84.6,1.5],[148.9,-85.5,1.1],[147.6,-86.4,1.6],[146,-87,1.1],[144.2,-85.4,1.9],[143,-86.6,1.2],[139.6,-86.6,1.2],[137.4,-86.9,.8],[133,-87.4,1],[128.4,-86.3,1.1],[126,-85.4,.9],[136.2,-97.3,1.1],[138.4,-97.4,1.2],[140.6,-97.4,1.1],[142.8,-97.4,1.2],[145,-97.4,1],[123,-96.6,.9],[133,-97.5,.6]]
for i,q in MOVE.items(): S['trees'][i][:2]=q
S['shrubs']=[q for q in S['shrubs'] if not(-93<q[0]<-88 and 17<q[1]<22) and not inside(FORT,*q[:2])]
for t in S['trees']: # crowns lean over the drive toward the light; the trunks stand behind the walk
    if -63<t[0]<13.5 and -39<t[1]<-33: t[1]=-38.2 if t[0]<0 else -38.5
    if np.hypot(t[0]-18.3,t[1]-1.3)<.3: t[:2]=[round(float(v),2) for v in CC([4.6,1.2])]
    if -67<t[0]<-65 and -26<t[1]<-3: t[0]=round(t[0]-1.3,2)
# U Village's parking garage as the scan has it: the map's outline lies 2.4 m too close to the drive, over the trees that stand between the walk and the wall.
# parts: outline with the height of the parapet; decks: what cars stand on; huts: stair and lift houses on the roof. Metres above sea level.
G=next(b for b in S['near'] if b['id']==39904824); G['r']=[]; G.pop('rc',None)
G['fp']=[[-94.5,-39.6],[-1.1,-39.6],[-1.1,-45.5],[12.9,-45.7],[16.8,-47.1],[19.3,-50],[20.8,-53.6],[20.8,-65.7],[26.4,-65.7],[26.4,-98.4],[-28.4,-98.4],[-28.4,-91.3],[-35.6,-91.3],[-35.6,-98.9],[-94.5,-98.9]]
G['parts']=[[[-94.5,-39.6,29],[-77,-39.6,29],[-8,-39.6,26.2],[-1.1,-39.6,26.2],[-1.1,-45.5,26.2],[12.9,-45.7,26.4],[16.8,-47.1,26.6],[19.3,-50,26.8],[20.8,-53.6,27.1],[20.8,-62,28.9],[20.8,-91.3,28.9],[-94.5,-91.3,28.9]],
  [[-94.5,-90.9,24],[-35.6,-90.9,24],[-35.6,-98.9,24],[-94.5,-98.9,24]],[[20.4,-65.7,22],[26.4,-65.7,22],[26.4,-98.4,22],[-28.4,-98.4,22],[-28.4,-90.9,22],[20.4,-90.9,22]]]
G['decks']=[[[-94.5,-39.6,27.9],[-77,-39.6,27.9],[-77,-57.1,27.9],[-94.5,-57.1,27.9]],[[-77,-39.6,27.9],[-8,-39.6,25],[-8,-57.1,25],[-77,-57.1,27.9]],[[-8,-39.6,25],[-1.1,-39.6,25],[-1.1,-57.1,25],[-8,-57.1,25]],
  [[-1.1,-45.5,25],[12.9,-45.7,25.2],[12.9,-57.1,25.6],[-1.1,-57.1,25]],[[12.9,-45.7,25.2],[16.8,-47.1,25.4],[19.3,-50,25.7],[20.8,-53.6,26],[20.8,-62,27.8],[12.9,-62,27.8]],[[-94.5,-57.1,27.9],[12.9,-57.1,27.9],[12.9,-62,27.9],[20.8,-62,27.9],[20.8,-91.3,27.9],[-94.5,-91.3,27.9]],
  [[-94.5,-90.9,22.2],[-35.6,-90.9,22.2],[-35.6,-98.9,22.2],[-94.5,-98.9,22.2]],[[20.4,-65.7,20],[26.4,-65.7,20],[26.4,-98.4,20],[-28.4,-98.4,20],[-28.4,-90.9,20],[20.4,-90.9,20]]]
G['huts']=[[-73,-66.5,-62,-57.1,33],[-46,-39.5,-62,-57.1,33],[-20.3,-13.6,-62,-57.1,33],[-94.4,-88.7,-72.5,-68.6,31],[-36.4,-29.2,-73.8,-69.1,31],[3.2,6.5,-73.6,-68.1,31]]
for i in (187,199,209,223,297,405,535): S['trees'][i][2]=0 # not trees: the scan has only the garage's lower roof there
for i,q in {281:(-17.5,-99.9),282:(5.6,-99.9),283:(27.5,-87.6),285:(22.3,-57.1),298:(22.3,-62.7),329:(-62.8,-100.4),364:(-9.2,-100.1),385:(-53.5,-100.3),406:(-45.5,-100.1),469:(-2.3,-99.8)}.items(): S['trees'][i][:2]=list(q)
# ---- no tree grows out of paving. The scan gives the middle of a crown, not the foot of the trunk: where that falls on a walk or a lot, the trunk goes to the nearest open ground
# within 2 m; where there is none, it gets a square opening in the paving, as street trees have.
_k=int(round(1/r)); _pav=(M[...,:2].max(2)>.3).astype('u1'); _bld=np.zeros_like(_pav)
for b in S['near']: cv2.fillPoly(_bld,[px(np.array(b['fp'],'f8'))//16],1)
for b in S['village']:
    for m in (b['m'] if isinstance(b['m'],list) else []): cv2.fillPoly(_bld,[px(np.array([[b['o'][i]+b['e'][i]*u+b['f'][i]*v for i in (0,1)] for u,v in ((m['u'][0],m['v'][0]),(m['u'][1],m['v'][0]),(m['u'][1],m['v'][1]),(m['u'][0],m['v'][1]))]))//16],1)
_disc=lambda R:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*int(R*_k)+1,)*2); _bad=cv2.dilate(_pav,_disc(.55))|cv2.dilate(_bld,_disc(.9)); _pits=0; _moved=0; _pad=int(2.2*_k)
for i,t in enumerate(S['trees']):
    if not t[2] or t[0]==-15.96: continue
    c,w=int((t[0]-x0)/r),int((y1-t[1])/r); R=int(.3*_k)
    if not(_pad<w<M.shape[0]-_pad and _pad<c<M.shape[1]-_pad) or _pav[w-R:w+R+1,c-R:c+R+1].mean()<.12: continue
    q=_bad[w-_pad:w+_pad+1,c-_pad:c+_pad+1]==0; ys,xs=np.nonzero(q); d=np.hypot(ys-_pad,xs-_pad)*r if len(ys) else np.array([9.])
    if d.min()<2 and i!=263:
        j=int(d.argmin()); t[0]=round(float(t[0]+(xs[j]-_pad)*r),2); t[1]=round(float(t[1]-(ys[j]-_pad)*r),2); _moved+=1; continue
    s=.62+min(.35,t[2]*.018); near=min(S['near'],key=lambda b:min(np.hypot(np.array(b['fp'])[:,0]-t[0],np.array(b['fp'])[:,1]-t[1]))); f=np.array(near['fp']); e=np.roll(f,-1,0)-f; u=np.clip(((np.array(t[:2])-f)*e).sum(1)/((e*e).sum(1)+1e-9),0,1); e=e[np.hypot(*(f+e*u[:,None]-t[:2]).T).argmin()]; e=e/np.hypot(*e); n=np.array([-e[1],e[0]]); o=np.array(t[:2])
    a=np.zeros(M.shape[:2],'f4'); cv2.fillPoly(a,[px(np.array([o+e*s*g+n*s*h for g,h in ((-1,-1),(1,-1),(1,1),(-1,1))]))],1.,cv2.LINE_AA,4); M[...,:2]*=(1-a)[...,None]; M[...,2]=np.maximum(M[...,2],a); _pits+=1
print('trees moved off paving',_moved,'openings',_pits); cv2.imwrite('site/tex/mask.png',(M[...,::-1].clip(0,1)*255).round().astype('u1'),[cv2.IMWRITE_PNG_COMPRESSION,9])
print([t[:2] for t in S['trees'] if paved(*t[:2]) and -70<t[0]<125 and -100<t[1]<60]); json.dump(S,open('scene.json','w'),separators=(',',':'))
