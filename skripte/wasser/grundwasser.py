import numpy as np,pandas as pd,rasterio
from rasterio.windows import Window
e=pd.read_parquet('../basis/raw/edges.parquet')
n=np.maximum(1,np.ceil(e.len/1.5)).astype(int).values
i=np.repeat(np.arange(len(e)),n); k=np.concatenate([(np.arange(m)+.5)/m for m in n]) if False else (np.arange(len(i))-np.repeat(np.cumsum(n)-n,n)+.5)/np.repeat(n,n)
h=e.h.values[i]
def pts(d): return (e.ax.values[i]+(e.bx-e.ax).values[i]*k+e.nx.values[i]*d, e.ay.values[i]+(e.by-e.ay).values[i]*k+e.ny.values[i]*d)
def sample(f,x,y):
    r=rasterio.open(f); c=((x-r.bounds.left)/r.res[0]).astype(int); q=((r.bounds.top-y)/r.res[1]).astype(int); out=np.full(len(x),np.nan,'f4')
    ok=(c>=0)&(q>=0)&(c<r.width)&(q<r.height); o=np.argsort(np.where(ok,q,1<<30)); B=2048
    for b in range(0,r.height,B):
        a,z=np.searchsorted(np.where(ok,q,1<<30)[o],[b,b+B]); 
        if a==z: continue
        w=r.read(1,window=Window(0,b,r.width,min(B,r.height-b))); s=o[a:z]; out[s]=w[q[s]-b,c[s]]
    out[(out==r.nodata)|(out<-1e6)]=np.nan; return out
S='raw/wasserstand_aussergewoehnliches_ereignis2022/starkregen_maxdepth_kostra_be_utm33.tif'
d1=sample(S,*pts(1.2)); d2=sample(S,*pts(2.4))
print('nan',np.isnan(d1).mean(), pd.Series(d1).describe())
g=pd.DataFrame({'h':h,'d':np.fmax(d1,d2)}); r=g.groupby('h').d.agg(['max','mean'])
H=pd.read_parquet('h.parquet'); c=e.groupby('h')[['ax','ay']].mean(); H=H.join(c).join(r)
H['gw']=np.nan; ok=H.ax.notna(); H.loc[ok,'gw']=sample('raw/flurabstand_zemhgw/MHGW_flurabstand.tif',H.ax[ok].values,H.ay[ok].values)
H.drop(columns='geometry').to_parquet('houses_water.parquet')
u=100 if np.nanquantile(d1,.999)<8 else 1
print('scale guess',u); m=H['max'].fillna(0)*u
for t in (10,20,30,50,100): print('water at wall >=',t,'cm:',(m>=t).sum(),round((m>=t).mean()*100,1),'%')
print('groundwater known',H.gw.notna().mean()); 
for t in (1,2,2.5,3,4): print('groundwater < ',t,'m:',(H.gw<t).sum(),round((H.gw<t).sum()/H.gw.notna().sum()*100,1),'% of known')
both=(m>=30)|(H.gw<2.5); print('either',both.sum(),both.mean())
