"""Gives every house its real roof and every block its heat on a summer afternoon: ../../docs/data/d*.bin."""
import glob, gzip, os, struct, sys
from collections import defaultdict
from multiprocessing import Pool
import numpy as np, pandas as pd, shapely
from shapely import STRtree
sys.argv = ["x"]; src = open("packen.py").read().split("relief = {}")[0]; exec(src)
PET = BL.schl5.map(pd.read_parquet("raw/tag.parquet").drop_duplicates("schl5").set_index("schl5").pet14h * 10).round().fillna(-1).astype(int).values


def outlines(k):
    head, p = unpack(f"{SEITE}t{k}.bin"); out = []; ha, hv, na, nv = p[0].astype(int), p[1].astype(float), p[3].astype(int), p[4].astype(float)
    for a, v, w in ((ha, hv, 4), (na, nv, 2)):
        i = at = 0
        while i < len(a):
            nr = a[i + 3] if w == 4 else a[i + 1]; i += w; rs = []
            for _ in range(nr): n = a[i]; i += 1; rs.append(np.c_[v[at:at + n], v[at + n:at + 2 * n]]); at += w * n
            out.append(shapely.Polygon(rs[0], [r for r in rs[1:] if len(r) > 2]).buffer(0) if len(rs[0]) > 2 else shapely.Polygon())
    return head, out


def tile(k):
    if not os.path.exists(f"{SEITE}t{k}.bin"): return k, None, 0, 0
    head, own = outlines(k); X, Y = X0 + k // 100 * SIZE, Y0 + k % 100 * SIZE; found = defaultdict(list); tree = STRtree(own); ox, oy = head["x"], head["y"]
    for kx in range(X // 1000 - 1, X // 1000 + 3):
        for ky in range(Y // 1000 - 1, Y // 1000 + 3):
            f = f"raw/dach/{kx}_{ky}.npz"
            if not os.path.exists(f): continue
            d = np.load(f); at = np.cumsum(d["r"][:, 3])[:-1]
            if not len(d["r"]): continue
            surf = defaultdict(list)
            for r, p in zip(d["r"], np.split(d["p"], at)): surf[r[0], r[1]].append((r[2], np.c_[(p[:, 0] - ox) * 10, (p[:, 1] - oy) * 10, (p[:, 2] - d["b"][r[0]]) * 10]))
            polys = []
            for key, rs in surf.items():
                rs.sort(key=lambda r: r[0]); q = [np.round(p).astype(int) for _, p in rs]; q = [p[np.any(p != np.roll(p, 1, 0), 1)] for p in q]
                if len(q[0]) > 2: polys.append([p for p in q if len(p) > 2])
            g = shapely.buffer(np.array([shapely.Polygon(q[0][:, :2], [r[:, :2] for r in q[1:]]) for q in polys]), 0); pt = shapely.point_on_surface(g); a, b = tree.query(pt, predicate="intersects")
            for i, j in dict(zip(a, b)).items(): found[j].append((polys[i], g[i].area))
    num, xyz, ok = [], [], 0
    for j, o in enumerate(own):
        s = found.get(j, []); good = o.area and .75 < sum(a for _, a in s) / o.area < 1.35; ok += bool(good); num.append(len(s) if good else 0)
        for q, _ in s if good else []:
            num.append(len(q))
            for r in q: num.append(len(r)); xyz.append(r)
    v = np.concatenate(xyz) if xyz else np.zeros((0, 3), int); v = np.clip(v, -32000, 32000); d = np.diff(v, axis=0, prepend=0).astype("<i2"); num = np.array(num, "<u2")
    pet = np.array([PET[i] for i in area.query(shapely.box(X, Y, X + SIZE, Y + SIZE), predicate="intersects") if rings(BL.geo.iloc[i], 1.5)], "<i2")
    return k, gzip.compress(struct.pack("<III", len(num), len(v), len(pet)) + num.tobytes() + d.T.tobytes() + pet.tobytes(), 9, mtime=0), ok, len(own)


if __name__ == "__main__":
    keys = sorted({struct.unpack("<I", open(p, "rb").read()[4 + i * 16:8 + i * 16])[0] for p in glob.glob("../../docs/data/k*.bin") for i in range(struct.unpack("<I", open(p, "rb").read(4))[0])}); groups = defaultdict(list); ok = n = 0
    if os.environ.get("NUR"): keys = [int(k) for k in os.environ["NUR"].split(",")]
    with Pool(2) as pool:
        for k, b, a, c in pool.imap_unordered(tile, keys):
            ok += a; n += c
            if b: groups[k // 200 * 100 + k % 100 // 2].append((k, b))
    for g, t in groups.items(): t.sort(); open(f"../../docs/data/d{g}.bin", "wb").write(struct.pack("<I", len(t)) + b"".join(struct.pack("<II", k, len(b)) for k, b in t) + b"".join(b for _, b in t))
    s = [os.path.getsize(f"../../docs/data/d{g}.bin") for g in groups]; print(ok, "of", n, "with roof;", len(s), "files", sum(s) / 1e6, "MB, largest", max(s) / 1e6)
