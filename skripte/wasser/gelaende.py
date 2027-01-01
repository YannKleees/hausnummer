import re,io,sys,zipfile,requests,numpy as np,pandas as pd,os,time
S=int(sys.argv[1]); L=sorted(set(re.findall(r'https[^"]*DGM1_\d+_\d+\.zip',requests.get('https://gdi.berlin.de/data/dgm1/atom/0.atom').text)))
for u in L[S::2]:
    k=re.findall(r'(\d+)_(\d+)\.zip',u)[0]; f=f'dgm/{k[0]}_{k[1]}.npy'
    if os.path.exists(f): continue
    for _ in range(5):
        try:
            z=zipfile.ZipFile(io.BytesIO(requests.get(u,timeout=200).content)); n=max(z.namelist(),key=lambda n:z.getinfo(n).file_size); x0,y0=int(k[0])*1000,int(k[1])*1000
            s=np.zeros((1000,1000)); c=np.zeros((1000,1000),'i4')
            for a in pd.read_csv(z.open(n),sep=r'\s+',header=None,chunksize=400000,dtype='f8',engine='c'):
                a=a.values; q=((a[:,1]-y0)//2).astype(int).clip(0,999)*1000+((a[:,0]-x0)//2).astype(int).clip(0,999); s+=np.bincount(q,a[:,2],1000000).reshape(1000,1000); c+=np.bincount(q,minlength=1000000).reshape(1000,1000).astype('i4')
            np.save(f,np.where(c>0,s/np.maximum(c,1),np.nan).astype('f4')); break
        except Exception as e: print(u,e,flush=True); time.sleep(3)
print('done',flush=True)
