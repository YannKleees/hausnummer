"""Loads building heights and streets of Berlin from gdi.berlin.de (dl-de-zero-2.0)."""
import os, time, requests, pandas as pd
from concurrent.futures import ThreadPoolExecutor
from shapely.geometry import shape

URL = "https://gdi.berlin.de/services/wfs/"


def page(job):
    layer, start, size, out, keep = job
    if os.path.exists(out):
        return
    for wait in range(6):
        try:
            r = requests.get(URL + layer.split(":")[0], timeout=300, params=dict(
                service="WFS", version="2.0.0", request="GetFeature", typeNames=layer, count=size,
                startIndex=start, outputFormat="application/json", srsName="EPSG:25833"))
            rows = [{k: f["properties"].get(k) for k in keep} | {"g": shape(f["geometry"]).wkb}
                    for f in r.json()["features"] if f["geometry"]]
            pd.DataFrame(rows).to_parquet(out)
            return
        except Exception:
            time.sleep(4)
    print("failed", out)


def jobs(layer, total, size, tag, keep):
    return [(layer, s, size, f"raw/{tag}_{s:07d}.parquet", keep) for s in range(0, total, size)]


if __name__ == "__main__":
    todo = jobs("ua_gebaeudehoehen:gebaeudehoehen", 954230, 25000, "hoch", ["hoehe", "geschosse", "funktion_txt"])
    todo += jobs("detailnetz:c_strassenabschnitte", 43508, 25000, "str", ["strassenname", "strassenklasse"])
    for kind, n in (("strassenbaeume", 434765), ("anlagenbaeume", 527780)):
        todo += jobs("baumbestand:" + kind, n, 25000, "baum_" + kind[0], ["baumhoehe", "kronedurch"])
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(page, todo))
