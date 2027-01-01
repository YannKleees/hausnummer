"""Stations and stops from the timetable of the VBB: name, place and what stops there (U, S, tram, bus)."""
import zipfile
import pandas as pd
from pyproj import Transformer

z = zipfile.ZipFile("raw/gtfs.zip"); r = pd.read_csv(z.open("routes.txt"), dtype=str); t = pd.read_csv(z.open("trips.txt"), usecols=["route_id", "trip_id"], dtype=str); print(r.route_type.value_counts().to_dict())
kind = {"400": "U", "1": "U", "109": "S", "900": "T", "0": "T", "700": "B", "3": "B"}; k = dict(zip(r.route_id, r.route_type.map(kind))); t["k"] = t.route_id.map(k); k = t.dropna(subset="k").set_index("trip_id").k
hit = [c.assign(k=c.trip_id.map(k)).dropna(subset="k")[["stop_id", "k"]].drop_duplicates() for c in pd.read_csv(z.open("stop_times.txt"), usecols=["trip_id", "stop_id"], dtype=str, chunksize=1_000_000)]
h = pd.concat(hit).drop_duplicates(); s = pd.read_csv(z.open("stops.txt"), dtype=str).set_index("stop_id"); h["p"] = h.stop_id.map(s.parent_station).fillna(h.stop_id)
g = h.groupby("p").k.agg(lambda v: "".join(sorted(set(v)))).to_frame(); g["name"] = g.index.map(s.stop_name); x, y = Transformer.from_crs(4326, 25833, always_xy=True).transform(g.index.map(s.stop_lon).astype(float), g.index.map(s.stop_lat).astype(float)); g["x"], g["y"] = x, y
g = g[(g.x > 366000) & (g.x < 418000) & (g.y > 5796000) & (g.y < 5840000)]; g["name"] = g.name.str.replace(r"\s*\((Berlin|Bln)\)", "", regex=True).str.replace(r"\s*(\[.*\]|Bhf)$", "", regex=True).str.replace(" Bhf", "").str.strip()
g.reset_index(drop=True).to_parquet("raw/halte.parquet"); print(len(g), g.k.value_counts().head(8).to_dict()); print(g[g.name.str.contains("Savigny|Bellevue|Eberswalder|Klosterstr|Alexanderpl")][["k", "name"]].values.tolist())
