// Transitions of the page: the lamp at the start, the house shape between two addresses, words and dials.
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, ms))
const spans = t => t.split(' ').map(w => { const s = document.createElement('span'); s.textContent = `${w} `; return s })
const full = () => Math.ceil(Math.max(innerWidth, innerHeight) / 100 * 3.4)
const run = (e, frames, ms, easing = 'cubic-bezier(.16,1,.3,1)', delay = 0) => e.animate(frames, { duration: calm ? 1 : ms, easing, delay: calm ? 0 : delay, fill: 'both' }).finished

/** Words slide up one after the other, dials pop in behind them. */
export function enter(box, at = 120, side = 0) {
  box.style?.setProperty('--von', side ? `${side * 90}px` : '0px'); box.style?.setProperty('--hoch', side ? '0em' : '.55em')
  const h = box.querySelector(':scope > h2'), h1 = box.querySelector(':scope > h1'), z = box.querySelector(':scope > .zahlen'); let t = at
  if (h) { const text = h.textContent; h.setAttribute('aria-label', text); h.replaceChildren(...spans(text)); for (const s of h.children) { s.className = 'wort'; s.ariaHidden = true; s.style.animationDelay = `${t += 55}ms` } }
  if (h1) { h1.children[0].classList.add('wuchs'); h1.children[0].style.animationDelay = `${t}ms`; h1.children[1].classList.add('wort'); h1.children[1].style.animationDelay = `${t += 180}ms` }
  for (const l of z?.children ?? []) { count(l.querySelector('svg text'), t + 200); l.classList.add('punkt'); l.style.animationDelay = `${t += 110}ms`; for (const b of l.querySelectorAll('.bogen,.welle')) b.style.animationDelay = `${t + 60}ms` }
}

/** Numbers in the dials count up. */
function count(e, wait) {
  const end = e?.textContent, m = end?.match(/^(\d+)(?:,(\d))?$/); if (!m || calm || +m[1] > 1900) return; const v = +end.replace(',', '.'), d = m[2] ? 1 : 0, t0 = performance.now() + wait, show = k => { e.textContent = (v * k).toFixed(d).replace('.', ',') }
  show(0); const go = t => { if (!e.isConnected) return; const k = Math.max(0, Math.min(1, (t - t0) / 800)); show(1 - (1 - k) ** 3); if (k < 1) requestAnimationFrame(go); else e.textContent = end }; requestAnimationFrame(go)
}

/** Two pages side by side move on together and settle like a spring; x is where the finger let go. */
export const slide = (box, next, x, to, gap) => { const ms = 540, ease = 'cubic-bezier(.22,1.18,.36,1)'; return Promise.all([run(box, [{ transform: `translateX(${x}px)` }, { transform: `translateX(${to}px)` }], ms, ease), next && run(next, [{ transform: `translateX(${x + gap}px)` }, { transform: `translateX(${to + gap}px)` }], ms, ease)]).catch(() => {}).then(() => box.getAnimations().forEach(a => a.cancel())) }

/** The house shape grows over the picture with the new number; the result takes it away again. */
export async function cover(nr) {
  const tor = $('tor'), n = $('torzahl'); tor.style.background = 'var(--lampe)'; n.textContent = nr; run(n, [{ opacity: 0, scale: .7 }, { opacity: 1, scale: 1 }], 420, undefined, 170)
  await run(tor, [{ transform: 'scale(0)' }, { transform: `scale(${full()})` }], 520, 'cubic-bezier(.6,0,.3,1)'); await wait(calm ? 0 : 200)
  return () => { run(n, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: .5 }], 260); run(tor, [{ transform: `scale(${full()})` }, { transform: 'scale(0)' }], 620, 'cubic-bezier(.6,0,.2,1)') }
}

/** Opening: a house number lights up. A tap skips it. */
export async function opening(nr) {
  const v = document.createElement('div'); v.id = 'vorspann'; v.innerHTML = '<div class="schein"></div><div class="nr">1</div><p></p><small>Tippen zum Überspringen</small>'; document.body.append(v)
  const plate = v.children[1], glow = v.children[0], p = v.children[2]; let stop; const skip = new Promise(r => { stop = r; v.onclick = r; addEventListener('keydown', r, { once: true }) }), say = t => { p.replaceChildren(...spans(t)); [...p.children].forEach((s, i) => { s.className = 'wort'; s.style.animationDelay = `${i * 65}ms` }) }
  const story = async () => {
    const on = [0, .9, .1, 1, .25, 1], at = [0, .35, .5, .62, .74, 1], tone = k => `rgb(${[70, 63, 49].map((c, i) => c + ([255, 194, 26][i] - c) * k)})`
    run(plate, on.map((k, i) => ({ background: tone(k), offset: at[i], easing: 'steps(1)' })), 900, 'linear'); run(glow, on.map((k, i) => ({ opacity: k, offset: at[i], easing: 'steps(1)' })), 900, 'linear'); await wait(800); say('Jede Hausnummer in Berlin muss nachts leuchten.')
    const t0 = performance.now(), count = t => { const k = Math.min(1, (t - t0) / 1700); plate.textContent = Math.max(1, Math.round(nr * (1 - (1 - k) ** 4))); if (k < 1 && v.isConnected) requestAnimationFrame(count) }; requestAnimationFrame(count)
    await wait(2500); await run(p, [{ opacity: 1 }, { opacity: 0 }], 220); p.getAnimations().forEach(a => a.cancel()); say('Über das Haus verrät sie nichts.'); await wait(1900)
  }
  await Promise.race([story(), skip]); stop()
  const tor = $('tor'); tor.style.background = 'var(--pappe)'; tor.style.top = '36%'; await run(tor, [{ transform: 'scale(0)' }, { transform: `scale(${full() * 1.25})` }], 620, 'cubic-bezier(.7,0,.6,1)'); v.remove(); await run(tor, [{ opacity: 1 }, { opacity: 0 }], 300); tor.getAnimations().forEach(a => a.cancel()); tor.style.top = ''
}

/** Types examples into the empty field until somebody uses it. */
export async function typing(field, list) {
  if (calm) return; const rest = field.placeholder, free = () => document.body.classList.contains('start') && document.activeElement !== field && !field.value
  for (let i = 0; ; i = (i + 1) % list.length) { if (!document.body.classList.contains('start')) { field.placeholder = rest; return } if (!free()) { field.placeholder = rest; await wait(400); continue }
    for (let k = 1; k <= list[i].length && free(); k++) { field.placeholder = list[i].slice(0, k); await wait(62) } await wait(1500); for (let k = list[i].length; k > 0 && free(); k -= 2) { field.placeholder = list[i].slice(0, k) || ' '; await wait(22) } }
}
export const pause = wait
