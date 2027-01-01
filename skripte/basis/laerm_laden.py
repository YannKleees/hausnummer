"""Laedt Fassadenpegel, Wohngebaeude, Adressen, Wohnlagen aus gdi.berlin.de (WFS, dl-de-zero-2.0)."""
import requests,os,time,pandas as pd
from shapely.geometry import shape
from concurrent.futures import ThreadPoolExecutor
B="https://gdi.berlin.de/services/wfs/"
def page(a):
    layer,props,start,n,out,keepgeom=a
    if os.path.exists(out):return
    err=None
    for t in range(5):
        try:
            p=dict(service='WFS',version='2.0.0',request='GetFeature',typeNames=layer,outputFormat='application/json',count=n,startIndex=start,srsName='EPSG:25833')
            if props:p['propertyName']=props
            r=requests.get(B+layer.split(':')[0],params=p,timeout=300);r.raise_for_status()
            j=r.json();rows=[]
            for f in j['features']:
                d=f['properties']
                if keepgeom=='pt':d['x'],d['y']=f['geometry']['coordinates'][:2]
                elif keepgeom=='wkb':d['g']=shape(f['geometry']).wkb
                rows.append(d)
            pd.DataFrame(rows).to_parquet(out);return
        except Exception as e:err=e;time.sleep(3)
    print('FAIL',out,str(err)[:200])
jobs=[]
def add(layer,props,total,n,tag,kg=None):
    for s in range(0,total,n):jobs.append((layer,props,s,n,f'data/{tag}_{s:08d}.parquet',kg))
add('wohnlagenadr2026:wohnlagenadr2026',None,400505,50000,'wl26','pt')
add('wohnlagenadr2024:wohnlagenadr2024',None,410000,50000,'wl24','pt')
add('adressen_berlin:adressen_berlin',None,403303,50000,'adr','pt')
add('ua_stratlaerm_2022:ab_wohngebaeude2022',None,305574,30000,'geb','wkb')
add('ua_stratlaerm_2022:aa_fp_gesamt2022','x,y,str_n,sch_n,flg_n,ges_den,ges_n',3799746,100000,'fp')
if __name__=='__main__':
    with ThreadPoolExecutor(4) as ex:list(ex.map(page,jobs))
