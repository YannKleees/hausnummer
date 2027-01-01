// Small cars that drive along the roads of the model on the right side.
import * as THREE from 'three'
import { mergeGeometries } from './lib/BufferGeometryUtils.js'

const PAINT = ['#f4f2ec', '#3b4652', '#a9b4bb', '#2f6f8f', '#b8412f', '#6f7f5d', '#e9e4d8'], SCALE = 1.04
/** A side view, drawn to a body of a given width with soft edges. */
const slab = (draw, wide, soft, col) => { const s = new THREE.Shape(); draw(s); return tint(new THREE.ExtrudeGeometry(s, { depth: wide - 2 * soft, bevelEnabled: true, bevelSize: soft, bevelThickness: soft, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, -wide / 2 + soft), col) }
const tint = (g, col) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const c = new THREE.Color(col), n = g.getAttribute('position').count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3)); return g }
const box = (x, y, z, a, b, c, col) => tint(new THREE.BoxGeometry(a, b, c).translate(x, y, z), col)

/** Shapes of a car: painted parts and all other parts. The front looks to +x. */
function model(van) {
  const top = van ? 1.0 : .88, arch = (s, x) => { s.lineTo(x + .43, .3); s.absarc(x, .34, .43, -.09, Math.PI + .09, false) }
  const body = slab(s => { s.moveTo(-2.12, .3); s.lineTo(-2.18, .66); s.quadraticCurveTo(-2.16, top, -1.96, top); s.lineTo(.95, top); s.quadraticCurveTo(1.95, top - .05, 2.1, .62); s.lineTo(2.12, .3); arch(s, 1.32); arch(s, -1.3); s.lineTo(-2.12, .3) }, 1.76, .07, '#fff')
  const roof = slab(s => { if (van) { s.moveTo(-2.02, 1.72); s.lineTo(.62, 1.72); s.lineTo(.5, 1.84); s.lineTo(-1.92, 1.84) } else { s.moveTo(-1.5, 1.38); s.lineTo(.16, 1.4); s.lineTo(.02, 1.48); s.lineTo(-1.36, 1.46) } s.closePath() }, 1.5, .04, '#fff')
  const glass = slab(s => { s.moveTo(van ? -2.08 : -1.95, top); if (van) { s.lineTo(-2.0, 1.74); s.lineTo(.62, 1.74); s.lineTo(1.35, top) } else { s.quadraticCurveTo(-1.8, 1.3, -1.46, 1.4); s.lineTo(.16, 1.41); s.quadraticCurveTo(.6, 1.2, 1.05, top) } s.closePath() }, 1.54, .05, '#27313a')
  const rest = [glass, tint(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2).scale(2.5, 1, 1.22).translate(0, .03, 0), '#5d6164')]
  if (van) rest.push(box(-1.1, 1.36, 0, 1.5, .62, 1.6, '#fff'))
  for (const x of [1.32, -1.3]) for (const z of [-.76, .76]) rest.push(tint(new THREE.CylinderGeometry(.35, .35, .24, 18).rotateX(Math.PI / 2).translate(x, .35, z), '#1f2224'), tint(new THREE.CylinderGeometry(.19, .19, .26, 14).rotateX(Math.PI / 2).translate(x, .35, z), '#c9ced1'))
  for (const z of [-.6, .6]) rest.push(box(2.1, .66, z, .12, .16, .34, '#fff8dc'), box(-2.2, .7, z, .14, .2, .34, '#c22a20'))
  return [mergeGeometries([body, roof]), mergeGeometries(rest)]
}
let shapes
/** Lamps and their light on the road, seen only at night. */
function beam() {
  const p = [], c = [], put = (l, a, col) => { for (const q of l) { p.push(...q); c.push(...col, a(q)) } }, warm = [1, .86, .55]
  for (const z of [-.6, .6]) { put([[2.2, .56, z - .2], [2.2, .56, z + .2], [2.2, .78, z + .2], [2.2, .56, z - .2], [2.2, .78, z + .2], [2.2, .78, z - .2]], () => 1, warm); put([[-2.3, .58, z - .18], [-2.3, .82, z + .18], [-2.3, .58, z + .18], [-2.3, .58, z - .18], [-2.3, .82, z - .18], [-2.3, .82, z + .18]], () => 1, [1, .12, .08]) }
  for (let i = 0; i < 12; i++) { const a = i / 6 - 1, b = a + 1 / 6, far = q => 10.5 - q * q * 3; put([[2, .07, a * .8], [2, .07, b * .8], [far(b), .07, b * 2.7], [2, .07, a * .8], [far(b), .07, b * 2.7], [far(a), .07, a * 2.7]], q => q[0] < 3 ? .6 * (1 - Math.abs(q[2] / .8) ** 2) : 0, warm) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); return g
}
/** Joins the pieces of roads that go on straight ahead. */
function join(lines) {
  const pool = lines.map(l => [...l]), out = [], dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
  while (pool.length) {
    let l = pool.pop()
    for (let side = 0; side < 2; side++) { for (;;) { const e = l.at(-1), d = dir(l.at(-2), e); let best = null; pool.forEach((o, i) => { for (const q of [o, [...o].reverse()]) if (Math.hypot(q[0][0] - e[0], q[0][1] - e[1]) < 2) { const t = off(dir(q[0], q[1]), d); if (t < .7 && (!best || t < best.t)) best = { t, i, q } } }); if (!best) break; pool.splice(best.i, 1); l.push(...best.q.slice(1)) } l.reverse() }
    out.push(l)
  }
  return out
}

export class Cars extends THREE.Group {
  /** Lines are roads as lists of [x, z] with their half width; y gives the height of the ground. */
  constructor(lines, y, cut) {
    super(); this.y = y; this.edge = cut; this.cars = []; shapes ??= [model(false), model(true)]
    const lanes = []; for (const w of [...new Set(lines.map(l => l.half))]) for (const l of join(lines.filter(l => l.half === w).map(l => l.line))) for (const way of [l, [...l].reverse()]) {
      let part = [], len = 0; const flush = () => { if (len > 26) lanes.push({ p: part, len, off: w * .48 }); part = []; len = 0 }
      for (let i = 1; i < way.length; i++) { const [a, b] = [way[i - 1], way[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 2)); for (let k = 0; k < n; k++) { const q = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; if (Math.hypot(...q) < cut - 2) { if (part.length) len += Math.hypot(q[0] - part.at(-1)[0], q[1] - part.at(-1)[1]); part.push([...q, len]) } else flush() } } flush()
    }
    lanes.sort((a, b) => b.len - a.len); for (const l of lanes.slice(0, 8)) { const n = Math.max(1, Math.floor(l.len / 34)); for (let i = 0; i < n && this.cars.length < 14; i++) this.cars.push({ l, s: (i + .3 + (this.cars.length * .37) % .4) * l.len / n, v: 5 + (this.cars.length * 7 % 5) * .3, van: this.cars.length % 5 === 3 }) }
    this.kinds = shapes.map(([a, b], v) => { const own = this.cars.filter(c => c.van === !!v), m = [new THREE.InstancedMesh(a, new THREE.MeshLambertMaterial(), own.length), new THREE.InstancedMesh(b, new THREE.MeshLambertMaterial({ vertexColors: true }), own.length)]; own.forEach((c, i) => m[0].setColorAt(i, new THREE.Color(PAINT[(i * 3 + v * 2) % PAINT.length]))); const lamp = new THREE.InstancedMesh(beam(), this.lamp ??= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), own.length); lamp.renderOrder = 2; m.push(lamp); for (const o of m) { o.receiveShadow = true; o.frustumCulled = false; this.add(o) } return { own, m } })
    this.go(0); this.glow(0)
  }
  glow(k) { this.lamp.opacity = k; for (const { m } of this.kinds) m[2].visible = k > .02 }
  /** Drives on; in deep water the cars stop. */
  go(dt, stop = 0) {
    const o = new THREE.Object3D(), at = (l, s) => { let i = Math.min(l.p.length - 2, Math.max(0, Math.floor(s / 2) - 1)); while (i < l.p.length - 2 && l.p[i + 1][2] < s) i++; while (i > 0 && l.p[i][2] > s) i--; const [a, b] = [l.p[i], l.p[i + 1]], t = (s - a[2]) / (b[2] - a[2] || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] }
    for (const { own, m } of this.kinds) { own.forEach((c, i) => {
      c.s += c.v * dt * (1 - stop); if (c.s > c.l.len) c.s = 0
      const a = at(c.l, Math.max(0, c.s - 2.5)), b = at(c.l, Math.min(c.l.len, c.s + 2.5)), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (b[0] - a[0]) / d, v = (b[1] - a[1]) / d, x = (a[0] + b[0]) / 2 - v * c.l.off, z = (a[1] + b[1]) / 2 + u * c.l.off
      const h = this.y(x + u, z + v) - this.y(x - u, z - v); o.rotation.set(0, Math.atan2(-v, u), Math.atan2(h, 2), 'YZX'); o.position.set(x, this.y(x, z) + .33, z); o.scale.setScalar(SCALE * Math.max(.001, Math.min(1, c.s / 4, (c.l.len - c.s) / 4))); o.updateMatrix(); m[0].setMatrixAt(i, o.matrix); m[1].setMatrixAt(i, o.matrix); o.scale.multiplyScalar(Math.min(1, Math.max(.001, (this.edge - Math.hypot(x + u * 15, z + v * 15)) / 5))); o.updateMatrix(); m[2].setMatrixAt(i, o.matrix)
    }); for (const q of m) q.instanceMatrix.needsUpdate = true }
  }
}
