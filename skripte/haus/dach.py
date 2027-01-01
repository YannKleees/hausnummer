"""Loads the real roofs of Berlin (3D building models, LoD 2) from gdi.berlin.de into raw/dach/, one file per square kilometre."""
import io, os, re, sys, time, zipfile
import numpy as np, requests
from multiprocessing import Pool

TEIL = re.compile(rb"<bldg:(RoofSurface|GroundSurface)\b.*?</bldg:\1>", re.S); RING = re.compile(rb"<gml:(exterior|interior)>.*?<gml:posList[^>]*>([^<]+)<", re.S)


def lade(url):
    out = "raw/dach/" + re.search(r"(\d+_\d+)\.zip", url)[1] + ".npz"
    if os.path.exists(out): return
    for _ in range(6):
        try: z = zipfile.ZipFile(io.BytesIO(requests.get(url, timeout=240).content)); break
        except Exception: time.sleep(4)
    else: return print("failed", url, flush=True)
    text = b"".join(z.read(n) for n in z.namelist()); pts, rings, boden = [], [], []  # rings: building, surface, 0 outer or 1 inner, count of points
    s = 0
    for b, body in enumerate(re.split(rb"<bldg:Building ", text)[1:]):
        low = 1e9
        for m in TEIL.finditer(body):
            for kind, p in RING.findall(m[0]):
                p = np.array(p.split(), "f8").reshape(-1, 3)[:-1]
                if m[1] == b"GroundSurface": low = min(low, p[:, 2].min()); continue
                pts.append(p); rings.append((b, s, kind == b"interior", len(p)))
            s += 1
        boden.append(low)
    np.savez_compressed(out, p=np.concatenate(pts) if pts else np.zeros((0, 3)), r=np.array(rings, "i4").reshape(-1, 4), b=np.array(boden))


if __name__ == "__main__":
    with Pool(6) as pool:
        for i, _ in enumerate(pool.imap_unordered(lade, open("raw/dach/liste.txt").read().split())):
            if i % 50 == 0: print(i, flush=True)
    print("done", len([x for x in os.listdir("raw/dach") if x.endswith("npz")]))
