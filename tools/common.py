import numpy as np,json,math
LAT,LON=47.66522,-122.29775
def merc(lat,lon): return lon*20037508.342789244/180, math.log(math.tan(math.radians(90+lat)/2))*6378137
cx,cy=merc(LAT,LON); c=math.cos(math.radians(LAT))
O=json.load(open('osm.json')); N={e['id']:e for e in O['elements'] if e['type']=='node'}
def loc(k): a=merc(N[k]['lat'],N[k]['lon']); return ((a[0]-cx)*c,(a[1]-cy)*c)
WAYS=[(e['id'],e.get('tags',{}),np.array([loc(k) for k in e['nodes']])) for e in O['elements'] if e['type']=='way']
VILLAGE=[220911633,220911634,220911635,220911636,220911637,220911638,220911639,220911640,220911641,220911642,220911648]
def angle(p):
    # dominant wall direction, length-weighted, modulo 90 degrees
    d=np.diff(p,axis=0); l=np.hypot(*d.T); a=np.arctan2(d[:,1],d[:,0])*4
    return math.atan2((l*np.sin(a)).sum(),(l*np.cos(a)).sum())/4
