// What each chapter says about a house, what it draws and how it colours the model.
import * as G from './grafik.js'
import { DRY, LOUD, QUIET, body, groups, loud, wet } from './worte.js'

const hex = c => c.match(/\w\w/g).map(v => parseInt(v, 16)), de = (v, n = 1) => v.toFixed(n).replace('.', ',')
const mix = (a, b, t) => `rgb(${hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t)).join(',')})`
/** Colour between low, middle and high. */
const ramp = ([a, b, c], lo, mid, hi) => v => v <= mid ? mix(a, b, Math.max(0, (v - lo) / (mid - lo))) : mix(b, c, Math.min(1, (v - mid) / (hi - mid)))
export const way = m => m < 995 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${de(m / 1000)} km`
const cap = t => t[0].toUpperCase() + t.slice(1), link = (name, id) => `<a href="https://daten.berlin.de/datensaetze/${id}">${name}</a>`

const MINE = '#ffc21a', AGES = [['bis 1900', '#70422b'], ['bis 1950', '#a8704a'], ['bis 1990', '#d3a67c'], ['ab 1991', '#f0dcc4']], span = ['bis 1900', 'von 1901 bis 1950', 'von 1951 bis 1990', 'ab 1991']
const HEAT = { 0: ['eigene', '#b9c4cc'], 3: ['offen', '#f6d9c0'], 6: ['geplant', '#ec9a5c'], 5: ['Netz da', '#b84a00'] }, heat = w => w === 5 ? 5 : w > 5 ? 6 : w === 3 || w === 4 ? 3 : w === 0 ? 0 : null
const NOISE = ['#b9c6cc', '#f2c3d8', '#e58bb3', '#cf3b83', '#b52a70'], noise = v => NOISE[v <= QUIET ? 0 : v <= 50 ? 1 : v <= LOUD ? 2 : v <= 65 ? 3 : 4]
const WARM = ['#f8d5cb', '#e27f6b', '#c4281c'], warm = ramp(WARM, 15.5, 17.5, 19.5), SMOG = ['#e3daf0', '#a78ccb', '#6b4fa0'], smog = ramp(SMOG, 10, 20, 32), glut = ramp(['#f6e08e', '#f0a04b', '#d8452b'], 29, 36, 42)
const WOHN = ['', 'einfach', 'mittel', 'gut'], RENT = ['', '#cde6da', '#86c7ad', '#3f9a7a'], GREEN = ['#f1e2c6', '#cfe3b4', '#a9cf8c', '#6da653'], own = f => (h, w, mine) => mine ? MINE : f?.(h, w)
export const BAUM = ['#3f8f3a', '#e0922b', '#4a8fb8']
const best = n => n ? n.indexOf(Math.max(...n)) : null

/** Tabs of the page, each with one or more chapters. */
export const TABS = [['laerm', 'Lärm'], ['regen', 'Regen'], ['sommer', 'Sommer'], ['miete', 'Miete'], ['haus', 'Haus'], ['umgebung', 'Lage']]

/** All chapters for a house. T holds the tables with names, street is the one of the address. */
export function chapters(h, T, street) {
  G.vergleich(T.stat); const f = h.f, [hx, hy] = h.at, near = r => r && { name: r[0].trim(), x: r[1] - hx, y: r[2] - hy, far: Math.hypot(r[1] - hx, r[2] - hy), more: r }
  const kind = G.gruppe(f.etagen), Q = G.QUANTILE[kind], like = kind === 'hoch' ? 'Häusern ab 3 Geschossen' : 'kleineren Häusern', etagen = f.etagen < 0 ? 5 : f.etagen || 2
  const rank = (k, v) => G.rang(Q[k], v), L = groups(h, street, loud), W = groups(h, street, wet), l0 = L[0], l1 = L.at(-1), w1 = W.at(-1), out = [], ask = [], says = []
  const years = f.alter >= 0 ? T.alter[f.alter] : null, a = best(years), sum = years?.reduce((p, q) => p + q), most = years ? years[a] / sum : 0, room = T.raum[f.raum], owner = T.kiez[f.kiez], g = heat(f.waerme), mon = f.denkmal >= 0 && T.denkmal[f.denkmal]
  const plan = f.bplan >= 0 && T.bplan[f.bplan], stop = near(T.halt[f.halt]), rail = near(T.halt[f.bahn]), park = near(T.park[f.park]), play = near(T.spiel[f.spiel]), kita = near(T.kita[f.kita]), sure = f.schule >= 0, school = near(T.schule[sure ? f.schule : -2 - f.schule]), pill = near(T.apotheke[f.apotheke]), cool = near(T.kuehl[f.kuehl]), zone = f.parkzone >= 0 && T.parkzone[f.parkzone]
  if (park) park.far = f.parkweg
  const N = T.neu, wert = N.boden[f.boden]?.at(-1) ? N.boden[f.boden] : null, tap = near(N.brunnen[f.brunnen]), load = near(N.laden[f.laden]), pool = near(N.bad[f.bad]), ward = near(N.klinik[f.klinik]), euro0 = v => `${v.toLocaleString('de-DE')} €`
  const woods = h.baeume ?? [], kinds = {}; for (const t of woods) kinds[t[4]] = (kinds[t[4]] ?? 0) + 1; const best4 = Object.entries(kinds).filter(k => +k[0]).sort((p, q) => q[1] - p[1]), old = Math.min(...woods.map(t => t[5] || 9999)), many = woods.length || f.baeume, r5 = G.rang(N.stat[kind].baeume, many)
  /** One sentence for the top of the page; the weight says how unusual the fact is. */
  const say = (weight, text, id) => says.push({ weight, text, id })

  // noise
  const gap = l1 ? l1.db - l0.db : 0, r1 = l1 && rank('laut', Math.max(...L.map(s => s.max))), first = l1 && (l1.db <= QUIET ? 'Nachts ist der Verkehr hier leise.' : gap < 5 ? `Nachts ist es rundum ${l1.word}.` : `${cap(l1.at)} ist es nachts ${l1.word}, ${l0.at} ${l0.word === l1.word ? 'etwas leiser' : l0.word}.`)
  if (l1) say(l1.db > QUIET ? Math.max(gap >= 10 ? 75 : 0, r1.unter) : r1.ueber - 5, first, 'laerm'); if (l1?.db > QUIET) ask.push(gap >= 5 ? 'Zu welcher Seite liegt das Schlafzimmer?' : 'Wie dicht sind die Fenster?')
  out.push({
    id: 'laerm', tab: 'laerm', name: 'Lärm', satz: first ?? 'Für dieses Haus ist kein Lärm berechnet.', bild: l1 && G.laerm({ seiten: L.map(full) }),
    satz2: l1?.db > QUIET && r1.unter > 50 ? `Lauter als ${r1.unter} von 100 ${like}.` : '', hear: gap >= 5 && l1.db > QUIET ? [l1.db, l0.db] : null, rows: [],
    gilt: 'Lärmkarte 2022, je Hauswand', quelle: `Berechnet für 22 bis 6 Uhr im Mittel, außen am Haus. Lärm von kleinen Straßen kann fehlen. ${link('Strategische Lärmkarten 2022', 'strategische-larmkarten-2022-umweltatlas-dd1f2d09')}`,
    color: (o, w, mine) => !mine ? null : w === undefined ? MINE : w === null ? null : noise(w), natur: .45, klang: v => v < 43 ? null : [...hex(NOISE[3]), Math.min(.62, (v - 43) / 34)], shot: { up: .66, deg: h.sides.length ? h.sides.reduce((a, b) => b.loud > a.loud ? b : a).deg : undefined },
    sides: (L.length > 1 ? [l1, l0] : L).map(s => ({ sign: `${s.db} dB`, spot: h.sides[s.of[0]].spot }))
  })

  // heavy rain
  const deep = w1?.db ?? 0, r2 = rank('regen', deep), wetSay = w1 && (deep < DRY ? 'Auch bei extremem Regen bleibt es am Haus fast trocken.' : `Bei extremem Regen können ${w1.at} ${deep} cm Wasser stehen.`)
  if (w1) say(deep < DRY ? 60 : deep < 20 ? 40 : r2.unter, wetSay, 'regen'); if (deep >= 20 || h.fire > 1 || f.grundwasser > -99 && f.grundwasser < 25) ask.push('War der Keller schon einmal nass?')
  out.push({
    id: 'regen', tab: 'regen', name: 'Regen', satz: wetSay ?? 'Für dieses Haus gibt es keine Rechnung.', bild: w1 && deep >= DRY && G.regen({ seiten: W.map(full), etagen }), satz2: deep >= 20 && r2.unter > 50 ? `Mehr Wasser als bei ${r2.unter} von 100 ${like}.` : '',
    rows: [['Feuerwehr wegen Wasser im Block', h.fire ? `${h.fire} Mal` : 'nie', 'seit 2005'], ...(f.versiegelt >= 0 ? [['Versiegelter Boden im Block', `${f.versiegelt} %`, 'Dort kann kein Regen versickern.']] : []), ...(f.grundwasser > -99 ? [['Grundwasser, höchster Stand', f.grundwasser < 5 ? 'fast am Boden' : `${de(f.grundwasser / 10)} m tief`]] : [])], rain: true,
    gilt: 'Starkregenkarte, je Hauswand', quelle: `Berechnet für eine Stunde Regen, wie er im Schnitt einmal in 100 Jahren fällt, ohne Kanal und Versickerung. In Wirklichkeit kann weniger Wasser stehen. ${link('Starkregenhinweiskarte', 'starkregenhinweiskarte-c1efdd0d')} (© BKG 2025), ${link('Versiegelung 2021', 'versiegelung-2021-umweltatlas-wfs-46d7bcf5')}, ${link('Grundwasser', 'zu-erwartender-mittlerer-hochster-grundwasserstand-zemhgw-flurabstand-umweltatlas-b67f5c0e')}. Genauer: <a href="https://hochwasser.berlin.de/">HochwasserCheck Berlin</a>`,
    color: own(), natur: 1, flat: .7, sides: w1 && deep >= DRY ? [{ sign: `${deep} cm`, spot: h.sides[w1.of[0]].spot }] : [], shot: { up: .9 }
  })

  // summer nights
  const night = f.nacht / 10, r3 = f.nacht >= 0 && rank('nacht', night), hot = r3 && (r3.unter >= 80 ? `Sommernächte sind hier wärmer als bei ${r3.unter} von 100 ${like}.` : r3.ueber >= 80 ? 'In Sommernächten kühlt es hier gut ab.' : 'Sommernächte sind hier so warm wie bei den meisten ähnlichen Häusern.')
  if (r3) say(r3.unter >= 80 || r3.ueber >= 80 ? Math.max(r3.unter, r3.ueber) - 3 : 30, hot, 'hitze'); if (r3?.unter >= 50) ask.push('Liegt die Wohnung unter dem Dach?')
  out.push({
    id: 'hitze', tab: 'sommer', name: 'Hitze', satz: hot || 'Für diesen Block gibt es keine Angabe.', bild: r3 && G.hitze({ nacht: night, etagen: f.etagen }),
    satz2: hot || '', rows: cool ? [['Nächster kühler Raum', way(cool.far), `${cool.name}, ${cool.more[3].replace(/,? \d{5} Berlin/, '')}`]] : [],
    gilt: 'Klimaanalyse 2022, je Block', quelle: `Berechnet für einen sonnigen Sommertag ohne Wind. Am Tag zählt die gefühlte Temperatur draußen, in der Nacht die Lufttemperatur. Ab etwa 35 °C gilt die Belastung als stark. ${f.hitze ? 'Der Kiez ist ein Hitzeviertel nach dem Klimaanpassungsgesetz. ' : ''}${link('Klimaanalyse', 'klimaanalysekarten-2022-umweltatlas-wfs-255aead2')}, ${link('Hitzeviertel', 'hitzeviertel-gemass-3-des-berliner-klimaanpassungsgesetzes-kangbln-wfs-028e7c0e')}, ${link('Kühle Räume', 'kuhle-raume-hitzeschutz-wfs-89e7079b')}`,
    color: own(), ground: b => b.tag < 0 ? null : glut(b.tag / 10), tag: b => b.tag < 0 ? '' : `${Math.round(b.tag / 10)} °C`, nachts: { kurz: `Nach so einem Tag hat es nachts noch ${Math.round(night)} °C.`, weich: .62, sommer: false, night: true, ground: b => b.nacht < 0 ? null : warm(b.nacht / 10), tag: b => b.nacht < 0 ? '' : `${de(b.nacht / 10)} °C` }, weich: .42, sommer: true, natur: 1, shot: { up: .72 }
  })
  const no2 = f.no2 / 10, pm = f.pm / 10; if (no2 > 20) say(rank('no2', no2).unter, `Die Luft liegt über dem EU-Grenzwert für 2030.`, 'luft')
  out.push({
    id: 'luft', tab: 'sommer', name: 'Luft', satz: f.no2 < 0 ? 'Hier gibt es keine Angabe.' : no2 > 20 ? 'Hier ist mehr Stickstoffdioxid, als ab 2030 erlaubt ist.' : 'Stickstoffdioxid bleibt unter dem Grenzwert für 2030.', bild: f.no2 >= 0 && G.luft({ no2, pm }), satz2: pm > 10 ? 'Feinstaub liegt fast überall in Berlin über dem neuen Grenzwert.' : '', rows: [],
    gilt: 'Luftmodell 2025, je 50 mal 50 m', quelle: `Berechnetes Jahresmittel je Kubikmeter Luft. ${link('Luftschadstoffe 2025', 'durchschnittliche-jahrliche-luftschadstoffbelastung-modelldaten-2025-umweltatlas-339ddd8f')}`,
    color: own(), natur: .55, staub: o => o.f.no2 / 10, punkt: () => '#6b4fa0', sagt: o => o.f.no2 < 0 ? '' : `${Math.round(o.f.no2 / 10)} µg`, shot: { up: .85 }
  })

  // rent and owners
  const mil = f.milieu >= 0 && T.milieu[f.milieu]; if (mil) say(82, 'Hier gilt Milieuschutz.', 'miete'); if (f.stadt) say(88, 'Hier hat eine städtische Gesellschaft Wohnungen.', 'boden')
  out.push({
    id: 'miete', tab: 'miete', name: 'Miete', satz: mil ? 'Hier gilt Milieuschutz.' : 'Hier gilt kein Milieuschutz.', satz2: mil ? 'Teure Umbauten und die Umwandlung in Eigentum brauchen eine Genehmigung.' : '', bild: room && G.miete({ raum: room, alle: T.raum }),
    rows: [...(mil ? [['Schutzgebiet', mil[0], mil[1].trim() && `seit ${mil[1]}`]] : []), ...(f.wohnlage ? [['Wohnlage im Mietspiegel 2026', WOHN[f.wohnlage]]] : []), ['Verkaufte Wohnungen 2025', `${f.verkauft}`, 'im Umkreis von 300 m']], tipp: 'Ob eine Miete passt, zeigt der <a href="https://mietspiegel.berlin.de/berliner-mietspiegel/mietspiegelabfrage/">Mietspiegel</a>.',
    gilt: 'Wohnatlas 2022, je Gebiet', quelle: `Angebotsmieten sind höher als bestehende Mieten und heute vermutlich weiter gestiegen. ${link('Angebotsmieten', 'wohnatlas-berlin-angebotsmieten-in-eur-m-monatlich-netto-kalt-wfs-63129431')}, ${link('Wohnlagen', 'wohnlagen-nach-adressen-zum-berliner-mietspiegel-2026-wfs-809faebe')}, ${link('Milieuschutz', 'erhaltungsverordnungsgebiete-172-baugb-wfs-10ea6459')}, ${link('Kauffälle 2025', 'kauffalle-2025-bebaute-unbebaute-grundstucke-wohnungs-und-teileigentum-wfs-55c18c0e')}`,
    dach: true, color: own(o => RENT[o.f.wohnlage] || null), sagt: o => ['', 'einfache Lage', 'mittlere Lage', 'gute Lage'][o.f.wohnlage], shot: { up: .85 }
  })
  const parts = owner && owner[1] !== null ? G.eigentuemer(owner) : null, top = parts && [...parts].sort((p, q) => q[1] - p[1])[0][0]
  const now0 = wert?.at(-1), was = wert?.find(v => v), since = wert && 2002 + wert.findIndex(v => v), times = wert ? now0 / was : 0, peak = wert && Math.max(...wert)
  const who = top && { Privatpersonen: 'Privatpersonen', 'Private Firmen': 'Firmen', Städtisch: 'der Stadt', Genossenschaften: 'Genossenschaften', 'Staat und Kirche': 'Staat und Kirche', Sonstige: 'sonstigen Eigentümern' }[top]
  if (wert && times >= 4) say(Math.min(92, 60 + times * 3), `Der Boden kostet ${de(times, times < 10 ? 1 : 0)} Mal so viel wie ${since}.`, 'boden')
  out.push({
    id: 'boden', tab: 'miete', name: 'Boden', satz: wert ? `Ein Quadratmeter Boden kostet hier ${euro0(now0)}.` : 'Für dieses Grundstück gibt es keinen Bodenwert.', satz2: f.stadt ? 'Hier hat eine städtische Gesellschaft Wohnungen.' : who ? `Der Wohnboden im Kiez gehört vor allem ${who}.` : '', bild: parts && G.boden({ teile: parts, kiez: owner[0] }),
    rows: wert ? [[`Bodenwert ${since}`, euro0(was)], ...(peak > now0 ? [[`Höchster Wert, ${2002 + wert.indexOf(peak)}`, euro0(peak)]] : []), ['Bodenwert 2026', euro0(now0)], ['Mitte aller Wohnhäuser in Berlin', euro0(N.bodenmitte.at(-1))]] : [],
    gilt: 'Bodenrichtwerte 2002 bis 2026, je Zone', quelle: `Der Wert gilt für ein typisches unbebautes Grundstück der Zone. Was dort gebaut werden darf, kann sich geändert haben. Grundstücke mit Eigentumswohnungen zählen zu den Privatpersonen. Wem genau dieses Haus gehört, steht im Grundbuch. ${link('Bodenrichtwerte', 'bodenrichtwerte-01-01-2026-wfs-0933be9c')} (alle 25 Jahrgänge), ${link('Eigentumskonzentration', 'eigentumskonzentration-berlin-2026-wfs-eb71a2da')}, ${link('Städtische Wohnungen', 'wohnungsbestand-der-landeseigenen-wohnungsunternehmen-wfs-4c4e0115')} ab 4 Wohnungen je Adresse`,
    dach: true, color: (o, w, mine) => o.f.stadt && !mine ? '#1b6e80' : mine ? MINE : null, sagt: o => o.f.stadt ? 'Stadt' : '', natur: 1, wert, shot: { up: wert ? .46 : .85 }
  })

  // the building
  out.push({
    id: 'haus', tab: 'haus', name: 'Haus', satz: a === null ? 'Zum Baujahr gibt es hier keine Angabe.' : most > .6 ? `Die meisten Häuser im Block sind ${a === 3 ? span[3] : `${a ? span[a] : span[0]}`} gebaut.` : 'Im Block stehen Häuser aus verschiedenen Zeiten.', bild: years && G.hausalter({ jahre: years }),
    rows: [...(f.menschen > 0 ? [['Menschen im Block', `${f.menschen}`, 'Ende 2025 gemeldet']] : []), ['Geschosse', f.etagen < 0 ? 'keine Angabe' : f.etagen || '1 oder 2'], ...(mon ? [['Denkmal', mon[0] === 'Baudenkmal' ? 'ja' : `Teil: ${mon[0]}`, `<a href="https://denkmaldatenbank.berlin.de/daobj.php?obj_dok_nr=${mon[1]}">Eintrag in der Denkmaldatenbank</a>`]] : [])],
    gilt: 'Umweltatlas 2015, je Block', quelle: `Kleine Zahlen sind in den Daten gerundet. ${link('Gebäudealter', 'gebaudealter-der-wohnbebauung-umweltatlas-wfs-ad4eca4b')}, ${link('Geschosse', 'gebaudegeschosse-wfs-7221dcde')}, ${link('Denkmale', 'denkmale-wfs-12f0f9ed')}, ${link('Einwohnerdichte 2025', 'einwohnerdichte-2025-umweltatlas-wfs-b2654f6b')}`,
    jahre: o => best(T.alter[o.f.alter]) ?? 0, dach: true, color: own(o => AGES[best(T.alter[o.f.alter])]?.[1]), sagt: o => ['bis 1900', '1901 bis 1950', '1951 bis 1990', 'ab 1991'][best(T.alter[o.f.alter])] ?? '', shot: { up: .85 }
  })
  if (years && (years[0] + years[1] + years[2]) / sum > .3) ask.push('Gibt es noch alte Bleirohre?'); ask.push('Wie hoch war die letzte Heizkostenabrechnung?')
  const when = (T.waerme[f.waerme] ?? '').match(/zwischen (\d+) und (\d+)/)
  out.push({
    id: 'heizung', tab: 'haus', name: 'Heizung', satz: g === null ? 'Für diesen Block gibt es keine Angabe.' : { 5: 'In diesem Block liegt schon ein Wärmenetz.', 6: `Hier kann ${when && +when[1] > 2026 ? `zwischen ${when[1]} und ${when[2]}` : 'bis 2030'} ein Wärmenetz kommen.`, 3: 'Ob hier ein Wärmenetz kommt, ist noch offen.', 0: 'Hier ist kein Wärmenetz vorgesehen.' }[g], bild: g === 6 && G.heizung({ klasse: f.waerme }), satz2: g === 0 ? 'Das Haus braucht eine eigene Heizung, zum Beispiel eine Wärmepumpe.' : g === null ? '' : 'Der Plan sagt nicht, womit das Haus heute heizt.', rows: [],
    gilt: 'Wärmeplanung, je Block', quelle: `Der Plan gilt für den ganzen Block. ${link('Wärmeplanung', 'warmeplanung-wfs-8bb454ab')} (CC BY 4.0)`,
    color: own(), ground: b => HEAT[heat(b.waerme)] && `${HEAT[heat(b.waerme)][1]}59`, rand: b => HEAT[heat(b.waerme)]?.[1], tag: b => ({ 5: 'Wärmenetz', 6: 'Netz geplant', 3: 'noch offen', 0: 'eigene Heizung' })[heat(b.waerme)] ?? '', flat: .5, shot: { up: .95 }
  })

  // sun on the roof
  const sun = f.module >= 0, kwp = f.kwp / 10; if (f.module >= 20) ask.push('Gibt es Solarstrom vom Dach?')
  out.push({
    id: 'sonne', tab: 'haus', name: 'Sonne', satz: !sun ? 'Für dieses Dach gibt es keine Rechnung.' : f.module ? `Auf dem Dach ist Platz für ${f.module} Solarmodule.` : 'Auf diesem Dach lohnt sich kein Solarstrom.',
    satz2: f.module > 7 ? 'Auch Mieter können Strom vom eigenen Dach bekommen, wenn der Vermieter ihn anbietet.' : '', rows: f.module > 0 ? [['Geeignete Dachfläche', `${f.dach} m²`], ['Strom im Jahr, grob geschätzt', `${Math.round(kwp * 850 / 100) * 100} kWh`.replace(/(\d)(\d{3}) /, '$1.$2 '), 'Gerechnet mit 850 kWh je kWp, Schatten kann viel ändern.']] : [], tipp: 'Genauer rechnet der <a href="https://solarrechner.berlin.de/">Solarrechner Berlin</a>.',
    gilt: 'Solarpotenzial, je Gebäude', quelle: `Berechnet aus Form und Schatten des Dachs. Ob die Statik reicht, steht nicht in den Daten. Wo die Module im Modell liegen, ist geschätzt, ihre Zahl ist echt. ${link('Solarpotenzial', 'solarpotenzial-solarrechner-umweltatlas-wfs-1b8d9a01')}`,
    color: own(), natur: 1, module: true, sides: [], shot: { up: .95 }
  })

  // trees around the house
  const most4 = best4[0], tree = i => N.gattung[i]; if (many > 0 && (r5.unter >= 85 || r5.ueber >= 85)) say(Math.max(r5.unter, r5.ueber) - 12, r5.unter >= 85 ? 'Hier stehen besonders viele Bäume.' : 'Hier stehen wenige Bäume.', 'baeume')
  out.push({
    id: 'baeume', tab: 'umgebung', name: 'Bäume', satz: many ? `${many} ${many === 1 ? 'Baum steht' : 'Bäume stehen'} im Umkreis von 100 m.` : 'Im Umkreis von 100 m steht kein Baum der Stadt.', satz2: r5.unter > 50 ? `Mehr als bei ${r5.unter} von 100 ${like}.` : r5.ueber > 50 ? `Weniger als bei ${r5.ueber} von 100 ${like}.` : '',
    rows: [...best4.slice(0, 5).map(([i, n]) => [tree(i), `${n}`]), ...(old < 2027 ? [['Ältester Baum, gepflanzt', `${old}`]] : [])],
    gilt: 'Baumkataster, je Baum', quelle: `Gezählt sind Bäume an Straßen und in Anlagen der Stadt, nicht in privaten Höfen. Manche Pflanzjahre sind geschätzt. ${link('Baumbestand', 'baumbestand-berlin-wfs-48ad3a23')}`,
    color: own(), natur: .25, arten: best4.slice(0, 3).map(k => +k[0]), name4: tree, flat: .55, shot: { up: .9 }
  })

  // surroundings
  const kids = [park && { ...park, sign: 'Park' }, play && { ...play, sign: 'Spielplatz' }, kita && { ...kita, sign: 'Kita' }, school && { ...school, sign: 'Grundschule' }].filter(Boolean)
  const region = (list, more = {}) => { const m = Math.max(120, ...list.map(s => Math.hypot(s.x, s.y)).filter(d => d < 2500)), reach = Math.min(2500, m) * 1.12; return { places: list.filter(s => Math.hypot(s.x, s.y) < 2600), reach, rings: [100, 200, 400, 800, 1600, 2400].filter(r => r <= reach * 1.02).slice(-2), ...more } }
  if (f.gruen === 0 && park?.far > 300) say(78, 'Es fehlt öffentliches Grün in der Nähe.', 'gruen')
  out.push({
    id: 'gruen', tab: 'umgebung', name: 'Grün', satz: [park?.far < 300 ? 'Der nächste Park ist nah, aber es gibt zu wenig Grün für alle.' : 'Hier fehlt öffentliches Grün.', 'Es gibt zu wenig Grün für alle, die hier wohnen.', 'Es gibt eher wenig Grün für alle, die hier wohnen.', 'Hier gibt es genug öffentliches Grün.'][f.gruen] ?? (park ? `Der nächste Park ist ${way(park.far)} entfernt.` : ''), rows: [park && ['Park', way(park.far), park.name], play && ['Spielplatz', way(play.far)], kita && ['Kita', way(kita.far), `${kita.name}${kita.more[3] ? `, ${kita.more[3]} Plätze` : ''}`], school && ['Grundschule', way(school.far), `${school.name.replace(' (Grundschule)', '')}${sure ? ', für diese Adresse zuständig' : ''}`]].filter(Boolean),
    gilt: 'Umweltatlas, Kita- und Schulliste, Luftlinie', quelle: `Grüne Linien auf der Karte sind Radwege. ${link('Versorgung mit Grün 2020', 'versorgung-mit-offentlichen-wohnungsnahen-grunanlagen-2020-umweltatlas-wfs-a06c798f')}, ${link('Grünanlagen und Spielplätze', 'grunanlagenbestand-berlin-einschliesslich-der-offentlichen-spielplatze-wfs-737fd0a4')}, ${link('Kitas', 'kitas-in-berlin')}, ${link('Schulen', 'schulen-wfs-ebc64e18')}`,
    color: own(), region: region(kids)
  })
  const daily = [rail && { ...rail, sign: { S: 'S-Bahn', U: 'U-Bahn' }[rail.more[3].replace(/[BT]/g, '')] ?? 'S- und U-Bahn' }, stop && rail?.name !== stop.name && { ...stop, sign: 'Bus oder Tram' }, pill && { ...pill, sign: 'Apotheke' }].filter(Boolean), r4 = rail && rank('bahn', rail.far)
  if (rail) say(rail.far < 400 ? r4.ueber - 4 : rail.far > 1500 ? r4.unter - 12 : 20, rail.far < 1000 ? `${rail.name} ist ${way(rail.far)} entfernt.` : `Zur nächsten U- oder S-Bahn sind es ${way(rail.far)}.`, 'wege')
  out.push({
    id: 'wege', tab: 'umgebung', name: 'Wege', satz: !rail ? 'Hier fährt vor allem der Bus.' : rail.far < 3000 ? `Zur Bahn sind es etwa ${Math.max(1, Math.round(rail.far * 1.3 / 80))} Minuten zu Fuß.` : 'Zur Bahn ist es weit.', rows: [rail && [daily[0].sign, way(rail.far), rail.name.replace(/^(S\+U|U|S) /, '')], stop && ['Bus oder Tram', way(stop.far), stop.name], pill && ['Apotheke', way(pill.far), pill.name], ward && ['Krankenhaus', way(ward.far), ward.name], pool && ['Schwimmbad', way(pool.far), pool.name], tap && ['Trinkbrunnen', way(tap.far), tap.name], load && ['Ladesäule', way(load.far), load.name], ['Parken', zone ? `${zone[1].replace(/ Euro/, ' €').replace(/,00/g, '').replace('-', ' bis ')} je Stunde` : 'keine Parkzone', zone ? zone[2].replace(/\s*\/.*/, '') : '']].filter(Boolean),
    gilt: 'VBB-Fahrplan 2026, Luftlinie', quelle: `Fußweg geschätzt: Luftlinie mal 1,3 bei 80 m je Minute. ${link('Fahrplandaten des VBB', 'vbb-fahrplandaten-via-gtfs')} (CC BY), ${link('Apotheken', 'apothekenstandorte-wfs-58e80465')}, ${link('Parkzonen', 'parkraumbewirtschaftung-parkzonen-wfs-86a217cc')}, ${link('Krankenhäuser', 'krankenhauser-wfs-71ad834d')}, ${link('Schwimmbäder', 'schwimmbader-der-berliner-bader-betriebe-wfs-2b934eb7')}, ${link('Trinkwasserbrunnen', 'trinkwasserbrunnen-wfs-47dba2c3')}, ${link('Ladesäulen', 'elektro-ladesaulen-und-ladepunkte-wfs-f306dd51')}, ${link('Radverkehrsanlagen', 'radverkehrsanlagen-wfs-0c37901e')}`,
    color: own(), region: region(daily)
  })
  const at = plan && f.bplanweg < 1; if (at) say(80, 'Für dieses Grundstück wird ein Bebauungsplan gemacht.', 'plan'); if (plan) ask.push('Was wird in der Nähe gebaut?')
  out.push({
    id: 'plan', tab: 'umgebung', name: 'Baupläne', satz: plan ? at ? 'Für dieses Grundstück wird ein Bebauungsplan gemacht.' : `${way(f.bplanweg)} entfernt wird ein Bebauungsplan gemacht.` : 'In der Nähe wird kein Bebauungsplan gemacht.',
    rows: plan ? [['Plan', plan[0], plan[1]], ['Begonnen', plan[2]]] : [], tipp: plan ? 'Ein Plan heißt nicht, dass gebaut wird. Den Stand kennt das Stadtplanungsamt des Bezirks.' : '',
    gilt: 'Bebauungsplanverfahren seit 2005', quelle: `Freie Grundstücke können auch ohne Plan bebaut werden. ${link('Bebauungsplanverfahren', 'bebauungsplanverfahren-in-berlin-wfs-4f574ea7')}`,
    color: own(), region: { places: [], reach: 300, rings: [200], plan: plan ? f.bplan : undefined }
  })

  /** What is seen at first: a short sentence and up to three numbers as [name, value, word]. */
  const L2 = l1 ? L.length > 1 ? [l1, l0] : [l1] : [], W2 = W.length > 1 ? [w1, W[0]] : W, pick = l => l.filter(Boolean).slice(0, 3), mid = G.QUANTILE[kind].nacht[50]
  const min = m => Math.max(1, Math.round(m * 1.3 / 80)), walk = (n, r, c = '#16181a') => r && [n, r.far < 4600 ? `${min(r.far)} min` : way(r.far), '', '', { v: min(r.far) / 15, c }], euro = v => ({ v: (v - 5) / 16, m: (11.44 - 5) / 16, c: '#3f9a7a' })
  const db = s => [side(s), `${s.db} dB`, '', '', { v: (s.db - 30) / 45, m: 15 / 45, c: noise(s.db) }], cm = s => [side(s), s.db < DRY ? 'trocken' : `${s.db} cm`, '', '', { v: s.db < DRY ? 0 : s.db / 100, c: '#3e82d0', art: 'wasser' }], grad = (n, v) => [n, `${de(v)} °C`, '', '', { v: (v - 13) / 8, c: warm(v) }]
  const hotDay = n => [n, `${Math.round(f.tag / 10)} °C`, '', '', { v: (f.tag / 10 - 20) / 25, m: .6, c: glut(f.tag / 10) }]
  const brief = {
    laerm: [!l1 ? 'Kein Lärm berechnet.' : l1.db <= QUIET ? 'Nachts ist es ruhig.' : gap < 5 ? `Nachts rundum ${l1.word}.` : `${cap(l1.at)} laut, ${l0.at} ${l0.word === l1.word ? 'etwas leiser' : l0.word}.`.replace('laut', l1.word), L2.map(db)],
    regen: [!w1 ? 'Keine Rechnung für dieses Haus.' : deep < DRY ? 'Bleibt bei extremem Regen fast trocken.' : `Bei extremem Regen steht das Wasser ${body(deep)}.`, !w1 ? [] : deep < DRY ? [['Starkregen', ...cm(w1).slice(1)]] : W2.map(cm)],
    hitze: [f.tag < 0 ? 'Keine Angabe für diesen Block.' : `Sonnige Sommertage fühlen sich an wie ${Math.round(f.tag / 10)} °C.`, pick([f.tag >= 0 && [...hotDay('Tag, 14 Uhr'), 'tag'], r3 && [...grad('Nacht, 4 Uhr', night), 'nacht']])],
    luft: [f.no2 < 0 ? 'Keine Angabe.' : no2 > 20 ? 'Mehr Abgase, als ab 2030 erlaubt sind.' : 'Weniger Abgase, als ab 2030 erlaubt sind.', f.no2 < 0 ? [] : [['Abgase', `${Math.round(no2)} µg`, '', '', { v: no2 / 40, m: .5, c: '#6b4fa0' }], ['Feinstaub', `${Math.round(pm)} µg`, '', '', { v: pm / 20, m: .5, c: '#6b4fa0' }]]],
    miete: [mil ? 'Hier gilt Milieuschutz.' : 'Hier gilt kein Milieuschutz.', room ? [['je m² hier', `${de(room[1])} €`, '', '', euro(room[1])], ['Berlin', '11,4 €', '', '', { ...euro(11.44), c: '#a3aaa7' }]] : []],
    boden: [!wert ? 'Kein Bodenwert für dieses Grundstück.' : times >= 1.95 ? `Der Boden kostet ${de(times, times < 9.95 ? 1 : 0).replace(',0', '')} Mal so viel wie ${since}.` : times > 1.1 ? `Der Boden ist teurer als ${since}.` : `Der Boden kostet etwa so viel wie ${since}.`, pick([wert && since < 2026 && [`${since}, je m²`, `${was} €`.replace(/(\d)(\d{3}) €/, '$1.$2 €'), '', '', { v: was / peak, c: '#c98a00' }], wert && ['2026, je m²', `${now0} €`.replace(/(\d)(\d{3}) €/, '$1.$2 €'), '', '', { v: now0 / peak, c: '#c98a00' }], f.stadt ? ['Vermieter', 'Stadt', '', '', { art: 'voll', c: '#1b6e80' }] : parts && (([n, v, c]) => [{ Privatpersonen: 'privat', 'Private Firmen': 'Firmen', Städtisch: 'Stadt', Genossenschaften: 'Genossen', 'Staat und Kirche': 'Staat, Kirche' }[n] ?? n, `${Math.round(v)} %`, '', '', { v: v / 100, c: c === '#d5dad3' ? '#a3aaa7' : c }])([...parts].sort((p, q) => q[1] - p[1])[0])])],
    sonne: [!sun ? 'Keine Rechnung für dieses Dach.' : f.module ? `Auf dem Dach ist Platz für ${f.module} ${f.module === 1 ? 'Solarmodul' : 'Solarmodule'}.` : 'Dieses Dach taugt nicht für Solarstrom.', f.module > 0 ? [['Module', `${f.module}`, '', '', { v: f.module / 150, c: '#1f4f8f' }], ['Leistung', `${Math.round(kwp) || de(kwp)} kWp`, '', '', { v: kwp / 30, c: '#1f4f8f' }]] : []],
    baeume: [many ? `${many} ${many === 1 ? 'Baum' : 'Bäume'} in 100 m Umkreis.` : 'Kein Baum in 100 m Umkreis.', pick([['Bäume', `${many}`, '', '', { v: many / 120, c: '#5f9a48' }], most4 && [tree(most4[0]), `${Math.round(most4[1] / woods.length * 100)} %`, '', '', { v: most4[1] / woods.length, c: BAUM[0] }], old < 2027 && ['ältester', `${old}`, '', '', { v: (2026 - old) / 150, c: '#8a6a4a' }]])],
    haus: [a === null ? 'Das Baujahr ist nicht bekannt.' : most > .6 ? `Der Block ist meist ${['von vor 1901', 'von 1901 bis 1950', 'von 1951 bis 1990', 'von nach 1990'][a]}.` : 'Alt und neu stehen hier nebeneinander.', pick([f.etagen >= 0 && ['Geschosse', f.etagen || '1\u00a0bis\u00a02', '', '', { v: (f.etagen || 1.5) / 20, c: AGES[a]?.[1] }], mon && ['Denkmal', 'ja', '', '', { art: 'voll' }]])],
    heizung: [g === null ? 'Keine Angabe für diesen Block.' : { 5: 'Im Block liegt ein Wärmenetz.', 6: 'Hier kann ein Wärmenetz kommen.', 3: 'Ob ein Wärmenetz kommt, ist offen.', 0: 'Kein Wärmenetz geplant.' }[g], g === 5 || g === 0 || g === 3 ? [['Wärmenetz', { 5: 'ja', 0: 'nein', 3: 'offen' }[g], '', '', g === 5 ? { art: 'voll', c: '#a8480f' } : {}]] : g === 6 ? [['Geplant', when && +when[1] > 2026 ? `${when[1]} bis ${when[2]}` : 'bis 2030']] : []],
    gruen: [['Hier fehlt Grün.', 'Hier gibt es zu wenig Grün.', 'Hier gibt es eher wenig Grün.', 'Hier gibt es genug Grün.'][f.gruen] ?? 'Park, Kita und Schule.', pick([walk('Park', park, '#6da653'), walk('Kita', kita), walk('Schule', school)])],
    wege: [!rail ? 'Hier fährt vor allem der Bus.' : rail.far < 3000 ? `${Math.max(1, Math.round(rail.far * 1.3 / 80))} Minuten zu Fuß bis zur Bahn.` : 'Zur Bahn ist es weit.', pick([walk('Bahn', rail), walk('Bus, Tram', stop), walk('Apotheke', pill)])],
    plan: [plan ? at ? 'Für dieses Grundstück wird geplant.' : 'In der Nähe wird geplant.' : 'Keine Baupläne in der Nähe.', plan ? pick([!at && ['Entfernung', way(f.bplanweg)], ['Seit', plan[2]]]) : [['in der Nähe', '0']]]
  }
  for (const c of out) [c.kurz, c.werte] = brief[c.id]
  const glance = { laerm: l1 && ['Lärm', ...db(l1).slice(1)], regen: w1 && ['Starkregen', ...cm(w1).slice(1)], hitze: f.tag >= 0 && hotDay('Sommertag'), luft: ['Abgase', `${Math.round(no2)} µg`, '', '', { v: no2 / 40, m: .5, c: '#6b4fa0' }], miete: ['Milieuschutz', mil ? 'ja' : 'nein', '', '', mil ? { art: 'voll', c: '#2c7a5d' } : {}], boden: f.stadt ? ['Vermieter', 'Stadt', '', '', { art: 'voll', c: '#1b6e80' }] : wert && ['Boden', `${de(times, times < 9.95 ? 1 : 0).replace(',0', '')}\u00a0×`, '', '', { v: times / 12, c: '#c98a00' }], baeume: ['Bäume', `${many}`, '', '', { v: many / 120, c: '#5f9a48' }], gruen: walk('Park', park, '#6da653'), wege: walk('Bahn', rail), plan: ['Bauplan', plan ? way(f.bplanweg) : 'keiner'] }
  const facts = [['Lärm, lauteste Seite', l1?.db, v => `${v} dB`, 3], ['Lärm, leiseste Seite', l0?.db, v => `${v} dB`, 3], ['Wasser bei extremem Regen', w1 && deep, v => v < DRY ? 'fast trocken' : `${v} cm`, 8], ['Gefühlt am Sommertag', f.tag >= 0 ? f.tag / 10 : undefined, v => `${Math.round(v)} °C`, 1], ['Sommernacht, 4 Uhr', r3 ? night : undefined, v => `${de(v)} °C`, .3], ['Stickstoffdioxid', f.no2 >= 0 ? no2 : undefined, v => `${Math.round(v)} µg`, 2], ['U- oder S-Bahn', rail?.far, way, 120], ['Park', park?.far, way, 100], ['Kita', kita?.far, way, 100], ['Bodenwert je m²', now0, euro0, 50], ['Bäume in 100 m', many, v => `${v}`, 5, true], ['Solarmodule auf dem Dach', sun ? f.module : undefined, v => `${v}`, 5, true]].filter(r => r[1] !== undefined)
  const words = [['Milieuschutz', mil ? 'ja' : 'nein'], ['Städtische Gesellschaft', f.stadt ? 'ja' : 'nein'], ['Wärmenetz', g === null ? 'keine Angabe' : { 5: 'da', 6: 'möglich', 3: 'offen', 0: 'nein' }[g]], ['Bebauungsplan im Umkreis', plan ? 'ja' : 'nein']]
  const best3 = says.sort((p, q) => q.weight - p.weight).slice(0, 3)
  // fewer steps: house with its heating, everything around it in one map, plans only where there are some
  const get = id => out.find(c => c.id === id), [hs, hz, gr, wg, pl] = ['haus', 'heizung', 'gruen', 'wege', 'plan'].map(get), links = (...l) => l.join('. ')
  hs.werte = pick([...hs.werte.slice(0, 1), g !== null && ['Wärmenetz', { 5: 'ja', 6: when && +when[1] > 2026 ? `ab ${when[1]}` : 'bis 2030', 3: 'offen', 0: 'nein' }[g], '', '', g === 5 ? { art: 'voll', c: '#a8480f' } : {}], ...hs.werte.slice(1)]); if (g !== null) hs.rows.push(['Wärmenetz', words[2][1], hz.satz]); hs.quelle = links(hs.quelle, hz.quelle)
  Object.assign(gr, { id: 'umgebung', name: 'Umgebung', kurz: wg.kurz, satz2: gr.kurz.startsWith('Park') ? '' : gr.kurz, werte: pick([walk('Bahn', rail), walk('Park', park, '#6da653'), walk('Schule', school)]), rows: [...wg.rows, ...gr.rows], quelle: links(gr.quelle, wg.quelle), gilt: `${gr.gilt}, Fahrplan 2026`, region: region([daily[0], ...kids.filter(k => k.sign !== 'Spielplatz')].filter(Boolean)), mehr: [...daily, ...kids, tap && { ...tap, sign: 'Trinkbrunnen' }, load && { ...load, sign: 'Ladesäule' }, pool && { ...pool, sign: 'Schwimmbad' }, ward && { ...ward, sign: 'Krankenhaus' }, cool && { ...cool, sign: 'Kühler Raum' }].filter(Boolean) })
  if (pl && plan) pl.name = 'Bauplan'
  const keep = out.filter(c => c !== hz && c !== wg && (c !== pl || plan))
  return { list: keep, top: best3, glance: best3.map(t => glance[t.id] && [glance[t.id][0], glance[t.id][1], '', t.id, glance[t.id][4]]).filter(Boolean), ask: [...new Set(ask)].slice(0, 4), facts, words, like }
}
const side = s => ({ Links: 'Links', Rechts: 'Rechts' })[s.name] ?? s.name
const full = s => ({ ...s, name: { Links: 'Linke Seite', Rechts: 'Rechte Seite' }[s.name] ?? s.name })
