// Kleine Grafiken für Hausnummer. Jede Funktion bekommt Werte und gibt eine SVG-Zeichenkette zurück.
// Keine Abhängigkeiten. Breite 358, Schrift mindestens 13, erbt die Schriftart der Seite.
// Beispiel: s.append(html('div', 'grafik', laerm({ seiten: L.map(g => ({ name: g.name, db: g.db })) })))

const INK = '#16181a', SOFT = '#51585a', LINE = '#d3d7d0', BG = '#ffffff', MITTEL = '#7c8482', HAUS = '#ffc21a'
const W = 358
let zahl = 0
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const r1 = v => Math.round(v * 10) / 10
const de = (v, n = 0) => v.toFixed(n).replace('.', ',')
const klemm = (v, a, b) => Math.max(a, Math.min(b, v))
const weg = m => m < 995 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${de(m / 1000, 1)} km`
/** Geschätzte Textbreite in Geist, damit sich Beschriftungen nicht berühren. */
const breite = (t, s = 14) => String(t).length * s * .56
const kurz = (t, w, s = 14) => { t = String(t); const n = Math.floor(w / s / .56); return t.length <= n ? t : `${t.slice(0, n - 1).trimEnd()}…` }

/** Rahmen mit zugänglichem Titel und Beschreibung. */
function svg(h, titel, text, inhalt) {
  const id = `gr${++zahl}`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Math.round(h)}" width="100%" role="img" aria-labelledby="${id}t ${id}d" font-family="inherit" font-size="14" fill="${INK}"><title id="${id}t">${esc(titel)}</title><desc id="${id}d">${esc(text)}</desc>${inhalt}</svg>`
}
const T = (x, y, t, { a = 'start', s = 14, w = 400, f = INK } = {}) => `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${a}" font-size="${s}" font-weight="${w}" fill="${f}">${esc(t)}</text>`
const L = (x1, y1, x2, y2, f = LINE, w = 1, dash = '') => `<path d="M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}" stroke="${f}" stroke-width="${w}" fill="none"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
const R = (x, y, w, h, f, rx = 0, more = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" fill="${f}" rx="${rx}" ${more}/>`
const P = (d, f, more = '') => `<path d="${d}" fill="${f}" ${more}/>`
/** Punkt des Hauses auf einer Skala: überall gleich, gelb mit dunklem Rand. */
const punkt = (x, y, r = 7) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${HAUS}" stroke="${INK}" stroke-width="2"/>`
/** Das Haus im Schnitt, mit so vielen Geschossen wie echt (höchstens 9 gezeichnet). */
function haus(x, boden, w, h, etagen = 4) {
  const n = klemm(Math.round(etagen), 1, 9), dach = 14, k = (h - dach) / n; let s = P(`M${x} ${boden}V${r1(boden - h + dach)}L${x + w / 2} ${r1(boden - h)}L${x + w} ${r1(boden - h + dach)}V${boden}Z`, HAUS, `stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"`)
  const a = klemm(k * .42, 4, 12)
  for (let i = 0; i < n; i++) for (const q of [.27, .73]) s += R(x + w * q - 4, boden - k * i - k / 2 - a / 2, 8, a, INK, 1)
  return s
}
/** Zahlen auf ganze Punkte verteilen, sodass die Summe genau n ist. */
function verteile(werte, n) {
  const sum = werte.reduce((a, b) => a + b, 0) || 1, v = werte.map(x => x / sum * n), g = v.map(Math.floor)
  v.map((x, i) => [x - g[i], i]).sort((a, b) => b[0] - a[0]).slice(0, n - g.reduce((a, b) => a + b, 0)).forEach(([, i]) => g[i]++); return g
}

/** Anteil der Vergleichshäuser unter und über einem Wert. Gleiche Werte zählen zu keiner Seite. */
export function rang(q, v) { return { unter: klemm(q.filter(x => x < v).length - 1, 0, 100), ueber: klemm(q.filter(x => x > v).length - 1, 0, 100) } }
/** Vergleichsgruppe: ab 3 Geschossen oder kleiner. */
export const gruppe = etagen => etagen >= 3 || etagen < 0 ? 'hoch' : 'klein'
export const GRUPPE = { hoch: 'Wohnhäuser ab 3 Geschossen', klein: 'kleinere Wohnhäuser' }

// 1 Haus ----------------------------------------------------------------------------------------------
/** Ein Häuschen je Wohnhaus im Block, nach Bauzeit. jahre = T.alter[f.alter], vier Zahlen. */
export function hausalter({ jahre }) {
  const namen = ['bis 1900', '1901–1950', '1951–1990', 'ab 1991'], sum = jahre.reduce((a, b) => a + b, 0), max = Math.max(...jahre), je = [1, 2, 5, 10, 20, 50, 100].find(k => max / k <= 25) ?? 200, bw = W / 4, u = 14
  const reihen = Math.max(1, Math.ceil(Math.max(...jahre.map(n => Math.ceil(n / je))) / 5)), boden = 22 + reihen * 17; let s = ''
  jahre.forEach((n, i) => {
    const m = Math.ceil(n / je), x = i * bw + (bw - 5 * u) / 2 - 1
    for (let k = 0; k < m; k++) { const a = x + k % 5 * u, b = boden - Math.floor(k / 5) * 17; s += P(`M${r1(a + 1)} ${b - 1}V${b - 9}L${r1(a + 6.5)} ${b - 14}L${r1(a + 12)} ${b - 9}V${b - 1}Z`, '#9a5b34') }
    s += T(i * bw + bw / 2, boden - Math.ceil(m / 5) * 17 - 5, n || 'keins', { a: 'middle', w: n ? 600 : 400, f: n ? INK : SOFT }) + T(i * bw + bw / 2, boden + 19, namen[i], { a: 'middle', f: SOFT })
  })
  s += L(0, boden, W, boden, INK, 1.5) + T(0, boden + 42, `Ein Zeichen: ${je > 1 ? `bis zu ${je} Wohnhäuser` : 'ein Wohnhaus'} im Block. Stand 2015.`, { s: 13, f: SOFT })
  return svg(boden + 48, 'Wohnhäuser im Block nach Bauzeit', `${sum} Wohnhäuser, etwa: ${namen.map((t, i) => `${t.replace('–', ' bis ')} ${jahre[i]}`).join(', ')}. Stand 2015.`, s)
}

/** Eine Linie mit Punkten: [Wert, Text], dazu ein Strich für den Grenzwert. */
function linie(y, von, bis, punkte, grenze, wort) {
  const X = v => klemm((v - von) / (bis - von), 0, 1) * (W - 16) + 8; let s = L(0, y, W, y, '#c5cac2', 2) + L(X(grenze), y - 9, X(grenze), y + 9, INK, 2) + T(X(grenze), y + 27, wort, { a: 'middle', s: 14, f: SOFT })
  for (const [v, t, c] of punkte) { const x = X(v), a = x < 46 ? 'start' : x > W - 46 ? 'end' : 'middle'; s += `<circle cx="${x}" cy="${y}" r="8" fill="${c}" stroke="#fff" stroke-width="3"/>` + T(a === 'start' ? 0 : a === 'end' ? W : x, y - 18, t, { a, s: 15 }) } return s
}
// 2 Lärm ----------------------------------------------------------------------------------------------
/** Die Seiten des Hauses als Punkte auf einer Linie von 30 bis 75 dB. seiten = [{ name, db, word }]. */
export function laerm({ seiten }) {
  const o = [...seiten].sort((a, b) => a.db - b.db), C = db => db > 65 ? '#b52a70' : db > 55 ? '#cf3b83' : db > 45 ? '#e58bb3' : '#8fa3ad', show = o.length > 1 ? [o[0], o.at(-1)] : o, eng = show.length > 1 && show[1].db - show[0].db < 10
  const punkte = show.map((g, i) => [g.db, eng ? i ? show.map(q => q.name.replace(' Seite', '')).join(' und ') : '' : g.name, C(g.db)])
  return svg(78, 'Lärm nachts an den Seiten des Hauses', `${o.map(g => `${g.name} ${Math.round(g.db)} Dezibel`).join(', ')}. Die Weltgesundheitsorganisation empfiehlt für Straßenlärm nachts höchstens 45 Dezibel.`, linie(38, 30, 75, punkte, 45, 'WHO: 45 dB'))
}

// 3 Starkregen ----------------------------------------------------------------------------------------
/** Wasserstand neben einem Menschen von 1,70 m. seiten = groups(h, street, wet) als [{ name, db }], db in cm. */
export function regen({ seiten, etagen = 4 }) {
  const o = [...seiten].sort((a, b) => b.db - a.db), a = o[0], b = o.length > 1 ? o.at(-1) : null, hoch = Math.max(180, a.db * 1.1), H = 130, boden = 178, Y = cm => boden - cm / hoch * H, hw = 74, hx = W / 2 - hw / 2 + 10, links = 40, C = '#1f5fbf'
  const schritt = hoch > 300 ? 100 : 50; let s = ''
  for (let k = 0; k <= hoch; k += schritt) s += L(links, Y(k), W, Y(k), LINE) + T(links - 6, Y(k) + 5, k, { a: 'end', s: 13, f: SOFT })
  const mensch = x => { const m = 170 / hoch * H, y = boden - m, k = m / 130; return `<g fill="${INK}"><circle cx="${r1(x)}" cy="${r1(y + 10 * k)}" r="${r1(10 * k)}"/><path d="M${r1(x - 13 * k)} ${r1(y + 25 * k)}q${r1(13 * k)} ${r1(-6 * k)} ${r1(26 * k)} 0l${r1(3 * k)} ${r1(42 * k)}h${r1(-6 * k)}l${r1(-2 * k)} ${r1(-24 * k)}v${r1(87 * k)}h${r1(-6.500 * k)}v${r1(-50 * k)}h${r1(-3 * k)}v${r1(50 * k)}h${r1(-6.500 * k)}v${r1(-87 * k)}l${r1(-2 * k)} ${r1(24 * k)}h${r1(-6 * k)}z"/></g>` }
  const wasser = (g, x, w) => g.db < 10 ? '' : R(x, Y(g.db), w, boden - Y(g.db), C, 0, 'fill-opacity=".72"') + L(x, Y(g.db), x + w, Y(g.db), '#123f8c', 2)
  const l = [links, hx - links], r = [hx + hw, W - hx - hw]
  s += haus(hx, boden, hw, Math.min(150, H + 18), Math.min(etagen, 3)) + mensch(l[0] + l[1] / 2) + (b ? mensch(r[0] + r[1] / 2) : '') + wasser(a, ...l) + (b ? wasser(b, ...r) : '') + L(links, boden, W, boden, INK, 1.5)
  const kopf = (g, x, an) => T(x, 14, kurz(g.name, 120), { a: an, f: SOFT }) + T(x, 34, g.db < 10 ? 'unter 10 cm' : `${Math.round(g.db)} cm`, { a: an, s: 17, w: 650 })
  s += kopf(a, links, 'start') + (b ? kopf(b, W, 'end') : '') + T(0, boden + 24, 'Höhe in cm. Person 1,70 m, Haus ohne Maßstab.', { s: 13, f: SOFT })
  return svg(boden + 32, 'Wasser am Haus bei seltenem Starkregen', `Berechnet: ${o.map(g => `${g.name} ${g.db < 10 ? 'unter 10' : Math.round(g.db)} Zentimeter`).join(', ')}. Zum Vergleich eine Person von 1,70 Meter.`, s)
}

// 4 Hitze ---------------------------------------------------------------------------------------------
/** Kurve über die Vergleichshäuser: Lufttemperatur um 4 Uhr. nacht = f.nacht / 10. */
export function hitze({ nacht, etagen }) {
  const g = gruppe(etagen), h = NACHT[g], q = QUANTILE[g].nacht, a = 15, b = 20.4, boden = 132, X = t => 8 + (klemm(t, a, b) - a) / (b - a) * (W - 16), max = Math.max(...h), Y = v => boden - v / max * 78, C = '#c2321f'
  const p = h.map((v, i) => [NACHT.ab + NACHT.breite * (i + .5), v]).filter(([t]) => t >= a && t <= b), fl = l => `M${r1(X(l[0][0]))} ${boden}${l.map(([t, v]) => `L${r1(X(t))} ${r1(Y(v))}`).join('')}L${r1(X(l.at(-1)[0]))} ${boden}Z`
  const an = t => { const i = p.findIndex(([u]) => u >= t); if (i <= 0) return p.at(i)[1]; const [u, v] = p[i - 1], [w, z] = p[i]; return v + (z - v) * (t - u) / (w - u) }, n = klemm(nacht, p[0][0], p.at(-1)[0]), { unter, ueber } = rang(q, nacht)
  const kalt = [...p.filter(([t]) => t < n), [n, an(n)]]
  let s = P(fl(p), '#c9ced5') + P(fl(kalt), C, 'fill-opacity=".62"') + L(0, boden, W, boden, INK, 1.5)
  for (const t of [16, 17, 18, 19, 20]) s += L(X(t), boden, X(t), boden + 5, INK) + T(X(t), boden + 21, `${t} °C`, { a: 'middle', s: 13, f: SOFT })
  const x = X(nacht), an2 = x > W - 70 ? 'end' : x < 70 ? 'start' : 'middle', tx = an2 === 'end' ? W : an2 === 'start' ? 0 : x
  s += L(x, 30, x, boden, INK, 2) + punkt(x, boden) + T(tx, 20, `${de(nacht, 1)} °C`, { a: an2, s: 20, w: 650 })
  s += T(0, boden + 46, `Rot: ${unter} von 100 ${g === 'hoch' ? 'Häusern ab 3 Geschossen' : 'kleineren Häusern'} sind kühler.`, { s: 13, f: SOFT })
  return svg(boden + 54, 'Lufttemperatur in einer Sommernacht um 4 Uhr', `${de(nacht, 1)} Grad. ${unter} von 100 Berliner ${g === 'hoch' ? 'Wohnhäusern ab 3 Geschossen' : 'kleineren Wohnhäusern'} sind kühler, ${ueber} wärmer. Die Mitte liegt bei ${de(q[50], 1)} Grad.`, s)
}

// 5 Luft ----------------------------------------------------------------------------------------------
/** Zwei Skalen mit Richtwert, Grenzwert ab 2030 und der Spanne in Berlin. no2 = f.no2 / 10, pm = f.pm / 10. */
export function luft({ no2, pm }) {
  const C = (v, g) => v > g ? '#6b4fa0' : '#a78ccb', f = v => v.toFixed(0)
  return svg(168, 'Luft hier und die Grenzwerte ab 2030', `Stickstoffdioxid ${f(no2)} Mikrogramm, Grenze 20. Feinstaub ${f(pm)} Mikrogramm, Grenze 10.`, linie(38, 0, 40, [[no2, `NO₂ ${f(no2)} µg`, C(no2, 20)]], 20, 'Grenze 20') + linie(126, 0, 20, [[pm, `Feinstaub ${f(pm)} µg`, C(pm, 10)]], 10, 'Grenze 10'))
}

// 6 Miete ---------------------------------------------------------------------------------------------
/** Alle 58 Gebiete Berlins als Punkte, das eigene hervorgehoben. raum = T.raum[f.raum], alle = T.raum. */
export function miete({ raum, alle }) {
  const a = 6, b = 20, X = v => 8 + (v - a) / (b - a) * (W - 16), boden = 128, liste = alle.map(r => r[1]).sort((p, q) => p - q), st = []; let s = ''
  for (const v of liste) { const x = X(v); let k = 0; while (st.some(p => p.k === k && Math.abs(p.x - x) < 10.5)) k++; st.push({ x, k, v }) }
  const med = (liste[(liste.length - 1) >> 1] + liste[liste.length >> 1]) / 2; let ich = st.find(p => p.v === raum[1])
  for (const p of st) if (p !== ich) s += `<circle cx="${r1(p.x)}" cy="${boden - 9 - p.k * 11}" r="4.500" fill="#5f8f82"/>`
  s += L(0, boden, W, boden, INK, 1.5); for (const v of [8, 12, 16, 20]) s += L(X(v), boden, X(v), boden + 5, INK) + T(X(v), boden + 21, `${v} €`, { a: v === 20 ? 'end' : 'middle', s: 13, f: SOFT })
  const y = boden - 9 - ich.k * 11, an = ich.x > W - 80 ? 'end' : ich.x < 80 ? 'start' : 'middle', tx = an === 'end' ? W : an === 'start' ? 0 : ich.x
  s += L(ich.x, 44, ich.x, y - 7, INK, 1.5) + punkt(ich.x, y, 6) + T(tx, 18, `${de(raum[1], 2)} €/m²`, { a: an, s: 18, w: 650 }) + T(klemm(ich.x, breite(raum[0], 13) / 2, W - breite(raum[0], 13) / 2), 37, raum[0], { a: 'middle', s: 13, f: SOFT })
  s += T(0, boden + 45, `Jeder Punkt ist eins von ${alle.length} Gebieten. Mitte: ${de(med, 1)} €.`, { s: 13, f: SOFT })
  return svg(boden + 53, 'Angebotsmieten 2022 in den Gebieten Berlins', `${raum[0]}: ${de(raum[1], 2)} Euro je Quadratmeter kalt. Das mittlere von ${alle.length} Gebieten lag bei ${de(med, 1)} Euro.`, s)
}

// 7 Eigentümer ----------------------------------------------------------------------------------------
/** Zerlegt T.kiez[f.kiez] = [Name, natürliche, juristische, städtische, Genossenschaft, gemeinwohl] in Teile, die zusammen 100 ergeben. */
export function eigentuemer([, nat, jur, stadt, gen, gemein]) {
  stadt ??= 0; gen ??= 0; const staat = Math.max(0, (gemein ?? 0) - stadt - gen)
  return [['Privatpersonen', nat, '#51585a'], ['Private Firmen', Math.max(0, jur - stadt - gen), '#a3aaa7'], ['Städtisch', stadt, '#1b6e80'], ['Genossenschaften', gen, '#7db7c2'], ['Staat und Kirche', staat, '#d5dad3'], ['Sonstige', Math.max(0, 100 - nat - jur - staat), '#fff']]
}
/** Hundert Felder für den Wohnboden im Kiez. teile = eigentuemer(T.kiez[f.kiez]). */
export function boden({ teile, kiez }) {
  const n = verteile(teile.map(t => t[1]), 100), u = 15, s0 = 2; let s = '', k = 0
  teile.forEach(([, , c], i) => { for (let j = 0; j < n[i]; j++, k++) s += R(Math.floor(k / 10) * u, s0 + k % 10 * u, u - 2, u - 2, c, 2, c === '#fff' ? `stroke="${SOFT}" stroke-width="1"` : '') })
  const l = teile.map((t, i) => [...t, n[i]]).filter(t => t[3] > 0); l.forEach(([name, , c, v], i) => { const y = 14 + i * 26; s += R(166, y - 11, 12, 12, c, 2, c === '#fff' ? `stroke="${SOFT}"` : '') + T(184, y, kurz(name, 134, 13.500), { s: 13.500 }) + T(W, y, v, { a: 'end', w: 600 }) })
  const h = Math.max(150, l.length * 26); s += T(0, h + 22, `Ein Feld ist 1 % des Wohnbodens im Kiez${breite(kiez, 13) < 100 ? ` ${kiez}` : ''}.`, { s: 13, f: SOFT })
  return svg(h + 30, `Wem der Wohnboden im Kiez ${kiez} gehört`, l.map(t => `${t[0]} ${t[3]} Prozent`).join(', ') + '. Grundstücke mit Eigentumswohnungen zählen zu den Privatpersonen.', s)
}

// 8 Heizung -------------------------------------------------------------------------------------------
/** Zeitstrahl bis 2045. klasse = f.waerme (Index in T.waerme): 5 Bestand, 6 bis 10 geplant, 3 und 4 Prüfgebiet, 0 dezentral. */
export function heizung({ klasse, heute = 2026 }) {
  const zeit = { 6: [heute, 2030], 7: [2025, 2030], 8: [2030, 2035], 9: [2035, 2040], 10: [2040, 2045] }[klasse], X = j => 62 + (j - heute) / (2045 - heute) * (W - 74), y = 96, C = '#c2410c'
  const satz = klasse === 5 ? 'Netz liegt schon' : zeit ? (zeit[0] <= heute ? `Netz bis ${zeit[1]} möglich` : `Netz ${zeit[0]} bis ${zeit[1]} möglich`) : klasse === 3 || klasse === 4 ? 'noch nicht entschieden' : klasse === 0 ? 'kein Netz vorgesehen' : 'keine Angabe'
  let s = haus(2, y + 6, 40, 58, 3) + L(42, y, W, y, '#aab2bc', 10)
  if (klasse === 5) s += L(42, y, W, y, C, 10)
  else if (zeit) { const p = zeit[0] <= heute ? 42 : X(zeit[0]), q = X(zeit[1]); s += L(q, y, W, y, C, 10) + L(p, y, q, y, BG, 10) + L(p, y, q, y, C, 10, '5 4') }
  else if (klasse === 3 || klasse === 4) s += L(42, y, W, y, BG, 12) + L(42, y, W, y, MITTEL, 2, '5 5') + R(W / 2 + 8, y - 14, 28, 28, BG) + T(W / 2 + 22, y + 8, '?', { a: 'middle', s: 22, w: 650 })
  else s += L(42, y, W, y, BG, 12) + L(62, y, W, y, '#aab2bc', 1)
  s += L(0, y + 6, 46, y + 6, INK, 1.5)
  for (const [j, t] of [[heute, 'heute'], [2030, 2030], [2035, 2035], [2040, 2040], [2045, 2045]]) s += L(X(j), y + 8, X(j), y + 14, SOFT) + T(j === 2045 ? W : X(j), y + 30, t, { a: j === 2045 ? 'end' : 'middle', s: 13, f: SOFT })
  s += T(56, y - 28, satz, { s: 18, w: 650 })
  return svg(y + 38, 'Wärmenetz in diesem Block bis 2045', `${satz}. Der Plan gilt für den Block und sagt nicht, womit das Haus heute heizt.`, s)
}

/** Vergleichswerte: 101 Quantile je Gruppe ähnlicher Häuser und die Verteilung der Sommernächte. */
export let QUANTILE, NACHT
export const vergleich = t => { QUANTILE = t; NACHT = t.nacht }

/** Ein runder Anzeiger: Bogen von 0 bis 1 mit einem Strich für den Grenzwert, oder ein Glas mit Wasser. */
export function rund(text, { v, m, c = '#16181a', art } = {}) {
  const [n, unit = ''] = String(text).split(/ (?=[^ ]+$)/), at = (t, r) => [40 + Math.sin(t * 2 * Math.PI) * r, 40 - Math.cos(t * 2 * Math.PI) * r].map(r1).join(' '), one = !unit, big = one ? n.length > 6 ? 13 : n.length > 4 ? 16 : 20 : n.length > 4 ? 18 : 22; let s = ''
  if (art === 'wasser') { const y = 76 - klemm(v, 0, 1) * 72, w = `M0 ${r1(y)}Q10 ${r1(y - 3)} 20 ${r1(y)}T40 ${r1(y)}T60 ${r1(y)}T80 ${r1(y)}V80H0Z`; s = `<clipPath id="glas"><circle cx="40" cy="40" r="35"/></clipPath><g clip-path="url(#glas)"><rect width="80" height="80" fill="#eef3f9"/>${v > 0 ? `<path class="welle" d="${w}" fill="#9cc4f0"/>` : ''}</g><circle cx="40" cy="40" r="36.5" fill="none" stroke="${c}" stroke-width="3"/>` }
  else if (v === undefined) s = `<circle cx="40" cy="40" r="39" fill="${art === 'voll' ? c : '#dde2d9'}"/>`
  else { s = `<circle cx="40" cy="40" r="36" fill="none" stroke="#e6e9e3" stroke-width="6"/>`; { const t = klemm(v, .02, .999); s += `<path class="bogen" pathLength="1" d="M${at(0, 36)}A36 36 0 ${t > .5 ? 1 : 0} 1 ${at(t, 36)}" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"/>` } if (m !== undefined) s += `<path d="M${at(m, 31)}L${at(m, 41)}" stroke="#fff" stroke-width="6"/><path d="M${at(m, 31)}L${at(m, 41)}" stroke="${INK}" stroke-width="2.5"/>` }
  return `<svg class="rund" viewBox="-1 -1 82 82" role="img" aria-label="${esc(text)}">${s}<text x="40" y="${one ? 40 + big * .36 : 44}" text-anchor="middle" font-size="${big}" font-weight="650" letter-spacing="-.4" fill="${art === 'voll' ? '#fff' : INK}">${esc(n)}</text>${one ? '' : `<text x="40" y="59" text-anchor="middle" font-size="13" fill="${SOFT}">${esc(unit)}</text>`}</svg>`
}
