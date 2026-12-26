# cams.py building a f yaw-target-a yaw-target-f [h] -> shot.cjs camera, positions in a building's own frame. Y given as height above BASE.
import json,sys,math
S=json.load(open('/home/user/bv/scene.json'))['village']
def cam(b,a,f,ta,tf,pitch=0,h=0,Y=''):
    b=next(q for q in S if q['id']%1000==int(b));P=lambda a,f:(b['o'][0]+b['e'][0]*a+b['f'][0]*f,b['o'][1]+b['e'][1]*a+b['f'][1]*f);x,y=P(float(a),float(f));X,Z=P(float(ta),float(tf));X-=x;Z-=y
    return f"{x:.3f},{y:.3f},{math.atan2(-X,Z):.3f},{pitch},{h}"+(f",{Y}" if Y!='' else '')
if __name__=='__main__': print(cam(*sys.argv[1:]))
