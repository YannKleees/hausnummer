// The look of the city: real roofs, plaster and tiles, trees, lamps, benches and parasols.
import * as THREE from 'three'

const PLASTER = ['#f2e7d5', '#ecdcc6', '#e7d9c8', '#f4eee2', '#e4dbcf', '#dfe2dd', '#efdcc3', '#e9d2bd', '#f0e3c4'], TILES = ['#b96a4e', '#ad6049', '#c17b5b', '#9a5b48', '#a56a55', '#84706a'], FLAT = ['#cbcac5', '#c0c0bc', '#b7b9b7', '#d2cfc7']
const pick = (l, s) => l[Math.floor(s * 7919) % l.length], cols = {}, col = c => cols[c] ??= new THREE.Color(c)
const key = p => `${Math.round(p[0] * 5)},${Math.round(p[2] * 5)}`
/** Colours of a house: they are made up, but always the same for the same house. */
export const tone = (x, y) => { const s = Math.abs(Math.sin(Math.round(x) * 12.9898 + Math.round(y) * 78.233) * 43758.5453) % 1; return { wall: col(pick(PLASTER, s)), tile: col(pick(TILES, s * .37 + .1)), flat: col(pick(FLAT, s * .71 + .2)), s } }

/** Puts a house with its real roof into the mesh; walls hang down from the edges of the roof. */
export function roofed(city, o, { loc, turn, y0, low, own, look, mine, walls, line, storey }) {
  const edges = new Map(), outline = o.rings.flatMap((r, k) => loc(r).map((a, i, q) => [a, q[(i + 1) % q.length], walls?.[k][i].loud])); let ridge = null
  for (const s of o.roof) {
    const rings = s.map((r, k) => { const q = turn(r, k > 0); return loc(q).map(([x, z], i) => [x, y0 + q[i][2], z]) }), all = rings.flat(), v = rings.map(r => r.map(p => new THREE.Vector2(p[0], -p[2])))
    let n = [0, 1, 0]; { const q = rings[0], m = [0, 0, 0]; q.forEach((a, i) => { const b = q[(i + 1) % q.length]; m[0] += (a[1] - b[1]) * (a[2] + b[2]); m[1] += (a[2] - b[2]) * (a[0] + b[0]); m[2] += (a[0] - b[0]) * (a[1] + b[1]) }); const l = Math.hypot(...m) || 1; n = m.map(v => v / l); if (n[1] < 0) n = n.map(v => -v) }
    const steep = Math.hypot(n[0], n[2]) > .14, c = mine ? mine[steep ? 0 : 0] : steep ? look.tile : look.flat, d = Math.hypot(n[0], n[2]) || 1, pane = steep ? p => [(p[0] * n[2] - p[2] * n[0]) / d, -1, p[1] / d] : () => [0, 0, 0]
    for (const t of THREE.ShapeUtils.triangulateShape(v[0], v.slice(1))) { let [a, b, e] = t.map(i => all[i]); if ((b[0] - a[0]) * (e[2] - a[2]) - (b[2] - a[2]) * (e[0] - a[0]) > 0) [b, e] = [e, b]; city.tri(a, b, e, c, -1, own, [a, b, e].flatMap(pane)) }
    for (const r of rings) r.forEach((a, i) => { const b = r[(i + 1) % r.length], [p, q] = [key(a), key(b)], id = p < q ? `${p}|${q}` : `${q}|${p}`, e = edges.get(id); if (e && Math.abs(e.a[1] + e.b[1] - a[1] - b[1]) < .6) { e.two = true; e.fold = Math.abs(e.n[0] - n[0]) + Math.abs(e.n[2] - n[2]) > .15 } else edges.set(e ? id + a[1] : id, { a, b, n }) })
  }
  for (const { a, b, two, fold } of edges.values()) {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < .05) continue; if (!two || fold) line(a, b, two)
    if (two) { if (fold && Math.abs(a[1] - b[1]) < .5 && (!ridge || a[1] + l * .2 > ridge.a[1] + ridge.l * .2)) ridge = { a, b, l }; continue }
    const m = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2]; let at; for (const [p, q, loud] of outline) { const u = q[0] - p[0], w = q[1] - p[1], k = u * u + w * w; if (k < .01) continue; const t = Math.max(0, Math.min(1, ((m[0] - p[0]) * u + (m[1] - p[1]) * w) / k)), far = Math.hypot(m[0] - p[0] - u * t, m[1] - p[1] - w * t); if (far < 12 && (!at || far < at.far)) at = { far, loud } }
    const h = Math.min(a[1], b[1]), z = h - y0, who = walls ? { ...own, loud: at?.loud ?? null } : own, c = mine ? mine[1] : look.wall, rows = Math.max(1, Math.round(z / storey))
    city.wall([a[0], a[2]], [b[0], b[2]], low - 2, h, c, 0, who, at && own !== undefined && z > 2.7 && l > 2 && o.z > 3.5 ? [Math.max(1, Math.round(l / 2.7)), (low - 2 - y0) / z * rows, rows + .14] : null)
    if (Math.abs(a[1] - b[1]) > .05) { const t = a[1] > b[1] ? a : b; city.tri([a[0], h, a[2]], [b[0], h, b[2]], t, c, 0, who) }
  }
  // a chimney or two on the ridge
  if (ridge && ridge.l > 5 && ridge.a[1] - y0 > 6.5 && !mine) for (const t of look.s > .5 ? [.25, .72] : [.6]) { const { a, b, l } = ridge, u = [(b[0] - a[0]) / l, (b[2] - a[2]) / l], x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1], q = [[-.5, -.35], [.5, -.35], [.5, .35], [-.5, .35]].map(([p, r]) => [x + u[0] * p - u[1] * r, z + u[1] * p + u[0] * r]); q.forEach((p, i) => city.wall(p, q[(i + 1) % 4], y - .8, y + 1.2, col('#b98770'), 0, null, null)); city.flat([q], y + 1.2, col('#6d5b54'), null) }
}

const spread = i => (i * .754877) % 1, spread2 = i => (i * .56984) % 1
/** Many copies of a model from Blender; they are cut off at the edge because only places inside are used. */
function copies(model, list, mat, cast = true) {
  const m = new THREE.InstancedMesh(model.geometry.clone(), mat, Math.max(1, list.length)), o = new THREE.Object3D(); m.count = list.length; m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false
  if (list[0]?.born) m.geometry.setAttribute('born', new THREE.InstancedBufferAttribute(new Float32Array(list.map(l => l.born)), 1)); list.forEach(({ x, y, z, turn = 0, s = 1, tint }, i) => { o.position.set(x, y, z); o.rotation.set(0, turn, 0); Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (tint) m.setColorAt(i, tint) }); return m
}
let mats
/** Everything small pops out of the ground behind the houses. */
const pop = (sprout, jahr) => h => { h.uniforms.sprout = sprout; h.uniforms.jahr = jahr; h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nuniform float sprout, jahr; attribute float born;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  float gk = clamp((sprout - length(instanceMatrix[3].xz) - 14.) / 26., 0., 1.) - 1.; gk = max(0., 1. + 2.9 * gk * gk * gk + 1.9 * gk * gk); float gb = clamp((jahr - born) / 7., 0., 1.) - 1.; gk *= max(0., 1. + 2.9 * gb * gb * gb + 1.9 * gb * gb); transformed.xz *= gk; transformed.y = mix(-.5, transformed.y, gk);
#endif`) }
const materials = (time, sprout, jahr) => mats ??= (() => {
  const leaf = new THREE.MeshLambertMaterial({ vertexColors: true }); leaf.onBeforeCompile = h => { pop(sprout, jahr)(h); h.uniforms.time = time; h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat w0 = instanceMatrix[3].x * .21 + instanceMatrix[3].z * .17; transformed.xz += vec2(sin(time * 1.1 + w0 + position.y * 2.), cos(time * .9 + w0 * 1.7)) * .022 * (position.y + .5);') }
  const part = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), deep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); part.onBeforeCompile = deep.onBeforeCompile = pop(sprout, jahr)
  return { leaf, part, deep, light: new THREE.MeshBasicMaterial({ color: 0xc9ccc6 }), glow: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }) }
})()

/** A conifer out of three cones, as large as the other trees: one metre wide and high. */
const fir = (() => { const p = [], c = []; for (const [y, r, h, k] of [[-.5, .5, .52, .78], [-.22, .4, .46, .9], [.06, .29, .44, 1]]) { const g = new THREE.ConeGeometry(r, h, 11).translate(0, y + h / 2, 0).toNonIndexed(), q = g.getAttribute('position').array; for (let i = 0; i < q.length; i += 3) { p.push(q[i], q[i + 1], q[i + 2]); const l = k * (.78 + .3 * (q[i + 1] - y) / h); c.push(l, l, l) } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return { geometry: g } })()
const LOOK = { Birke: [.2, .46, .55, 1], Pappel: [.25, .4, .46, 1.35], Robinie: [.21, .45, .53, 1], Platane: [.22, .38, .5, 1], Ahorn: [.24, .5, .44, 1], Linde: [.27, .46, .46, 1], Eiche: [.25, .42, .38, 1], Hainbuche: [.26, .5, .42, 1.1], Rosskastanie: [.28, .42, .4, 1], Weide: [.21, .36, .55, 1] }, FIR = /Kiefer|Fichte|Douglas|Tanne|Eibe|Lärche|Zeder|Mammut|Zypresse|Lebensbaum|Wacholder/
/** Trees and street lamps stand where the city has counted them; bushes, benches and parasols are made up. */
export function dress(scene, w, near, loc, m) {
  const C = scene.cut.value, mat = materials(scene.time, scene.sprout, scene.jahr), hue = new THREE.Color, list = loc(near.trees), trees = [[], [], [], []], stems = [], y = (x, z) => scene.y(x, z), stand = [], all = []
  const roads = near.streets.filter(s => s.kind < 5).map(s => ({ half: s.kind < 3 ? 6.5 : 4.4, line: loc(s.line) })), toRoad = (x, z) => { let d = 1e9; for (const { half, line } of roads) for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(x - a[0] - u * t, z - a[1] - v * t) - half) } return d }
  list.forEach(([x, z], i) => { const [, , high0, wide0, kind, year] = near.trees[i], high = high0 || 8, wide = wide0 || 4, name = scene.genus?.(kind) ?? '', needle = FIR.test(name), [hu, sa, li, slim] = needle ? [.36, .3, .33, 1] : LOOK[name] ?? [.245, .45, .47, 1]; if (Math.hypot(x, z) > C - 1.5 || scene.built(x, z)) return
    const h = Math.max(3, Math.min(26, high)), d = Math.max(1.6, Math.min(13, wide * .92, h * .9)) / slim, tall = needle ? h * .9 : Math.max(d * .95, h * .72), g = y(x, z); stand.push([x, z])
    trees[needle ? 3 : i % 3].push({ kind, born: year || 1, x, y: g + h - tall / 2, z, turn: x * 7, s: [d, tall, d], tint: hue.setHSL(hu - .02 + spread(i) * .04, sa - .05 + spread2(i) * .1, li - .04 + spread(i * 3) * .08).clone() }); stems.push({ born: year || 1, tint: hue.set(name === 'Birke' ? 0xf6f2ea : 0xb9a18a).clone(), x, y: g - .1, z, turn: z, s: [.22 + h * .03, h * .5, .22 + h * .03] }) })
  const room = (x, z, r) => Math.hypot(x, z) < C - r - 1 && !scene.built(x, z) && [0, 1, 2, 3, 4, 5].every(k => !scene.built(x + Math.cos(k * 1.05) * r, z + Math.sin(k * 1.05) * r)) && stand.every(p => Math.hypot(p[0] - x, p[1] - z) > r * .8 + 1)
  const bush = [], sun = [], bank = [], lamp = [], glow = []
  for (let i = 1; i < 400; i++) {
    const a = i * 2.39996, r = Math.sqrt(i / 400) * C, x = Math.cos(a) * r, z = Math.sin(a) * r, road = toRoad(x, z); if (road < 4.5) continue
    if (sun.length < 6 && room(x, z, 4) && r < C * .85 && sun.every(p => Math.hypot(p.x - x, p.z - z) > 11)) { sun.push({ x, y: y(x, z), z, turn: i, s: 1 }); stand.push([x, z]) }
    else if (bush.length < 5 && i % 2 && room(x, z, 1.6)) { const s = 1.6 + spread(i) * 1.5; bush.push({ x, y: y(x, z) + s * .28, z, turn: i, s: [s, s * .75, s], tint: hue.setHSL(.24 + spread(i) * .05, .38, .44 + spread2(i) * .08).clone() }); stand.push([x, z]) }
  }
  const side = (x, z) => { let d = 1e9, b = [0, 1]; for (const { line } of roads) for (let i = 1; i < line.length; i++) { const [a, e] = [line[i - 1], line[i]], u = e[0] - a[0], v = e[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1))), p = a[0] + u * t - x, q = a[1] + v * t - z, l = Math.hypot(p, q); if (l < d) { d = l; b = [p / (l || 1), q / (l || 1)] } } return b }
  loc(near.lamps).forEach(([x, z], i) => { if (Math.hypot(x, z) > C - 3 || scene.built(x, z) || lamp.some(p => Math.hypot(p.x - x, p.z - z) < 4)) return; const [u, v] = side(x, z), turn = Math.atan2(-v, u), gas = near.lamps[i][2]; lamp.push({ x, y: y(x, z), z, turn, s: gas ? .75 : 1.2 }); glow.push({ x: x + u * 1.3, y: y(x, z) + .5, z: z + v * 1.3, s: Math.max(.1, Math.min(gas ? 4.5 : 7, C - Math.hypot(x, z) - 1.5)) })
    const p = x - u * 1.3 - v * 5, q = z - v * 1.3 + u * 5; if (bank.length < 5 && lamp.length % 3 === 1 && room(p, q, 1.2) && toRoad(p, q) > 1) bank.push({ x: p, y: y(p, q) + .05, z: q, turn: turn + Math.PI / 2, s: 1 }) })
  const g = { geometry: new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2) }; { const p = g.geometry.getAttribute('position'), c = []; for (let i = 0; i < p.count; i++) c.push(1, .82, .5, i ? 0 : .55); g.geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)) }
  const add = (n, l, k, cast) => { const o = copies(typeof n === 'string' ? m[n] : n, l, mat[k], cast); o.customDepthMaterial = mat.deep; w.add(o); all.push(o); return o }
  const crowns = trees.map((l, i) => add(i < 3 ? `laub${i + 1}` : fir, l, 'leaf')); add('stamm2', stems, 'part'); add('busch', bush, 'leaf'); add('laterne', lamp, 'part'); add('bank', bank, 'part'); add('licht', lamp, 'light', false); add(g, glow, 'glow', false).renderOrder = 2
  const shade = add('schirm', sun, 'part'); all.pop(); shade.visible = false
  /** Colours the crowns by their most common kinds, or as in nature. */
  const kinds = (list, colour) => crowns.forEach((m, k) => { if (!trees[k].length || !list && !m.dyed) return; m.dyed = !!list; trees[k].forEach((t, i) => m.setColorAt(i, list ? hue.set(colour[list.indexOf(t.kind)] ?? '#b9c2ad') : t.tint)); m.instanceColor.needsUpdate = true })
  return { all, shade, kinds, crowns: trees, night: k => { mat.glow.opacity = k * .9; mat.light.color.set(0xc9ccc6).lerp(new THREE.Color(0xffe2a0), k) } }
}
