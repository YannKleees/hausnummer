import sys,numpy as np,pandas as pd,shapely,requests
from shapely import STRtree
from shapely.geometry import shape
from concurrent.futures import ThreadPoolExecutor
U='https://gdi.berlin.de/services/wfs/'
def wfs(l,total,size=4000,**k):
    def p(s):
        for _ in range(5):
            try: fs=requests.get(U+l.split(':')[0],params=dict(service='WFS',version='2.0.0',request='GetFeature',typeNames=l,count=size,startIndex=s,outputFormat='application/json',srsName='EPSG:25833'),timeout=200).json()['features']; return [(f['properties'],shapely.to_wkb(shape(f['geometry']))) for f in fs]
            except Exception: pass
    with ThreadPoolExecutor(3) as x: fs=[f for q in x.map(p,range(0,total,size)) for f in q]
    d=pd.DataFrame([f[0] for f in fs]); d['g']=shapely.from_wkb([f[1] for f in fs]); return d
f=wfs('ua_srhk:bb_srhk_feuerwehreinsaetze',58802); pt=wfs('ua_srhk:ba_srhk_feuerwehreinsaetze_pkt',6006)
for n,d in (('feuer',f),('punkte',pt)): d.assign(g=shapely.to_wkb(d.g.values)).to_parquet(n+'.parquet')
print(pt.angelegt.str[:4].value_counts().sort_index().to_dict(), pt.t.value_counts().head(12).to_dict(), pt.anzahl.sum())
H=pd.read_parquet('houses_water.parquet').dropna(subset=['ax']); P=shapely.points(H.ax,H.ay)
i,j=STRtree(f.g.values).query(P,predicate='intersects'); H['blk']=-1; H.iloc[i,H.columns.get_loc('blk')]=j
b=H[H.blk>=0].groupby('blk').agg(n=('max','size'),r50=('max',lambda v:(v>=50).mean()),r100=('max',lambda v:(v>=100).mean()),m=('mean','mean')); b['c']=f['count'].values[b.index]
print('blocks',len(b),'with missions',(b.c>0).sum())
b=b[b.n>=5]
for c in('r50','r100','m'):
    q=pd.qcut(b[c].rank(method='first'),5,labels=False); print(c,'missions per 100 houses by fifth:',(b.groupby(q).c.sum()/b.groupby(q).n.sum()*100).round(2).tolist(),'share of blocks with missions',b.groupby(q).c.apply(lambda v:(v>0).mean()).round(3).tolist())
