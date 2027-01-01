"""Packs sun, land values, trees, lamps and street life: ../../docs/data/e*.bin for the tiles and ../../docs/data/mehr.bin for the tables."""
import glob, gzip, json, os, struct
from collections import defaultdict
import numpy as np, pandas as pd, shapely
from pyproj import Transformer
from shapely import STRtree

X0, Y0, SIZE = 368000, 5798000, 2000
R = lambda n: pd.read_parquet(f"raw/{n}.parquet")
geo = lambda d: shapely.from_wkb(d.g.values)
h = pd.read_parquet("../basis/raw/houses.parquet"); G = shapely.from_wkb(h.geometry.values); P = shapely.point_on_surface(G); N = len(h)
c = shapely.get_coordinates(shapely.centroid(G)); f = pd.read_parquet("raw/fakten.parquet")[["tile", "local", "etagen"]]; F, M = {}, {}

# sun: every building of the solar map belongs to the house that it stands on
s = R("solar").dropna(subset=["gebaeudepunkt_lon"]); x, y = Transformer.from_crs(4326, 25833, always_xy=True).transform(s.gebaeudepunkt_lon.astype(float).values, s.gebaeudepunkt_lat.astype(float).values)
i, j = STRtree(G).query_nearest(shapely.points(x, y), max_distance=2, all_matches=False); s = s.iloc[i].assign(h=j); g = s.groupby("h")[["geeignete_flaeche", "anzahl_standardmodule", "potenzielle_leistung"]].sum().reindex(range(N))
known = g.anzahl_standardmodule.notna(); F["module"] = g.anzahl_standardmodule.fillna(-1).clip(upper=30000); F["kwp"] = (g.potenzielle_leistung * 10).fillna(-1).clip(upper=30000); F["dach"] = g.geeignete_flaeche.fillna(-1).clip(upper=30000); print("sun known", known.mean(), F["module"][known].describe().round(1).to_dict())

# land values: one row of 25 years for each house, in euro per square metre
val = np.zeros((N, 25), int); use = np.zeros(N, int)
for k, year in enumerate(range(2002, 2027)):
    d = R(f"brw{year}"); d = d[d.g.notna() & d.brw.notna()]; u = d.nutzung.fillna("").str[:1]; d = d.assign(p=u.map({"W": 2, "M": 1}).fillna(0)).sort_values("p").reset_index(drop=True); i, j = STRtree(geo(d)).query(P, predicate="intersects"); o = np.lexsort((j, i)); val[i[o], k] = pd.to_numeric(d.brw).fillna(0).astype(int).values[j[o]]
    if year == 2026: use[i[o]] = d.p.values[j[o]]
val[use == 0] = 0; rows, F["boden"] = np.unique(val, axis=0, return_inverse=True); F["boden"] = F["boden"].reshape(-1); M["boden"] = rows.tolist(); print("land rows", len(rows), "known 2026", (val[:, -1] > 0).mean(), "all years", (val > 0).all(1).mean(), np.median(val[(val > 0).all(1)], 0)[[0, 8, 16, 24]])


def block(name, col, near=15):
    d = R(name); d = d[d.g.notna()].reset_index(drop=True); i, j = STRtree(geo(d)).query_nearest(P, max_distance=near, all_matches=False); out = np.full(N, -1.); out[i] = pd.to_numeric(d[col]).fillna(-1).values[j]; return out


F["versiegelt"] = block("versiegelt", "vg_2021").round(); F["menschen"] = block("menschen", "ew2025")


def places(name, label, more=None, keep=None):
    d = R(name); d = d[d.g.notna()]; d = d[keep(d)] if keep else d; d = d.reset_index(drop=True); xy = shapely.get_coordinates(shapely.centroid(geo(d))); i, j = STRtree(shapely.points(xy)).query_nearest(P, max_distance=20000, all_matches=False); out = np.full(N, -1); out[i] = j
    F[name] = out; M[name] = [[str(a).strip(), int(x), int(y), *([str(b)] if more else [])] for a, (x, y), b in zip(d[label], xy, d[more] if more else d[label])]


places("brunnen", "standort", keep=lambda d: ~d.einschraenkungen.fillna("").str.contains("außer Betrieb|ausser Betrieb")); places("laden", "adresse", "anzahl_ladepunkte"); places("bad", "name_des_schwimmbads", "badkategorie"); places("klinik", "kkh_standort")

# trees and lamps
b = pd.concat([R("baum1").assign(s=1), R("baum2").assign(s=0)]); b = b[b.g.notna()]; xy = shapely.get_coordinates(geo(b)); num = lambda k: pd.to_numeric(b[k], errors="coerce").fillna(0)
top = b.gattung_deutsch.fillna("").str.strip().str.title().replace({"": "Andere"}); names = [n for n in top.value_counts().index if n != "Andere"][:120]; M["gattung"] = ["Andere", *names]; print(names[:24])
T = pd.DataFrame(dict(x=xy[:, 0], y=xy[:, 1], a=top.map({n: i + 1 for i, n in enumerate(names)}).fillna(0).astype(int).values, j=num("pflanzjahr").clip(upper=2026).where(lambda v: v > 1700, 0).values, h=num("baumhoehe").clip(0, 60).values, k=num("kronedurch").clip(0, 40).values, s=b.s.values)); T["j"] = np.where(T.j > 0, np.clip(T.j - 1780, 1, 255), 0)
l = R("lampe"); l = l[~l.status.fillna("").str.contains("er Betrieb|emontiert")]; print(l.leuchtentyp.value_counts().head(12).to_dict(), l.betriebsart.value_counts().to_dict(), l.status.value_counts().to_dict()); l = l[~l.leuchtentyp.fillna("").str.contains("kasten|Kasten|schrank|Schrank|säule|Mast ohne")]; L = pd.DataFrame(dict(x=pd.to_numeric(l.east), y=pd.to_numeric(l.north), gas=l.betriebsart.fillna("").str.contains("Gas").astype(int))).dropna()
tr = STRtree(shapely.points(T.x, T.y)); i, _ = tr.query(shapely.points(c), predicate="dwithin", distance=100); F["baeume"] = np.bincount(i, minlength=N)
for d in (T, L): d["t"] = ((d.x - X0) // SIZE).astype(int) * 100 + ((d.y - Y0) // SIZE).astype(int)

E = pd.DataFrame(F).astype(int); E["tile"], E["local"] = f.tile.values, f.local.values; E.to_parquet("raw/fakten2.parquet"); cols = list(F); M["spalten"] = cols
q = lambda v: np.percentile(v, np.arange(101)).round(1).tolist(); tall = (f.etagen >= 3) | (f.etagen < 0); M["stat"] = {n: {"baeume": q(E.baeume[m]), "dach": q(E.dach[m & (E.dach >= 0)])} for n, m in (("hoch", tall), ("klein", ~tall))}
r = R("rad"); r = r[r.g.notna()]; lines = [np.round(shapely.get_coordinates(p)).astype(int) for p in shapely.simplify(shapely.get_parts(shapely.line_merge(shapely.multilinestrings(shapely.get_parts(geo(r))))), 3)]; lines = [p for p in lines if len(p) > 1]; M["rad"] = [np.diff(p, axis=0, prepend=[[X0, Y0]]).ravel().tolist() for p in lines]
n25 = val[(val > 0).all(1)]; M["bodenmitte"] = np.median(n25, 0).tolist()
open("../../docs/data/mehr.bin", "wb").write(gzip.compress(json.dumps(M, ensure_ascii=False, separators=(",", ":")).encode(), 9, mtime=0)); print("tables", os.path.getsize("../../docs/data/mehr.bin") / 1e3, "KB")

tiles = json.load(open("../../docs/data/kacheln.json")); groups = defaultdict(list); hs, ts, ls = dict(list(E.groupby("tile"))), dict(list(T.groupby("t"))), dict(list(L.groupby("t")))
for k in tiles:
    a, x, y = hs.get(k), X0 + k // 100 * SIZE, Y0 + k % 100 * SIZE; a = a.sort_values("local")[cols].values.astype("<i2") if a is not None else np.zeros((0, len(cols)), "<i2"); t, l = ts.get(k, T[:0]), ls.get(k, L[:0]); t = t.sort_values(["x"]); l = l.sort_values("x"); at = lambda d: np.c_[(d.x - x) * 10, (d.y - y) * 10].round().clip(0, 65535).astype("<u2")
    blob = struct.pack("<III", len(a), len(t), len(l)) + a.T.tobytes() + at(t).T.tobytes() + at(l).T.tobytes() + t[["a", "j", "h", "k"]].values.astype("u1").T.tobytes() + l.gas.values.astype("u1").tobytes(); groups[k // 300 * 100 + k % 100 // 3].append((k, gzip.compress(blob, 9, mtime=0)))
for g, t in groups.items(): open(f"../../docs/data/e{g}.bin", "wb").write(struct.pack("<I", len(t)) + b"".join(struct.pack("<II", k, len(b)) for k, b in t) + b"".join(b for _, b in t))
s = [os.path.getsize(f"../../docs/data/e{g}.bin") for g in groups]; print(len(s), "files", sum(s) / 1e6, "MB, largest", max(s) / 1e6, {k: int(E[k].max()) for k in cols})
