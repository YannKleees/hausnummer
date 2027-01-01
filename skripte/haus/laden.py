"""Loads all layers for the house book from gdi.berlin.de into raw/."""
import os, re, sys, time
import pandas as pd, requests, shapely
from concurrent.futures import ThreadPoolExecutor
from shapely.geometry import shape

U = "https://gdi.berlin.de/services/wfs/"
LAYERS = {
    "wohnlage": "wohnlagenadr2026:wohnlagenadr2026", "alter": "ua_gebaeudealter:ua_gebaeudealter_baualter", "lwu": "lwu:lwu_fls",
    "milieu": "erhaltungsverordnungsgebiete:erhaltgeb_em", "miete": "wa_01_angebotsmieten:wa_01_2022", "umwandlung": "wa_07_whg_umwandlungp:wa_07_2017_22",
    "eig_nat": "eigentumstruktur:a_eigentum_einzel", "eig_jur": "eigentumstruktur:b_eigentum_jurist_privat", "eig_stadt": "eigentumstruktur:c_eigentum_stadtwohn", "eig_gen": "eigentumstruktur:d_eigentum_genossen", "eig_gem": "eigentumstruktur:e_eigentum_gemeinwohl",
    "waerme": "waermeplanung:aa_waermeversorgungsgeb_2045", "nacht": "ua_klimaanalyse_2022:fa_ua_lufttemp_siedlg_t2m_04h_2022", "tag": "ua_klimaanalyse_2022:pa_ua_pet_siedlg_2022", "hitze": "kangbln_hitzeviertel:kangbln_hitzeviertel", "kuehl": "kuehle_raeume:kuehle_raeume",
    "gruenv": "ua_versorggruen_2020:versorggruen_2020", "park": "gruenanlagen:gruenanlagen", "spiel": "gruenanlagen:spielplaetze", "denkmal": "denkmale:denkmale", "schule": "schulen:schulen", "esb": "schulen:schulen_esb",
    "apotheke": "apotheken:apotheken", "parkzone": "parkraumbewirtschaftung:parkzonen", "bplan": "bplan:a_bp_iv", "bus": "oepnv_ungestoert:a_busstopp", "tram": "oepnv_ungestoert:b_tramstopp", "verkauft": "kauffaelle_2025:c_eigentwhg",
    "g10": "gebaeude_geschosse:a_geschosszahl_mehr_10", "g7": "gebaeude_geschosse:b_geschosszahl_7_10", "g5": "gebaeude_geschosse:c_geschosszahl_5_6", "g3": "gebaeude_geschosse:d_geschosszahl_3_4", "strasse": "ua_luftbelastung_verkehr_2020_2025:ua_luftbelastung_verkehr_2020_2025",
}


def load(name, layer, size=4000):
    out = f"raw/{name}.parquet"
    if os.path.exists(out):
        return
    par = dict(service="WFS", version="2.0.0", request="GetFeature", typeNames=layer, srsName="EPSG:25833")
    n = int(re.search(r'numberMatched="(\d+)"', requests.get(U + layer.split(":")[0], params=par | {"resultType": "hits"}, timeout=120).text)[1])

    def page(s):
        for _ in range(6):
            try:
                f = requests.get(U + layer.split(":")[0], params=par | dict(count=size, startIndex=s, outputFormat="application/json"), timeout=240).json()["features"]
                return [f["properties"] | {"g": shapely.to_wkb(shapely.force_2d(shape(f["geometry"])))} for f in f if f["geometry"]]
            except Exception:
                time.sleep(3)
        print("failed", name, s)
        return []
    with ThreadPoolExecutor(3) as pool:
        rows = [r for p in pool.map(page, range(0, n, size)) for r in p]
    d = pd.DataFrame(rows)
    for k in d.columns:
        if k != "g" and d[k].dtype == object:
            d[k] = d[k].astype("string")
    d.to_parquet(out); print(name, n, len(d), flush=True)


for k, v in LAYERS.items():
    load(k, v)
