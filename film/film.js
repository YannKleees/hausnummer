// Turns the page into a film set: time moves only when a frame is taken.
(() => {
  const real = { now: performance.now.bind(performance), raf: requestAnimationFrame.bind(window), time: setTimeout.bind(window) }; let T = 0, on = false, queue = [], later = []
  performance.now = () => on ? T : real.now(); window.requestAnimationFrame = f => on ? queue.push(f) : real.raf(() => f(performance.now()))
  window.setTimeout = (f, ms = 0, ...a) => on ? later.push({ at: T + ms, f: () => f(...a) }) + 1e6 : real.time(f, ms, ...a); const clear = clearTimeout.bind(window); window.clearTimeout = i => i > 1e6 ? (later[i - 1e6 - 1] && (later[i - 1e6 - 1].f = null)) : clear(i)
  const film = window.film = {
    spin: 0, drift: 0, start() { T = real.now(); on = true; this.t0 = T }, wait: ms => new Promise(r => real.time(r, ms)), act: null, begin(act) { this.act = act; this.t0 = T },
    step(ms) {
      T += ms; for (const l of later) if (l.f && l.at <= T) { const f = l.f; l.f = null; f() }
      const s = window.probe?.scene; if (s?.cam && this.spin) { this.drift += ((s.fly ? 0 : 1) - this.drift) * Math.min(1, ms / 700); const a = this.spin * this.drift * ms / 1000, p = s.cam.position, o = s.o.target, x = p.x - o.x, z = p.z - o.z; p.x = o.x + x * Math.cos(a) - z * Math.sin(a); p.z = o.z + x * Math.sin(a) + z * Math.cos(a) }
      const q = queue; queue = []; for (const f of q) f(T)
      this.act?.((T - this.t0) / 1000); for (const a of document.getAnimations()) { a._s ??= T; const end = a.effect?.getComputedTiming().endTime ?? 1e9; if (T - a._s >= end) { if (a.playState !== 'finished') a.finish() } else { a.pause(); a.currentTime = T - a._s } }
    }
  }
})()
