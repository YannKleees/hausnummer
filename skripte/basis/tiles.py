"""Packs houses, neighbours, streets and addresses into small files for the page."""
import glob, gzip, json, os, shutil, struct
import numpy as np, pandas as pd, shapely
from shapely import STRtree
from build import LAERM, SIZE, blocks, streets, trees

OUT = "teile/"
X0, Y0 = 368000, 5798000
FAR = 5000


def rings(geo, x0, y0):
    """Corner points in decimetres from the tile corner, stored as steps from point to point."""
    parts, _ = shapely.get_parts(geo, return_index=True)
    ring = shapely.get_rings(parts)
    pts = [np.round((shapely.get_coordinates(r)[:-1] - [x0, y0]) * 10).astype(int) for r in ring]
    return pts


def pack(name, head, arrays):
    """A gzip file with a JSON head and int16 arrays behind it."""
    head["parts"] = [len(a) for a in arrays]
    j = json.dumps(head, ensure_ascii=False, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    body = b"".join(np.asarray(a, dtype="<i2").tobytes() for a in arrays)
    with open(OUT + name, "wb") as out:
        out.write(gzip.compress(struct.pack("<I", len(j)) + j + body, 9, mtime=0))


def tile_of(x, y):
    return ((x - X0) // SIZE).astype(int) * 100 + ((y - Y0) // SIZE).astype(int)


if __name__ == "__main__":
    shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
    h = pd.read_parquet("raw/houses.parquet"); h["geometry"] = shapely.from_wkb(h.geometry.values)
    e = pd.read_parquet("raw/edges.parquet")
    ws, o, p = (pd.read_parquet(f"raw/{n}.parquet") for n in ("wall_side", "sides", "points"))
    b, s, wood = blocks(), streets(), trees()

    c = shapely.get_coordinates(shapely.centroid(h.geometry.values)); h["x"], h["y"] = c.T
    inner = shapely.point_on_surface(b.geometry.values)
    i, j = STRtree(h.geometry.values).query(inner, predicate="intersects")
    m = pd.DataFrame({"i": i, "h": j}).drop_duplicates("i")
    m["area"], m["z"] = shapely.area(b.geometry.values[m.i]), b.hoehe.values[m.i]
    m["az"] = m.area * m.z
    t = m.groupby("h")[["area", "az"]].sum()
    h["z"] = (t.az / t.area).reindex(h.index)
    print("houses without height", h.z.isna().mean()); h["z"] = h.z.fillna(6)
    b["house"] = False; b.loc[m.i, "house"] = True
    n = b[~b.house].copy()
    n = n[shapely.area(n.geometry.values) > 12]
    n["geometry"] = shapely.simplify(n.geometry.values, .25)
    c = shapely.get_coordinates(shapely.centroid(n.geometry.values)); n["x"], n["y"] = c.T
    print("neighbours", len(n))

    # noise per wall; short walls without a point take the nearest point of the same house
    e["db"] = p.groupby("e").ges_n.median().reindex(e.index)
    gap = e[e.db.isna() & (e.len < 4)]
    mx, my = (gap.ax + gap.bx) / 2, (gap.ay + gap.by) / 2
    spot = shapely.points(mx + gap.nx * .4, my + gap.ny * .4)
    covered = np.zeros(len(gap), bool); covered[STRtree(b.geometry.values).query(spot, predicate="intersects")[0]] = True
    q, r = STRtree(shapely.points(p.x, p.y)).query(shapely.points(mx, my), predicate="dwithin", distance=4)
    k = pd.DataFrame({"q": q, "r": r}); k = k[(gap.h.values[k.q] == p.h.values[k.r]) & ~covered[k.q]]
    k["d"] = np.hypot(mx.values[k.q] - p.x.values[k.r], my.values[k.q] - p.y.values[k.r])
    k = k.sort_values("d").drop_duplicates("q")
    e.loc[gap.index[k.q], "db"] = p.ges_n.values[k.r]
    e["side"] = ws.set_index("e").side.reindex(e.index)
    e.loc[gap.index[k.q], "side"] = p.side.values[k.r]

    adr = pd.concat(map(pd.read_parquet, sorted(glob.glob(LAERM + "adr_0*.parquet")))).drop_duplicates("adressid")
    got = pd.read_parquet(LAERM + "adr_geb.parquet", columns=["adressid", "importid", "dist"]).drop_duplicates("adressid")
    adr = adr.merge(got, on="adressid", how="left")
    # an address inside another building, such as a school, gets no value from the house beside it
    other = np.zeros(len(adr), bool)
    other[STRtree(b.geometry.values).query(shapely.points(adr.x, adr.y), predicate="intersects")[0]] = True
    adr.loc[other & (adr.dist > .5), "importid"] = np.nan
    adr["h"] = adr.importid.map(pd.Series(h.index, h.importid)).fillna(-1).astype(int)
    adr["nr"] = adr.hnr.map(lambda v: "" if pd.isna(v) else str(int(v))) + adr.hnr_zusatz.fillna("").str.strip()
    adr = adr[adr.nr != ""]
    first = adr[adr.h >= 0].sort_values("hnr").drop_duplicates("h").set_index("h")
    h["adr"] = (first.str_name + " " + first.nr).reindex(h.index).fillna("")

    wood["tile"] = tile_of(wood.x, wood.y)
    h["tile"], n["tile"] = tile_of(h.x, h.y), tile_of(n.x, n.y)
    s["line"] = shapely.simplify(s.geometry.values, .5)
    s = s[s.strassenklasse != "F"]
    c = shapely.get_coordinates(shapely.line_interpolate_point(s.geometry.values, .5, normalized=True))
    s["tile"] = tile_of(c[:, 0], c[:, 1])
    h["local"] = h.groupby("tile").cumcount()
    ei = {k: v for k, v in e.groupby("h").indices.items()}
    oi = o.reset_index().groupby("h").indices
    ox = o.reset_index()
    eh = e[["ax", "ay", "db", "side"]].values
    er = e.ring.values
    size = 0
    for key in sorted(set(h.tile) | set(n.tile)):
        x0, y0 = X0 + key // 100 * SIZE - 500, Y0 + key % 100 * SIZE - 500
        hh, nn, ss = h[h.tile == key], n[n.tile == key], s[s.tile == key]
        names = {}
        ref = lambda t: names.setdefault(t, len(names))
        ha, hv, sa = [], [], []
        for idx, z, a in zip(hh.index, hh.z, hh.adr):
            si = oi.get(idx, []); loc = {int(k): q for q, k in enumerate(ox.side.values[si])}
            w = ei[idx]; rr = er[w]
            cuts = np.flatnonzero(np.diff(rr)) + 1
            groups = np.split(w, cuts)
            ha += [round(z * 10), ref(a), len(si), len(groups)]
            for g in groups:
                ha.append(len(g))
                v = eh[g]
                xy = np.round((v[:, :2] - [x0, y0]) * 10).astype(int)
                hv += [xy[:, 0], xy[:, 1], np.where(np.isnan(v[:, 2]), -1, np.nan_to_num(v[:, 2]) * 10).round().astype(int),
                       np.array([-1 if np.isnan(q) else loc[int(q)] for q in v[:, 3]])]
            for q in si:
                sa += [ref(ox.label.values[q]), round(ox.db.values[q] * 10), round(ox.deg.values[q]), round(ox.len.values[q] * 10), int(ox.n.values[q])]
        na, nv = [], []
        for g, z in zip(nn.geometry, nn.hoehe):
            rs = [r for r in rings(g, x0, y0) if len(r) > 2]
            na += [round(z * 10), len(rs)] + [len(r) for r in rs]
            for r in rs:
                nv += [r[:, 0], r[:, 1]]
        ta, tv = [], []
        for g, t, k in zip(ss.line, ss.strassenname, ss.strassenklasse):
            for part in shapely.get_parts(g):
                r = np.round((shapely.get_coordinates(part) - [x0, y0]) * 10).astype(int).clip(-30000, 30000)
                ta += [ref(t), "GBNWXLAFP".find(k), len(r)]; tv += [r[:, 0], r[:, 1]]
        q = wood[wood.tile == key]
        trunk = np.stack([((q.x - x0) * 10).round(), ((q.y - y0) * 10).round(), q.z.round() * 100 + q.d.round()], 1).astype(int).ravel()
        cat = lambda v: np.concatenate(v) if len(v) else []
        pack(f"t{key}.bin", {"x": x0, "y": y0, "names": list(names)}, [ha, cat(hv), sa, na, cat(nv), ta, cat(tv), trunk])
        size += os.path.getsize(OUT + f"t{key}.bin")
    print("tiles", len(glob.glob(OUT + "t*.bin")), size / 1e6, "MB")

    adr["tile"] = np.where(adr.h >= 0, h.tile.reindex(adr.h.clip(lower=0)).values, tile_of(adr.x, adr.y))
    adr["local"] = np.where(adr.h >= 0, h.local.reindex(adr.h.clip(lower=0)).values, -1)
    adr = adr.sort_values(["str_name", "str_nr", "hnr", "nr"])
    twice = adr.groupby("str_name").str_nr.nunique()
    index = []
    for k, (nr, g) in enumerate(adr.groupby("str_nr", sort=False)):
        index.append([g.str_name.iloc[0], g.ort_name.mode()[0] if twice[g.str_name.iloc[0]] > 1 else ""])
        adr.loc[g.index, "k"] = k
    json.dump(index, open("site/data/strassen.json", "w"), ensure_ascii=False, separators=(",", ":"))
    adr["file"] = (adr.k // 100).astype(int)
    for k, g in adr.groupby("file"):
        d = {int(a): [[r.nr, r.tile, r.local, round(r.x), round(r.y)] for r in v.itertuples()] for a, v in g.groupby("k")}
        json.dump(d, open(OUT + f"a{k}.json", "w"), separators=(",", ":"))
    print("streets", len(index), "addresses", len(adr), "without house", (adr.h < 0).sum())
