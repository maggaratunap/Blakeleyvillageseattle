import json,math,numpy as np,sys
# camera near the left end of 633's front: args out(left of end) dist(ahead of front rooms) yaw-right-deg height
s=json.load(open('scene.json')); b=next(b for b in s['village'] if b['id']==220911633); o,e,f=map(np.array,(b['o'],b['e'],b['f'])); m=b['m'][-1]
l,d,yr,h=map(float,sys.argv[1:5]); p=o+e*(m['u'][1]+l)+f*(m['lean']['v']+d); a=math.radians(yr); dr=-f*math.cos(a)-e*math.sin(a)
print(f"{p[0]:.2f},{p[1]:.2f},{math.atan2(-dr[0],dr[1]):.3f},{h}")
