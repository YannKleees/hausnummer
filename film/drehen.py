"""Films the page Hausnummer frame by frame: python3 drehen.py name ... ; every scene becomes one file."""
import base64, subprocess, sys, os, time
from playwright.sync_api import sync_playwright
FPS = 30; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + "/" + os.environ.get("ZIEL", "fertig"); os.makedirs(OUT, exist_ok=True)
CSS = """
#anfang,#themen,#blatt,#suche,#marke,#lupe,#gross,#wahl,.inhalt,.pfeil,#hinweis,#vorspann{display:none!important}body{display:block!important}#modell{position:fixed!important;inset:0;height:100vh}
.schild{font-size:28px!important;padding:12px 22px!important;border-radius:30px!important}.marke i{width:18px!important;height:18px!important}.ring{font-size:22px!important}
#nadel{--g:12px!important;min-width:84px!important;height:72px!important;font-size:34px!important;padding:12px 14px 0!important}
#film{position:fixed;inset:0;z-index:50;pointer-events:none;font-family:Geist;color:var(--c,#16181a);transition:none}
#film .frage{position:absolute;left:110px;top:318px;margin:0;font-size:44px;line-height:50px;font-weight:600;letter-spacing:-.02em;color:var(--f,#51585a)}#film .frage span{display:inline-block;white-space:pre}#jahr{left:860px!important;right:30px;top:36px!important;font-size:128px!important}
#film h2{position:absolute;left:110px;top:392px;width:750px;margin:0;font-size:84px;line-height:88px;letter-spacing:-.04em;font-weight:700;text-wrap:balance}
#film h2 span{display:inline-block;white-space:pre}
#film .zahlen{position:absolute;left:110px;top:640px;gap:44px;margin:0}#film .zahlen small{font-size:28px;line-height:36px;margin-top:12px;color:inherit;font-weight:500!important;text-decoration:none!important}#film .rund{width:190px;height:190px}
#film .platte{position:absolute;left:110px;top:180px;display:flex;align-items:center;gap:26px;font-size:34px;font-weight:600;letter-spacing:-.02em}#film .platte .nr{color:#16181a;--g:16px;height:104px;min-width:110px;font-size:54px;padding:16px 16px 0}
.dark .rund text{fill:#fff!important}.dark .rund circle{stroke:#ffffff2e}
"""
JS = """
const ease = t => t < 0 ? 0 : t > 1 ? 1 : 1 - (1 - t) ** 4, $ = s => document.querySelector(s)
const layer = document.createElement('div'); layer.id = 'film'; document.body.append(layer)
const words = (e, t, at, gap = .07) => [...e.querySelectorAll('span')].forEach((s, i) => { const k = ease((t - at - i * gap) / .7); s.style.opacity = k; s.style.transform = `translateY(${(1 - k) * 50}px)` })
const split = t => t.split(' ').map(w => `<span>${w} </span>`).join('')
window.set = {
  /** Headline and dials come from the page itself. */
  topic(id, frage, { spin = .05, dark = false, at = 1.15 } = {}) {
    const a = document.createElement('a'); a.dataset.zu = id; document.body.append(a); a.click(); a.remove(); film.spin = spin; layer.style.setProperty('--c', dark ? '#fff' : '#16181a'); layer.style.removeProperty('--f')
    $('#schilder').style.visibility = ''; $('#nadel').style.opacity = ''; const n = probe.state(), h = $('#inhalt h2')?.textContent ?? '', z = $('#inhalt .zahlen').cloneNode(true), name = $('#adresse').value || 'Schönhauser Allee 141', nr = name.match(/\\d+\\s*[a-zA-Z]?$/)[0]
    z.innerHTML = z.innerHTML.replaceAll('glas', 'glas2'); layer.classList.toggle('dark', dark)
    layer.innerHTML = `<div class="platte"><span class="nr">${nr}</span>${name.replace(/ \\d+.*$/, '')}</div><p class=frage>${split(frage)}</p><h2>${split(h)}</h2>`; layer.append(z); this.ends(id); this.play(at)
  },
  /** The final numbers of the dials, which count up in the film's own time. */
  ends(id) { const c = probe.state().page.list.find(c => c.id === id); layer.querySelectorAll('.zahlen li').forEach((l, i) => { const e = l.querySelector('svg text'), m = `${c.werte[i][1]}`.match(/^[\\d.]+(,\\d+)?/); if (!m || !e) return; e._v = +m[0].replaceAll('.', '').replace(',', '.'); e._d = m[1] ? m[1].length - 1 : 0; e._year = e._v > 1800 && e._v < 2027 && !/€/.test(c.werte[i][1]); e._s = m[0] }) },
  play(at) { const h = layer.querySelector('h2'), z = layer.querySelector('.zahlen'); h.style.fontSize = h.style.lineHeight = ''; for (let p = 84; h.offsetHeight > 276 && p > 56; p -= 4) { h.style.fontSize = p + 'px'; h.style.lineHeight = p * 1.05 + 'px' } const tall = h.offsetHeight; z.style.top = 392 + tall + 54 + 'px'; const old = [...z.querySelectorAll('.bogen,.welle')]; film.begin(t => { const f = layer.querySelector('.frage'); if (at > 1) words(f, t, .2, .05); words(h, t, at); [...z.children].forEach((l, i) => { const k = ease((t - at - .5 - i * .14) / .7); l.style.opacity = k; l.style.transform = `scale(${.8 + .2 * k})`; const e = l.querySelector('svg text'); if (e?._s) { const q = ease((t - at - .5 - i * .14) / 1.1); e.textContent = q > .995 || e._year ? e._s : (e._v * q).toLocaleString('de-DE', { minimumFractionDigits: e._d, maximumFractionDigits: e._d }) } }); this.extra?.(t) }) },
  night() { const b = [...document.querySelectorAll('#inhalt .zahlen button')].at(-1); b.click(); layer.classList.add('dark'); layer.style.setProperty('--c', '#fff'); layer.style.setProperty('--f', '#c3cad0'); layer.querySelector('h2').innerHTML = split($('#inhalt h2').textContent); this.play(.35) },
  /** The problem: one sentence beside the model, without numbers. */
  plain(text, { dark = false, spin = .05, ad = '' } = {}) {
    film.spin = spin; layer.classList.toggle('dark', dark); layer.style.setProperty('--c', dark ? '#fff' : '#16181a'); layer.innerHTML = `${ad}<h2 style="top:${ad ? 640 : 430}px;width:760px;font-size:96px;line-height:100px">${split(text)}</h2>`; $('#nadel').style.opacity = $('#schilder').style.opacity = 0
    film.begin(t => { words(layer.querySelector('h2'), t, ad ? 1.9 : .25); const a = layer.querySelector('#ad'); if (a) { const k = ease((t - .5) / .8); a.style.opacity = k; a.style.transform = `translateY(${(1 - k) * 60}px) rotate(-1.5deg)` } $('#schilder').style.visibility = 'hidden' })
  },
  go(id) { const a = document.createElement('a'); a.dataset.zu = id; document.body.append(a); a.click(); a.remove() },
  async house(name) { const i = $('#adresse'); i.value = name; i.dispatchEvent(new Event('input')); await film.wait(900); $('#suche').requestSubmit(); for (let i = 0; i < 90 && !(probe.state().now === 'oben' && document.title.startsWith(name + ',') && $('#inhalt h1')); i++) { film.step(60); await film.wait(40) } for (let i = 0; i < 14; i++) { film.step(66); await film.wait(5) } },
  free(top = 125) { const s = probe.scene; s.area(860, top, 1890, 1060) },
  address() { const [big, small] = [$('#inhalt h1>span:last-child')?.firstChild.textContent, $('#inhalt h1 small')?.textContent], nr = $('#inhalt h1 .nr').textContent; layer.innerHTML = `<div style="position:absolute;left:110px;top:400px;transform-origin:0 50%"><span class="nr" style="--g:34px;height:220px;min-width:230px;font-size:120px;padding:34px 30px 0">${nr}</span><h2 style="position:static;margin-top:34px;width:740px;font-size:78px;line-height:82px">${split(big)}</h2><p style="font-size:34px;margin:14px 0 0;color:#51585a">${small}</p></div>` },
  layer, words, split, ease
}
"""
GROSS = "position:absolute;left:0;right:0;text-align:center"
# name: (prepare, seconds, speed); intro and end need no model
S = {}
AD = '''<div id=ad style="position:absolute;left:110px;top:210px;width:660px;padding:38px 44px 40px;border-radius:30px;background:#fff;box-shadow:0 24px 70px #1e221a33;transform-origin:0 100%"><p style="margin:0;font-size:30px;color:#51585a">Mietwohnung, Prenzlauer Berg</p><p style="margin:12px 0 22px;white-space:nowrap;font-size:49px;line-height:60px;font-weight:700;letter-spacing:-.03em">3 Zimmer, ruhig und hell</p><div style="display:flex;gap:16px"><i style="width:180px;height:120px;border-radius:14px;background:linear-gradient(160deg,#cfe0ec,#f3ead9 60%,#d9c4a5)"></i><i style="width:180px;height:120px;border-radius:14px;background:linear-gradient(200deg,#f4e3bf,#efe9df 55%,#b9c9b0)"></i><i style="width:180px;height:120px;border-radius:14px;background:linear-gradient(170deg,#e8ecee,#dfe6ea 50%,#c6a98a)"></i></div></div>'''
LINE = "position:absolute;left:0;right:0;width:auto;text-align:center;top:770px;font-size:84px;line-height:90px;color:#fff"
S["P1"] = ("()=>{set.go('oben'); set.plain('Klingt gut.',{ad:`" + AD + "`})}", 4.6, 1)
S["P2"] = ("()=>{set.go('laerm'); probe.scene.night(1,500); set.plain('Aber nachts um vier?',{dark:true})}", 3.5, 1)
S["P3"] = ("()=>{probe.scene.night(0,1); set.free(150); set.go('regen'); set.plain('Nach dem Starkregen?',{spin:.04}); for (const m of probe.scene.moves) if (m.tag==='rain') { m.wait=500; m.ms=2400 }}", 4.0, 1)
S["P4"] = ("()=>{set.free(); set.go('hitze'); set.plain('Im Hochsommer?')}", 3.1, 1)
S["P5"] = ("""()=>{set.layer.style.background='#14181c'; set.layer.innerHTML=`<h2 class=z style="LINE;top:490px">${set.split('Das steht in keinem Inserat.')}</h2>`; const z=set.layer.firstElementChild; film.begin(t=>{set.words(z,t,.25,.08); if(t>2.5)z.style.opacity=1-set.ease((t-2.5)/.35)})}""".replace("LINE", LINE), 2.9, 1)
S["S1"] = ("""()=>{set.layer.style.background='#14181c'; set.layer.innerHTML=`<div id=go style="position:absolute;left:50%;top:480px;width:1500px;height:1100px;transform:translate(-50%,-50%);background:radial-gradient(closest-side,#ffc21a55,#ffc21a00)"></div><div id=pl class=nr style="position:absolute;left:50%;top:300px;--g:52px;height:340px;min-width:370px;font-size:190px;padding:52px 30px 0;transform:translateX(-50%)">141</div><h2 class=z style="LINE">${set.split('Berlin weiß es. Haus für Haus.')}</h2><div id=w style="position:absolute;left:50%;top:470px;width:100px;height:92px;background:#dfe8ea;clip-path:polygon(0 32%,50% 0,100% 32%,100% 100%,0 100%);transform:translate(-50%,-50%) scale(0)"></div>`
 const q=s=>set.layer.querySelector(s); film.begin(t=>{const u=t-.3, k=u<0?0:u<.07?.9:u<.2?.1:u<.26?1:u<.42?.3:1; q('#pl').style.background=`rgb(${[40,38,34].map((v,i)=>v+([255,194,26][i]-v)*k)})`; q('#go').style.opacity=k; set.words(q('.z'),t,.9,.09); const v=Math.max(0,t-3.2)/.7; q('#w').style.transform=`translate(-50%,-50%) scale(${v<=0?0:60*v**3})`})}""".replace("LINE", LINE), 3.9, 1)
S["02"] = ("""async()=>{set.go('oben'); set.free(); for(let i=0;i<50;i++)film.step(66); await film.wait(100); const s=probe.scene; s.look(0); for(let i=0;i<5;i++)film.step(100); s.build(); s.rise.value=0; set.layer.innerHTML=`<div id=f style="position:absolute;left:50%;top:50%;width:1000px;height:124px;border-radius:62px;background:#fff;box-shadow:0 12px 50px #1e221a33;transform:translate(-50%,-50%);display:flex;align-items:center;padding:0 54px;font-size:54px;letter-spacing:-.02em;font-weight:500"><span id=x></span><i id=c style="width:4px;height:62px;background:#16181a;margin-left:6px"></i></div>`; s.moves=s.moves.filter(m=>m.tag!=='rise'); let grown=0; film.spin=.06; $('#nadel').style.opacity=0
 const text='Schönhauser Allee 141'; film.begin(t=>{const x=set.layer.querySelector('#x'); if(x){x.textContent=text.slice(0,Math.max(0,Math.floor((t-.35)*17))); set.layer.querySelector('#c').style.opacity=t%0.9<.5?1:0; const k=set.ease((t-1.95)/.5), f=set.layer.querySelector('#f'); f.style.opacity=1-k; f.style.transform=`translate(-50%,${-50-60*k}%) scale(${1-.1*k})`}
  if(t>1.95&&!grown){grown=1;s.build()} if(t>2.5&&grown<2){grown=2;set.address();$('#nadel').style.opacity=''} if(grown>1){const b=set.layer.firstElementChild, k=set.ease((t-2.5)/.7); b.style.opacity=k; b.querySelector('.nr').style.transform=`scale(${.7+.3*k})`; b.querySelector('.nr').style.transformOrigin='0 100%'; set.words(b.querySelector('h2'),t,2.7)}})}""", 6.4, 1)
S["03"] = ("()=>{set.topic('laerm','Kann ich hier schlafen?')}", 5.0, 1)
S["04"] = ("()=>{set.topic('regen','Bleibt der Keller trocken?',{spin:.04})}", 7.2, 1)
S["05"] = ("async()=>{await set.house('Malchower Weg 12'); set.free(); probe.scene.build(); set.topic('hitze','Wie wird der Sommer?',{at:1.3})}", 4.9, 1)
S["06"] = ("()=>{set.night()}", 3.9, 1)
S["08"] = ("async()=>{await set.house('Karl-Marx-Allee 90'); set.free(); probe.scene.build(); set.topic('sonne','Was kann das Dach?',{at:1.3})}", 6.6, 1)
S["09"] = ("()=>{set.topic('boden','Was ist der Boden wert?',{spin:.03})}", 5.8, 1)
S["10"] = ("""()=>{$('#schilder').style.visibility='hidden'; set.go('oben'); for(let i=0;i<12;i++)film.step(66); $('#lupe').click(); film.spin=.05; set.layer.innerHTML=`<h2 style="top:auto;bottom:80px;left:80px;width:auto;padding:26px 52px 34px;border-radius:70px;background:#fff;box-shadow:0 20px 70px #1e221a40;font-size:72px;line-height:78px">${set.split('Antippen. Die Straße klappt auf.')}</h2>`; let z=0; film.begin(t=>{set.words(set.layer.querySelector('h2'),t,.2); if(t>3.1&&!z){z=1;film.spin=0;probe.scene.zoom(.5)} if(t>4&&z<2){z=2;probe.scene.zoom(.55)} if(t>5&&z<3){z=3;film.spin=.16}})}""", 6.6, 1)
ORTE = ["Marzahner Promenade 24", "Sophienstraße 21", "Eichholzbahn 66", "Bergmannstraße 20", "Heidekrugstraße 20", "Oranienstraße 30"]
NAMEN, ANZAHL = ['Strategische Lärmkarten 2022', 'Starkregenhinweiskarte', 'Solarpotenzial', 'Adressen', 'Radverkehrsanlagen', 'Straßenlampen', 'Parkzonen', 'Kauffälle 2025', 'Baumbestand', 'Kühle Räume', 'Milieuschutz', 'Versorgung mit Grün 2020', 'Dächer in 3D', 'Geschosse', 'Hitzeviertel', 'Angebotsmieten', 'Gelände', 'Luftschadstoffe 2025', 'Bebauungsplanverfahren', 'Wohnlagen', 'Fahrplandaten des VBB', 'Grundwasser', 'Städtische Wohnungen', 'Klimaanalyse', 'Einwohnerdichte 2025', 'Versiegelung 2021', 'Schulen', 'Gebäudehöhen', 'Wärmeplanung', 'Krankenhäuser', 'Grünanlagen und Spielplätze', 'Apotheken', 'Bodenrichtwerte', 'Denkmale', 'Gebäudealter', 'Trinkwasserbrunnen', 'Schwimmbäder', 'Eigentumskonzentration', 'Ladesäulen', 'Kitas'], 64
S["12"] = ("""()=>{const names=NAMEN_, rows=7, per=Math.ceil(names.length/rows); set.layer.style.background='#16181a'; set.layer.style.setProperty('--c','#fff'); set.layer.innerHTML=`<div id=wall style="position:absolute;inset:0">${Array.from({length:rows},(_,r)=>`<div style="position:absolute;top:${40+r*146}px;left:0;white-space:nowrap;font-size:60px;font-weight:650;letter-spacing:-.03em;color:#fff">${[...names.slice(r*per,(r+1)*per),...names.slice(r*per,(r+1)*per),...names.slice(r*per,(r+1)*per)].map((n,i)=>`<span style="display:inline-block;margin-right:22px;padding:14px 34px 18px;border-radius:52px;background:${(i+r)%5==2?'#ffc21a':'#2a3036'};color:${(i+r)%5==2?'#16181a':'#dfe3e6'}">${n}</span>`).join('')}</div>`).join('')}</div><div id=veil style="position:absolute;inset:0;background:radial-gradient(1100px 430px at 50% 50%,#16181afa 55%,#16181a00)"></div><h2 id=n style="left:0;right:0;width:auto;text-align:center;top:350px;font-size:250px;line-height:250px;letter-spacing:-.06em;color:#ffc21a">0</h2><h2 id=s style="left:0;right:0;width:auto;text-align:center;top:625px;font-size:66px;color:#fff">${set.split('offene Datensätze aus Berlin.')}</h2>`
 const q=s=>set.layer.querySelector(s), r=[...q('#wall').children]; film.begin(t=>{r.forEach((e,i)=>{const k=set.ease((t-i*.06)/.9); e.style.opacity=k; e.style.transform=`translateX(${-300+(i%2?1:-1)*t*62}px)`}); q('#veil').style.opacity=set.ease((t-.9)/.6); q('#n').style.opacity=set.ease((t-1)/.5); q('#n').textContent=Math.round(ZAHL*set.ease((t-1)/1.5)); set.words(q('#s'),t,1.7)})}""".replace("NAMEN_", str(NAMEN)).replace("ZAHL", str(ANZAHL)), 5.4, 1)
S["14"] = ("""()=>{set.layer.style.background='#ffc21a'; set.layer.innerHTML=`<div id=l style="position:absolute;left:0;right:0;top:360px;display:flex;justify-content:center;align-items:center;gap:44px"><span class=nr style="--g:34px;height:220px;min-width:236px;font-size:124px;padding:34px 20px 0;background:#16181a;color:#ffc21a">Nr</span><b style="font-size:200px;letter-spacing:-.055em;font-weight:750;line-height:1">Hausnummer</b></div><h2 id=a style="position:absolute;left:0;right:0;width:auto;text-align:center;top:650px;font-size:70px;">${set.split('Berlin, Haus für Haus.')}</h2><p id=p style="position:absolute;left:0;right:0;text-align:center;top:900px;margin:0;font-size:34px;font-weight:500">Gebaut mit offenen Daten von daten.berlin.de</p>`
 const q=s=>set.layer.querySelector(s); film.begin(t=>{const k=set.ease((t-.15)/.8), m=set.ease((t-.55)/.8); q('#l .nr').style.transform=`translateY(${(1-k)*260}px)`; q('#l .nr').style.opacity=k; q('#l b').style.opacity=m; q('#l b').style.transform=`translateX(${(1-m)*-70}px)`; set.words(q('#a'),t,1.1); q('#p').style.opacity=set.ease((t-2)/.8)})}""", 5, 1)


class Film:
    def __init__(s, name): s.name = name; s.p = subprocess.Popen(f"ffmpeg -y -loglevel error -f image2pipe -c:v mjpeg -r {FPS} -i - -c:v libx264 -crf 16 -preset veryfast -pix_fmt yuv420p -color_range tv -vf scale=in_range=pc:out_range=tv {OUT}/{name}.tmp.mp4", shell=True, stdin=subprocess.PIPE)
    def add(s, jpg): s.p.stdin.write(jpg)
    def end(s): s.p.stdin.close(); assert s.p.wait() == 0; os.replace(f"{OUT}/{s.name}.tmp.mp4", f"{OUT}/{s.name}.mp4")


def page(b, w=1920, h=1080, scale=1, mobile=False, start=""):
    pg = b.new_page(viewport=dict(width=w, height=h), device_scale_factor=scale, is_mobile=mobile, has_touch=mobile); pg.on("pageerror", lambda e: print("ERR", e.stack[:300])); pg.add_init_script(path=HERE + "/film.js")
    pg.goto("http://localhost:8125/" + start); pg.wait_for_function("window.probe?.state().page", timeout=90000); pg.wait_for_timeout(1500); return pg


def shoot(pg, name, sec, speed=1, still=None):
    n = round(sec * FPS); f = None if still else Film(name)
    for i in range(n):
        if still and i % 2 and i not in still: continue
        pg.evaluate(f"film.step(film.t0-performance.now()+{(i + 1) * 1000 / FPS * speed})" if still else f"film.step({1000 / FPS * speed})")
        if still: 
            if i in still: pg.screenshot(path=f"{OUT}/{name}_{i}.png")
        else: f.add(pg.screenshot(type="jpeg", quality=93))
    if f: f.end()


def many(b, pg, test):
    """Six houses in quick succession."""
    f = None if test else Film("11"); k = 0
    pg.evaluate("()=>{document.querySelector('#zu').click();document.querySelector('#schilder').style.visibility='hidden';const s=probe.scene;if(s.see)s.draw=s.see;set.layer.style.background='';set.free();const a=document.createElement('a');a.dataset.zu='oben';document.body.append(a);a.click();film.act=null;set.layer.style.setProperty('--c','#16181a');set.layer.classList.remove('dark');set.layer.innerHTML=`<div id=an></div><h2 style='top:400px;width:760px'>${set.split('305.574 Wohnhäuser. Deins auch.')}</h2>`}")
    for j, o in enumerate(ORTE):
        pg.evaluate("async o=>{await set.house(o);set.free();const s=probe.scene;s.look(0);s.build();film.spin=.12;const n=document.querySelector('#adresse').value,nr=document.querySelector('#nadel').textContent;set.layer.querySelector('#an').innerHTML=`<div class=platte style='top:240px'><span class=nr>${nr}</span>${n.slice(0,-nr.length)}</div>`}", o)
        for i in range(25 if j < 5 else 50):
            pg.evaluate("([ms,t])=>{set.words(set.layer.querySelector('h2'),t,.1,.28);film.step(ms)}", [1000 / FPS * (2.4 if i < 25 else 1), k / FPS]); k += 1
            if f: f.add(pg.screenshot(type="jpeg", quality=93))
            elif i == 20: pg.screenshot(path=f"{OUT}/11_{j}.png")
    if f: f.end()


def phone(b, pg, test):
    """The page on a phone: real swipes with a finger, then the questions for the viewing."""
    q = page(b, 390, 800, 2, True, "#Schönhauser Allee 141"); q.evaluate("probe.scene.keep=true;film.start()"); [q.evaluate("film.step(100)") for _ in range(45)]; f = None if test else Film("13")
    pg.evaluate("()=>{film.spin=0;film.act=null;document.querySelector('#modell').style.display='none';document.body.classList.remove('nacht');set.layer.classList.remove('dark');set.layer.style.setProperty('--c','#16181a');set.layer.style.background='#ffc21a';set.layer.innerHTML=`<h2 class=a style='top:330px;width:960px;font-size:104px;line-height:106px'>${set.split('Adresse eingeben. Durchwischen.')}</h2><h2 class=b style='top:330px;width:980px;font-size:104px;line-height:106px'>${set.split('Mit den richtigen Fragen zur Besichtigung.')}</h2><p style='position:absolute;left:110px;top:590px;margin:0;font-size:40px;font-weight:500'>Im Browser. Ohne Anmeldung.</p><div id=ph style='position:absolute;left:1210px;top:54px;width:486px;height:966px;border-radius:66px;background:#16181a;padding:16px;box-shadow:0 30px 80px #7a550066'><img style='width:454px;height:934px;border-radius:50px;display:block'><i id=d style='position:absolute;width:58px;height:58px;margin:-29px;border-radius:50%;background:#16181a59;opacity:0'></i></div>`}")
    swipes, n, turn = [34, 74, 150], 330, 205; tap = {turn: "#themen a[data-zu=oben]", turn + 22: "#knopf"}
    for i in range(n):
        s0 = next((k for k in swipes if k <= i < k + 9), None); pos = None
        if s0 is not None:
            x = 300 - (i - s0) * 24; pos = [x, 430]; kind = "pointerdown" if i == s0 else "pointerup" if i == s0 + 8 else "pointermove"
            q.evaluate("([k,x])=>{const e=new PointerEvent(k,{pointerId:7,isPrimary:true,button:0,clientX:x,clientY:430,bubbles:true});(document.elementFromPoint(x,430)||document.body).dispatchEvent(e)}", [kind, x])
        if i in tap: q.evaluate("s=>document.querySelector(s).click()", tap[i])
        if i > turn + 40: q.evaluate("k=>{const b=document.querySelector('#blatt');b.scrollTop=k*Math.max(0,document.querySelector('.fragen').offsetTop-250)}", min(1, (i - turn - 40) / 26) ** 2 * (3 - 2 * min(1, (i - turn - 40) / 26)))
        for t in tap:
            if t - 7 <= i <= t + 4: pos = q.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}", tap[t])
        q.evaluate("film.step(33.33)"); q.evaluate("film.wait(0)"); s = base64.b64encode(q.screenshot(type="jpeg", quality=92)).decode()
        pg.evaluate("async([s,t,p,u])=>{const L=set.layer,g=L.querySelector('img');g.src='data:image/jpeg;base64,'+s;await g.decode();const a=L.querySelector('.a');set.words(a,t,.2);if(t>u)a.style.opacity=1-set.ease((t-u)/.3);set.words(L.querySelector('.b'),t,u+.3);const P=L.querySelector('p');P.style.opacity=t>u?1-set.ease((t-u)/.3):set.ease((t-1)/.8);const k=set.ease(t/.9);L.querySelector('#ph').style.transform=`translateY(${(1-k)*900}px)`;const d=L.querySelector('#d');if(p){d.style.left=16+p[0]*454/390+'px';d.style.top=16+p[1]*934/800+'px'}d.style.opacity=p?1:0}", [s, i / FPS, pos, turn / FPS])
        if f: f.add(pg.screenshot(type="jpeg", quality=93))
        elif i in (30, 41, 70, 130, 190, 255, 325): pg.screenshot(path=f"{OUT}/13_{i:03d}.png")
    if f: f.end()
    q.close(); pg.evaluate("document.querySelector('#modell').style.display=''")


if __name__ == "__main__":
    test = "-t" in sys.argv; want = [a for a in sys.argv[1:] if a[0] != "-"]; t0 = time.time()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = page(b, start='#Schönhauser Allee 141'); pg.add_style_tag(content=CSS); pg.evaluate("()=>{" + JS + ";window.$=$}"); pg.evaluate("()=>{probe.scene.keep=true;film.start();set.free()}"); pg.evaluate("for(let i=0;i<20;i++)film.step(200)")
        for name in want:
            if name in ('11', '13'): (many if name == '11' else phone)(b, pg, test); print(name, round(time.time() - t0), 's', flush=True); continue
            code, sec, speed = S[name]; pg.evaluate("()=>{set.layer.style.background='';set.extra=null}"); pg.evaluate("v=>{const s=probe.scene;s.see??=s.draw.bind(s);s.draw=v?()=>{}:s.see}", name in ("P5", "S1", "12", "14")); pg.evaluate(code); shoot(pg, name, sec, speed, [int(sec * FPS * k) for k in (.3, .62, .93)] if test else None); print(name, round(time.time() - t0), "s", flush=True)
