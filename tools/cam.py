# cam.py id along dist [side=1 front] : camera spec looking at a building
import json,sys,math
b=next(b for b in json.load(open('scene.json'))['village'] if str(b['id']).endswith(sys.argv[1])); a,d=float(sys.argv[2]),float(sys.argv[3]); s=float(sys.argv[4]) if len(sys.argv)>4 else 1; da=float(sys.argv[5]) if len(sys.argv)>5 else 0
e,f,o=b['e'],b['f'],b['o']; m=min(b['m'],key=lambda m:abs(sum(m['u'])/2-a)) if b['m'] else dict(v=[2.5,15.6]); v=m['v'][1]+d if s>0 else m['v'][0]-d
x,y=[o[i]+e[i]*(a+da)+f[i]*v for i in(0,1)]; tx,ty=[o[i]+e[i]*a+f[i]*(m['v'][1] if s>0 else m['v'][0]) for i in(0,1)]
print(f"{x:.1f},{y:.1f},{math.atan2(-(tx-x),(ty-y)):.2f},.06")
