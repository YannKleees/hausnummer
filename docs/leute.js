// People on the pavements, 1.75 metres tall: they show how large everything is. In the rain they open umbrellas.
import * as THREE from 'three'
import { mergeGeometries } from './lib/BufferGeometryUtils.js'

const paint = (g, col) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(col), n = g.getAttribute('position').count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3)); return g }
const COATS = ['#2f5d7c', '#b8452f', '#e3e0d6', '#39424a', '#6d7d57', '#c98a2b', '#7a4b6b', '#4b8f8c']
let parts
const shapes = () => parts ??= {
  coat: paint(new THREE.CapsuleGeometry(.2, .42, 5, 12).scale(1, 1, .72).translate(0, 1.13, 0), '#fff'),
  rest: mergeGeometries([paint(new THREE.SphereGeometry(.125, 14, 10).scale(1, 1.15, 1).translate(0, 1.6, 0), '#d9a984'), paint(new THREE.SphereGeometry(.135, 14, 8, 0, 7, 0, 1.5).translate(0, 1.63, -.012), '#4a3628'), paint(new THREE.CapsuleGeometry(.082, .66, 4, 8).translate(.095, .43, 0), '#2b3138'), paint(new THREE.CapsuleGeometry(.082, .66, 4, 8).translate(-.095, .43, 0), '#2b3138')]),
  shade: mergeGeometries([paint(new THREE.ConeGeometry(.62, .26, 10, 1, true).translate(.12, 2.0, 0), '#fff'), paint(new THREE.CylinderGeometry(.012, .012, .8, 5).translate(.12, 1.62, .12), '#555')])
}
export class People extends THREE.Group {
  /** Each place is {x, z, u, v}: a point and the direction of the pavement. */
  constructor(places, y, free) {
    super(); this.y = y; this.free = free; this.all = places.map((p, i) => ({ ...p, s: i * 1.7 % 9, way: i % 2 ? 1 : -1, v0: 1.15 + i * .37 % .5, stand: i % 4 === 3, tall: .93 + i * .618 % .14 })); const g = shapes(), n = Math.max(1, this.all.length), m = o => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o })
    this.coat = new THREE.InstancedMesh(g.coat, m(), n); this.rest0 = new THREE.InstancedMesh(g.rest, m(), n); this.shade = new THREE.InstancedMesh(g.shade, m(), n); this.open = 0
    for (const o of [this.coat, this.rest0, this.shade]) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.count = this.all.length; this.add(o) }
    this.all.forEach((_, i) => { this.coat.setColorAt(i, new THREE.Color(COATS[i * 5 % COATS.length])); this.shade.setColorAt(i, new THREE.Color(['#ffc21a', '#2b3138', '#c23b30'][i % 3])) }); this.go(0, 0)
  }
  go(dt, rain) {
    this.open += ((rain ? 1 : 0) - this.open) * Math.min(1, dt * 4); const o = new THREE.Object3D()
    this.all.forEach((p, i) => {
      if (!p.stand) { const s = p.s + p.way * p.v0 * dt; if (Math.abs(s) > 9 || !this.free(p.x + p.u * (s + p.way), p.z + p.v * (s + p.way))) p.way = -p.way; else p.s = s } else p.s = 0
      const x = p.x + p.u * p.s, z = p.z + p.v * p.s, t = p.s * 3.4; o.position.set(x, this.y(x, z) + (p.stand ? 0 : Math.abs(Math.sin(t)) * .05), z); o.rotation.set(0, p.stand ? p.turn ?? i * 2.1 : Math.atan2(p.u * p.way, p.v * p.way), p.stand ? 0 : Math.sin(t) * .035); o.scale.setScalar(p.tall); o.updateMatrix(); this.coat.setMatrixAt(i, o.matrix); this.rest0.setMatrixAt(i, o.matrix); o.scale.set(Math.max(.001, this.open) * p.tall, p.tall * (this.open > .02 ? 1 : .001), Math.max(.001, this.open) * p.tall); o.updateMatrix(); this.shade.setMatrixAt(i, o.matrix)
    }); for (const m of [this.coat, this.rest0, this.shade]) m.instanceMatrix.needsUpdate = true
  }
}
