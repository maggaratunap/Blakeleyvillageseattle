# gcam.py stack(0-2) floor(0-2) s t facing(s+ s- t+ t- or degrees from s+ towards t+) [pitch] [height offset]: camera inside building G for shot.cjs
import sys,math
E=(0.9881930239092412,-0.15321405776595645);F=(0.15321405776595645,0.9881930239092412);O=(-25.00702898523153,-24.152593117692717)
A=[(5.6,1,3.94,[-.80,1.83,4.55]),(15,1,8.69,[-.11,2.59,5.31]),(31.5,-1,8.69,[-.11,2.59,5.31])]
def cam(k,i,s,t,d,p=-.08,h=0):
    a0,sg,vb,L=A[int(k)];a=a0+sg*float(s);v=vb+float(t);x=O[0]+E[0]*a+F[0]*v;y=O[1]+E[1]*a+F[1]*v;g={'s+':0,'t+':90,'s-':180,'t-':270}.get(d);g=math.radians(float(d) if g is None else g);c,q=math.cos(g)*sg,math.sin(g);X=E[0]*c+F[0]*q;Y=E[1]*c+F[1]*q
    return f"{x:.3f},{y:.3f},{math.atan2(-X,Y):.3f},{p},{h},{L[int(i)]+.05}"
if __name__=='__main__': print(cam(*sys.argv[1:]))
