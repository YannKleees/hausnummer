"""Collects the facts for every residential building: a row of numbers per house, and tables with the names behind them."""
import glob, gzip, json, os, re, struct
import numpy as np, pandas as pd, rasterio, shapely
from shapely import STRtree

SEITE, REGEN = "../basis/", "../regen/"
X0, Y0, SIZE = 368000, 5798000, 2000
geo = lambda d: shapely.from_wkb(d.g.values)
R = lambda n: pd.read_parquet(f"raw/{n}.parquet")

h = pd.read_parquet(SEITE + "raw/houses.parquet"); h["geometry"] = shapely.from_wkb(h.geometry.values)
c = shapely.get_coordinates(shapely.centroid(h.geometry.values)); h["x"], h["y"] = c.T
h["tile"] = ((h.x - X0) // SIZE).astype(int) * 100 + ((h.y - Y0) // SIZE).astype(int); h["local"] = h.groupby("tile").cumcount()
P = shapely.point_on_surface(h.geometry.values); N = len(h)


def inside(name, col=None, near=0):
    """Row of the area that a house lies in; with near also the next area within so many metres."""
    d = R(name).reset_index(drop=True); g = geo(d); out = np.full(N, -1)
    i, j = STRtree(g).query(P, predicate="intersects"); out[i[::-1]] = j[::-1]
    if near:
        m = np.flatnonzero(out < 0); i, j = STRtree(g).query_nearest(P[m], max_distance=near, all_matches=False); out[m[i]] = j
    return (d, out) if col is None else np.where(out >= 0, d[col].values[out], None)


def nearest(d, reach=6000):
    i, j = STRtree(d.p.values).query_nearest(P, max_distance=reach, all_matches=False); out = np.full(N, -1); out[i] = j; return out


def points(d, label, extra=()):
    """A table with name and place, for things that have a position."""
    xy = shapely.get_coordinates(shapely.centroid(geo(d))); d = d.assign(p=shapely.points(xy)); T = [[str(n).strip(), int(x), int(y), *e] for n, (x, y), e in zip(d[label], xy, d[list(extra)].astype(str).values if extra else [()] * len(d))]
    return d, T


F, T = {}, {}
cls = [["x_bis_1900"], ["x1901_1910", "x1911_1920", "x1921_1930", "x1931_1940", "x1941_1950"], ["x1951_1960", "x1961_1970", "x1971_1980", "x1981_1990"], None]
d, F["alter"] = inside("alter", near=15); old = [k for q in cls[:3] for k in q]; cls[3] = [k for k in d.columns if re.match(r"x\d", k) and k not in old]; print(cls[3])
n = np.stack([d[k].replace({"1 - 3": "2"}).astype(float).fillna(0).sum(axis=1) for k in cls], 1); T["alter"] = n.astype(int).tolist(); F["alter"] = np.where((F["alter"] >= 0) & (n.sum(1)[F["alter"]] > 0), F["alter"], -1)
g = pd.concat([R(n)[["aog", "g"]] for n in ("g3", "g5", "g7", "g10")]); i, j = STRtree(geo(g)).query(P, predicate="intersects"); F["etagen"] = np.full(N, 0); F["etagen"][i] = pd.to_numeric(g.aog).fillna(0).astype(int).values[j]

w = R("wohnlage"); i, j = STRtree(h.geometry.values).query_nearest(geo(w), max_distance=12, all_matches=False)
m = pd.DataFrame({"h": j, "w": w.wol.map({"einfach": 1, "mittel": 2, "gut": 3}).values[i]}).dropna().groupby("h").w.median().round().astype(int); F["wohnlage"] = m.reindex(range(N)).fillna(0).astype(int).values
_, i = inside("lwu"); F["stadt"] = (i >= 0).astype(int)
d, F["milieu"] = inside("milieu"); T["milieu"] = [[a, b[-4:]] for a, b in zip(d.gebietsname, d.f_in_kraft.fillna("    "))]
d, F["raum"] = inside("miete", near=300); u = R("umwandlung").set_index("prognoseraum_nummer").wohnung_umwandp
T["raum"] = [[a, round(float(b), 2), round(float(u.get(k, np.nan)), 1) if k in u.index else None] for a, b, k in zip(d.prognoseraum_bezeichnung, d.angebotsmieten, d.prognoseraum_nummer)]
d, F["kiez"] = inside("eig_nat", near=60); e = d[["plr_schl", "plrname", "nat_pers"]]
for n, k in (("eig_jur", "jur_pers"), ("eig_stadt", "stwbg"), ("eig_gen", "genossen"), ("eig_gem", "sozvermiet")): e = e.merge(R(n)[["plr_schl", k]], on="plr_schl", how="left")
s = e[["nat_pers", "jur_pers", "stwbg", "genossen", "sozvermiet"]]; print("nat+jur", (s.nat_pers + s.jur_pers).describe().round(1).to_dict(), "nat+jur+stadt+gen", (s.nat_pers + s.jur_pers + s.stwbg + s.genossen).describe().round(1).to_dict())
T["kiez"] = e.drop(columns="plr_schl").round(1).astype(object).where(e.drop(columns="plr_schl").notna(), None).values.tolist()
d, i = inside("waerme", near=15); T["waerme"] = sorted(d.wvg_2045.dropna().unique()); F["waerme"] = np.where(i >= 0, d.wvg_2045.map({k: n for n, k in enumerate(T["waerme"])}).fillna(-1).astype(int).values[i], -1)
T["netz"] = sorted(d.betr_wn_2045.dropna().unique()); F["netz"] = np.where(i >= 0, d.betr_wn_2045.map({k: n for n, k in enumerate(T["netz"])}).fillna(-1).astype(int).values[i], -1)
for n, k, col in (("nacht", "nacht", "t2m04h"), ("tag", "tag", "pet14h")): d, i = inside(n, near=15); F[k] = np.where(i >= 0, (d[col].values[i] * 10).round(), -1).astype(int)
_, i = inside("hitze"); F["hitze"] = (i >= 0).astype(int)
for k, f in (("no2", "no2"), ("pm", "pm2_5")):
    r = rasterio.open(f"raw/luft/2025_pollutant_grid_avg_{f}.tif"); a = r.read(1); q = np.clip(((r.bounds.top - h.y) // 50).astype(int), 0, a.shape[0] - 1); z = np.clip(((h.x - r.bounds.left) // 50).astype(int), 0, a.shape[1] - 1); v = a[q, z]; F[k] = np.where((v > 0) & (v < 900), (v * 10).round(), -1).astype(int)
d, i = inside("gruenv", near=15); F["gruen"] = np.where(i >= 0, d.voeff_name.map({"versorgter Bereich": 3, "schlecht versorgter Bereich": 1, "unterversorgter Bereich": 2, "nicht versorgter Bereich": 0}).fillna(-1).astype(int).values[i], -1)

pk = R("park"); pk = pk[pd.to_numeric(pk.katasterfl) > 2000].reset_index(drop=True); pg = geo(pk); i, dist = STRtree(pg).query_nearest(P, max_distance=5000, all_matches=False, return_distance=True); F["park"] = np.full(N, -1); F["park"][i[0]] = i[1]; F["parkweg"] = np.full(N, -1); F["parkweg"][i[0]] = dist.round().astype(int)
xy = shapely.get_coordinates(shapely.centroid(pg)); T["park"] = [[re.sub(r"\s*\(.*\)", "", str(a)).strip(), int(x), int(y), int(f)] for a, (x, y), f in zip(pk.namenr, xy, pd.to_numeric(pk.katasterfl))]
d, T["spiel"] = points(R("spiel"), "namenr"); F["spiel"] = nearest(d)
s = pd.read_parquet("raw/halte.parquet"); s["p"] = shapely.points(s.x, s.y); s["name"] = s.name.str.replace(r"^Berlin, |^\\+", "", regex=True); T["halt"] = [[n, int(x), int(y), k] for n, x, y, k in zip(s.name, s.x, s.y, s.k)]
for name, need in (("halt", "B|T"), ("bahn", "S|U")): q = np.flatnonzero(s.k.str.contains(need)); i = nearest(s.iloc[q], 9000); F[name] = np.where(i >= 0, q[i], -1); F[name + "weg"] = np.where(i >= 0, np.hypot(s.x.values[q][i] - h.x, s.y.values[q][i] - h.y).round(), -1).astype(int)
d, T["apotheke"] = points(R("apotheke"), "aponame"); F["apotheke"] = nearest(d)
s = R("schule"); s = s[(s.schultyp == "Grundschule") & (s.traeger == "oeffentlich")].reset_index(drop=True); d, T["schule"] = points(s, "schulname"); near_s = nearest(d)
e = R("esb"); eg = geo(e); a, b = STRtree(eg).query(d.p.values, predicate="intersects"); first = pd.Series(a, b).groupby(level=0).first(); many = pd.Series(a, b).groupby(level=0).size()
i, j = STRtree(eg).query(P, predicate="intersects"); z = np.full(N, -1); z[i] = j; F["schule"] = np.array([first.get(k, -1) if many.get(k, 0) == 1 else -1 for k in z]); print("school known", (F["schule"] >= 0).mean()); F["schule"] = np.where(F["schule"] >= 0, F["schule"], -2 - near_s)
s = R("denkmal"); s = s[s.typ.isin(["Baudenkmal", "Gesamtanlage", "Ensemble"])].sort_values("typ", key=lambda t: t.map({"Ensemble": 0, "Gesamtanlage": 1, "Baudenkmal": 2})).reset_index(drop=True); i, j = STRtree(geo(s)).query(P, predicate="intersects"); F["denkmal"] = np.full(N, -1); F["denkmal"][i] = j; T["denkmal"] = s[["typ", "id"]].values.tolist()
d, F["parkzone"] = inside("parkzone"); T["parkzone"] = d[["parkzone", "gebuehr", "zeiten"]].fillna("").values.tolist()
b = R("bplan"); b["j"] = b.afs_beschl.str[:4].fillna("0").astype(int); b = b[b.j >= 2005].reset_index(drop=True); i, dist = STRtree(geo(b)).query_nearest(P, max_distance=200, all_matches=False, return_distance=True); F["bplan"] = np.full(N, -1); F["bplan"][i[0]] = i[1]; F["bplanweg"] = np.full(N, -1); F["bplanweg"][i[0]] = dist.round().astype(int)
T["bplan"] = [[a, re.sub(r"^für (das|die|den) ", "", str(t)).strip()[:220], int(j)] for a, t, j in zip(b.planname, b.bereich, b.j)]
d, T["kuehl"] = points(R("kuehl"), "kuehle_raeume", ("adresse", "oeffnungszeiten")); F["kuehl"] = nearest(d, 30000)
A = pd.concat([pd.read_parquet(p, columns=["hnr", "hnr_zusatz", "str_name", "plz", "bez_name", "ort_name", "x", "y"]) for p in sorted(glob.glob("../basis/data/adr_0*.parquet"))]); A = A[A.x.notna()].reset_index(drop=True)
norm = lambda t: t.str.lower().str.replace("ß", "ss").str.replace(r"str\.?$|strasse$", "str", regex=True).str.replace(r"[^a-zäöü0-9]", "", regex=True)
_, i = STRtree(shapely.points(A.x, A.y)).query_nearest(P, all_matches=False); T["ort"] = sorted(set(zip(A.ort_name, A.bez_name))); F["ort"] = pd.Series(list(zip(A.ort_name, A.bez_name))).map({k: n for n, k in enumerate(T["ort"])}).values[i]; F["plz"] = A.plz.astype(int).values[i] - 10000
k = pd.read_csv("raw/kita.csv", sep=";", encoding="latin-1", dtype=str).dropna(subset=["Strasse", "Hausnummer"]); k["nr"] = k.Hausnummer.str.extract(r"(\d+)")[0].fillna("0").str.lstrip("0"); k["s"] = norm(k.Strasse)
A["s"], A["nr"] = norm(A.str_name), A.hnr.astype(float).fillna(0).astype(int).astype(str); a = A.drop_duplicates(["s", "plz", "nr"]); k = k.merge(a.assign(plz=a.plz.astype(float).astype(int).astype(str))[["s", "plz", "nr", "x", "y"]], left_on=["s", "PLZ", "nr"], right_on=["s", "plz", "nr"], how="left"); print("kita found", k.x.notna().mean(), len(k)); k = k[k.x.notna()].reset_index(drop=True)
T["kita"] = [[n.strip(), int(x), int(y), int(p)] for n, x, y, p in zip(k.Kitaname, k.x, k.y, pd.to_numeric(k["Erlaubte Plaetze"]).fillna(0))]; F["kita"] = nearest(k.assign(p=shapely.points(k.x, k.y)))
v = R("verkauft"); i, j = STRtree(geo(v)).query(P, predicate="dwithin", distance=300); F["verkauft"] = np.bincount(i, minlength=N)
gw = pd.read_parquet("../wasser/houses_water.parquet", columns=["gw"]).gw.reindex(range(N)); F["grundwasser"] = np.where(gw.notna() & (gw > -5) & (gw < 100), (gw.fillna(0) * 10).round(), -99).astype(int)

f = pd.DataFrame(F); print({k: [round((f[k] >= 0).mean(), 3), int(f[k].max())] for k in f})
f["tile"], f["local"] = h.tile, h.local; f.to_parquet("raw/fakten.parquet"); json.dump({"spalten": [k for k in F], **T}, open("raw/tabellen.json", "w"), ensure_ascii=False, separators=(",", ":")); print(os.path.getsize("raw/tabellen.json") / 1e3, "KB")
