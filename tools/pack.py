import json,numpy as np,base64,shutil
from planes import ground
s=json.load(open('scene.json')); x0,y0,x1,y1=s['ext']
X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y1,y0-1,-1)); g=ground(X.ravel(),Y.ravel()).reshape(X.shape)
k=(Y>=18)&(Y<=27); g[k&(X>=-101)&(X<=-95)]=14.72; k&=(X>=-94)&(X<=-80); g[k]=np.minimum(g[k],11.05); k=(X>=-92)&(X<=-89)&(Y>=4)&(Y<=21); g[k]=np.minimum(g[k],11.1) # Nordheim Court: a wall, not a slope, between its two levels (scan)
# Low retaining wall in the yard of building B, beside the walk to the blue and yellow playground (scan and photo): the ground stays at the walk's height up to 1.5 m behind it,
# the yard above is drawn on its own (site/js/site.js). Points: x, y, height of the walk, height of the yard at the wall.
YW=np.array([(53.55,-30.45,12.98,14.06),(54.1,-32.4,12.76,14.02),(54.35,-33.5,12.75,13.9),(55.6,-35.4,12.76,13.74),(56.9,-37.3,12.79,13.42),(58.0,-38.85,12.81,13.12),(58.45,-39.5,12.82,12.98)])
wall=[]
for a,b in zip(YW[:-1],YW[1:]): n=max(1,round(np.hypot(*(b-a)[:2])/.55)); wall+=[(a+(b-a)*i/n) for i in range(n)]
wall.append(YW[-1]); s['wall']=[[round(float(v),3) for v in w] for w in wall]
for a,b in zip(YW[:-1],YW[1:]):
    d=(b-a)[:2]; L=np.hypot(*d); d=d/L; u=(X-a[0])*d[0]+(Y-a[1])*d[1]; v=-(X-a[0])*d[1]+(Y-a[1])*d[0]; k=(u>-.75)&(u<L+.6)&(v>-1.3)&(v<=1.5); g[k]=np.minimum(g[k],a[2]+(b[2]-a[2])*np.clip(u[k]/L,0,1))
q=np.round((g-12)*200).astype('<i2')
s['paths']=[p for p in s['paths']]; 
open('site/data/scene.js','w').write('// Generated from the 2021 King County laser scan and OpenStreetMap by export.py and pack.py. x east, y north, metres; heights in metres above sea level.\nexport const SCENE='+json.dumps(s,separators=(',',':'))+';\n// Ground heights on a 1 m grid from the north-west corner: (height - 12) * 200, int16, base64.\nexport const TERRAIN={w:%d,h:%d,d:"%s"};\n'%(X.shape[1],X.shape[0],base64.b64encode(q.tobytes()).decode()))
shutil.copy('inten.jpg','site/tex/inten.jpg'); print(X.shape)
