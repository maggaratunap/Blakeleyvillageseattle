# Where in the pattern each hour's sky lies (same search as sky.py) and how bright the closed decks are by height: site/js/skies.js
import json,subprocess,numpy as np
from concurrent.futures import ThreadPoolExecutor
from sky import C,COV,LO
sun=json.load(open('sun.json'));J=[(n,s,i,h,el,az) for n,(s,hs) in enumerate(sun.items()) for i,(h,el,az) in enumerate(hs)]
def one(j):
    n,s,i,h,el,az=j;seed=.13+.27*n
    for c in (COV[s],COV[s]-.06,COV[s]-.12,COV[s]-.2,COV[s]-.3):
        r=subprocess.run([C+'cloud','-','0',str(el),str(az),'0','0','0',str(c),str(seed),'0','0','1',str(LO[s]),str(LO[s]+.10),str(i*137+n*53)],capture_output=True,text=True,env={'OMP_NUM_THREADS':'1'})
        if r.returncode==0:return s,h,[round(c,2),round(seed,2),*map(int,r.stdout.split())]
    return s,h,[round(c,2),round(seed,2),0,0]
O={}
with ThreadPoolExecutor(4) as p:
    for s,h,v in p.map(one,J):O.setdefault(s,{})[h]=v
D=[]
for kind,seed,g in ((1,.13,.5),(2,.4,.75),(2,.8,.55)):
    subprocess.run([C+'cloud',C+'w.f',str(kind),'60','200','1024','256','144','.5',str(seed),'0','0','0'],check=True);o=np.fromfile(C+'w.f','f4').reshape(256,1024,3);a=(o[...,2]+.10*o[...,1]).mean(1);D.append([kind,seed,g,[round(float(x),3) for x in a.reshape(16,16).mean(1)]])
open('site/js/skies.js','w').write('// Made by tools/where.py. Clear hours: share of cloud, seed, and the place in the pattern. Closed decks (cloudy, rain, snow): kind, seed, contrast, mean brightness from the horizon up.\nexport const SKIES = '+json.dumps(O).replace(' ','')+', DECKS = '+json.dumps(D).replace(' ','')+';\n')
