"""Works out the sides of every residential building in Berlin and writes the map tiles."""
import glob, json, os, re, struct
import numpy as np, pandas as pd, shapely
from shapely import STRtree

LAERM = "data/"
SIZE = 2000
LOUD, QUIET = 55, 45


def houses():
    g = pd.concat(map(pd.read_parquet, sorted(glob.glob(LAERM + "geb_0*.parquet")))).dropna(subset="g")
    g["geometry"] = shapely.from_wkb(g.g.values)
    return g.drop_duplicates("importid")[["importid", "geometry"]].reset_index(drop=True)


def blocks():
    b = pd.concat(map(pd.read_parquet, sorted(glob.glob("raw/hoch_*.parquet")))).dropna(subset=["g", "hoehe"])
    b["geometry"] = shapely.force_2d(shapely.from_wkb(b.g.values))
    b = b[b.hoehe > 2].drop(columns="g")
    return b.reset_index(drop=True)


def streets():
    s = pd.concat(map(pd.read_parquet, sorted(glob.glob("raw/str_*.parquet")))).dropna(subset=["strassenname"])
    s["strassenname"] = s.strassenname.str.replace(r" \(HOKA.*\)", "", regex=True)
    s = s[~s.strassenname.str.contains(r"^-$|^\d{3} |^ehemals|^Tunnel|^A \d+ BAB")]
    s["geometry"] = shapely.force_2d(shapely.from_wkb(s.g.values))
    return s.drop(columns="g").reset_index(drop=True)


def trees():
    t = pd.concat(map(pd.read_parquet, sorted(glob.glob("raw/baum_*.parquet")))).dropna(subset="g")
    t["x"], t["y"] = shapely.get_coordinates(shapely.centroid(shapely.from_wkb(t.g.values))).T
    t["z"], t["d"] = pd.to_numeric(t.baumhoehe).clip(0, 40), pd.to_numeric(t.kronedurch).clip(0, 25)
    t = t[t.z > 0].copy()
    t["d"] = t.d.where(t.d > 0, t.z * .5).clip(1.5, 22)
    return t.reset_index(drop=True)


def edges(h):
    """One row per wall of every house, with the direction that points away from the house."""
    geo = shapely.orient_polygons(h.geometry.values)
    parts, ph = shapely.get_parts(geo, return_index=True)
    rings, pr = shapely.get_rings(parts, return_index=True)
    xy, ri = shapely.get_coordinates(rings, return_index=True)
    same = ri[1:] == ri[:-1]
    a, b, r = xy[:-1][same], xy[1:][same], ri[:-1][same]
    e = pd.DataFrame({"h": ph[pr[r]], "ring": r, "ax": a[:, 0], "ay": a[:, 1], "bx": b[:, 0], "by": b[:, 1]})
    e["len"] = np.hypot(e.bx - e.ax, e.by - e.ay)
    e = e[e.len > 0.05].reset_index(drop=True)
    e["nx"], e["ny"] = (e.by - e.ay) / e.len, -(e.bx - e.ax) / e.len
    return e


if __name__ == "__main__":
    h, b, s = houses(), blocks(), streets()
    print(len(h), len(b), len(s))
    e = edges(h)
    c = shapely.centroid(h.geometry.values)
    m = shapely.contains_xy(h.geometry.values, (e.ax.groupby(e.h).first()).reindex(range(len(h))).fillna(0), 0)
    k = e.sample(20000, random_state=1)
    inside = shapely.contains_xy(h.geometry.values[k.h], (k.ax + k.bx) / 2 + k.nx * .1, (k.ay + k.by) / 2 + k.ny * .1)
    print(len(e), "walls, outward direction wrong for", inside.mean())
    e.to_parquet("raw/edges.parquet"); h.assign(geometry=shapely.to_wkb(h.geometry.values)).to_parquet("raw/houses.parquet")
