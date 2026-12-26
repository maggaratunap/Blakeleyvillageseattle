import json,numpy as np,math,sys
from planes import ground
s=json.load(open('scene.json'))
for b in s['village']:
    if b['type']!='A': continue
    o,e,f=map(np.array,(b['o'],b['e'],b['f'])); m=b['m'][-1]; n=b['m'][-2]; L=m['lean']; W=m['u'][1]-m['u'][0]
    print(b['id'],'W %.1f'%W,'rooms from left',[(round(m['u'][1]-w[1],1),round(m['u'][1]-w[0],1)) for w in L['w'][::-1]],'eave ht %.1f wall %.1f depth %.1f'%(L['z']-m['gf'],m['z']-.415*(m['v'][1]-m['r'])-m['gf'],L['v']-m['v'][1]),'right nb: ridge %+.1f  z %+.1f'%(n['r']-m['r'],n['z']-m['z']),'ground path along left end', [round(float(ground(*((o+e*(m['u'][1]+3)+f*(L['v']+x))[:,None]))[0]),1) for x in (10,5,0,-10,-20,-30)])
