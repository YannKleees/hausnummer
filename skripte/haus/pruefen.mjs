// Writes the article of many random houses and looks for gaps.
import fs from 'fs'
globalThis.fetch = async f => new Response(fs.readFileSync(`../../docs/${f}`)); globalThis.document = {}
const { tile, tables, relief, measure } = await import('../../docs/daten.js'), { chapters } = await import('../../docs/themen.js'), T = await tables()
const keys = JSON.parse(fs.readFileSync('../../docs/data/kacheln.json')), N = +process.argv[2]; let bad = 0; const say = {}, tops = {}, out = []
for (let i = 0; i < N; i++) {
  const key = keys[Math.floor(Math.random() * keys.length)], hs = (await tile(key)).houses, h = hs[Math.floor(Math.random() * hs.length)]; if (!h?.sides.length) continue
  const x = h.rings[0].map(p => p[0]), y = h.rings[0].map(p => p[1]); h.at = [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; if (i < 60) { const a = (await tile(key)).trees.filter(t => Math.hypot(t[0] - h.at[0], t[1] - h.at[1]) <= 100); h.baeume = a } if (i < 60) measure(h, (await relief(...h.at, 136)).depth)
  const p = chapters(h, T, h.adr.replace(/ \d+\s*[a-zA-Z]?$/, '')), t = JSON.stringify(p, (k, v) => ['spot', 'sides', 'region'].includes(k) ? 0 : v); for (const c of p.list) (say[c.id] ??= {})[c.satz.replace(/[\d,]+/g, 'N')] = ((say[c.id][c.satz.replace(/[\d,]+/g, 'N')]) ?? 0) + 1
  for (const s of p.top) tops[s.id] = (tops[s.id] ?? 0) + 1; if (p.top.length < 3) tops.few = (tops.few ?? 0) + 1
  if (/undefined|NaN|\[object/.test(t)) { if (bad++ < 5) console.log(h.adr, t.match(/.{80}(undefined|NaN|\[object).{40}/)?.[0]) }
}
console.log('bad', bad, tops); for (const k in say) console.log(k, Object.entries(say[k]).sort((a, b) => b[1] - a[1]).slice(0, 6))
