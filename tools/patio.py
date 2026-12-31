# Paints the townhomes' patios and porches into the ground plan as concrete, so that no grass grows there. patio.json comes from PATIO in village.js (see README). Runs after lots.py on the copy pre/mask_lots.png.
import cv2,json,sys,numpy as np
M=cv2.imread('pre/mask_lots.png'); s=json.load(open('scene.json')); x0,y0,x1,y1=s['ext']; H,W=M.shape[:2]; k=W/(x1-x0); P=json.load(open('patio.json')); m=np.zeros((H,W),'u1')
# Two places drawn again from the 2021 scan and Street View pictures: the walks and the ramp to the Burke-Gilman Trail by building D, and the walk, planting strip and curb line of NE 49th St.
R,G,B,LAWN=(0,0,255),(0,255,0),(255,0,0),(0,0,0); px=lambda p:np.round((np.array(p,float)-[x0,y1])*[k,-k]*16).astype('i4')
def lay(col,draw,soft=.12):
    global M
    a=np.zeros((H,W),'u1'); draw(a); a=cv2.GaussianBlur(a,(0,0),soft*k)/255. if soft else a/255.; a=a[...,None]; M=(M*(1-a)+np.array(col)*a).round().astype('u1')
area=lambda col,p,soft=.12: lay(col,lambda a:cv2.fillPoly(a,[px(p)],255,cv2.LINE_AA,4),soft)
def smooth(p,n=2):
    p=np.array(p,float)
    for _ in range(n): q=np.empty((2*len(p),2)); q[0]=p[0]; q[-1]=p[-1]; q[1:-1:2]=p[:-1]*.75+p[1:]*.25; q[2::2][:len(p)-1]=p[:-1]*.25+p[1:]*.75; p=q
    return p
walk=lambda col,p,w,soft=.12: lay(col,lambda a:cv2.polylines(a,[px(smooth(p))],False,255,int(round(w*k)),cv2.LINE_AA,4),soft)
area(LAWN,[(-41,81.5),(-46.5,70),(-46,64),(-7,50.5),(-3.6,51.9),(-1.5,57),(-10,66),(-27,76)],.3) # a path on the map that neither the scan nor the pictures show
walk(LAWN,[(-33,44),(-43.6,48.9),(-58.2,55.8),(-58.7,74),(-57,76.8),(-43.7,78.3),(-42.7,80),(-44.6,81.7),(-51.3,85.1),(-57.6,90.6),(-59.9,95)],2.6); walk(LAWN,[(-58.2,55.8),(-59.6,51.3),(-62.3,46.5),(-63.4,41)],2.6)
area(B,[(-57,78),(-44.5,80),(-42.9,80.8),(-44.5,81),(-50,84),(-55,88),(-58.5,92),(-60.5,91),(-59.5,84)],.5); area(B,[(-56,76.5),(-44,77.8),(-40.8,79),(-39.8,81.5),(-41.8,83.6),(-46,85.4),(-51,87.7),(-54,92.5),(-40,87),(-33,79),(-38,75.5),(-48,74),(-55,74.6)],.6) # ivy and leaf litter around the ramp
walk(G,[(19.5,13.4),(12,17.6),(-7.2,28.4),(-15.3,33.5),(-31.5,42.8),(-36,45.3),(-40,46.8),(-45,48.5),(-50,51.4),(-55,52.7),(-58.2,50.9),(-61,46),(-62.7,41),(-63.5,33)],3.1)
walk(G,[(-57,53),(-58.1,60),(-58.5,68),(-58.3,74.2),(-57,76.8),(-54,77.6),(-49,78.2),(-44,78.9)],1.75); walk(G,[(-45.5,78.7),(-43,79.2),(-41.9,80.3),(-43,81.5),(-46,82.9),(-50,84.9),(-55,88.7),(-58,92.4),(-59.7,96),(-60,99)],1.9); area(G,[(-44.5,78.1),(-41.6,78.9),(-41,80.4),(-42,82.1),(-44.6,82.9),(-43.4,80.5)])
walk(G,[(-42.5,53.4),(-43.8,49)],1.5); walk(G,[(-32.3,49.9),(-34.6,45)],1.5)
r0,r1,c0,c1=[int(v) for v in ((y1+99)*k,(y1+150)*k,(-100-x0)*k,(60-x0)*k)]; S=M[r0:r1,c0:c1]; hole=(cv2.morphologyEx(S[...,2],cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25)))>200)&(S[...,1]<120)&(S[...,0]<120); S[hole]=R # specks of grass in the asphalt
CURB=[(28,-101.7),(34,-102.3),(110,-102.3),(118,-103.2),(125,-105.5),(132,-108.4),(140,-111.4),(150,-113.6)]; area(R,CURB+[(150,-118),(140,-116.5),(125,-111),(113,-108.5),(28,-108.5)],.06)
area(B,[(28.5,-99),(112,-99),(112,-102.2),(34,-102.2),(28.5,-101.6)],.06); area(B,[(27,-99.4),(112,-99.4),(112,-97.6),(80,-96.6),(60,-97),(56,-97.6),(27,-96)],.35); area(R,[(9.8,-98.4),(23.9,-98.4),(23.9,-101.9),(9.8,-101.9)],.06); area(R,[(23,-100.6),(28.4,-100.6),(28.4,-103),(23,-103)],.06); walk(G,[(24,-99.8),(100,-100),(150,-99.6)],1.5,.06); walk(G,[(56.4,-93.6),(57,-99.8)],1.7); area(G,[(47.2,-99.8),(50.2,-99.8),(50.2,-102.2),(47.2,-102.2)],.06)
for q in P: cv2.fillPoly(m,[np.round((np.array(q[:4])-[x0,y1])*[k,-k]*16).astype('i4')],255,cv2.LINE_AA,4)
a=(m/255.)[...,None]; M=(M*(1-a)+np.array([0,255,0])*a).round().astype('u1'); cv2.imwrite(sys.argv[1] if len(sys.argv)>1 else 'site/tex/mask.png',M,[cv2.IMWRITE_PNG_COMPRESSION,9])
for i,t in enumerate(s['trees']):
    for q in P:
        d=cv2.pointPolygonTest(np.array(q[:4],'f4'),(float(t[0]),float(t[1])),True)
        if d>-.5: print('tree',i,t,round(d,2))
