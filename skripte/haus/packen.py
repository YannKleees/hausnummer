"""Packs houses, ground with water, and the facts of each house into the files of the page."""
import glob, gzip, json, os, struct
from collections import defaultdict
import numpy as np, pandas as pd, shapely
from shapely import STRtree
from shapely.geometry.polygon import orient

X0, Y0, SIZE = 368000, 5798000, 2000
SEITE, REGEN = "../basis/teile/", "../regen/"
f = pd.read_parquet("raw/fakten.parquet"); cols = json.load(open("raw/tabellen.json"))["spalten"]; stat = {}


def unpack(path):
    b = gzip.decompress(open(path, "rb").read()); n = struct.unpack("<I", b[:4])[0]; head = json.loads(b[4:4 + n]); a = np.frombuffer(b[4 + n:], "<i2"); return head, np.split(a, np.cumsum(head["parts"])[:-1])


def rings(g, tol, keep=2):
    """Outlines of an area with fewer points; tiny parts are dropped."""
    g = shapely.simplify(g, tol); out = []
    for p in shapely.get_parts(g):
        if p.geom_type == "Polygon" and p.area > 60: p = orient(p); out += [np.round(shapely.get_coordinates(r)[:-1]).astype(int) for r in [p.exterior, *p.interiors] if len(r.coords) > 4]
    return out


# the blocks of the city: outline, night temperature, age class, supply with green, heating plan
R = lambda n: pd.read_parquet(f"raw/{n}.parquet"); T0 = json.load(open("raw/tabellen.json"))
BL = R("waerme").drop_duplicates("schl5"); BL["geo"] = shapely.make_valid(shapely.from_wkb(BL.g.values)); BL["w"] = BL.wvg_2045.map({k: i for i, k in enumerate(T0["waerme"])}).fillna(-1)
BL["n"] = BL.schl5.map(R("nacht").drop_duplicates("schl5").set_index("schl5").t2m04h * 10).round().fillna(-1); a = R("alter"); BL["a"] = BL.schl5.map(dict(zip(a.schluessel, range(len(a))))).fillna(-1)
BL["v"] = BL.schl5.map(R("gruenv").drop_duplicates("styp_id").set_index("styp_id").voeff_name.map({"versorgter Bereich": 3, "schlecht versorgter Bereich": 1, "unterversorgter Bereich": 2, "nicht versorgter Bereich": 0})).fillna(-1)
area, blocks = STRtree(BL.geo.values), {}


def land(k):
    """Blocks that touch a tile, as numbers: four values, count of rings, then length and points of each ring."""
    x, y = X0 + k // 100 * SIZE, Y0 + k % 100 * SIZE; out = []
    for i in area.query(shapely.box(x, y, x + SIZE, y + SIZE), predicate="intersects"):
        r = BL.iloc[i]; q = rings(r.geo, 1.5)
        if q: out += [int(r.n), int(r.a), int(r.v), int(r.w), len(q)] + [v for p in q for v in (len(p), *(p - [x, y]).ravel())]
    return np.clip(np.array(out), -32000, 32000).astype("<i2")


relief = {}
for p in glob.glob(REGEN + "site/data/k*.bin"):
    b = open(p, "rb").read(); n = struct.unpack("<I", b[:4])[0]; at = 4 + n * 12
    for i in range(n):
        k, x, y = struct.unpack("<III", b[4 + i * 12:16 + i * 12]); relief[k] = (b[at:at + x], b[at + x:at + x + y]); at += x + y
groups, loud = defaultdict(list), []
for k, g in f.groupby("tile"):
    _, p = unpack(f"{SEITE}t{k}.bin"); ha, hv, sa = p[0].astype(int), p[1], p[2].astype(int); walls, i, at = [], 0, 0; high = []; sides = []; s = 0
    while i < len(ha):
        ns, nr = ha[i + 2], ha[i + 3]; high.append(ha[i] >= 130); i += 4
        for r in range(nr):
            n = ha[i]; i += 1; walls.append(hv[at + 2 * n:at + 3 * n]); at += 4 * n
        q = sa[s:s + ns * 5].reshape(-1, 5); s += ns * 5; sides.append(q[:, 1]); big = q[q[:, 3] >= 40]; loud.append((k, len(loud), max(big[:, 1], default=0) / 10 if len(big) else np.nan))
    g = g.sort_values("local"); g["etagen"] = np.where((g.etagen == 0) & np.array(high), -1, g.etagen); f.loc[g.index, "etagen"] = g.etagen
    m = g[cols].values.astype("<i2"); assert len(sides) == len(m), k
    w, d = np.concatenate(walls), np.concatenate(sides) if sides else np.zeros(0, "<i2")
    blob = gzip.compress(struct.pack("<IIII", m.size, len(w), len(d), len(z := land(k))) + m.T.tobytes() + w.astype("<i2").tobytes() + d.astype("<i2").tobytes() + z.tobytes(), 9, mtime=0)
    groups[k // 200 * 100 + k % 100 // 2].append((k, *relief[k], blob))
for k in relief.keys() - set(f.tile):
    groups[k // 200 * 100 + k % 100 // 2].append((k, *relief[k], gzip.compress(struct.pack("<IIII", 0, 0, 0, len(z := land(k))) + z.tobytes(), mtime=0)))
for g, t in groups.items():
    with open(f"../../docs/data/k{g}.bin", "wb") as out:
        out.write(struct.pack("<I", len(t)) + b"".join(struct.pack("<IIII", k, len(a), len(b), len(c)) for k, a, b, c in t) + b"".join(a + b + c for _, a, b, c in t))
# compared are similar houses: from three storeys on, or smaller; -1 is a tall house without a number of storeys
q = lambda v: np.round(np.nanpercentile(v, np.arange(101)), 1).tolist(); L = pd.DataFrame(loud, columns=["tile", "i", "v"]); L["local"] = L.groupby("tile").cumcount(); f = f.merge(L[["tile", "local", "v"]], on=["tile", "local"], how="left")
f["cm"] = ("h" + f.tile.astype(str) + "-" + f.local.astype(str)).map(pd.read_parquet(REGEN + "raw/ergebnis.parquet").set_index("id").cm).values
stat = {"nacht": {"ab": 14.45, "breite": .2}}
for k, m in (("hoch", (f.etagen >= 3) | (f.etagen < 0)), ("klein", (f.etagen >= 0) & (f.etagen < 3))):
    g = f[m]; stat[k] = {"laut": q(g.v), "regen": q(g.cm), "nacht": q(g.nacht.where(g.nacht >= 0) / 10), "no2": q(g.no2.where(g.no2 >= 0) / 10), "park": q(g.parkweg.where(g.parkweg >= 0)), "bahn": q(g.bahnweg.where(g.bahnweg >= 0))}
    n = np.histogram(g.nacht[g.nacht >= 0] / 10, bins=14.45 + .2 * np.arange(30))[0]; stat["nacht"][k] = np.round(n / n.sum() * 100, 1).tolist()
T = json.load(open("raw/tabellen.json")) | {"stat": stat}; T.pop("verkauft", None); T["kuehl"] = [[a, x, y, b, c[:120]] for a, x, y, b, c in T["kuehl"]]
open("../../docs/data/tabellen.bin", "wb").write(gzip.compress(json.dumps(T, ensure_ascii=False, separators=(",", ":")).encode(), 9, mtime=0))
s = [os.path.getsize(x) for x in glob.glob("../../docs/data/k*.bin")]; print(len(s), "files", sum(s) / 1e6, "MB, largest", max(s) / 1e6, "tables", os.path.getsize("../../docs/data/tabellen.bin") / 1e3, "KB")

# surroundings: parks, plans and main roads of the whole city in one file, in steps of 1 m from the corner
def pack(items):
    out = []
    for v, q in items: out += [v, *divmod(len(q), 65536)[::-1]] + [t for p in q for t in (len(p), *(p - [X0, Y0]).ravel())]
    return np.array(out, "<i4").astype("<u2")


pk = R("park"); pk = pk[pd.to_numeric(pk.katasterfl) > 2000].reset_index(drop=True); bp = R("bplan"); bp["j"] = bp.afs_beschl.str[:4].fillna("0").astype(int); bp = bp[bp.j >= 2005].reset_index(drop=True)
st = pd.concat([pd.read_parquet(p) for p in sorted(glob.glob(SEITE.replace("teile/", "raw/") + "str_*.parquet"))])
def ways(m): return [np.round(shapely.get_coordinates(l)).astype(int) for l in shapely.simplify(shapely.get_parts(shapely.line_merge(shapely.multilinestrings(shapely.get_parts(shapely.from_wkb(st.g[m].values))))), 3) if l.length > 25]
big = st.strassenklasse.isin(["A", "B"]) | st.strassenname.isin(set(R("strasse").name.dropna())); main, small = ways(big), ways(~big & st.strassenklasse.isin(["G", "N", "P"]))
parts = [pack([(i, rings(g, 3)) for i, g in enumerate(shapely.make_valid(shapely.from_wkb(pk.g.values)))]), pack([(i, rings(g, 2)) for i, g in enumerate(shapely.make_valid(shapely.from_wkb(bp.g.values)))]), pack([(0, main)]), pack([(0, small)]), pack([(i, rings(g, 4)) for i, g in enumerate(shapely.make_valid(shapely.from_wkb(R("gewaesser").g.values)))])]
raw = gzip.compress(struct.pack("<5I", *map(len, parts)) + b"".join(p.tobytes() for p in parts), 9, mtime=0); open("../../docs/data/umkreis.bin", "wb").write(raw); print("surroundings", len(raw) / 1e3, "KB", [len(p) for p in parts])
