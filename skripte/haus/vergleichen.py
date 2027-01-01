"""Compares land values, trees and solar modules of random houses with the live servers of the city."""
import json, gzip, requests, pandas as pd, shapely
from shapely.geometry import shape
h=pd.read_parquet('../basis/raw/houses.parquet'); e=pd.read_parquet('raw/fakten2.parquet'); M=json.loads(gzip.decompress(open('../../docs/data/mehr.bin','rb').read()))
G=shapely.from_wkb(h.geometry.values); U='https://gdi.berlin.de/services/wfs/'
def get(l,b): return [(shape(f['geometry']),f['properties']) for f in requests.get(U+l.split(':')[0],params=dict(service='WFS',version='2.0.0',request='GetFeature',typeNames=l,srsName='EPSG:25833',bbox=','.join(map(str,b))+',EPSG:25833',outputFormat='application/json'),timeout=90).json()['features']]
ok={'land':0,'land02':0,'solar':0,'trees':0}; n=0
for i in h.sample(25,random_state=11).index:
    g=G[i]; p=shapely.point_on_surface(g); c=shapely.centroid(g); b=(p.x-1,p.y-1,p.x+1,p.y+1); r=e.iloc[i]; v=M['boden'][r.boden]; n+=1
    for y,k,l in ((2026,-1,'brw2026:brw2026_vector'),(2002,0,'brw2002:brw_2002_vector')):
        a=[q['brw'] for s,q in get(l,b) if s.intersects(p) and (q['nutzung'] or '')[:1] in 'WM']; good=(v[k] in a) or (not a and v[k]==0); ok['land' if k else 'land02']+=good
        if not good: print(y,v[k],a)
    a=sum(q['anzahl_standardmodule'] or 0 for s,q in get('ua_solarpotenzial_solarrechner:c_gebaeude',g.bounds) if shapely.intersection(s,g).area>.5*s.area); ok['solar']+=abs(a-r.module)<=1
    if abs(a-r.module)>1: print('solar',r.module,a)
    t=sum(s.distance(c)<=100 for l in ('baumbestand:strassenbaeume','baumbestand:anlagenbaeume') for s,_ in get(l,(c.x-100,c.y-100,c.x+100,c.y+100))); ok['trees']+=t==r.baeume
    if t!=r.baeume: print('trees',r.baeume,t)
print(n,ok)
