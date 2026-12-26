import json,subprocess,math,sys,io,os
import numpy as np, laspy
from concurrent.futures import ThreadPoolExecutor
B='https://s3-us-west-2.amazonaws.com/usgs-lidar-public/WA_KingCo_1_2021/'
import urllib.request
def get(p):
    for i in range(4):
        try: return urllib.request.urlopen(B+p,timeout=60).read()
        except Exception as e: err=e
    raise err
b=json.loads(get('ept.json'))['bounds']; size=b[3]-b[0]
def merc(lat,lon): return lon*20037508.342789244/180, math.log(math.tan(math.radians(90+lat)/2))*6378137
x0,y0=merc(47.6636,-122.3006); x1,y1=merc(47.6672,-122.2945)
def hit(k):
    d,x,y,z=map(int,k.split('-')); s=size/2**d
    return b[0]+x*s<x1 and b[0]+(x+1)*s>x0 and b[1]+y*s<y1 and b[1]+(y+1)*s>y0
keys={};todo=['0-0-0-0']
while todo:
    k=todo.pop(); h=json.loads(get(f'ept-hierarchy/{k}.json'))
    for q,n in h.items():
        if hit(q):
            if n==-1: todo.append(q)
            elif n>0: keys[q]=n
print(len(keys),sum(keys.values()),max(int(k.split('-')[0]) for k in keys))
def f(k):
    l=laspy.read(io.BytesIO(get(f'ept-data/{k}.laz')))
    x,y=np.array(l.x),np.array(l.y); m=(x>x0)&(x<x1)&(y>y0)&(y<y1)
    return np.c_[x[m],y[m],np.array(l.z)[m],np.array(l.intensity)[m],np.array(l.classification)[m],np.array(l.return_number)[m],np.array(l.number_of_returns)[m],np.array(l.gps_time)[m]]
with ThreadPoolExecutor(12) as ex: P=np.concatenate(list(ex.map(f,keys)))
np.save('raw.npy',P); print(P.shape,P.min(0),P.max(0)); print(np.unique(P[:,4],return_counts=True))
import datetime
for t in (P[:,7].min(),P[:,7].max()): print(datetime.datetime(1980,1,6)+datetime.timedelta(seconds=t+1e9))
