"""Loads lakes and rivers larger than 800 square metres for the map of the surroundings."""
import pandas as pd, requests, shapely
from shapely.geometry import shape

f = requests.get("https://gdi.berlin.de/services/wfs/gewaesserkarte", timeout=200, params=dict(service="WFS", version="2.0.0", request="GetFeature", typeNames="gewaesserkarte:e_gew_gewaesser_fl", outputFormat="application/json", srsName="EPSG:25833")).json()["features"]
g = [shape(x["geometry"]) for x in f]
pd.DataFrame({"g": [shapely.to_wkb(a) for a in g if a.area > 800]}).to_parquet("raw/gewaesser.parquet")
