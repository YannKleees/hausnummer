// The entrance of each topic: what happens in the model before the colours and numbers stand still.
import * as THREE from 'three'
import { hourFor } from './himmel.js'

const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, out = t => 1 - (1 - t) ** 3, clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const disc = (r, col) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, `rgba(${col},.55)`); g.addColorStop(r, `rgba(${col},.34)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.fillStyle = `rgb(${col})`; x.beginPath(); x.arc(128, 128, 128 * r, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }

export class Entrance {
  constructor(scene) { this.s = scene; this.zeit = { value: 1e3 }; this.hop = { value: 0 }; this.near = { value: 1 }; this.sonnig = { value: 0 } }

  /** Everything back to normal before the next topic. */
  clear() {
    const s = this.s; s.moves = s.moves.filter(m => m.tag !== 'auftritt' && m.tag !== 'wolke' && m.tag !== 'stern'); this.zeit.value = 1e3; this.hop.value = 0; this.near.value = 1; s.jahr.value = 1e4; s.on.jahr?.(null)
    if (this.sky?.visible) this.away(); if (this.cloud?.visible) this.drift()
    for (const k of ['column', 'roofs']) if (this[k]) { this[k].parent?.remove(this[k]); this[k].geometry.dispose(); this[k].material.dispose(); this[k] = null }
    s.deep = 0; s.deko?.kinds(null); if (s.blob) s.blob.position.y = s.low - .3; s.r.shadowMap.needsUpdate = true
  }

  /** Noise: the waves run out from the road. */
  laerm() { this.near.value = 0; this.s.job(1500, t => { this.near.value = out(t) }, null, 'auftritt', 250) }
  /** Every house jumps a little when the colour arrives. */
  miete() { this.hop.value = 1; this.s.job(1500, () => { this.s.r.shadowMap.needsUpdate = true }, () => { this.hop.value = 0 }, 'auftritt', 100) }

  /** The houses of the block come back in the order in which they were built. */
  haus() { const s = this.s, at = [1880, 1900, 1950, 1990, 2026]; this.zeit.value = 0; s.job(3000, t => { const k = t * 4, i = Math.min(3, Math.floor(k)); this.zeit.value = k; s.r.shadowMap.needsUpdate = true; s.on.jahr?.(Math.round(at[i] + (at[i + 1] - at[i]) * (k - i))) }, () => { this.zeit.value = 1e3; s.r.shadowMap.needsUpdate = true; s.on.jahr?.(null) }, 'auftritt', 350) }

  /** The trees grow in the order of their planting years. */
  baeume(list, colour) {
    const s = this.s, y0 = 1900; s.deko.kinds(list, colour); s.jahr.value = y0; s.job(3200, t => { const y = y0 + (2026 - y0) * t; s.jahr.value = y; s.r.shadowMap.needsUpdate = true; s.on.jahr?.(Math.round(y)) }, () => { s.jahr.value = 1e4; s.r.shadowMap.needsUpdate = true; s.on.jahr?.(null) }, 'auftritt', 350)
  }

  /** A sun that rises over the edge of the city; the shadows follow it. */
  goal(all) { return all ? hourFor(this.s.turn - .8) : 14 }
  sun(night, all) {
    const s = this.s; this.sky ??= (() => { const m = k => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: k, transparent: true, depthWrite: false, toneMapped: false })), g = new THREE.Group(); g.add(m(disc(.42, '255,194,26')), m(disc(.5, '238,242,250'))); g.renderOrder = -12; for (const o of g.children) o.renderOrder = -12; s.s.add(s.cam); s.cam.add(g); return g })()
    const [a, b] = this.sky.children, from = this.sky.visible && a.visible; this.sky.visible = true; const put = (o, k, on) => { const R = s.home ? s.home.d * Math.tan(.1745) * this.fit() : 60, d = s.home?.d ?? 300, q = 1.55; o.visible = on > .01; o.material.opacity = on; o.scale.setScalar(R * .62 * q); o.position.set(R * (-1.05 + (s.box.width > 699 ? .5 : 1.62) * k) * q, R * (-.35 + 1.35 * Math.sin(k * 1.75)) * q, -d * q) }
    s.job(night ? 1500 : 1700, t => { const k = ease(t); night ? (put(a, 1, from ? 1 - clamp(t * 2.4, 0, 1) : 0), put(b, .2 + .8 * k, clamp(t * 2 - .5, 0, 1))) : (put(a, k, clamp(t * 4, 0, 1)), b.visible = false) }, null, 'stern')
    if (night) return; const end = this.goal(all), h0 = all ? 5.2 : 7; s.job(all ? 4200 : 1900, t => { s.at0(h0 + ((all ? 21.2 : end) - h0) * (all ? t : ease(t))); if (all) s.on.jahr?.(`${Math.floor(s.hour)} Uhr`) }, () => { if (!all) return; s.on.jahr?.(null); const h = s.hour; s.job(900, t => s.at0(h + (end - h) * ease(t)), null, 'sun') }, 'sun', all ? 1700 : 0)
  }
  /** Half the width or height of the model on the screen, as part of half the picture. */
  fit() { const s = this.s, { width: w, height: h } = s.box, [x0, y0, x1, y1] = s.free ?? [0, 0, w, h]; return Math.min((x1 - x0) / h, (y1 - y0) / h) }
  away() { const s = this.s, [a, b] = this.sky.children, p = a.material.opacity * a.visible, q = b.material.opacity * b.visible; s.job(350, t => { a.material.opacity = p * (1 - t); b.material.opacity = q * (1 - t) }, () => { this.sky.visible = false }, 'stern') }

  /** A cloud comes in from the side, and only then it rains. */
  regen() {
    const s = this.s; this.cloud ??= (() => { const g = new THREE.Group(), m = this.mist = new THREE.MeshLambertMaterial({ color: 0xaeb7c0, emissive: 0x39414a }); for (const [x, y, z, r] of [[0, 0, 0, 13], [-15, -2, 3, 9.5], [15, -1.5, -2, 10.5], [-7, 6, -3, 9], [8, 7, 1, 10], [26, -4, 1, 6.5], [-25, -4.5, 1, 6]]) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), m); o.position.set(x, y, z); o.scale.y = .74; o.castShadow = true; g.add(o) } s.s.add(g); return g })()
    const g = this.cloud, C = s.cut.value, a = s.turn0, back = [-Math.sin(a) * C * .8, -Math.cos(a) * C * .8], r = [Math.cos(a), -Math.sin(a)], y = Math.max(30, (s.own ?? 0) + 12), k = C / 84; g.visible = true; g.rotation.y = a
    s.job(1500, t => { const q = (1 - out(t)) * -C * 2.3; g.position.set(back[0] + r[0] * q, y, back[1] + r[1] * q); g.scale.setScalar(k * Math.min(1, .2 + t * 2)); s.r.shadowMap.needsUpdate = true }, () => s.job(0, () => {}, () => this.drift(), 'wolke', 4200), 'wolke')
  }
  drift() { const g = this.cloud, s = this.s, p = g.position.clone(), a = s.turn0, o = g.scale.x; s.job(900, t => { const q = s.cut.value * 1.6 * t * t; g.position.set(p.x + Math.cos(a) * q, p.y, p.z - Math.sin(a) * q); g.scale.setScalar(Math.max(.001, o * (1 - t))); if (t === 1) g.visible = false; s.r.shadowMap.needsUpdate = true }, null, 'wolke') }

  /** The ground under the city grows with the land value, year by year. */
  boden(values, tell) {
    const s = this.s, first = values.findIndex(v => v), v = values.slice(first), C = s.cut.value, H = C * .92, top = Math.max(...v), h = v.map(x => x / top * H), n = 120, p = [], c = [], most = [0]; for (const x of h) most.push(Math.max(most.at(-1), x)); const full = most.at(-1), a = new THREE.Color('#8f7f6a'), b = new THREE.Color('#ffc21a')
    for (let k = 1; k < most.length; k++) { const y0 = most[k - 1], y1 = most[k]; if (y1 - y0 < .05) continue; const col = k === 1 ? a : a.clone().lerp(b, .15 + .85 * ((y0 + y1) / 2 - most[1]) / (full - most[1] || 1)).multiplyScalar(k % 2 ? 1 : .84); for (let i = 0; i < n; i++) { const [u, w] = [i, i + 1].map(j => j / n * 2 * Math.PI), q = [[u, y0], [w, y0], [w, y1], [u, y0], [w, y1], [u, y1]]; for (const [g, y] of q) { p.push(Math.cos(g) * C, y, Math.sin(g) * C); c.push(col.r, col.g, col.b) } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const lid = { value: 0 }, m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = o => { o.uniforms.lid = lid; o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nvarying float vy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvy = position.y;'); o.fragmentShader = o.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vy; uniform float lid;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vy > lid) discard;') }
    const o = this.column = new THREE.Mesh(g, m); o.frustumCulled = false; s.world.add(o); const end = h.at(-1), set = z => { lid.value = z; o.position.y = s.low - z; s.blob.position.y = s.low - z - .3 }; s.deep = Math.max(full, end); set(h[0])
    const a1 = s.turn0 + .62, at = y => new THREE.Vector3(Math.sin(a1) * C, s.low - end + y, Math.cos(a1) * C)
    s.job(3200, t => { const k = t * (h.length - 1), i = Math.min(h.length - 2, Math.floor(k)); h.length > 1 && set(h[i] + (h[i + 1] - h[i]) * (k - i)); s.on.jahr?.(2002 + first + Math.round(k)) }, () => { s.on.jahr?.(null); s.deep = end; tell?.() }, 'auftritt', 400)
    return [{ sign: `2026`, far0: v.at(-1), at: at(end - 4) }, ...(end - h[0] > 9 ? [{ sign: `${2002 + first}`, far0: v[0], at: at(h[0] - 3) }] : [])]
  }

  /** As many modules as the city has counted, laid on the real roofs; they flip on from the middle outwards. */
  sonne(houses, loc) {
    const s = this.s, list = [], C = s.cut.value, W = 1.75, D = 1.12
    for (const h of houses) {
      let left = h.f.module; if (!(left > 0) || !h.drawn) continue; const mine = h === s.house || h.key === s.house?.key && h.id === s.house?.id, r0 = loc(h.rings[0]), xs = r0.map(p => p[0]), zs = r0.map(p => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2, y0 = s.y(mx, mz); if (Math.hypot(mx, mz) > C + 8 && !mine) continue
      const faces = (h.roof ?? [h.rings.map(r => r.map(([x, y]) => [x, y, h.z]))]).map(f => { const q = f.map(r => loc(r).map(([x, z], i) => new THREE.Vector3(x, y0 + r[i][2], z))), n = new THREE.Vector3; q[0].forEach((a, i) => { const b = q[0][(i + 1) % q[0].length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y) }); const size = n.length() / 2; n.normalize(); if (n.y < 0) n.negate(); const steep = Math.hypot(n.x, n.z) > .14; return { q, n, size, steep, south: steep ? n.z / Math.hypot(n.x, n.z) : .55 } }).filter(f => f.size > 7 && f.n.y > .35 && f.south > -.45).sort((a, b) => b.south * 20 + Math.min(60, b.size) - a.south * 20 - Math.min(60, a.size))
      for (const { q, n, steep } of faces) {
        if (left <= 0) break; let e = steep ? new THREE.Vector3(-n.z, 0, n.x).normalize() : (() => { let best = [0, 1, 0]; r0.forEach((a, i) => { const b = r0[(i + 1) % r0.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best[0]) best = [l, (b[0] - a[0]) / l, (b[1] - a[1]) / l] }); return new THREE.Vector3(best[1], 0, best[2]) })(); const up = n.clone().cross(e).normalize(), o = q[0][0], flat = q.map(r => r.map(p => { const d = p.clone().sub(o); return [d.dot(e), d.dot(up)] })), us = flat[0].map(p => p[0]), vs = flat[0].map(p => p[1]), gap = steep ? D + .06 : D + .75
        const hit = (x, y) => flat.reduce((k, r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) k = !k; return k }, false), m = new THREE.Matrix4().makeBasis(e, n, up.clone().negate())
        for (let v = Math.min(...vs) + .45; v + D + .4 < Math.max(...vs) && left > 0; v += gap) for (let u = Math.min(...us) + .45; u + W + .4 < Math.max(...us) && left > 0; u += W + .06) { if (![[-.3, -.3], [W + .3, -.3], [W + .3, D + .3], [-.3, D + .3], [W / 2, D / 2]].every(([a, b]) => hit(u + a, v + b))) continue; const p = o.clone().addScaledVector(e, u + W / 2).addScaledVector(up, v + D / 2).addScaledVector(n, steep ? .12 : .3); if (Math.hypot(p.x, p.z) > C - .8) continue; list.push(m.clone().setPosition(p)); left-- }
      }
    }
    const g = new THREE.BoxGeometry(W, .07, D), m = new THREE.MeshLambertMaterial({ color: 0xffffff }), o = this.roofs = new THREE.InstancedMesh(g, m, Math.max(1, list.length)); o.count = list.length; list.forEach((q, i) => o.setMatrixAt(i, q)); o.frustumCulled = false; o.receiveShadow = true
    m.onBeforeCompile = h => { h.uniforms.sonnig = this.sonnig; h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nuniform float sonnig; varying vec2 vq; varying float vt; varying vec3 vw;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float seat = length(instanceMatrix[3].xz), t0 = clamp((sonnig - seat) / 16., 0., 1.), k0 = 1. - pow(1. - t0, 3.), an = (1. - k0) * 2.6; vq = position.xz / vec2(${W}, ${D}) + .5; vt = sonnig - seat; vw = instanceMatrix[3].xyz + position; float zz = position.z + ${D / 2}; transformed = vec3(position.x, position.y * cos(an) + zz * sin(an), zz * cos(an) - position.y * sin(an) - ${D / 2}) * step(.001, t0);`)
      h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vq; varying float vt; varying vec3 vw;').replace('#include <color_fragment>', `#include <color_fragment>
      vec2 cc = abs(fract(vq * vec2(6., 4.)) - .5), ew = fwidth(vq * vec2(6., 4.)); float fine = 1. - smoothstep(.25, .6, max(ew.x, ew.y)), line = max(smoothstep(.46 - ew.x, .5, cc.x), smoothstep(.45 - ew.y, .5, cc.y)) * fine; vec2 ed = min(vq, 1. - vq) * vec2(${W}, ${D}); float rim = 1. - smoothstep(.03, .07, min(ed.x, ed.y)); diffuseColor.rgb = mix(mix(vec3(.022, .06, .17), vec3(.10, .20, .38), line * .7), vec3(.55, .6, .66), rim * .8); diffuseColor.rgb += vec3(1., .82, .4) * exp(-pow((vt - 24.) / 6., 2.)) * 1.2;`) }
    s.world.add(o); this.sonnig.value = 0; s.job(2400, t => { this.sonnig.value = t * (C + 60) }, null, 'auftritt', 900); return list.length
  }
}
