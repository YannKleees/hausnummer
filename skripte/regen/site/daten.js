// Reads the map tiles and the address list.
const cache = {}
export const X0 = 368000, Y0 = 5798000, SIZE = 2000
const json = async f => (await fetch(`data/${f}`)).json()
const once = (k, f) => cache[k] ??= f()

const unzip = data => new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')))

/** A file holds up to four tiles; each has its houses first and then ground and water, both zipped. */
const file = id => once(`k${id}`, async () => {
  const buf = await (await fetch(`data/k${id}.bin`)).arrayBuffer(), v = new DataView(buf), n = v.getUint32(0, true), out = {}
  for (let i = 0, at = 4 + n * 12; i < n; i++) { const [key, a, b] = [4, 8, 12].map(o => v.getUint32(o + i * 12, true)); out[key] = [buf.slice(at, at + a), buf.slice(at + a, at += a + b)] }
  return out
})
const part = async (key, i) => unzip((await file(Math.floor(key / 200) * 100 + Math.floor(key % 100 / 2)))[key][i]).arrayBuffer()

async function read(key) {
  const buf = await part(key, 0)
  const n = new DataView(buf).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)))
  let at = 4 + n
  const [ha, hv, sa, na, nv, ta, tv, wa] = head.parts.map(l => { const a = new Int16Array(buf, at, l); at += l * 2; return a })
  const ring = (v, p, n) => Array.from({ length: n }, (_, i) => [head.x + v[p + i] / 10, head.y + v[p + n + i] / 10])
  const houses = [], blocks = [], streets = [], trees = []
  for (let i = 0, p = 0, s = 0; i < ha.length;) {
    const h = { key, id: houses.length, z: ha[i] / 10, adr: head.names[ha[i + 1]], rings: [], walls: [], sides: [], fire: ha[i + 4] }
    const ns = ha[i + 2], nr = ha[i + 3]; i += 5
    for (let r = 0; r < nr; r++) {
      const n = ha[i++]
      h.rings.push(ring(hv, p, n))
      h.walls.push(Array.from({ length: n }, (_, k) => ({ db: hv[p + 2 * n + k] < 0 ? null : hv[p + 2 * n + k], side: hv[p + 3 * n + k] })))
      p += 4 * n
    }
    for (let k = 0; k < ns; k++, s += 5) h.sides.push({ label: head.names[sa[s]], db: sa[s + 1], deg: sa[s + 2], len: sa[s + 3] / 10, n: sa[s + 4] })
    houses.push(h)
  }
  for (let i = 0, p = 0; i < na.length;) {
    const b = { z: na[i] / 10, rings: [] }, nr = na[i + 1]; i += 2
    for (let r = 0; r < nr; r++) { const n = na[i++]; b.rings.push(ring(nv, p, n)); p += 2 * n }
    blocks.push(b)
  }
  for (let i = 0, p = 0; i < ta.length; i += 3) { const n = ta[i + 2]; streets.push({ name: head.names[ta[i]], kind: ta[i + 1], line: ring(tv, p, n) }); p += 2 * n }
  for (let i = 0; i < wa.length; i += 3) trees.push([head.x + wa[i] / 10, head.y + wa[i + 1] / 10, Math.floor(wa[i + 2] / 100), wa[i + 2] % 100])
  return { houses, blocks, streets, trees }
}

export const tile = key => once(`t${key}`, () => read(key))
export const streets = () => once('s', () => json('strassen.json'))
export const numbers = async k => {
  const id = Math.floor(k / 500)
  return (await once(`a${id}`, async () => unzip(await (await fetch(`data/adr${id}.bin`)).arrayBuffer()).json()))[k] ?? []
}

export async function around(x, y, r) {
  const have = await once('k', () => json('kacheln.json')), keys = new Set()
  for (const dx of [-r, 0, r]) for (const dy of [-r, 0, r]) keys.add(Math.floor((x + dx - X0) / SIZE) * 100 + Math.floor((y + dy - Y0) / SIZE))
  const all = await Promise.all([...keys].filter(k => have.includes(k)).map(tile))
  const near = o => { const [a, b] = (o.rings ? o.rings[0] : o.line)[0]; return Math.hypot(a - x, b - y) < r }
  const line = s => s.line.some(([a, b]) => Math.hypot(a - x, b - y) < r)
  return { houses: all.flatMap(t => t.houses.filter(near)), blocks: all.flatMap(t => t.blocks.filter(near)), streets: all.flatMap(t => t.streets.filter(line)), trees: all.flatMap(t => t.trees.filter(([a, b]) => Math.hypot(a - x, b - y) < 135)) }
}

/** Ground height in metres and water depth in cm around a point. */
export async function relief(x, y, r) {
  const have = await once('k', () => json('kacheln.json')), maps = {}, keys = new Set()
  for (const dx of [-r, 0, r]) for (const dy of [-r, 0, r]) keys.add(Math.floor((x + dx - X0) / SIZE) * 100 + Math.floor((y + dy - Y0) / SIZE))
  await Promise.all([...keys].filter(k => have.includes(k)).map(async key => {
    maps[key] = await once(`m${key}`, async () => {
      const buf = await part(key, 1), d = new Int16Array(buf, 0, 250000), h = new Float32Array(250000), row = new Int32Array(500)
      for (let j = 0, i = 0; j < 500; j++) for (let k = 0, sum = 0; k < 500; k++, i++) { row[k] += d[i]; sum += row[k]; h[i] = sum / 20 }
      return { h, w: new Uint8Array(buf, 500000, 1000000) }
    })
  }))
  const pick = (part, n, step, a, b) => { const kx = Math.floor((a - X0) / SIZE), ky = Math.floor((b - Y0) / SIZE), m = maps[kx * 100 + ky]; return m && m[part][Math.floor((b - Y0 - ky * SIZE) / step) * n + Math.floor((a - X0 - kx * SIZE) / step)] }
  const ground = (a, b) => {
    const u = Math.floor(a / 4 - .5) * 4 + 2, v = Math.floor(b / 4 - .5) * 4 + 2, s = (a - u) / 4, t = (b - v) / 4, q = [[u, v], [u + 4, v], [u, v + 4], [u + 4, v + 4]].map(([a, b]) => pick('h', 500, 4, a, b)), f = q.find(z => z !== undefined) ?? 0
    const [k, l, m, n] = q.map(z => z ?? f); return (k * (1 - s) + l * s) * (1 - t) + (m * (1 - s) + n * s) * t
  }
  return { ground, depth: (a, b) => (pick('w', 1000, 2, a, b) ?? 0) * 4 }
}

/** Puts the water depth at every side of a house: the height that is reached along at least 4 metres of wall. */
export function measure(h, depth) {
  const all = h.sides.map(() => []), near = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]
  h.rings.forEach((r, k) => r.forEach((a, i) => {
    const b = r[(i + 1) % r.length], { side } = h.walls[k][i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (side < 0 || l < .3) return
    const n = Math.max(1, Math.round(l)), u = (b[1] - a[1]) / l, v = -(b[0] - a[0]) / l
    for (let m = 0; m < n; m++) {
      const t = (m + .5) / n, x = a[0] + (b[0] - a[0]) * t + u * 2.6, y = a[1] + (b[1] - a[1]) * t + v * 2.6, w = near.map(([p, q]) => depth(x + p, y + q)).filter(d => d > 0)
      all[side].push({ cm: w.length > 2 ? w.reduce((s, d) => s + d, 0) / w.length : 0, x, y, u, v, l: l / n })
    }
  }))
  all.forEach((list, i) => { let sum = 0; const p = list.sort((a, b) => b.cm - a.cm).find(p => (sum += p.l) >= 3.9); h.sides[i].db = Math.round(p?.cm ?? 0); h.sides[i].spot = p })
  return h
}
