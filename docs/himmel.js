// Sky and sun as they are in Berlin: where the sun stands at an hour of a summer day, and the light of the whole sky.
import * as THREE from 'three'

const LAT = 52.52 * Math.PI / 180, TILT = 23.44 * Math.PI / 180, NOON = 13.11, mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Direction to the sun on 21 June; x looks east and z south. */
export function sunAt(hour) {
  const h = (hour - NOON) * Math.PI / 12, y = Math.sin(LAT) * Math.sin(TILT) + Math.cos(LAT) * Math.cos(TILT) * Math.cos(h), a = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(LAT) - Math.tan(TILT) * Math.cos(LAT)), c = Math.sqrt(1 - y * y)
  return new THREE.Vector3(-Math.sin(a) * c, y, Math.cos(a) * c)
}
/** The hour at which the sun lights the side that the reader sees. */
export const hourFor = angle => [8.5, 10, 11.5, 13, 14.5, 16, 17.5].map(h => { const d = sunAt(h), a = Math.atan2(d.x, d.z) - angle; return [Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), h] }).sort((a, b) => a[0] - b[0])[0][1]
/** Colour of the sun: red near the horizon. */
export const sunTone = y => new THREE.Color().setRGB(...mixc([1, .42, .16], [1, .925, .80], smooth(.03, .55, y)))

const DAY = { top: [.27, .42, .68], low: [.86, .90, .92], ground: [.36, .35, .27] }, HOT = { top: [.30, .46, .74], low: [1.05, .92, .70], ground: [.46, .38, .24] }, DARK = { top: [.035, .055, .13], low: [.10, .13, .21], ground: [.05, .05, .07] }
const DIRS = Array.from({ length: 200 }, (_, i) => { const y = 1 - 2 * (i + .5) / 200, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r) }), BASIS = DIRS.map(d => { const b = []; THREE.SphericalHarmonics3.getBasisAt(d, b); return b })
/** Adds up the light of the whole sky, so that shadows are blue and walls near the ground get warm light from below. */
export function skyLight(probe, sun, hot, dark) {
  const c = k => mixc(mixc(DAY[k], HOT[k], hot), DARK[k], dark), top = c('top'), low = c('low'), ground = c('ground'), dusk = (1 - smooth(.05, .45, sun.y)) * (1 - dark), k = probe.sh.coefficients; for (const v of k) v.set(0, 0, 0)
  DIRS.forEach((d, i) => { let v = d.y > 0 ? mixc(low, top, d.y ** .5) : mixc(low, ground, Math.min(1, -d.y * 5)); const g = Math.max(0, d.dot(sun)) ** 6 * (1 - dark) * .9; v = [v[0] + g, v[1] + g * (.82 - .4 * dusk), v[2] + g * (.55 - .4 * dusk)]; k.forEach((q, j) => { const w = BASIS[i][j] * 4 * Math.PI / 200; q.x += v[0] * w; q.y += v[1] * w; q.z += v[2] * w }) })
}
/** The picture behind the city: a soft sky at the top, calm at the bottom where the text stands. */
export function backdrop() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const css = v => `rgb(${v.map(Math.round).join(',')})`, stars = Array.from({ length: 70 }, (_, i) => [(i * .7548776 % 1) * 512, (i * .5698403 % 1) ** 1.6 * 300, .5 + (i * .371 % 1) * .7])
  const stops = [[0, [176, 205, 232], [240, 214, 158], [13, 21, 36]], [.34, [216, 228, 235], [246, 230, 196], [24, 33, 48]], [.62, [236, 238, 234], [246, 236, 212], [34, 43, 56]], [1, [236, 238, 234], [246, 236, 212], [34, 43, 56]]]; let last = ''
  t.paint = (hot, dark) => { const id = `${hot.toFixed(2)} ${dark.toFixed(2)}`; if (id === last) return; last = id; const g = x.createLinearGradient(0, 0, 0, 512); for (const [p, a, b, d] of stops) g.addColorStop(p, css(mixc(mixc(a, b, hot), d, dark))); x.fillStyle = g; x.fillRect(0, 0, 512, 512); if (dark > .1) { x.fillStyle = `rgba(255,255,255,${dark * .75})`; for (const [u, v, r] of stars) { x.beginPath(); x.ellipse(u, v, r * 1.3 * Math.min(1, innerHeight / innerWidth), r * 1.3 * Math.min(1, innerWidth / innerHeight), 0, 0, 7); x.fill() } } t.needsUpdate = true }
  return t
}
