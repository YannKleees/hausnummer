import pandas as pd,glob,shapely,numpy as np,gc,duckdb
from shapely import STRtree
fs=sorted(glob.glob('data/geb_*.parquet'));g=pd.concat([pd.read_parquet(f) for f in fs],ignore_index=True)
geom=shapely.from_wkb(g.g.values);ids=g.importid.values;area=shapely.area(geom);del g;gc.collect();T=STRtree(geom)
out=[]
for f in sorted(glob.glob('data/fp_*.parquet')):
    p=pd.read_parquet(f);pt=shapely.points(p.x.values,p.y.values)
    i,d=T.query_nearest(pt,max_distance=1.0,return_distance=True,all_matches=False)
    q=p.iloc[i[0]][['x','y','flg_n','ges_den','ges_n']].astype('float32').copy();q['x']=p.x.values[i[0]];q['y']=p.y.values[i[0]];q['importid']=ids[i[1]];q['d']=d;out.append(q)
o=pd.concat(out);o.to_parquet('data/fp_geb.parquet',index=False);print(len(o),o.d.describe().round(3).to_dict())
pd.DataFrame(dict(importid=ids,area=area)).to_parquet('data/area.parquet')
a=pd.concat([pd.read_parquet(f) for f in sorted(glob.glob('data/adr_*.parquet'))],ignore_index=True)
i,d=T.query_nearest(shapely.points(a.x.values,a.y.values),max_distance=15,return_distance=True,all_matches=False)
a=a.iloc[i[0]].copy();a['importid']=ids[i[1]];a['dist']=d;a.to_parquet('data/adr_geb.parquet',index=False);print('adr',len(a))
