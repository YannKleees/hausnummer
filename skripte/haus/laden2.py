"""Loads the layers for sun, trees, land values, lamps and street life into raw/."""
import os, re, time
import pandas as pd, requests, shapely
from concurrent.futures import ThreadPoolExecutor
from shapely.geometry import shape

U = "https://gdi.berlin.de/services/wfs/"
WFS = dict(service="WFS", version="2.0.0")
LAYERS = {
    "solar": ("ua_solarpotenzial_solarrechner:c_gebaeude", "geeignete_flaeche,anzahl_standardmodule,potenzielle_leistung,verschattung_selten_anteil,verschattung_haeufig_anteil,gebaeudepunkt_lon,gebaeudepunkt_lat"),
    "baum1": ("baumbestand:strassenbaeume", "gattung_deutsch,pflanzjahr,kronedurch,baumhoehe,geom"), "baum2": ("baumbestand:anlagenbaeume", "gattung_deutsch,pflanzjahr,kronedurch,baumhoehe,geom"),
    "lampe": ("beleuchtung:beleuchtung", "betriebsart,status,leuchtentyp,east,north"),
    "versiegelt": ("ua_versiegelung_2021:versieg2021", None), "menschen": ("ua_einwohnerdichte_2025:ua_einwohnerdichte_2025", None),
    "brunnen": ("trinkwasserbrunnen:trinkwasserbrunnen", None), "laden": ("eladesaeulen:lades_standorte", None), "bad": ("schwimmbaeder_berlin:schwimmbaeder", None), "klinik": ("krankenhaeuser:plankrankenhaeuser", None), "rad": ("radverkehrsanlagen:b_radverkehrsanlagen", None),
}


def name_of(y):
    t = requests.get(U + f"brw{y}", params=WFS | dict(request="GetCapabilities"), timeout=90).text
    return [n for n in re.findall(r"<(?:wfs:)?Name>([^<]+:[^<]+)", t) if "vector" in n or "brw" in n][0]


def load(name, layer, cols=None, size=5000):
    out = f"raw/{name}.parquet"
    if os.path.exists(out): return
    url, par = U + layer.split(":")[0], WFS | dict(request="GetFeature", typeNames=layer, srsName="EPSG:25833")
    n = int(re.search(r'numberMatched="(\d+)"', requests.get(url, params=par | {"resultType": "hits"}, timeout=120).text)[1])

    def page(s):
        for k in range(8):
            try:
                q = par | dict(count=size, startIndex=s, outputFormat="application/json") | (dict(propertyName=cols) if cols else {})
                f = requests.get(url, params=q, timeout=240).json()["features"]
                return [f["properties"] | {"g": shapely.to_wkb(shapely.force_2d(shape(f["geometry"]))) if f["geometry"] else None} for f in f]
            except Exception as e:
                time.sleep(3)
        raise SystemExit(f"failed {name} {s}")
    with ThreadPoolExecutor(3) as pool: rows = [r for p in pool.map(page, range(0, n, size)) for r in p]
    d = pd.DataFrame(rows)
    for k in d.columns:
        if k != "g" and d[k].dtype == object: d[k] = d[k].astype("string")
    d.to_parquet(out); print(name, n, len(d), d.g.notna().mean(), list(d.columns)[:12], flush=True)


for k in ("versiegelt", "menschen", "brunnen", "laden", "bad", "klinik", "rad"): load(k, *LAYERS[k])
for y in range(2002, 2027): load(f"brw{y}", name_of(y))
for k in ("lampe", "solar", "baum1", "baum2"): load(k, *LAYERS[k])
