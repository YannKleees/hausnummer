"""Ground heights (4 m grid, 5 cm steps) and water depth (2 m grid, 4 cm steps) in files for the page."""
import glob, gzip, json, os, struct
from collections import defaultdict
import numpy as np


def ground(kx, ky):
    f = f"../wasser/dgm/{368 + 2 * kx}_{5798 + 2 * ky}.npy"
    a = np.load(f) if os.path.exists(f) else np.full((1000, 1000), np.nan)
    a = np.where(np.isnan(a), np.nanmean(a) if np.isfinite(a).any() else 35, a)
    q = np.round(a.reshape(500, 2, 500, 2).mean((1, 3)) * 20).astype("i4")
    d = q.copy(); d[:, 1:] -= q[:, :-1]; e = d.copy(); e[1:] -= d[:-1]
    return e.astype("<i2").tobytes()


groups = defaultdict(list)
for f in glob.glob("teile/t*.bin"):
    k = int(os.path.basename(f)[1:-4]); d = np.load(f"raw/tiefe/{k}.npy")
    u = np.where(d < 4, 0, np.minimum(255, np.round(d / 4))).astype("u1")
    groups[k // 200 * 100 + k % 100 // 2].append((k, gzip.compress(ground(k // 100, k % 100) + u.tobytes(), 9, mtime=0)))
for f in glob.glob("site/data/[kr]*.bin"):
    os.remove(f)
# one file for four tiles; each tile has its houses first and then ground and water
for g, t in groups.items():
    body = [(k, open(f"teile/t{k}.bin", "rb").read(), b) for k, b in t]
    with open(f"site/data/k{g}.bin", "wb") as out:
        out.write(struct.pack("<I", len(t)) + b"".join(struct.pack("<III", k, len(a), len(b)) for k, a, b in body) + b"".join(a + b for _, a, b in body))
s = [os.path.getsize(f) for f in glob.glob("site/data/k*.bin")]
print(len(s), "files, largest", max(s) / 1e6, "all", sum(s) / 1e6, "MB")
