import json,numpy as np,base64,shutil
from planes import ground
s=json.load(open('scene.json')); x0,y0,x1,y1=s['ext']
X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y1,y0-1,-1)); g=ground(X.ravel(),Y.ravel()).reshape(X.shape); q=np.round((g-12)*200).astype('<i2')
s['paths']=[p for p in s['paths']]; 
open('site/data/scene.js','w').write('// Generated from the 2021 King County laser scan and OpenStreetMap by export.py and pack.py. x east, y north, metres; heights in metres above sea level.\nexport const SCENE='+json.dumps(s,separators=(',',':'))+';\n// Ground heights on a 1 m grid from the north-west corner: (height - 12) * 200, int16, base64.\nexport const TERRAIN={w:%d,h:%d,d:"%s"};\n'%(X.shape[1],X.shape[0],base64.b64encode(q.tobytes()).decode()))
shutil.copy('inten.jpg','site/tex/inten.jpg'); print(X.shape)
