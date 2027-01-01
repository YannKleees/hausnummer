"""Water depth in heavy rain: a 2 m map per tile, and the depth at every wall of every residential building."""
import os, sys
import numpy as np, pandas as pd, rasterio
from rasterio.windows import Window

SRC = "../wasser/raw/wasserstand_aussergewoehnliches_ereignis2022/starkregen_maxdepth_kostra_be_utm33.tif"
X0, Y0, SIZE = 368000, 5798000, 2000


def tile_depth(r, kx, ky):
    """Mean water depth in cm on a 2 m grid, rows from south to north; cells inside buildings are 0."""
    x, y = X0 + kx * SIZE, Y0 + ky * SIZE
    a = r.read(1, window=Window(int(x - r.bounds.left), int(r.bounds.top - y - SIZE), SIZE, SIZE), boundless=True, fill_value=0)[::-1]
    a = np.where((a > 0) & (a < 1000), a, 0).reshape(1000, 2, 1000, 2)
    n = (a > 0).sum((1, 3))
    return np.where(n > 1, a.sum((1, 3)) / np.maximum(n, 1), 0).astype("f4")


if __name__ == "__main__":
    r = rasterio.open(SRC); os.makedirs("raw/tiefe", exist_ok=True)
    e = pd.read_parquet("raw/edges.parquet")
    keys = set(map(tuple, np.unique(np.stack([(e.ax - X0) // SIZE, (e.ay - Y0) // SIZE], 1).astype(int), axis=0)))
    keys = {(a + i, b + j) for a, b in keys for i in (-1, 0, 1) for j in (-1, 0, 1) if a + i >= 0 and b + j >= 0}
    n = np.maximum(1, np.ceil(e.len / 1.0)).astype(int).values
    i = np.repeat(np.arange(len(e)), n); k = (np.arange(len(i)) - np.repeat(np.cumsum(n) - n, n) + .5) / np.repeat(n, n)
    best = np.zeros(len(i), "f4")
    x, y = e.ax.values[i] + (e.bx - e.ax).values[i] * k, e.ay.values[i] + (e.by - e.ay).values[i] * k
    tx, ty = ((x - X0) // SIZE).astype(int), ((y - Y0) // SIZE).astype(int)
    for kx, ky in sorted(keys):
        d = tile_depth(r, kx, ky); np.save(f"raw/tiefe/{kx * 100 + ky}.npy", d)
        q = np.flatnonzero((tx == kx) & (ty == ky))
        for off in (1.6, 2.8):
            c = ((x[q] + e.nx.values[i[q]] * off - X0 - kx * SIZE) // 2).astype(int).clip(0, 999); w = ((y[q] + e.ny.values[i[q]] * off - Y0 - ky * SIZE) // 2).astype(int).clip(0, 999)
            best[q] = np.maximum(best[q], d[w, c])
    p = pd.DataFrame({"e": i, "cm": best, "m": (e.len / n).values[i]})
    e["cm"] = p.groupby("e").cm.median()
    s = pd.read_parquet("raw/wall_side.parquet"); p["side"] = p.e.map(s.set_index("e").side)
    # depth that is reached along at least 2 m of a side
    q = p.dropna(subset="side").sort_values(["side", "cm"], ascending=[True, False]); q["sum"] = q.groupby("side").m.cumsum()
    o = q[q["sum"] >= 1.99].groupby("side").cm.first()
    pd.DataFrame({"cm": o}).to_parquet("raw/side_cm.parquet"); e[["cm"]].to_parquet("raw/wall_cm.parquet")
    h = pd.read_parquet("raw/sides.parquet", columns=["h"]).join(o).groupby("h").cm.max().dropna()
    print(len(keys), "tiles, houses", len(h), {t: round((h >= t).mean() * 100, 1) for t in (10, 30, 50, 100)})
