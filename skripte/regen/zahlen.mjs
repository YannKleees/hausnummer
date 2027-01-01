// Counts the results of the page for every residential building in Berlin.
import { readFile, writeFile } from 'fs/promises'
import { gunzipSync } from 'zlib'
import { X0, Y0, SIZE, measure, tile } from './site/daten.js'
import { DEEP, DRY, answer, groups } from './site/worte.js'
globalThis.fetch = async f => new Response(await readFile('site/' + f))
const keys = JSON.parse(await readFile('site/data/kacheln.json')), maps = {}, kinds = {}, out = []; let bad = 0, long = 0
for (const id of new Set(keys.map(k => Math.floor(k / 200) * 100 + Math.floor(k % 100 / 2)))) { const b = await readFile(`site/data/k${id}.bin`), n = b.readUInt32LE(0); for (let i = 0, at = 4 + n * 12; i < n; i++) { const [k, s, t] = [4, 8, 12].map(o => b.readUInt32LE(o + i * 12)); maps[k] = gunzipSync(b.subarray(at + s, at + s + t)).subarray(500000); at += s + t } }
const depth = (a, b) => { const kx = Math.floor((a - X0) / SIZE), ky = Math.floor((b - Y0) / SIZE), m = maps[kx * 100 + ky]; return m ? m[Math.floor((b - Y0 - ky * SIZE) / 2) * 1000 + Math.floor((a - X0 - kx * SIZE) / 2)] * 4 : 0 }
for (const k of keys) for (const h of (await tile(k)).houses) {
  if (!h.sides.length) continue
  measure(h, depth); const l = groups(h, h.adr.replace(/ \d+\s*[a-zA-Z]?$/, '')), t = answer(l, h.fire, null); const m = l.at(-1).db; out.push([h.rings[0][0][0].toFixed(1), h.rings[0][0][1].toFixed(1), m, h.fire, `h${k}-${h.id}`, h.adr].join(';'))
  if (/undefined|NaN|null/.test(t.join())) bad++; if (t[0].length > 62) long++; const q = t[0].replace(/^.* steht das Wasser/, '…'); kinds[q] = (kinds[q] ?? 0) + 1
}
await writeFile('raw/ergebnis.csv', 'x;y;cm;fire;id;adr\n' + out.join('\n')); console.log(kinds, { bad, long })
