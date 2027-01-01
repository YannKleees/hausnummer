# Hausnummer

Berlin, Haus für Haus. Adresse eingeben und sehen, was offene Daten über ein Wohnhaus wissen: Lärm, Starkregen, Hitze, Luft, Miete, Bodenwert, Baujahr, Solarplatz, Bäume, Umgebung und Baupläne. Dazu ein 3D-Modell der echten Straße im echten Maßstab.

**[Seite öffnen](https://yannkleees.github.io/hausnummer/)** · **[Film (96 Sekunden)](https://github.com/YannKleees/hausnummer/releases/download/einreichung/hausnummer-film.mp4)**

![Lärm an der Schönhauser Allee 141](bilder/laerm.jpg)

| | |
|---|---|
| ![Regen](bilder/regen.jpg) | ![Bodenwert](bilder/boden.jpg) |
| ![Große Ansicht](bilder/gross.jpg) | ![Überblick](bilder/uebersicht.jpg) |

Beitrag von Yann Klees zum Open-Data-Ideenwettbewerb Berlin 2026/27. Kein Angebot der Stadt Berlin.

## Wofür

Bei einer Besichtigung sieht man die Wohnung, aber nicht den Lärm in der Nacht, das Wasser nach einem Starkregen oder das Schlafzimmer im Hochsommer. Die Daten dazu sind offen, liegen aber in vielen einzelnen Karten. Hausnummer fasst sie für jedes der 305.574 Wohnhäuser der Lärmkartierung zusammen, in kurzen Sätzen und mit Fragen für die Besichtigung.

## Starten

Es gibt keinen Build und keinen Server mit Programm. Alle Dateien liegen in `docs/`.

```
cd docs
python3 -m http.server 8000
```

## Aufbau

| Ordner | Inhalt |
|---|---|
| `docs/` | Die Seite. `app.js` Suche, Themen und Bedienung, `themen.js` Texte und Zahlen je Thema, `szene.js`, `stadt.js`, `autos.js`, `leute.js`, `himmel.js`, `auftritt.js` das 3D-Modell, `daten.js` Lesen der Datendateien, `grafik.js` Diagramme |
| `docs/data/` | Aufbereitete Daten in Kacheln von 2 mal 2 km, mit gzip gepackt |
| `skripte/` | Komplette Aufbereitung von den Quellen bis zu `docs/data/` |
| `film/`, `marke/` | Skripte für Film, Musik und Logo |

## Daten neu erzeugen

Python 3.11 oder neuer: `pip install -r skripte/requirements.txt`. Jeder Schritt wird in seinem eigenen Ordner gestartet, Rohdaten landen in `raw/` und stehen nicht im Repository (mehrere GB).

1. `skripte/basis`: `laerm_laden.py`, `join_laerm.py`, `load.py`, `build.py`, `sides.py`, `tiles.py`, `bundle.py`. Ordnet 3,8 Millionen Lärmpunkte den Wänden und Seiten der Häuser zu.
2. `skripte/wasser`: `gelaende.py 0`, `gelaende.py 1`, `grundwasser.py`, `feuerwehr.py`. Vorher die [Starkregenkarte](https://gdi.berlin.de/data/ua_srhk/atom/) und den [Flurabstand](https://gdi.berlin.de/data/ua_zemhgw_flurabstand/atom/) nach `raw/` entpacken.
3. `skripte/regen`: `wasser.py`, `tiles.py`, `bundle.py`, `raster.py`, `node zahlen.mjs`. Wassertiefe an jeder Hauswand. Die Ordner `data` und die Dateien `edges`, `houses`, `wall_side`, `sides`, `hoch_*`, `str_*`, `baum_*` kommen aus Schritt 1.
4. `skripte/haus`: `laden.py`, `laden2.py`, `gewaesser.py`, `halte.py`, `fakten.py`, `packen.py`, `dach.py`, `dachpacken.py`, `packen2.py`. Vorher nach `raw/`: [Kitaliste](https://www.berlin.de/sen/bildung/service/daten/kitaliste_nov-2026.csv) als `kita.csv`, [VBB-Fahrplan](https://www.vbb.de/vbbgtfs) als `gtfs.zip`, [Luftschadstoffe 2025](https://gdi.berlin.de/data/ua_luftschadstoffbelastung_2025/atom/) in `luft/`.
5. Prüfen: `node pruefen.mjs 800` schreibt die Texte zufälliger Häuser und sucht Lücken. `vergleichen.py` vergleicht 25 zufällige Häuser mit den Servern der Stadt.

## Was die Zahlen bedeuten

- Viele Werte sind berechnet, nicht gemessen: Lärm, Starkregen, Hitze, Luft und Solarpotenzial. Sie ersetzen keine Besichtigung und kein Gutachten.
- Genauigkeit und Stand stehen auf der Seite bei jedem Thema unter „Mehr“: je Hauswand (Lärm, Regen), je Block (Hitze, Baujahr, Wärmeplan), je Gebiet (Miete) oder je Zone (Bodenwert).
- Der Bodenrichtwert gilt für ein typisches unbebautes Grundstück der Zone. Zonen und erlaubte Bebauung können sich über die Jahre geändert haben.
- Das Modell zeigt echte Dächer, Höhen, Bäume und Straßenlampen im Maßstab 1:1. Farben, Fenster, Autos und Menschen sind Dekoration. Wo Solarmodule liegen, ist geschätzt, ihre Zahl kommt aus den Daten.

## Datenquellen

Alle Quellen stehen auf daten.berlin.de, Stand der Abrufe: 31. Dezember 2026 und 1. Januar 2027. Daten wurden umgerechnet, zusammengeführt und vereinfacht.

| Datensatz | Thema | Lizenz | Herausgeber |
|---|---|---|---|
| [Strategische Lärmkarten 2022 (Umweltatlas)](https://daten.berlin.de/datensaetze/strategische-larmkarten-2022-umweltatlas-dd1f2d09) | Lärm | dl-de/zero-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Starkregenhinweiskarte](https://daten.berlin.de/datensaetze/starkregenhinweiskarte-c1efdd0d) | Regen | dl-de/by-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Versiegelung 2021 (Umweltatlas)](https://daten.berlin.de/datensaetze/versiegelung-2021-umweltatlas-wfs-46d7bcf5) | Regen | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Zu erwartender mittlerer höchster Grundwasserstand (zeMHGW) - Flurabstand (Umweltatlas)](https://daten.berlin.de/datensaetze/zu-erwartender-mittlerer-hochster-grundwasserstand-zemhgw-flurabstand-umweltatlas-b67f5c0e) | Regen | dl-de/zero-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Klimaanalysekarten 2022 (Umweltatlas)](https://daten.berlin.de/datensaetze/klimaanalysekarten-2022-umweltatlas-wfs-255aead2) | Hitze | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Hitzeviertel gemäß § 3 des Berliner Klimaanpassungsgesetzes (KAnGBln)](https://daten.berlin.de/datensaetze/hitzeviertel-gemass-3-des-berliner-klimaanpassungsgesetzes-kangbln-wfs-028e7c0e) | Hitze | dl-de/zero-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Kühle Räume (Hitzeschutz)](https://daten.berlin.de/datensaetze/kuhle-raume-hitzeschutz-wfs-89e7079b) | Hitze | dl-de/zero-2.0 | Senatsverwaltung für Wissenschaft, Gesundheit und Pflege Berlin |
| [Durchschnittliche jährliche Luftschadstoffbelastung: Modelldaten 2025 (Umweltatlas)](https://daten.berlin.de/datensaetze/durchschnittliche-jahrliche-luftschadstoffbelastung-modelldaten-2025-umweltatlas-339ddd8f) | Luft | dl-de/zero-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Wohnatlas Berlin - Angebotsmieten (in EUR/m² monatlich, netto kalt)](https://daten.berlin.de/datensaetze/wohnatlas-berlin-angebotsmieten-in-eur-m-monatlich-netto-kalt-wfs-63129431) | Miete | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Wohnlagen nach Adressen zum Berliner Mietspiegel 2026](https://daten.berlin.de/datensaetze/wohnlagen-nach-adressen-zum-berliner-mietspiegel-2026-wfs-809faebe) | Miete | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Erhaltungsverordnungsgebiete § 172 BauGB](https://daten.berlin.de/datensaetze/erhaltungsverordnungsgebiete-172-baugb-wfs-10ea6459) | Miete | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Kauffälle 2025: bebaute, unbebaute Grundstücke, Wohnungs- und Teileigentum](https://daten.berlin.de/datensaetze/kauffalle-2025-bebaute-unbebaute-grundstucke-wohnungs-und-teileigentum-wfs-55c18c0e) | Miete | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Bodenrichtwerte 2002 bis 2026 (25 Datensätze, hier 2026)](https://daten.berlin.de/datensaetze/bodenrichtwerte-01-01-2026-wfs-0933be9c) | Boden | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Eigentumskonzentration Berlin 2026](https://daten.berlin.de/datensaetze/eigentumskonzentration-berlin-2026-wfs-eb71a2da) | Boden | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Wohnungsbestand der landeseigenen Wohnungsunternehmen](https://daten.berlin.de/datensaetze/wohnungsbestand-der-landeseigenen-wohnungsunternehmen-wfs-4c4e0115) | Boden | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Gebäudealter der Wohnbebauung (Umweltatlas)](https://daten.berlin.de/datensaetze/gebaudealter-der-wohnbebauung-umweltatlas-wfs-ad4eca4b) | Haus | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Gebäudegeschosse](https://daten.berlin.de/datensaetze/gebaudegeschosse-wfs-7221dcde) | Haus | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Denkmale](https://daten.berlin.de/datensaetze/denkmale-wfs-12f0f9ed) | Haus | dl-de/zero-2.0 | Landesdenkmalamt Berlin |
| [Einwohnerdichte 2025 (Umweltatlas)](https://daten.berlin.de/datensaetze/einwohnerdichte-2025-umweltatlas-wfs-b2654f6b) | Haus | CC BY 3.0 DE | Amt für Statistik Berlin-Brandenburg |
| [Wärmeplanung](https://daten.berlin.de/datensaetze/warmeplanung-wfs-8bb454ab) | Haus | CC BY 4.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Solarpotenzial - Solarrechner (Umweltatlas)](https://daten.berlin.de/datensaetze/solarpotenzial-solarrechner-umweltatlas-wfs-1b8d9a01) | Sonne | dl-de/zero-2.0 | Senatsverwaltung für Wirtschaft, Energie und Betriebe |
| [Baumbestand Berlin](https://daten.berlin.de/datensaetze/baumbestand-berlin-wfs-48ad3a23) | Bäume | dl-de/zero-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Versorgung mit öffentlichen, wohnungsnahen Grünanlagen 2020 (Umweltatlas)](https://daten.berlin.de/datensaetze/versorgung-mit-offentlichen-wohnungsnahen-grunanlagen-2020-umweltatlas-wfs-a06c798f) | Umgebung | dl-de/zero-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Grünanlagenbestand Berlin (einschließlich der öffentlichen Spielplätze)](https://daten.berlin.de/datensaetze/grunanlagenbestand-berlin-einschliesslich-der-offentlichen-spielplatze-wfs-737fd0a4) | Umgebung | dl-de/zero-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Kitas in Berlin](https://daten.berlin.de/datensaetze/kitas-in-berlin) | Umgebung | CC BY | Senatsverwaltung für Bildung, Jugend und Familie |
| [Schulen](https://daten.berlin.de/datensaetze/schulen-wfs-ebc64e18) | Umgebung | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [VBB-Fahrplandaten via GTFS](https://daten.berlin.de/datensaetze/vbb-fahrplandaten-via-gtfs) | Umgebung | CC BY | VBB - Verkehrsverbund Berlin-Brandenburg GmbH |
| [Apothekenstandorte](https://daten.berlin.de/datensaetze/apothekenstandorte-wfs-58e80465) | Umgebung | dl-de/zero-2.0 | Senatsverwaltung für Wissenschaft, Gesundheit, Pflege und Gleichstellung Berlin |
| [Parkraumbewirtschaftung (Parkzonen)](https://daten.berlin.de/datensaetze/parkraumbewirtschaftung-parkzonen-wfs-86a217cc) | Umgebung | dl-de/zero-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Krankenhäuser](https://daten.berlin.de/datensaetze/krankenhauser-wfs-71ad834d) | Umgebung | dl-de/zero-2.0 | Senatsverwaltung für Wissenschaft, Gesundheit, Pflege und Gleichstellung |
| [Schwimmbäder der Berliner Bäder-Betriebe](https://daten.berlin.de/datensaetze/schwimmbader-der-berliner-bader-betriebe-wfs-2b934eb7) | Umgebung | dl-de/zero-2.0 | Berliner Bäderbetriebe |
| [Trinkwasserbrunnen](https://daten.berlin.de/datensaetze/trinkwasserbrunnen-wfs-47dba2c3) | Umgebung | dl-de/zero-2.0 | Berliner Wasserbetriebe |
| [Elektro-Ladesäulen und Ladepunkte](https://daten.berlin.de/datensaetze/elektro-ladesaulen-und-ladepunkte-wfs-f306dd51) | Umgebung | dl-de/zero-2.0 | Senatsverwaltung für Wirtschaft, Energie und Betriebe Berlin |
| [Radverkehrsanlagen](https://daten.berlin.de/datensaetze/radverkehrsanlagen-wfs-0c37901e) | Umgebung | dl-de/zero-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Bebauungsplanverfahren in Berlin](https://daten.berlin.de/datensaetze/bebauungsplanverfahren-in-berlin-wfs-4f574ea7) | Bauplan | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [3D-Gebäudemodelle im Level of Detail 2 (LoD 2)](https://daten.berlin.de/datensaetze/3d-gebaudemodelle-im-level-of-detail-2-lod-2-3c7c49af) | Modell | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Gebäudehöhen (Umweltatlas)](https://daten.berlin.de/datensaetze/gebaudehohen-umweltatlas-wfs-d918088d) | Modell | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [ATKIS® DGM - Digitales Geländemodell](https://daten.berlin.de/datensaetze/atkis-dgm-digitales-gelandemodell-fa02f9e1) | Modell | dl-de/zero-2.0 | Senatsverwaltung für Stadtentwicklung, Bauen und Wohnen Berlin |
| [Öffentliche Beleuchtung](https://daten.berlin.de/datensaetze/offentliche-beleuchtung-wfs-77fc5415) | Modell | dl-de/zero-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Adressen Berlin](https://daten.berlin.de/datensaetze/adressen-berlin-wfs-634ab8ba) | Suche | dl-de/zero-2.0 | Amt für Statistik Berlin-Brandenburg |
| [Einschulbereiche](https://daten.berlin.de/datensaetze/einschulbereiche-wfs-30e66a67) | Umgebung | CC BY 3.0 DE | Amt für Statistik Berlin-Brandenburg |
| [Detailnetz Berlin](https://daten.berlin.de/datensaetze/detailnetz-berlin-wfs-4f2045ef) | Modell, Umgebung | dl-de/zero-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |
| [Gewässerverzeichnis](https://daten.berlin.de/datensaetze/gewasserverzeichnis-wfs-353f1716) | Umgebung | dl-de/zero-2.0 | Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin |

Starkregenhinweiskarte: © BKG (2025) und Land Berlin, Daten verändert.

## Lizenzen

- Programm: [MIT](LICENSE)
- Texte, Bilder, Film und Gestaltung: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de), Yann Klees
- Daten: wie in der Tabelle
- Fremde Bibliotheken in `docs/lib/`: [three.js](https://threejs.org) (MIT), [N8AO](https://github.com/N8python/n8ao) (CC0), Schrift [Geist](https://vercel.com/font) (SIL Open Font License 1.1)

## Einsatz von KI

Code, Datenaufbereitung, Gestaltung, Texte und Film sind mit Claude von Anthropic entstanden. Idee, Richtung und Auswahl stammen von Yann Klees. Die Werte werden mit den Skripten aus Schritt 5 in Stichproben gegen die Server der Stadt geprüft.
