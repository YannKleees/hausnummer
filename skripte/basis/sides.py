"""Groups the walls of each house into sides, names each side and takes its median night noise."""
import numpy as np, pandas as pd, shapely
from shapely import STRtree
from build import LAERM, blocks, streets


def first_hit(sx, sy, nx, ny, reach, geo, skip=0.0):
    """Distance along each ray to the first geometry and its index."""
    start = shapely.points(sx, sy)
    ray = shapely.linestrings(np.stack([np.stack([sx, sy], 1), np.stack([sx + nx * reach, sy + ny * reach], 1)], 1))
    i, j = STRtree(geo).query(ray, predicate="intersects")
    d = shapely.distance(start[i], shapely.intersection(ray[i], geo[j]))
    hit = pd.DataFrame({"i": i, "j": j, "d": d})
    hit = hit[hit.d > skip].sort_values("d").drop_duplicates("i").set_index("i")
    return hit.d.reindex(range(len(sx))).fillna(1e9).values, hit.j.reindex(range(len(sx))).fillna(-1).astype(int).values


e, h = pd.read_parquet("raw/edges.parquet"), pd.read_parquet("raw/houses.parquet")
f = pd.read_parquet(LAERM + "fp_geb.parquet")
f["h"] = f.importid.map(pd.Series(h.index, h.importid))
f = f.dropna(subset="h").astype({"h": int}).reset_index(drop=True)

line = shapely.linestrings(np.stack([e[["ax", "ay"]].values, e[["bx", "by"]].values], 1))
p = shapely.points(f.x, f.y)
i, j = STRtree(line).query(p, predicate="dwithin", distance=1.0)
ok = e.h.values[j] == f.h.values[i]
i, j = i[ok], j[ok]
m = pd.DataFrame({"i": i, "j": j, "d": shapely.distance(p[i], line[j])}).sort_values("d").drop_duplicates("i").set_index("i")
f["e"] = m.j.reindex(f.index)
print("points", len(f), "on a wall", f.e.notna().mean())
f = f.dropna(subset="e").astype({"e": int})

k = np.sort(f.e.unique())
w = e.loc[k].copy()
w["n"] = f.groupby("e").size()
sx, sy = (w.ax + w.bx) / 2 + w.nx * .5, (w.ay + w.by) / 2 + w.ny * .5
s, b = streets(), blocks()
b = b[b.hoehe >= 6]
ds, js = first_hit(sx.values, sy.values, w.nx.values, w.ny.values, 60, s.geometry.values)
db, _ = first_hit(sx.values, sy.values, w.nx.values, w.ny.values, 60, b.geometry.values, skip=1.5)
own = pd.read_parquet(LAERM + "adr_geb.parquet", columns=["importid", "str_name"]).drop_duplicates()
own = set(zip(own.importid, own.str_name))
name = s.strassenname.values[js]
mine = np.array([(a, b) in own for a, b in zip(h.importid.values[w.h], name)])
street = (ds < 1e8) & (ds < db) & ((ds < 35) | mine)
w["label"] = np.where(street, name, np.where((db < 1e8) & (db < ds), "Hof", ""))

long = e.sort_values("len").drop_duplicates("h", keep="last").set_index("h")
turn = np.arctan2(long.ny, long.nx).reindex(w.h).values
w["q"] = np.round((np.arctan2(w.ny, w.nx) - turn) / (np.pi / 2)).astype(int) % 4
g = w.groupby(["h", "q", "label"], as_index=False).agg(n=("n", "sum"), len=("len", "sum"))
g = g.sort_values(["h", "q", "len"], ascending=[True, True, False])
g["main"] = g.groupby(["h", "q"]).label.transform("first")
g["to"] = np.where(g.n >= 3, g.label, g.main)
w = w.reset_index(names="e").merge(g[["h", "q", "label", "to"]], on=["h", "q", "label"]).drop(columns="label").rename(columns={"to": "label"})
w["side"] = w.groupby(["h", "q", "label"]).ngroup()
f["side"] = f.e.map(w.set_index("e").side)
w["wx"], w["wy"] = w.nx * w.len, w.ny * w.len
o = w.groupby("side").agg(h=("h", "first"), label=("label", "first"), len=("len", "sum"), wx=("wx", "sum"), wy=("wy", "sum"))
o["n"], o["db"] = f.groupby("side").size(), f.groupby("side").ges_n.median()
o["deg"] = np.degrees(np.arctan2(o.wx, o.wy)) % 360
w[["e", "side"]].to_parquet("raw/wall_side.parquet"); o.to_parquet("raw/sides.parquet"); f[["e", "side", "x", "y", "ges_n", "h"]].to_parquet("raw/points.parquet")

v = o[o.len >= 4].groupby("h").db.agg(["max", "min", "size"])
loud = v[v["max"] > 55]
print("houses", len(v), "loud", len(loud), "with a quiet side", (loud["min"] <= 45).mean(), "gap", (loud["max"] - loud["min"]).median())
print("quiet everywhere", (v["max"] <= 45).mean(), v["size"].value_counts().head(8).to_dict())
a = pd.read_parquet(LAERM + "adr_geb.parquet")
a["h"] = a.importid.map(pd.Series(h.index, h.importid))
for st, nr in [("Hermannstraße", 29), ("Schönhauser Allee", 135), ("Frankfurter Allee", 225), ("Sonnenallee", 100), ("Kantstraße", 50)]:
    for hh in a[(a.str_name == st) & (a.hnr == nr)].h.unique()[:1]:
        print(st, nr); print(o[o.h == hh][["label", "n", "db", "deg", "len"]].round(1).to_string())
