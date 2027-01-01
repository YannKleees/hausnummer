// Turns water depths and the sides of a house into short German sentences.
export const DRY = 10, DEEP = 50
export const level = cm => cm < DRY ? 'trocken' : cm < DEEP ? 'nass' : 'tief'
const dirs = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten']
const compass = s => dirs[Math.round(s.deg / 45) % 8], cap = t => t[0].toUpperCase() + t.slice(1)

function toStreet(name) {
  const n = name.toLowerCase()
  if (/^(am|an|auf|im|in|unter|zum|zur|hinter|vor|bei|beim|alt|straße|platz|kga|blw|a \d+)\b/.test(n)) return `zur Seite „${name}“`
  const put = name.replace(/^(Groß|Klein|Breit|Alt|Neu|Lang|Hoh|Ober|Unter|Vorder|Hinter|Kurz|Grün|Schwarz|Rot|Krumm|Mittler|Still|Schmal|Schräg|Süß|Höchst|Verlängert|(?:Askani|Werder|Hacke|Olympi|Bayeri|Zoologi|Engli)sch)(e|er|es) /, '$1en ').replace(/^(\S+sch)(e|es) /, '$1en ')
  if (/(straße|allee|chaussee|gasse|promenade|zeile|brücke|aue|heide|siedlung)$/.test(n)) return `zur ${put}`
  if (/(damm|weg|platz|ring|steig|pfad|ufer|park|markt|winkel|graben|steg|stieg|grund|berg|garten|tor)$/.test(n)) return `zum ${put}`
  return `zur Seite „${name}“`
}

/** Joins the walls that look the same way, seen from the street of the address: vorne, hinten, links, rechts, Hof. */
export function groups(house, street) {
  const sides = house.sides.map((s, i) => ({ ...s, i })), roads = sides.filter(s => s.label && s.label !== 'Hof').sort((a, b) => b.db - a.db)
  const front = roads.find(s => s.label === street), big = house.z >= 10
  const way = s => { if (!front) return compass(s); const d = (s.deg - front.deg + 540) % 360 - 180; return Math.abs(d) > 125 ? 'Hinten' : Math.abs(d) < 45 ? 'Vorne' : d > 0 ? 'Links' : 'Rechts' }
  const place = s => front && s.label === front.label ? way(s) : s.label && s.label !== 'Hof' ? s.label : s.label && big ? 'Hof' : way(s)
  let out = []
  const add = (name, s) => {
    const g = out.find(g => g.name === name && level(Math.round(g.db)) === level(Math.round(s.db)))
    if (g) { if (s.db > g.db) { g.db = s.db; g.spot = s.spot } g.n += s.n; g.len += s.len; g.max = Math.max(g.max, s.db); g.of.push(...s.of ?? [s.i]) }
    else out.push({ name, db: s.db, n: s.n, len: s.len, max: s.db, spot: s.spot, of: s.of ?? [s.i], street: s.label !== 'Hof' && s.label || '', way: way(s), deg: s.deg })
  }
  sides.forEach(s => add(place(s), s))
  // a second yard side with another level gets its direction as name
  const yards = out.filter(g => g.name === 'Hof').sort((a, b) => a.db - b.db).slice(1); out = out.filter(g => !yards.includes(g)); yards.forEach(g => add(g.way === 'Vorne' ? 'Hof' : g.way, { ...g, label: 'Hof' }))
  // two sides with one name and different levels: a long quiet one gets its direction as name, else the louder one counts
  for (const g of out) if (g.len >= 8 && out.some(o => o !== g && o.name === g.name && o.db > g.db) && !out.some(o => o.name === compass(g))) { g.name = compass(g); g.street = '' }
  for (const g of [...out]) { const o = out.find(o => o !== g && o.name === g.name && o.db >= g.db); if (o && out.includes(g)) { o.of.push(...g.of); o.len += g.len; out = out.filter(x => x !== g) } }
  const back = out.find(g => g.name === 'Hinten'), yard = out.find(g => g.name === 'Hof')
  if (back && yard && level(Math.round(back.db)) === level(Math.round(yard.db)) && Math.abs(back.db - yard.db) < 15) { if (back.db > yard.db) { yard.db = back.db; yard.spot = back.spot } yard.max = Math.max(back.max, yard.max); yard.of.push(...back.of); yard.len += back.len; yard.name = 'Hinten'; yard.yard = true; out = out.filter(g => g !== back) }
  const list = out.filter(g => g.len >= 4 || g.db >= DRY), use = list.length ? list : out
  for (const g of use) {
    g.db = Math.round(g.db); g.word = level(g.db)
    const to = g.street === g.name ? toStreet(g.name).replace(/^zur /, 'an der ').replace(/^zum /, 'am ') : ''
    g.at = to || { Vorne: 'vorne am Haus', Hinten: 'hinten am Haus', Hof: 'im Hof', Links: 'links am Haus', Rechts: 'rechts am Haus' }[g.name] || `am Haus im ${g.name}`
    g.more = g.street !== g.name && g.street ? g.street : g.yard ? 'Hof' : ''
  }
  return use.sort((a, b) => a.db - b.db).map((g, i) => Object.assign(g, { i }))
}

/** How high the water reaches on a grown-up. */
export const body = cm => cm < 15 ? 'knöchelhoch' : cm < 35 ? 'wadenhoch' : cm < 60 ? 'kniehoch' : cm < 85 ? 'oberschenkelhoch' : cm < 110 ? 'hüfthoch' : cm < 150 ? 'brusthoch' : cm < 180 ? 'bis zum Kopf' : 'über Kopfhöhe'

/** Headline, line below and question for the owner. */
export function answer(list, fire, pond) {
  if (!list.length) return ['Zu diesem Haus gibt es keine Zahlen.', '', '']
  const worst = list.at(-1), team = fire > 1 ? `In diesem Block war die Feuerwehr nach Regen schon ${fire} Mal.` : fire ? "In diesem Block war die Feuerwehr nach Regen schon einmal." : ''
  if (worst.db < DRY) return ['Am Haus bleibt es fast trocken.', pond ? `Der tiefste Punkt in der Nähe ist etwa ${pond.far} Meter entfernt.` : 'Auch in der Nähe sammelt sich kaum Wasser.', '']
  return [`${cap(worst.at)} steht das Wasser ${body(worst.db)}.`, team || (worst.db < 30 ? 'Das reicht für Lichtschächte und Kellerfenster.' : 'Das reicht für Kellerfenster und Türen.'), 'War der Keller schon einmal nass?']
}
