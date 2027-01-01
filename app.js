// Connects the search, the article and the model: the chapter that is being read changes the street.
import { Scene, centre } from './szene.js'
import { around, city, lanes, measure, numbers, relief, streets, tables, tile } from './daten.js'
import { BAUM, chapters, way } from './themen.js'
import { rund } from './grafik.js'
import { cover, enter, opening, pause, slide, typing } from './buehne.js'

const $ = id => document.getElementById(id), START = 'Schönhauser Allee 141', DISTRICT = '', wide = matchMedia('(min-width: 700px)'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const make = (tag, text) => { const e = document.createElement(tag); e.textContent = text ?? ''; return e }, html = (tag, cls, text) => { const e = make(tag); e.className = cls; e.innerHTML = text; return e }
let house, name = '', page, now = 'oben', count = 0, signs = [], near, kept = null, land

// without 3D graphics the article still works
let scene
try { scene = new Scene($('bild'), { frame: place, rain: () => {}, tap: (h, at) => tapped(h, at), touch: () => {}, night: on => document.body.classList.toggle('nacht', !!on), jahr: y => { const e = $('jahr'); if (y === null) e.classList.remove('an'); else { e.textContent = y; e.classList.add('an') } }, summer: k => { document.documentElement.style.setProperty('--warm', k) } }) } catch (e) { console.error(e); scene = new Proxy({}, { get: () => () => null }) }
const ready = scene.load()

const go = (h, n, opts) => build(h, n, centre(h), opts)
async function build(h, n, spot, { first = false, back = false } = {}) {
  if (first && !back && count) return // somebody was faster than the start
  const me = ++count, begun = document.body.classList.contains('start'), [a, map, T, open] = await Promise.all([around(...spot, 150), relief(...spot, 136), tables(), first || begun || !house ? null : cover(number(n))]); await ready; if (me !== count) return open?.()
  document.body.classList.toggle('start', first); if (first) typing($('adresse'), IDEAS.map(i => i[0])); frame()
  stop1(); house = h; name = n; near = a; near.map = map; if (large) { large = false; document.body.classList.remove('gross') } scene.wide = false; scene.hands?.(false); $('adresse').value = first ? '' : n; $('leer').hidden = first
  if (h) { h.at = spot; measure(h, map.depth); h.baeume = a.trees.filter(t => Math.hypot(t[0] - spot[0], t[1] - spot[1]) <= 100) } page = h && chapters(h, T, n.replace(/ \d+\s*[a-zA-Z]?$/, ''))
  if (!back) try { history[first ? 'replaceState' : 'pushState'](null, '', first ? '#' : `#${encodeURIComponent(n)}`) } catch {}
  document.title = `${n}, Hausnummer`; write(T, first)
  const worst = h && h.sides.reduce((a, b) => b.db > a.db ? b : a); scene.genus = i => T.neu.gattung[i]; scene.show(h, near, map, spot, worst, list()[0]?.jahre ?? list().find(c => c.jahre)?.jahre); scene.view(); scene.pose = { up: .72, reach: scene.cut?.value }; scene.tall.value = 1; const deg = page?.list[0].shot.deg, turn = scene.turn = deg === undefined ? scene.turn0 : Math.PI - deg * Math.PI / 180 + .45; scene.turn = turn - .9; scene.look(0); scene.turn = turn; if (first) { scene.rise.value = 0; scene.sprout.value = 1e3; scene.moves = scene.moves?.filter(m => m.tag !== 'rise') } else scene.build(); scene.look(2300); open?.()
  $('nadel').textContent = number(n); $('nadel').hidden = !h; view('oben')
}
const number = n => n.match(/\d+\s*[a-zA-Z]?$/)?.[0] ?? n

/** One view for each topic: a sentence, up to three numbers, and everything else behind one button. */
let T, first
const list = () => page?.list ?? [], numbers3 = l => { const ul = make('ul'); ul.className = 'zahlen'; ul.append(...l.map(([k, v, more, id, o, tu]) => { const li = make('li'), box = id ? make('a') : tu ? make('button') : li; if (tu) { li.append(box); box.type = 'button'; box.ariaPressed = tu === 'tag'; box.onclick = () => { for (const b of ul.querySelectorAll('button')) b.ariaPressed = b === box; const c = list().find(c => c.id === now), d = tu === 'nacht' ? { ...c, ...c.nachts } : c; const h2 = $('inhalt').querySelector('h2'); h2.textContent = d.kurz; for (const l of ul.children) l.classList.remove('punkt'); enter({ querySelector: q => q.endsWith('h2') ? h2 : null }); show(d) } } if (id) { box.href = `#${id}`; box.dataset.zu = id; li.append(box) } box.innerHTML = rund(v, o); box.append(make('small', k)); return li })); return ul }
const ALIAS = { gruen: 'umgebung', wege: 'umgebung', heizung: 'haus', eigentum: 'boden' }, topics = () => ['oben', ...list().map(c => c.id)]
function write(tables, isFirst) {
  T = tables; first = isFirst
  $('themen').replaceChildren(...(house ? topics() : []).map(id => { const a = make('a'), n = list().find(c => c.id === id)?.name ?? 'Überblick'; a.dataset.zu = id; a.href = `#${id}`; a.title = n; a.setAttribute('aria-label', n); a.append(make('i')); return a }))
}
/** What is seen of a topic without opening it; without a topic it is the house itself. */
function sheet(c) {
  if (c) { const sub = make('p', c.name); sub.className = 'thema'; const h = make('h2', c.kurz); if (c.kurz.length > 46) h.className = 'lang'; return [sub, h, numbers3(c.werte)] }
  const h1 = make('h1'), plate = make('span', number(name)), [part] = T.ort[house.f.ort]; plate.className = 'nr'; const t = make('span', name.replace(/ \d+\s*[a-zA-Z]?$/, '')); t.append(make('small', `${house.f.plz + 10000} ${part}`)); h1.append(plate, t); h1.setAttribute('aria-label', name); return [h1, numbers3(page.glance)]
}
function view(id, side = 0) {
  $('inhalt').style.cssText = ''; id = ALIAS[id] ?? id; const c = list().find(c => c.id === id) ?? list().find(c => c.tab === id), box = $('inhalt'), more = make('div'); now = c?.id ?? 'oben'; open3(false)
  for (const a of $('themen').children) { a.firstChild.getAnimations().forEach(m => m.cancel()); a.dataset.zu === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current') }
  more.id = 'mehr'; more.hidden = true
  if (!house) { box.replaceChildren(make('h1', name), html('p', 'lage', 'Hier steht kein Wohnhaus. Tipp im Modell auf ein Haus.')); $('knopf').hidden = $('rund').hidden = true; return show() }
  if (!c) {
    const row = make('div'); row.className = 'reihe'; const share = button('Teilen', () => send(share)); row.append(button('Vergleichen', () => { kept = { name, page, house }; $('adresse').value = ''; $('leer').hidden = true; $('adresse').placeholder = `Mit ${name} vergleichen`; $('adresse').focus() }), share)
    const ask = make('ul'); ask.className = 'fragen'; ask.append(...page.ask.map(t => make('li', t))); const two = kept && kept.name !== name
    more.append(...(two ? [compare()] : []), row, make('h2', 'Frag bei der Besichtigung'), ask, html('p', 'klein', 'Hausnummer nutzt offene Daten der Stadt. Vieles ist berechnet und ersetzt keine Besichtigung. Kein Angebot der Stadt Berlin. Dächer, Höhen und Bäume sind echt, Alles steht im echten Maßstab, auch Hügel und Menschen. Die Sonne steht wie am 21. Juni. Farben, Fenster, Autos und Menschen sind nur Dekoration. Daten dafür: <a href="https://daten.berlin.de/datensaetze/3d-gebaudemodelle-im-level-of-detail-2-lod-2-3c7c49af">Dächer</a>, <a href="https://daten.berlin.de/datensaetze/gebaudehohen-umweltatlas-wfs-d918088d">Gebäudehöhen</a>, <a href="https://daten.berlin.de/datensaetze/atkis-dgm-digitales-gelandemodell-fa02f9e1">Gelände</a>, <a href="https://daten.berlin.de/datensaetze/baumbestand-berlin-wfs-48ad3a23">Bäume</a>, <a href="https://daten.berlin.de/datensaetze/offentliche-beleuchtung-wfs-77fc5415">Straßenlampen</a>, <a href="https://daten.berlin.de/datensaetze/adressen-berlin-wfs-634ab8ba">Adressen</a>.'), html('p', 'klein', 'Gemacht von Yann Klees für den Open-Data-Ideenwettbewerb Berlin 2026/27. <a href="https://github.com/YannKleees/hausnummer">Code, alle Datenquellen und Methode</a>. Texte und Bilder: CC BY 4.0. Programm: MIT.'))
    box.replaceChildren(...sheet(null), more); if (!side) enter(box, 420); $('hinweis').hidden = knows
  } else {
    if (c.satz2) more.append(make('p', c.satz2)); if (c.bild) more.append(html('div', 'grafik', c.bild))
    if (c.hear) more.append(button('Unterschied hören', () => hear(...c.hear))); if (c.rain) more.append(button('Noch einmal regnen lassen', () => { scene.wet = scene.goal = 0; scene.open(); open3(false) }))
    if (c.rows.length) { const dl = make('dl'); for (const [k, v, x] of c.rows) { const d = make('div'); d.append(make('dt', k), make('dd', v)); if (x) d.append(html('small', '', x)); dl.append(d) } more.append(dl) }
    if (c.tipp) more.append(html('p', '', c.tipp)); more.append(html('p', 'klein', `Stand und Genauigkeit: ${c.gilt}. ${c.quelle}`))
    box.replaceChildren(...sheet(c), more); if (!side) enter(box, 120); $('hinweis').hidden = true
  }
  $('knopf').hidden = false; $('rund').hidden = !!c && !tour; $('blatt').scrollTop = 0; if (!c && kept && kept.name !== name) open3(true); if (!quiet1) show(c); title()
}
/** Opens or closes the part behind the button. */
function open3(on) { $('blatt').classList.toggle('auf', on); $('knopf').textContent = on ? 'Weniger' : 'Mehr'; $('knopf').setAttribute('aria-expanded', on); if ($('mehr')) $('mehr').hidden = !on; if (on) halt(); if (!on) $('blatt').scrollTop = 0 }
$('knopf').onclick = () => open3($('mehr').hidden)
const button = (text, act) => { const b = make('button', text); b.type = 'button'; b.className = 'knopf'; b.onclick = act; return b }

/** Two addresses side by side; almost equal values are marked as such. */
function compare() {
  const box = make('div'), a = kept, facts = page.facts.map(([k, v, show, step, up]) => { const o = a.page.facts.find(r => r[0] === k); return o && [k, o[1], v, show, step, up] }).filter(Boolean); box.className = 'vergleich'; box.append(make('h2', `Verglichen mit ${a.name}`))
  const t = make('table'), line = (k, x, y, win) => { const r = make('tr'), n = make('th', k); n.scope = 'row'; const p = make('td', x), q = make('td', y); if (win) (win < 0 ? p : q).className = 'besser'; r.append(n, p, q); return r }
  const headRow = make('tr'); for (const n of ['', a.name, name]) { const th = make('th', n); if (n) th.scope = 'col'; headRow.append(th) } t.append(headRow)
  for (const [k, x, y, show, step, up] of facts) t.append(line(k, show(x), show(y), Math.abs(x - y) <= step ? 0 : x < y === !up ? -1 : 1)); page.words.forEach(([k, v], i) => t.append(line(k, a.page.words[i][1], v)))
  const row = make('div'); row.className = 'reihe'; row.append(button(`Zu ${a.name}`, () => { const back = { name, page, house }; kept = null; go(a.house, a.name).then(() => { kept = back }) }), button('Beenden', () => { kept = null; $('adresse').placeholder = 'Straße und Hausnummer'; view('oben') }))
  box.append(t, html('p', 'klein', 'Gelb ist der bessere Wert. Kleine Unterschiede sind nicht markiert.'), row); return box
}
async function send(b) {
  const text = [`${name}, Berlin`, ...page.top.map(t => t.text), '', 'Fragen für die Besichtigung:', ...page.ask.map(t => `• ${t}`)].join('\n'), url = location.origin.includes('claude') ? '' : location.href
  try { if (navigator.share) return await navigator.share({ title: `${name}, Hausnummer`, text, ...(url && { url }) }) } catch (e) { if (e.name === 'AbortError') return }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); b.textContent = 'Text kopiert' } catch { const t = make('textarea'); t.value = `${text}\n${url}`; t.rows = 8; t.className = 'kopie'; b.parentNode.after(t); t.select() }
}
/** Two seconds of the loud side, two seconds of the quiet one. */
function hear(loud, quiet) {
  const a = new AudioContext(), n = a.sampleRate * 4.4, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < n; i++) d[i] = (q = q * .98 + (Math.random() * 2 - 1) * .02) * 3
  const s = a.createBufferSource(), g = a.createGain(), t = a.currentTime; s.buffer = b; s.connect(g).connect(a.destination); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.6, t + .15); g.gain.setTargetAtTime(.6 * 10 ** ((quiet - loud) / 20), t + 2.2, .06); s.start(); s.onended = () => a.close()
}
addEventListener('click', e => { const a = e.target.closest?.('[data-zu]'); if (!a) return; e.preventDefault(); if (large) fold(); stop1(); view(a.dataset.zu) })
// swiping left or right, anywhere on the picture, goes to the next topic; text and city follow the finger
let drag, swiped = 0; const down = new Set(), swipes = () => house && !moving && !large && !document.body.classList.contains('start') && !$('blatt').classList.contains('auf')
/** The topic before or after the present one, ready beside the page. */
let beside = null
const gap = () => $('inhalt').offsetWidth + 40
function prepare(way) {
  const l = topics(), i = l.indexOf(now) + way, id = i < 0 ? null : l[i % l.length]; if (beside?.id === id && beside?.way === way) return beside; beside?.box.remove(); if (id === null) return beside = null
  const box = make('div'); box.className = 'inhalt'; box.ariaHidden = true; box.inert = true; box.append(...sheet(list().find(c => c.id === id))); box.style.cssText = `top:${$('inhalt').offsetTop}px;transform:translateX(${way * gap()}px)`; $('blatt').append(box); return beside = { id, way, box }
}
/** One topic on or back; after the last one comes the first again. */
let moving = false, turnId = 0
/** Something else was chosen: the pages that still move are taken away. */
function stop1() { turnId++; moving = false; beside = null; for (const b of document.querySelectorAll('.inhalt')) b.remove(); $('inhalt').getAnimations().forEach(a => a.cancel()) }
async function step(way, from = 0, id) {
  if (moving) return; const b = id ? (beside?.box.remove(), beside = null, { id, way, box: null }) : prepare(way); if (!b) { scene.lean?.(); return spring(from) } learnt(); moving = true; const me = ++turnId; if (id) { const box = make('div'); box.className = 'inhalt'; box.append(...sheet(list().find(c => c.id === id))); box.style.top = `${$('inhalt').offsetTop}px`; $('blatt').append(box); b.box = box }
  const l = topics(), a = $('themen').children[l.indexOf(now)], z = $('themen').children[l.indexOf(b.id)]; if (a && z && Math.abs(l.indexOf(now) - l.indexOf(b.id)) === 1) { const d = z.offsetLeft - a.offsetLeft; a.firstChild.animate([{ transform: 'none' }, { transform: `translateX(${d}px)` }], { duration: calm ? 1 : 420, easing: 'cubic-bezier(.22,1.18,.36,1)', fill: 'forwards' }) }
  scene.lean?.(); scene.swing?.(-way); const c = list().find(c => c.id === b.id); now = b.id; show(c); await slide($('inhalt'), b.box, from, -way * gap(), way * gap()); if (me !== turnId) return b.box.remove(); moving = false; beside = null; $('inhalt').style.cssText = ''; quiet1 = true; view(b.id, way); quiet1 = false; b.box.remove()
}
let quiet1 = false
const spring = x => { $('inhalt').style.cssText = ''; if (x) { const g = gap(), b = beside; $('inhalt').animate([{ transform: `translateX(${x}px)` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,1.3,.4,1)' }); b?.box.animate([{ transform: `translateX(${x + b.way * g}px)` }, { transform: `translateX(${b.way * g}px)` }], { duration: 460, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'forwards' }).finished.then(() => { b.box.remove(); if (beside === b) beside = null }) } }
addEventListener('pointerdown', e => { down.add(e.pointerId); drag = down.size === 1 && e.button === 0 && swipes() && !e.target.closest('#suche,#rund,#knopf') ? { x: e.clientX, y: e.clientY, t: e.timeStamp, d: 0, id: e.pointerId } : null })
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return; const x = e.clientX - drag.x, y = e.clientY - drag.y; if (!drag.on) { if (Math.abs(y) > 14 && Math.abs(y) > Math.abs(x)) { drag = null; return } if (Math.abs(x) < 9) return; drag.on = true }
  const edge = x > 0 && now === 'oben'; drag.d = edge ? x * .25 : x; $('inhalt').style.transform = `translateX(${drag.d}px)`; { const b = prepare(x < 0 ? 1 : -1); if (b) b.box.style.transform = `translateX(${drag.d + b.way * gap()}px)` } scene.lean?.(Math.max(-.5, Math.min(.5, drag.d / innerWidth * (wide.matches ? 1.6 : .9))))
})
const lift = e => { down.delete(e.pointerId); const g = drag; if (!g || g.id !== e.pointerId) return; drag = null; if (!g.on) return; swiped = performance.now(); const fast = Math.abs(g.d) / Math.max(1, e.timeStamp - g.t) > .35 && Math.abs(g.d) > 24; if (e.type === 'pointerup' && (fast || Math.abs(g.d) > Math.min(90, innerWidth * .2))) step(g.d < 0 ? 1 : -1, g.d); else { scene.lean?.(); spring(g.d) } }
addEventListener('pointerup', lift); addEventListener('pointercancel', lift)
addEventListener('click', e => { if (performance.now() - swiped < 80) { e.preventDefault(); e.stopPropagation() } }, true)
let roll = 0, rest = 0
addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !swipes()) return; e.preventDefault(); e.stopPropagation(); const t = performance.now(); if (t < rest) return; roll += e.deltaX; if (Math.abs(roll) > 60) { halt(); step(Math.sign(roll)); roll = 0; rest = t + 750 } }, { passive: false, capture: true })
addEventListener('keydown', e => { if (large) { if (e.key === 'Escape') fold(); else if (e.key === 'ArrowRight') turn1(1); else if (e.key === 'ArrowLeft') turn1(-1); else if (e.key === '+') scene.zoom(.62); else if (e.key === '-') scene.zoom(1.6); return } if (swipes() && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target !== $('adresse')) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1) } })
for (const [id, way] of [['vor', 1], ['zurueck', -1]]) $(id).onclick = () => step(way)
/** The hint goes away for good once somebody has swiped. */
let knows = false; try { knows = !!localStorage.getItem('gewischt') } catch {}
function learnt() { if (knows) return; knows = true; $('hinweis').hidden = true; try { localStorage.setItem('gewischt', 1) } catch {} }

const vec = t => scene.house3(t.x, t.y + t.s[1] / 2, t.z)
/** The model over the whole screen: turn, move, zoom, tap a house, go on to the next topic. */
let large = false, chosen = null, ended = -1e9
const title = () => { const c = list().find(c => c.id === now); $('gross').querySelector('b').textContent = c?.kurz ?? name; $('gross').querySelector('small').textContent = c?.name ?? 'Überblick' }
async function grow() {
  if (large || !page || moving) return; large = true; halt(); const c = list().find(c => c.id === now); document.body.classList.add('gross'); title(); scene.hands(true); frame(); pick1(null)
  if (c?.region) { scene.signs = []; show(c) } else { const from = scene.cut.value; scene.wide = true; raise(); show(c); scene.unfold(from) }
  try { history.pushState('gross', '', location.hash) } catch {} $('zu').focus({ preventScroll: true })
}
/** Builds the model again in its other size. */
function raise() { const worst = house.sides.reduce((a, b) => b.db > a.db ? b : a), turn = scene.turn, pos = scene.cam.position.clone(), aim = scene.o.target.clone(); scene.show(house, near, near.map, house.at, worst, list().find(c => c.jahre)?.jahre); scene.turn = turn; scene.cam.position.copy(pos); scene.o.target.copy(aim); scene.pose = { up: 0, reach: 0 } }
function fold(back) { if (!large) return; large = false; pick1(null); document.body.classList.remove('gross'); scene.hands(false); frame(); const c = list().find(c => c.id === now); if (scene.wide) { scene.wide = false; raise(); scene.rise.value = scene.sprout.value = 1e3 } view(now, 1); if (!back && history.state === 'gross') history.back() }
/** In the small picture a tap opens the large one; there it names the house. */
function tapped(h, at) { if (document.body.classList.contains('start')) return; if (!large) return performance.now() - ended < 700 ? null : grow(); if (scene.map) return; pick1(h && !(h.key === house.key && h.id === house.id) ? h : null, at) }
function pick1(h, at) { chosen = h; const e = $('wahl'); e.hidden = !h; if (h) { e.firstChild.textContent = h.adr; const [x, y] = centre(h); chosen.pin = scene.house3(x - scene.c[0], scene.y(x - scene.c[0], scene.c[1] - y) + Math.max(4, h.top ?? h.z), scene.c[1] - y) } scene.wake?.() }
$('wahl').onclick = () => { const h = chosen; fold(); go(h, h.adr) }
$('lupe').onclick = () => grow(); $('zu').onclick = () => fold(); $('plus').onclick = () => scene.zoom(.62); $('minus').onclick = () => scene.zoom(1.6); $('norden').onclick = () => { scene.turn = 0; scene.held = false; scene.look(900) }
$('weiter').onclick = () => turn1(1); $('davor').onclick = () => turn1(-1)
function turn1(way) { const l = topics(), c0 = list().find(c => c.id === now), id = l[(l.indexOf(now) + way + l.length) % l.length], c = list().find(c => c.id === id); now = id; pick1(null); if (!c?.region && !scene.wide) { scene.region(land, {}); scene.wide = true; raise() } view(id, way); scene.hands(true); title() }
/** Scale bar and compass follow the camera. */
function gauge1() { if (!large) return; const m = scene.scale * 110, n = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].findLast(v => v <= m) ?? 1; $('mass').style.width = `${n / scene.scale}px`; $('mass').textContent = way(n).replace('10 m', n < 10 ? `${n} m` : '10 m'); $('norden').firstChild.style.transform = `rotate(${scene.north}rad)`; if (chosen) { const [x, y] = scene.px(chosen.pin.clone()); const a = $('wahl').offsetWidth / 2 + 8; $('wahl').style.transform = `translate(${Math.max(a, Math.min(scene.box.width - a, x))}px, ${y - 14}px) translate(-50%, -100%)` } }
async function show(c) {
  const me = now; if (c?.region) land ??= { ...await city(), rad: await lanes() }; if (me !== now) return; scene.auf?.clear()
  for (const s of signs) s.e.remove(); signs = []; $('schilder').style.cssText = 'transition:none;opacity:0'; scene.job?.(1, () => {}, () => { $('schilder').style.cssText = '' }, 'schilder', !c ? 1500 : { boden: 3600, baeume: 3400, haus: 3300, regen: 5200, sonne: 5200 }[c.id] ?? 900)
  scene.paint(c?.color ?? ((h, w, own) => own ? '#ffc21a' : null), !!c?.dach, c ? c.natur ?? 0 : 1); scene.quiet(); if (c?.klang) scene.sound(near.houses, near.streets, c.klang); else scene.plate(c?.ground ? near.areas.map(a => [a.rings, c.ground(a), c.rand?.(a)]) : [], c?.weich); if (c?.staub) scene.air(near.houses, c.staub); scene.night(c?.night ? 1 : 0); scene.summer?.(c?.sommer ? 1 : 0); scene.lower?.(c?.flat ?? 1);
  $('nadel').hidden = !house || !(c?.region || c?.night || c?.wert); const here = ([x, y]) => [x - scene.c[0], scene.c[1] - y], id = c?.nachts && c.night ? 'nacht' : c?.id, auf = scene.auf; let extra = null
  if (id === 'laerm') auf?.laerm(); else if (id === 'miete') auf?.miete(); else if (id === 'haus') auf?.haus(); else if (id === 'baeume') auf?.baeume(c.arten, BAUM); else if (id === 'regen') auf?.regen(); else if (id === 'sonne') auf?.sonne(near.houses, r => r.map(here)); else if (id === 'boden' && c.wert) extra = auf?.boden(c.wert, () => {})
  c?.rain ? scene.open() : scene.dry(); scene.region(land, c?.region ? large ? { ...c.region, places: c.mehr ?? c.region.places } : c.region : {}); scene.shot(c?.region ? { up: 1.3, reach: c.region.reach * 1.16 } : c?.shot ?? { deg: page?.list[0].shot.deg, up: .72 }); if (id === 'hitze' || id === 'sonne') auf?.sun(false, id === 'sonne'); else if (id === 'nacht') auf?.sun(true)
  const marks = extra ? extra.map(s => ({ ...s, sign: `${s.sign}: ${s.far0.toLocaleString('de-DE')} €` })) : c?.arten ? c.arten.map((k, i) => { const l = scene.deko.crowns.flat().filter(t => t.kind === k).sort((p, q) => Math.abs(Math.hypot(p.x, p.z) - 30) - Math.abs(Math.hypot(q.x, q.z) - 30))[0]; return l && { sign: c.name4(k), col: BAUM[i], at: scene.px && vec(l) } }).filter(Boolean) : c?.region ? scene.signs : c?.tag ? scene.fields?.(near.areas, c.tag, c.rand ?? c.ground) : c?.sagt ? scene.names?.(near.houses, c.sagt, c.punkt ?? c.color) : (c?.sides ?? []).filter(s => s.spot).map(s => ({ ...s, at: scene.spot(s.spot) }))
  signs = (marks ?? []).map(s => { const e = make('div', s.ring ? way(s.ring) : s.sign); e.className = s.ring ? 'ring' : 'schild'; if (s.col) { const i = make('i'); i.style.background = s.col; e.prepend(i); e.classList.add('marke') } if (s.far) e.append(make('span', way(s.far))); $('schilder').append(e); return { ...s, e } })
}
addEventListener('resize', () => { frame(); scene.look?.(0) })
/** The part of the canvas that stays free of search and scale. */
const side = () => !large && wide.matches && !document.body.classList.contains('start') ? innerWidth * .46 : 0
const frame = () => { const w = $('modell').clientWidth, h = $('modell').clientHeight; if (large) return scene.area?.(0, 64, w, h - 96); const s = document.body.classList.contains('start'); scene.area?.(side(), wide.matches ? s ? h * .44 : 40 : s ? h * .4 : 64, w - (side() ? w * .02 : 0), s ? h * (wide.matches ? 1.3 : 1.02) : h - (wide.matches ? 20 : 322)) }

/** Keeps pin and signs over their places, without covering each other. */
function place() {
  gauge1()
  const { width: w, height: h } = scene.box, top = wide.matches ? 76 : 68, left = side() || 6, taken = large ? [{ u: w - 40, v: 126, a: 34, b: 126 }, { u: w - 40, v: h - 100, a: 34, b: 110 }, { u: w / 2, v: h, a: 270, b: 100 }] : [], put = (e, x, y, fix, weak) => {
    if (large) { const out = x < 8 || x > w - 8 || y < 30 || y > h - 90; e.style.visibility = out ? 'hidden' : ''; if (out) return }
    const a = e.offsetWidth / 2, b = e.offsetHeight; let u = Math.max(a + left, Math.min(w - a - 6, x)), v = Math.max(b + top, Math.min(h - (wide.matches || large ? 100 : 328), y))
    let room = fix; if (!fix) for (const [p, q] of [[0, 0], [0, b + 20], [a + 14, b / 2 + 10], [-a - 14, b / 2 + 10], [a + 14, -8], [-a - 14, -8], [a + 14, b + 28], [-a - 14, b + 28], [0, b * 2 + 28], [0, -b - 8]]) { const s = Math.max(a + left, Math.min(w - a - 6, x + p)), t = Math.max(b + top, Math.min(h - (wide.matches || large ? 100 : 328), y + q)); if (!taken.some(o => Math.abs(o.u - s) < o.a + a + 4 && t > o.v - o.b - 3 && t - b < o.v + 3)) { u = s; v = t; room = true; break } }
    if (large && !room && !weak) { e.style.visibility = 'hidden'; return }
    if (weak) { const busy = taken.some(o => Math.abs(o.u - x) < o.a + a + 2 && y > o.v - o.b - 2 && y - b < o.v + 2); e.style.visibility = busy ? 'hidden' : ''; if (busy) return; u = x; v = y }
    taken.push({ u, v, a, b }); e.style.transform = `translate(${u}px, ${v}px) translate(-50%, -100%)`
  }
  if (!$('nadel').hidden) { const [x, y] = scene.pinPx(); put($('nadel'), x, y - 14, true) }
  for (const s of signs) { const [x, y] = scene.px(s.at.clone()); put(s.e, x, y - (s.ring ? -9 : 10), false, s.ring) }
}

// search
const clean = t => t.toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/str(\.|(?=\s|\d|$))/g, 'strasse').replace(/[^a-z0-9]/g, '')
let miss = '', all, found = [], pick = -1, asked = 0, moved = false
async function find(q) {
  all ??= (await streets()).map(([name, part], id) => ({ name, part, id, key: clean(name) }))
  q = q.split(',')[0].trim(); miss = ''
  const m = !all.some(o => o.key.startsWith(clean(q))) && q.match(/^(.*\D)\s*(\d+)\s*([a-zA-Z]?)$/), word = clean(m ? m[1] : q), nr = m ? m[2] + m[3].toUpperCase() : ''
  if (word.length < 2) return []
  const s = all.filter(o => o.key.startsWith(word)).sort((a, b) => a.key.length - b.key.length); if (s.length < 6) s.push(...all.filter(o => !o.key.startsWith(word) && o.key.includes(word)))
  if (!s.length) { miss = 'Diese Straße finden wir in Berlin nicht.'; return [] }
  if (!nr && s[0].key !== word) return s.slice(0, 8).map(o => ({ text: o.name, part: o.part, street: o }))
  const same = s.filter(o => o.key === s[0].key), out = []
  for (const o of nr && same[0].key !== word ? s.slice(0, 5) : same) for (const r of await numbers(o.id)) if (!nr || r[0].toUpperCase().startsWith(nr)) out.push({ text: `${o.name} ${r[0]}`, part: o.part, at: r, exact: r[0].toUpperCase() === nr })
  const l = out.sort((a, b) => !!b.exact - !!a.exact).slice(0, 40); if (l.length) return l
  miss = `Nummer ${nr} gibt es dort nicht.`; const near = r => Math.abs(parseInt(r[0]) - parseInt(nr)), o = same[0]
  return [...await numbers(o.id)].sort((a, b) => near(a) - near(b)).slice(0, 6).map(r => ({ text: `${o.name} ${r[0]}`, part: o.part, at: r }))
}
function draw() {
  const box = $('liste'), none = miss && document.activeElement === $('adresse'); $('meldung').textContent = none ? miss : ''; box.hidden = !found.length; $('adresse').setAttribute('aria-expanded', !box.hidden)
  box.replaceChildren(...found.map((h, i) => { const li = make('li', h.text); li.id = `v${i}`; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', i === pick); if (h.part) li.append(make('small', h.part)); li.onpointerdown = e => e.preventDefault(); li.onclick = () => take(h); return li }))
  pick >= 0 ? $('adresse').setAttribute('aria-activedescendant', `v${pick}`) : $('adresse').removeAttribute('aria-activedescendant')
  $(`v${pick}`)?.scrollIntoView({ block: 'nearest' })
}
/** Before anybody types: three houses that are worth a look and one by chance. */
const IDEAS = [['Karl-Marx-Allee 90', 'Großer Wohnblock'], ['Malchower Weg 12', 'Kleines Haus'], ['Schönhauser Allee 141', 'Altbau']]
const ideas = () => [{ text: 'Zufälliges Haus', part: 'Überrasch mich', find: chance }, ...IDEAS.map(([text, part]) => ({ text, part, find: async () => (await find(text)).find(h => h.exact) }))]
async function chance() { await find('a'); for (let i = 0; i < 40; i++) { const o = all[Math.floor(Math.random() * all.length)], l = (await numbers(o.id)).filter(r => r[2] >= 0); if (l.length) { const r = l[Math.floor(Math.random() * l.length)]; return { text: `${o.name} ${r[0]}`, at: r } } } }
async function type() { moved = false; const me = ++asked, r = $('adresse').value.trim() ? await find($('adresse').value) : ideas(); $('leer').hidden = !$('adresse').value; if (me === asked) { found = r; pick = r.length ? 0 : -1; draw() } }
async function take(h) {
  if (h.find) { found = []; draw(); h = await h.find(); if (!h) return }
  if (h.street) { $('adresse').value = `${h.street.name} `; const me = ++asked, r = (await numbers(h.street.id)).slice(0, 400); if (me !== asked) return; found = r.map(a => ({ text: `${h.street.name} ${a[0]}`, at: a })); pick = 0; return draw() }
  found = []; miss = ''; asked++; draw(); $('adresse').value = h.text; $('leer').hidden = false; $('adresse').blur(); await open(h.at, h.text)
}
async function open([, key, id, x, y], name, opts) {
  const h = id >= 0 && (await tile(key)).houses[id]; return h && h.sides.length ? go(h, name, opts) : build(null, name, [x, y], opts)
}
$('adresse').addEventListener('input', type); $('adresse').addEventListener('focus', () => { $('adresse').select(); streets(); if (!$('adresse').value) type() })
$('adresse').addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== $('adresse')) { found = []; miss = ''; draw() } }, 150))
$('adresse').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (found.length) { moved = true; pick = (pick + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; draw() } }
  if (e.key === 'Escape') { found = []; miss = ''; draw() }
})
$('suche').addEventListener('submit', async e => { e.preventDefault(); if (!moved) await type(); moved = false; if (found[pick]) take(found[pick]) })
$('leer').onclick = () => { $('adresse').value = ''; $('leer').hidden = true; found = []; miss = ''; draw(); $('adresse').focus(); type() }

async function begin(back) {
  const q = decodeURIComponent(location.hash.slice(1)) 
  try { if (q) { const l = await find(q), h = l.find(o => o.exact); if (h) return h.text === name ? null : open(h.at, h.text, { back: true }) } } catch (e) { console.error(e) }
  if (back && q) return; const h = (await find(START)).find(h => h.part === DISTRICT); await open(h.at, h.text, { first: true, back })
}
addEventListener('popstate', () => { if (large) return fold(true); begin(true) }); frame(); $('zufall').onclick = () => take(ideas()[0])
/** Tour: the topics play one after the other like a film, for the house on the screen. Any touch stops it. */
const TOUR = [['laerm', 5200], ['regen', 7600], ['hitze', 5200], ['nacht', 5000], ['miete', 4600], ['boden', 6400], ['haus', 6000], ['sonne', 5600], ['baeume', 6200], ['umgebung', 5000]]; let tour = 0
function halt() { if (!tour) return; tour = 0; $('rund').classList.remove('an'); $('rund').firstChild.data = 'Rundgang'; for (const i of $('themen').querySelectorAll('i')) i.getAnimations().forEach(a => a.cancel()); document.body.classList.remove('tour') }
async function guide() {
  const me = tour = Math.random(), b = $('rund'); b.classList.add('an'); b.firstChild.data = 'Stopp'; document.body.classList.add('tour')
  for (const [id, ms] of TOUR) { if (id === 'nacht') $('inhalt').querySelector('.zahlen li:last-child button')?.click(); else if (list().some(c => c.id === id)) { if (now !== id) await step(1, 0, id); if (tour !== me) return } else continue; $('themen').querySelector('[aria-current] i')?.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], ms); await pause(ms); if (tour !== me) return }
  halt(); view('oben')
}
$('rund').onclick = () => { if (tour) halt(); else guide() }
addEventListener('pointerdown', e => { if (!e.target.closest?.('#rund')) { if (tour) ended = performance.now(); halt() } }); addEventListener('keydown', e => { if (e.target.id !== 'rund') halt() })
// the opening plays once for each visitor, and never over a link to a house
let seen = true; try { seen = !!localStorage.getItem('hausnummer'); localStorage.setItem('hausnummer', 1) } catch { seen = false }
if (!location.hash.slice(1) && !seen && !calm) opening(141)
begin().catch(e => { console.error(e); $('inhalt').replaceChildren(make('h1', 'Das hat nicht geklappt. Lade die Seite neu.')) })
window.probe = { scene, state: () => ({ house, page, now }) }
