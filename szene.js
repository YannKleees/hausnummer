// Draws a round cut-out of the city on its real ground, colours it for a topic, puts up signs and lets it rain.
import * as THREE from 'three'
import { OrbitControls } from './lib/OrbitControls.js'
import { GLTFLoader } from './lib/GLTFLoader.js'
import { Cars } from './autos.js'
import { N8AOPass } from './lib/n8ao.js'
import { roofed, dress, tone } from './stadt.js'
import { Entrance } from './auftritt.js'
import { People } from './leute.js'
import { backdrop, hourFor, skyLight, sunAt, sunTone } from './himmel.js'

const BG = 0xeceeea, NIGHT = 0x222b38, STOREY = 3.3, PALE = new THREE.Color('#f7f5f0'), N = 128, STEP = 2, R = N * STEP / 2
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const angle = d => Math.atan2(Math.sin(d), Math.cos(d))

/** Collects triangles with a colour and the house that they belong to. */
class Mesh {
  p = []; c = []; s = []; w = []; owner = []
  tri(a, b, c, col, side, own, w) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.c.push(col.r, col.g, col.b); this.s.push(side) } this.w.push(...w ?? [0, 0, 0, 0, 0, 0, 0, 0, 0]); this.owner.push(own) }
  /** An upright or flat strip from a to b; panes are the columns of windows and the storeys at its lower and upper edge. */
  quad(a, b, c, d, col, side, own, panes) {
    const [n, v, w] = panes ?? [0, 0, 0]; this.tri(a, b, c, col, side, own, [0, n, v, n, n, v, n, n, w]); this.tri(a, c, d, col, side, own, [0, n, v, n, n, w, 0, n, w])
  }
  wall(a, b, y0, y1, ...rest) { this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], ...rest) }
  flat(rings, y, col, own, down) {
    const v = rings.map(r => r.map(([x, z]) => new THREE.Vector2(x, -z))), all = v.flat()
    for (const t of THREE.ShapeUtils.triangulateShape(v[0], v.slice(1))) {
      const [a, b, c] = t.map(i => [all[i].x, y, -all[i].y]), up = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) < 0
      up === !down ? this.tri(a, b, c, col, -1, own) : this.tri(a, c, b, col, -1, own)
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry(), set = (n, v, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(v, k))
    set('position', this.p, 3); set('tint', this.c, 3); set('side', this.s, 1); set('pane', this.w, 3); g.computeVertexNormals(); return g
  }
}

export class Scene {
  constructor(canvas, on) {
    this.on = on
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false
    const s = this.s = new THREE.Scene(); s.background = this.back = backdrop(); this.back.paint(0, 0); this.hour = 13; this.wave = { value: 1e3 }; this.rise = { value: 1e3 }; this.dark = 0; this.dusk = { value: 0 }; this.old = { value: null }; this.new = { value: null }; this.pose = { up: .86, reach: 60 }; this.cut = { value: 60 }; this.tall = { value: 1 }; this.natur = { value: 1 }; this.sprout = { value: 1e3 }; this.hot = 0; this.hum = { value: 0 }; this.road0 = { value: null }
    this.jahr = { value: 1e4 }; this.deep = 0; this.auf = new Entrance(this); this.cam = new THREE.PerspectiveCamera(20, 1, 5, 1500); this.cam.position.set(120, 160, 120)
    const o = this.o = new OrbitControls(this.cam, canvas)
    Object.assign(o, { enableDamping: true, touches: { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE }, mouseButtons: { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }, enablePan: false, enableZoom: true, dampingFactor: .08, maxPolarAngle: 1.2, minPolarAngle: .2, rotateSpeed: .55, zoomSpeed: .8 }); o.addEventListener('change', () => this.wake()); o.addEventListener('start', () => { this.held = true; this.seen = performance.now(); this.fly = null; on.touch() })
    s.add(this.sky0 = new THREE.LightProbe())
    const sun = this.sun = new THREE.DirectionalLight(0xfff1dc, 2.15); sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072)
    Object.assign(sun.shadow.camera, { left: -132, right: 132, top: 132, bottom: -132, near: 10, far: 560 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .3; sun.shadow.radius = 3; s.add(sun, sun.target)
    this.rain = { value: 0 }; this.time = { value: 0 }; this.pour = { value: 0 }; this.full = { value: 100 }; this.high = { value: 3 }; this.wet = 0; this.goal = 0
    this.paper = this.fade(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.BackSide }), this.grow(true)); this.pen = this.fade(new THREE.LineBasicMaterial({ color: 0x4a4640, transparent: true, opacity: .24 }), this.grow()); this.gold = this.fade(new THREE.MeshBasicMaterial({ color: 0xffc21a, side: THREE.DoubleSide }), this.grow()); this.shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); this.fade(this.shade, this.grow()); this.moves = []; this.cars = []
    this.taps(canvas); new ResizeObserver(() => this.size()).observe(canvas); this.size()
    this.soft = true; this.looked = 0; try { this.soft = !localStorage.getItem('leicht') } catch {} this.t = performance.now(); r.setAnimationLoop(t => this.frame(t))
  }
  /** Cuts a material off at the round edge of the model. */
  fade(m, own = h => h, cut = this.cut) {
    m.onBeforeCompile = h => {
      h.uniforms.cut = cut
      h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;')
      h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform float cut;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (length(vP.xz) > cut) discard;'); own(h)
    }
    return m
  }
  /** Houses rise one after another, can be flattened to show the ground, have windows and change colour outwards. */
  grow(tint) {
    return h => {
      Object.assign(h.uniforms, { zeit: this.auf.zeit, hop: this.auf.hop, wave: this.wave, rise: this.rise, tall: this.tall, dusk: this.dusk, natur: this.natur })
      h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 next, pane; attribute float seat, foot, base, era; uniform float wave, rise, tall, zeit, hop; varying vec3 vPane; varying float vUp; flat varying float vSeed;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y = base + (transformed.y - base) * (transformed.y > base ? tall : 1.); float gr = clamp((rise - seat) / 42., 0., 1.) - 1.; transformed.y = mix(foot, transformed.y, 1. + 2.3 * gr * gr * gr + 1.3 * gr * gr); float ga = clamp((zeit - era) * 1.5 - fract(seat * 7.31) * .5, 0., 1.) - 1.; transformed.y = mix(foot, transformed.y, 1. + 2.3 * ga * ga * ga + 1.3 * ga * ga); transformed.y += hop * 2.6 * exp(-pow((wave - seat - 7.) / 6., 2.)) * step(base, position.y); vPane = pane; vSeed = seat; vUp = position.y - foot - 3.;')
      if (!tint) return
      h.vertexShader = h.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(color, next, smoothstep(0., 18., wave - seat));')
      h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nuniform float dusk, natur; varying vec3 vPane; varying float vUp; flat varying float vSeed; float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 cell = vPane.xz, f = fract(cell), e = fwidth(cell) * .8, box = smoothstep(vec2(.27, .22) - e, vec2(.27, .22) + e, f) * (1. - smoothstep(vec2(.73, .80) - e, vec2(.73, .80) + e, f));
          float win = vPane.y > .5 && cell.y > 0. ? mix(box.x * box.y, .24, smoothstep(.3, .75, max(e.x, e.y))) : 0.; vec3 plain = diffuseColor.rgb; float sill = vPane.y > .5 && cell.y > 0. ? box.x * smoothstep(.72, .80, f.y) * box.y : 0.; 
          vec2 b2 = smoothstep(vec2(.33, .27) - e, vec2(.33, .27) + e, f) * (1. - smoothstep(vec2(.67, .75) - e, vec2(.67, .75) + e, f)); float near = 1. - smoothstep(.12, .4, max(e.x, e.y)), glass = b2.x * b2.y * (1. - near * .8 * (1. - smoothstep(.012, .03, abs(f.x - .5) - e.x * .3))), luck = fract(sin(dot(floor(cell), vec2(41.3, 17.7)) + vSeed) * 9731.3);
          if (win > 0.) { vec3 pane = mix(vec3(.13, .19, .25), vec3(.42, .54, .64), clamp(f.y * .9 + luck * .5 - .3, 0., 1.)); vec3 wall = diffuseColor.rgb; diffuseColor.rgb = mix(mix(wall, wall * .52, win), mix(mix(wall, vec3(.93, .92, .89), win * .85), pane, glass), near); }
          diffuseColor.rgb *= mix(1., .80 + .20 * smoothstep(.0, 5., vUp), step(-.5, vPane.y)) * (vPane.y > -.5 && vUp < .9 ? .88 : 1.);
          { float along = vP.x * .83 + vP.z * 1.11, far = 1. - smoothstep(.15, .9, fwidth(along)), wallish = step(-.5, vPane.y), run = n2(vec2(along * 1.9, vUp * .13)) * .65 + n2(vec2(along * 5.3, vUp * .35)) * .35, soot = n2(vP.xz * .16 + vUp * .05);
            float drip = vPane.y > .5 && cell.y > 0. ? smoothstep(.0, .2, f.y) * (1. - step(.21, f.y)) * smoothstep(.24, .34, f.x) * (1. - smoothstep(.66, .76, f.x)) * (.4 + .6 * n2(vec2(along * 7., cell.y))) : 0.;
            float wallDirt = smoothstep(.52, .95, run) * .17 * far + drip * .2 * near + smoothstep(.45, .9, soot) * .09, roofDirt = smoothstep(.45, .85, n2(vP.xz * .55)) * .16 + smoothstep(.5, .9, n2(vec2(vP.x * 1.7 + vP.z, vP.y * .9))) * .08 * far; vec3 moss = vec3(.36, .38, .24);
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * vec3(.48, .45, .41), moss, .18), wallDirt * wallish * (1. - win)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .5, moss, .45), roofDirt * (1. - wallish)); }
          if (vPane.y < -.5) { float r = vPane.z / .42, er = fwidth(r), s = vPane.x / .34 + .5 * floor(r), es = fwidth(s); diffuseColor.rgb *= 1. - .22 * (1. - smoothstep(.25, .8, er)) * smoothstep(.75, 1., 1. - fract(r)) - .08 * (1. - smoothstep(.2, .6, es)) * smoothstep(.35, .5, abs(fract(s) - .5)); diffuseColor.rgb *= .96 + .08 * fract(sin(floor(r) * 12.9 + floor(s) * 78.2) * 437.5) * (1. - smoothstep(.2, .6, es)); }`)
        .replace('#include <fog_fragment>', `float hue = max(plain.r, max(plain.g, plain.b)) - min(plain.r, min(plain.g, plain.b)); gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(plain, 1.)).rgb * mix(1., .72, win) * mix(1., .86, dusk), smoothstep(.04, .2, hue) * mix(.5 * (1. - natur), .8 * (1. - natur * .75 * (1. - step(.7, hue))), dusk));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .80, .47), win * dusk * step(.52, fract(sin(dot(floor(cell), vec2(12.9, 78.2)) + vSeed * 3.7) * 43758.5)) * .95);
          if (!gl_FrontFacing) gl_FragColor.rgb = mix(vec3(.80, .765, .70), vec3(.25, .27, .31), dusk);`)
    }
  }
  /** One label for each value of the houses in sight, at the house nearest to the middle. */
  names(houses, name, color) {
    const found = {}; for (const h of houses) { const t = name(h); if (!t || h.key === this.house?.key && h.id === this.house.id) continue; const [x, y] = centre(h), a = x - this.c[0], b = this.c[1] - y, d = Math.hypot(a, b); if (d > this.cut.value - 12 || d < 14) continue; if (!found[t] || d < found[t].d) found[t] = { d, sign: t, col: color(h), at: new THREE.Vector3(a, this.y(a, b) + Math.max(3, h.z) * .85, b) } }
    return Object.values(found).sort((a, b) => a.d - b.d).slice(0, 3)
  }
  /** One label for each value of the ground, where there is most room between the houses. */
  fields(areas, name, color) {
    const found = {}, C = this.cut.value, inside = (rings, x, y) => rings.reduce((n, r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) n = !n; return n }, false)
    for (let x = -C; x < C; x += 5) for (let z = -C; z < C; z += 5) { const d = Math.hypot(x, z); if (d > C - 10 || this.built(x, z)) continue; const b = areas.find(b => inside(b.rings, x + this.c[0], this.c[1] - z)), t = b && name(b); if (!t) continue; let free = 0; while (free < 24 && ![0, 1, 2, 3, 4, 5, 6, 7].some(k => this.built(x + Math.cos(k * .785) * (free + 2), z + Math.sin(k * .785) * (free + 2)))) free += 2; const score = free * 2 - d * .3; if (!found[t] || score > found[t].score) found[t] = { score, sign: t, col: color(b), at: new THREE.Vector3(x, this.y(x, z) + 1, z) } }
    return Object.values(found).sort((a, b) => b.score - a.score).slice(0, 3)
  }
  /** Lowers the houses, so that streets and courtyards can be seen. */
  lower(v, ms = 900) { const a = this.tall.value; if (a !== v) this.job(ms, t => { this.tall.value = a + (v - a) * ease(t); this.r.shadowMap.needsUpdate = true }, null, 'tall') }
  /** Height of the own roof. */
  get roof() { return this.y(0, 0) + (this.own ?? 0) * this.tall.value }
  async load() {
    const [g, g2] = await Promise.all(['modelle', 'stadt'].map(n => new GLTFLoader().loadAsync(`data/${n}.glb`))); this.m = {}
    for (const o of [...g.scene.children, ...g2.scene.children]) { o.position.set(0, 0, 0); o.traverse(q => { q.castShadow = true }); this.m[o.name] = o }
    this.curtain()
  }

  /** Builds the surroundings of a house or of a place. */
  show(house, near, map, place, worst, era) {
    this.auf.clear(); this.era = era
    const [cx, cy] = this.c = house ? centre(house) : place, loc = r => r.map(([x, y]) => [x - cx, cy - y])
    this.world?.traverse(o => { o.geometry?.dispose(); if (o.material?.own) o.material.dispose() }); if (this.world) this.s.remove(this.world)
    const w = this.world = new THREE.Group(); this.house = house; this.list = []; for (const h of [...near.houses, ...near.blocks]) h.top = h.roof ? Math.max(...h.roof.flat(2).map(p => p[2])) : h.z; this.own = house ? Math.max(4, near.houses.find(h => h.key === house.key && h.id === house.id)?.top ?? house.z) : 0; if (house) house.roof = near.houses.find(h => h.key === house.key && h.id === house.id)?.roof; this.small = house ? clamp(Math.max(...house.rings[0].map(([x, y]) => Math.hypot(x - cx, y - cy))) + 30, 50, 100) : 60; this.cut.value = this.wide ? 118 : this.small
    this.land(map, cx, cy, near, loc)
    const city = new Mesh, white = new THREE.Color('#f7f5f0'), warm = new THREE.Color('#ffc21a'), warmer = new THREE.Color('#f3b200'), lines = [], seat = [], foot = [], base = [], eras = [], line = { seat: [], foot: [], base: [], era: [] }, rim = new Mesh, edge = { seat: [], foot: [], base: [], era: [] }
    const block = (o, rings, z, own, col, top, walls) => { o.drawn = false
      const [x, y] = middle(rings[0]), y0 = this.y(x, y), y1 = y0 + z, mine = own && own.h === house && house; let low = 1e9; const rim0 = this.cut.value - .5, over = rings[0].some(p => Math.hypot(...p) > rim0); if (rings[0].every(p => Math.hypot(...p) > rim0) || !mine && over && Math.abs(area(rings[0])) < 1100) return; o.drawn = true; for (const [a, b] of rings[0]) low = Math.min(low, this.y(a, b))
      const era = own && own.h && this.era ? this.era(own.h) : 0, n0 = city.owner.length, far = mine ? 0 : Math.hypot(x, y), rows = Math.max(1, Math.round(z / STOREY)), look = tone(x + cx, y - cy), give = () => { for (let i = n0; i < city.owner.length; i++) for (let k = 0; k < 3; k++) { seat.push(far); foot.push(low - 3); base.push(y0); eras.push(era) } }; if (!mine) { col = look.wall; top = look.flat }
      if (o.roof) { roofed(city, o, { loc, turn, y0, low, own, look, mine: mine && [top, col], walls, storey: STOREY, line: (a, b, inner) => { const e = mine && !inner ? edge : line; if (mine && !inner) rim.quad([a[0], a[1] - .12, a[2]], [b[0], b[1] - .12, b[2]], [b[0], b[1] + .3, b[2]], [a[0], a[1] + .3, a[2]], warm, 0, null); else lines.push(a[0], a[1] + .05, a[2], b[0], b[1] + .05, b[2]); for (let k = 0; k < (e === edge ? 6 : 2); k++) { e.seat.push(far); e.foot.push(low - 3); e.base.push(y0); e.era.push(era) } } }); return give() }
      for (const q of rings) q.forEach((a, i) => { const b = q[(i + 1) % q.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); city.wall(a, b, low - 2, y1, col, 0, walls ? { ...own, loud: walls[rings.indexOf(q)][i].loud } : own, own && z > 3.5 && l > 2.4 ? [Math.max(1, Math.round(l / 2.7)), (low - 2 - y0) / z * rows, rows + .14] : null)
        const e = mine ? edge : line, m = mine ? 6 : 2; if (mine) rim.wall(a, b, y1 - .1, y1 + .9, warm, 0, null); else lines.push(a[0], y1 + .04, a[1], b[0], y1 + .04, b[1]); for (let k = 0; k < m; k++) { e.seat.push(far); e.foot.push(low - 3); e.base.push(y0); e.era.push(era) } })
      city.flat(rings, y1, top, own); give()
    }
    for (const b of near.blocks) block(b, b.rings.map((r, k) => loc(turn(r, k > 0))), Math.max(3, b.z), null, white, white)
    for (const h of near.houses) { const mine = house && h.key === house.key && h.id === house.id; block(h, h.rings.map(loc), mine ? this.own : Math.max(3, h.z), { h }, mine ? warmer : white, mine ? warm : white, h.walls) }
    const g = city.geometry(); g.setAttribute('color', g.getAttribute('tint').clone()); g.setAttribute('next', g.getAttribute('tint').clone()); g.setAttribute('seat', new THREE.Float32BufferAttribute(seat, 1)); g.setAttribute('foot', new THREE.Float32BufferAttribute(foot, 1)); g.setAttribute('base', new THREE.Float32BufferAttribute(base, 1)); g.setAttribute('era', new THREE.Float32BufferAttribute(eras, 1)); const give = (g, e) => { for (const k in e) g.setAttribute(k, new THREE.Float32BufferAttribute(e[k], 1)); return g }; const o = this.solid = new THREE.Mesh(g, this.paper); o.owner = city.owner; o.castShadow = o.receiveShadow = true; o.customDepthMaterial = this.shade; w.add(o)
    const lg = give(new THREE.BufferGeometry(), line); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); w.add(this.edges = new THREE.LineSegments(lg, this.pen)); this.edges.frustumCulled = false
    this.rim = null; if (house) w.add(this.rim = new THREE.Mesh(give(rim.geometry(), edge), this.gold))
    this.map = null; this.dust = null; this.hum.value = 0; this.mode = ''; this.night(0, 0); this.hot = 0; this.mood(); this.old.value = this.new.value = null
    // the pin stands where the own roof is widest; the tops of the houses must fit into the picture
    this.peg = [0, 0]; if (house) { const r = house.rings.map(loc), hit = (x, z) => r.reduce((n, q) => { for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) n = !n; return n }, false); let best = -1e9; for (let x = -80; x <= 80; x += 2) for (let z = -80; z <= 80; z += 2) { if (!hit(x, z)) continue; let f = 1; while (f < 12 && [0, 1, 2, 3, 4, 5, 6, 7].every(k => hit(x + Math.cos(k * .785) * f, z + Math.sin(k * .785) * f))) f++; const s = f * 5 - Math.hypot(x, z) * .6; if (s > best) { best = s; this.peg = [x, z] } } }
    this.tops = [...near.houses, ...near.blocks].map(h => { const [x, z] = middle(loc(h.rings[0])); return [x, this.y(x, z) + h.top * .9, z] }).filter(([x, , z]) => Math.hypot(x, z) < this.cut.value - 3)
    this.near(near.streets, loc); this.sky(); this.ground(w, near.streets, loc); this.lake(w); this.deko = dress(this, w, near, loc, this.m); this.trees = this.deko.all; this.plinth(w); const q = worst?.spot; this.wall = q ? { cm: worst.db, x: q.x - cx, z: cy - q.y, n: [q.u, -q.v] } : { cm: 0, x: 0, z: 0, n: [.5, .8] }; this.door = q && this.wall; this.traffic(near.streets, loc, w); this.drops(w); this.s.add(w); this.moves = []; this.wet = this.goal = this.rain.value = 0;  this.signs = []; this.r.shadowMap.needsUpdate = true
  }
  /** Gives every house, or every wall, the colour that a function returns for it; the colours run outwards. */
  /** Soft shade where things touch. Slow devices do without it. */
  draw() {
    if (!this.soft) return this.r.render(this.s, this.cam)
    const p = this.hauch ??= (() => { const { x, y } = this.r.getDrawingBufferSize(new THREE.Vector2()), p = new N8AOPass(this.s, this.cam, x, y); Object.assign(p.configuration, { aoRadius: 7, distanceFalloff: .8, intensity: 2.6, aoSamples: 12, denoiseSamples: 6, denoiseRadius: 10, halfRes: true, depthAwareUpsampling: true, gammaCorrection: false, color: new THREE.Color(.16, .12, .14) }); p.renderToScreen = true; return p })(), b = p.beautyRenderTarget
    if (!b.isXRRenderTarget) { b.isXRRenderTarget = true; b.texture.colorSpace = THREE.SRGBColorSpace; b.samples = 4 }
    p.render(this.r, null, null, 0, false)
  }
  /** Measures the first seconds and goes without the shade when pictures come too slowly. */
  gauge(t) { if (!this.soft || this.keep) return; const l = this.times ??= []; if (this.last0 && t - this.last0 < 1500) l.push(t - this.last0); this.last0 = t; if (l.length < 45 && (l.length < 8 || l.reduce((a, b) => a + b) < 1600)) return; l.sort((a, b) => a - b); if (l[l.length >> 1] > 27) { this.soft = false; this.hauch?.dispose?.(); this.hauch = null; try { localStorage.setItem('leicht', 1) } catch {} } this.times = []; if (++this.looked > 3) this.keep = true }
  paint(f, soft = false, natur = 0, ms = 600) {
    if (!this.solid) return; const g = this.solid.geometry, c = g.getAttribute('color'), n = g.getAttribute('next'), seat = g.getAttribute('seat').array, w = this.wave.value, seen = new Map(), own = this.solid.owner, side = g.getAttribute('side').array, tint = g.getAttribute('tint').array, plain = i => { const t = new THREE.Color().setRGB(tint[i * 9], tint[i * 9 + 1], tint[i * 9 + 2]).lerp(PALE, 1 - natur); return [t.r, t.g, t.b] }; this.natur.value = natur
    for (let i = 0; i < c.array.length; i++) c.array[i] += (n.array[i] - c.array[i]) * THREE.MathUtils.smoothstep(w - seat[i / 3 | 0], 0, 18)
    for (let i = 0; i < own.length; i++) { const o = own[i], roof = side[i * 3] < 0, key = o && (o.loud === undefined ? o.h : o); if (!key) { const v = plain(i); for (let k = 0; k < 9; k++) n.array[i * 9 + k] = v[k % 3]; continue } let e = seen.get(key); if (!e) seen.set(key, e = []); let v = e[+roof]; if (!v) { const hue = f(o.h, roof ? undefined : o.loud ?? null, o.h === this.house), t = hue ? new THREE.Color(hue) : new THREE.Color().setRGB(...plain(i)); if (soft && !roof && o && o.h !== this.house) t.lerp(PALE, .8); v = e[+roof] = [t.r, t.g, t.b].map(q => roof ? q : q * .97) } for (let k = 0; k < 9; k++) n.array[i * 9 + k] = v[k % 3] }
    c.needsUpdate = n.needsUpdate = true; this.wave.value = 0; this.job(ms, t => { this.wave.value = t * 170 }, null, 'paint', 150)
  }
  /** Lets the city grow around the house. */
  build() { this.rise.value = this.sprout.value = 0; this.job(2100, t => { this.sprout.value = this.rise.value = t * (this.cut.value + 50); this.r.shadowMap.needsUpdate = true }, () => { this.rise.value = this.sprout.value = 1e3; this.r.shadowMap.needsUpdate = true }, 'rise', 100) }
  /** The disc grows over the whole screen; houses and trees outside the old edge come out of the ground. */
  unfold(from) { const C = this.cut.value, k0 = from / C, parts = this.stand, folk = [this.wheels, this.folk]; for (const o of folk) o.visible = false; this.rise.value = this.sprout.value = from; this.cut.value = from; const set = t => { const k = k0 + (1 - k0) * ease(t); this.cut.value = C * k; for (const o of parts) o.scale.set(k, 1, k); this.rise.value = this.sprout.value = this.cut.value + 50 * Math.max(0, t * 1.4 - .4); this.r.shadowMap.needsUpdate = true }; set(0); this.job(1700, set, () => { this.rise.value = this.sprout.value = 1e3; for (const o of folk) o.visible = !this.map; this.r.shadowMap.needsUpdate = true }, 'rise') }
  /** Free hands: one finger turns the city or moves the map, two fingers zoom and move. */
  hands(on) {
    this.big = on; const o = this.o, T = THREE.TOUCH, M = THREE.MOUSE, map = !!this.map; Object.assign(o, { enablePan: on, enableRotate: !on || !map, screenSpacePanning: false, maxPolarAngle: on ? 1.48 : 1.2, minPolarAngle: .02, zoomToCursor: on, touches: on ? { ONE: map ? T.PAN : T.ROTATE, TWO: map ? T.DOLLY_PAN : T.DOLLY_PAN } : { ONE: null, TWO: T.DOLLY_ROTATE }, mouseButtons: on ? { LEFT: map ? M.PAN : M.ROTATE, MIDDLE: M.DOLLY, RIGHT: M.PAN } : { LEFT: null, MIDDLE: M.DOLLY, RIGHT: M.ROTATE } })
    if (this.home) { const d = this.home.d; Object.assign(o, on ? { minDistance: map ? d * .12 : 45, maxDistance: d * 1.5 } : { minDistance: d * .35, maxDistance: d * 1.7 }) }
  }
  /** Zooms by a factor, towards a point of the picture when there is one. */
  zoom(k, e) {
    const hit = e && this.hit(e), c = this.cam.position, t = this.o.target, t0 = t.clone(), v = c.clone().sub(t), l = v.length(), l1 = clamp(l * k, this.o.minDistance, this.o.maxDistance), t1 = hit ? t0.clone().lerp(hit, 1 - l1 / l) : t0, my = this.fly = {}; this.held = true
    this.job(420, q => { if (this.fly !== my) return; const a = ease(q); t.lerpVectors(t0, t1, a); c.copy(t).addScaledVector(v, (l + (l1 - l) * a) / l) }, () => { if (this.fly === my) this.fly = null }, 'cam')
  }
  hit(e) { const r = this.ray(e).ray, y = this.map ? 0 : this.y(0, 0), p = new THREE.Vector3; return r.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) && Math.hypot(p.x, p.z) < Math.max(this.cut.value, this.pose.reach) * 1.2 ? p : null }
  /** Metres for one pixel in the middle of the picture. */
  get scale() { return this.cam.position.distanceTo(this.o.target) * Math.tan(Math.PI / 18) * 2 / this.box.height }
  /** The compass: the turn of the picture against north. */
  get north() { const p = this.cam.position, o = this.o.target; return Math.atan2(p.x - o.x, p.z - o.z) }
  /** The camera swings on with the swipe and settles like a spring. */
  swing(way) { if (calm || this.map) return; let was = 0; this.job(1250, t => { const v = way * .42 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t) ** 1.2, k = v - was, p = this.cam.position, o = this.o.target, x = p.x - o.x, z = p.z - o.z; was = v; p.x = o.x + x * Math.cos(k) + z * Math.sin(k); p.z = o.z - x * Math.sin(k) + z * Math.cos(k) }, null, 'swing') }
  /** Colours the ground of the blocks: areas are [rings, colour] in map coordinates. */
  plate(areas, soft) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), [cx, cy] = this.c, k = 1024 / (2 * R); c.width = c.height = 1024
    for (const [rings, col, line] of areas) { x.beginPath(); for (const r of rings) { r.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo']((a - cx + R) * k, (cy - b + R) * k)); x.closePath() } if (col) { x.fillStyle = col; x.fill('evenodd') } if (line) { x.strokeStyle = line; x.lineWidth = 7; x.stroke() } }
    if (soft) { const s = document.createElement('canvas'); s.width = s.height = 30; const y = s.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, 30, 30); x.clearRect(0, 0, 1024, 1024); x.globalAlpha = soft; x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, 1024, 1024) }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; this.lay(t)
  }
  lay(t) { t.colorSpace = THREE.SRGBColorSpace; this.old.value?.dispose(); this.old.value = this.new.value ?? this.blank(); this.new.value = t }
  /** Noise spreads over the ground: every wall colours the ground in front of it, waves run away from the roads. */
  sound(houses, streets, color) {
    const n = 128, S = 2 * R / n, sum = new Float32Array(n * n), all = new Float32Array(n * n), C = this.cut.value + 4, far = 13
    for (const h of houses) h.rings.forEach((q, k) => q.forEach((p, i) => {
      const v = h.walls[k][i].loud, e = q[(i + 1) % q.length], a = [p[0] - this.c[0], this.c[1] - p[1]], b = [e[0] - this.c[0], this.c[1] - e[1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (v === null || l < 1 || Math.hypot(...a) > C + 20) return
      let u = -(b[1] - a[1]) / l, w = (b[0] - a[0]) / l; if (this.built(clamp((a[0] + b[0]) / 2 + u * 2.5, -R, R), clamp((a[1] + b[1]) / 2 + w * 2.5, -R, R))) { u = -u; w = -w }
      for (let t = 1.5; t < l; t += 3) { const x = a[0] + (b[0] - a[0]) * t / l, z = a[1] + (b[1] - a[1]) * t / l; for (let j = Math.floor((z - 26 + R) / S); j <= (z + 26 + R) / S; j++) for (let i = Math.floor((x - 26 + R) / S); i <= (x + 26 + R) / S; i++) { if (i < 0 || j < 0 || i >= n || j >= n) continue; const dx = (i + .5) * S - R - x, dz = (j + .5) * S - R - z; if (dx * u + dz * w < -1) continue; const g = Math.exp(-(dx * dx + dz * dz) / (2 * far * far * .4)); sum[j * n + i] += g * v; all[j * n + i] += g } }
    }))
    const px = new Uint8Array(n * n * 4)
    for (let k = 0; k < n * n; k++) { const v = all[k] > .02 ? sum[k] / all[k] : 0, t = v ? color(v) : null; if (t) px.set([t[0], t[1], t[2], 255 * t[3] * Math.min(1, all[k] * 2)], ((n - 1 - Math.floor(k / n)) * n + k % n) * 4) }
    this.lay(this.grid(px, n)); this.job(900, t => { this.hum.value = t }, null, 'hum')
  }
  grid(a, n) { const t = new THREE.DataTexture(a, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
  /** Distance of every place to the middle and to the edge of the nearest road. */
  near(streets, loc) {
    const n = 192, S = 2 * R / n, a = new Uint8Array(n * n * 4), lines = streets.filter(s => s.kind < 5).flatMap(s => { const q = loc(s.line); return q.slice(1).map((p, i) => [...q[i], ...p, s.kind < 3 ? 6.5 : 4.4]) })
    this.ways = lines; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) * S - R, z = (j + .5) * S - R; let d = 1e9, e = 1e9; for (const [ax, az, bx, bz, h] of lines) { const u = bx - ax, v = bz - az, t = clamp(((x - ax) * u + (z - az) * v) / (u * u + v * v || 1), 0, 1), l = Math.hypot(x - ax - u * t, z - az - v * t); if (l < d) d = l; if (l - h < e) e = l - h } a.set([Math.min(255, d * 4), clamp((e + 4) * 20, 0, 255), 0, 255], ((n - 1 - j) * n + i) * 4) }
    this.road0.value?.dispose(); this.road0.value = this.grid(a, n)
  }
  /** Fine dots in the air, as many as there is nitrogen dioxide. */
  air(houses, value) {
    if (this.dust) { this.world?.remove(this.dust); this.dust.geometry.dispose(); this.dust.material.dispose(); this.dust = null } if (!houses) return
    const at = houses.map(h => [...centre(h), value(h)]).filter(h => h[2] > 0).map(([x, y, v]) => [x - this.c[0], this.c[1] - y, v]), p = [], C = this.cut.value - 1, n = Math.round(C * C * .11); if (!at.length) return
    for (let i = 0; i < n; i++) { const a = i * 2.39996, r = Math.sqrt((i + .5) / n) * C, x = Math.cos(a) * r, z = Math.sin(a) * r; let s = 0, m = 0; for (const [u, v, q] of at) { const g = 1 / ((x - u) ** 2 + (z - v) ** 2 + 60); s += g * q; m += g } const s1 = (i * .7548) % 1, s2 = (i * .5698) % 1; if (s1 < s / m / 40) p.push(x + s2 * 3, this.y(x, z) + 2 + s2 * 24, z - s1 * 3) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('from', new THREE.Float32BufferAttribute(this.source(p), 3))
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: this.time, on: { value: 0 }, big: { value: this.r.getPixelRatio() * this.box.height } }, vertexShader: 'uniform float time, on, big; attribute vec3 from; varying float a; void main(){ float far0 = length(position.xz - from.xz), go = clamp(on * 1.9 - min(.9, far0 / 60.), 0., 1.); go = 1. - pow(1. - go, 3.); vec3 p = mix(from, position, go); float s = p.x * 1.7 + p.z * 2.3; p += vec3(sin(time * .5 + s), sin(time * .37 + s * 1.3) * .8, cos(time * .43 + s)) * 1.6; vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = big * (1.0 + .5 * sin(s)) * 4.6 / -v.z * smoothstep(0., .25, go); a = .62 + .25 * sin(s * 2.); }', fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(mix(vec3(.56, .42, .80), vec3(.36, .24, .62), gl_PointCoord.y), a * (1. - smoothstep(.40, .5, d))); }' })); this.dust.frustumCulled = false; this.dust.renderOrder = 3; this.world.add(this.dust); const d = this.dust; this.job(2400, t => { d.material.uniforms.on.value = t }, null, 'dust', 200)
  }
  /** For every dot the nearest place on a road. */
  source(p) { const out = [], l = this.ways ?? []; for (let i = 0; i < p.length; i += 3) { let d = 1e9, b = [p[i], p[i + 2]]; for (const [ax, az, bx, bz] of l) { const u = bx - ax, v = bz - az, t = clamp(((p[i] - ax) * u + (p[i + 2] - az) * v) / (u * u + v * v || 1), 0, 1), x = ax + u * t, z = az + v * t, e = (p[i] - x) ** 2 + (p[i + 2] - z) ** 2; if (e < d) { d = e; b = [x, z] } } out.push(b[0], this.y(clamp(b[0], -R, R), clamp(b[1], -R, R)) + .8, b[1]) } return out }
  quiet() { this.hum.value = 0; this.air() }
  blank() { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t }
  /** Evening falls for the warm summer nights. */
  /** Light of sky and sun for the hour, for the night and for a hot summer afternoon. */
  at0(h) { this.hour = h; this.mood(); this.r.shadowMap.needsUpdate = true }
  mood() {
    const k = this.dark, q = this.hot * (1 - k), d = sunAt(this.hour); this.back.paint(this.hot, k); if (k > .98) d.set(.4, .75, .3).normalize(); this.sun.position.copy(d).multiplyScalar(262); skyLight(this.sky0, d, q, k); this.sky0.intensity = .78 + .5 * k
    this.sun.color.copy(sunTone(d.y)).lerp(new THREE.Color(0x9db8e8), k); this.sun.intensity = (2.65 + .4 * q) * THREE.MathUtils.smoothstep(d.y, -.02, .22) * (1 - k) + .5 * k
  }
  /** A hot afternoon: warm light, and people put up their parasols. */
  summer(on) {
    const a = this.hot, s = this.deko?.shade; if (s) { if (on && !s.visible) { s.visible = true; s.scale.set(1, .001, 1); this.job(900, t => { s.scale.y = Math.max(.001, ease(t)); this.r.shadowMap.needsUpdate = true }, null, 'shade', 500) } else if (!on) { s.visible = false; this.r.shadowMap.needsUpdate = true } }
    this.moves = this.moves.filter(m => m.tag !== 'summer'); if (a !== on) this.job(900, t => { this.hot = a + (on - a) * t; this.mood(); this.on.summer?.(this.hot) }, null, 'summer')
  }
  night(on, ms = 900) {
    const a = this.dark; if (a === on) return
    const step = t => { const k = this.dark = this.dusk.value = a + (on - a) * t; this.deko?.night(k); this.mood(); this.wheels?.glow(k); if (this.blob) this.blob.material.opacity = 1 - .3 * k; }; ms ? this.job(ms, step, null, 'night') : step(1); this.on.night?.(on)
  }
  /** The surroundings from above: parks, main roads, plans and rings; places stand where they really are. */
  region(city, { places, reach, rings, plan }) {
    this.map && (this.world.remove(this.map), this.map.traverse(o => { o.geometry?.dispose(); o.material?.dispose() })); this.map = null; const on = !!places; this.floor.visible = this.road.visible = this.solid.visible = this.edges.visible = !on; if (this.rim) this.rim.visible = !on; for (const o of [...this.stand, this.wheels, this.folk]) o.visible = !on; this.water.off = on; if (this.trees) for (const t of this.trees) t.visible = !on; this.signs = []; if (!on) return
    const g = this.map = new THREE.Group(), [cx, cy] = this.c, far = reach * (this.big ? 3.2 : 1.7), loc = r => r.map(([a, b]) => [a - cx, cy - b]), close = r => r.some(([a, b]) => Math.hypot(a, b) < far)
    const lay = (list, col, order, alpha = 1) => { const m = new Mesh; for (const [, rs] of list) { let p = []; const flush = () => { if (p.length && close(p[0])) m.flat(p, 0, new THREE.Color(col), null) , p = [] }; for (const r of rs) { const q = loc(r); if (area(r) > 0 && p.length) flush(); p.push(q) } flush() } if (!m.p.length) return; const o = new THREE.Mesh(m.geometry(), round(new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, opacity: alpha }))); o.renderOrder = order; g.add(o) }
const T = this.turn0, edge = { value: reach * (this.big ? 2.1 : 1.1) }, round = m => this.fade(m, undefined, edge), plate = (r, col, order, low = 0) => { const o = new THREE.Mesh(new THREE.CircleGeometry(r, 128).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, depthTest: false, depthWrite: false, transparent: true })); o.position.set(Math.sin(T) * low, 0, Math.cos(T) * low); o.renderOrder = order; g.add(o) }
    plate(edge.value, '#cfc7b6', -9, reach * .035); plate(edge.value, '#e3e7da', -8)
    lay(city.parks, '#b5d29c', -6); lay(city.water, '#a9cbe8', -5); if (plan !== undefined) lay(city.plans.filter(([i]) => i === plan), '#4a55b8', -2, .5)
    const roads = (list, w, order, hue = 0xffffff) => { const m = new Mesh, c = new THREE.Color(1, 1, 1); for (const l of list) { const q = loc(l); if (close(q)) for (let i = 1; i < q.length; i++) { const [a, b] = [q[i - 1], q[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[0] - a[0]) / d * w, z = (b[1] - a[1]) / d * w; m.quad([a[0] - x + z, 0, a[1] - z - x], [b[0] + x + z, 0, b[1] + z - x], [b[0] + x - z, 0, b[1] + z + x], [a[0] - x - z, 0, a[1] - z + x], c, -1, null) } } if (!m.p.length) return; const o = new THREE.Mesh(m.geometry(), round(new THREE.MeshBasicMaterial({ color: hue, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true }))); o.renderOrder = order; g.add(o) }
    roads(city.small, reach / 420, -4); roads(city.main, reach / 130, -3); if (city.rad) roads(city.rad, reach / 480, -2.5, 0x6fb598)
    const line = (p, col, order, op) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const o = new THREE.LineSegments(b, new THREE.LineBasicMaterial({ color: col, depthTest: false, transparent: true, opacity: op })); o.renderOrder = order; g.add(o); return b }
    for (const r of rings) { const p = []; for (let i = 0; i < 96; i++) for (const k of [i, i + .55]) { const a = k / 96 * 2 * Math.PI; p.push(Math.cos(a) * r, 0, Math.sin(a) * r) } line(p, 0x51585a, -2, .7) }
    const ray = line(places.flatMap(s => [0, 0, 0, s.x, 0, -s.y]), 0x16181a, 5, .9), dot = new THREE.InstancedMesh(new THREE.CircleGeometry(reach * .022, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x16181a, depthTest: false, transparent: true }), places.length || 1), o = new THREE.Object3D(); dot.renderOrder = 6; dot.count = places.length; places.forEach((s, i) => { o.position.set(s.x, 0, -s.y); o.updateMatrix(); dot.setMatrixAt(i, o.matrix) }); g.add(dot)
    const own = new Mesh; for (const q of [this.house?.rings.map(loc)].filter(Boolean)) own.flat(q, 0, new THREE.Color(1, 1, 1), null); if (own.p.length) { const o = new THREE.Mesh(own.geometry(), new THREE.MeshBasicMaterial({ color: 0xffc21a, side: THREE.DoubleSide, depthTest: false, transparent: true })); o.renderOrder = 7; g.add(o) }
    this.signs = [...places.map(s => ({ ...s, at: new THREE.Vector3(s.x, 0, -s.y) })), ...rings.map(r => ({ ring: r, at: new THREE.Vector3(Math.sin(T + .5) * r, 0, Math.cos(T + .5) * r) }))]
    this.world.add(g); const show = t => g.traverse(o => { if (o.material) o.material.opacity = Math.min(1, t * 1.2) * (o.material.top ??= o.material.opacity || 1) }); show(0); this.job(600, show, null, 'map'); const end = ray.getAttribute('position').array.slice(), run = t => { const k = ease(t); ray.getAttribute('position').array.set(end.map(v => v * k)); ray.getAttribute('position').needsUpdate = true; places.forEach((s, i) => { o.position.set(s.x * k, 0, -s.y * k); o.scale.setScalar(Math.max(.001, k)); o.updateMatrix(); dot.setMatrixAt(i, o.matrix) }); dot.instanceMatrix.needsUpdate = true }; run(0); this.job(1100, run, null, 'auftritt', 500)
  }
  /** Dry again. */
  dry() { this.moves = this.moves.filter(m => m.tag !== 'rain'); this.goal = 0; this.linger = 0; for (const d of this.run ?? []) d.life = 0}

  /** Reads height and water into grids around the house; hollow parts get deeper so that one can see them. */
  land(map, cx, cy, near, loc) {
    const n = N + 1, H = this.H = new Float32Array(n * n), W = this.W = new Float32Array(n * n), B = this.B = new Uint8Array(n * n); let lo = 1e9, hi = -1e9
    const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'
    for (const o of [...near.houses, ...near.blocks]) { x.beginPath(); for (const r of o.rings) loc(r).forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo']((a + R) / STEP + .5, (b + R) / STEP + .5)); x.fill('evenodd') }
    const px = x.getImageData(0, 0, n, n).data
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
      const a = cx + i * STEP - R, b = cy - (j * STEP - R); H[k] = map.ground(a, b); B[k] = px[k * 4 + 3] > 140
      W[k] = (map.depth(a - 1, b - 1) + map.depth(a + 1, b - 1) + map.depth(a - 1, b + 1) + map.depth(a + 1, b + 1)) / 4; if (Math.hypot(i - N / 2, j - N / 2) * STEP < 90) { lo = Math.min(lo, H[k]); hi = Math.max(hi, H[k]) }
    }
    // the map has no water inside buildings: carry the edge value on, so that water touches the walls
    for (let p = 0; p < 3; p++) { const o = W.slice(); for (let k = n + 1; k < n * n - n - 1; k++) if (B[k] && !o[k]) { let s = 0, m = 0; for (const d of [1, -1, n, -n, n + 1, n - 1, -n + 1, -n - 1]) if (o[k + d] > 0) { s += o[k + d]; m++ } if (m) W[k] = s / m } }
    const ex = this.ex = 1, mid = map.ground(cx, cy); this.high.value = ex
    for (let k = 0; k < H.length; k++) H[k] = (H[k] - mid) * ex
    // level of the full water; calm ponds are flat
    const L = this.L = new Float32Array(n * n); for (let k = 0; k < L.length; k++) L[k] = H[k] + W[k] / 100 * ex
    for (let p = 0; p < 10; p++) { const o = L.slice(); for (let k = n; k < n * n - n; k++) if (W[k] > 8) { let s = o[k], m = 1; for (const d of [1, -1, n, -n]) if (W[k + d] > 8) { s += o[k + d]; m++ } L[k] = s / m } }
    this.full.value = Math.min(160, Math.max(60, ...W.filter((_, k) => Math.hypot(k % n - N / 2, Math.floor(k / n) - N / 2) * STEP < 60)))
  }
  at(A, x, z) { const u = clamp((x + R) / STEP, 0, N - .001), v = clamp((z + R) / STEP, 0, N - .001), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * (N + 1) + i; return (A[k] * (1 - s) + A[k + 1] * s) * (1 - t) + (A[k + N + 1] * (1 - s) + A[k + N + 2] * s) * t }
  y(x, z) { return this.at(this.H, x, z) }
  /** Water depth in cm at the present amount of rain: hollows fill first. */
  cm(x, z, rain = this.rain.value) { return Math.max(0, this.at(this.W, x, z) - (1 - rain) * this.full.value) }
  top(x, z) { const d = this.cm(x, z); return d > 1 ? this.at(this.L, x, z) - (1 - this.rain.value) * this.full.value / 100 * this.ex : this.y(x, z) }
  built(x, z) { return this.B[Math.round((z + R) / STEP) * (N + 1) + Math.round((x + R) / STEP)] }
  /** Downhill direction of the ground plus the water on it. */
  slope(x, z) { const h = 2.5, f = (a, b) => this.at(this.L, a, b); return [f(x - h, z) - f(x + h, z), f(x, z - h) - f(x, z + h)].map(v => v / (2 * h * this.ex)) }

  /** Soft light from the whole sky, added up once from many directions, so that courtyards get a little darker. */
  sky() {
    const Q = 150, n = 32, bake = new THREE.Scene(), cam = new THREE.OrthographicCamera(-Q, Q, Q, -Q, 1, 500); cam.position.y = 300; cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0)
    const o = new THREE.Mesh(this.solid.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); o.castShadow = true; bake.add(o)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * Q, 2 * Q).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthTest: false })); floor.receiveShadow = true; bake.add(floor)
    const l = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.radius = 3; l.shadow.normalBias = .1; l.shadow.bias = -.001
    Object.assign(l.shadow.camera, { left: -Q, right: Q, top: Q, bottom: -Q, near: 10, far: 700 }); bake.add(l, l.target)
    this.ao?.dispose(); const t = this.ao = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, depthBuffer: false }), r = this.r
    r.setRenderTarget(t); r.setClearColor(0, 1); r.clear(); r.autoClear = false
    for (let i = 0; i < n; i++) { const u = (i + .5) / n, y = Math.sqrt(1 - u * .93), a = i * 2.39996, q = Math.sqrt(1 - y * y); l.position.set(Math.cos(a) * q, y, Math.sin(a) * q).multiplyScalar(320); l.intensity = Math.PI / n / y; r.shadowMap.needsUpdate = true; r.render(bake, cam) }
    r.autoClear = true; r.setRenderTarget(null); l.shadow.map?.dispose(); floor.geometry.dispose()
    this.aoUse = h => { h.uniforms.ao = { value: t.texture }; h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D ao;').replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= mix(.62, 1., clamp(texture2D(ao, vec2(vP.x, -vP.z) / ${2 * Q}. + .5).r, 0., 1.));`) }
  }

  ground(w, streets, loc) {
    const g = new THREE.PlaneGeometry(2 * R, 2 * R, N, N).rotateX(-Math.PI / 2), p = g.getAttribute('position'), n = N + 1; for (let k = 0; k < n * n; k++) p.setY(k, this.H[k]); g.computeVertexNormals()
    const m = this.fade(new THREE.MeshLambertMaterial({ color: 0xd3deb9 }), h => { this.aoUse(h); h.uniforms.high = this.high; h.uniforms.wave = this.wave; h.uniforms.dusk = this.dusk; h.uniforms.hum = this.hum; h.uniforms.near0 = this.auf.near; h.uniforms.time = this.time; this.road0.value ??= this.blank(); h.uniforms.road0 = this.road0; this.old.value ??= this.blank(); this.new.value ??= this.blank(); h.uniforms.over0 = this.old; h.uniforms.over1 = this.new; h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nuniform float high, wave, dusk, hum, time, near0; uniform sampler2D road0, over0, over1;').replace('diffuseColor.rgb *= mix', 'vec2 q2 = vec2(vP.x, -vP.z) / ' + (2 * R).toFixed(1) + ' + .5; vec4 way = texture2D(road0, q2); float gn = 0.; for (int i = 0; i < 3; i++) { vec2 g = vP.xz * (.07 + .23 * float(i)), k = floor(g), l = smoothstep(0., 1., fract(g)); vec4 v = fract(sin(vec4(dot(k, vec2(12.9, 78.2)), dot(k + vec2(1., 0.), vec2(12.9, 78.2)), dot(k + vec2(0., 1.), vec2(12.9, 78.2)), dot(k + 1., vec2(12.9, 78.2)))) * 43758.5); gn += (mix(mix(v.x, v.y, l.x), mix(v.z, v.w, l.x), l.y) - .5) / (1. + float(i)); } diffuseColor.rgb *= 1. + gn * .16; float kerb = way.g * 12.75 - 4., ek = fwidth(kerb) + .02; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .68, .63), 1. - smoothstep(2.7 - ek, 2.7 + ek, kerb)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .85, .81), (1. - smoothstep(.32 - ek, .32 + ek, kerb)) * step(-1., kerb)); vec4 lay = mix(texture2D(over0, q2), texture2D(over1, q2), smoothstep(0., 18., wave - length(vP.xz))); diffuseColor.rgb = mix(diffuseColor.rgb, lay.rgb, lay.a); float ways = way.r * 63.75, ph = fract(ways / 6.5 - time * .38), wv = smoothstep(.0, .12, ph) * (1. - smoothstep(.12, .42, ph)) * hum * lay.a * smoothstep(3.5, 6., ways) * (1. - smoothstep(26., 44., ways)) * (1. - smoothstep(near0 * 50. - 5., near0 * 50., ways)); wv += hum * lay.a * (1. - near0) * 1.3 * exp(-pow((ways - near0 * 50.) / 3.5, 2.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .05, .30), wv * .55); diffuseColor.rgb *= mix').replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(lay.rgb / max(lay.a, .01), 1.)).rgb, lay.a * mix(.25, .6, dusk));') }); m.own = true; const o = this.floor = new THREE.Mesh(g, m); o.receiveShadow = true; w.add(o)
    const v = [], ride = (a, b) => v.push(a, this.y(a, b) + .3, b)
    for (const s of streets) {
      const q = loc(s.line), hw = s.kind > 4 ? 1.5 : s.kind < 3 ? 6.5 : 4.4
      for (let i = 1; i < q.length; i++) {
        const [a, b] = [q[i - 1], q[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .1) continue
        const nx = -(b[1] - a[1]) / l * hw, nz = (b[0] - a[0]) / l * hw, m = Math.ceil(l / 2.5), at = (k, s) => [a[0] + (b[0] - a[0]) * k / m + nx * s, a[1] + (b[1] - a[1]) * k / m + nz * s]
        for (let k = 0; k < m; k++) for (const [s, t] of [[-1, -.5], [-.5, 0], [0, .5], [.5, 1]]) { ride(...at(k, t)); ride(...at(k + 1, t)); ride(...at(k + 1, s)); ride(...at(k, t)); ride(...at(k + 1, s)); ride(...at(k, s)) }
      }
    }
    // white dashes in the middle of the roads
    const dash = [], line = (a, b) => dash.push(a, this.y(a, b) + .37, b); for (const s of streets) if (s.kind < 5) { const q = loc(s.line); let run = 0; for (let i = 1; i < q.length; i++) { const [a, b] = [q[i - 1], q[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .1) continue; const u = (b[0] - a[0]) / l, v = (b[1] - a[1]) / l; let k = -run; for (; k < l; k += 7) { const f = Math.max(0, k), e = Math.min(l, k + 3); if (e <= f || Math.hypot(a[0] + u * f, a[1] + v * f) > this.cut.value + 9) continue; const p = [a[0] + u * f, a[1] + v * f], r = [a[0] + u * e, a[1] + v * e], x = -v * .16, z = u * .16; line(p[0] + x, p[1] + z); line(r[0] + x, r[1] + z); line(r[0] - x, r[1] - z); line(p[0] + x, p[1] + z); line(r[0] - x, r[1] - z); line(p[0] - x, p[1] - z) } run = l - k + 0; run = (run % 7 + 7) % 7 } }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); rg.computeVertexNormals()
    const rm = this.fade(new THREE.MeshLambertMaterial({ color: 0x9da2a6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }), h => { this.aoUse(h); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nfloat h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }').replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = vP.xz; float grain = n2(q * 9.) * .5 + n2(q * 3.1) * .5, tile = h2(floor(q * vec2(.11, .17))), worn = smoothstep(.35, .8, n2(q * .23)), e0 = fwidth(q.x) + fwidth(q.y), line = abs(n2(q * .42) - .5), crack = (1. - smoothstep(0., .012 + e0 * .05, line)) * (1. - smoothstep(.1, .5, e0)) * step(.45, n2(q * .09)), oil = smoothstep(.80, .9, n2(q * .8 + 7.)); diffuseColor.rgb *= .94 + .10 * grain; diffuseColor.rgb *= mix(1., .86, step(.86, tile) * (1. - smoothstep(.2, .8, e0))); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.13, worn * .6); diffuseColor.rgb *= 1. - crack * .35 - oil * .13; }`) }); rm.own = true; const road = this.road = new THREE.Mesh(rg, rm); road.receiveShadow = true; w.add(road)
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dash, 3)); const dm = this.fade(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: .75, polygonOffset: true, polygonOffsetFactor: -2 })); dm.own = true; road.add(new THREE.Mesh(dg, dm))
  }

  /** The cut edge of the ground, the edge of the water and a soft shadow on the table. */
  plinth(w) {
    const n = 220, C = this.cut.value, ring = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 2 * Math.PI, x = Math.cos(a) * C, z = Math.sin(a) * C; return [x, this.y(x, z), z, this.at(this.L, x, z), this.at(this.W, x, z)] }), low = this.low = Math.min(...ring.map(r => r[1])) - 5, m = new Mesh, p = [], d = []
    const soil = new THREE.Color('#cfc7b6'), turf = new THREE.Color('#b9bfa9')
    for (let i = 0; i < n; i++) { const [a, b] = [ring[i], ring[i + 1]]; m.quad([a[0], low, a[2]], [b[0], low, b[2]], [b[0], b[1] - .7, b[2]], [a[0], a[1] - .7, a[2]], soil, 0, null); m.quad([a[0], a[1] - .7, a[2]], [b[0], b[1] - .7, b[2]], [b[0], b[1], b[2]], [a[0], a[1], a[2]], turf, 0, null); for (const [r, t] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]) { p.push(r[0], t ? r[3] : r[1], r[2]); d.push(r[4], r[1], t) } }
    const g = m.geometry(); g.setAttribute('color', g.getAttribute('tint')); const o = new THREE.Mesh(g, this.earth ??= new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); lg.setAttribute('deep', new THREE.Float32BufferAttribute(d, 3))
    const lm = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { rain: this.rain, full: this.full, high: this.high }, vertexShader: 'attribute vec3 deep; uniform float rain, full, high; varying float cm; void main(){ float less = (1. - rain) * full; cm = deep.x - less; vec3 p = position; if (deep.z > .5) p.y = max(p.y - less / 100. * high + .16, deep.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: 'varying float cm; void main(){ if (cm < 6.) discard; gl_FragColor = vec4(.20, .44, .80, .92); }' }); lm.own = true; const lake = new THREE.Mesh(lg, lm); lake.renderOrder = 2; o.add(lake)
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), f = x.createRadialGradient(128, 128, 60, 128, 128, 128); f.addColorStop(0, 'rgba(60,58,48,.42)'); f.addColorStop(.42, 'rgba(60,58,48,.22)'); f.addColorStop(1, 'rgba(60,58,48,0)'); x.fillStyle = f; x.fillRect(0, 0, 256, 256)
    const b = this.blob = new THREE.Mesh(new THREE.PlaneGeometry(C * 2.9, C * 2.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); b.material.own = true; b.position.set(C * .05, low - .3, C * .05); b.renderOrder = -9; this.stand = [o, b]; w.add(o, b)
  }
  /** Cars, only to show the scale. */
  traffic(streets, loc, w) { this.wheels = new Cars(streets.filter(s => s.kind < 5).map(s => ({ line: loc(s.line), half: s.kind < 3 ? 6.5 : 4.4 })).filter(s => s.line.length > 1), (x, z) => this.y(clamp(x, -R, R), clamp(z, -R, R)), this.cut.value); w.add(this.wheels)
    const C = this.cut.value, spots = [], road = (x, z) => this.ways.reduce((m, [a, b, c, d, h]) => { const u = c - a, v = d - b, t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v || 1), 0, 1); return Math.min(m, Math.hypot(x - a - u * t, z - b - v * t) - h) }, 1e9), free = (x, z) => Math.hypot(x, z) < C - 2 && !this.built(x, z) && road(x, z) > .7
    for (const [a, b, c, d, h] of this.ways) { const l = Math.hypot(c - a, d - b), u = (c - a) / l, v = (d - b) / l; for (let t = 4; t < l; t += 15) for (const k of [-1, 1]) { const off = (h + 1.7) * k, x = a + u * t - v * off, z = b + v * t + u * off; if (free(x, z) && spots.every(p => Math.hypot(p.x - x, p.z - z) > 9) && spots.length < 22) spots.push({ x, z, u, v }) } }
    const q = this.door; if (q) { const x = q.x + q.n[0] * 1.3, z = q.z + q.n[1] * 1.3; spots.push({ x, z, u: 1, v: 0, stand: true }); this.witness = [x, z] }
    this.folk = new People(spots, (x, z) => this.y(clamp(x, -R, R), clamp(z, -R, R)), free); if (q) Object.assign(this.folk.all.at(-1), { stand: true, tall: 1, turn: Math.atan2(q.n[0], q.n[1]) }); w.add(this.folk) }

  /** The water surface; it rises with the rain. */
  lake(w) {
    const n = N + 1, p = [], d = [], ix = []; for (let k = 0; k < n * n; k++) { p.push((k % n) * STEP - R, this.L[k], Math.floor(k / n) * STEP - R); d.push(this.W[k]) }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * n + i; if (Math.max(d[k], d[k + 1], d[k + n], d[k + n + 1]) > 3) ix.push(k, k + n, k + 1, k + 1, k + n, k + n + 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('deep', new THREE.Float32BufferAttribute(d, 1)); g.setIndex(ix)
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { rain: this.rain, full: this.full, high: this.high, time: this.time, pour: this.pour, cut: this.cut },
      vertexShader: 'attribute float deep; uniform float rain, full, high; varying float cm; varying vec3 vP; void main(){ float less = (1. - rain) * full; cm = deep - less; vP = position; vec3 p = position; p.y -= less / 100. * high; p.y += .16; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
      fragmentShader: `uniform float time, pour, cut; varying float cm; varying vec3 vP;
        float ring(vec2 p){ vec2 c = floor(p), f = fract(p) - .5; float s = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5), t = fract(time * .9 + s), d = length(f - (vec2(fract(s * 91.7), fract(s * 37.3)) - .5) * .5); return smoothstep(.05, .0, abs(d - t * .32)) * (1. - t); }
        void main(){ if (length(vP.xz) > cut) discard; float e = max(fwidth(cm), .6), a = smoothstep(7. - e, 7. + e, cm); if (a < .01) discard; float rim = 1. - smoothstep(0., 1., (cm - 7.) / (e * 2.2)); float k = clamp(cm / 110., 0., 1.); vec3 c = mix(vec3(.60, .77, .95), vec3(.09, .30, .72), pow(k, .75));
          float w = sin(vP.x * .55 + time * .9) * sin(vP.z * .5 - time * .7) + sin((vP.x + vP.z) * .9 - time * 1.3) * .5; c += w * .012; c = mix(c, vec3(1.), pour * .28 * ring(vP.xz * .4));
          c = mix(c, vec3(1.), rim * .75); gl_FragColor = vec4(c, a * mix(.84, .95, k)); }` }); m.own = true
    const o = this.water = new THREE.Mesh(g, m); o.renderOrder = 2; w.add(o)
  }

  /** Falling rain. */
  curtain() {
    const n = 900, p = [], e = []; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 95, x = Math.cos(a) * r, z = Math.sin(a) * r, s = Math.random(); p.push(x, s, z, x, s, z); e.push(0, 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('end', new THREE.Float32BufferAttribute(e, 1))
    const o = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: this.time, pour: this.pour, cut: this.cut },
      vertexShader: 'attribute float end; uniform float time, cut; varying float a; void main(){ float t = fract(position.y + time * 1.1); vec3 p = vec3(position.x, 62. * (1. - t) + end * 2.6 - 6., position.z); a = smoothstep(0., .15, t) * (1. - end * .8) * step(length(position.xz), cut); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
      fragmentShader: 'uniform float pour; varying float a; void main(){ gl_FragColor = vec4(.30, .50, .80, a * pour * .8); }' })); o.frustumCulled = false; o.renderOrder = 3; this.s.add(o)
  }
  /** Water running over the ground: small streaks that follow the slope. */
  drops(w) {
    const n = 420; this.run = Array.from({ length: n }, () => ({ x: 0, z: 0, life: 0 })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 1))
    this.streaks = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute float glow; varying float a; void main(){ a = glow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(.16, .42, .82, a); }' })); this.streaks.material.own = true; this.streaks.frustumCulled = false; this.streaks.renderOrder = 4; w.add(this.streaks)
  }
  flow(dt) {
    const g = this.streaks.geometry, p = g.getAttribute('position').array, a = g.getAttribute('glow').array, on = this.goal > 0 ? this.pour.value : 0
    this.run.forEach((d, i) => {
      if (d.life <= 0) { if (Math.random() > on * .3) { a[i * 2] = a[i * 2 + 1] = 0; return } const t = Math.random() * 6.283, r = Math.sqrt(Math.random()) * this.cut.value; d.x = Math.cos(t) * r; d.z = Math.sin(t) * r; d.life = this.built(d.x, d.z) ? 0 : 2 + Math.random() * 3; d.u = d.v = 0 }
      const [u, v] = this.slope(d.x, d.z), l = Math.hypot(u, v), s = Math.min(9, Math.sqrt(l) * 42) / (l || 1); d.u += (u * s - d.u) * Math.min(1, dt * 4); d.v += (v * s - d.v) * Math.min(1, dt * 4)
      const x = d.x + d.u * dt, z = d.z + d.v * dt; if (Math.hypot(x, z) > this.cut.value - 1 || this.built(x, z) || this.cm(x, z) > 14) d.life = Math.min(d.life, .25); else { d.x = x; d.z = z } d.life -= dt
      const y = this.top(d.x, d.z) + .3, k = .32, f = Math.min(1, d.life * 2) * .75; p.set([d.x, y, d.z, d.x - d.u * k, this.top(d.x - d.u * k, d.z - d.v * k) + .3, d.z - d.v * k], i * 6); a[i * 2] = f; a[i * 2 + 1] = 0
    })
    g.getAttribute('position').needsUpdate = g.getAttribute('glow').needsUpdate = true
  }

  wake(ms = 400) { this.until = performance.now() + ms }
  job(ms, step, end, tag, wait = 0) { this.wake(ms + wait + 500); if (calm) ms = wait = 0; if (tag) this.moves = this.moves.filter(m => m.tag !== tag); this.moves.push({ t0: null, ms, step, end, tag, wait }) }
  /** Rain falls and the water rises. */
  open() { this.dry(); this.job(3800, t => { this.wet = this.goal = t; this.on.rain(t) }, null, 'rain', 1300) }

  view() { const n = this.wall.n; this.turn = this.turn0 = Math.atan2(n[0], n[1]) + .45; this.hour = hourFor(this.turn - .8); this.mood() }
  /** A view: how steep, how many metres around the house, and which side of the house faces the reader. */
  shot(o, ms) { this.held = false; this.sway = 0; this.seen = performance.now(); return this.aim(o, ms) }
  aim({ up = .8, near = 1, reach = this.cut.value * near, deg } = {}, ms = 1100) {
    const deep = this.deep, t = deg === undefined ? this.turn0 : Math.PI - deg * Math.PI / 180 + .45, p = this.pose; if (p.up === up && p.reach === reach && (p.deep ?? 0) === deep && Math.abs(angle(t - this.turn)) < .5 && !this.lost) return
    this.pose = { up, reach, deep }; this.turn = t; this.look(ms)
  }
  /** The city turns a little with the finger; without one it swings back. */
  lean(a = 0) {
    const set = v => { const k = v - (this.leant ?? 0), p = this.cam.position, o = this.o.target, x = p.x - o.x, z = p.z - o.z; this.leant = v; if (this.fly || this.map) return; p.x = o.x + x * Math.cos(k) + z * Math.sin(k); p.z = o.z - x * Math.sin(k) + z * Math.cos(k) }, from = this.leant ?? 0
    this.seen = performance.now(); this.moves = this.moves.filter(m => m.tag !== 'lean'); if (a) { set(a); this.wake() } else if (from) this.job(500, t => set(from * (1 - ease(t))), null, 'lean')
  }
  /** Fits house and surroundings into the free part of the picture. */
  look(ms = 700) {
    if (!this.L) return
    const { up, reach } = this.pose, f = new THREE.Vector3(-Math.sin(this.turn) * Math.cos(up), -Math.sin(up), -Math.cos(this.turn) * Math.cos(up)), r = new THREE.Vector3(Math.cos(this.turn), 0, -Math.sin(this.turn)), u = r.clone().cross(f)
    const { width: w, height: h } = this.box, [x0, y0, x1, y1] = this.free ?? [0, 0, w, h], tan = Math.tan(10 * Math.PI / 180), pts = [], add = (x, z, y) => pts.push(new THREE.Vector3(x, y, z)), map = reach > 101
    for (let i = 0; i < 24; i++) { const x = Math.cos(i * Math.PI / 12) * reach, z = Math.sin(i * Math.PI / 12) * reach; if (map) add(x, z, 0); else { add(x, z, this.y(x, z) + 6); add(x, z, this.low - this.deep) } }
    if (!map) for (const [x, y, z] of this.tops ?? []) add(x, z, y)
    let d = 180; const aim = new THREE.Vector3(), pad = Math.min(60, (x1 - x0) * .035)
    for (let i = 0; i < 24; i++) {
      const cam = aim.clone().addScaledVector(f, -d), b = [1e9, -1e9, 1e9, -1e9]; for (const p of pts) { const v = p.clone().sub(cam), z = v.dot(f) * tan, X = v.dot(r) / z * h / 2, Y = v.dot(u) / z * h / 2; b[0] = Math.min(b[0], X); b[1] = Math.max(b[1], X); b[2] = Math.min(b[2], Y); b[3] = Math.max(b[3], Y) }
      const px = d * tan * 2 / h; aim.addScaledVector(r, (b[0] + b[1]) / 2 * px).addScaledVector(u, (b[2] + b[3]) / 2 * px); d *= Math.max((b[1] - b[0]) / (x1 - x0 - 2 * pad), (b[3] - b[2]) / (y1 - y0 - 2 * Math.min(pad, 40)))
    }
    this.cam.near = Math.max(4, d * .05); this.cam.far = Math.max(1500, d * 4); this.cam.updateProjectionMatrix(); const t0 = this.o.target.clone(), s0 = new THREE.Spherical().setFromVector3(this.cam.position.clone().sub(t0)), s1 = new THREE.Spherical().setFromVector3(f.clone().multiplyScalar(-d)), da = angle(s1.theta - s0.theta), my = this.fly = {}
    this.home = { aim, d }; this.hands(!!this.big)
    const h0 = this.hour, h1 = hourFor(this.turn - .8); this.job(ms, t => this.at0(h0 + (h1 - h0) * ease(t)), null, 'sun')
    const go = k => { if (this.fly !== my) return; this.o.target.lerpVectors(t0, aim, k); this.cam.position.setFromSpherical(new THREE.Spherical(s0.radius + (d - s0.radius) * k, s0.phi + (s1.phi - s0.phi) * k, s0.theta + da * k)).add(this.o.target) }
    ms ? this.job(ms, t => go(ease(t)), () => { if (this.fly === my) this.fly = null }, 'cam') : (go(1), this.fly = null)
  }
  get lost() { return this.home && (this.o.target.distanceTo(this.home.aim) > 16 || Math.abs(this.cam.position.distanceTo(this.o.target) / this.home.d - 1) > .35 || Math.abs(angle(Math.atan2(this.cam.position.x - this.o.target.x, this.cam.position.z - this.o.target.z) - this.turn)) > .7) }
  px(v) { const q = v.project(this.cam), { width, height } = this.box; return [(q.x + 1) / 2 * width, (1 - q.y) / 2 * height] }
  house3(x, y, z) { return new THREE.Vector3(x, y, z) }
  /** Place in the model, at half height of the wall, for a point on the map. */
  spot(q) { const x = q.x - this.c[0], z = this.c[1] - q.y; return new THREE.Vector3(x + q.u * 1.5, this.y(x, z) + this.own * this.tall.value * .55, z - q.v * 1.5) }
  /** Place of the pin above the own roof. */
  pinPx() { const [x, z] = this.peg ?? [0, 0]; return this.px(new THREE.Vector3(x, this.roof + 1, z)) }

  ray(e) { const b = this.r.domElement.getBoundingClientRect(), r = this.caster ??= new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); return r }
  taps(c) {
    let d
    c.addEventListener('pointerdown', e => { d = [e.clientX, e.clientY, e.timeStamp] })
    c.addEventListener('pointerup', e => {
      if (!d || !this.solid || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 8 || e.timeStamp - d[2] > 600) return
      const twice = this.last1 && e.timeStamp - this.last1 < 320; this.last1 = e.timeStamp; if (this.big && twice) return this.zoom(.5, e)
      const hit = this.map ? null : this.ray(e).intersectObjects([this.solid, this.floor])[0], o = hit && hit.object === this.solid && this.solid.owner[hit.faceIndex]; this.on.tap(o ? o.h : null, hit?.point)
    })
    c.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons && this.solid) c.style.cursor = 'grab' })
  }
  area(...free) { this.free = free; this.size() }
  size() {
    const { clientWidth: w, clientHeight: h } = this.r.domElement; if (!w || !h) return; const [x0, y0, x1, y1] = this.free ?? [0, 0, w, h]; this.wake(800); this.box = { width: w, height: h }; this.r.setSize(w, h, false); { const { x, y } = this.r.getDrawingBufferSize(new THREE.Vector2()); this.hauch?.setSize(x, y) }
    this.cam.aspect = w / h; this.cam.setViewOffset(w, h, w / 2 - (x0 + x1) / 2, h / 2 - (y0 + y1) / 2, w, h); this.cam.updateProjectionMatrix()
  }
  frame(t) {
    const dt = Math.min(.066, (t - this.t) / 1000); this.t = t; const now = this.clock = (this.clock ?? 0) + dt * 1000; if (!this.world) return this.draw()
    this.time.value += dt
    for (const m of [...this.moves]) { m.t0 ??= now + m.wait; if (now < m.t0) continue; const k = m.ms ? Math.min(1, (now - m.t0) / m.ms) : 1; m.step(k); if (k === 1) { this.moves = this.moves.filter(o => o !== m); m.end?.() } }
    this.wet += (this.goal - this.wet) * Math.min(1, dt * 5); const falling = this.goal > this.rain.value + .004 || this.moves.some(m => m.tag === 'rain' && now >= (m.t0 ?? 1e12)); this.rain.value = this.wet; this.water.visible = this.wet > .01 && !this.water.off
    this.linger = falling ? 1.6 : Math.max(0, (this.linger ?? 0) - dt); this.pour.value += ((this.linger > 0 ? 1 : 0) - this.pour.value) * Math.min(1, dt * 2.5)
    if (!calm) this.flow(dt); if (!this.fly && !this.map && !calm && !this.held) { const k = this.sway = (this.sway ?? 0) + dt, a = .2 * .3 * Math.cos(k * .3) * Math.min(1, k / 2) * dt, p = this.cam.position, o = this.o.target, x = p.x - o.x, z = p.z - o.z; p.x = o.x + x * Math.cos(a) - z * Math.sin(a); p.z = o.z + x * Math.sin(a) + z * Math.cos(a) } if (!this.fly) this.o.update(); else this.cam.lookAt(this.o.target)
    if (this.big) { const n = clamp(this.cam.position.distanceTo(this.o.target) * .05, .6, 40); if (Math.abs(n - this.cam.near) > .1) { this.cam.near = n; this.cam.updateProjectionMatrix() } }
    const a = this.o.target, l = Math.hypot(a.x, a.z); const most = Math.max(60, this.pose.reach * (this.big ? this.map ? 2 : 1 : 1)); if (l > most) { a.x *= most / l; a.z *= most / l }
    if (!(this.moves.length || this.fly || this.pour.value > .01 || Math.abs(this.goal - this.wet) > .002 || t < (this.until ?? 0) || !calm && !this.map && t - (this.seen ??= t) < 60000)) return; if (!calm && this.wheels?.visible) { this.wheels.go(dt, clamp(this.wet * 6, 0, 1)); this.folk.go(dt, this.pour.value > .1) } this.gauge(t); this.draw(); this.on.frame()
  }
}

const middle = q => [(Math.min(...q.map(p => p[0])) + Math.max(...q.map(p => p[0]))) / 2, (Math.min(...q.map(p => p[1])) + Math.max(...q.map(p => p[1]))) / 2]
export const centre = h => { const x = h.rings[0].map(p => p[0]), y = h.rings[0].map(p => p[1]); return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2] }
const area = r => r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + x * v - u * y }, 0)
const turn = (r, hole) => area(r) > 0 === !hole ? r : [...r].reverse()
